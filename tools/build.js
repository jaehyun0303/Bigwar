'use strict';
// 싱글 플레이(브라우저 내 서버) 정적 빌드 → dist/
// - worker.js: shared/* + server/* 를 CommonJS 미니 번들로 묶어 Web Worker에서 실행
// - three.js 는 CDN (jsdelivr) 고정 버전 사용
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'dist');
const THREE_VER = '0.170.0';
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'shared'), { recursive: true });

// ---- 워커 번들
const mods = ['shared/util.js', 'shared/data.js', 'shared/world.js', 'shared/sim.js', 'server/math.js', 'server/players.js', 'server/rt.js', 'server/rt2.js', 'server/rt3.js', 'server/rt4.js', 'server/rt5.js', 'server/command.js', 'server/core.js'];
let bundle = "'use strict';\nconst __defs = {};\n";
for (const m of mods) {
  const src = fs.readFileSync(path.join(ROOT, m), 'utf8').replace(/^'use strict';\n/, '');
  bundle += '__defs[' + JSON.stringify(m) + '] = function (module, exports, require) {\n' + src + '\n};\n';
}
bundle += `const __cache = {};
function __resolve(from, name) {
  const parts = from.split('/'); parts.pop();
  for (const p of name.split('/')) { if (p === '..') parts.pop(); else if (p !== '.') parts.push(p); }
  return parts.join('/');
}
function __require(from, name) {
  const key = __resolve(from, name);
  if (__cache[key]) return __cache[key].exports;
  if (!__defs[key]) throw new Error('module not found: ' + key);
  const module = { exports: {} };
  __cache[key] = module;
  __defs[key](module, module.exports, (n) => __require(key, n));
  return module.exports;
}
`;
bundle += fs.readFileSync(path.join(ROOT, 'client/local-worker.js'), 'utf8');
fs.writeFileSync(path.join(OUT, 'worker.js'), bundle);

// ---- 클라이언트 파일
for (const f of ['shared/util.js', 'shared/data.js', 'shared/world.js', 'shared/sim.js']) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
for (const f of ['ui.js', 'main.js', 'style.css']) fs.copyFileSync(path.join(ROOT, 'client', f), path.join(OUT, f));
let html = fs.readFileSync(path.join(ROOT, 'client/index.html'), 'utf8');
const VER = new Date().toISOString().slice(2, 16).replace(/[-:T]/g, '');
html = html.replace(/<script src="([^"]+)"><\/script>/g, '<script src="$1?v=' + VER + '"></script>').replace('<script type="module" src="main.js"></script>', '<script type="module" src="main.js?v=' + VER + '"></script>');
html = html.replace('./vendor/three/build/three.module.js', 'https://cdn.jsdelivr.net/npm/three@' + THREE_VER + '/build/three.module.js')
  .replace('./vendor/three/examples/jsm/', 'https://cdn.jsdelivr.net/npm/three@' + THREE_VER + '/examples/jsm/')
  .replace('<script src="shared/util.js?v=' + VER + '"></script>', '<script>window.BIGWAR_LOCAL = true; window.BIGWAR_VER = "' + VER + '"; window.BIGWAR_WORKER_URL = "worker.js?v=' + VER + '";</script>\n  <script src="shared/util.js?v=' + VER + '"></script>');
// 아티팩트 게시용: 문서 골격 제거, CSS 인라인
const css = fs.readFileSync(path.join(ROOT, 'client/style.css'), 'utf8');
html = html.replace(/<!doctype html>\s*/i, '').replace(/<\/?html[^>]*>/g, '').replace(/<\/?head>/g, '').replace(/<\/?body>/g, '')
  .replace(/<meta name="viewport"[^>]*>/, '').replace(/<script src=/g, '<script charset="utf-8" src=').replace('<script type="module" src=', '<script type="module" charset="utf-8" src=')
  .replace('<link rel="stylesheet" href="style.css">', '<style>\n' + css + '\nhtml, body { height: 100%; background: #0d1117; }\n</style>');
fs.writeFileSync(path.join(OUT, 'index.html'), html.trim() + '\n');
const size = fs.readdirSync(OUT, { recursive: true }).filter((f) => f.endsWith('.js') || f.endsWith('.html') || f.endsWith('.css')).reduce((s, f) => s + fs.statSync(path.join(OUT, f)).size, 0);
console.log('dist built:', Math.round(size / 1024) + 'KB');
