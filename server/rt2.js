'use strict';
// 최종 시스템: 마더쉽 인베이드 · 워 메카(데스스팅거) · 다크 디멘션 · 타임머신
const RT = G.RT;
const W = () => G.World;
const Sim = G.Sim;
const P = G.P;
const THREE = require('./math.js');

// ============================================================ 외계 마더쉽 공간 (고도 24km, 세계 절반 크기)
RT.minvState = function () {
  const S = G.S;
  if (!S.minv) { if (!Sim.invasionWon()) return null; S.minv = { down: false, downDay: 0, wins: {}, runs: 0 }; }
  const M = S.minv;
  if (M.down && S.day - M.downDay >= 15) { M.down = false; Sim.log('👾 우주 저편에서 새로운 외계 마더쉽이 궤도에 진입했습니다. (마더쉽 인베이드 재개방)', 'major', Sim.alive().map((x) => x.id)); }
  return M;
};
RT.ams = () => { const M = G.S.minv; return M && !M.down ? M : null; };
RT.amsIn = function (x, y) { if (!RT.ams()) return null; const R = G.amsRect(); return x > R.x0 && x < R.x1 && y > R.y0 && y < R.y1 ? R : null; };
RT.amsInterior = (e) => e.z > 20000 && e.z < G.AMS.z + G.AMS.H - 50 && !!RT.amsIn(e.x, e.y);
RT.amsTop = (e) => e.z >= G.AMS.z + G.AMS.H - 50 && !!RT.amsIn(e.x, e.y);
// 바닥 높이: 내부(바닥) / 외피 위(상판)
RT.amsPlat = function (x, y, z) {
  if (!RT.amsIn(x, y)) return -1e9;
  const A = G.AMS;
  if (z === undefined || z < A.z + A.H - 50) return z !== undefined && z < A.z - 400 ? -1e9 : A.z;
  return A.z + A.H;
};
RT.floorAt = function (x, y, z) {
  if (z > 12000) { const p = RT.platformZ(x, y, z); if (p > -1e8 && z >= p - 60) return p; }
  return W().surface(x, y);
};
RT.amsSolid = function (x, y, z, r) {
  if (z < 20000 || z > G.AMS.z + G.AMS.H - 50 || !RT.amsIn(x, y)) return false;
  const pl = G.amsPillar(x, y);
  return !!pl && Math.hypot(x - pl.x, y - pl.y) < pl.r + (r || 0);
};
RT.amsWall = function (x, y, z) {
  if (!RT.amsIn(x, y)) return false;
  const A = G.AMS;
  if (z < A.z && z > A.z - 300) return true;
  if (z > A.z + A.H - 100 && z < A.z + A.H) return true;
  return RT.amsSolid(x, y, z, 0);
};
// 내부 천장 · 외벽 (매 틱)
RT.amsClamp = function () {
  if (!RT.ams()) return;
  const A = G.AMS, R = G.amsRect(), CE = A.z + A.H - 100;
  const clamp = (e, m) => {
    if (e.z < 20000 || e.z > A.z + A.H + 20000) return;
    const inside = e.x > R.x0 - 2000 && e.x < R.x1 + 2000 && e.y > R.y0 - 2000 && e.y < R.y1 + 2000;
    if (!inside) return;
    if (e.z < A.z + A.H - 50) {
      if (e.z > CE - m) { e.z = CE - m; if (e.vz > 0) e.vz = 0; }
      if (e.z > A.z - 400) { e.x = G.clamp(e.x, R.x0 + m + 5, R.x1 - m - 5); e.y = G.clamp(e.y, R.y0 + m + 5, R.y1 - m - 5); }
    }
  };
  for (const h of RT.humans) if (!h.dead && !h.veh && !h.aboard && h.z > 20000) clamp(h, 2);
  for (const v of RT.vehicles) if (!v.dead && v.z > 20000 && !v.aboardMs && !v.d.mother) clamp(v, v.d.kind === 'jet' ? 30 : Math.min(300, v.d.H));
};

