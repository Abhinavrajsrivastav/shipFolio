import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import { app } from '../../Firebase/Firebase';
import { fetchGlobalBoard } from '../../../Pages/Leaderboard/boardApi';
import './Landing.css';

const FEEDBACK_URL = 'https://forms.gle/JaN34JzzDWhtjAUv5';

/* Fade sections in as they scroll into view (skipped for reduced-motion users). */
function useReveal() {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(true);
      return undefined;
    }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setShown(true); io.disconnect(); }
    }, { threshold: 0.12 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, shown];
}

function Section({ id, className = '', children }) {
  const [ref, shown] = useReveal();
  return (
    <section id={id} ref={ref} className={`ld-section ${shown ? 'in' : ''} ${className}`}>
      {children}
    </section>
  );
}

function Heading({ eyebrow, title, sub }) {
  return (
    <header className="ld-heading">
      <div className="ld-eyebrow">{eyebrow}</div>
      <h2>{title}</h2>
      {sub && <p>{sub}</p>}
    </header>
  );
}

/* ------------------------------------------------------------------ features */

function Features() {
  return (
    <Section id="features">
      <Heading
        eyebrow="Everything in one loop"
        title={<>From <span className="ld-grad">idea</span> to <span className="ld-grad">offer</span>, in one place.</>}
        sub="Every tool feeds the same goal: a real project, finished, with proof that recruiters can check."
      />
      <div className="ld-bento">
        <Link to="/launchpad" className="ld-tile big">
          <div className="ld-tile-text">
            <span className="ld-tag">Core</span>
            <h3>🚀 Launchpad</h3>
            <p>Pick a dream role. Get one original project designed for it, split into 6 weekly missions that fit your timetable.</p>
          </div>
          <div className="ld-mock-dash" aria-hidden="true">
            <div className="ld-mock-ring"><span>68%</span></div>
            <div className="ld-mock-tasks">
              <div className="done">Design the database schema</div>
              <div className="done">Build the listing form</div>
              <div>Add search and filters</div>
            </div>
            <div className="ld-mock-xp"><b>Lv 4 · Shipper</b><i><s style={{ width: '62%' }} /></i></div>
          </div>
        </Link>

        <Link to="/launchpad" className="ld-tile wide">
          <div className="ld-tile-text">
            <h3>🧠 A mentor that knows your project</h3>
            <p>Stuck on a task or an error? Ask. Answers use your stack, your code and your current week.</p>
          </div>
          <div className="ld-mock-chat" aria-hidden="true">
            <div className="me">How do I start the search feature?</div>
            <div className="ai">For CampusSwap, add a <code>category</code> index first, then…</div>
          </div>
        </Link>

        <Link to="/squads" className="ld-tile">
          <h3>👥 Campus Squads</h3>
          <p>Build alongside 1–3 classmates. Live progress, cheers and nudges.</p>
          <div className="ld-mock-stack" aria-hidden="true"><i>P</i><i>A</i><i>R</i><i className="empty">+</i></div>
        </Link>

        <Link to="/leaderboard" className="ld-tile">
          <h3>🏆 Leaderboard</h3>
          <p>See who's actually shipping at your college.</p>
          <div className="ld-mock-podium" aria-hidden="true"><i style={{ height: 26 }}>🥈</i><i style={{ height: 38 }}>🥇</i><i style={{ height: 18 }}>🥉</i></div>
        </Link>

        <Link to="/cover-letter" className="ld-tile">
          <h3>✉️ Cover letters</h3>
          <p>Written around your real project, with a ✅ / 🎯 match against the job.</p>
          <div className="ld-mock-chips" aria-hidden="true"><i className="ok">✓ React</i><i className="ok">✓ REST APIs</i><i className="gap">🎯 Testing</i></div>
        </Link>

        <Link to="/launchpad" className="ld-tile wide proof">
          <div className="ld-tile-text">
            <h3>✅ Proof, not promises</h3>
            <p>Your GitHub commits verify the work. You leave with a Proof Card, a resume bullet and a launch post.</p>
          </div>
          <div className="ld-mock-proof" aria-hidden="true">
            <small>SHIPFOLIO · PROOF CARD</small>
            <b>CampusSwap</b>
            <div><span><b>100%</b>shipped</span><span><b>21</b>day streak</span><span><b>64</b>commits</span></div>
          </div>
        </Link>

        <Link to="/selfLearn" className="ld-tile">
          <h3>📚 Learn &amp; read</h3>
          <p>AI explanations, videos and books for exactly the stack you're using.</p>
          <div className="ld-mock-chips" aria-hidden="true"><i>Books</i><i>Videos</i><i>Web</i></div>
        </Link>
      </div>
    </Section>
  );
}

