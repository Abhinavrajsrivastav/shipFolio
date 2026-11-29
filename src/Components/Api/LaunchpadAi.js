import { GoogleGenerativeAI } from '@google/generative-ai';

const API_KEY = process.env.REACT_APP_Gemini_Key;
const MODEL = process.env.REACT_APP_Gemini_Model || 'gemini-2.5-flash';

export const hasAiKey = () => !!API_KEY;

const getModel = (opts = {}) => new GoogleGenerativeAI(API_KEY).getGenerativeModel({ model: MODEL, ...opts });

/* ------------------------------------------------------------------ mentor */

function sprintContext(state) {
  const { sprint, profile = {}, done = {} } = state;
  const weeks = sprint.weeks.map((w, wi) => {
    const tasks = w.tasks.map((t, ti) => `   [${done[`${wi}-${ti}`] ? 'x' : ' '}] ${t}`).join('\n');
    return `Week ${wi + 1}: ${w.title} (goal: ${w.goal})\n${tasks}`;
  }).join('\n');
  return `PROJECT: ${sprint.projectName}: ${sprint.pitch}
STACK: ${sprint.stack.join(', ')}
STUDENT: wants to become a ${profile.role || 'software developer'}; knows ${profile.skills || 'not specified'}; has ${profile.hours || '?'} h/week.
PLAN ([x] = done):
${weeks}`;
}

/**
 * Multi-turn mentor chat that knows the student's sprint.
 * history: [{ role: 'user' | 'model', text }], returns the mentor's reply text.
 */
export async function askMentor(state, history, message) {
  if (!API_KEY) throw new Error('NO_KEY');
  const model = getModel({
    systemInstruction: `You are the student's personal engineering mentor on Shipfolio. You know their project:

${sprintContext(state)}

How to help:
- Always answer in the context of THIS project and stack. Use their project's names, data and features in examples.
- Be a mentor, not a code vending machine: explain the why briefly, give the next concrete step, and show short code snippets only where they really help.
- If they are stuck on an error, ask for the exact error message and relevant code if missing, then debug step by step.
- Keep answers short and skimmable (under ~250 words unless they ask for more). Use markdown: short paragraphs, bullet lists, fenced code blocks.
- Encourage shipping: when they finish something, suggest committing and pushing it.`,
  });
  const chat = model.startChat({
    history: history.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
    generationConfig: { temperature: 0.6 },
  });
  const result = await chat.sendMessage(message);
  return result.response.text();
}

/* ------------------------------------------------------------- cover letter */

/**
 * Writes a cover letter that uses the student's sprint project as evidence, and
 * compares the job's requirements with what the sprint proves.
 * Returns { letter, matched: [], gaps: [], demo }.
 */
export async function writeCoverLetter({ state, name, company, position, jobDescription, tone, skills }) {
  const sprint = state?.sprint;
  if (!API_KEY) return { ...templateLetter({ sprint, state, name, company, position, skills }), demo: true };

  const evidence = sprint
    ? `${sprintContext(state)}
RESUME BULLET: ${sprint.resumeBullet}
WHY IT MATTERS: ${sprint.whyRecruitersCare}`
    : 'The student has no Shipfolio project yet; rely on their listed skills.';

  const prompt = `Write a cover letter for a student applying for a job.

APPLICANT: ${name || '[Your Name]'}
EXTRA SKILLS THEY LISTED: ${skills || 'none'}
COMPANY: ${company || '[Company]'}
POSITION: ${position}
TONE: ${tone}
JOB DESCRIPTION:
${jobDescription || '(not provided: write for a typical version of this role)'}

THEIR PROJECT EVIDENCE (from their Shipfolio Build Sprint; only claim work that is marked done [x], and describe unfinished parts as "currently building"):
${evidence}

Rules:
- 220–320 words, 3–4 short paragraphs, plain text, no markdown, no placeholders except [Your Name] if the name is missing.
- Open with a specific hook about the company or role, not "I am writing to apply".
- The middle paragraph must tell the story of the project: the problem, what they built, the stack, and one concrete detail.
- Connect each claim to something the job description asks for.
- Never invent jobs, degrees, numbers or users that are not in the evidence.

Reply with ONLY valid JSON:
{
  "letter": "the full letter with \\n line breaks",
  "matched": ["job requirement the project proves", "..."],
  "gaps": ["job requirement the project does not prove yet", "..."]
}
Keep matched and gaps to at most 5 short items each.`;

  const model = getModel({ generationConfig: { responseMimeType: 'application/json', temperature: 0.8 } });
  const result = await model.generateContent(prompt);
  const raw = result.response.text().replace(/^```(json)?/i, '').replace(/```$/, '').trim();
  const data = JSON.parse(raw);
  return {
    letter: String(data.letter || '').trim(),
    matched: Array.isArray(data.matched) ? data.matched.slice(0, 5) : [],
    gaps: Array.isArray(data.gaps) ? data.gaps.slice(0, 5) : [],
    demo: false,
  };
}

