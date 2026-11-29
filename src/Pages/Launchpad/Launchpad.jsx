import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { generateSprint, fetchGitHubActivity } from '../../Components/Api/LaunchpadAi';
import { useSprintStore } from './sprintStore';
import { computeStats, publicStats, todayKey as today, XP_PER_TASK, XP_PER_COMMIT } from './sprintStats';
import { useMySquad } from '../Squads/squadApi';
import Mentor from './Mentor';
import { useBoardSync, removeEntry } from '../Leaderboard/boardApi';
import './Launchpad.css';

const ROLES = [
  { id: 'Frontend Developer', emoji: '🎨' },
  { id: 'Backend Developer', emoji: '🛠️' },
  { id: 'Full-Stack Developer', emoji: '🧩' },
  { id: 'AI / ML Engineer', emoji: '🧠' },
  { id: 'Android Developer', emoji: '📱' },
  { id: 'DevOps / Cloud Engineer', emoji: '☁️' },
  { id: 'Data Analyst', emoji: '📊' },
  { id: 'Founder (build my own startup)', emoji: '🚀' },
];

const LOADING_LINES = [
  'Reading what recruiters for your role look for…',
  'Skipping the todo-app ideas…',
  'Finding a real problem worth solving…',
  'Splitting it into 6 shippable weeks…',
  'Writing your future resume bullet…',
];

function SyncPill({ user, sync, onRetry }) {
  if (!user) {
    return (
      <Link to="/login" className="lp-sync local" title="Your sprint is only saved in this browser">
        💾 Saved on this device · <u>Log in to sync</u>
      </Link>
    );
  }
  if (sync === 'error') {
    return (
      <button type="button" className="lp-sync error" onClick={onRetry}>
        ⚠️ Couldn't sync · <u>Retry</u>
      </button>
    );
  }
  const label = sync === 'saving' ? 'Saving…' : sync === 'loading' ? 'Syncing…' : 'Saved to your account';
  return <span className={`lp-sync ${sync === 'saved' || sync === 'idle' ? 'ok' : ''}`}>☁️ {label}</span>;
}

function Confetti({ burstKey }) {
  const pieces = useMemo(
    () => Array.from({ length: 48 }, (_, i) => ({
      left: Math.random() * 100,
      delay: Math.random() * 0.4,
      duration: 1.6 + Math.random() * 1.2,
      color: ['#8b5cf6', '#22d3ee', '#f472b6', '#facc15', '#34d399'][i % 5],
      rotate: Math.random() * 360,
    })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [burstKey]
  );
  if (!burstKey) return null;
  return (
    <div className="lp-confetti" key={burstKey} aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          style={{
            left: `${p.left}%`,
            background: p.color,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            transform: `rotate(${p.rotate}deg)`,
          }}
        />
      ))}
    </div>
  );
}

function Onboarding({ onGenerate, loading, signedIn }) {
  const [role, setRole] = useState(ROLES[2].id);
  const [skills, setSkills] = useState('');
  const [interests, setInterests] = useState('');
  const [hours, setHours] = useState(8);
  const [github, setGithub] = useState('');
  const [line, setLine] = useState(0);

  useEffect(() => {
    if (!loading) return undefined;
    const t = setInterval(() => setLine((l) => (l + 1) % LOADING_LINES.length), 1600);
    return () => clearInterval(t);
  }, [loading]);

  const submit = (e) => {
    e.preventDefault();
    onGenerate({ role, skills, interests, hours, github: github.trim().replace(/^@/, '') });
  };

  if (loading) {
    return (
      <div className="lp-loading">
        <div className="lp-orbit"><span>🚀</span></div>
        <h2>Designing your Build Sprint</h2>
        <p key={line} className="lp-fade">{LOADING_LINES[line]}</p>
      </div>
    );
  }

  return (
    <form className="lp-onboard" onSubmit={submit}>
      <div className="lp-eyebrow">Launchpad · takes 30 seconds</div>
      <h1 className="lp-title">
        What job do you want <span className="lp-grad">6 weeks from now?</span>
      </h1>
      <p className="lp-sub">
        Tell us your goal. Shipfolio's AI mentor designs one original project that proves you can do that job,
        splits it into weekly missions, and tracks your real GitHub progress.
      </p>

      <label className="lp-label">1. Pick your dream role</label>
      <div className="lp-roles">
        {ROLES.map((r) => (
          <button
            type="button"
            key={r.id}
            className={`lp-role ${role === r.id ? 'active' : ''}`}
            onClick={() => setRole(r.id)}
          >
            <span>{r.emoji}</span> {r.id}
          </button>
        ))}
      </div>

      <div className="lp-grid2">
        <div>
          <label className="lp-label" htmlFor="lp-skills">2. What do you already know?</label>
          <input id="lp-skills" className="lp-input" placeholder="e.g. HTML, CSS, a bit of React and Python" value={skills} onChange={(e) => setSkills(e.target.value)} />
        </div>
        <div>
          <label className="lp-label" htmlFor="lp-int">3. What do you care about?</label>
          <input id="lp-int" className="lp-input" placeholder="e.g. cricket, mental health, campus life, music" value={interests} onChange={(e) => setInterests(e.target.value)} />
        </div>
      </div>

      <div className="lp-grid2">
        <div>
          <label className="lp-label" htmlFor="lp-hours">4. Hours per week: <b>{hours}h</b></label>
          <input id="lp-hours" type="range" min="3" max="25" value={hours} onChange={(e) => setHours(Number(e.target.value))} className="lp-range" />
        </div>
        <div>
          <label className="lp-label" htmlFor="lp-gh">5. GitHub username <em>(optional, for auto-verification)</em></label>
          <input id="lp-gh" className="lp-input" placeholder="octocat" value={github} onChange={(e) => setGithub(e.target.value)} />
        </div>
      </div>

      <button className="lp-cta" type="submit">Generate my 6-week Build Sprint ✨</button>
      <p className="lp-note">
        {signedIn
          ? '☁️ Your sprint will be saved to your account, so you can pick it up on any device.'
          : <>💾 Your sprint will be saved in this browser. <Link to="/login">Log in</Link> to sync it across devices.</>}
      </p>
    </form>
  );
}

