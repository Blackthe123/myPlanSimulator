// Builds the static site into dist/ for GitHub Pages:
//   site/*                             -> dist/
//   supabase/functions/_shared/*.js    -> dist/shared/ (same rules as the server)
//   config.json (or env vars)          -> dist/config.js
//   QR code for the game's address     -> dist/qr.svg
// Env vars SUPABASE_URL, SUPABASE_KEY and GAME_URL override config.json.
import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

export function loadConfig(overrides = {}) {
  const file = JSON.parse(fs.readFileSync(path.join(root, 'config.json'), 'utf8'));
  return {
    supabaseUrl: process.env.SUPABASE_URL || file.supabaseUrl,
    supabaseKey: process.env.SUPABASE_KEY || file.supabaseKey,
    gameUrl: process.env.GAME_URL || file.gameUrl,
    ...overrides,
  };
}

export async function build(config = loadConfig(), out = path.join(root, 'dist')) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(path.join(root, 'site'), out, { recursive: true });
  fs.mkdirSync(path.join(out, 'shared'));
  for (const f of ['game-data.js', 'rules.js']) {
    fs.copyFileSync(path.join(root, 'supabase/functions/_shared', f), path.join(out, 'shared', f));
  }
  const pub = { supabaseUrl: config.supabaseUrl, supabaseKey: config.supabaseKey, gameUrl: config.gameUrl };
  fs.writeFileSync(path.join(out, 'config.js'), `window.MPS_CONFIG = ${JSON.stringify(pub, null, 2)};\n`);
  const svg = await QRCode.toString(config.gameUrl, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  fs.writeFileSync(path.join(out, 'qr.svg'), svg);
  return out;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const cfg = loadConfig();
  if (/YOUR-/.test(cfg.supabaseUrl + cfg.supabaseKey)) console.warn('Warning: config.json still has placeholder Supabase details.');
  const out = await build(cfg);
  console.log(`Built ${path.relative(root, out)}/ for ${cfg.gameUrl}`);
}
