// The game's rules: prerequisites, offerings, UoC limits, progress and points.
// Shared by the browser (to show tags and progress while playing) and the Edge Functions
// (to work out the real score). Only the Edge Functions' result counts.

import { COURSES, PERIODS, SCORING } from './game-data.js';

export const order = (ch) => ch.periods.map(([id]) => id);
export const periodOf = (plan, code) => Object.keys(plan).find((p) => plan[p].includes(code)) || null;
export const uocIn = (plan, pid) => plan[pid].reduce((sum, c) => sum + COURSES[c].uoc, 0);
export const maxOf = (ch, pid) => (ch.periods.find(([id]) => id === pid) || [])[1];
export const openPeriods = (ch) => order(ch).filter((id) => !PERIODS[id].past && !PERIODS[id].closed);

// The plan a challenge starts with: periodId -> [codes].
export function startPlan(ch) {
  const plan = {};
  ch.periods.forEach(([pid]) => (plan[pid] = [...((ch.start || {})[pid] || [])]));
  return plan;
}

export function isOffered(ch, code, pid) {
  if (PERIODS[pid].closed) return false;
  const list = ch.offered && ch.offered[code];
  return !list || list.includes(pid);
}

export function prereqMet(ch, plan, code, pid) {
  const ord = order(ch);
  return (COURSES[code].prereqs || []).every((group) =>
    group.some((pre) => {
      const at = periodOf(plan, pre);
      if ((ch.completed || []).includes(pre) && (!at || PERIODS[at].past)) return true;
      return at && ord.indexOf(at) < ord.indexOf(pid);
    })
  );
}

function count(ch, plan) {
  const over = ch.periods.filter(([id, max]) => !PERIODS[id].past && uocIn(plan, id) > max).map(([id]) => id);
  let valid = 0;
  let redTags = 0;
  Object.keys(plan).forEach((pid) =>
    plan[pid].forEach((code) => {
      const bad = PERIODS[pid].past ? false : !prereqMet(ch, plan, code, pid) || !isOffered(ch, code, pid);
      if (bad) redTags += 1;
      if (ch.required.includes(code) && !bad && !over.includes(pid)) valid += 1;
    })
  );
  return { over, valid, redTags };
}

// How far the player has got: progress runs from 0 to 1 and only counts work done in
// this challenge (courses that were already fine at the start don't count).
export function evaluate(ch, plan) {
  const startValid = count(ch, startPlan(ch)).valid;
  const { over, valid, redTags } = count(ch, plan);
  const extras = Object.values(plan)
    .flat()
    .filter((c) => !ch.required.includes(c) && !(ch.completed || []).includes(c)).length;
  const room = ch.required.length - startValid;
  const progress = room <= 0 ? 1 : Math.max(0, Math.min(1, (valid - extras - startValid) / room));
  return { over, valid, extras, redTags, progress, done: progress === 1 && redTags === 0 && over.length === 0 };
}

// Each second costs a little more than the one before: 30 s keeps ~292, 90 s ~225, 180 s 0.
export function speedBonus(seconds) {
  const share = Math.max(0, 1 - Math.pow(seconds / SCORING.SPEED_WINDOW_S, 2));
  return Math.round(SCORING.SPEED_POINTS * share);
}

export function challengePoints(progress, seconds, penalties) {
  const progressPts = Math.round(SCORING.PROGRESS_POINTS * progress);
  const bonus = Math.round(speedBonus(seconds) * progress);
  return { progressPts, bonus, points: Math.max(0, progressPts + bonus - penalties) };
}

// Applies one player action to the plan (changing it in place).
// Actions: add {code, to} · remove {code, from} · move {code, from, to} ·
// restricted {} (a blocked try at changing a past term, which costs points).
// Returns { ok, trap }: ok is false when the action is impossible in the real game,
// which means the action list was made up.
export function applyAction(ch, plan, a) {
  const inChallenge = (pid) => typeof pid === 'string' && Object.prototype.hasOwnProperty.call(plan, pid);
  const known = (code) => typeof code === 'string' && Object.prototype.hasOwnProperty.call(COURSES, code);
  if (!a || typeof a !== 'object') return { ok: false };

  if (a.type === 'restricted') return { ok: true, trap: true };

  if (a.type === 'add') {
    if (!known(a.code) || !inChallenge(a.to) || PERIODS[a.to].past || periodOf(plan, a.code)) return { ok: false };
    plan[a.to].push(a.code);
    return { ok: true, trap: !isOffered(ch, a.code, a.to) };
  }

  if (a.type === 'remove') {
    if (!known(a.code) || !inChallenge(a.from) || PERIODS[a.from].past || !plan[a.from].includes(a.code)) return { ok: false };
    plan[a.from] = plan[a.from].filter((c) => c !== a.code);
    return { ok: true, trap: false };
  }

  if (a.type === 'move') {
    if (!known(a.code) || !inChallenge(a.from) || !inChallenge(a.to) || a.from === a.to) return { ok: false };
    if (PERIODS[a.from].past || PERIODS[a.to].past || !plan[a.from].includes(a.code)) return { ok: false };
    plan[a.from] = plan[a.from].filter((c) => c !== a.code);
    plan[a.to].push(a.code);
    return { ok: true, trap: !isOffered(ch, a.code, a.to) };
  }

  return { ok: false };
}
