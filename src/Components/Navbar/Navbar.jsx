import React, { useContext, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { AuthContext } from '../Context/AuthProvider';
import UserAuth from '../Api/AuthFunction_Call';
import BrandMark from '../Brand/BrandMark';
import './Navbar.css';

const FEEDBACK_URL = 'https://forms.gle/JaN34JzzDWhtjAUv5';

const PRIMARY = [
  { to: '/pacifics-path', label: 'Home', end: true },
  { to: '/launchpad', label: 'Launchpad' },
  { to: '/squads', label: 'Squads' },
  { to: '/leaderboard', label: 'Leaderboard' },
];

const TOOLS = [
  { to: '/cover-letter', icon: '✉️', label: 'Cover Letter', desc: 'Letters backed by your real project' },
  { to: '/selfLearn', icon: '🧠', label: 'Learn with AI', desc: 'Answers, videos and sources in one place' },
  { to: '/read-books', icon: '📚', label: 'Books', desc: 'Reading for the stack you build with' },
  { to: '/github-profile', icon: '🔎', label: 'GitHub Search', desc: "Explore any developer's profile" },
  { to: '/Compare', icon: '📊', label: 'Compare Developers', desc: 'Two GitHub profiles, side by side' },
  { to: '/join-community', icon: '💬', label: 'Communities', desc: 'Find groups to learn with' },
  { href: FEEDBACK_URL, icon: '💡', label: 'Feedback', desc: 'Tell us what to build next' },
];

const TOOL_PATHS = TOOLS.filter((t) => t.to).map((t) => t.to.toLowerCase());

/** Closes a popover when clicking outside `ref` or pressing Escape (focus returns to its button). */
function useDismiss(open, setOpen, ref, returnFocusRef) {
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => {
      if (e.key === 'Escape') { setOpen(false); returnFocusRef?.current?.focus(); }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen, ref, returnFocusRef]);
}

function ToolLink({ tool, onClick, className = 'nv-tool' }) {
  const body = (
    <>
      <span className="nv-tool-icon" aria-hidden="true">{tool.icon}</span>
      <span className="nv-tool-text">
        <b>{tool.label}</b>
        <small>{tool.desc}</small>
      </span>
    </>
  );
  return tool.to
    ? <NavLink to={tool.to} className={className} onClick={onClick}>{body}</NavLink>
    : <a href={tool.href} target="_blank" rel="noopener noreferrer" className={className} onClick={onClick}>{body}</a>;
}

function Avatar({ user, size = 34 }) {
  const name = user?.displayName || user?.email || '?';
  return user?.photoURL
    ? <img className="nv-avatar" src={user.photoURL} alt="" width={size} height={size} referrerPolicy="no-referrer" />
    : <span className="nv-avatar nv-initial" style={{ width: size, height: size }}>{name.charAt(0).toUpperCase()}</span>;
}

