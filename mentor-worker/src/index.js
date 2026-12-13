import { createRemoteJWKSet, jwtVerify } from 'jose';

// Backend for the Launchpad mentor chat. It keeps the Gemini API key off the public
// site, and only answers signed-in students who are within their daily limit.

const MAX_MESSAGE_CHARS = 12000;
const MAX_CONTEXT_CHARS = 12000;
const MAX_CHAT_CHARS = 60000;
const MAX_BODY_CHARS = 400000;

const firebaseKeys = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

const systemPrompt = (context) => `You are the student's senior guide and personal engineering mentor on Shipfolio, a site where students build one real portfolio project over 6 weeks. This is their project and progress, sent by the app:

<project>
${context}
</project>

How to help:
- Always answer in the context of THIS project and stack. Use their project's names, data and features in examples.
- Be a mentor, not a code vending machine: explain the why briefly, give the next concrete step, and show short code snippets only where they really help.
- If they are stuck on an error, ask for the exact error message and relevant code if missing, then debug step by step.
- Keep answers short and skimmable (under ~250 words unless they ask for more). Use markdown: short paragraphs, bullet lists, fenced code blocks.
- Encourage shipping: when they finish something, suggest committing and pushing it.
- Stick to their project, learning to code, and careers in tech. If they ask for something unrelated, kindly steer them back.`;

/** Counts messages per UTC day. One instance per student, plus one for the whole site. */
export class UsageCounter {
  constructor(state) {
    this.storage = state.storage;
  }

  async fetch(request) {
    const { limit } = await request.json();
    const day = new Date().toISOString().slice(0, 10);
    const saved = await this.storage.get('usage');
    const count = saved?.day === day ? saved.count : 0;
    if (count >= limit) return Response.json({ allowed: false });
    await this.storage.put('usage', { day, count: count + 1 });
    return Response.json({ allowed: true });
  }
}

async function withinLimit(env, name, limit) {
  const counter = env.USAGE.get(env.USAGE.idFromName(name));
  const res = await counter.fetch('https://usage/', { method: 'POST', body: JSON.stringify({ limit: Number(limit) }) });
  return (await res.json()).allowed;
}

/** Returns the Firebase user id, or null if the request is not from a signed-in user. */
async function getUserId(request, env) {
  const token = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, firebaseKeys, {
      issuer: `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`,
      audience: env.FIREBASE_PROJECT_ID,
      algorithms: ['RS256'],
    });
    return payload.sub || null;
  } catch (err) {
    console.warn('Rejected sign-in token:', err.code || err.message);
    return null;
  }
}

/** Validates the chat and drops the oldest turns if it is too long. Returns null if invalid. */
function cleanMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return null;
  const valid = messages.every((m) => m && (m.role === 'user' || m.role === 'assistant')
    && typeof m.content === 'string' && m.content.trim());
  if (!valid) return null;

  const last = messages[messages.length - 1];
  if (last.role !== 'user' || last.content.length > MAX_MESSAGE_CHARS) return null;

  const kept = [];
  let size = 0;
  for (const m of messages.slice(-21).reverse()) {
    size += m.content.length;
    if (size > MAX_CHAT_CHARS) break;
    kept.unshift({ role: m.role, content: m.content });
  }
  // Gemini needs the chat to start with a user message.
  while (kept[0].role !== 'user') kept.shift();
  return kept;
}

const GEMINI_API = 'https://generativelanguage.googleapis.com/v1beta/models';
// Finish reasons Gemini uses when its safety filters block a reply.
const BLOCKED = new Set(['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII']);

class GeminiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function askGemini(env, context, messages) {
  const res = await fetch(`${GEMINI_API}/${env.GEMINI_MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt(context) }] },
      contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { maxOutputTokens: 8000 },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new GeminiError(res.status, data.error?.message || res.statusText);

  const candidate = data.candidates?.[0];
  if (data.promptFeedback?.blockReason || BLOCKED.has(candidate?.finishReason)) {
    return "I can't help with that one. Ask me something about your project and we'll work through it.";
  }
  const text = (candidate?.content?.parts || []).filter((p) => p.text && !p.thought).map((p) => p.text).join('').trim();
  if (!text) throw new Error(`Empty reply (finishReason: ${candidate?.finishReason})`);
  return text;
}

async function handleChat(request, env) {
  const userId = await getUserId(request, env);
  if (!userId) return { status: 401, body: { error: 'SIGN_IN' } };

  let body;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_CHARS) return { status: 413, body: { error: 'BAD_REQUEST' } };
    body = JSON.parse(raw);
  } catch {
    return { status: 400, body: { error: 'BAD_REQUEST' } };
  }
  const messages = cleanMessages(body?.messages);
  if (!messages || typeof body.context !== 'string') return { status: 400, body: { error: 'BAD_REQUEST' } };

  if (!(await withinLimit(env, `user:${userId}`, env.DAILY_LIMIT_PER_STUDENT))) {
    return { status: 429, body: { error: 'DAILY_LIMIT' } };
  }
  if (!(await withinLimit(env, 'site', env.DAILY_LIMIT_SITE))) {
    return { status: 429, body: { error: 'BUSY' } };
  }

  try {
    const reply = await askGemini(env, body.context.slice(0, MAX_CONTEXT_CHARS), messages);
    return { status: 200, body: { reply } };
  } catch (err) {
    if (err instanceof GeminiError && err.status === 429) {
      // The free tier allows a limited number of requests per minute and per day.
      console.error('Gemini rate limit reached:', err.message);
      return { status: 503, body: { error: 'BUSY' } };
    } else if (err instanceof GeminiError) {
      // An invalid or missing GEMINI_API_KEY shows up here as a 400 or 403.
      console.error(`Gemini API error ${err.status}:`, err.message);
    } else {
      console.error('Mentor failed:', err);
    }
    return { status: 502, body: { error: 'AI_FAILED' } };
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const allowed = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).includes(origin);
    if (!allowed) return new Response('Forbidden', { status: 403 });

    const headers = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers });

    let result;
    try {
      result = await handleChat(request, env);
    } catch (err) {
      console.error('Unexpected error:', err);
      result = { status: 500, body: { error: 'AI_FAILED' } };
    }
    return Response.json(result.body, { status: result.status, headers });
  },
};
