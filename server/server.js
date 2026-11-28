'use strict';
// BIGWAR 멀티플레이 서버: HTTP 정적 파일 + WebSocket
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const Core = require('./core.js');

const ROOT = path.join(__dirname, '..');
const DATA = process.env.BIGWAR_DATA || path.join(ROOT, 'data');
const PORT = +process.env.PORT || 8080;
fs.mkdirSync(DATA, { recursive: true });
const WORLD_FILE = path.join(DATA, 'world.json'), ACC_FILE = path.join(DATA, 'accounts.json');

Core.init({
  store: {
    load() {
      const out = {};
      if (fs.existsSync(ACC_FILE)) out.accounts = JSON.parse(fs.readFileSync(ACC_FILE, 'utf8'));
      if (fs.existsSync(WORLD_FILE)) out.world = JSON.parse(fs.readFileSync(WORLD_FILE, 'utf8'));
      return out;
    },
    save(world, acc) { fs.writeFileSync(WORLD_FILE + '.tmp', world); fs.renameSync(WORLD_FILE + '.tmp', WORLD_FILE); fs.writeFileSync(ACC_FILE, acc); },
  },
  hash: (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex'),
  randHex: (n) => crypto.randomBytes(n).toString('hex'),
  log: (...m) => console.log(...m),
  debug: !!process.env.BIGWAR_DEBUG, prof: !!process.env.BIGWAR_PROF,
  admins: (process.env.BIGWAR_ADMINS || '').split(',').map((x) => x.trim()).filter(Boolean),
  daySec: +process.env.DAY_SEC || 0, seed: +process.env.SEED || 0, missedCap: 60,
});

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png' };
const ROUTES = [['/vendor/three/', path.join(ROOT, 'node_modules/three/')], ['/shared/', path.join(ROOT, 'shared/')], ['/', path.join(ROOT, 'client/')]];
const server = http.createServer((req, res) => {
  let url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') url = '/index.html';
  for (const [pre, dir] of ROUTES) {
    if (!url.startsWith(pre)) continue;
    const f = path.normalize(path.join(dir, url.slice(pre.length)));
    if (!f.startsWith(dir)) break;
    return fs.readFile(f, (err, data) => {
      if (err) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    });
  }
  res.writeHead(404); res.end();
});
const wss = new WebSocketServer({ server });
wss.on('connection', (ws) => {
  const c = Core.connect(ws);
  ws.on('message', (d) => c.message(d.toString()));
  ws.on('close', () => c.close());
});
setInterval(Core.tick, 1000 / 30);
server.listen(PORT, () => console.log('BIGWAR server on http://localhost:' + PORT));
process.on('SIGINT', () => { Core.save(); process.exit(0); });
process.on('SIGTERM', () => { Core.save(); process.exit(0); });