// ============================================================ 마더쉽 인베이드: 진입 · 적 · 코어 · 포탈 · 심장부
RT.minvOff = 0;
RT.minvCanEnter = (p) => !!(p.admin || Sim.invasionWon());
RT.minvEnter = function (p) {
  const h = p._e; if (!h || h.dead) return;
  const M = RT.minvState();
  if (!M) return '플래닛 인베이전을 먼저 격퇴해야 외계 마더쉽의 위치를 알 수 있습니다.';
  if (M.down) return '외계 마더쉽이 파괴되었습니다. 새 마더쉽이 궤도에 오기까지 ' + Math.max(1, 15 - (G.S.day - M.downDay)) + '일';
  if (RT.amsInterior(h) || RT.amsTop(h)) return '이미 외계 마더쉽에 있습니다.';
  const v = h.veh;
  if (v && !(v.d.kind === 'jet' || v.d.kind === 'mech' || (v.d.kind === 'ship' && v.d.grav && !v.d.mother && !v.d.giant))) return '외계 마더쉽에는 맨몸·전투기·메카·소형 반중력 함선만 진입할 수 있습니다.';
  if (v && v.d.mother) return '모선은 진입할 수 없습니다 (코어 정지 후 [모선 호출]로 외피 위로 부를 수 있음).';
  const K = G.amsKeys(), A = G.AMS;
  p._minvRet = { x: (v || h).x, y: (v || h).y, z: (v || h).z };
  RT.fxAdd({ k: 'hj', x: (v || h).x, y: (v || h).y, z: (v || h).z, r: v ? Math.max(40, v.d.L) : 20, yaw: 3 });
  if (v) {
    v.x = K.gate.x; v.y = K.gate.y; v.yaw = 0;
    if (v.d.kind === 'jet') { v.z = A.z + 300; v.spd = Math.max(v.spd, v.d.speed * 0.5); v.pitch = 0; v.roll = 0; RT.setEuler(v); }
    else if (v.d.kind === 'ship') { v.z = A.z + 60; v.alt = 120; v.spd = 0; }
    else { v.z = A.z + (v.d.hover ? 10 : 0); v.alt = v.d.hover ? 20 : 0; v.vx = v.vy = v.vz = 0; }
    h.x = v.x; h.y = v.y; h.z = v.z;
  } else { h.x = K.gate.x; h.y = K.gate.y; h.z = A.z; h.air = false; h.vz = 0; h.chute = false; }
  h.protect = Math.max(h.protect || 0, RT.t + 5);
  RT.fxAdd({ k: 'hj', x: K.gate.x, y: K.gate.y, z: A.z + 30, r: 120, yaw: 3 });
  M.runs = (M.runs || 0) + 1;
  G.Net.notify(p.id, '👾 외계 마더쉽 격납고에 침투했습니다! 동쪽 끝(약 ' + Math.round((K.core.x - K.gate.x) / 1000) + 'km) 깊숙한 곳의 모선 코어에 저거넛 캐논을 쏘세요.', 'major');
  return null;
};
RT.minvExit = function (p, silent) {
  const h = p._e; if (!h) return;
  const r = p._minvRet || (() => { const n = P.nation(p), c = W().cities[n ? n.capital : 0] || W().cities[0]; return { x: c.px, y: c.py, z: W().ground(c.px, c.py) }; })();
  const v = h.veh;
  const tgt = v || h;
  tgt.x = r.x; tgt.y = r.y;
  if (v) {
    if (v.d.kind === 'jet') { v.z = Math.max(W().surface(r.x, r.y) + 400, Math.min(r.z, 9000)); RT.setEuler(v); }
    else if (v.d.kind === 'ship') v.z = Math.max(W().surface(r.x, r.y), W().buildingH(r.x, r.y)) + 40;
    else { v.z = Math.max(W().surface(r.x, r.y), v.d.hover ? W().buildingH(r.x, r.y) + 3 : -1e9); v.vx = v.vy = v.vz = 0; v.alt = 0; }
    h.x = v.x; h.y = v.y; h.z = v.z;
  } else { const q = W().collides(r.x, r.y, 0.5) ? W().randomWalkable(r.x, r.y, 1, 300) || r : r; h.x = q.x; h.y = q.y; h.z = W().ground(h.x, h.y); h.air = false; h.vz = 0; }
  h.protect = Math.max(h.protect || 0, RT.t + 4);
  RT.fxAdd({ k: 'hj', x: tgt.x, y: tgt.y, z: tgt.z, r: 40, yaw: 3 });
  p._minvRet = null;
  if (!silent) G.Net.notify(p.id, '🌍 지구로 귀환했습니다.', 'info');
};
// 내부 진행도 (0: 격납고 → 1: 코어)
RT.minvProg = function (x) { const K = G.amsKeys(); return G.clamp((x - K.gate.x) / (K.core.x - K.gate.x), 0, 1); };
RT.minvFree = function (x, y, z, r) { return RT.amsIn(x, y) && !RT.amsSolid(x, y, z, r || 5); };
RT.minvTick = function (online) {
  const M = RT.minvState();
  const ents = RT.vehicles.filter((v) => v.minv);
  if (!M || M.down) { if (ents.length) { ents.forEach((v) => (v.dead = true)); RT.humans.forEach((h) => { if (h.minv) h.dead = true; }); } return; }
  const A = G.AMS, K = G.amsKeys();
  const inside = online.filter((p) => p._e && !p._e.dead && p._e.z > 20000 && RT.amsIn(p._e.x, p._e.y));
  // 오프라인 타이머 종료 → 재가동
  if (RT.minvOff && RT.t > RT.minvOff) {
    RT.minvOff = 0;
    for (const v of RT.vehicles) if (v.minv && !v.dead) { v.stunT = 0; if (v._ai) { v.ai = v._ai; v._ai = null; } }
    for (const h of RT.humans) if (h.minv) h.stunT = 0;
    inside.forEach((p) => G.Net.notify(p.id, '⚠ 외계 마더쉽이 재가동했습니다! 코어에 다시 저거넛 캐논을 쏘면 다시 정지합니다.', 'war'));
  }
  if (!inside.length) return;
  const off = RT.minvOff > RT.t;
  // 코어 · 심장부 · 방어막 노드 (상시)
  if (!ents.some((v) => v.minv === 'core')) { const c = RT.mkVehicle('mscore', K.core.x, K.core.y, 0, -7, 'aa', null); c.z = A.z; c.minv = 'core'; c.minvG = true; c.ai = 'static'; c.keep = true; }
  if (!ents.some((v) => v.minv === 'heart')) {
    const hz = A.z + A.H, ht = RT.mkVehicle('amheart', K.core.x, K.core.y, 0, -7, 'aa', null); ht.z = hz; ht.minv = 'heart'; ht.minvG = true; ht.ai = 'static'; ht.keep = true;
    if (M.heartHp) ht.hp = M.heartHp;
    for (let k = 0; k < 4; k++) { const a = k * 1.5708 + 0.4, nd = RT.mkVehicle('amnode', K.core.x + Math.cos(a) * 1800, K.core.y + Math.sin(a) * 1800, 0, -7, 'aa', null); nd.z = hz; nd.minv = 'node'; nd.minvG = true; nd.ai = 'static'; nd.keep = true; }
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283, tu = RT.mkVehicle('aturret', K.core.x + Math.cos(a) * 1100, K.core.y + Math.sin(a) * 1100, a, -7, 'aa', null); tu.z = hz; tu.minv = 'tturret'; tu.ai = 'static'; tu.keep = true; tu.hp = tu.maxHp = 30000; }
  }
  const heart = ents.find((v) => v.minv === 'heart'); if (heart) M.heartHp = Math.round(heart.hp);
  if (off) return; // 정지 중엔 증원 없음
  const cnt = (f, x, y, r) => { let c = 0; for (const e of RT.humans) if (e.minv && !e.dead && f(e) && Math.abs(e.x - x) < r && Math.abs(e.y - y) < r) c++; for (const e of RT.vehicles) if (e.minv && !e.dead && f(e) && Math.abs(e.x - x) < r && Math.abs(e.y - y) < r) c++; return c; };
  for (const p of inside) {
    const pe = p._e, top = pe.z >= A.z + A.H - 50, k = RT.minvProg(pe.x), fz = top ? A.z + A.H : A.z;
    const spot = (r0, r1, m) => { for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, d = r0 + Math.random() * (r1 - r0), x = pe.x + Math.cos(a) * d, y = pe.y + Math.sin(a) * d; if (RT.minvFree(x, y, fz + 10, m) && Math.hypot(x - K.gate.x, y - K.gate.y) > 250 && Math.hypot(x - K.core.x, y - K.core.y) > 450) return { x, y }; } return null; };
    const obj = { x: pe.x, y: pe.y, z: pe.z };
    // 외계 병사
    if (cnt((e) => e.kind === 'h', pe.x, pe.y, 700) < 8 + k * 10 && Math.random() < 0.5) {
      const q = spot(260, 520, 3);
      if (q) { const s = RT.mkHuman('soldier', q.x, q.y, -7, Math.random() < 0.3 + k * 0.3 ? 'plasma' : 'energy'); s.z = fz; s.hp = s.maxHp = 220 + k * 200; s.speed = 4.5; s.alien = true; s.minv = 'soldier'; s.front = true; s.objective = { x: pe.x, y: pe.y }; s.hunter = pe; }
    }
    // 장치: 방어 포탑 · 에너지 파일론
    if (cnt((e) => e.vt === 'aturret' && e.minv === 'turret', pe.x, pe.y, 1600) < 2 + k * 4 && Math.random() < 0.25) { const q = spot(500, 1400, 20); if (q) { const t = RT.mkVehicle('aturret', q.x, q.y, 0, -7, 'aa', null); t.z = fz; t.minv = 'turret'; t.ai = 'static'; t.keep = true; } }
    if (cnt((e) => e.vt === 'apylon', pe.x, pe.y, 1600) < 1 + k * 3 && Math.random() < 0.2) { const q = spot(400, 1200, 20); if (q) { const t = RT.mkVehicle('apylon', q.x, q.y, 0, -7, 'aa', null); t.z = fz; t.minv = 'pylon'; t.ai = 'static'; t.keep = true; } }
    // 함대: 전투정 · 반중력 전함 · 전쟁 보행기
    if (cnt((e) => e.vt === 'ufo', pe.x, pe.y, 3500) < 3 + k * 5 && Math.random() < 0.18) { const q = spot(1800, 3000, 40); if (q) { const u = RT.mkVehicle('ufo', q.x, q.y, Math.atan2(pe.y - q.y, pe.x - q.x), -7, 'aa', null); u.ai = 'mil'; u.minv = 'ufo'; u.z = fz + (top ? 400 : 300 + Math.random() * 700); u.spd = 220; u.objective = obj; u.keep = true; RT.setEuler(u); } }
    if (cnt((e) => e.vt === 'aship', pe.x, pe.y, 5000) < 1 + k * 3 && Math.random() < 0.06) { const q = spot(2500, 4200, 120); if (q) { const s = RT.mkVehicle('aship', q.x, q.y, Math.atan2(pe.y - q.y, pe.x - q.x), -7, 'aa', null); s.ai = 'mil'; s.minv = 'aship'; s.alt = 150 + Math.random() * 400; s.z = fz + 40 + s.alt; s.objective = obj; s.side = Math.random() < 0.5 ? 1 : -1; s.keep = true; RT.fxAdd({ k: 'hj', x: q.x, y: q.y, z: s.z, r: 80, yaw: 3 }); } }
    if (!top && cnt((e) => e.vt === 'awalker', pe.x, pe.y, 2500) < 1 + k * 3 && Math.random() < 0.1) { const q = spot(900, 2000, 40); if (q) { const w = RT.mkVehicle('awalker', q.x, q.y, Math.atan2(pe.y - q.y, pe.x - q.x), -7, 'aa', null); w.ai = 'mil'; w.minv = 'walker'; w.z = fz; w.objective = obj; w.side = 1; w.keep = true; } }
    RT.vehicles.forEach((v) => { if (v.minv && v.ai === 'mil' && Math.hypot(v.x - pe.x, v.y - pe.y) < 6000) v.objective = obj; });
  }
};
// 장치: 에너지 파일론 — 주기적 방전 (근처 적에게 아크 피해)
RT.minvDevices = function () {
  if (!RT.ams() || RT.minvOff > RT.t) return;
  for (const v of RT.vehicles) {
    if (v.vt !== 'apylon' || v.dead) continue;
    if ((v.arcT || 0) > RT.t) continue; v.arcT = RT.t + 2.5;
    for (const e of RT.humans.concat(RT.vehicles)) {
      if (e.dead || e === v || (e.kind === 'h' && e.veh) || e.fac === -7 || Math.abs(e.x - v.x) > 160 || Math.abs(e.y - v.y) > 160 || Math.abs(e.z - v.z) > 120) continue;
      if (Math.hypot(e.x - v.x, e.y - v.y) > 160) continue;
      RT.damage(e, e.kind === 'h' ? 45 : 1800, true, v);
      RT.fxAdd({ k: 'arc', x: v.x, y: v.y, z: v.z + 40, r: Math.round(e.x), yaw: Math.round(e.y), vt: Math.round(e.z + (e.kind === 'h' ? 1 : e.d.H * 0.5)) });
    }
  }
};
// 피해 관문: 코어는 저거넛 에너지에만 반응, 심장부·노드는 정지 중에만 큰 피해
RT.minvGate = function (t, dmg, att) {
  const C0 = RT._dmgCtx, off = RT.minvOff > RT.t;
  if (t.minv === 'core') {
    if (C0 && C0.jugg) { if (!(t._casT > RT.t)) { t._casT = RT.t + 3; RT.minvCascade(t, att); } return 0; }
    if (!(t._shT > RT.t)) { t._shT = RT.t + 0.4; RT.fxAdd({ k: 'shb', x: t.x, y: t.y, z: t.z + 160, r: 60, yaw: 9 }); const ap = att && RT.playerOf(att); if (ap && !(ap._coreWarn > RT.t)) { ap._coreWarn = RT.t + 6; G.Net.notify(ap.id, '🔮 모선 코어는 일반 공격에 반응하지 않습니다 — 저거넛 캐논을 쏘세요!', 'bad'); } }
    return 0;
  }
  if (!off) { if (!(t._shT > RT.t)) { t._shT = RT.t + 0.4; RT.fxAdd({ k: 'shb', x: t.x, y: t.y, z: t.z + t.d.H * 0.5, r: t.d.L * 0.3, yaw: 9 }); } return dmg * 0.01; }
  const fromMs = C0 && C0.msFac !== null && C0.msFac !== undefined;
  return dmg * (fromMs ? 3 : 1);
};
// 저거넛 에너지가 코어를 타고 퍼짐 → 마더쉽 일시 먹통 + 포탈 개방
RT.minvCascade = function (core, att) {
  const ap = att && RT.playerOf(att);
  RT.minvOff = RT.t + 240;
  const A = G.AMS, K = G.amsKeys();
  RT.fxAdd({ k: 'mcas', x: core.x, y: core.y, z: A.z + 160, r: 16000 });
  RT.fxAdd({ k: 'jx', x: core.x, y: core.y, z: A.z + 160, r: 600 });
  for (const v of RT.vehicles) if (v.minv && !v.dead && v.minv !== 'core') { v.stunT = RT.t + 240; if (v.ai && v.ai !== 'static') { v._ai = v.ai; v.ai = null; v.in = {}; } else if (v.ai === 'static') { v._ai = 'static'; v.ai = null; } }
  for (const h of RT.humans) if (h.minv && !h.dead) { h.stunT = RT.t + 240; h.tgt = null; }
  for (const p of Object.values(G.S.players)) if (p.online && p._e && p._e.z > 20000) G.Net.notify(p.id, '⚡ 저거넛 에너지가 코어를 타고 퍼집니다! 외계 마더쉽 먹통 (4분) — 코어 주위 포탈로 탈출해 [모선 호출]로 우리 모선을 불러 심장부를 파괴하세요!', 'major');
  Sim.log('⚡ ' + (ap ? ap.name : '누군가') + '이(가) 외계 마더쉽 코어에 저거넛 캐논을 명중시켰습니다! 마더쉽이 먹통이 되었습니다.', 'major', Sim.alive().map((x) => x.id));
  void K;
};
// 포탈: 코어 주위 4개 → 외피 상판으로
RT.minvPortalTick = function () {
  if (!(RT.minvOff > RT.t)) return;
  const A = G.AMS, K = G.amsKeys(), P4 = G.amsPortals();
  for (const p of Object.values(G.S.players)) {
    const h = p._e; if (!h || h.dead || h.aboard || !(h.z > 20000 && h.z < A.z + A.H - 50)) continue;
    const e = h.veh || h;
    for (const q of P4) {
      if (Math.hypot(e.x - q.x, e.y - q.y) > (h.veh ? 60 + h.veh.d.L * 0.3 : 30) || e.z > A.z + 260) continue;
      RT.fxAdd({ k: 'hj', x: e.x, y: e.y, z: e.z, r: 40, yaw: 5 });
      const a = Math.atan2(q.y - K.core.y, q.x - K.core.x), ox = K.core.x + Math.cos(a) * 2600, oy = K.core.y + Math.sin(a) * 2600, tz = A.z + A.H;
      e.x = ox; e.y = oy;
      if (h.veh) { const v = h.veh; v.z = tz + (v.d.kind === 'jet' ? 300 : v.d.kind === 'ship' ? 60 : 2); if (v.d.kind === 'jet') RT.setEuler(v); h.x = v.x; h.y = v.y; h.z = v.z; }
      else { h.z = tz; h.air = false; h.vz = 0; }
      h.protect = Math.max(h.protect || 0, RT.t + 3);
      RT.fxAdd({ k: 'hj', x: e.x, y: e.y, z: e.z + 20, r: 60, yaw: 5 });
      G.Net.notify(p.id, '🌀 포탈을 지나 외계 마더쉽 외피 위로 나왔습니다! [모선 호출]로 우리 모선을 불러 심장부를 공격하세요.', 'major');
      break;
    }
  }
};
// 우리 모선 호출 (외피 상공으로 초공간 도약)
RT.minvCall = function (p) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead) return;
  if (!RT.ams() || !(h.z > 20000 && RT.amsIn(h.x, h.y))) return '외계 마더쉽 안이나 외피 위에서만 호출할 수 있습니다.';
  if (!(RT.minvOff > RT.t)) return '먼저 모선 코어에 저거넛 캐논을 쏴서 마더쉽을 먹통으로 만드세요.';
  const ms = n && RT.msOf(n.id);
  if (!ms) return '출격한 모선이 없습니다 (미래 과학: 모선).';
  const K = G.amsKeys(), A = G.AMS;
  if (!ms.spaceZ) ms._minvRet = { x: ms.x, y: ms.y, alt: ms.alt || 0 };
  RT.fxAdd({ k: 'hj', x: ms.x, y: ms.y, z: ms.z, r: 600, yaw: 2 });
  ms.x = K.core.x - 5200; ms.y = K.core.y; ms.yaw = 0; ms.spd = 0; ms.alt = 0; ms.spaceZ = A.z + A.H + 2200; ms.z = ms.spaceZ;
  RT.fxAdd({ k: 'hj', x: ms.x, y: ms.y, z: ms.z, r: 900, yaw: 2 });
  if (h.aboard !== ms && h.veh !== ms) RT.msBoard(p, ms, h);
  Sim.log('🛸 ' + n.name + '의 모선이 초공간 도약으로 외계 마더쉽 상공에 나타났습니다!', 'major', Sim.alive().map((x) => x.id));
  G.Net.notify(p.id, '🛸 모선 도착! 함교 조종석/무장석에서 마더쉽 심장부(외피 동쪽 중앙)에 저거넛 캐논·핵·모선 에너지포를 퍼부으세요 (정지 중 모선 무장 피해 ×3)', 'major');
  return null;
};
RT.onMinvKill = function (t, ap) {
  const M = G.S.minv; if (!M) return;
  if (t.minv === 'node') { RT.minvOff = Math.max(RT.minvOff, RT.t) + 30; if (ap) { P.addMerit(ap, 300, '마더쉽 방어막 노드 파괴'); ap.money += 15000; } RT.fxAdd({ k: 'jx', x: t.x, y: t.y, z: t.z + 40, r: 260 }); for (const p of Object.values(G.S.players)) if (p.online && p._e && p._e.z > 20000) G.Net.notify(p.id, '💥 방어막 노드 파괴 — 마더쉽 정지 시간 +30초', 'good'); return; }
  if (t.minv === 'heart') return RT.minvVictory(ap);
  if (ap && t.kind === 'v') { P.addMerit(ap, t.vt === 'aship' ? 250 : t.vt === 'awalker' ? 200 : 60, '외계 마더쉽 ' + t.d.name + ' 격파'); ap.money += t.vt === 'aship' ? 9000 : 2500; }
};
RT.minvVictory = function (ap) {
  const M = G.S.minv, A = G.AMS, K = G.amsKeys();
  const n = ap && P.nation(ap);
  RT.fxAdd({ k: 'n', x: K.core.x, y: K.core.y, z: A.z + A.H, r: 6000, yaw: 1 });
  RT.fxAdd({ k: 'amx', x: K.core.x, y: K.core.y, z: A.z + A.H * 0.5, r: 18000 });
  // 참가한 모든 국가에 클리어 인정 (외피/내부에 있던 플레이어 + 모선 소유국)
  const winners = new Set();
  if (n) winners.add(n.id);
  for (const p of Object.values(G.S.players)) if (p._e && p._e.z > 20000 && RT.amsIn(p._e.x, p._e.y) && p.nation >= 0) winners.add(p.nation);
  for (const v of RT.vehicles) if (v.spaceZ && v.fac >= 0) winners.add(v.fac);
  M.down = true; M.downDay = G.S.day; M.heartHp = 0; RT.minvOff = 0;
  for (const nid of winners) { const N = G.S.nations[nid]; if (!N || N.dead) continue; const first = !N.minvWon; N.minvWon = true; M.wins[nid] = G.S.day; N._eff = null; if (first) { N.rpBank = (N.rpBank || 0) + 80000; N.treasury += 300000; N.stabMod += 15; } }
  if (ap) { P.addMerit(ap, 6000, '외계 마더쉽 격침'); ap.money += 250000; }
  Sim.log('🌌 ' + (ap ? ap.name : '연합군') + '이(가) 외계 마더쉽을 격침했습니다! ' + [...winners].map((i) => G.S.nations[i] && G.S.nations[i].name).filter(Boolean).join(', ') + ' — 모선 강화·다크 디멘션·워 메카 연구가 해금됩니다.', 'major', Sim.alive().map((x) => x.id));
  // 정리: 외계 개체 제거, 플레이어·모선 귀환
  setTimeout(() => {
    RT.vehicles.forEach((v) => { if (v.minv) v.dead = true; });
    RT.humans.forEach((h) => { if (h.minv) h.dead = true; });
    for (const p of Object.values(G.S.players)) { const h = p._e; if (h && !h.dead && h.z > 20000 && !h.aboard && h.veh && h.veh.d.mother) continue; if (h && !h.dead && h.z > 20000 && !h.aboard) RT.minvExit(p, true); }
    for (const v of RT.vehicles) if (v.spaceZ) { const r = v._minvRet; v.spaceZ = 0; if (r) { v.x = r.x; v.y = r.y; v.alt = r.alt; } v.z = Math.max(W().surface(v.x, v.y), W().buildingH(v.x, v.y)) + 1500 + (v.alt || 0); RT.fxAdd({ k: 'hj', x: v.x, y: v.y, z: v.z, r: 600, yaw: 2 }); }
    for (const p of Object.values(G.S.players)) if (p.online) G.Net.notify(p.id, '🌍 외계 마더쉽 격침! 모든 인원이 지구로 귀환합니다.', 'major');
  }, 3500);
};

