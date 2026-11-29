import { useCallback, useEffect, useRef, useState } from 'react';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { app } from '../../Components/Firebase/Firebase';

/*
 * Keeps the Launchpad sprint in sync between this device and Firestore.
 *
 * - Guests: saved in localStorage only.
 * - Signed in: saved to Firestore at sprints/{uid}, with a per-user localStorage cache
 *   so the page paints instantly and survives brief offline moments.
 * - Signing in after building a sprint as a guest moves that sprint into the account
 *   (whichever copy was changed most recently wins).
 *
 * sync status: 'loading' | 'local' | 'idle' | 'saving' | 'saved' | 'error'
 */

// Keeps the pre-rename "educome" prefix on purpose: changing it would wipe saved data for existing users.
const GUEST_KEY = 'educome.launchpad.v1';
const userKey = (uid) => `${GUEST_KEY}.${uid}`;
const SAVE_DELAY_MS = 800;

const readLocal = (key) => {
  try { return JSON.parse(localStorage.getItem(key)) || null; } catch { return null; }
};
const writeLocal = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
};
// Firestore rejects `undefined` values; a JSON round-trip drops them.
const clean = (value) => JSON.parse(JSON.stringify(value));

const db = getFirestore(app);
const sprintDoc = (uid) => doc(db, 'sprints', uid);

async function pushToCloud(uid, state) {
  await setDoc(sprintDoc(uid), {
    state: clean(state),
    clientUpdatedAt: state.updatedAt || Date.now(),
    updatedAt: serverTimestamp(),
  });
}

export function useSprintStore() {
  const [state, setStateRaw] = useState(() => readLocal(GUEST_KEY) || {});
  const [user, setUser] = useState(undefined); // undefined while Firebase is still checking
  const [sync, setSync] = useState('loading');

  const uidRef = useRef(null);
  const timerRef = useRef(null);
  const pendingRef = useRef(null);

  const flush = useCallback(async () => {
    clearTimeout(timerRef.current);
    const uid = uidRef.current;
    const pending = pendingRef.current;
    if (!uid || !pending) return;
    pendingRef.current = null;
    try {
      await pushToCloud(uid, pending);
      if (uidRef.current === uid && !pendingRef.current) setSync('saved');
    } catch (err) {
      console.error('Launchpad: could not save sprint to Firestore', err);
      if (uidRef.current === uid) {
        pendingRef.current = pendingRef.current || pending;
        setSync('error');
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(getAuth(app), async (u) => {
      // Switching accounts: save whatever the previous one still had pending.
      if (pendingRef.current && uidRef.current && uidRef.current !== u?.uid) await flush();
      uidRef.current = u ? u.uid : null;
      setUser(u);

      if (!u) {
        setStateRaw(readLocal(GUEST_KEY) || {});
        setSync('local');
        return;
      }

      const cached = readLocal(userKey(u.uid));
      const guest = readLocal(GUEST_KEY);
      if (cached) setStateRaw(cached);
      setSync('loading');

      try {
        const snap = await getDoc(sprintDoc(u.uid));
        if (uidRef.current !== u.uid) return;
        const cloud = snap.exists() ? snap.data().state : null;

        let best = cloud;
        let bestAt = snap.exists() ? snap.data().clientUpdatedAt || 0 : 0;
        [cached, guest].forEach((c) => {
          if (c?.sprint && (c.updatedAt || 0) > bestAt) {
            best = c;
            bestAt = c.updatedAt || 0;
          }
        });
        best = best || {};

        setStateRaw(best);
        writeLocal(userKey(u.uid), best);
        if (guest) localStorage.removeItem(GUEST_KEY);

        if (best.sprint && best !== cloud) {
          pendingRef.current = best;
          await flush();
        } else {
          setSync(best.sprint ? 'saved' : 'idle');
        }
      } catch (err) {
        console.error('Launchpad: could not load sprint from Firestore', err);
        if (uidRef.current === u.uid) setSync('error');
      }
    });

    return () => {
      unsubscribe();
      flush(); // save immediately when leaving the page
    };
  }, [flush]);

  const setState = useCallback((next) => {
    const stamped = { ...next, updatedAt: Date.now() };
    setStateRaw(stamped);
    const uid = uidRef.current;
    if (!uid) {
      writeLocal(GUEST_KEY, stamped);
      return;
    }
    writeLocal(userKey(uid), stamped);
    pendingRef.current = stamped;
    setSync('saving');
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(flush, SAVE_DELAY_MS);
  }, [flush]);

  const reset = useCallback(async () => {
    clearTimeout(timerRef.current);
    pendingRef.current = null;
    const uid = uidRef.current;
    setStateRaw({});
    if (!uid) {
      localStorage.removeItem(GUEST_KEY);
      return;
    }
    localStorage.removeItem(userKey(uid));
    try {
      await deleteDoc(sprintDoc(uid));
      setSync('idle');
    } catch (err) {
      console.error('Launchpad: could not delete sprint from Firestore', err);
      setSync('error');
    }
  }, []);

  const retry = useCallback(() => {
    if (!uidRef.current || (!pendingRef.current && !state.sprint)) return;
    pendingRef.current = pendingRef.current || state;
    setSync('saving');
    flush();
  }, [flush, state]);

  return { state, setState, reset, retry, user, sync, ready: user !== undefined && !(user && sync === 'loading' && !state.sprint) };
}