/* ---------------------------------------------------------------- live board */

const db = getFirestore(app);

async function loadBuilders() {
  // Prefer the live Build Sprint leaderboard; fall back to the GitHub ranking the platform already had.
  try {
    const board = await fetchGlobalBoard();
    if (board.length >= 3) {
      return {
        live: true,
        people: board.slice(0, 6).map((e) => ({
          key: e.uid, name: e.name, avatar: e.photoURL, line: e.stats.projectName,
          meta: `${e.college || ''}`, score: `${e.stats.xp} XP`, chip: `🔥 ${e.stats.streak}`,
        })),
      };
    }
  } catch { /* fall through */ }
  try {
    const snap = await getDocs(collection(db, 'Github-rank'));
    const people = snap.docs.map((d) => d.data()).filter((u) => u.username)
      .sort((a, b) => (b.devScore || 0) - (a.devScore || 0)).slice(0, 6)
      .map((u) => ({
        key: u.username, name: u.username, avatar: `https://github.com/${u.username}.png`,
        line: u.bestLanguage ? `Best in ${u.bestLanguage}` : 'GitHub developer', meta: '',
        score: `${u.devScore} dev score`, chip: '', href: `https://github.com/${u.username}`,
      }));
    return { live: false, people };
  } catch {
    return { live: false, people: [] };
  }
}