// ============================================================ 모선 강화 (마더쉽 인베이드 보상)
RT.msUpgrade = function (v) {
  const n = v.fac >= 0 ? G.S.nations[v.fac] : null;
  if (!n || !n.techs.fut_msup || v._msup) return;
  v._msup = true; const r = Math.min(1, v.hp / v.maxHp); v.maxHp = v.d.hp * 2; v.hp = Math.max(v.hp, v.maxHp * r);
};

// ============================================================ 워 메카: 데스스팅거
RT.WAR_CD = { jaw: 3, claw: 2.2, tailsweep: 6 };
RT.stingLevel = (sec) => (sec >= 6 ? 3 : sec >= 2.5 ? 2 : 1);
RT.ENERGY = { energy: 1, plasma: 1, laser: 1, sbeam: 1, grav: 1, jugg: 1, sting: 1 };
// 플레이어 조작: 좌클릭 꾹 = 독침 충전(놓으면 발사) · 우클릭 = 턱 · 휠클릭 = 집게 / Q 턱 · F 집게 · C 꼬리 휩쓸기
RT.driveWar = function (p, v, inp, aim) {
  v.aimPt = aim; v._aimPt = aim;
  if (inp.f1) { if (!v.stCh) { v.stCh = RT.t; v.stLv = 1; RT.fxAdd({ k: 'ch', x: v.x, y: v.y, z: v.z + v.d.H, r: 6, yaw: v.id }); } const lv = RT.stingLevel(RT.t - v.stCh); if (lv !== v.stLv) { v.stLv = lv; G.Net.notify(p.id, lv === 2 ? '☢ 독침 2단계 — 핵 위력' : '🔴 독침 3단계 — 저거넛 이상의 위력!', 'major'); } }
  else if (v.stCh) { const lv = RT.stingLevel(RT.t - v.stCh); v.stCh = 0; v.stLv = 0; RT.stingFire(v, lv, aim); }
  const fp = p._mfPrev || [];
  if (inp.f2 && !fp[1]) RT.warMelee(v, 'jaw', aim, p.id);
  if (inp.f3 && !fp[2]) RT.warMelee(v, 'claw', aim, p.id);
  p._mfPrev = [!!inp.f1, !!inp.f2, !!inp.f3];
};
RT.warFire = function (v, i, dx, dy, dz) {
  const wk = v.weapons[i], aim = v._aimPt || [v.x + dx * 500, v.y + dy * 500, v.z + dz * 500];
  if (wk === 'w_sting') { if ((v.stCd || 0) > RT.t) return false; RT.stingFire(v, v.aiLv || 1, aim); return true; }
  return RT.warMelee(v, wk === 'w_jaw' ? 'jaw' : 'claw', aim, null);
};
RT.aiWar = function (v, t, c, dist) {
  if (dist < 260) { if (Math.random() < 0.5) RT.warMelee(v, 'claw', [c.x, c.y, c.z], null); else RT.warMelee(v, 'jaw', [c.x, c.y, c.z], null); }
  else if (dist < 9000 && !(v.stCd > RT.t)) { const lv = !v.noBig && dist > 1500 && Math.random() < 0.25 ? 2 : 1; RT.stingFire(v, lv, [c.x, c.y, c.z]); }
};
RT.stingFire = function (v, lv, aim) {
  if ((v.stCd || 0) > RT.t) { const by = v.driver && v.driver.pid; if (by) G.Net.notify(by, '독침 재충전 ' + Math.ceil(v.stCd - RT.t) + '초', 'bad'); return; }
  v.stCd = RT.t + (lv === 3 ? 10 : lv === 2 ? 5 : 1.2);
  // 독침(꼬리 끝 칼날) 자체를 사출: 꼬리 끝 위치에서 조준점으로
  const tip = G.stingerTail(v, v.d)[7], ox = tip.x, oy = tip.y, oz = tip.z;
  let tx = aim[0], ty = aim[1], tz = aim[2];
  const dd = Math.hypot(tx - ox, ty - oy, tz - oz), fx0 = Math.cos(v.yaw), fy0 = Math.sin(v.yaw);
  if (dd < 300 || ((tx - v.x) * fx0 + (ty - v.y) * fy0) < 0 && dd < 600) { tx = ox + fx0 * 400; ty = oy + fy0 * 400; tz = RT.floorAt(tx, ty, v.z + 5); }
  RT.shoot(v.driver || v, 'w_sting', ox, oy, oz, tx - ox, ty - oy, tz - oz);
  const pr = RT.projs[RT.projs.length - 1];
  pr.owner = v; pr.fac = v.fac; pr.pside = v.pside; pr.sting = lv; pr.grav = 0; pr.dmg = lv === 3 ? 900000 : lv === 2 ? 150000 : 30000; pr.splash = lv === 3 ? 900 : lv === 2 ? 560 : 260;
  if (lv >= 2) { const sp = lv === 3 ? 1100 : 900, l = Math.hypot(pr.vx, pr.vy, pr.vz) || 1; pr.vx *= sp / l; pr.vy *= sp / l; pr.vz *= sp / l; pr.life = 14; }
  v.stingT = RT.t + 0.6; v.stingLv = lv; v.stingOutT = RT.t + 16; pr.stingOf = v;
  RT.fxAdd({ k: 'stf', x: ox, y: oy, z: oz, r: lv, yaw: v.id });
};
// 독침 명중
RT.stingImpact = function (p) {
  if (p.stingOf) p.stingOf.stingOutT = RT.t + 1.2; // 독침 재생
  const lv = p.sting, x = p.x, y = p.y, z = p.z, att = p.owner;
  const R = lv === 3 ? 2600 : lv === 2 ? 1500 : 650;
  RT.stingEmp(x, y, z, R, att, lv);
  if (lv === 1) { RT.fxAdd({ k: 'emp', x, y, z, r: R }); RT.explode(x, y, z, p.dmg * 0.6, p.splash * 0.25, att, true); return; }
  if (lv === 2) { RT.fxAdd({ k: 'n', x, y, z, r: 1100, yaw: 0 }); RT.fxAdd({ k: 'emp', x, y, z, r: R }); RT.juggBlast(x, y, z, 560, 150000, att, false); if (z < 12000) RT.stingProv(x, y, att, 0.6, 0.6, 40); return; }
  RT.fxAdd({ k: 'n', x, y, z, r: 2200, yaw: 1 }); RT.fxAdd({ k: 'emp', x, y, z, r: R });
  RT.juggBlast(x, y, z, 900, 450000, att, 'jx');
  if (z < 12000) RT.stingProv(x, y, att, 0.35, 1.2, 70);
};
RT.stingProv = function (x, y, att, popK, infK, ctl) {
  const pr = G.S.provinces[W().provAt(x, y)], an = att && att.fac >= 0 ? G.S.nations[att.fac] : null;
  if (!pr || (an && pr.owner >= 0 && RT.friendFac(an.id, pr.owner))) return;
  pr.pop = Math.max(10, pr.pop * popK); pr.infra = Math.max(0.5, pr.infra - infK);
  if (pr.owner >= 0 && (!an || pr.owner !== an.id)) { pr.control -= ctl; if (pr.control <= 0 && an && Sim.atWar(an.id, pr.owner)) Sim.transfer(pr, an.id, 'war'); }
  Sim.log('🦂 ' + (an ? an.name + '의 ' : '') + '데스스팅거 독침이 ' + pr.name + '에 떨어졌습니다!', 'major', Sim.alive().map((q) => q.id));
};
// 통신 교란 · 마비 · 에너지 쉴드 해제
RT.stingEmp = function (x, y, z, R, att, lv) {
  const dur = lv === 3 ? 20 : lv === 2 ? 14 : 9, jam = lv === 3 ? 60 : lv === 2 ? 45 : 30;
  const hit = (e) => e !== att && !(att && att.driver === e) && (!att || RT.hostile(att.driver || att, e) || (e.kind === 'v' && !e.driver && !e.ai && e.fac !== att.fac));
  for (const e of RT.humans) {
    if (e.dead || e.veh || Math.abs(e.x - x) > R || Math.abs(e.y - y) > R || Math.abs(e.z - z) > R || !hit(e)) continue;
    if (Math.hypot(e.x - x, e.y - y, e.z - z) > R) continue;
    e.stunT = Math.max(e.stunT || 0, RT.t + dur * 0.5); e.jamT = RT.t + jam; e.tgt = null;
    if (e.sh) { e.sh.hp = 0; e.sh.brokeT = RT.t + dur; } e.shUp = false;
    if (e.pid) G.Net.notify(e.pid, '📡 데스스팅거 독침! 통신 교란 ' + jam + '초 — 호출·순간이동·초공간 도약 불가 · 마비 · 에너지 쉴드 해제', 'bad');
  }
  for (const v of RT.vehicles) {
    if (v.dead || v === att || v.sat !== undefined || Math.abs(v.x - x) > R + 200 || Math.abs(v.y - y) > R + 200 || !hit(v)) continue;
    if (Math.hypot(v.x - x, v.y - y) - Math.max(v.d.L, v.d.W) * 0.3 > R || Math.abs(v.z - z) > R + v.d.H) continue;
    if (v.d.mother) { v.jamT = RT.t + jam; continue; }
    v.stunT = Math.max(v.stunT || 0, RT.t + dur); v.jamT = RT.t + jam; v.tgt = null;
    if (v.sh) { v.sh.hp = 0; v.sh.brokeT = RT.t + dur; } v.shUp = false;
    if (v.d.kind === 'jet' && !v.driver && v.ai) v.crash = Math.max(v.crash || 0, lv >= 2 ? 6 : 0);
    if (v.driver && v.driver.pid) G.Net.notify(v.driver.pid, '📡 데스스팅거 독침! 통신 교란 ' + jam + '초 (호출·순간이동 불가) — 장비 마비 ' + dur + '초 · 쉴드 해제', 'bad');
  }
  // 기지 방어막(돔) 해제
  // 기지·도시 방어막(돔) 해제: 단계가 높을수록 넓고 오래 (재생 불가)
  const dR = R + (lv - 1) * 1500, off = 90 * lv;
  for (const D of RT.domeList.slice()) { if (Math.hypot(D.c.px - x, D.c.py - y) < dR + D.R && att && !RT.friendFac(att.fac, D.n.id)) { if (D.n.domes) D.n.domes[D.pid] = 0; RT.domeOff[D.n.id + ':' + D.pid] = RT.t + off; RT.fxAdd({ k: 'domex', x: D.c.px, y: D.c.py, z: D.c.elev, r: D.R, yaw: D.tier }); Sim.log('🦂 데스스팅거 독침에 ' + D.c.name + '의 방어막이 해제되었습니다 (' + off + '초간 재가동 불가)', 'war', [D.n.id]); } }
  const nOff = RT.domeList.filter((D) => RT.domeIsOff(D.n.id, D.pid)).length;
  RT.domeList = RT.domeList.filter((D) => !RT.domeIsOff(D.n.id, D.pid));
  if (nOff && G.Net.pushAll) G.Net.pushAll(); // 화면의 돔도 즉시 사라지게
  for (const n of G.S.nations) if (n.sat && att && n.id !== att.fac && !n.dead) { const S0 = n.sat; if (S0.shield && Math.hypot(S0.x - x, S0.y - y) < R) { S0.energy = 0; } }
};
// 턱 (함대 파쇄) / 집게 (에너지 블레이드 · 반사)
RT.warMelee = function (v, kind, aim, by) {
  v.skCd = v.skCd || {};
  if ((v.skCd[kind] || 0) > RT.t) return false;
  v.skCd[kind] = RT.t + RT.WAR_CD[kind];
  const d = v.d, att = v.driver || v, face = aim ? Math.atan2(aim[1] - v.y, aim[0] - v.x) : v.yaw;
  const reach = kind === 'jaw' ? d.L * 0.55 + 140 : d.L * 0.5 + 230, arc = kind === 'jaw' ? 0.7 : 1.4;
  const dmg = kind === 'jaw' ? 90000 : 40000;
  const fx = v.x + Math.cos(face) * d.L * 0.5, fy = v.y + Math.sin(face) * d.L * 0.5;
  let nHit = 0;
  for (const e of RT.humans.concat(RT.vehicles)) {
    if (e === v || e === v.driver || e.dead || (e.kind === 'h' && (e.veh || e.aboard)) || e.sat !== undefined) continue;
    const big = e.kind === 'v' ? Math.max(e.d.L, e.d.W) * 0.45 : 0, dd = Math.hypot(e.x - v.x, e.y - v.y) - big;
    if (dd > reach || Math.abs(e.z - v.z) > d.H * 3 + (e.kind === 'v' ? e.d.H : 0) + (kind === 'jaw' ? 250 : 120)) continue;
    if (Math.abs(G.angNorm(Math.atan2(e.y - v.y, e.x - v.x) - face)) > arc && dd > 20) continue;
    if (!(RT.hostile(att, e) || e.role === 'civ' || (e.kind === 'v' && !e.driver && !e.ai && e.fac !== v.fac))) continue;
    let k = 1;
    if (e.kind === 'v' && kind === 'jaw') k = e.d.kind === 'ship' ? 4 : e.d.kind === 'static' ? 2.5 : 2;
    if (e.d && e.d.mother) k = kind === 'jaw' ? 6 : 1.5;
    RT.damage(e, dmg * k, true, att); nHit++;
    if (!e.dead && e.kind === 'h') { e.air = true; e.vz = 25; e.x += Math.cos(face) * 20; e.y += Math.sin(face) * 20; }
    else if (!e.dead && e.kind === 'v' && e.d.kind !== 'static' && !e.d.mother && !e.d.giant) { e.x += Math.cos(face) * (kind === 'claw' ? 60 : 15); e.y += Math.sin(face) * (kind === 'claw' ? 60 : 15); if (e.d.kind === 'ship') e.spd *= 0.2; }
  }
  if (v.z < 12000) RT.damageBuildings(fx, fy, v.z + d.H * 0.4, dmg * 0.05, kind === 'jaw' ? 90 : 160);
  let nRef = 0;
  if (kind === 'claw') nRef = RT.reflectProjs(v, face, reach + 250, 1.5, true);
  RT.fxAdd({ k: kind === 'jaw' ? 'jaw' : 'claw', x: fx, y: fy, z: v.z + d.H * 0.6, r: reach, yaw: face });
  v.meleeT = RT.t + 0.5; v.meleeSlot = kind === 'jaw' ? 1 : 2;
  if (by && nRef) G.Net.notify(by, '⚔ 에너지 블레이드로 적 에너지 공격 ' + nRef + '발 반사!', 'good');
  return true;
};
// 투사체 반사: 앞쪽 원뿔 안 적 에너지 탄을 쏜 쪽으로 되돌려 보냄
RT.reflectProjs = function (e, face, R, arc, energyOnly) {
  let n = 0;
  const ez = e.z + (e.kind === 'v' ? e.d.H * 0.6 : 1.2), own = e.driver || e;
  for (const p of RT.projs) {
    if (p.dead || p.reflected || (energyOnly && !RT.ENERGY[p.kind])) continue;
    if (Math.abs(p.x - e.x) > R || Math.abs(p.y - e.y) > R) continue;
    const dd = Math.hypot(p.x - e.x, p.y - e.y, p.z - ez); if (dd > R) continue;
    if (arc < 3 && Math.abs(G.angNorm(Math.atan2(p.y - e.y, p.x - e.x) - face)) > arc) continue;
    const o = p.owner; if (!o || o === e || o === own || (o.driver && o.driver === own) || !RT.hostile(own, o)) continue;
    const s = Math.hypot(p.vx, p.vy, p.vz) || 100, tz = o.z + (o.kind === 'v' ? o.d.H * 0.5 : 1);
    const tx = o.x - p.x, ty = o.y - p.y, t2 = tz - p.z, tl = Math.hypot(tx, ty, t2) || 1;
    p.vx = (tx / tl) * s * 1.3; p.vy = (ty / tl) * s * 1.3; p.vz = (t2 / tl) * s * 1.3;
    p.owner = e; p.fac = e.fac; p.pside = e.pside; p.reflected = true; p.tpoint = null; p.climbT = 0; p.target = o; p.homing = p.homing || 'any'; p.life = Math.max(p.life, tl / (s * 1.3) + 2);
    RT.fxAdd({ k: 'rfl', x: p.x, y: p.y, z: p.z, r: 8 });
    n++;
  }
  return n;
};
RT.warSkill = function (v, key, aim, by) {
  const sk = v.d.skills && v.d.skills[key];
  if (sk === 'jaw' || sk === 'claw') return RT.warMelee(v, sk, aim, by);
  if (sk === 'tailsweep') {
    v.skCd = v.skCd || {};
    if ((v.skCd.tailsweep || 0) > RT.t) return;
    v.skCd.tailsweep = RT.t + RT.WAR_CD.tailsweep;
    v.spinT = RT.t + 0.9; v.spinHits = 0;
    RT.fxAdd({ k: 'spin', x: v.x, y: v.y, z: v.z + v.d.H, r: v.d.L * 1.2 });
    RT.reflectProjs(v, 0, v.d.L * 1.3, 9, true);
    RT.mechAoE(v, v.d.L * 1.2, 30000, 30);
  }
};
// 약점: 등의 코어 — 코어에 맞으면 ×3, 다른 곳(두꺼운 장갑)은 ×0.3
RT.warCoreDmg = function (v, dmg, att) {
  if (v.d.ancient && !(v.coreOpenT > RT.t)) return dmg * 0.25; // 고대병기: 코어를 열었을 때만 약점 노출
  const C0 = RT._dmgCtx, c = G.warCore(v, v.d);
  let src = C0 && C0.x !== undefined ? C0 : null;
  if (!src && att && att.x !== undefined && att !== v) src = att;
  let core = false;
  if (src) { const dxy = Math.hypot(src.x - c.x, src.y - c.y); core = dxy < c.r + (C0 && C0.jugg ? 40 : 0) && (src.z === undefined || (v.d.ancient ? Math.abs(src.z - c.z) < c.r * 1.6 : src.z > v.z + v.d.H * 0.6)); }
  if (!core) return dmg * (v.d.ancient ? 0.25 : 0.3);
  v.coreHitT = RT.t + 0.5;
  if (!(v._coreFx > RT.t)) { v._coreFx = RT.t + 0.3; RT.fxAdd({ k: 'rfl', x: c.x, y: c.y, z: c.z, r: 40 }); }
  if (v.driver && v.driver.pid && !(v._coreWarn > RT.t)) { v._coreWarn = RT.t + 3; G.Net.notify(v.driver.pid, v.d.ancient ? '⚠ 노출된 가슴 코어 피격! 피해 ×4' : '⚠ 등 코어(약점) 피격! 피해 ×3', 'bad'); }
  return dmg * (v.d.ancient ? 4 : 3);
};
// 탑승은 머리 쪽 조종석, 하차도 머리 앞으로
const _exitV = RT.exitVehicle;
RT.exitVehicle = function (v, forced) {
  const h = v.driver; const r = _exitV(v, forced);
  if (h && !h.veh && !v.d.war && !v.d.mother && v.z > 20000 && RT.amsIn(v.x, v.y)) { const R = G.amsRect(); h.x = G.clamp(h.x, R.x0 + 5, R.x1 - 5); h.y = G.clamp(h.y, R.y0 + 5, R.y1 - 5); const fz = RT.floorAt(h.x, h.y, v.z); if (h.z < fz || h.z < 20000) { h.z = v.z - fz > 8 ? v.z : fz; } h.air = h.z > fz + 1; h.chute = h.air; }
  if (h && v.d.war && !h.veh) { const hd = G.warHead(v, v.d), x = hd.x + Math.cos(v.yaw) * 20, y = hd.y + Math.sin(v.yaw) * 20; h.x = x; h.y = y; h.z = RT.floorAt(x, y, v.z + 5); h.air = false; h.vz = 0; }
  return r;
};
// 데스스팅거 다리 쿵 · 거대 보행 연출
RT.warTick = function (v, dt) {
  if (!v.d.war) return;
  const sp = Math.hypot(v.vx || 0, v.vy || 0);
  if (sp > 10) { v.stepT = (v.stepT || 0) - dt * sp / 60; if (v.stepT <= 0) { v.stepT = 1; RT.fxAdd({ k: 'stomp', x: v.x + G.rand(-1, 1) * v.d.L * 0.35, y: v.y + G.rand(-1, 1) * v.d.W * 0.35, z: RT.floorAt(v.x, v.y, v.z) + 0.5, r: 40 }); } }
};

