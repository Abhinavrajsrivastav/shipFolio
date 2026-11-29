import React from 'react';
import { Link } from 'react-router-dom';
import { FaGithub, FaLinkedin, FaXTwitter } from 'react-icons/fa6';
import { FaStar } from 'react-icons/fa';
import BrandMark from '../../Brand/BrandMark';
import './SiteFooter.css';

const REPO = 'https://github.com/Abhinavrajsrivastav/pacifics-path';
const FEEDBACK_URL = 'https://forms.gle/JaN34JzzDWhtjAUv5';

const COLUMNS = [
  {
    title: 'Build',
    links: [
      { to: '/launchpad', label: 'Launchpad' },
      { to: '/squads', label: 'Campus Squads' },
      { to: '/leaderboard', label: 'Leaderboard' },
      { to: '/cover-letter', label: 'Cover Letter' },
    ],
  },
  {
    title: 'Learn',
    links: [
      { to: '/selfLearn', label: 'Learn with AI' },
      { to: '/read-books', label: 'Books' },
      { to: '/github-profile', label: 'GitHub Search' },
      { to: '/join-community', label: 'Communities' },
    ],
  },
  {
    title: 'Project',
    links: [
      { href: REPO, label: 'Source on GitHub' },
      { href: `${REPO}/issues`, label: 'Report a bug' },
      { href: FEEDBACK_URL, label: 'Give feedback' },
      { href: 'https://abhinav-raj.onrender.com/', label: 'About the maker' },
    ],
  },
];

export default function SiteFooter() {
  return (
    <footer className="sf">
      <div className="sf-inner">
        <div className="sf-brand">
          <Link to="/pacifics-path" className="sf-logo">
            <BrandMark size={32} />
            <span>Shipfolio</span>
          </Link>
          <p>Stop watching tutorials. Ship proof. Real projects, real squads, real progress for students.</p>
          <a className="sf-star" href={REPO} target="_blank" rel="noopener noreferrer">
            <FaStar aria-hidden="true" /> Star on GitHub
          </a>
        </div>

        <nav className="sf-cols" aria-label="Footer">
          {COLUMNS.map((col) => (
            <div key={col.title} className="sf-col">
              <h4>{col.title}</h4>
              <ul>
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.to
                      ? <Link to={l.to}>{l.label}</Link>
                      : <a href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      <div className="sf-bottom">
        <p>© {new Date().getFullYear()} Shipfolio · Made with 💜 by Abhinav Raj Srivastava</p>
        <div className="sf-social">
          <a href="https://www.linkedin.com/in/abhinav-raj-srivastava-599aaa1b2/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn"><FaLinkedin /></a>
          <a href="https://github.com/Abhinavrajsrivastav" target="_blank" rel="noopener noreferrer" aria-label="GitHub"><FaGithub /></a>
          <a href="https://twitter.com/srivast254" target="_blank" rel="noopener noreferrer" aria-label="X (Twitter)"><FaXTwitter /></a>
        </div>
      </div>
    </footer>
  );
}
