import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { askMentor, hasAiKey } from '../../Components/Api/LaunchpadAi';
import MiniMarkdown from '../../Components/util/MiniMarkdown';

// Keeps the pre-rename "educome" prefix on purpose: changing it would wipe saved data for existing users.
const CHAT_KEY = 'educome.mentor.chat';
const MAX_HISTORY = 20; // turns sent back to the model

function loadChat(projectName) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(CHAT_KEY));
    return saved?.projectName === projectName ? saved.messages : [];
  } catch {
    return [];
  }
}

/**
 * Slide-in mentor chat. `ask` = { text, nonce }: when the nonce changes the drawer
 * sends that text automatically (used by the per-task "Ask" buttons).
 */
export default function Mentor({ state, open, onClose, ask, currentWeek }) {
  const projectName = state.sprint.projectName;
  const [messages, setMessages] = useState(() => loadChat(projectName));
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const lastNonce = useRef(null);

  useEffect(() => {
    sessionStorage.setItem(CHAT_KEY, JSON.stringify({ projectName, messages }));
  }, [projectName, messages]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, thinking]);

  // Grow the composer with its content, up to ~6 lines.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 250);
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    if (open) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const send = async (text) => {
    const msg = text.trim();
    if (!msg || thinking) return;
    setInput('');
    const history = messages.filter((m) => !m.error).slice(-MAX_HISTORY);
    setMessages((m) => [...m, { role: 'user', text: msg }]);
    setThinking(true);
    try {
      const reply = await askMentor(state, history, msg);
      setMessages((m) => [...m, { role: 'model', text: reply }]);
    } catch (err) {
      const text = err.message === 'NO_KEY'
        ? 'The mentor needs a Gemini key. Add `REACT_APP_Gemini_Key` to your `.env` file and restart the app.'
        : "I couldn't reach the AI just now. Check your connection and try again.";
      setMessages((m) => [...m, { role: 'model', text, error: true }]);
    } finally {
      setThinking(false);
    }
  };

  useEffect(() => {
    if (open && ask && ask.nonce !== lastNonce.current) {
      lastNonce.current = ask.nonce;
      send(ask.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, ask]);

  const week = state.sprint.weeks[currentWeek];
  const firstOpen = week?.tasks.find((_, ti) => !state.done?.[`${currentWeek}-${ti}`]);
  const quick = [
    firstOpen && { icon: '▶', label: 'Start my next task', prompt: `How do I start "${firstOpen}"? Give me the first 3 concrete steps.` },
    { icon: '🗓', label: 'Plan this week', prompt: `What's the simplest way to finish Week ${currentWeek + 1} (${week?.title}) this week, given my hours?` },
    { icon: '🐞', label: 'Debug an error', prompt: "I'm stuck on an error. Here it is:\n", draft: true },
    { icon: '⭐', label: 'Impress recruiters', prompt: 'What would impress a recruiter most in this project, and how do I add it?' },
  ].filter(Boolean);

  const pickQuick = (q) => {
    if (!q.draft) { send(q.prompt); return; }
    setInput(q.prompt);
    setTimeout(() => {
      const el = inputRef.current;
      if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    }, 0);
  };

  // Rendered into <body> so the fixed drawer escapes the page's stacking context
  // and always sits above the site navbar.
  return createPortal(
    <>
      <div className={`lp-mentor-scrim ${open ? 'open' : ''}`} onClick={onClose} aria-hidden="true" />
      <aside className={`lp-mentor ${open ? 'open' : ''}`} aria-label="AI mentor" aria-hidden={!open}>
        <header className="lp-mentor-head">
          <span className="lp-mentor-icon" aria-hidden="true">🧠</span>
          <div className="lp-mentor-title">
            <b>Your mentor</b>
            <small>Knows {projectName}, your stack and progress</small>
          </div>
          <div className="lp-mentor-head-actions">
            {messages.length > 0 && <button type="button" onClick={() => setMessages([])} title="Clear chat">Clear</button>}
            <button type="button" onClick={onClose} aria-label="Close mentor">✕</button>
          </div>
        </header>
        {week && (
          <div className="lp-mentor-context">
            <span>Week {currentWeek + 1}</span>
            <b>{week.title}</b>
            {firstOpen && <small>Next: {firstOpen}</small>}
          </div>
        )}

        <div className="lp-mentor-list" ref={listRef}>
          {messages.length === 0 && (
            <div className="lp-mentor-empty">
              <p>Hey! I've read your plan for <b>{projectName}</b>. Ask me anything: how to start a task, why something breaks, or what to build next.</p>
              {!hasAiKey() && <p className="lp-error">Add a Gemini key to <code>.env</code> to turn me on.</p>}
            </div>
          )}
          {messages.map((m, i) => (
            m.role === 'model' ? (
              <div key={i} className="lp-msg-row">
                <span className="lp-msg-avatar" aria-hidden="true">🧠</span>
                <div className={`lp-msg model ${m.error ? 'error' : ''}`}><MiniMarkdown text={m.text} /></div>
              </div>
            ) : (
              <div key={i} className="lp-msg user"><p>{m.text}</p></div>
            )
          ))}
          {thinking && (
            <div className="lp-msg-row">
              <span className="lp-msg-avatar" aria-hidden="true">🧠</span>
              <div className="lp-msg model thinking" aria-label="Mentor is typing"><span /><span /><span /></div>
            </div>
          )}
        </div>

        <div className="lp-mentor-foot">
          <div className="lp-mentor-quick" aria-label="Quick questions">
            {quick.map((q) => (
              <button type="button" key={q.label} onClick={() => pickQuick(q)} disabled={thinking}>
                <span aria-hidden="true">{q.icon}</span>{q.label}
              </button>
            ))}
          </div>

          <form className="lp-mentor-input" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <textarea
              ref={inputRef}
              rows={1}
              aria-label="Message your mentor"
              placeholder="Ask about your project…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }}
            />
            <button className="lp-mentor-send" type="submit" disabled={!input.trim() || thinking} aria-label="Send">↑</button>
          </form>
          <small className="lp-mentor-hint">Enter to send · Shift + Enter for a new line</small>
        </div>
      </aside>
    </>,
    document.body
  );
}