// ============================================================ 다크 디멘션
RT.darkEnter = function (p, x, y) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead) return;
  if (h.veh && h.veh.d.war && !h.dark) return RT.warDark(p, { x, y, keep: true });
  if (!(n && n.techs.dd_dark) && !p.admin) return '다크 디멘션 기술이 필요합니다.';
  if (h.dark) return RT.darkExit(p);
  if ((p._darkCd || 0) > RT.t) return '다크 디멘션 재진입 대기 ' + Math.ceil(p._darkCd - RT.t) + '초';
  if (h.aboard || (h.veh && (h.veh.d.mother || h.veh.d.kind === 'ship' && !h.veh.d.grav))) return '모선·일반 함선에서는 사용할 수 없습니다.';
  x = G.clamp(+x || h.x, 50, W().PW - 50); y = G.clamp(+y || h.y, 50, W().PH - 50);
  const e = h.veh || h;
  h.dark = { tx: x, ty: y, t0: RT.t, ox: e.x, oy: e.y, oz: e.z, vis: 0 };
  RT.fxAdd({ k: 'dk', x: e.x, y: e.y, z: e.z + (h.veh ? h.veh.d.H * 0.5 : 1), r: h.veh ? Math.max(10, h.veh.d.L) : 4 });
  G.Net.notify(p.id, '🌑 다크 디멘션 진입 — 암흑 차원을 지나는 중... (Shift+L 다시: 목적지로 나가기 · 오래 머무르면 과거와 미래가 보입니다)', 'major');
  return null;
};
RT.darkExit = function (p) {
  const h = p._e; if (!h || !h.dark) return;
  const D = h.dark, e = h.veh || h;
  if (RT.t - D.t0 < 1.2) return '암흑 차원 통과 중...';
  h.dark = null; p._darkCd = RT.t + 4;
  let x = D.tx, y = D.ty;
  if (!h.veh && W().collides(x, y, 0.5)) { const q = W().randomWalkable(x, y, 1, 200); if (q) { x = q.x; y = q.y; } }
  e.x = x; e.y = y;
  if (h.veh) { const v = h.veh; if (v.d.kind === 'jet') { v.z = Math.max(W().surface(x, y) + 300, Math.min(D.oz, 9000)); RT.setEuler(v); } else if (v.d.kind === 'heli') v.z = W().surface(x, y) + 60; else if (v.d.kind === 'ship' && v.d.grav) v.z = Math.max(W().surface(x, y), W().buildingH(x, y)) + 40; else if (v.d.kind === 'ship') { if (!W().isWater(x, y)) { const w = W().randomWater(x, y, 1, 3000); if (w) { v.x = w.x; v.y = w.y; } } v.z = 0; } else { v.z = Math.max(W().surface(v.x, v.y), v.d.hover ? W().buildingH(v.x, v.y) + 3 : -1e9); v.vx = v.vy = v.vz = 0; } h.x = v.x; h.y = v.y; h.z = v.z; }
  else { h.z = W().ground(x, y); h.air = false; h.vz = 0; }
  h.protect = Math.max(h.protect || 0, RT.t + 2);
  RT.fxAdd({ k: 'dk', x: e.x, y: e.y, z: e.z + 1, r: h.veh ? Math.max(10, h.veh.d.L) : 4, yaw: 1 });
  G.Net.notify(p.id, '🌑 다크 디멘션에서 빠져나왔습니다.', 'good');
  return null;
};
// 다크 디멘션 안: 시간에 따라 과거/미래 환영
RT.darkTick = function () {
  for (const p of Object.values(G.S.players)) {
    const h = p._e; if (!h || !h.dark) continue;
    if (h.dead) { h.dark = null; continue; }
    const D = h.dark, e = h.veh || h, T = RT.t - D.t0;
    e.x = D.ox; e.y = D.oy; e.z = D.oz; if (h.veh) { h.veh.spd = 0; h.veh.vx = h.veh.vy = 0; }
    h.protect = RT.t + 1;
    if (T > 8 && D.vis < 1) { D.vis = 1; p._darkVis = { past: RT.visionPast(p), future: null }; G.Net.notify(p.id, '👁 과거가 보이기 시작합니다...', 'major'); }
    if (T > 16 && D.vis < 2) { D.vis = 2; p._darkVis.future = RT.visionFuture(p); G.Net.notify(p.id, '👁 미래가 보입니다...', 'major'); }
  }
};
RT.visionPast = function (p) {
  const S = G.S, out = [];
  const snaps = S.tmSnaps || [];
  for (const s of snaps.slice(-4)) { const top = s.nations.filter((n) => !n.dead).map((n) => [n.name, s.provinces.filter((q) => q.owner === n.id).length]).sort((a, b) => b[1] - a[1]).slice(0, 3); out.push('D+' + s.day + ': ' + top.map((t) => t[0] + '(' + t[1] + '주)').join(', ') + (s.wars.length ? ' · 전쟁 ' + s.wars.length + '건' : ' · 평화')); }
  const mine = (l) => p.nation >= 0 && l.nats.includes(p.nation);
  const big = S.log.filter((l) => (l.type === 'war' && mine(l)) || l.type === 'major').slice(-8);
  for (const l of big) out.push('D+' + l.day + ': ' + l.msg);
  return out.slice(-12);
};
// 미래: 현재 세계를 복제해 몰래 30일을 시뮬레이션한 결과
RT.visionFuture = function (p, days) {
  days = days || 30;
  const real = G.S, hooks = G.Hooks, applyDev = W().applyDev, restore = W().restoreTile;
  const keep = {}; for (const k in real) if (k !== 'players' && k !== 'tmSnaps' && k !== 'tmTrip') keep[k] = real[k];
  let clone;
  try { clone = JSON.parse(JSON.stringify(keep)); } catch (e) { return ['(미래가 흐릿합니다)']; }
  clone.players = {}; clone.log = []; clone.chat = [];
  for (const n of clone.nations) { n._eff = null; n.leaderPid = null; }
  const out = [];
  G.S = clone; G.Hooks = {}; W().applyDev = () => {}; W().restoreTile = () => {};
  const od = W().ownerDirty;
  try { for (let i = 0; i < days; i++) Sim.day(true); }
  catch (e) { out.push('(미래가 일그러졌습니다)'); }
  finally { G.S = real; G.Hooks = hooks; W().applyDev = applyDev; W().restoreTile = restore; W().ownerDirty = od; }
  const mine = (l) => p.nation >= 0 && l.nats.includes(p.nation);
  const big = clone.log.filter((l) => l.type === 'major' || (l.type === 'war' && (mine(l) || /선전포고|멸망|점령/.test(l.msg))) || (l.type === 'tech' && mine(l)));
  for (const l of big.slice(-10)) out.push('D+' + l.day + ': ' + l.msg);
  const top = clone.nations.filter((n) => !n.dead).map((n) => [n.name, clone.provinces.filter((q) => q.owner === n.id).length]).sort((a, b) => b[1] - a[1]).slice(0, 3);
  out.push('D+' + clone.day + ' 최강국: ' + top.map((t) => t[0] + '(' + t[1] + '주)').join(', '));
  const me = p.nation >= 0 ? clone.nations[p.nation] : null;
  if (me) out.push(me.dead ? '⚠ 당신의 나라는 ' + days + '일 안에 멸망합니다...' : '당신의 나라: ' + clone.provinces.filter((q) => q.owner === me.id).length + '개 주 (현재 ' + real.provinces.filter((q) => q.owner === me.id).length + ')');
  return out;
};
// 다크 게이트 (L): 적 공격만 부분 순간이동 → 쏜 쪽으로 반사
RT.darkGate = function (p) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead || h.dark) return;
  if (!(n && n.techs.dd_dark) && !p.admin && !(h.veh && h.veh.d.war)) return '다크 디멘션 기술이 필요합니다.';
  if ((p._gateCd || 0) > RT.t) return '다크 게이트 대기 ' + Math.ceil(p._gateCd - RT.t) + '초';
  p._gateCd = RT.t + 7;
  const e = h.veh || h;
  e.reflectT = RT.t + 2.5;
  const R = h.veh ? Math.max(60, h.veh.d.L * 1.2) : 40;
  e.gateR = R;
  RT.fxAdd({ k: 'dg', x: e.x, y: e.y, z: e.z + (h.veh ? h.veh.d.H * 0.5 : 1.2), r: R });
  G.Net.notify(p.id, '🌑 다크 게이트 개방 (2.5초) — 적 공격을 암흑 차원으로 빨아들여 되돌려 보냅니다', 'good');
  return null;
};
RT.darkGateTick = function () {
  for (const e of RT.humans.concat(RT.vehicles)) {
    if (!(e.reflectT > RT.t) || e.dead) continue;
    const ex = e.x, ey = e.y, R = e.gateR || 40;
    for (const p of RT.projs) {
      if (p.dead || p.reflected || Math.abs(p.x - ex) > R + 60 || Math.abs(p.y - ey) > R + 60) continue;
      if (Math.hypot(p.x - ex, p.y - ey, p.z - e.z) > R + Math.hypot(p.vx, p.vy, p.vz) / 30 + 5) continue;
      const o = p.owner; const own = e.kind === 'h' ? e : e.driver || e;
      if (!o || o === e || o === own || !RT.hostile(own, o)) continue;
      if (e.gateMode === 'flow') { RT.fxAdd({ k: 'dk', x: p.x, y: p.y, z: p.z, r: 4 }); p.dead = true; continue; } // 다크 디멘션으로 흘려보냄
      // 공격만 쏜 쪽 앞으로 순간이동
      RT.fxAdd({ k: 'dk', x: p.x, y: p.y, z: p.z, r: 3 });
      const tz = o.z + (o.kind === 'v' ? o.d.H * 0.5 : 1), back = 40 + (o.kind === 'v' ? Math.max(o.d.L, o.d.W) * 0.6 : 2);
      const a = Math.atan2(ey - o.y, ex - o.x);
      p.x = o.x + Math.cos(a) * back; p.y = o.y + Math.sin(a) * back; p.z = tz;
      const s = Math.hypot(p.vx, p.vy, p.vz) || 200;
      p.vx = -Math.cos(a) * s; p.vy = -Math.sin(a) * s; p.vz = 0;
      p.owner = e; p.fac = e.fac; p.pside = e.pside; p.reflected = true; p.tpoint = null; p.climbT = 0; p.target = o; p.life = Math.max(p.life, 3);
      RT.fxAdd({ k: 'dk', x: p.x, y: p.y, z: p.z, r: 3, yaw: 1 });
    }
  }
};
RT.warReflectDmg = function (t, dmg, att) {
  // 다크 게이트 중 근접·폭발 피해는 70% 감쇄
  if (!(t.reflectT > RT.t)) return false;
  void att; void dmg;
  return false;
};

