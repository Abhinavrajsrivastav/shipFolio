import React from 'react';
import { Link } from 'react-router-dom';
import './LaunchHero.css';

const STEPS = [
  { n: '01', icon: '🎯', title: 'Pick your dream role', text: 'Frontend, ML, Android, founder… you tell us where you want to be in 6 weeks.' },
  { n: '02', icon: '🧭', title: 'Get a real project', text: 'The AI mentor designs one original project for you, so no todo apps, split into weekly missions that fit your schedule.' },
  { n: '03', icon: '🔥', title: 'Build with a streak', text: 'Tick off missions, earn XP, level up, and team up with classmates from your campus.' },
  { n: '04', icon: '🏆', title: 'Ship proof', text: 'Your GitHub activity verifies the work. You leave with a Proof Card, a resume bullet and a launch post.' },
];

const COMPARE = [
  { other: 'Gives you answers', us: 'Gives you a finished project' },
  { other: 'Forgets you tomorrow', us: 'Tracks your streak for 6 weeks' },
  { other: '"Trust me, I know React"', us: 'GitHub-verified proof of work' },
  { other: 'You learn alone', us: 'Squad up with people from your campus' },
];

function LaunchHero() {
  return (
    <section className="lh">
      <div className="lh-glow" aria-hidden="true" />
      <div className="lh-grid-bg" aria-hidden="true" />

      <div className="lh-wrap">
        <div className="lh-copy">
          <Link to="/launchpad" className="lh-pill">
            <span className="lh-pill-new">NEW</span> Launchpad: AI Build Sprints for students →
          </Link>
          <h1 className="lh-title">
            Stop watching tutorials.<br />
            <span className="lh-grad">Ship proof.</span>
          </h1>
          <p className="lh-sub">
            Pick the job you want. Shipfolio's AI mentor designs a real project for it, breaks it into
            6 weekly missions, checks your progress against your GitHub, and hands you a Proof Card
            recruiters can check for themselves.
          </p>
          <div className="lh-ctas">
            <Link to="/launchpad" className="lh-cta">Start my free 6-week sprint</Link>
            <a href="#features" className="lh-ghost">Explore all tools</a>
          </div>
          <div className="lh-trust">
            <span>✓ Free for students</span>
            <span>✓ No credit card</span>
            <span>✓ Ready in 30 seconds</span>
          </div>
        </div>

        <div className="lh-visual" aria-hidden="true">
          <div className="lh-card lh-mission">
            <div className="lh-card-k">WEEK 3 · SEARCH & TRUST</div>
            <ul>
              <li className="done">Add search and filters</li>
              <li className="done">Seller profiles with ratings</li>
              <li>Report-listing moderation</li>
            </ul>
            <div className="lh-xp">+25 XP</div>
          </div>
          <div className="lh-card lh-streak">
            <div className="lh-streak-n">🔥 12</div>
            <div className="lh-card-k">DAY STREAK</div>
            <div className="lh-dots">
              {Array.from({ length: 21 }, (_, i) => <span key={i} className={`d${(i * 7) % 4}`} />)}
            </div>
          </div>
          <div className="lh-card lh-proof">
            <div className="lh-proof-top"><span>SHIPFOLIO · PROOF CARD</span><span>Shipper</span></div>
            <div className="lh-proof-name">CampusSwap</div>
            <div className="lh-proof-meta">Full-Stack Developer · verified on GitHub</div>
            <div className="lh-proof-nums">
              <div><b>68%</b><small>shipped</small></div>
              <div><b>12</b><small>day streak</small></div>
              <div><b>47</b><small>commits</small></div>
            </div>
          </div>
        </div>
      </div>

      <div className="lh-steps">
        {STEPS.map((s) => (
          <div key={s.n} className="lh-step">
            <div className="lh-step-top"><span className="lh-step-icon">{s.icon}</span><span className="lh-step-n">{s.n}</span></div>
            <h3>{s.title}</h3>
            <p>{s.text}</p>
          </div>
        ))}
      </div>

      <div className="lh-compare">
        <h2>Why not just ask ChatGPT?</h2>
        <div className="lh-table">
          <div className="lh-th">Generic AI chat</div>
          <div className="lh-th us">Shipfolio</div>
          {COMPARE.map((c) => (
            <React.Fragment key={c.us}>
              <div className="lh-td">{c.other}</div>
              <div className="lh-td us">{c.us}</div>
            </React.Fragment>
          ))}
        </div>
        <Link to="/launchpad" className="lh-cta center">Build something real this week</Link>
      </div>
    </section>
  );
}

export default LaunchHero;
