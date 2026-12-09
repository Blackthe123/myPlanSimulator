// Local development: builds the site and serves it on http://localhost:3000.
//   npm run dev            uses the Supabase project in config.json (same as on the day)
//   npm run dev:offline    no Supabase needed: runs the same game logic here with
//                          scores kept in memory, so you can try the game without internet
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { build, loadConfig } from './build.mjs';
import { memoryStore } from './memory-store.mjs';
import { createGameServer, GameError } from '../supabase/functions/_shared/game-server.js';

const PORT = Number(process.env.PORT) || 3000;
const offline = process.argv.includes('--offline');
const local = `http://localhost:${PORT}/`;
const cfg = offline ? loadConfig({ supabaseUrl: '', supabaseKey: '', gameUrl: process.env.GAME_URL || local }) : loadConfig();
const dist = await build(cfg);

const store = memoryStore();
const game = createGameServer(store);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
const send = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
};

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, local);
    if (offline && req.method === 'POST' && url.pathname.startsWith('/functions/v1/')) {
      let data = '';
      for await (const chunk of req) data += chunk;
      try {
        const body = JSON.parse(data || '{}');
        const name = url.pathname.split('/').pop();
        const fn = name === 'start-game' ? game.startGame : name === 'submit-score' ? game.submitScore : null;
        if (!fn) return send(res, 404, { error: 'not found' });
        return send(res, 200, await fn(body));
      } catch (err) {
        return send(res, err instanceof GameError ? err.status : 400, { error: err.message });
      }
    }
    if (offline && url.pathname === '/rest/v1/scores') {
      const board = store.board();
      const top = board.slice(0, 10).map(({ nickname, score, finished_at }) => ({ nickname, score, finished_at }));
      return send(res, 200, top, { 'Content-Range': `0-${top.length - 1}/${board.length}` });
    }
    const rel = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
    const file = path.normalize(path.join(dist, decodeURIComponent(rel)));
    if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, { error: 'not found' });
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  })
  .listen(PORT, () => {
    console.log(`myPlan Simulator ${offline ? '(offline, scores in memory)' : '(using Supabase from config.json)'}`);
    console.log(`  Game:        ${local}`);
    console.log(`  Leaderboard: ${local}leaderboard.html`);
    console.log(`  QR poster:   ${local}poster.html`);
  });
