// Shared sprint maths, used by Launchpad (your dashboard) and Squads (your squad's view of you).

export const XP_PER_TASK = 25;
export const XP_PER_COMMIT = 5;
export const MAX_COMMIT_XP = 200;

export const LEVELS = [
  { xp: 0, name: 'Tutorial Watcher' },
  { xp: 100, name: 'Curious Coder' },
  { xp: 250, name: 'Builder' },
  { xp: 450, name: 'Shipper' },
  { xp: 700, name: 'Launch Captain' },
  { xp: 1000, name: 'Founder Mode' },
];

export const todayKey = () => new Date().toISOString().slice(0, 10);

export function levelFor(xp) {
  let idx = 0;
  LEVELS.forEach((l, i) => { if (xp >= l.xp) idx = i; });
  const current = LEVELS[idx];
  const next = LEVELS[idx + 1];
  const progress = next ? (xp - current.xp) / (next.xp - current.xp) : 1;
  return { idx, current, next, progress };
}

export function streakFrom(activeDays) {
  let streak = 0;
  const d = new Date();
  // A streak still counts if you haven't coded yet today.
  if (!activeDays.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
  while (activeDays.has(d.toISOString().slice(0, 10))) {
    streak += 1;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

/** Everything the UI needs to know about a sprint's progress. */
export function computeStats(state) {
  const { sprint, done = {}, localDays = {}, github, profile = {} } = state || {};
  if (!sprint) return null;

  const totalTasks = sprint.weeks.reduce((s, w) => s + w.tasks.length, 0);
  const doneCount = Object.values(done).filter(Boolean).length;
  const pct = totalTasks ? Math.round((doneCount / totalTasks) * 100) : 0;
  const commits = github?.commits || 0;
  const xp = doneCount * XP_PER_TASK + Math.min(commits * XP_PER_COMMIT, MAX_COMMIT_XP);
  const lvl = levelFor(xp);

  const activeDays = new Set(Object.keys(localDays));
  Object.keys(github?.days || {}).forEach((d) => activeDays.add(d));
  const streak = streakFrom(activeDays);

  const weekDone = (wi) => sprint.weeks[wi].tasks.every((_, ti) => done[`${wi}-${ti}`]);
  const weeksDone = sprint.weeks.filter((_, wi) => weekDone(wi)).length;
  const allDone = weeksDone === sprint.weeks.length;
  const currentWeek = allDone ? sprint.weeks.length - 1 : Math.max(0, sprint.weeks.findIndex((_, wi) => !weekDone(wi)));

  return {
    projectName: sprint.projectName,
    role: profile.role || '',
    pct,
    xp,
    lvl,
    streak,
    commits,
    weeksDone,
    weeksTotal: sprint.weeks.length,
    currentWeek,
    currentWeekTitle: sprint.weeks[currentWeek]?.title || '',
    allDone,
  };
}

/** The small, public slice of your progress that squad mates can see. */
export function publicStats(stats) {
  if (!stats) return null;
  return {
    projectName: stats.projectName,
    role: stats.role,
    pct: stats.pct,
    xp: stats.xp,
    level: stats.lvl.idx + 1,
    levelName: stats.lvl.current.name,
    streak: stats.streak,
    weeksDone: stats.weeksDone,
    weeksTotal: stats.weeksTotal,
    currentWeek: stats.currentWeek,
    currentWeekTitle: stats.currentWeekTitle,
    allDone: stats.allDone,
  };
}
