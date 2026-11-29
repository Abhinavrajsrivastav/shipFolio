import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSprintStore } from '../Launchpad/sprintStore';
import { computeStats, publicStats } from '../Launchpad/sprintStats';
import { useMySquad, savedCollege, saveCollege, displayNameOf, collegeKeyOf } from '../Squads/squadApi';
import { fetchCollegeBoard, fetchGlobalBoard, removeEntry, useBoardSync } from './boardApi';
import '../Launchpad/Launchpad.css';
import './Leaderboard.css';

const MEDALS = ['🥇', '🥈', '🥉'];

function Avatar({ entry, size = 40 }) {
  return entry.photoURL
    ? <img className="lb-avatar" src={entry.photoURL} alt="" width={size} height={size} referrerPolicy="no-referrer" />
    : <span className="lb-avatar lb-initial" style={{ width: size, height: size, fontSize: size * 0.42 }}>{(entry.name || '?').charAt(0).toUpperCase()}</span>;
}

function JoinCard({ user, state, setState, stats, defaultCollege }) {
  const [name, setName] = useState(state.board?.name || displayNameOf(user));
  const [college, setCollege] = useState(state.board?.college || defaultCollege);

  if (!stats) {
    return (
      <div className="lp-panel lb-join">
        <div className="lb-join-text">
          <h3>🏁 Get on the board</h3>
          <p className="lp-muted">The leaderboard ranks Build Sprint progress. Start a sprint and you can join your college's board.</p>
        </div>
        <Link to="/launchpad" className="lp-btn">Start a sprint →</Link>
      </div>
    );
  }

  const join = (e) => {
    e.preventDefault();
    if (!name.trim() || !college.trim()) return;
    saveCollege(college.trim());
    setState({ ...state, board: { optIn: true, name: name.trim(), college: college.trim() } });
  };

  return (
    <form className="lp-panel lb-join" onSubmit={join}>
      <div className="lb-join-text">
        <h3>🏁 Join your college's board</h3>
        <p className="lp-muted">Shows only your name, project, level, XP, streak and progress. Never your email. You can leave any time.</p>
      </div>
      <div className="lb-join-fields">
        <div className="lp-field">
          <label htmlFor="lb-name">Display name</label>
          <input id="lb-name" className="lp-input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="lp-field">
          <label htmlFor="lb-college">College</label>
          <input id="lb-college" className="lp-input" placeholder="e.g. VIT Vellore" value={college} onChange={(e) => setCollege(e.target.value)} />
        </div>
        <button className="lp-btn" type="submit" disabled={!name.trim() || !college.trim()}>Join the board</button>
      </div>
    </form>
  );
}

function Podium({ entries, meUid }) {
  const order = [1, 0, 2].filter((i) => entries[i]); // silver, gold, bronze
  return (
    <div className="lb-podium">
      {order.map((i) => {
        const e = entries[i];
        return (
          <div key={e.uid} className={`lb-step place-${i + 1} ${e.uid === meUid ? 'me' : ''}`}>
            <span className="lb-medal">{MEDALS[i]}</span>
            <Avatar entry={e} size={i === 0 ? 64 : 52} />
            <b className="lb-step-name">{e.name}{e.uid === meUid && <em> (you)</em>}</b>
            <small className="lb-step-project">{e.stats.projectName}</small>
            <div className="lb-step-xp">{e.stats.xp.toLocaleString()} XP</div>
            <small className="lb-step-meta">Lv {e.stats.level} · 🔥 {e.stats.streak}</small>
          </div>
        );
      })}
    </div>
  );
}

function Row({ entry, rank, me, showCollege }) {
  const s = entry.stats;
  return (
    <li className={`lb-row ${me ? 'me' : ''}`}>
      <span className="lb-rank">{rank <= 3 ? MEDALS[rank - 1] : rank}</span>
      <Avatar entry={entry} />
      <div className="lb-who">
        <b>{entry.name}{me && <em> (you)</em>}</b>
        <small>{s.projectName}{showCollege && entry.college ? ` · ${entry.college}` : ''}</small>
      </div>
      <div className="lb-progress" title={`${s.pct}% shipped`}>
        <div className="lp-bar"><span style={{ width: `${s.pct}%` }} /></div>
        <small>{s.allDone ? '🏁 Shipped' : `W${s.currentWeek + 1}/${s.weeksTotal}`} · {s.pct}%</small>
      </div>
      <span className="lb-chip" title="Level">Lv {s.level}</span>
      <span className="lb-chip" title="Streak">🔥 {s.streak}</span>
      <b className="lb-xp">{s.xp.toLocaleString()}<small> XP</small></b>
    </li>
  );
}