function templateLetter({ sprint, state, name, company, position, skills }) {
  const who = name || '[Your Name]';
  const org = company || 'your team';
  const doneCount = Object.values(state?.done || {}).filter(Boolean).length;
  const project = sprint
    ? `Over the past weeks I have been building ${sprint.projectName}, ${sprint.pitch.charAt(0).toLowerCase()}${sprint.pitch.slice(1)} I built it with ${sprint.stack.join(', ')}, and I have completed ${doneCount} milestones so far, each one shipped to GitHub. ${sprint.whyRecruitersCare}`
    : `I have been building projects with ${skills || 'modern web technologies'}, and I learn fastest by shipping real things that people use.`;
  return {
    letter: `Dear Hiring Team at ${company || '[Company]'},

I'm excited to apply for the ${position || 'open'} role. I want to work where engineers own real problems end to end, and that is exactly how I have been learning.

${project}

I'd bring the same habits to ${org}: breaking big goals into weekly deliverables, shipping in public, and asking for feedback early. I would love to show you the project and talk about how I can contribute.

Thank you for your time,
${who}`,
    matched: sprint ? sprint.stack.slice(0, 4).map((s) => `Hands-on ${s}`) : [],
    gaps: [],
  };
}

/**
 * Asks Gemini for a personalised 6-week Build Sprint and returns it as an object.
 * Falls back to a hand-written demo sprint when there is no key or the call fails,
 * so the Launchpad always works (handy for demos and local dev).
 */
export async function generateSprint(profile) {
  if (!API_KEY) return { sprint: demoSprint(profile), demo: true };

  const prompt = `You are a senior engineering mentor who helps college students get hired.
Design ONE portfolio project that a student can ship in 6 weeks, tailored to them.

Student:
- Dream role: ${profile.role}
- Current skills: ${profile.skills || 'beginner, not specified'}
- Interests / domain they care about: ${profile.interests || 'open to anything'}
- Time available: ${profile.hours} hours per week

Rules:
- The project must be original and solve a real problem for real users (ideally students or their community), not a clone or a todo app.
- It must showcase the skills recruiters look for in the dream role.
- Each week must end with something visible that can be pushed to GitHub.
- Tasks must be concrete and fit inside the weekly time budget (3-5 tasks per week).

Reply with ONLY valid JSON in exactly this shape:
{
  "projectName": "short catchy name",
  "pitch": "one sentence: what it does and for whom",
  "whyRecruitersCare": "one sentence on which hiring signals it proves",
  "stack": ["tech1", "tech2", "tech3", "tech4"],
  "weeks": [
    { "title": "short week title", "goal": "one sentence deliverable", "tasks": ["task 1", "task 2", "task 3"] }
  ],
  "resumeBullet": "one strong resume bullet with an action verb and a measurable outcome placeholder like [X users]",
  "stretchIdea": "one ambitious extension for after the sprint"
}
The weeks array must contain exactly 6 items.`;

  try {
    const genAI = new GoogleGenerativeAI(API_KEY);
    const model = genAI.getGenerativeModel({
      model: MODEL,
      generationConfig: { responseMimeType: 'application/json', temperature: 0.9 },
    });
    const result = await model.generateContent(prompt);
    const sprint = parseSprint(result.response.text());
    return { sprint, demo: false };
  } catch (err) {
    console.error('Launchpad: Gemini call failed, using demo sprint.', err);
    return { sprint: demoSprint(profile), demo: true };
  }
}

