// Sessions and scores in the Supabase database. Uses the service role key, which Supabase
// gives every Edge Function and which never reaches the browser. Row-level security
// stops the browser from writing to these tables itself.
import { createClient } from 'npm:@supabase/supabase-js@2';

export function supabaseStore() {
  const db = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false },
  });
  const check = ({ data, error }) => {
    if (error) throw error;
    return data;
  };

  return {
    async findSessionByDevice(deviceId) {
      return check(await db.from('game_sessions').select('*').eq('device_id', deviceId).eq('archived', false).maybeSingle());
    },
    async getSession(id) {
      return check(await db.from('game_sessions').select('*').eq('id', id).eq('archived', false).maybeSingle());
    },
    async insertSession(row) {
      return check(await db.from('game_sessions').insert(row).select().single());
    },
    async deleteSession(id) {
      check(await db.from('game_sessions').delete().eq('id', id));
    },
    // Updates only if the session is still on the expected challenge; returns null otherwise.
    async updateSession(id, patch, expectedChallenge) {
      return check(
        await db.from('game_sessions').update(patch).eq('id', id).eq('challenge', expectedChallenge).is('finished_at', null).select().maybeSingle()
      );
    },
    async insertScore(row) {
      check(await db.from('scores').insert(row));
    },
    // 1 + the number of scores ahead: higher, or the same and finished earlier.
    async rankOf(score, finishedAt) {
      const { count, error } = await db
        .from('scores')
        .select('id', { count: 'exact', head: true })
        .eq('archived', false)
        .or(`score.gt.${score},and(score.eq.${score},finished_at.lt."${finishedAt}")`);
      if (error) throw error;
      return (count || 0) + 1;
    },
  };
}
