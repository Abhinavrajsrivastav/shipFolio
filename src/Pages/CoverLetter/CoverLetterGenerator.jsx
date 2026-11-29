import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSprintStore } from '../Launchpad/sprintStore';
import { computeStats } from '../Launchpad/sprintStats';
import { writeCoverLetter, hasAiKey } from '../../Components/Api/LaunchpadAi';
import '../Launchpad/Launchpad.css';
import './CoverLetterGenerator.css';

const TONES = [
  { id: 'Confident', hint: 'Direct and assured' },
  { id: 'Warm', hint: 'Friendly and personal' },
  { id: 'Concise', hint: 'Short and to the point' },
  { id: 'Startup-y', hint: 'Energetic, builder vibe' },
];
const JD_LIMIT = 5000;

const roleToPosition = (role = '') => role.replace(/\s*\(.*\)\s*/, '').trim();

function Field({ id, label, optional, hint, className = '', children }) {
  return (
    <div className={`lp-field ${className}`}>
      <label htmlFor={id}>{label}{optional && <em>Optional</em>}</label>
      {children}
      {hint && <small>{hint}</small>}
    </div>
  );
}

function Section({ n, title, children }) {
  const headingId = `cl-step-${n}`;
  return (
    <section className="cl-section" role="group" aria-labelledby={headingId}>
      <h2 className="cl-step" id={headingId}><span>{n}</span>{title}</h2>
      {children}
    </section>
  );
}