// ============================================================ 타임머신
RT.TM_EVERY = 5; RT.TM_KEEP = 8;
RT.tmSnapshot = function () {
  const S = G.S;
  const s = { day: S.day, nations: JSON.parse(JSON.stringify(S.nations.map((n) => Object.assign({}, n, { _eff: null, _pw: null })))), provinces: JSON.parse(JSON.stringify(S.provinces)), wars: JSON.parse(JSON.stringify(S.wars)) };
  return s;
};
RT.tmDaily = function () {
  const S = G.S;
  if (S.tmTrip) { if (S.day >= S.tmTrip.until) RT.tmReturn(null, '⏳ 시간 여행 기한이 끝났습니다.'); return; }
  S.tmSnaps = S.tmSnaps || [];
  // 플레이어 국가가 새 전쟁에 들어간 날은 '전쟁' 기록으로 남김
  const pn = new Set(Object.values(S.players).map((q) => q.nation).filter((x) => x >= 0));
  const wk = S.wars.filter((w) => pn.has(w.a) || pn.has(w.b)).map((w) => w.a + '-' + w.b);
  const seen = S.tmWarSeen || [];
  const fresh = wk.filter((k) => !seen.includes(k));
  S.tmWarSeen = wk;
  let snap = null;
  if (fresh.length) { snap = RT.tmSnapshot(); const [a, b] = fresh[0].split('-').map(Number); snap.label = '⚔ ' + Sim.nname(a) + ' vs ' + Sim.nname(b); snap.war = 1; }
  else if (S.day % RT.TM_EVERY === 0) snap = RT.tmSnapshot();
  if (!snap) return;
  S.tmSnaps.push(snap);
  const wars = S.tmSnaps.filter((x) => x.war), regs = S.tmSnaps.filter((x) => !x.war);
  while (wars.length > 4) S.tmSnaps.splice(S.tmSnaps.indexOf(wars.shift()), 1);
  while (regs.length > RT.TM_KEEP) S.tmSnaps.splice(S.tmSnaps.indexOf(regs.shift()), 1);
};
RT.TM_KEEPF = ['mother', 'sat', 'satX', 'bases', 'domes', 'minvWon', 'leaderPid', 'tmRes', 'members'];
RT.tmApply = function (snap, travelerNid) {
  const S = G.S, now = S.nations;
  snap.nations.forEach((old, i) => {
    const cur = now[i]; if (!cur) return;
    const keep = {}; for (const k of RT.TM_KEEPF) keep[k] = cur[k];
    const techs = i === travelerNid ? cur.techs : null;
    for (const k of Object.keys(cur)) delete cur[k];
    Object.assign(cur, JSON.parse(JSON.stringify(old)), keep);
    if (techs) cur.techs = techs;
    cur._eff = null;
  });
  snap.provinces.forEach((old, i) => { if (S.provinces[i]) Object.assign(S.provinces[i], JSON.parse(JSON.stringify(old))); });
  S.wars = JSON.parse(JSON.stringify(snap.wars));
  S.day = snap.day;
  W().ownerDirty = true;
  // 과거로: AI 병력은 그 시점 기준으로 다시 나타남
  RT.humans.forEach((h) => { if (!h.pid && h.role !== 'squad' && !h.roomNpc) h.dead = true; });
  RT.vehicles.forEach((v) => { if (!v.driver && v.ai && v.mother === undefined && v.sat === undefined && v.baseId === undefined && !v.minv && !v.flight) v.dead = true; });
  Sim.updateDev();
};
RT.tmTravel = function (p, idx) {
  const S = G.S, n = P.nation(p);
  if (!(n && n.techs.dd_time) && !p.admin) return '타임머신 기술이 필요합니다.';
  if (S.tmTrip) return '이미 시간 여행 중입니다 (' + S.tmTrip.name + '). 먼저 현재로 돌아오세요.';
  const snap = (S.tmSnaps || [])[+idx];
  if (!snap) return '그 시점의 기록이 없습니다.';
  if (n && n.leaderPid !== p.id && !p.admin) return '국가 지도자만 타임머신을 가동할 수 있습니다.';
  const present = RT.tmSnapshot();
  S.tmTrip = { by: p.id, name: p.name, nid: n ? n.id : -1, from: S.day, to: snap.day, present, until: snap.day + 3 };
  RT.tmApply(snap, n ? n.id : -1);
  S.tmTrip.until = S.day + 3;
  Sim.log('⏳ ' + p.name + '이(가) 타임머신으로 D+' + snap.day + '(으)로 시간 여행을 떠났습니다! 세계가 일시적으로 과거로 돌아갑니다 (최대 3일).', 'major', Sim.alive().map((x) => x.id));
  for (const q of Object.values(S.players)) if (q.online) { G.Net.notify(q.id, '⏳ 시간이 되감깁니다... D+' + snap.day, 'major'); RT.fxAdd({ k: 'tmw', x: q._e ? q._e.x : 0, y: q._e ? q._e.y : 0, z: q._e ? q._e.z : 0, r: 1 }); }
  return null;
};
RT.tmReturn = function (p, why) {
  const S = G.S, T = S.tmTrip;
  if (!T) return '시간 여행 중이 아닙니다.';
  if (p && T.by !== p.id && !p.admin) return '시간 여행을 시작한 사람만 돌아올 수 있습니다.';
  S.tmTrip = null;
  RT.tmApply(T.present, T.nid);
  Sim.log((why || '⏳ ' + T.name + '이(가) 현재로 돌아왔습니다.') + ' (D+' + S.day + ')', 'major', Sim.alive().map((x) => x.id));
  for (const q of Object.values(S.players)) if (q.online) G.Net.notify(q.id, '⏳ 현재로 돌아왔습니다 — D+' + S.day, 'major');
  return null;
};
RT.tmSpeed = function (p, k) {
  const S = G.S, n = P.nation(p);
  if (!(n && n.techs.dd_time) && !p.admin) return '타임머신 기술이 필요합니다.';
  k = [1, 2, 4, 8].includes(+k) ? +k : 1;
  S.timeSpeed = k;
  Sim.log('⏩ ' + p.name + '이(가) 타임머신으로 하루의 흐름을 ×' + k + '로 바꿨습니다.', 'info', Sim.alive().map((x) => x.id));
  return null;
};
RT.tmResearch = function (p) {
  const S = G.S, n = P.nation(p);
  if (!n || !n.techs.dd_time) return '타임머신 기술이 필요합니다.';
  if (n.leaderPid !== p.id && !p.admin) return '국가 지도자만 사용할 수 있습니다.';
  if ((n.tmResCd || 0) > S.day) return '연구 가속 재사용 대기: D+' + n.tmResCd;
  n.tmRes = S.day + 10; n.tmResCd = S.day + 30;
  Sim.log('🔬 ' + n.name + ' — 타임머신 연구 가속: 10일간 연구 속도 ×3', 'tech', [n.id]);
  return null;
};

