// Tests for the scoring that runs in the Edge Functions, including attempts to cheat.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGameServer } from '../supabase/functions/_shared/game-server.js';
import { CHALLENGES, SCORING } from '../supabase/functions/_shared/game-data.js';
import { evaluate, startPlan, applyAction } from '../supabase/functions/_shared/rules.js';
import { memoryStore } from '../scripts/memory-store.mjs';
import { SOLUTIONS, timed } from './solutions.mjs';

function setup() {
  let clock = Date.parse('2027-02-10T00:00:00Z');
  const store = memoryStore();
  const game = createGameServer(store, { now: () => clock });
  return { store, game, wait: (ms) => (clock += ms) };
}

async function newGame(game, deviceId = 'device-0001', nickname = 'SparkyEE') {
  const r = await game.startGame({ op: 'start', nickname, deviceId });
  return r.sessionId;
}

async function play(game, wait, sessionId, i, actions, ms = 20000) {
  await game.startGame({ op: 'begin', sessionId, challenge: i });
  wait(ms);
  return game.submitScore({ sessionId, challenge: i, actions });
}

test('every sample solution solves its challenge', () => {
  CHALLENGES.forEach((ch, i) => {
    const plan = startPlan(ch);
    for (const a of timed(SOLUTIONS[i])) assert.equal(applyAction(ch, plan, a).ok, true, `${ch.id} ${a.code}`);
    assert.equal(evaluate(ch, plan).done, true, ch.id);
  });
});

test('a full good game scores on the server, wins a prize and reaches the leaderboard', async () => {
  const { store, game, wait } = setup();
  const id = await newGame(game);
  let last;
  for (let i = 0; i < CHALLENGES.length; i++) last = await play(game, wait, id, i, timed(SOLUTIONS[i]));
  assert.equal(last.final.rank, 1);
  assert.ok(last.final.score > SCORING.PRIZE_SCORE);
  assert.equal(last.final.wonPrize, true);
  assert.match(last.final.prizeCode, /^[0-9A-F]{6}$/);
  assert.equal(store.board()[0].score, last.final.score);
  // 20 s per challenge: 700 + round(300 * (1 - (20/180)^2)) = 996 each.
  assert.equal(last.final.score, 4 * 996);
});

test('speed is timed by the server, not the phone', async () => {
  const { game, wait } = setup();
  const id = await newGame(game);
  // The phone claims it took 10 s, but the server saw 120 s.
  const r = await play(game, wait, id, 0, timed(SOLUTIONS[0], 10000), 120000);
  assert.equal(r.seconds, 120);
  assert.equal(r.bonus, Math.round(300 * (1 - (120 / 180) ** 2)));
});

test('the browser cannot send a score: a "score" field is ignored', async () => {
  const { game, wait } = setup();
  const id = await newGame(game);
  await game.startGame({ op: 'begin', sessionId: id, challenge: 0 });
  wait(20000);
  const r = await game.submitScore({ sessionId: id, challenge: 0, actions: [], score: 4000, points: 1000 });
  assert.equal(r.points, 0);
});

test('actions faster than a person are refused', async () => {
  const { game, wait } = setup();
  const id = await newGame(game);
  const bot = SOLUTIONS[0].map(([type, f], i) => ({ t: 1000 + i * 20, type, ...f }));
  await assert.rejects(play(game, wait, id, 0, bot), /Too fast/);
});

test('actions timed after the challenge was submitted are refused', async () => {
  const { game, wait } = setup();
  const id = await newGame(game);
  await assert.rejects(play(game, wait, id, 0, timed(SOLUTIONS[0], 60000), 5000), /timing/);
});

