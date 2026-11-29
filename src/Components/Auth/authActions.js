import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, sendPasswordResetEmail, updateProfile,
} from 'firebase/auth';
import { getFirestore, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { app } from '../Firebase/Firebase';

/*
 * Auth actions used by the login / signup page. Unlike the older helpers in Api/AuthFunction_Call,
 * these throw readable errors so the UI can show them, and they never overwrite an existing profile.
 */

const auth = getAuth(app);
const db = getFirestore(app);

const MESSAGES = {
  'auth/invalid-email': 'That email address doesn’t look right.',
  'auth/missing-email': 'Enter your email address.',
  'auth/missing-password': 'Enter your password.',
  'auth/user-not-found': 'No account uses that email. Want to sign up instead?',
  'auth/wrong-password': 'That password isn’t right. Try again or reset it.',
  'auth/invalid-credential': 'Email or password is incorrect.',
  'auth/invalid-login-credentials': 'Email or password is incorrect.',
  'auth/email-already-in-use': 'An account already uses this email. Try logging in.',
  'auth/weak-password': 'Use at least 6 characters for your password.',
  'auth/too-many-requests': 'Too many attempts. Wait a minute, or reset your password.',
  'auth/network-request-failed': 'Can’t reach the server. Check your connection.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups and try again.',
  'auth/account-exists-with-different-credential': 'This email is already registered with a different sign-in method.',
  'auth/user-disabled': 'This account has been disabled.',
};

/** Popup closed by the user: not an error worth showing. */
const SILENT = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request']);

export function friendlyError(err) {
  if (SILENT.has(err?.code)) return '';
  return MESSAGES[err?.code] || 'Something went wrong. Please try again.';
}

async function saveProfile(user, extra = {}) {
  try {
    const data = { email: user.email || '', lastLoginAt: serverTimestamp(), ...extra };
    const name = (extra.name || user.displayName || '').trim();
    if (name) data.name = name; else delete data.name; // never blank out a saved name
    await setDoc(doc(db, 'users', user.uid), data, { merge: true });
  } catch (err) {
    // Profile storage is best-effort; never block sign-in on it.
    console.error('Could not save user profile', err);
  }
}

function remember(user) {
  try { localStorage.setItem('userData', JSON.stringify(user)); } catch { /* storage blocked */ }
}

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const { user } = await signInWithPopup(auth, provider);
  await saveProfile(user);
  remember(user);
  return user;
}

export async function logIn(email, password) {
  const { user } = await signInWithEmailAndPassword(auth, email.trim(), password);
  await saveProfile(user);
  remember(user);
  return user;
}

export async function signUp(name, email, password) {
  const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (name.trim()) await updateProfile(user, { displayName: name.trim() });
  await saveProfile(user, { name: name.trim(), createdAt: serverTimestamp() });
  remember(user);
  return user;
}

export async function resetPassword(email) {
  await sendPasswordResetEmail(auth, email.trim());
}