// ============================================================ 통신 교란 · 돔 해제 상태
RT.domeOff = {};
RT.domeIsOff = (nid, key) => (RT.domeOff[nid + ':' + key] || 0) > RT.t;
RT.jamLeft = function (p) { const h = p._e; if (!h) return 0; const t = Math.max(h.jamT || 0, h.veh ? h.veh.jamT || 0 : 0, h.aboard ? h.aboard.jamT || 0 : 0); return t > RT.t ? Math.ceil(t - RT.t) : 0; };
RT.friendTileOf = (v, i) => { const pr = G.S.provinces[W().prov[i]]; return !!pr && pr.owner >= 0 && RT.friendFac(v.fac, pr.owner); };
// 데스스팅거·꼬리 마디의 공격은 모선처럼 아군·동맹을 보호하고 수배를 남기지 않음
const _mf = RT.msFacOf;
RT.msFacOf = function (src) {
  if (!src) return null;
  if (src.d && (src.d.war || src.d.pod || src.d.fixed)) return src.fac;
  if (src.veh && src.veh.d && (src.veh.d.war || src.veh.d.pod || src.veh.d.fixed)) return src.veh.fac;
  return _mf(src);
};
const warCtx = (v, f) => { const c0 = RT._dmgCtx; if (c0 && c0.msFac !== undefined && c0.msFac !== null) return f(); RT._dmgCtx = { msFac: v.fac, x: c0 && c0.x, y: c0 && c0.y, z: c0 && c0.z, jugg: c0 && c0.jugg }; try { return f(); } finally { RT._dmgCtx = c0; } };
const _pm = RT.physMech; RT.physMech = function (v, inp, dt) { return v.d.war ? warCtx(v, () => _pm(v, inp, dt)) : _pm(v, inp, dt); };
const _wm = RT.warMelee; RT.warMelee = function (v, kind, aim, by) { return warCtx(v, () => _wm(v, kind, aim, by)); };
const _ws = RT.warSkill; RT.warSkill = function (v, key, aim, by) { return warCtx(v, () => _ws(v, key, aim, by)); };
const _ft = RT.findTarget; RT.findTarget = function (e, range, canAir) { const t = _ft(e, range, canAir); return t && t.podAtt ? t.podOf : t; };

