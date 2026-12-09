// An in-memory stand-in for the Supabase tables, for tests and offline development.
import crypto from 'node:crypto';

export function memoryStore() {
  const sessions = new Map();
  const scores = [];
  const copy = (x) => (x ? structuredClone(x) : null);
  const ahead = (a, b) => b.score - a.score || Date.parse(a.finished_at) - Date.parse(b.finished_at);
  return {
    sessions,
    scores,
    async findSessionByDevice(deviceId) {
      return copy([...sessions.values()].find((s) => s.device_id === deviceId && !s.archived));
    },
    async getSession(id) {
      const s = sessions.get(id);
      return s && !s.archived ? copy(s) : null;
    },
    async insertSession(row) {
      const s = { id: crypto.randomUUID(), created_at: new Date().toISOString(), challenge: 0, challenge_started_at: null, results: [], total: 0, finished_at: null, prize_code: null, archived: false, ...row };
      sessions.set(s.id, s);
      return copy(s);
    },
    async deleteSession(id) {
      sessions.delete(id);
    },
    async updateSession(id, patch, expectedChallenge) {
      const s = sessions.get(id);
      if (!s || s.archived || s.finished_at || s.challenge !== expectedChallenge) return null;
      Object.assign(s, structuredClone(patch));
      return copy(s);
    },
    async insertScore(row) {
      if (scores.some((r) => r.session_id === row.session_id)) throw new Error('duplicate score');
      scores.push({ id: crypto.randomUUID(), archived: false, ...row });
    },
    async rankOf(score, finishedAt) {
      return scores.filter((r) => !r.archived && (r.score > score || (r.score === score && r.finished_at < finishedAt))).length + 1;
    },
    // What the public can read: the current leaderboard, best first.
    board() {
      return scores.filter((r) => !r.archived).sort(ahead);
    },
  };
}
