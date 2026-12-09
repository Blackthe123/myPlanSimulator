// What the two Edge Functions do, written without Supabase so it can be tested on its own.
// The browser never sends a score: it sends what the player did, and this code replays it
// against the rules, times it with the server's clock and works out the points.
//
// store: where sessions and scores live (Supabase in production, memory in tests/offline dev).

import { CHALLENGES, SCORING } from './game-data.js';
import { applyAction, challengePoints, evaluate, startPlan } from './rules.js';
import { cleanNickname, isRude } from './nickname-filter.js';

export class GameError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CLOCK_SLACK_MS = 3000; // phone and server clocks, plus network time

function prizeCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(3));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function createGameServer(store, { now = () => Date.now() } = {}) {
  async function finalFor(session) {
    const rank = await store.rankOf(session.total, session.finished_at);
    const wonPrize = session.total >= SCORING.PRIZE_SCORE;
    return { score: session.total, rank, wonPrize, prizeCode: wonPrize ? session.prize_code : null };
  }

  async function liveSession(sessionId) {
    if (typeof sessionId !== 'string' || !UUID.test(sessionId)) throw new GameError(400, 'Missing game session.');
    const session = await store.getSession(sessionId);
    if (!session) throw new GameError(404, 'Game session not found. Please reload the page.');
    if (session.finished_at) throw new GameError(409, 'This game is already finished.');
    return session;
  }

  // start-game: { op: 'start', nickname, deviceId } or { op: 'begin', sessionId, challenge }
  async function startGame(body) {
    if (body.op === 'start') {
      const nickname = cleanNickname(body.nickname);
      if (!nickname) throw new GameError(400, 'Use letters and numbers only.');
      if (isRude(nickname)) throw new GameError(400, 'Please pick a different nickname.');
      const deviceId = String(body.deviceId || '');
      if (deviceId.length < 8 || deviceId.length > 64) throw new GameError(400, 'Missing device id.');

      // One play per phone: a finished game stands. An unfinished one (page reloaded) starts again.
      const existing = await store.findSessionByDevice(deviceId);
      if (existing && existing.finished_at) return { alreadyPlayed: true, ...(await finalFor(existing)) };
      if (existing) await store.deleteSession(existing.id);

      const session = await store.insertSession({ device_id: deviceId, nickname });
      return { sessionId: session.id, nickname, challenges: CHALLENGES.length, prizeScore: SCORING.PRIZE_SCORE };
    }

    if (body.op === 'begin') {
      const session = await liveSession(body.sessionId);
      if (body.challenge !== session.challenge) throw new GameError(409, 'Wrong challenge.');
      // The clock starts the first time a challenge is opened, and reloading doesn't reset it.
      if (!session.challenge_started_at) {
        await store.updateSession(session.id, { challenge_started_at: new Date(now()).toISOString() }, session.challenge);
      }
      return { ok: true };
    }

    throw new GameError(400, 'Unknown request.');
  }

  // submit-score: { sessionId, challenge, actions: [{ t, type, code?, from?, to? }] }
  // t is milliseconds since the challenge opened, by the phone's clock.
  async function submitScore(body) {
    const session = await liveSession(body.sessionId);
    const index = session.challenge;
    if (body.challenge !== index) throw new GameError(409, 'Wrong challenge.');
    if (!session.challenge_started_at) throw new GameError(409, 'Challenge was not started.');
    const ch = CHALLENGES[index];

    const actions = body.actions;
    if (!Array.isArray(actions) || actions.length > SCORING.MAX_ACTIONS) throw new GameError(400, 'Bad action list.');

    const elapsedMs = now() - Date.parse(session.challenge_started_at);
    const plan = startPlan(ch);
    let traps = 0;
    let lastT = 0;
    let lastChangeT = -Infinity;
    for (const a of actions) {
      const t = a && a.t;
      if (!Number.isInteger(t) || t < lastT || t > elapsedMs + CLOCK_SLACK_MS) throw new GameError(400, 'Bad action timing.');
      if (a.type !== 'restricted') {
        if (t - lastChangeT < SCORING.MIN_ACTION_GAP_MS) throw new GameError(400, 'Too fast to be a person.');
        lastChangeT = t;
      }
      lastT = t;
      const result = applyAction(ch, plan, a);
      if (!result.ok) throw new GameError(400, 'That move is not possible in the game.');
      if (result.trap) traps += 1;
    }

    const ev = evaluate(ch, plan);
    const seconds = Math.max(0, Math.round(elapsedMs / 1000));
    const penalties = traps * SCORING.TRAP_PENALTY;
    const { progressPts, bonus, points } = challengePoints(ev.progress, seconds, penalties);
    const result = { challenge: ch.id, progress: ev.progress, done: ev.done, seconds, penalties, progressPts, bonus, points };

    const results = [...(session.results || []), result];
    const total = results.reduce((s, r) => s + r.points, 0);
    if (total > SCORING.MAX_SCORE) throw new GameError(400, 'Score out of range.');
    const last = index + 1 >= CHALLENGES.length;

    const patch = { results, total, challenge: index + 1, challenge_started_at: null };
    if (last) {
      patch.finished_at = new Date(now()).toISOString();
      patch.prize_code = total >= SCORING.PRIZE_SCORE ? prizeCode() : null;
    }
    // Only succeeds if nobody submitted this challenge in the meantime (no double scoring).
    const updated = await store.updateSession(session.id, patch, index);
    if (!updated) throw new GameError(409, 'This challenge was already submitted.');

    const reply = { ...result, total };
    if (last) {
      await store.insertScore({ session_id: updated.id, nickname: updated.nickname, score: total, finished_at: updated.finished_at });
      reply.final = await finalFor(updated);
    }
    return reply;
  }

  return { startGame, submitScore };
}
