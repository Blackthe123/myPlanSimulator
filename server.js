// myPlan Simulator: small server for the game, the leaderboard and the QR code.
// No framework: Node's own http module, scores kept in data/scores.json.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const QRCode = require('qrcode');
const { isRude } = require('./nickname-filter');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_URL = process.env.PUBLIC_URL || ''; // e.g. https://myplan-game.example.com
const ADMIN_KEY = process.env.ADMIN_KEY || '';   // needed to reset the leaderboard
const PRIZE_SCORE = Number(process.env.PRIZE_SCORE) || 2500;
const MAX_SCORE = 4000;
const LEADERBOARD_SIZE = 10;

const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const SCORES_FILE = path.join(DATA_DIR, 'scores.json');

// ---------- score store ----------
let scores = [];
try {
  scores = JSON.parse(fs.readFileSync(SCORES_FILE, 'utf8'));
} catch {
  scores = [];
}

let saveTimer = null;
function saveScores() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = SCORES_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(scores, null, 1));
    fs.renameSync(tmp, SCORES_FILE);
  }, 200);
}

function leaderboard() {
  return [...scores]
    .sort((a, b) => b.score - a.score || a.finishedAt - b.finishedAt)
    .slice(0, LEADERBOARD_SIZE)
    .map((s, i) => ({ rank: i + 1, nickname: s.nickname, score: s.score }));
}

// ---------- helpers ----------
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
};

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 10_000) {
        reject(new Error('too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(data || '{}'));
      } catch (e) {
        reject(e);
      }
    });
  });
}

function cleanNickname(raw) {
  return String(raw || '')
    .replace(/[^\p{L}\p{N} _.\-]/gu, '')
    .trim()
    .slice(0, 16);
}

function gameUrl(req) {
  if (PUBLIC_URL) return PUBLIC_URL.replace(/\/$/, '') + '/';
  const proto = req.headers['x-forwarded-proto'] || 'http';
  return `${proto}://${req.headers.host}/`;
}

function serveStatic(req, res, urlPath) {
  const routes = { '/': '/index.html', '/leaderboard': '/leaderboard.html', '/poster': '/poster.html' };
  const rel = routes[urlPath] || urlPath;
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR)) return sendJson(res, 404, { error: 'not found' });
  fs.readFile(file, (err, buf) => {
    if (err) return sendJson(res, 404, { error: 'not found' });
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(buf);
  });
}

// ---------- routes ----------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;

  try {
    if (req.method === 'GET' && p === '/api/config') {
      return sendJson(res, 200, { prizeScore: PRIZE_SCORE, maxScore: MAX_SCORE, gameUrl: gameUrl(req) });
    }

    if (req.method === 'GET' && p === '/api/leaderboard') {
      return sendJson(res, 200, { top: leaderboard(), players: scores.length, prizeScore: PRIZE_SCORE });
    }

    if (req.method === 'GET' && p === '/api/nickname') {
      const nickname = cleanNickname(url.searchParams.get('name'));
      if (!nickname) return sendJson(res, 200, { ok: false, error: 'Use letters and numbers only.' });
      if (isRude(nickname)) return sendJson(res, 200, { ok: false, error: 'Please pick a different nickname.' });
      return sendJson(res, 200, { ok: true, nickname });
    }

    if (req.method === 'POST' && p === '/api/scores') {
      const body = await readBody(req);
      const nickname = cleanNickname(body.nickname);
      const score = Math.round(Number(body.score));
      const deviceId = String(body.deviceId || '').slice(0, 64);
      if (!nickname) return sendJson(res, 400, { error: 'Please enter a nickname.' });
      if (isRude(nickname)) return sendJson(res, 400, { error: 'Please pick a different nickname.' });
      if (!Number.isFinite(score) || score < 0 || score > MAX_SCORE) {
        return sendJson(res, 400, { error: 'Score out of range.' });
      }
      if (!deviceId) return sendJson(res, 400, { error: 'Missing device id.' });

      // One play per phone: the first finished play counts.
      const existing = scores.find((s) => s.deviceId === deviceId);
      if (existing) {
        return sendJson(res, 200, {
          alreadyPlayed: true,
          score: existing.score,
          rank: rankOf(existing),
          wonPrize: existing.score >= PRIZE_SCORE,
          prizeCode: existing.score >= PRIZE_SCORE ? existing.prizeCode : null,
        });
      }

      const entry = {
        id: crypto.randomUUID(),
        nickname,
        score,
        deviceId,
        finishedAt: Date.now(),
        prizeCode: crypto.randomBytes(3).toString('hex').toUpperCase(),
      };
      scores.push(entry);
      saveScores();
      return sendJson(res, 201, {
        score,
        rank: rankOf(entry),
        wonPrize: score >= PRIZE_SCORE,
        prizeCode: score >= PRIZE_SCORE ? entry.prizeCode : null,
      });
    }

    if (req.method === 'POST' && p === '/api/reset') {
      const body = await readBody(req);
      if (!ADMIN_KEY || body.key !== ADMIN_KEY) return sendJson(res, 403, { error: 'Wrong admin key.' });
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(path.join(DATA_DIR, `scores-${Date.now()}.json`), JSON.stringify(scores));
      scores = [];
      saveScores();
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'GET' && p === '/qr.svg') {
      const svg = await QRCode.toString(gameUrl(req), { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
      res.writeHead(200, { 'Content-Type': MIME['.svg'], 'Cache-Control': 'no-store' });
      return res.end(svg);
    }

    if (req.method === 'GET') return serveStatic(req, res, p);
    sendJson(res, 405, { error: 'method not allowed' });
  } catch (err) {
    sendJson(res, 400, { error: 'Bad request.' });
  }
});

function rankOf(entry) {
  const sorted = [...scores].sort((a, b) => b.score - a.score || a.finishedAt - b.finishedAt);
  return sorted.findIndex((s) => s.id === entry.id) + 1;
}

server.listen(PORT, () => {
  console.log(`myPlan Simulator running on http://localhost:${PORT}`);
  console.log(`  Game:        /`);
  console.log(`  Leaderboard: /leaderboard  (put this on the stall monitor)`);
  console.log(`  QR poster:   /poster`);
});
