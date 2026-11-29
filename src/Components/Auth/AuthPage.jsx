import React, { useContext, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../Context/AuthProvider';
import { signInWithGoogle, logIn, signUp, resetPassword, friendlyError } from './authActions';
import BrandMark from '../Brand/BrandMark';
import './AuthPage.css';

const DEFAULT_NEXT = '/launchpad';

const COPY = {
  login: {
    eyebrow: 'Welcome back',
    title: 'Log in to keep shipping',
    sub: 'Your sprint, squad and streak are waiting.',
    google: 'Continue with Google',
    submit: 'Log in',
    busy: 'Logging in…',
    switchText: 'New to Shipfolio?',
    switchLink: 'Create a free account',
    switchTo: '/signup',
  },
  signup: {
    eyebrow: 'Free for students',
    title: 'Create your account',
    sub: 'Start a 6-week Build Sprint in under a minute.',
    google: 'Sign up with Google',
    submit: 'Create account',
    busy: 'Creating your account…',
    switchText: 'Already have an account?',
    switchLink: 'Log in',
    switchTo: '/login',
  },
};

const BENEFITS = [
  { icon: '☁️', title: 'Your sprint, on every device', text: 'Progress syncs to your account automatically.' },
  { icon: '👥', title: 'Build with your campus', text: 'Join a squad of 2–4 students from your college.' },
  { icon: '🏆', title: 'Get on the leaderboard', text: 'Show who’s actually shipping at your college.' },
];

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function strengthOf(pw) {
  if (!pw) return { score: 0, label: '' };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score += 1;
  if (pw.length < 6) return { score: 0, label: 'Too short (6+ characters)' };
  return { score: Math.max(1, score), label: ['', 'Weak', 'Okay', 'Good', 'Strong'][Math.max(1, score)] };
}

function PasswordField({ id, label, value, onChange, autoComplete, invalid, describedBy, extra }) {
  const [show, setShow] = useState(false);
  return (
    <div className="au-field">
      <div className="au-label-row">
        <label htmlFor={id}>{label}</label>
        {extra}
      </div>
      <div className="au-password">
        <input
          id={id}
          className={`au-input ${invalid ? 'invalid' : ''}`}
          type={show ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          required
        />
        <button type="button" className="au-eye" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>
          {show ? 'Hide' : 'Show'}
        </button>
      </div>
    </div>
  );
}

export default function AuthPage({ mode = 'login' }) {
  const copy = COPY[mode];
  const isSignup = mode === 'signup';
  const { user, setUser } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const next = new URLSearchParams(location.search).get('next') || location.state?.from || DEFAULT_NEXT;

  const [view, setView] = useState('form'); // 'form' | 'reset' | 'reset-sent'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');

  useEffect(() => { window.scrollTo(0, 0); }, []);
  useEffect(() => { setView('form'); setError(''); setFieldError(''); }, [mode]);

  const finish = (u) => {
    setUser(u);
    navigate(next, { replace: true });
  };

  const run = async (what, fn) => {
    setBusy(what);
    setError('');
    try {
      await fn();
    } catch (err) {
      console.error(err);
      setError(friendlyError(err));
      if (['auth/invalid-email', 'auth/user-not-found', 'auth/email-already-in-use', 'auth/missing-email'].includes(err?.code)) setFieldError('email');
      else if (['auth/wrong-password', 'auth/weak-password', 'auth/missing-password', 'auth/invalid-credential', 'auth/invalid-login-credentials'].includes(err?.code)) setFieldError('password');
    } finally {
      setBusy('');
    }
  };

  const onGoogle = () => run('google', async () => finish(await signInWithGoogle()));

  const onSubmit = (e) => {
    e.preventDefault();
    setFieldError('');
    if (isSignup && !name.trim()) { setError('Tell us your name. It’s how your squad will see you.'); setFieldError('name'); return; }
    if (!email.trim()) { setError('Enter your email address.'); setFieldError('email'); return; }
    if (password.length < 6) { setError('Use at least 6 characters for your password.'); setFieldError('password'); return; }
    run('email', async () => finish(isSignup ? await signUp(name, email, password) : await logIn(email, password)));
  };

  const onReset = (e) => {
    e.preventDefault();
    if (!email.trim()) { setError('Enter the email you signed up with.'); setFieldError('email'); return; }
    run('reset', async () => { await resetPassword(email); setView('reset-sent'); });
  };

  const strength = strengthOf(password);
  const signedInAs = user?.email;

  return (
    <div className="au">
      <div className="au-glow" aria-hidden="true" />

      <aside className="au-side" aria-hidden="true">
        <div className="au-side-inner">
          <div className="au-side-brand">
            <BrandMark size={34} />
            <span>Shipfolio</span>
          </div>
          <h2>Stop watching tutorials. <span className="au-grad">Ship proof.</span></h2>
          <ul className="au-benefits">
            {BENEFITS.map((b) => (
              <li key={b.title}>
                <span className="au-benefit-icon">{b.icon}</span>
                <span><b>{b.title}</b><small>{b.text}</small></span>
              </li>
            ))}
          </ul>
          <div className="au-proof">
            <div className="au-proof-top"><span>SHIPFOLIO · PROOF CARD</span><span>Shipper</span></div>
            <div className="au-proof-name">CampusSwap</div>
            <div className="au-proof-nums">
              <div><b>68%</b><small>shipped</small></div>
              <div><b>12</b><small>day streak</small></div>
              <div><b>47</b><small>commits</small></div>
            </div>
          </div>
        </div>
      </aside>

      <main className="au-main">
        <div className="au-card">
          {signedInAs && view === 'form' && (
            <div className="au-notice">
              <span>You’re signed in as <b>{signedInAs}</b>.</span>
              <Link to={DEFAULT_NEXT}>Go to my sprint →</Link>
            </div>
          )}

          {view === 'form' && (
            <>
              <div className="au-eyebrow">{copy.eyebrow}</div>
              <h1>{copy.title}</h1>
              <p className="au-sub">{copy.sub}</p>

              <button type="button" className="au-google" onClick={onGoogle} disabled={!!busy}>
                <GoogleIcon />
                {busy === 'google' ? 'Opening Google…' : copy.google}
              </button>

              <div className="au-divider" role="separator"><span>or use email</span></div>

              <form className="au-form" onSubmit={onSubmit} noValidate>
                {isSignup && (
                  <div className="au-field">
                    <div className="au-label-row"><label htmlFor="au-name">Your name</label></div>
                    <input id="au-name" className={`au-input ${fieldError === 'name' ? 'invalid' : ''}`} type="text" autoComplete="name"
                      value={name} onChange={(e) => setName(e.target.value)} placeholder="Priya Sharma" maxLength={40}
                      aria-invalid={fieldError === 'name' || undefined} aria-describedby={error ? 'au-error' : undefined} />
                  </div>
                )}

                <div className="au-field">
                  <div className="au-label-row"><label htmlFor="au-email">Email</label></div>
                  <input id="au-email" className={`au-input ${fieldError === 'email' ? 'invalid' : ''}`} type="email" autoComplete="email" inputMode="email"
                    value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@college.edu"
                    aria-invalid={fieldError === 'email' || undefined} aria-describedby={error ? 'au-error' : undefined} />
                </div>

                <PasswordField
                  id="au-password"
                  label="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  invalid={fieldError === 'password'}
                  describedBy={[error ? 'au-error' : '', isSignup ? 'au-strength' : ''].filter(Boolean).join(' ') || undefined}
                  extra={!isSignup && (
                    <button type="button" className="au-link-btn" onClick={() => { setView('reset'); setError(''); setFieldError(''); }}>
                      Forgot password?
                    </button>
                  )}
                />

                {isSignup && (
                  <div className="au-strength" id="au-strength" aria-live="polite">
                    <div className="au-strength-bar">
                      {[1, 2, 3, 4].map((i) => <span key={i} className={strength.score >= i ? `on s${strength.score}` : ''} />)}
                    </div>
                    <small>{password ? strength.label : 'Use 8+ characters with a mix of letters, numbers and symbols.'}</small>
                  </div>
                )}

                {error && <p className="au-error" id="au-error" role="alert">{error}</p>}

                <button type="submit" className="au-submit" disabled={!!busy}>
                  {busy === 'email' ? copy.busy : copy.submit}
                </button>
              </form>

              {isSignup && (
                <p className="au-fineprint">By creating an account you agree to use Shipfolio responsibly. We never show your email publicly.</p>
              )}

              <p className="au-switch">
                {copy.switchText} <Link to={copy.switchTo} state={location.state}>{copy.switchLink}</Link>
              </p>
            </>
          )}

          {view === 'reset' && (
            <>
              <button type="button" className="au-back" onClick={() => { setView('form'); setError(''); }}>← Back to log in</button>
              <div className="au-eyebrow">Password reset</div>
              <h1>Forgot your password?</h1>
              <p className="au-sub">Enter your email and we’ll send you a link to choose a new one.</p>
              <form className="au-form" onSubmit={onReset} noValidate>
                <div className="au-field">
                  <div className="au-label-row"><label htmlFor="au-reset-email">Email</label></div>
                  <input id="au-reset-email" className={`au-input ${fieldError === 'email' ? 'invalid' : ''}`} type="email" autoComplete="email"
                    value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@college.edu"
                    aria-invalid={fieldError === 'email' || undefined} aria-describedby={error ? 'au-error' : undefined} />
                </div>
                {error && <p className="au-error" id="au-error" role="alert">{error}</p>}
                <button type="submit" className="au-submit" disabled={!!busy}>{busy === 'reset' ? 'Sending…' : 'Send reset link'}</button>
              </form>
            </>
          )}

          {view === 'reset-sent' && (
            <div className="au-sent" role="status">
              <div className="au-sent-icon" aria-hidden="true">📬</div>
              <h1>Check your inbox</h1>
              <p className="au-sub">If an account exists for <b>{email}</b>, a reset link is on its way. It can take a minute, so check your spam folder too.</p>
              <button type="button" className="au-submit" onClick={() => { setView('form'); setPassword(''); }}>Back to log in</button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