export default function NavBar() {
  const { user } = useContext(AuthContext);
  // UserAuth also keeps the auth context in sync with Firebase (onAuthStateChanged), so it must run here.
  const { handleLogout } = UserAuth();
  const signedIn = !!user?.email;
  const location = useLocation();

  const [scrolled, setScrolled] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const toolsRef = useRef(null);
  const toolsBtnRef = useRef(null);
  const accountRef = useRef(null);
  const accountBtnRef = useRef(null);
  const burgerRef = useRef(null);

  useDismiss(toolsOpen, setToolsOpen, toolsRef, toolsBtnRef);
  useDismiss(accountOpen, setAccountOpen, accountRef, accountBtnRef);

  // Close everything when the route changes.
  useEffect(() => {
    setToolsOpen(false);
    setAccountOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Mobile menu: lock page scroll, close on Escape, close if the window grows to desktop size.
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => { if (e.key === 'Escape') { setMobileOpen(false); burgerRef.current?.focus(); } };
    const mq = window.matchMedia('(min-width: 1024px)');
    const onMq = (e) => { if (e.matches) setMobileOpen(false); };
    document.addEventListener('keydown', onKey);
    mq.addEventListener?.('change', onMq);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', onKey);
      mq.removeEventListener?.('change', onMq);
    };
  }, [mobileOpen]);

  const toolsActive = TOOL_PATHS.includes(location.pathname.toLowerCase());
  const logout = () => { setAccountOpen(false); setMobileOpen(false); handleLogout(); };
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Builder';

  return (
    <header className={`nv ${scrolled || mobileOpen ? 'scrolled' : ''}`}>
      <nav className="nv-bar" aria-label="Main">
        <Link to="/pacifics-path" className="nv-logo" aria-label="Shipfolio home">
          <BrandMark size={32} />
          <span>Shipfolio</span>
        </Link>

        <ul className="nv-links">
          {PRIMARY.map((l) => (
            <li key={l.to}>
              <NavLink to={l.to} end={l.end} className={({ isActive }) => `nv-link ${isActive ? 'active' : ''} ${l.to === '/launchpad' ? 'nv-link-launch' : ''}`}>
                {l.to === '/launchpad' && <span aria-hidden="true">🚀</span>}{l.label}
              </NavLink>
            </li>
          ))}
          <li className="nv-tools" ref={toolsRef}>
            <button
              ref={toolsBtnRef}
              type="button"
              className={`nv-link nv-tools-btn ${toolsActive ? 'active' : ''} ${toolsOpen ? 'open' : ''}`}
              aria-expanded={toolsOpen}
              aria-controls="nv-tools-menu"
              onClick={() => setToolsOpen((o) => !o)}
            >
              Tools <span className="nv-caret" aria-hidden="true" />
            </button>
            <div id="nv-tools-menu" className="nv-mega" hidden={!toolsOpen}>
              <div className="nv-mega-grid">
                {TOOLS.map((t) => <ToolLink key={t.label} tool={t} onClick={() => setToolsOpen(false)} />)}
              </div>
              <Link to="/launchpad" className="nv-mega-cta" onClick={() => setToolsOpen(false)}>
                <span>
                  <b>New here? Start with a Build Sprint</b>
                  <small>One real project, 6 weeks, proof recruiters trust.</small>
                </span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </li>
        </ul>

        <div className="nv-actions">
          {signedIn ? (
            <div className="nv-account" ref={accountRef}>
              <button
                ref={accountBtnRef}
                type="button"
                className={`nv-account-btn ${accountOpen ? 'open' : ''}`}
                aria-expanded={accountOpen}
                aria-controls="nv-account-menu"
                aria-label={`Account menu for ${displayName}`}
                onClick={() => setAccountOpen((o) => !o)}
              >
                <Avatar user={user} />
                <span className="nv-account-name">{displayName}</span>
                <span className="nv-caret" aria-hidden="true" />
              </button>
              <div id="nv-account-menu" className="nv-menu" hidden={!accountOpen}>
                <div className="nv-menu-head">
                  <Avatar user={user} size={40} />
                  <span><b>{displayName}</b><small>{user.email}</small></span>
                </div>
                <Link to="/launchpad" className="nv-menu-item" onClick={() => setAccountOpen(false)}>🚀 My sprint</Link>
                <Link to="/squads" className="nv-menu-item" onClick={() => setAccountOpen(false)}>👥 My squad</Link>
                <Link to="/leaderboard" className="nv-menu-item" onClick={() => setAccountOpen(false)}>🏆 My rank</Link>
                <Link to="/profile" className="nv-menu-item" onClick={() => setAccountOpen(false)}>👤 Profile</Link>
                <button type="button" className="nv-menu-item danger" onClick={logout}>↩ Log out</button>
              </div>
            </div>
          ) : (
            <>
              <Link to="/login" className="nv-btn ghost nv-hide-sm">Log in</Link>
              <Link to="/signup" className="nv-btn">Start free</Link>
            </>
          )}

          <button
            ref={burgerRef}
            type="button"
            className={`nv-burger ${mobileOpen ? 'open' : ''}`}
            aria-expanded={mobileOpen}
            aria-controls="nv-mobile"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMobileOpen((o) => !o)}
          >
            <span /><span /><span />
          </button>
        </div>
      </nav>

      <div id="nv-mobile" className="nv-mobile" hidden={!mobileOpen}>
        <div className="nv-mobile-inner">
          <ul className="nv-mobile-primary">
            {PRIMARY.map((l) => (
              <li key={l.to}>
                <NavLink to={l.to} end={l.end} className={({ isActive }) => `nv-mobile-link ${isActive ? 'active' : ''}`}>
                  {l.label}<span aria-hidden="true">→</span>
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="nv-mobile-label">Tools</div>
          <div className="nv-mobile-tools">
            {TOOLS.map((t) => <ToolLink key={t.label} tool={t} className="nv-tool compact" />)}
          </div>
          <div className="nv-mobile-account">
            {signedIn ? (
              <>
                <div className="nv-menu-head">
                  <Avatar user={user} size={40} />
                  <span><b>{displayName}</b><small>{user.email}</small></span>
                </div>
                <div className="nv-mobile-actions">
                  <Link to="/profile" className="nv-btn ghost">Profile</Link>
                  <button type="button" className="nv-btn ghost danger" onClick={logout}>Log out</button>
                </div>
              </>
            ) : (
              <div className="nv-mobile-actions">
                <Link to="/login" className="nv-btn ghost">Log in</Link>
                <Link to="/signup" className="nv-btn">Start free</Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
