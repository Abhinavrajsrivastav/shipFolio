import { useEffect, useRef } from 'react';
import {
  getFirestore, collection, doc, setDoc, deleteDoc, getDocs, query, where, orderBy, limit, serverTimestamp,
} from 'firebase/firestore';
import { app } from '../../Components/Firebase/Firebase';
import { collegeKeyOf } from '../Squads/squadApi';

/*
 * Public, opt-in leaderboard.
 *   leaderboard/{uid}: { name, photoURL, college, collegeKey, stats, updatedAt }
 * `stats` is the same small public summary squads see (publicStats). Nothing else is shared.
 * Opt-in lives in the sprint itself (state.board = { optIn, name, college }), so it follows
 * the student across devices.
 */

const db = getFirestore(app);
const boardCol = collection(db, 'leaderboard');
const entryRef = (uid) => doc(db, 'leaderboard', uid);
const clean = (v) => JSON.parse(JSON.stringify(v));

export async function publishEntry(user, board, stats) {
  await setDoc(entryRef(user.uid), clean({
    name: board.name.trim().slice(0, 40),
    photoURL: user.photoURL || '',
    college: board.college.trim().slice(0, 80),
    collegeKey: collegeKeyOf(board.college),
    stats,
    updatedAt: serverTimestamp(),
  }));
}

export async function removeEntry(uid) {
  await deleteDoc(entryRef(uid));
}

const toEntries = (snap) => snap.docs
  .map((d) => ({ uid: d.id, ...d.data() }))
  .filter((e) => e.stats)
  .sort((a, b) => (b.stats.xp - a.stats.xp) || (b.stats.streak - a.stats.streak));

/** Everyone at one college (sorted client-side, so no composite index is needed). */
export async function fetchCollegeBoard(college) {
  const key = collegeKeyOf(college || '');
  if (!key) return [];
  return toEntries(await getDocs(query(boardCol, where('collegeKey', '==', key), limit(200))));
}

/** Top builders across every college. */
export async function fetchGlobalBoard() {
  return toEntries(await getDocs(query(boardCol, orderBy('stats.xp', 'desc'), limit(50))));
}

/**
 * Keeps your leaderboard entry in step with your sprint while you're opted in.
 * Writes at most once per 2 s, and only when something visible changed.
 */
export function useBoardSync(user, state, stats) {
  const last = useRef('');
  const timer = useRef(null);
  const board = state?.board;

  useEffect(() => {
    if (!user || !board?.optIn || !board.college || !stats) return undefined;
    const json = JSON.stringify([board.name, board.college, stats]);
    if (json === last.current) return undefined;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      last.current = json;
      publishEntry(user, board, stats).catch((err) => {
        last.current = '';
        console.error('Leaderboard: could not publish your entry', err);
      });
    }, 2000);
    return () => clearTimeout(timer.current);
  }, [user, board, stats]);
}
