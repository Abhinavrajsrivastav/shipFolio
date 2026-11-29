import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useSprintStore } from '../Launchpad/sprintStore';
import { computeStats, publicStats } from '../Launchpad/sprintStats';
import {
  useMySquad, findOpenSquads, getSquad, createSquad, joinSquad, leaveSquad, setSquadOpen,
  subscribeFeed, savedCollege, saveCollege, displayNameOf, MAX_SQUAD_SIZE, MAX_MESSAGE_LENGTH,
} from './squadApi';
import '../Launchpad/Launchpad.css';
import './Squads.css';

const FOCUSES = ['Any role', 'Frontend', 'Backend', 'Full-Stack', 'AI / ML', 'Android', 'DevOps / Cloud', 'Data', 'Startup founders'];
const CHEERS = ['🔥', '👏', '🚀'];
const DAY = 24 * 60 * 60 * 1000;

function timeAgo(ms) {
  if (!ms) return 'just now';
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function Avatar({ member, size = 44 }) {
  const initial = (member?.name || '?').charAt(0).toUpperCase();
  return member?.photoURL
    ? <img className="sq-avatar" src={member.photoURL} alt="" width={size} height={size} referrerPolicy="no-referrer" />
    : <span className="sq-avatar sq-initial" style={{ width: size, height: size }}>{initial}</span>;
}

function AvatarStack({ squad }) {
  return (
    <span className="sq-stack">
      {squad.memberIds.map((id) => <Avatar key={id} member={squad.members[id]} size={30} />)}
      {Array.from({ length: (squad.maxSize || MAX_SQUAD_SIZE) - squad.memberIds.length }, (_, i) => (
        <span key={`e${i}`} className="sq-avatar sq-empty" />
      ))}
    </span>
  );
}

/* ---------------------------------------------------------------- join / create */

function JoinOrCreate({ user, me, stats, setMe }) {
  const [params, setParams] = useSearchParams();
  const inviteId = params.get('join');
  const [college, setCollege] = useState(savedCollege());
  const [results, setResults] = useState(null);
  const [invite, setInvite] = useState(null);
  const [code, setCode] = useState('');
  const [squadName, setSquadName] = useState('');
  const [focus, setFocus] = useState(FOCUSES[0]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!inviteId) { setInvite(null); return; }
    getSquad(inviteId)
      .then((s) => setInvite(s || 'missing'))
      .catch(() => setInvite('missing'));
  }, [inviteId]);

  const run = async (what, fn) => {
    setBusy(what);
    setError('');
    try { await fn(); } catch (err) {
      console.error(err);
      setError(err.message?.includes('permission') ? 'Firestore blocked this. Check the security rules in firestore.rules.example.' : err.message);
    } finally { setBusy(''); }
  };

  const search = () => run('search', async () => {
    saveCollege(college.trim());
    setResults(await findOpenSquads(college));
  });

  const join = (id) => run(`join-${id}`, async () => {
    if (!me.name.trim()) throw new Error('Add your name first.');
    await joinSquad(id, me, stats);
    setParams({});
  });

  const create = (e) => {
    e.preventDefault();
    run('create', async () => {
      if (!me.name.trim()) throw new Error('Add your name first.');
      if (!college.trim()) throw new Error('Add your college so classmates can find your squad.');
      saveCollege(college.trim());
      await createSquad({ name: squadName || `${me.name.split(' ')[0]}'s Squad`, college, focus, me, stats });
    });
  };

  return (
    <div className="sq-wrap">
      <div className="lp-eyebrow">Campus Squads</div>
      <h1 className="lp-title">Builders who team up <span className="lp-grad">actually finish.</span></h1>
      <p className="lp-sub">
        Join 1–3 students from your college. Everyone runs their own Build Sprint, you see each other's progress live,
        and you cheer each other on until all of you ship.
      </p>

      <div className="sq-me">
        <Avatar member={{ name: me.name, photoURL: user.photoURL }} />
        <div className="sq-me-fields">
          <label className="lp-label" htmlFor="sq-name">Your name in squads</label>
          <input id="sq-name" className="lp-input" value={me.name} maxLength={40} onChange={(e) => setMe({ ...me, name: e.target.value })} />
        </div>
        <div className="sq-me-stat">
          {stats
            ? <><b>{stats.projectName}</b><small>Lv {stats.level} · {stats.levelName} · {stats.pct}% shipped</small></>
            : <><b>No sprint yet</b><small><Link to="/launchpad">Start one first</Link>. Squads work best with one.</small></>}
        </div>
      </div>

      {error && <p className="lp-error sq-error">{error}</p>}

      {invite && invite !== 'missing' && (
        <div className="sq-invite lp-panel">
          <div>
            <div className="lp-eyebrow">You're invited</div>
            <h2>{invite.name}</h2>
            <p className="lp-muted">{invite.college}{invite.focus ? ` · ${invite.focus}` : ''} · {invite.memberIds.length}/{invite.maxSize || MAX_SQUAD_SIZE} builders</p>
            <AvatarStack squad={invite} />
          </div>
          <button className="lp-btn" disabled={!!busy} onClick={() => join(invite.id)}>{busy === `join-${invite.id}` ? 'Joining…' : 'Join this squad'}</button>
        </div>
      )}
      {invite === 'missing' && <p className="lp-error sq-error">That invite link doesn't point to a squad any more.</p>}

      <div className="sq-cols">
        <section className="lp-panel">
          <h3>🔎 Find a squad at your college</h3>
          <div className="lp-row">
            <input className="lp-input" placeholder="e.g. IIT Delhi, VIT Vellore" value={college} onChange={(e) => setCollege(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} />
            <button className="lp-btn" onClick={search} disabled={!college.trim() || !!busy}>{busy === 'search' ? '…' : 'Search'}</button>
          </div>
          {results && results.length === 0 && (
            <p className="lp-muted sq-empty-note">No open squads at {college} yet. Be the first: start one and share the invite link in your class group. 👉</p>
          )}
          <div className="sq-results">
            {(results || []).map((s) => (
              <div key={s.id} className="sq-result">
                <div>
                  <b>{s.name}</b>
                  <small>{s.focus || 'Any role'} · {(s.maxSize || MAX_SQUAD_SIZE) - s.memberIds.length} spots left</small>
                  <AvatarStack squad={s} />
                </div>
                <button className="lp-btn ghost" disabled={!!busy} onClick={() => join(s.id)}>{busy === `join-${s.id}` ? '…' : 'Join'}</button>
              </div>
            ))}
          </div>
          <div className="sq-code">
            <span className="lp-muted">Got an invite code?</span>
            <div className="lp-row">
              <input className="lp-input" placeholder="Paste code" value={code} onChange={(e) => setCode(e.target.value.trim())} />
              <button className="lp-btn ghost" disabled={!code} onClick={() => setParams({ join: code })}>Open</button>
            </div>
          </div>
        </section>

        <form className="lp-panel" onSubmit={create}>
          <h3>✨ Start a new squad</h3>
          <label className="lp-label" htmlFor="sq-sname">Squad name</label>
          <input id="sq-sname" className="lp-input" placeholder={`${me.name.split(' ')[0] || 'My'}'s Squad`} maxLength={40} value={squadName} onChange={(e) => setSquadName(e.target.value)} />
          <label className="lp-label" htmlFor="sq-college">College</label>
          <input id="sq-college" className="lp-input" placeholder="Your college" value={college} onChange={(e) => setCollege(e.target.value)} />
          <label className="lp-label">Focus</label>
          <div className="sq-focus">
            {FOCUSES.map((f) => (
              <button type="button" key={f} className={`lp-role ${focus === f ? 'active' : ''}`} onClick={() => setFocus(f)}>{f}</button>
            ))}
          </div>
          <button className="lp-cta" type="submit" disabled={!!busy}>{busy === 'create' ? 'Creating…' : 'Create squad & get invite link'}</button>
        </form>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- squad view */

function MemberCard({ id, member, rank, isMe, onCheer, onNudge }) {
  const s = member.stats;
  const lastActive = s?.updatedAt || member.joinedAt;
  const idle = !isMe && Date.now() - (lastActive || 0) > 2 * DAY;
  const medal = ['🥇', '🥈', '🥉'][rank] || '';
  return (
    <div className={`sq-member ${isMe ? 'me' : ''}`}>
      <div className="sq-member-top">
        <Avatar member={member} />
        <div className="sq-member-name">
          <b>{member.name}{isMe && <em> (you)</em>} {s && medal}</b>
          <small>{s ? `Lv ${s.level} · ${s.levelName}` : 'No sprint yet'} · active {timeAgo(lastActive)}</small>
        </div>
        {s && <div className="lp-ring sq-ring" style={{ '--p': s.pct }}><span>{s.pct}%</span></div>}
      </div>
      {s ? (
        <>
          <div className="sq-project">{s.projectName}</div>
          <div className="sq-member-meta">
            <span>🔥 {s.streak}d streak</span>
            <span>{s.allDone ? '🏁 Sprint shipped' : `W${s.currentWeek + 1}/${s.weeksTotal} · ${s.currentWeekTitle}`}</span>
            <span>{s.xp} XP</span>
          </div>
        </>
      ) : isMe ? (
        <Link to="/launchpad" className="lp-btn sq-start">Start your sprint →</Link>
      ) : (
        <p className="lp-muted">Hasn't started a sprint yet. Give them a nudge!</p>
      )}
      {!isMe && (
        <div className="sq-actions">
          {CHEERS.map((c) => <button key={c} className="sq-cheer" onClick={() => onCheer(id, member.name, c)} title={`Send ${c}`}>{c}</button>)}
          {(idle || !s) && <button className="sq-nudge" onClick={() => onNudge(id, member.name)}>👋 Nudge</button>}
        </div>
      )}
    </div>
  );
}

function SquadView({ squad, user, postEvent }) {
  const [events, setEvents] = useState([]);
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState('');
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');

  useEffect(() => subscribeFeed(squad.id, setEvents), [squad.id]);

  const members = useMemo(
    () => squad.memberIds
      .map((id) => ({ id, ...squad.members[id] }))
      .sort((a, b) => (b.stats?.xp || 0) - (a.stats?.xp || 0)),
    [squad]
  );
  const withSprint = members.filter((m) => m.stats);
  const squadXp = withSprint.reduce((s, m) => s + m.stats.xp, 0);
  const weeksShipped = withSprint.reduce((s, m) => s + m.stats.weeksDone, 0);
  const squadStreak = withSprint.length === members.length && members.length > 1
    ? Math.min(...withSprint.map((m) => m.stats.streak))
    : 0;
  const isOwner = squad.createdBy === user.uid;
  const inviteLink = `${window.location.origin}/squads?join=${squad.id}`;

  const safe = async (fn, okText) => {
    setError('');
    try {
      await fn();
      if (okText) { setFlash(okText); setTimeout(() => setFlash(''), 1600); }
    } catch (err) {
      setError(err.message?.includes('permission') ? 'Firestore blocked this. Check the security rules in firestore.rules.example.' : 'Something went wrong. Try again.');
    }
  };

  const copy = async (text, what) => {
    try { await navigator.clipboard.writeText(text); setCopied(what); setTimeout(() => setCopied(''), 1600); } catch { /* ignore */ }
  };

  const cheer = (to, name, emoji) => safe(() => postEvent('cheer', `sent ${emoji} to ${name}`, { to }), `${emoji} sent to ${name}!`);
  const nudge = (to, name) => safe(() => postEvent('nudge', `nudged ${name}: "Your squad is waiting, ship something today!" 👋`, { to }), `Nudged ${name}`);
  const send = (e) => {
    e.preventDefault();
    const text = msg.trim();
    if (!text) return;
    setMsg('');
    safe(() => postEvent('msg', text));
  };
  const leave = () => {
    if (window.confirm(squad.memberIds.length === 1 ? 'You are the last member. Leaving will delete this squad.' : `Leave ${squad.name}?`)) {
      safe(() => leaveSquad(squad, user.uid));
    }
  };

  return (
    <div className="sq-wrap wide">
      {flash && <div className="sq-toast">{flash}</div>}
      <header className="lp-hero-card sq-head">
        <div>
          <span className="lp-eyebrow">{squad.college}{squad.focus ? ` · ${squad.focus}` : ''}</span>
          <h1 className="lp-title sm">{squad.name}</h1>
          <div className="sq-head-stats">
            <div><b>{squadXp}</b><small>squad XP</small></div>
            <div><b>{weeksShipped}</b><small>weeks shipped</small></div>
            <div><b>🔥 {squadStreak}</b><small>{members.length > 1 ? 'all-in streak' : 'invite a mate to start'}</small></div>
            <div><b>{squad.memberIds.length}/{squad.maxSize || MAX_SQUAD_SIZE}</b><small>builders</small></div>
          </div>
        </div>
        <div className="sq-invite-box">
          <span className="lp-muted">Invite classmates</span>
          <div className="lp-row wrap">
            <button className="lp-btn" onClick={() => copy(`Join my build squad "${squad.name}" on Shipfolio. We each ship a real project in 6 weeks 🚀 ${inviteLink}`, 'link')}>
              {copied === 'link' ? 'Copied!' : 'Copy invite'}
            </button>
            <button className="lp-btn ghost" onClick={() => copy(squad.id, 'code')}>{copied === 'code' ? 'Copied!' : 'Copy code'}</button>
          </div>
          {isOwner && (
            <label className="sq-toggle">
              <input type="checkbox" checked={squad.open} onChange={(e) => safe(() => setSquadOpen(squad.id, e.target.checked))} />
              Listed in college search
            </label>
          )}
        </div>
      </header>

      {error && <p className="lp-error sq-error">{error}</p>}

      <div className="sq-board">
        <section>
          <h2 className="lp-h2">Leaderboard</h2>
          <div className="sq-members">
            {members.map((m, i) => (
              <MemberCard key={m.id} id={m.id} member={m} rank={i} isMe={m.id === user.uid} onCheer={cheer} onNudge={nudge} />
            ))}
            {squad.memberIds.length < (squad.maxSize || MAX_SQUAD_SIZE) && (
              <button className="sq-member sq-slot" onClick={() => copy(inviteLink, 'link')}>
                <span>＋</span>
                <b>Open spot</b>
                <small>{copied === 'link' ? 'Invite link copied!' : 'Copy the invite link'}</small>
              </button>
            )}
          </div>
        </section>

        <section className="lp-panel sq-feed">
          <h3>💬 Squad feed</h3>
          <form className="lp-row" onSubmit={send}>
            <input className="lp-input" placeholder="Share a win, ask for help…" maxLength={MAX_MESSAGE_LENGTH} value={msg} onChange={(e) => setMsg(e.target.value)} />
            <button className="lp-btn" type="submit" disabled={!msg.trim()}>Send</button>
          </form>
          <ul>
            {events.length === 0 && <li className="lp-muted">Nothing yet. Say hi 👋</li>}
            {events.map((ev) => {
              const mine = ev.uid === user.uid;
              const forMe = ev.to === user.uid;
              const at = ev.createdAt?.toMillis ? ev.createdAt.toMillis() : Date.now();
              return (
                <li key={ev.id} className={`sq-ev ${ev.type} ${forMe ? 'for-me' : ''}`}>
                  <Avatar member={squad.members[ev.uid] || { name: ev.name }} size={28} />
                  <div>
                    {ev.type === 'msg'
                      ? <><b>{mine ? 'You' : ev.name}</b><p>{ev.text}</p></>
                      : <p><b>{mine ? 'You' : ev.name}</b> {ev.text}</p>}
                    <small>{timeAgo(at)}</small>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="sq-footer">
        <Link to="/launchpad" className="lp-btn ghost">← Back to my sprint</Link>
        <button className="lp-reset" onClick={leave}>Leave squad</button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- page */

export default function Squads() {
  const { state, user, ready } = useSprintStore();
  const { squad, publishStats, postEvent } = useMySquad(user);
  const stats = useMemo(() => publicStats(computeStats(state)), [state]);
  const [me, setMe] = useState({ name: '' });

  useEffect(() => {
    if (user) setMe({ uid: user.uid, name: displayNameOf(user), photoURL: user.photoURL || '', github: state.profile?.github || '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  useEffect(() => { window.scrollTo(0, 0); }, []);
  useEffect(() => { if (ready && squad) publishStats(stats); }, [ready, squad, stats, publishStats]);

  let body;
  if (user === undefined || (user && squad === undefined)) {
    body = <div className="lp-loading"><div className="lp-orbit"><span>👥</span></div><p>Loading your squad…</p></div>;
  } else if (!user) {
    body = (
      <div className="sq-wrap center">
        <div className="lp-eyebrow">Campus Squads</div>
        <h1 className="lp-title">Builders who team up <span className="lp-grad">actually finish.</span></h1>
        <p className="lp-sub">Team up with 1–3 students from your college, see each other's sprint progress live, and keep each other shipping.</p>
        <Link to="/login" className="lp-btn sq-big">Log in to join a squad</Link>
      </div>
    );
  } else if (squad) {
    body = <SquadView squad={squad} user={user} postEvent={postEvent} />;
  } else {
    body = <JoinOrCreate user={user} me={me} setMe={setMe} stats={stats} />;
  }

  return (
    <div className="lp-page">
      <div className="lp-glow" aria-hidden="true" />
      {body}
    </div>
  );
}