const CoverLetterGenerator = () => {
  const { state, user, ready } = useSprintStore();
  const sprint = state.sprint;
  const stats = useMemo(() => computeStats(state), [state]);

  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [position, setPosition] = useState('');
  const [jobDescription, setJobDescription] = useState('');
  const [skills, setSkills] = useState('');
  const [tone, setTone] = useState(TONES[0].id);
  const [useSprint, setUseSprint] = useState(true);

  const [result, setResult] = useState(null);
  const [letter, setLetter] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => { window.scrollTo(0, 0); }, []);
  useEffect(() => { if (user?.displayName && !name) setName(user.displayName); }, [user]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!ready) return;
    if (!position && state.profile?.role) setPosition(roleToPosition(state.profile.role));
    if (!skills && state.profile?.skills) setSkills(state.profile.skills);
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const generate = async (e) => {
    e?.preventDefault();
    if (!position.trim()) {
      setError('Add the position you are applying for.');
      document.getElementById('cl-pos')?.focus();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await writeCoverLetter({
        state: useSprint && sprint ? state : null,
        name, company, position, jobDescription, tone, skills,
      });
      setResult(res);
      setLetter(res.letter);
      if (window.innerWidth < 1000) {
        setTimeout(() => document.getElementById('cl-preview')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
      }
    } catch (err) {
      console.error('Cover letter generation failed', err);
      setError("Couldn't write the letter right now. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(letter); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* ignore */ }
  };

  const download = () => {
    const blob = new Blob([letter], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Cover Letter - ${company || position || 'Shipfolio'}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const words = letter.trim() ? letter.trim().split(/\s+/).length : 0;

  return (
    <div className="lp-page">
      <div className="lp-glow" aria-hidden="true" />
      <div className="cl-wrap">
        <header className="cl-header">
          <div className="lp-eyebrow">Cover Letter</div>
          <h1 className="lp-title">A cover letter backed by <span className="lp-grad">real work.</span></h1>
          <p className="lp-sub">
            Generic AI letters all sound the same. Shipfolio writes yours around the project you're actually shipping,
            and shows which job requirements you can already prove.
          </p>
        </header>

        <div className="cl-layout">
          {/* ------------------------------------------------ form */}
          <form className="lp-panel cl-form" onSubmit={generate} noValidate>
            {ready && sprint && (
              <label className={`cl-evidence ${useSprint ? 'on' : ''}`}>
                <input type="checkbox" checked={useSprint} onChange={(e) => setUseSprint(e.target.checked)} />
                <span className="cl-switch" aria-hidden="true" />
                <span className="cl-evidence-text">
                  <b>Use my Build Sprint as evidence</b>
                  <small>{sprint.projectName} · {stats.pct}% shipped · {stats.weeksDone}/{stats.weeksTotal} weeks</small>
                </span>
              </label>
            )}
            {ready && !sprint && (
              <div className="cl-nosprint">
                <span aria-hidden="true">💡</span>
                <p>Letters with a real project behind them stand out. <Link to="/launchpad">Start a Build Sprint</Link> and your project gets woven in automatically.</p>
              </div>
            )}

            <Section n="1" title="About you">
              <div className="lp-fields two">
                <Field id="cl-name" label="Your name">
                  <input id="cl-name" className="lp-input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Priya Sharma" />
                </Field>
                <Field id="cl-skills" label="Other skills" optional>
                  <input id="cl-skills" className="lp-input" value={skills} onChange={(e) => setSkills(e.target.value)} placeholder="DSA, Figma, public speaking" />
                </Field>
              </div>
            </Section>

            <Section n="2" title="The job">
              <div className="lp-fields two">
                <Field id="cl-pos" label="Position">
                  <input
                    id="cl-pos"
                    className={`lp-input ${error && !position.trim() ? 'invalid' : ''}`}
                    value={position}
                    onChange={(e) => { setPosition(e.target.value); if (error) setError(''); }}
                    placeholder="Frontend Developer Intern"
                    aria-invalid={!!error && !position.trim()}
                    required
                  />
                </Field>
                <Field id="cl-company" label="Company" optional>
                  <input id="cl-company" className="lp-input" autoComplete="organization" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Razorpay" />
                </Field>
                <Field
                  id="cl-jd"
                  label={<>Job description <em>{jobDescription.length ? `${jobDescription.length.toLocaleString()} / ${JD_LIMIT.toLocaleString()}` : 'Recommended'}</em></>}
                  hint="Paste the full posting for a tailored letter and a requirement match check."
                  className="span-2"
                >
                  <textarea id="cl-jd" className="lp-input cl-jd" rows={6} maxLength={JD_LIMIT} value={jobDescription} onChange={(e) => setJobDescription(e.target.value)} placeholder="Paste the job posting here…" />
                </Field>
              </div>
            </Section>

            <Section n="3" title="Tone">
              <div className="cl-tones" role="radiogroup" aria-label="Tone">
                {TONES.map((t) => (
                  <button
                    type="button"
                    key={t.id}
                    role="radio"
                    aria-checked={tone === t.id}
                    className={`cl-tone ${tone === t.id ? 'active' : ''}`}
                    onClick={() => setTone(t.id)}
                  >
                    <b>{t.id}</b>
                    <small>{t.hint}</small>
                  </button>
                ))}
              </div>
            </Section>

            <div className="cl-submit">
              {error && <p className="lp-error" role="alert">{error}</p>}
              <button className="lp-cta" type="submit" disabled={busy}>
                {busy ? 'Writing your letter…' : result ? '↻ Rewrite my letter' : '✉️ Write my cover letter'}
              </button>
              {!hasAiKey() && <p className="lp-note">No Gemini key found, so you'll get a template letter. Add <code>REACT_APP_Gemini_Key</code> to <code>.env</code> for an AI-written one.</p>}
            </div>
          </form>

          {/* ------------------------------------------------ preview */}
          <section id="cl-preview" className="cl-preview" aria-live="polite">
            {!result && !busy && (
              <div className="lp-panel cl-empty">
                <div className="cl-paper-ghost" aria-hidden="true"><span /><span /><span /><span /><span /></div>
                <h3>Your letter will appear here</h3>
                <ul>
                  <li><b>A real story:</b> your project, stack and progress, told honestly</li>
                  <li><b>✅ Proven skills:</b> job requirements your work already covers</li>
                  <li><b>🎯 Gaps:</b> what to add to your sprint next</li>
                </ul>
              </div>
            )}

            {busy && (
              <div className="lp-panel cl-empty">
                <div className="cl-paper-ghost writing" aria-hidden="true"><span /><span /><span /><span /><span /></div>
                <h3>Writing your letter…</h3>
                <p className="lp-muted">Matching your project against the job.</p>
              </div>
            )}

            {result && !busy && (
              <>
                <div className="lp-panel cl-letter">
                  <div className="cl-letter-head">
                    <h3>Your letter {result.demo && <span className="lp-badge">Template</span>}</h3>
                    <small>{words} words · click to edit</small>
                  </div>
                  <textarea className="cl-letter-text" aria-label="Cover letter" value={letter} onChange={(e) => setLetter(e.target.value)} rows={18} />
                  <div className="cl-actions">
                    <button type="button" className="lp-btn" onClick={copy}>{copied ? '✓ Copied' : 'Copy'}</button>
                    <button type="button" className="lp-btn ghost" onClick={download}>Download .txt</button>
                  </div>
                </div>

                {(result.matched.length > 0 || result.gaps.length > 0) && (
                  <div className="cl-match">
                    {result.matched.length > 0 && (
                      <div className="lp-panel cl-proven">
                        <h3>✅ You can prove</h3>
                        <ul>{result.matched.map((m) => <li key={m}>{m}</li>)}</ul>
                      </div>
                    )}
                    {result.gaps.length > 0 && (
                      <div className="lp-panel cl-gaps">
                        <h3>🎯 Not proven yet</h3>
                        <ul>{result.gaps.map((g) => <li key={g}>{g}</li>)}</ul>
                        <p className="lp-muted small">Close these in your sprint, then rewrite. Ask your mentor in <Link to="/launchpad">Launchpad</Link> how.</p>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default CoverLetterGenerator;