test('made-up moves are refused', async () => {
  const { game, wait } = setup();
  const cases = [
    [{ t: 1000, type: 'add', code: 'FAKE9999', to: 'T1-2025' }], // no such course
    [{ t: 1000, type: 'add', code: 'MATH1131', to: 'S1-2028' }], // period not in this challenge
    [{ t: 1000, type: 'add', code: 'MATH1131', to: 'T1-2025' }, { t: 2000, type: 'add', code: 'MATH1131', to: 'T2-2025' }], // twice
    [{ t: 1000, type: 'remove', code: 'ELEC1111', from: 'T1-2025' }], // not in the plan
    [{ t: 1000, type: 'teleport' }],
  ];
  for (const [n, actions] of cases.entries()) {
    const id = await newGame(game, `device-bad-${n}`);
    await assert.rejects(play(game, wait, id, 0, actions), /not possible/);
  }
  // Challenge 2 has a past term: nothing can be added to it or taken out of it.
  const pastCases = [
    [{ t: 1000, type: 'add', code: 'ELEC1111', to: 'T1-2025-done' }],
    [{ t: 1000, type: 'remove', code: 'DESN1000', from: 'T1-2025-done' }],
    [{ t: 1000, type: 'move', code: 'MATH1131', from: 'T1-2025-done', to: 'T2-2025' }],
  ];
  for (const [n, actions] of pastCases.entries()) {
    const id = await newGame(game, `device-past-${n}`);
    await play(game, wait, id, 0, []);
    await assert.rejects(play(game, wait, id, 1, actions), /not possible/);
  }
});

test('a challenge can only be scored once, and only in order', async () => {
  const { game, wait } = setup();
  const id = await newGame(game);
  await play(game, wait, id, 0, timed(SOLUTIONS[0]));
  await assert.rejects(game.submitScore({ sessionId: id, challenge: 0, actions: timed(SOLUTIONS[0]) }), /Wrong challenge/);
  await assert.rejects(game.submitScore({ sessionId: id, challenge: 2, actions: [] }), /Wrong challenge/);
  await assert.rejects(game.submitScore({ sessionId: id, challenge: 1, actions: [] }), /not started/);
});

test('reopening a challenge does not restart its clock', async () => {
  const { game, wait } = setup();
  const id = await newGame(game);
  await game.startGame({ op: 'begin', sessionId: id, challenge: 0 });
  wait(100000);
  await game.startGame({ op: 'begin', sessionId: id, challenge: 0 });
  wait(10000);
  const r = await game.submitScore({ sessionId: id, challenge: 0, actions: timed(SOLUTIONS[0], 9000) });
  assert.equal(r.seconds, 110);
});

test('traps cost points: not-offered adds are spotted by the server', async () => {
  const { game, wait } = setup();
  const id = await newGame(game);
  const actions = [...timed(SOLUTIONS[0], 15000), { t: 16000, type: 'restricted' }];
  actions.push({ t: 17000, type: 'move', code: 'DESN1000', from: 'T1-2025', to: 'T2-2025' }); // not offered in T2
  actions.push({ t: 18000, type: 'move', code: 'DESN1000', from: 'T2-2025', to: 'T1-2025' });
  const r = await play(game, wait, id, 0, actions);
  assert.equal(r.penalties, 100);
  assert.equal(r.points, 996 - 100);
});

test('one play per phone; rude nicknames blocked; unfinished games can restart', async () => {
  const { game, wait } = setup();
  await assert.rejects(game.startGame({ op: 'start', nickname: 'sh1t', deviceId: 'device-0002' }), /different nickname/);
  await assert.rejects(game.startGame({ op: 'start', nickname: '!!!', deviceId: 'device-0002' }), /letters/);

  const first = await newGame(game, 'device-0002');
  const again = await newGame(game, 'device-0002'); // reloaded before finishing
  assert.notEqual(first, again);
  await assert.rejects(game.startGame({ op: 'begin', sessionId: first, challenge: 0 }), /not found/);

  for (let i = 0; i < CHALLENGES.length; i++) await play(game, wait, again, i, []);
  const r = await game.startGame({ op: 'start', nickname: 'Other', deviceId: 'device-0002' });
  assert.equal(r.alreadyPlayed, true);
  assert.equal(r.score, 0);
  await assert.rejects(game.submitScore({ sessionId: again, challenge: 3, actions: [] }), /already finished/);
});

test('ranks: higher score first, ties go to whoever finished first', async () => {
  const { game, wait } = setup();
  const finishWith = async (device, sol) => {
    const id = await newGame(game, device);
    let r;
    for (let i = 0; i < CHALLENGES.length; i++) r = await play(game, wait, id, i, sol(i));
    return r.final;
  };
  const a = await finishWith('device-aaaa', () => []);
  const b = await finishWith('device-bbbb', (i) => timed(SOLUTIONS[i]));
  const c = await finishWith('device-cccc', () => []);
  assert.deepEqual([a.rank, b.rank, c.rank], [1, 1, 3]);
});