// ============================================================ 데스스팅거 꼬리 마디 (분리 → 탱크·비행정·제트기·함선 / 재결합)
RT.POD_N = 6; // 0~5 분리 가능 (6번째 마디 + 독침은 고정)
RT.podsOf = (v) => (v.pods || []).filter((q) => q && !q.dead);
RT.podEnsure = function (v) {
  if (v.pods) { for (let i = 0; i < RT.POD_N; i++) { const q = v.pods[i]; if (q && q.dead && q.podAtt) v.pods[i] = null; } return; }
  v.pods = [];
  if (v.d.ancient) { for (let i = 0; i < G.ancSeats(v.d).length; i++) { const q = RT.mkVehicle('dsgun', v.x, v.y, v.yaw, v.fac, 'aa', null); q.podOf = v; q.podIdx = i; q.podAtt = true; q.podMode = 'g'; q.keep = true; v.pods.push(q); } return; }
  for (let i = 0; i < RT.POD_N; i++) { const q = RT.mkVehicle('dspod_h', v.x, v.y, v.yaw, v.fac, 'aa', v.fac >= 0 ? G.S.nations[v.fac] : null); q.podOf = v; q.podIdx = i; q.podAtt = true; q.podMode = 'h'; q.keep = true; v.pods.push(q); }
};
RT.podPlace = function (v) {
  if (v.d.ancient) { const c = Math.cos(v.yaw), sn = Math.sin(v.yaw), d = v.d; v.pods.forEach((q, i) => { if (!q || q.dead || !q.podAtt) return; const S0 = G.ancSeats(d)[i], fx = d.L * S0[0], fy = d.W * S0[2]; q.x = v.x + c * fx - sn * fy; q.y = v.y + sn * fx + c * fy; q.z = v.z + d.H * S0[1]; q.yaw = v.yaw; q.fac = v.fac; q.vel = v.vel; }); return; }
  const T = G.stingerTail(v, v.d);
  for (let i = 0; i < RT.POD_N; i++) { const q = v.pods[i]; if (!q || q.dead || !q.podAtt) continue; const pt = T[i]; q.x = pt.x; q.y = pt.y; q.z = pt.z - q.d.H * 0.5; q.yaw = v.yaw; q.spd = 0; q.vx = q.vy = q.vz = 0; q.vel = v.vel; q.fac = v.fac; if (q.q) RT.setEuler(q); }
};
RT.podSetMode = function (q, m) {
  const vt = 'dspod_' + m, d = G.VEHICLES[vt], r = q.hp / q.maxHp;
  q.vt = vt; q.d = d; q.podMode = m;
  q.weapons = G.loadoutFor(vt, 'aa', null); q.cd = q.weapons.map(() => 0); q.mag = q.weapons.map((w) => G.WEAPONS[w].mag); q.rl = q.weapons.map(() => 0);
  q.maxHp = d.hp; q.hp = Math.max(1, d.hp * r);
  q.vx = q.vy = q.vz = 0; q.spd = 0; q.pitch = 0; q.roll = 0; q.depth = 0; q.alt = 0;
  if (d.kind === 'jet') { q.q = q.q || new THREE.Quaternion(); q.spd = 160; q.thr = 0.8; RT.setEuler(q); } else q.q = null;
};
RT.podDetach = function (q, m, by) {
  const v = q.podOf; if (!q.podAtt) return;
  m = m || q.podMode || 'h';
  const hi = q.z > 20000, g = hi ? RT.floorAt(q.x, q.y, q.z) : W().surface(q.x, q.y), water = !hi && W().isWater(q.x, q.y);
  if (m === 's' && !water) m = 'h';
  q.podAtt = false;
  RT.podSetMode(q, m);
  if (m === 't') { q.x += Math.cos(v.yaw + (q.podIdx % 2 ? 1.6 : -1.6)) * 120; q.y += Math.sin(v.yaw + (q.podIdx % 2 ? 1.6 : -1.6)) * 120; q.z = hi ? RT.floorAt(q.x, q.y, q.z) : W().ground(q.x, q.y); }
  else if (m === 's') { q.z = 0; }
  else if (m === 'h') { q.z = Math.max(q.z, g + 40); }
  q.turret = v.yaw;
  RT.fxAdd({ k: 'pod', x: q.x, y: q.y, z: q.z, r: 30 });
  if (by) G.Net.notify(by, '🦂 꼬리 마디 분리 — ' + G.POD_NAMES[m] + ' 모드 · [N] 모드 변경 · [Shift+N] 데스스팅거에 다시 결합', 'good');
};
RT.podAttach = function (q, by) {
  const v = q.podOf;
  if (!v || v.dead) return '데스스팅거가 없습니다.';
  const T = G.stingerTail(v, v.d)[q.podIdx];
  if (Math.hypot(q.x - T.x, q.y - T.y) > 700) return '데스스팅거 꼬리에서 너무 멉니다 (' + Math.round(Math.hypot(q.x - T.x, q.y - T.y)) + 'm, 700m 이내)';
  RT.fxAdd({ k: 'tb', x: q.x, y: q.y, z: q.z, r: Math.max(50, T.z - q.z) });
  q.podAtt = true; q.podAI = null; q.mode0 = q.podMode;
  RT.podSetMode(q, q.podMode); q.q = null; q.ai = q.npcCrew ? 'podgun' : null;
  RT.podPlace(v);
  RT.fxAdd({ k: 'pod', x: q.x, y: q.y, z: q.z, r: 30 });
  if (by) G.Net.notify(by, '🦂 꼬리 마디 재결합 완료', 'good');
  return null;
};
// 플레이어 조작: N 모드 변경 / Shift+N 분리·재결합 / (스팅거 조종석) Shift+N 마디 전원 귀환
RT.podAct = function (p, a) {
  const h = p._e; if (!h || h.dead) return;
  const v = h.veh;
  if (v && v.d.war) {
    if (a.op === 'recall') { let k = 0; for (const q of RT.podsOf(v)) if (!q.podAtt && !q.driver) { q.podAI = 'home'; q.homeT = RT.t; k++; } return k ? (G.Net.notify(p.id, '🦂 AI 꼬리 마디 ' + k + '개 귀환 명령', 'info'), null) : '분리된 AI 마디가 없습니다.'; }
    if (a.op === 'launch') { let k = 0; for (const q of RT.podsOf(v)) if (q.podAtt && q.npcCrew && !q.driver && k < 3) { const m = a.m && G.POD_MODES.includes(a.m) ? a.m : 'h'; RT.podDetach(q, m); q.podAI = 'out'; q.ai = 'mil'; q.objective = v.aimPt ? { x: v.aimPt[0], y: v.aimPt[1] } : { x: v.x + Math.cos(v.yaw) * 1500, y: v.y + Math.sin(v.yaw) * 1500 }; q.outT = RT.t; k++; } return k ? (G.Net.notify(p.id, '🦂 AI 꼬리 마디 ' + k + '개 출격', 'good'), null) : '출격시킬 승무원 탑승 마디가 없습니다 (분대원이 꼬리에 타야 함).'; }
    return null;
  }
  if (v && v.d.fixed) return '데스사우러 포좌는 분리할 수 없습니다 (조준·사격 전용).';
  if (!v || !v.d.pod) return '데스스팅거 꼬리 마디에 타고 있지 않습니다.';
  if (a.op === 'mode') {
    const i = (G.POD_MODES.indexOf(v.podMode) + 1) % 4; let m = G.POD_MODES[i];
    if (v.podAtt) { v.podMode = m; G.Net.notify(p.id, '분리 시 모드: ' + G.POD_NAMES[m], 'info'); return null; }
    const hi = v.z > 20000, water = !hi && W().isWater(v.x, v.y), air = v.z - (hi ? RT.floorAt(v.x, v.y, v.z) : W().surface(v.x, v.y)) > 6;
    if (m === 's' && !water) m = 't';
    if (m === 't' && water) m = 'j';
    RT.podSetMode(v, m);
    if (m === 't') v.z = hi ? RT.floorAt(v.x, v.y, v.z) : W().ground(v.x, v.y); else if (m === 's') v.z = 0; else if (m === 'h' && !air) v.z += 5;
    RT.fxAdd({ k: 'pod', x: v.x, y: v.y, z: v.z, r: 30 });
    G.Net.notify(p.id, '🔄 ' + G.POD_NAMES[m] + ' 모드', 'good');
    return null;
  }
  if (a.op === 'dock') { if (v.podAtt) { RT.podDetach(v, v.podMode, p.id); return null; } return RT.podAttach(v, p.id); }
};
// 결합된 마디에 탄 플레이어: 포탑처럼 조준·사격
RT.drivePodAtt = function (p, q, inp) {
  const aim = inp.aim || [q.x + Math.cos(q.yaw) * 500, q.y + Math.sin(q.yaw) * 500, q.z];
  q.turret = Math.atan2(aim[1] - q.y, aim[0] - q.x); q._aimPt = aim;
  [inp.f1, inp.f2].forEach((on, i) => { if (on && q.weapons[i]) { const dx = aim[0] - q.x, dy = aim[1] - q.y, dz = aim[2] - q.z, l = Math.hypot(dx, dy, dz) || 1; RT.vehFire(q, i, dx / l, dy / l, dz / l); } });
};
RT.podTick = function (dt) {
  for (const v of RT.vehicles) {
    if (!v.d.war || v.dead) continue;
    RT.podEnsure(v);
    RT.podPlace(v);
  }
  for (const q of RT.vehicles) {
    if (!(q.d.pod || q.d.fixed) || q.dead) continue;
    const v = q.podOf;
    if ((!v || v.dead) && q.d.fixed) { q.dead = true; continue; }
    if (!v || v.dead) { if (q.podAtt) { q.podAtt = false; RT.podSetMode(q, 'h'); if (q.npcCrew) q.podAI = null; } if (q.npcCrew && !q.driver) q.ai = 'mil'; continue; }
    if (!q.npcCrew || q.npcCrew.dead || q.driver) { if (q.npcCrew && q.npcCrew.dead) q.npcCrew = null; if (!q.driver && q.podAtt) q.ai = null; continue; }
    // AI 승무원
    if (q.podAtt) {
      q.ai = 'podgun';
      if ((q._gT || 0) > RT.t) continue; q._gT = RT.t + 0.4;
      const t = RT.findTarget(q, 2500, true);
      if (!t || t === v) continue;
      const c = { x: t.x, y: t.y, z: t.z + (t.kind === 'v' ? t.d.H * 0.4 : 1) };
      q._aimPt = [c.x, c.y, c.z]; q.turret = Math.atan2(c.y - q.y, c.x - q.x);
      q.weapons.forEach((w, i) => { const dx = c.x - q.x, dy = c.y - q.y, dz = c.z - q.z, l = Math.hypot(dx, dy, dz) || 1; if (l < G.WEAPONS[w].range) RT.vehFire(q, i, dx / l, dy / l, dz / l, t); });
      // 필요하면 스스로 분리 출격: 공중 적 → 제트기, 바다 위 적 함선 → 함선, 먼 지상 적 → 탱크/비행정
      if (!q.d.fixed && (q._decT || 0) < RT.t) {
        q._decT = RT.t + 6;
        const out = RT.podsOf(v).filter((o) => !o.podAtt && o.podAI).length;
        const dist = Math.hypot(t.x - q.x, t.y - q.y);
        if (out < 3 && !(v.stCh) && (dist > 900 || (t.kind === 'v' && t.d.kind === 'jet'))) {
          const air = t.kind === 'v' && (t.d.kind === 'jet' || t.d.kind === 'heli'), ship = t.kind === 'v' && t.d.kind === 'ship' && q.z < 20000 && W().isWater(q.x, q.y);
          const m = air ? 'j' : ship ? 's' : Math.random() < 0.5 ? 't' : 'h';
          RT.podDetach(q, m); q.podAI = 'out'; q.ai = 'mil'; q.objective = { x: t.x, y: t.y }; q.outT = RT.t; q.idleT = RT.t;
          if (v.driver && v.driver.pid) G.Net.notify(v.driver.pid, '🦂 꼬리 마디가 ' + G.POD_NAMES[q.podMode] + '(으)로 분리 출격', 'info');
        }
      }
      continue;
    }
    if (q.podAI === 'out') {
      q.ai = 'mil';
      if ((q._gT || 0) < RT.t) { q._gT = RT.t + 1; const t = RT.findTarget(q, 3000, true); if (t && t !== v) { q.idleT = RT.t; q.objective = { x: t.x, y: t.y }; } }
      if (RT.t - (q.idleT || 0) > 15 || Math.hypot(q.x - v.x, q.y - v.y) > 5000 || v.stCh) { q.podAI = 'home'; q.homeT = RT.t; }
    } else if (q.podAI === 'home' || !q.podAI) {
      q.ai = 'mil'; q.podAI = 'home'; q.homeT = q.homeT || RT.t; q.tgt = null;
      q.objective = { x: v.x, y: v.y };
      const T = G.stingerTail(v, v.d)[q.podIdx];
      if (Math.hypot(q.x - T.x, q.y - T.y) < (q.d.kind === 'jet' ? 800 : 500) || RT.t - q.homeT > 20) { q.x = G.lerp(q.x, T.x, 0.5); q.y = G.lerp(q.y, T.y, 0.5); RT.podAttach(q); q.homeT = 0; }
    }
  }
};