function Heatmap({ days }) {
  const cells = [];
  for (let i = 27; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const n = days[key] || 0;
    const lvl = n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : 3;
    cells.push(<span key={key} className={`lp-cell l${lvl}`} title={`${key}: ${n} activity`} />);
  }
  return <div className="lp-heat">{cells}</div>;
}

function Dashboard({ state, setState, onReset, celebrate, onWeekComplete, syncPill, squad }) {
  const { sprint, profile, done = {}, localDays = {}, github, demo } = state;
  const [ghName, setGhName] = useState(profile.github || '');
  const [ghLoading, setGhLoading] = useState(false);
  const [ghError, setGhError] = useState('');
  const [copied, setCopied] = useState('');

  const { pct, commits, xp, lvl, streak, currentWeek, allDone } = useMemo(() => computeStats(state), [state]);
  const [openWeek, setOpenWeek] = useState(allDone ? -1 : currentWeek);
  const [mentorOpen, setMentorOpen] = useState(false);
  const [mentorAsk, setMentorAsk] = useState(null);
  const closeMentor = useCallback(() => setMentorOpen(false), []);

  const askAboutTask = (wi, task) => {
    setMentorAsk({ nonce: Date.now(), text: `Help me with this Week ${wi + 1} task: "${task}". Give me a short step-by-step plan for my project and tell me what "done" looks like.` });
    setMentorOpen(true);
  };

  const toggle = (wi, ti) => {
    const key = `${wi}-${ti}`;
    const nextDone = { ...done, [key]: !done[key] };
    const nextDays = { ...localDays };
    if (nextDone[key]) nextDays[today()] = (nextDays[today()] || 0) + 1;
    setState({ ...state, done: nextDone, localDays: nextDays });
    const finishedWeek = nextDone[key] && sprint.weeks[wi].tasks.every((_, t) => nextDone[`${wi}-${t}`]);
    if (finishedWeek) {
      celebrate();
      onWeekComplete(wi);
      if (wi + 1 < sprint.weeks.length) setOpenWeek(wi + 1);
    }
  };

  const verify = async () => {
    const name = ghName.trim().replace(/^@/, '');
    if (!name) return;
    setGhLoading(true);
    setGhError('');
    try {
      const activity = await fetchGitHubActivity(name);
      setState({ ...state, github: activity, profile: { ...profile, github: name } });
    } catch (err) {
      setGhError(err.message);
    } finally {
      setGhLoading(false);
    }
  };

  const shareText = `🚀 ${allDone ? 'I just shipped' : `Week ${currentWeek + 1} of 6:`} ${sprint.projectName}, ${sprint.pitch.charAt(0).toLowerCase()}${sprint.pitch.slice(1)}
Built with ${sprint.stack.join(', ')}.
📈 ${pct}% shipped · 🔥 ${streak}-day streak${commits ? ` · ${commits} commits this month` : ''}
${profile.github ? `Code: https://github.com/${profile.github}\n` : ''}Building in public with Shipfolio's 6-week Build Sprint. #BuildInPublic #100DaysOfCode`;

  const copy = async (text, what) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(''), 1800);
    } catch {
      setCopied('');
    }
  };

  return (
    <div className="lp-dash">
      <header className="lp-hero-card">
        <div className="lp-hero-top">
          <span className="lp-eyebrow">Your Build Sprint · {profile.role}</span>
          <span className="lp-hero-tags">
            {demo && <span className="lp-badge" title="Add REACT_APP_Gemini_Key to .env for a personalised sprint">Demo sprint</span>}
            {syncPill}
          </span>
        </div>
        <h1 className="lp-title sm">{sprint.projectName}</h1>
        <p className="lp-sub">{sprint.pitch}</p>
        <div className="lp-chips">
          {sprint.stack.map((s) => <span key={s} className="lp-chip">{s}</span>)}
        </div>
        <p className="lp-why"><b>Why recruiters care:</b> {sprint.whyRecruitersCare}</p>
      </header>

      <section className="lp-stats">
        <div className="lp-stat">
          <div className="lp-stat-k">Level {lvl.idx + 1}</div>
          <div className="lp-stat-v">{lvl.current.name}</div>
          <div className="lp-bar"><span style={{ width: `${lvl.progress * 100}%` }} /></div>
          <div className="lp-stat-s">{xp} XP{lvl.next ? ` · ${lvl.next.xp - xp} to ${lvl.next.name}` : ' · max level'}</div>
        </div>
        <div className="lp-stat">
          <div className="lp-stat-k">Shipped</div>
          <div className="lp-ring" style={{ '--p': pct }}><span>{pct}%</span></div>
        </div>
        <div className="lp-stat">
          <div className="lp-stat-k">Streak</div>
          <div className="lp-stat-v big">🔥 {streak}</div>
          <div className="lp-stat-s">{streak === 1 ? 'day' : 'days'} in a row</div>
        </div>
        <div className="lp-stat">
          <div className="lp-stat-k">Mission</div>
          <div className="lp-stat-v big">{allDone ? '🏁' : `W${currentWeek + 1}`}</div>
          <div className="lp-stat-s">{allDone ? 'Sprint complete!' : sprint.weeks[currentWeek].title}</div>
        </div>
      </section>

      <div className="lp-cols">
        <section className="lp-weeks">
          <h2 className="lp-h2">Weekly missions</h2>
          {sprint.weeks.map((w, wi) => {
            const wDone = w.tasks.filter((_, ti) => done[`${wi}-${ti}`]).length;
            const complete = wDone === w.tasks.length;
            const open = openWeek === wi;
            return (
              <div key={wi} className={`lp-week ${complete ? 'complete' : ''} ${wi === currentWeek && !allDone ? 'current' : ''}`}>
                <button className="lp-week-head" onClick={() => setOpenWeek(open ? -1 : wi)} aria-expanded={open}>
                  <span className="lp-week-num">{complete ? '✓' : wi + 1}</span>
                  <span className="lp-week-title">
                    <b>{w.title}</b>
                    <small>{w.goal}</small>
                  </span>
                  <span className="lp-week-count">{wDone}/{w.tasks.length}</span>
                </button>
                {open && (
                  <ul className="lp-tasks">
                    {w.tasks.map((t, ti) => {
                      const key = `${wi}-${ti}`;
                      return (
                        <li key={key}>
                          <label className={done[key] ? 'checked' : ''}>
                            <input type="checkbox" checked={!!done[key]} onChange={() => toggle(wi, ti)} />
                            <span className="lp-check" />
                            <span>{t}</span>
                            <em>+{XP_PER_TASK} XP</em>
                          </label>
                          {!done[key] && (
                            <button type="button" className="lp-ask" onClick={() => askAboutTask(wi, t)} title="Ask your mentor about this task">🧠 Ask</button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
          {sprint.stretchIdea && (
            <div className="lp-stretch"><b>🌱 After the sprint:</b> {sprint.stretchIdea}</div>
          )}
        </section>

        <aside className="lp-side">
          <div className="lp-panel">
            <h3>✅ Proof of work</h3>
            <p className="lp-muted">Your public GitHub activity verifies your progress. Each commit earns {XP_PER_COMMIT} XP.</p>
            <div className="lp-row">
              <input className="lp-input" placeholder="GitHub username" value={ghName} onChange={(e) => setGhName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && verify()} />
              <button className="lp-btn" onClick={verify} disabled={ghLoading}>{ghLoading ? '…' : github ? 'Refresh' : 'Verify'}</button>
            </div>
            {ghError && <p className="lp-error">{ghError}</p>}
            {github && (
              <>
                <Heatmap days={github.days} />
                <p className="lp-muted small">{github.commits} commits across {github.repos} repos in the last 28 days</p>
              </>
            )}
          </div>

          <div className="lp-panel lp-proof">
            <div className="lp-proof-card">
              <div className="lp-proof-top">
                <span>SHIPFOLIO · PROOF CARD</span>
                <span>{lvl.current.name}</span>
              </div>
              <div className="lp-proof-name">{sprint.projectName}</div>
              <div className="lp-proof-meta">{profile.role}{profile.github ? ` · @${profile.github}` : ''}</div>
              <div className="lp-proof-nums">
                <div><b>{pct}%</b><small>shipped</small></div>
                <div><b>{streak}</b><small>day streak</small></div>
                <div><b>{commits}</b><small>commits</small></div>
              </div>
            </div>
            <div className="lp-row wrap">
              <button className="lp-btn ghost" onClick={() => copy(shareText, 'post')}>{copied === 'post' ? 'Copied!' : 'Copy LinkedIn post'}</button>
              <button className="lp-btn ghost" onClick={() => copy(sprint.resumeBullet, 'bullet')}>{copied === 'bullet' ? 'Copied!' : 'Copy resume bullet'}</button>
            </div>
            <Link to="/cover-letter" className="lp-btn lp-proof-cta">✉️ Turn this into a cover letter</Link>
          </div>

          <Link to="/squads" className="lp-panel lp-squad-link">
            {squad ? (
              <>
                <h3>👥 {squad.name}</h3>
                <p className="lp-muted">{squad.memberIds.length} builders at {squad.college}. See how they're doing →</p>
              </>
            ) : (
              <>
                <h3>👥 Build with a squad</h3>
                <p className="lp-muted">Students who build together are far more likely to finish. Find 1–3 people from your campus →</p>
              </>
            )}
          </Link>

          <div className="lp-panel">
            <h3>⚡ Power-ups</h3>
            <div className="lp-power">
              <Link to="/squads">👥<span>{squad ? 'Your squad' : 'Find a squad'}</span></Link>
              <button type="button" onClick={() => setMentorOpen(true)}>🧠<span>Stuck? Ask mentor</span></button>
              <Link to="/read-books">📚<span>Books for this stack</span></Link>
              <Link to="/cover-letter">✉️<span>Cover letter from this</span></Link>
            </div>
          </div>

          <button className="lp-reset" onClick={onReset}>Start a new sprint</button>
        </aside>
      </div>

      {!mentorOpen && (
        <button className="lp-mentor-fab" onClick={() => setMentorOpen(true)}>🧠 Ask your mentor</button>
      )}
      <Mentor state={state} open={mentorOpen} onClose={closeMentor} ask={mentorAsk} currentWeek={currentWeek} />
    </div>
  );
}

export default function Launchpad() {
  const { state, setState, reset, retry, user, sync, ready } = useSprintStore();
  const [loading, setLoading] = useState(false);
  const [burst, setBurst] = useState(0);
  const { squad, publishStats, postEvent } = useMySquad(user);

  useEffect(() => { window.scrollTo(0, 0); }, [state.sprint]);

  // Keep squad mates' and the leaderboard's view of your progress fresh.
  const myPublicStats = useMemo(() => publicStats(computeStats(state)), [state]);
  useEffect(() => {
    if (ready) publishStats(myPublicStats);
  }, [ready, myPublicStats, publishStats]);
  useBoardSync(user, state, myPublicStats);

  const onWeekComplete = (wi) => {
    const week = state.sprint.weeks[wi];
    postEvent('week', `shipped Week ${wi + 1}: ${week.title} 🚢`).catch(() => {});
  };

  const onGenerate = async (profile) => {
    setLoading(true);
    const { sprint, demo } = await generateSprint(profile);
    let github = null;
    if (profile.github) {
      try { github = await fetchGitHubActivity(profile.github); } catch { github = null; }
    }
    setState({ profile, sprint, demo, done: {}, localDays: {}, github, startedAt: today() });
    postEvent('start', `started a new sprint: ${sprint.projectName} 🚀`).catch(() => {});
    setLoading(false);
    setBurst(Date.now());
  };

  const onReset = () => {
    if (!window.confirm('Start over? Your current sprint progress will be cleared.')) return;
    if (user && state.board?.optIn) removeEntry(user.uid).catch(() => {});
    reset();
  };

  let body;
  if (!ready) {
    body = (
      <div className="lp-loading">
        <div className="lp-orbit"><span>☁️</span></div>
        <p>Loading your sprint…</p>
      </div>
    );
  } else if (state.sprint) {
    body = (
      <Dashboard
        key={user?.uid || 'guest'}
        state={state}
        setState={setState}
        onReset={onReset}
        celebrate={() => setBurst(Date.now())}
        onWeekComplete={onWeekComplete}
        squad={squad}
        syncPill={<SyncPill user={user} sync={sync} onRetry={retry} />}
      />
    );
  } else {
    body = <Onboarding onGenerate={onGenerate} loading={loading} signedIn={!!user} />;
  }

  return (
    <div className="lp-page">
      <div className="lp-glow" aria-hidden="true" />
      <Confetti burstKey={burst} />
      {body}
    </div>
  );
}
