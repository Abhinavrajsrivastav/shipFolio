import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getFirestore, collection, doc, addDoc, getDoc, getDocs, updateDoc, deleteDoc,
  query, where, limit, orderBy, onSnapshot, runTransaction, serverTimestamp,
  arrayRemove, deleteField,
} from 'firebase/firestore';
import { app } from '../../Components/Firebase/Firebase';

/*
 * Firestore layout
 *   squads/{squadId}
 *     name, college, collegeKey, focus, createdBy, createdAt, open, maxSize
 *     memberIds: [uid]                 (for "which squad am I in?" queries)
 *     members:   { [uid]: { name, photoURL, github, joinedAt, stats } }
 *   squads/{squadId}/feed/{eventId}
 *     uid, name, type ('join'|'leave'|'start'|'week'|'cheer'|'nudge'|'msg'), text, to?, createdAt
 *
 * Security rules that match this layout are in firestore.rules.example at the repo root.
 */

export const MAX_SQUAD_SIZE = 4;
export const MAX_MESSAGE_LENGTH = 280;

const db = getFirestore(app);
const squadsCol = collection(db, 'squads');
const squadRef = (id) => doc(db, 'squads', id);
const feedCol = (id) => collection(db, 'squads', id, 'feed');
const clean = (v) => JSON.parse(JSON.stringify(v));

export const collegeKeyOf = (college) => college.toLowerCase().replace(/[^a-z0-9]/g, '');

// Keeps the pre-rename "educome" prefix on purpose: changing it would wipe saved data for existing users.
const COLLEGE_KEY = 'educome.college';
export const savedCollege = () => localStorage.getItem(COLLEGE_KEY) || '';
export const saveCollege = (college) => localStorage.setItem(COLLEGE_KEY, college);

export function displayNameOf(user) {
  return (user?.displayName || '').trim() || 'Builder';
}

function memberEntry(me, stats) {
  return clean({
    name: me.name.slice(0, 40),
    photoURL: me.photoURL || '',
    github: me.github || '',
    joinedAt: Date.now(),
    stats: stats || null,
  });
}

export async function findOpenSquads(college) {
  const key = collegeKeyOf(college);
  if (!key) return [];
  const snap = await getDocs(query(squadsCol, where('collegeKey', '==', key), where('open', '==', true), limit(25)));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .filter((s) => s.memberIds.length < (s.maxSize || MAX_SQUAD_SIZE))
    .sort((a, b) => b.memberIds.length - a.memberIds.length);
}

export async function getSquad(id) {
  const snap = await getDoc(squadRef(id));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function createSquad({ name, college, focus, me, stats }) {
  const ref = await addDoc(squadsCol, {
    name: name.trim().slice(0, 40),
    college: college.trim().slice(0, 80),
    collegeKey: collegeKeyOf(college),
    focus: focus || '',
    createdBy: me.uid,
    createdAt: serverTimestamp(),
    open: true,
    maxSize: MAX_SQUAD_SIZE,
    memberIds: [me.uid],
    members: { [me.uid]: memberEntry(me, stats) },
  });
  await addDoc(feedCol(ref.id), { uid: me.uid, name: me.name, type: 'join', text: 'started the squad 🎉', createdAt: serverTimestamp() });
  return ref.id;
}

export async function joinSquad(id, me, stats) {
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(squadRef(id));
    if (!snap.exists()) throw new Error('This squad no longer exists.');
    const data = snap.data();
    if (data.memberIds.includes(me.uid)) return;
    if (!data.open) throw new Error('This squad is not taking new members.');
    if (data.memberIds.length >= (data.maxSize || MAX_SQUAD_SIZE)) throw new Error('This squad is already full.');
    tx.update(squadRef(id), {
      memberIds: [...data.memberIds, me.uid],
      [`members.${me.uid}`]: memberEntry(me, stats),
    });
  });
  await addDoc(feedCol(id), { uid: me.uid, name: me.name, type: 'join', text: 'joined the squad 👋', createdAt: serverTimestamp() });
}

export async function leaveSquad(squad, uid) {
  if (squad.memberIds.length <= 1) {
    await deleteDoc(squadRef(squad.id));
    return;
  }
  const name = squad.members[uid]?.name || 'Someone';
  // Post first: once you have left you can no longer write to the feed.
  await addDoc(feedCol(squad.id), { uid, name, type: 'leave', text: 'left the squad', createdAt: serverTimestamp() });
  await updateDoc(squadRef(squad.id), { memberIds: arrayRemove(uid), [`members.${uid}`]: deleteField() });
}

export async function setSquadOpen(id, open) {
  await updateDoc(squadRef(id), { open });
}

export function subscribeFeed(id, onEvents) {
  const q = query(feedCol(id), orderBy('createdAt', 'desc'), limit(40));
  return onSnapshot(
    q,
    (snap) => onEvents(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => console.error('Squads: feed subscription failed', err)
  );
}

/**
 * Your current squad (live), plus helpers to publish your progress and post to the feed.
 * squad: undefined while loading, null when you are not in one.
 */
export function useMySquad(user) {
  const [squad, setSquad] = useState(undefined);
  const squadRefLatest = useRef(null);
  const lastPublished = useRef('');
  const timer = useRef(null);
  const uid = user?.uid;

  useEffect(() => {
    squadRefLatest.current = null;
    lastPublished.current = '';
    if (!uid) {
      setSquad(null);
      return undefined;
    }
    setSquad(undefined);
    const q = query(squadsCol, where('memberIds', 'array-contains', uid), limit(1));
    return onSnapshot(
      q,
      (snap) => {
        const next = snap.empty ? null : { id: snap.docs[0].id, ...snap.docs[0].data() };
        squadRefLatest.current = next;
        setSquad(next);
      },
      (err) => {
        console.error('Squads: could not load your squad', err);
        setSquad(null);
      }
    );
  }, [uid]);

  const squadId = squad?.id;

  const publishStats = useCallback((stats) => {
    if (!uid || !squadId) return;
    const json = JSON.stringify(stats || null);
    const current = squadRefLatest.current?.members?.[uid]?.stats || null;
    // Firestore doesn't preserve key order, so compare field by field.
    const unchanged = stats && current
      ? Object.keys(stats).every((k) => stats[k] === current[k])
      : stats === current;
    if (json === lastPublished.current || unchanged) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      lastPublished.current = json;
      updateDoc(squadRef(squadId), {
        [`members.${uid}.stats`]: stats ? clean({ ...stats, updatedAt: Date.now() }) : null,
      }).catch((err) => {
        lastPublished.current = '';
        console.error('Squads: could not publish your progress', err);
      });
    }, 1500);
  }, [uid, squadId]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const postEvent = useCallback(async (type, text, extra = {}) => {
    const s = squadRefLatest.current;
    if (!uid || !s) return;
    try {
      await addDoc(feedCol(s.id), {
        uid,
        name: s.members?.[uid]?.name || 'Builder',
        type,
        text: text.slice(0, MAX_MESSAGE_LENGTH),
        ...extra,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('Squads: could not post to the feed', err);
      throw err;
    }
  }, [uid]);

  return { squad, publishStats, postEvent };
}