// ============================================================ AI 아군 자동 탑승 (모선 · 데스스팅거)
RT.npcMsFire = function (ms) {
  const crew = RT.humans.filter((h) => h.aboard === ms && !h.pid && !h.dead && h.station === 'msl');
  if (!crew.length || (ms._npcT || 0) > RT.t) return;
  ms._npcT = RT.t + 4;
  const t = RT.findTarget(ms, 6000, true); if (!t) return;
  const i = ms.weapons.indexOf('m_msl'); if (i < 0) return;
  ms._aimPt = [t.x, t.y, t.z]; const dx = t.x - ms.x, dy = t.y - ms.y, dz = t.z - ms.z, l = Math.hypot(dx, dy, dz) || 1;
  const c0 = RT._dmgCtx; RT._dmgCtx = { msFac: ms.fac }; try { RT.vehFire(ms, i, dx / l, dy / l, dz / l, t); } finally { RT._dmgCtx = c0; }
};
RT.squadTick = function (online) {
  for (const p of online) {
    const h = p._e; if (!h || h.dead) continue;
    const ms = h.aboard && h.aboard.d.mother ? h.aboard : h.veh && h.veh.d.mother ? h.veh : null;
    const st = h.veh && h.veh.d.war ? h.veh : h.veh && h.veh.podOf && !h.veh.podOf.dead ? h.veh.podOf : null;
    const squad = RT.humans.filter((s) => s.role === 'squad' && s.leader === h && !s.dead);
    let nMs = 0, nPod = 0, nOut = 0;
    for (const s of squad) {
      const inPod = s.veh && s.veh.d.pod, onMs = s.aboard && s.aboard.d.mother;
      if (ms) {
        if (onMs || (s.veh && !inPod)) continue;
        if (inPod) { RT.podLeave(s); }
        if (Math.hypot(s.x - ms.x, s.y - ms.y) > 9000) continue;
        RT.fxAdd({ k: 'tb', x: s.x, y: s.y, z: s.z, r: Math.max(50, ms.z - s.z) });
        s.aboard = ms; s.lx = RT.MS.stations.msl[0] - 40 - Math.random() * 300; s.ly = (Math.random() - 0.5) * 200; s.air = false; s.tgt = null;
        if (!RT.humans.some((o) => o.aboard === ms && o.station === 'msl' && !o.dead && o !== s && !o.pid) && !(ms.crew && ms.crew.msl)) s.station = 'msl';
        nMs++;
      } else if (st) {
        if (inPod) continue;
        if (onMs) { s.aboard = null; s.station = null; }
        if (s.veh || Math.hypot(s.x - st.x, s.y - st.y) > 3000) continue;
        const q = RT.podsOf(st).find((o) => o.podAtt && !o.driver && !o.npcCrew);
        if (!q) continue;
        RT.fxAdd({ k: 'tb', x: s.x, y: s.y, z: s.z, r: Math.max(50, q.z - s.z) });
        s.veh = q; s.passenger = true; q.npcCrew = s; q.ai = 'podgun'; q.pside = true; s.x = q.x; s.y = q.y; s.z = q.z;
        nPod++;
      } else if (onMs || inPod) {
        // 지휘관이 내렸으면 따라 내림 (분리 출격 중인 마디는 귀환 후)
        if (inPod && !s.veh.podAtt) { s.veh.podAI = 'home'; continue; }
        if (inPod) RT.podLeave(s); else { s.aboard = null; s.station = null; }
        const pos = W().randomWalkable(h.x, h.y, 5, 40) || { x: h.x + 5, y: h.y };
        s.x = pos.x; s.y = pos.y; s.z = h.z > 20000 ? h.z : W().ground(pos.x, pos.y); s.air = false; s.vz = 0;
        RT.fxAdd({ k: 'tb', x: s.x, y: s.y, z: s.z, r: 200 });
        nOut++;
      }
    }
    if (nMs) G.Net.notify(p.id, '🪖 분대원 ' + nMs + '명이 모선에 탑승했습니다 (미사일 포대 자동 운용)', 'good');
    if (nPod) G.Net.notify(p.id, '🪖 분대원 ' + nPod + '명이 ' + (p._e && p._e.veh && p._e.veh.d.ancient ? p._e.veh.d.name + ' 포좌' : '데스스팅거 꼬리 마디') + '에 탑승 — 자동 사격' + (p._e && p._e.veh && p._e.veh.d.ancient ? '' : '·필요하면 분리 출격'), 'good');
    if (nOut) G.Net.notify(p.id, '🪖 분대원 ' + nOut + '명이 지휘관을 따라 내렸습니다', 'info');
    // 아군 일반 병사: 교전 중인 아군 데스스팅거의 빈 마디에 탑승
    if (st && st.tgt && !st.tgt.dead) {
      const q = RT.podsOf(st).find((o) => o.podAtt && !o.driver && !o.npcCrew);
      const s = q && RT.humans.find((o) => o.role === 'soldier' && !o.dead && !o.veh && !o.aboard && o.fac === st.fac && Math.hypot(o.x - st.x, o.y - st.y) < 600);
      if (s) { RT.fxAdd({ k: 'tb', x: s.x, y: s.y, z: s.z, r: Math.max(50, q.z - s.z) }); s.veh = q; s.passenger = true; q.npcCrew = s; q.ai = 'podgun'; s.keepPod = true; }
    }
  }
  for (const v of RT.vehicles) if (v.d.mother && !v.dead) RT.npcMsFire(v);
};
RT.podLeave = function (s) { const q = s.veh; if (q) { q.npcCrew = null; if (q.podAtt) q.ai = null; } s.veh = null; s.passenger = false; };

// ============================================================ 틱 연결
const _upd = RT.update;
RT.update = function (dt) {
  _upd(dt);
  RT.amsClamp();
  RT.minvPortalTick();
  RT.minvDevices();
  RT.darkTick();
  RT.darkGateTick();
  RT.podTick(dt);
  for (const v of RT.vehicles) { if (v.d.war && !v.dead) RT.warTick(v, dt); if (v.d.mother && !v._msup) RT.msUpgrade(v); }
};
const _vf = RT.vehFire;
RT.vehFire = function (v, i, dx, dy, dz, tgt) {
  const n0 = RT.projs.length, ok = _vf(v, i, dx, dy, dz, tgt);
  if (ok && v._msup) { for (let k = n0; k < RT.projs.length; k++) RT.projs[k].dmg *= 1.5; if (v.rl[i] > 0) v.rl[i] *= 0.6; }
  return ok;
};
const _spawner = RT.spawner;
RT.spawner = function () { _spawner(); RT.squadTick(Object.values(G.S.players).filter((p) => p.online && p._e)); };
const _mSkill = RT.mechSkill;
RT.mechSkill = function (v, key, aim, by) { if (v.d.war) return RT.warSkill(v, key, aim, by); return _mSkill(v, key, aim, by); };
const _imp = RT.impact0;
RT.impact0 = function (p, hit) {
  if (p.sting) { p.dead = true; if (hit && hit.kind === 'v') hit.lastAtt = p.owner; return RT.stingImpact(p); }
  return _imp(p, hit);
};
module.exports = RT;
