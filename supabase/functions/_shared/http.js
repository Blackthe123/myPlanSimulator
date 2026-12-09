// Small helpers for the Edge Functions: CORS (the game runs on GitHub Pages, another
// address) and turning results and GameErrors into JSON replies.
import { GameError } from './game-server.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export async function handle(req, fn) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed.' });
  let body;
  try {
    const text = await req.text();
    if (text.length > 50_000) return json(413, { error: 'Too large.' });
    body = JSON.parse(text || '{}');
  } catch {
    return json(400, { error: 'Bad request.' });
  }
  try {
    return json(200, await fn(body));
  } catch (err) {
    if (err instanceof GameError) return json(err.status, { error: err.message });
    console.error(err);
    return json(500, { error: 'Something went wrong. Please try again.' });
  }
}