function parseSprint(raw) {
  const cleaned = raw.replace(/^```(json)?/i, '').replace(/```$/, '').trim();
  const data = JSON.parse(cleaned);
  if (!data.projectName || !Array.isArray(data.weeks) || data.weeks.length === 0) {
    throw new Error('Sprint JSON missing required fields');
  }
  data.stack = Array.isArray(data.stack) ? data.stack.slice(0, 6) : [];
  data.weeks = data.weeks.slice(0, 6).map((w, i) => ({
    title: w.title || `Week ${i + 1}`,
    goal: w.goal || '',
    tasks: Array.isArray(w.tasks) ? w.tasks.slice(0, 6) : [],
  }));
  return data;
}

function demoSprint(profile) {
  const role = profile.role || 'Full-Stack Developer';
  return {
    projectName: 'CampusSwap',
    pitch: 'A marketplace where students on the same campus buy, sell and lend textbooks, lab gear and hostel essentials.',
    whyRecruitersCare: `Proves you can ship a real product end to end as a ${role}: auth, data modelling, search, deployment and real users.`,
    stack: ['React', 'Node.js', 'PostgreSQL', 'Firebase Auth', 'Tailwind'],
    weeks: [
      { title: 'Foundations', goal: 'A deployed skeleton app with sign-in by college email.', tasks: ['Set up the repo, README and project board', 'Scaffold the React app and deploy it', 'Add college-email sign-in', 'Write the problem statement in the README'] },
      { title: 'Listings', goal: 'Students can post and browse items.', tasks: ['Design the database schema for items and users', 'Build the create-listing form with image upload', 'Build the browse page with cards', 'Seed 20 realistic listings'] },
      { title: 'Search & Trust', goal: 'Find items fast and know who you are dealing with.', tasks: ['Add search and filters by category and price', 'Add seller profiles with ratings', 'Add report-listing moderation'] },
      { title: 'Conversations', goal: 'Buyers and sellers can chat in-app.', tasks: ['Build real-time chat for each listing', 'Add email notifications for new messages', 'Mark items as reserved or sold'] },
      { title: 'Real Users', goal: '10 classmates use it and give feedback.', tasks: ['Share in your college groups', 'Add a feedback widget', 'Fix the top 3 issues users report', 'Add basic analytics'] },
      { title: 'Polish & Launch', goal: 'A portfolio-ready launch with a demo video.', tasks: ['Write tests for the critical flows', 'Improve Lighthouse score above 90', 'Record a 2-minute demo video', 'Post your launch on LinkedIn'] },
    ],
    resumeBullet: 'Built and launched CampusSwap, a campus marketplace (React, Node.js, PostgreSQL) used by [X] students to trade [Y]+ items, with real-time chat and verified college sign-in.',
    stretchIdea: 'Open CampusSwap to other colleges with a multi-campus setup and a lending-library mode.',
  };
}

/**
 * Reads a user's public GitHub activity for the last 28 days.
 * Returns commits per day (YYYY-MM-DD) and totals. No token needed (60 requests/hour).
 */
export async function fetchGitHubActivity(username) {
  const res = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=100`);
  if (res.status === 404) throw new Error('GitHub user not found');
  if (!res.ok) throw new Error('GitHub is not responding right now, try again in a minute');
  const events = await res.json();

  const since = Date.now() - 28 * 24 * 60 * 60 * 1000;
  const days = {};
  let commits = 0;
  const repos = new Set();
  events.forEach((e) => {
    const t = new Date(e.created_at).getTime();
    if (t < since) return;
    const key = e.created_at.slice(0, 10);
    const n = e.type === 'PushEvent' ? Math.max(1, e.payload?.size || 1) : e.type === 'PullRequestEvent' || e.type === 'CreateEvent' ? 1 : 0;
    if (!n) return;
    days[key] = (days[key] || 0) + n;
    if (e.type === 'PushEvent') commits += n;
    if (e.repo?.name) repos.add(e.repo.name);
  });

  return { days, commits, repos: repos.size, checkedAt: new Date().toISOString() };
}