function Builders() {
  const [data, setData] = useState(null);
  useEffect(() => { loadBuilders().then(setData); }, []);
  if (data && data.people.length === 0) return null;

  return (
    <Section className="ld-builders">
      <Heading
        eyebrow={data?.live ? 'Live right now' : 'The community'}
        title={data?.live ? <>Top builders <span className="ld-grad">right now</span></> : <>Developers already on <span className="ld-grad">Shipfolio</span></>}
        sub={data?.live ? 'Ranked by tasks shipped, verified commits and streaks.' : 'Some of the developers ranked by Shipfolio so far.'}
      />
      <div className="ld-people">
        {(data ? data.people : Array.from({ length: 6 }, (_, i) => ({ key: i, skeleton: true }))).map((p, i) => {
          if (p.skeleton) return <div key={p.key} className="ld-person skeleton" />;
          const Tag = p.href ? 'a' : 'div';
          return (
            <Tag key={p.key} className="ld-person" {...(p.href ? { href: p.href, target: '_blank', rel: 'noopener noreferrer' } : {})}>
              <span className="ld-rank">{['🥇', '🥈', '🥉'][i] || `#${i + 1}`}</span>
              {p.avatar
                ? <img src={p.avatar} alt="" loading="lazy" referrerPolicy="no-referrer" />
                : <span className="ld-initial">{(p.name || '?').charAt(0).toUpperCase()}</span>}
              <div className="ld-person-text">
                <b>{p.name}</b>
                <small>{p.line}{p.meta ? ` · ${p.meta}` : ''}</small>
              </div>
              <div className="ld-person-score">
                <b>{p.score}</b>
                {p.chip && <small>{p.chip}</small>}
              </div>
            </Tag>
          );
        })}
      </div>
      <div className="ld-center">
        <Link to="/leaderboard" className="ld-btn ghost">See the full leaderboard →</Link>
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------- journey */

const WEEKS = [
  { w: 'Week 1', t: 'Foundations', d: 'Repo, README and a deployed skeleton. Day one is already public.' },
  { w: 'Week 2', t: 'Core feature', d: 'The one thing your users came for actually works.' },
  { w: 'Week 3', t: 'Depth', d: 'Search, data, auth: the parts interviewers ask about.' },
  { w: 'Week 4', t: 'Polish', d: 'Real UX, edge cases and tests. Your mentor reviews your plan.' },
  { w: 'Week 5', t: 'Real users', d: 'Classmates use it. You fix what they hit. That becomes your story.' },
  { w: 'Week 6', t: 'Launch', d: 'Demo video, launch post and Proof Card. Shipped.' },
];
const OUTCOMES = ['A finished, deployed project', 'A GitHub-verified Proof Card', 'A recruiter-ready resume bullet', 'A cover letter backed by real work', 'A squad of builders from your campus'];

function Journey() {
  return (
    <Section className="ld-journey">
      <Heading
        eyebrow="How six weeks feel"
        title={<>Small weekly wins. <span className="ld-grad">One big result.</span></>}
        sub="Every sprint is personal, but the rhythm is always the same: ship something visible every week."
      />
      <div className="ld-journey-grid">
        <ol className="ld-timeline">
          {WEEKS.map((x, i) => (
            <li key={x.w} style={{ '--i': i }}>
              <span className="ld-dot" aria-hidden="true">{i + 1}</span>
              <div>
                <small>{x.w}</small>
                <b>{x.t}</b>
                <p>{x.d}</p>
              </div>
            </li>
          ))}
        </ol>
        <aside className="ld-outcome">
          <div className="ld-eyebrow">You walk away with</div>
          <ul>
            {OUTCOMES.map((o) => <li key={o}>{o}</li>)}
          </ul>
          <Link to="/launchpad" className="ld-btn">Plan my 6 weeks</Link>
        </aside>
      </div>
    </Section>
  );
}

/* ----------------------------------------------------------------------- FAQ */

const FAQS = [
  { q: 'What is Shipfolio?', a: 'Shipfolio turns students into hireable builders. You pick a dream role, an AI mentor designs one real project for it, and you build it over 6 weeks with weekly missions, a campus squad and GitHub-verified progress. You finish with a deployed project and proof recruiters can check.' },
  { q: 'Is Shipfolio free?', a: 'Yes. Shipfolio is free for students.' },
  { q: 'How does the AI choose my project?', a: 'It looks at your dream role, what you already know, what you care about and how many hours a week you have. Then it designs one original project (no todo apps) that shows the skills recruiters look for in that role.' },
  { q: 'Do I need a GitHub account?', a: "It's optional but recommended. If you add your username, your public commits verify your progress, earn XP and appear on your Proof Card." },
  { q: 'What are Campus Squads?', a: 'Small groups of 2–4 students from the same college. Everyone runs their own sprint, sees each other\'s progress live and can cheer or nudge. Students who build together finish far more often.' },
  { q: 'How is the leaderboard ranked?', a: 'By XP: 25 XP for every task you ship, plus 5 XP per verified GitHub commit (capped). The leaderboard is opt-in and only shows your name, project, level, XP, streak and progress.' },
  { q: 'Is my data private?', a: 'Your full sprint is private to your account. Squad mates and the leaderboard (only if you join it) see a small public summary. Your email is never shown.' },
  { q: 'How do I share feedback or suggest a feature?', a: 'Use the feedback form (link below and in the footer). Every message is read, and the most requested ideas get built first.' },
];

function FAQ() {
  const [open, setOpen] = useState(0);
  return (
    <Section className="ld-faq">
      <div className="ld-faq-grid">
        <div>
          <Heading eyebrow="FAQ" title={<>Questions, <span className="ld-grad">answered.</span></>} />
          <p className="ld-faq-more">Something else? <a href={FEEDBACK_URL} target="_blank" rel="noopener noreferrer">Ask us directly →</a></p>
        </div>
        <div className="ld-faq-list">
          {FAQS.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q} className={`ld-faq-item ${isOpen ? 'open' : ''}`}>
                <h3>
                  <button type="button" aria-expanded={isOpen} aria-controls={`faq-${i}`} id={`faq-q-${i}`} onClick={() => setOpen(isOpen ? -1 : i)}>
                    {f.q}
                    <span className="ld-faq-icon" aria-hidden="true">+</span>
                  </button>
                </h3>
                <div id={`faq-${i}`} role="region" aria-labelledby={`faq-q-${i}`} className="ld-faq-a" hidden={!isOpen}>
                  <p>{f.a}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Section>
  );
}

/* ----------------------------------------------------------------- final CTA */

function FinalCTA() {
  return (
    <Section className="ld-final">
      <div className="ld-final-card">
        <h2>Six weeks from now, you could be <span className="ld-grad">showing a shipped project.</span></h2>
        <p>Or still watching tutorials. Start your sprint today. It takes 30 seconds.</p>
        <div className="ld-final-ctas">
          <Link to="/launchpad" className="ld-btn big">Start my free sprint</Link>
          <Link to="/squads" className="ld-btn ghost big">Find my squad</Link>
        </div>
        <div className="ld-trust">
          <span>🎓 Built by students, for students. Started at ABES Engineering College, Ghaziabad.</span>
          <a href={FEEDBACK_URL} target="_blank" rel="noopener noreferrer">Tell us what to build next →</a>
        </div>
        <a className="ld-ph" href="https://www.producthunt.com/posts/educome?embed=true&utm_source=badge-featured&utm_medium=badge&utm_source=badge-educome" target="_blank" rel="noopener noreferrer">
          <img src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=491405&theme=dark" alt="Shipfolio (formerly Educome) on Product Hunt" width="200" height="44" />
        </a>
      </div>
    </Section>
  );
}

export default function Landing() {
  return (
    <div className="ld">
      <Features />
      <Builders />
      <Journey />
      <FAQ />
      <FinalCTA />
    </div>
  );
}