export default function Leaderboard() {
  const { state, setState, user, ready } = useSprintStore();
  const { squad } = useMySquad(user);
  const stats = useMemo(() => publicStats(computeStats(state)), [state]);
  useBoardSync(user, state, stats);

  const board = state.board;
  const joined = !!(user && board?.optIn);
  const defaultCollege = board?.college || squad?.college || savedCollege();

  const [tab, setTab] = useState('college');
  const [college, setCollege] = useState('');
  const [browse, setBrowse] = useState('');
  const [entries, setEntries] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { window.scrollTo(0, 0); }, []);
  useEffect(() => { if (!college && defaultCollege) setCollege(defaultCollege); }, [defaultCollege]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(async () => {
    setError('');
    if (tab === 'college' && !college) { setEntries([]); return; }
    setLoading(true);
    try {
      setEntries(tab === 'college' ? await fetchCollegeBoard(college) : await fetchGlobalBoard());
    } catch (err) {
      console.error('Leaderboard: load failed', err);
      setError(err.message?.includes('permission') ? 'Firestore blocked the leaderboard. Add the leaderboard rules from firestore.rules.example.' : "Couldn't load the leaderboard. Try again.");
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [tab, college]);

  useEffect(() => { load(); }, [load]);

  // Show your own fresh numbers right away (the published copy lags ~2 s behind).
  const shown = useMemo(() => {
    if (!entries) return null;
    if (!joined || !stats) return entries;
    const mine = { uid: user.uid, name: board.name, photoURL: user.photoURL || '', college: board.college, stats };
    const inScope = tab === 'global' || collegeKeyOf(board.college) === collegeKeyOf(college);
    const others = entries.filter((e) => e.uid !== user.uid);
    return (inScope ? [...others, mine] : others).sort((a, b) => (b.stats.xp - a.stats.xp) || (b.stats.streak - a.stats.streak));
  }, [entries, joined, stats, user, board, tab, college]);

  const leave = async () => {
    if (!window.confirm('Hide yourself from the leaderboard?')) return;
    try { await removeEntry(user.uid); } catch (err) { console.error(err); }
    setState({ ...state, board: { ...board, optIn: false } });
  };

  const summary = useMemo(() => {
    const list = shown || [];
    return {
      builders: list.length,
      xp: list.reduce((s, e) => s + e.stats.xp, 0),
      weeks: list.reduce((s, e) => s + (e.stats.weeksDone || 0), 0),
      shipped: list.filter((e) => e.stats.allDone).length,
    };
  }, [shown]);

  const myRank = shown && user ? shown.findIndex((e) => e.uid === user.uid) + 1 : 0;

  return (
    <div className="lp-page">
      <div className="lp-glow" aria-hidden="true" />
      <div className="lb-wrap">
        <header className="lb-header">
          <div>
            <div className="lp-eyebrow">Leaderboard</div>
            <h1 className="lp-title">Who's <span className="lp-grad">shipping</span> at {tab === 'college' && college ? college : 'every college'}?</h1>
            <p className="lp-sub">Rankings come from Build Sprint progress: tasks shipped, GitHub commits and streaks. Not from who talks the most.</p>
          </div>
          {joined && myRank > 0 && (
            <div className="lb-myrank">
              <small>Your rank</small>
              <b>#{myRank}</b>
              <small>{tab === 'college' ? 'at your college' : 'everywhere'}</small>
            </div>
          )}
        </header>

        {ready && user && !joined && (
          <JoinCard user={user} state={state} setState={setState} stats={stats} defaultCollege={defaultCollege} />
        )}
        {ready && !user && (
          <div className="lp-panel lb-join">
            <div className="lb-join-text">
              <h3>🏁 Want your name up here?</h3>
              <p className="lp-muted">Log in, start a Build Sprint and join your college's board.</p>
            </div>
            <Link to="/login" className="lp-btn">Log in</Link>
          </div>
        )}

        <div className="lb-toolbar">
          <div className="lb-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'college'} className={tab === 'college' ? 'active' : ''} onClick={() => setTab('college')}>🏫 College</button>
            <button role="tab" aria-selected={tab === 'global'} className={tab === 'global' ? 'active' : ''} onClick={() => setTab('global')}>🌍 Everywhere</button>
          </div>
          {tab === 'college' && (
            <form className="lp-row lb-browse" onSubmit={(e) => { e.preventDefault(); if (browse.trim()) setCollege(browse.trim()); }}>
              <input className="lp-input" placeholder={college ? 'See another college…' : 'Type your college…'} value={browse} onChange={(e) => setBrowse(e.target.value)} />
              <button className="lp-btn ghost" type="submit" disabled={!browse.trim()}>Show</button>
            </form>
          )}
        </div>

        {error && <p className="lp-error">{error}</p>}

        {tab === 'college' && !college ? (
          <div className="lp-panel lb-empty">Type a college above to see its board.</div>
        ) : loading || !shown ? (
          <div className="lp-panel lb-empty">Loading the board…</div>
        ) : shown.length === 0 ? (
          <div className="lp-panel lb-empty">
            <b>No one from {tab === 'college' ? college : 'anywhere'} is on the board yet.</b>
            <span>Be the first. Then share the board in your class group. 🚀</span>
          </div>
        ) : (
          <>
            <section className="lb-stats">
              <div><b>{summary.builders}</b><small>builders</small></div>
              <div><b>{summary.xp.toLocaleString()}</b><small>total XP</small></div>
              <div><b>{summary.weeks}</b><small>weeks shipped</small></div>
              <div><b>{summary.shipped}</b><small>sprints finished</small></div>
            </section>
            <Podium entries={shown} meUid={user?.uid} />
            {shown.length > 3 && (
              <ol className="lb-list">
                {shown.slice(3).map((e, i) => (
                  <Row key={e.uid} entry={e} rank={i + 4} me={e.uid === user?.uid} showCollege={tab === 'global'} />
                ))}
              </ol>
            )}
          </>
        )}

        <div className="lb-footer">
          <Link to="/launchpad" className="lp-btn ghost">← Back to my sprint</Link>
          {joined && <button className="lp-reset" onClick={leave}>Hide me from the leaderboard</button>}
        </div>
      </div>
    </div>
  );
}
