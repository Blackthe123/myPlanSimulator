// Challenge 4 must have exactly one schedule that works: tries every possible placement
// of every required course and counts the ones that finish the challenge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGES, PERIODS } from '../supabase/functions/_shared/game-data.js';
import { evaluate, isOffered, requiredGroups } from '../supabase/functions/_shared/rules.js';

function winningSchedules(ch) {
  const open = ch.periods.map(([id]) => id).filter((id) => !PERIODS[id].past && !PERIODS[id].closed);
  const courses = requiredGroups(ch).map((g) => g[0]);
  const wins = [];
  const plan = Object.fromEntries(ch.periods.map(([id]) => [id, []]));
  (function place(i) {
    if (i === courses.length) {
      if (evaluate(ch, plan).done) wins.push(JSON.stringify(plan));
      return;
    }
    // Every open period, offered or not: a course in a period it doesn't run in can't win anyway.
    for (const pid of open) {
      plan[pid].push(courses[i]);
      place(i + 1);
      plan[pid].pop();
    }
  })(0);
  return wins;
}

test('challenge 4 (visa deadline) has exactly one winning schedule', () => {
  const ch = CHALLENGES.find((c) => c.id === 'visa');
  const wins = winningSchedules(ch);
  assert.equal(wins.length, 1, wins.join('\n'));
  const plan = JSON.parse(wins[0]);
  for (const [pid, codes] of Object.entries(plan)) for (const c of codes) assert.ok(isOffered(ch, c, pid));
});
