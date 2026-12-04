'use strict';
// 고대병기: 매드썬더 — 방어·근접 특화. 회전 드릴 뿔(방어막 즉시 파괴·마비) · 썬더 캐논 · 15초 돌진(피해 90% 감소) · 뿔 번개 · 다크 디멘션(뿔 순간이동)
// + 데스사우러·매드썬더 공용: 히트스캔 눈 레이저 (보이는 대로 맞음)
const RT = G.RT;
const W = () => G.World;
const Sim = G.Sim;

const hostileTo = (v, e) => { const att = v.driver || v; return RT.hostile(att, e) || (e.kind === 'v' && !e.driver && !e.ai && e.fac !== v.fac && e.fac !== null); };
const ctxRun = (v, f) => { const c0 = RT._dmgCtx; RT._dmgCtx = { msFac: v.fac }; try { return f(); } finally { RT._dmgCtx = c0; } };
const hostiles = (v, x, y, R, f) => { for (const e of RT.humans.concat(RT.vehicles)) { if (e.dead || e === v || e.podOf === v || (e.kind === 'h' && (e.veh || e.aboard)) || e.sat !== undefined || (e.d && e.d.mother)) continue; if (Math.abs(e.x - x) > R + 200 || Math.abs(e.y - y) > R + 200) continue; const d = Math.hypot(e.x - x, e.y - y) - (e.kind === 'v' ? Math.max(e.d.L, e.d.W) * 0.35 : 0); if (d > R || !hostileTo(v, e)) continue; f(e, Math.max(0, d)); } };
const later = (v, dt, fn) => (v.ancQ = v.ancQ || []).push({ t: RT.t + dt, fn });
const aimOf = (v) => v.aimPt || [v.x + Math.cos(v.yaw) * 3000, v.y + Math.sin(v.yaw) * 3000, v.z];
const gnd = (x, y) => W().surface(x, y);
const P = (v, part) => G.madPt(v, v.d, part);
const say = (by, msg, k) => by && G.Net.notify(by, msg, k || 'info');

// ---------------------------------------------------------------- 히트스캔 눈 레이저 (데스사우러·매드썬더)
// 조준점까지 곧은 광선 — 지형·건물에서 멈추고, 선 위의 적은 모두 맞음. 굵은 광선 효과가 매 발사마다 보임
RT.eyeBeam = function (v, o, aim, dmg, col) {
  const dx = aim[0] - o.x, dy = aim[1] - o.y, dz = aim[2] - o.z, dist = Math.hypot(dx, dy, dz) || 1;
  // 조준점이 사거리 안이면 정확히 조준점까지 (눈과 조준선 사이 작은 언덕에 막혀 빗나가지 않게), 허공이면 9km까지
  const e = dist < 9000 ? { x: aim[0] + (dx / dist) * 25, y: aim[1] + (dy / dist) * 25, z: aim[2] + (dz / dist) * 25 } : RT.beamEnd(o.x, o.y, o.z, dx, dy, dz, 9000);
  ctxRun(v, () => RT.beamSweep(v, o, e, 16, dmg));
  if (e.z < 12000 && Math.hypot(e.x - o.x, e.y - o.y, e.z - o.z) < 8990) RT.damageBuildings(e.x, e.y, e.z, dmg * 0.05, 12);
  RT.fxAdd({ k: 'eyeb', x: Math.round(o.x), y: Math.round(o.y), z: Math.round(o.z), r: Math.round(e.x) + ',' + Math.round(e.y) + ',' + Math.round(e.z), yaw: col || 0 });
};

// ---------------------------------------------------------------- 드릴 뿔 타격: 방어막 즉시 파괴 · 마비 · 큰 피해
RT.madHornHit = function (v, x, y, z, R, dmg, stun, face, brk, by) {
  let n = 0, nSh = 0;
  const att = v.driver || v;
  ctxRun(v, () => {
    hostiles(v, x, y, R, (e, d) => {
      if (Math.abs(e.z - z) > R + (e.kind === 'v' ? e.d.H : 0) + 60) return;
      if (brk) {
        if ((e.sh && e.sh.hp > 0) || e.shUp || e.reflectT > RT.t || e.domeT > RT.t || e.revT > RT.t) nSh++;
        if (e.sh) { e.sh.hp = 0; e.sh.brokeT = RT.t + 25; RT.fxAdd({ k: 'shx', x: e.x, y: e.y, z: e.z + 2, r: 4, yaw: e.sh.tier || 0 }); }
        e.shUp = false; e.reflectT = 0; e.domeT = 0; e.revT = 0; // 에너지 쉴드 · 다크 게이트 · 다크 돔 · 리볼빙 실드까지 파괴
      }
      RT.damage(e, dmg * (1 - (d / (R + 1)) * 0.4), true, att); n++;
      if (e.dead) return;
      e.stunT = Math.max(e.stunT || 0, RT.t + stun); e.tgt = null;
      if (e.kind === 'h') { e.air = true; e.vz = 22; e.x += Math.cos(face) * 25; e.y += Math.sin(face) * 25; }
      else if (e.d.kind !== 'static' && !e.d.mother && !e.d.war) { e.x += Math.cos(face) * 90; e.y += Math.sin(face) * 90; if (e.d.kind === 'ship') e.spd *= 0.2; }
    });
    if (brk) { // 기지·도시 방어막도 뿔에 닿으면 즉시 해제
      let off = 0;
      for (const D of RT.domeList.slice()) if (Math.hypot(D.c.px - x, D.c.py - y) < R + D.R && !RT.friendFac(v.fac, D.n.id)) { if (D.n.domes) D.n.domes[D.pid] = 0; RT.domeOff[D.n.id + ':' + D.pid] = RT.t + 120; RT.fxAdd({ k: 'domex', x: D.c.px, y: D.c.py, z: D.c.elev, r: D.R, yaw: D.tier }); off++; }
      if (off) { RT.domeList = RT.domeList.filter((D) => !RT.domeIsOff(D.n.id, D.pid)); if (G.Net.pushAll) G.Net.pushAll(); say(by, '🦏 드릴 뿔이 방어막 ' + off + '개를 뚫었습니다!', 'good'); }
    }
    if (z < 12000) RT.damageBuildings(x, y, z, dmg * 0.08, R * 0.6);
  });
  RT.fxAdd({ k: 'mhorn', x: Math.round(x), y: Math.round(y), z: Math.round(z), r: Math.round(R), yaw: face });
  if (nSh) say(by, '🦏 방어막 ' + nSh + '개 즉시 파괴 · 마비 ' + stun.toFixed(1) + '초', 'good');
  return n;
};
const hornPt = (v) => P(v, 'horn');
RT.madHorn = function (v, aim, by) {
  if ((v.hornCd || 0) > RT.t) return;
  v.hornCd = RT.t + 0.9; v.hornT = RT.t + 0.5;
  const rpm = v.rpm || 0, h = hornPt(v), face = v.yaw;
  RT.madHornHit(v, h.x, h.y, h.z, 280 + rpm * 50, 120000 * (1 + rpm * 0.8), 1.2 + rpm * 1.3, face, rpm >= 1, by);
};
RT.madCannon = function (v, aim, side) {
  const o = P(v, side), pr0 = RT.projs.length;
  RT.shoot(v, 'w_mcan', o.x, o.y, o.z, aim[0] - o.x, aim[1] - o.y, aim[2] - o.z);
  for (let i = pr0; i < RT.projs.length; i++) { const pr = RT.projs[i]; pr.owner = v; pr.fac = v.fac; pr.grav = 0; pr.dmg = 260000; pr.splash = 380; pr.madC = true; }
  v.canT = RT.t + 0.25;
  RT.fxAdd({ k: 'jx', x: o.x, y: o.y, z: o.z, r: 40 });
};
// 뿔 번개: 뿔 끝 → 조준 지점 주변 적에게 연쇄 (최대 8)
RT.madBolt = function (v, aim, by) {
  if ((v.boltCd || 0) > RT.t) return say(by, '뿔 번개 재충전 ' + Math.ceil(v.boltCd - RT.t) + '초', 'bad');
  v.boltCd = RT.t + 9; v.boltT = RT.t + 1;
  const list = []; hostiles(v, aim[0], aim[1], 900, (e, d) => list.push([e, d])); list.sort((a, b) => a[1] - b[1]);
  let from = P(v, Math.random() < 0.5 ? 'hornL' : 'hornR');
  const tg = list.slice(0, 8).map((q) => q[0]);
  if (!tg.length) { const e = RT.beamEnd(from.x, from.y, from.z, aim[0] - from.x, aim[1] - from.y, aim[2] - from.z, 9000); RT.fxAdd({ k: 'mbolt', x: Math.round(from.x), y: Math.round(from.y), z: Math.round(from.z), r: Math.round(e.x) + ',' + Math.round(e.y) + ',' + Math.round(e.z) }); ctxRun(v, () => RT.juggBlast(e.x, e.y, e.z, 200, 60000, v.driver || v, false)); return; }
  ctxRun(v, () => tg.forEach((e, i) => {
    const ez = e.z + (e.kind === 'v' ? e.d.H * 0.5 : 1);
    RT.fxAdd({ k: 'mbolt', x: Math.round(from.x), y: Math.round(from.y), z: Math.round(from.z), r: Math.round(e.x) + ',' + Math.round(e.y) + ',' + Math.round(ez), yaw: i });
    if (e.sh) { e.sh.hp = 0; e.sh.brokeT = RT.t + 20; } e.shUp = false;
    RT.damage(e, 120000, true, v.driver || v);
    if (!e.dead) { e.stunT = Math.max(e.stunT || 0, RT.t + 4); e.jamT = Math.max(e.jamT || 0, RT.t + 30); e.tgt = null; if (e.d && e.d.kind === 'jet' && e.ai && !e.driver) e.crash = Math.max(e.crash || 0, 5); }
    from = { x: e.x, y: e.y, z: ez };
  }));
  say(by, '⚡ 뿔 번개 — ' + tg.length + '대상 감전 · 마비 4초 · 통신 두절', 'good');
};
RT.madRush = function (v, by, dur, free) {
  if (!free && (v.rushCd || 0) > RT.t) return say(by, '드릴 돌진 재충전 ' + Math.ceil(v.rushCd - RT.t) + '초', 'bad');
  if (!free) v.rushCd = RT.t + 45;
  v.rushT = RT.t + (dur || 15); v.rush0 = RT.t; v.rpm = 3;
  RT.fxAdd({ k: 'roar', x: v.x, y: v.y, z: v.z + v.d.H * 0.6, r: 1500 });
  say(by, '🦏 드릴 돌진! ' + (dur || 15) + '초 — 받는 피해 90% 감소 · 앞을 가로막는 모든 것을 뚫는다 (조준 방향으로 조향)', 'major');
  if (!free) Sim.log('🦏 매드썬더가 돌진을 시작했습니다!', 'major', Sim.alive().map((x) => x.id));
};

// ---------------------------------------------------------------- 숫자키 스킬 12종
RT.MAD = {
  dhorn: { key: '1', name: '다크 혼', desc: '드릴 뿔만 다크 디멘션으로 보내 조준 지점을 꿰뚫음 (방어막 파괴·마비 5초)', cd: 7, fn(v, by) { const [x, y] = aimOf(v), z = gnd(x, y); if (Math.hypot(x - v.x, y - v.y) > 20000) return say(by, '너무 멉니다 (20km 이내)', 'bad'), true; const face = Math.atan2(y - v.y, x - v.x), h = hornPt(v); RT.fxAdd({ k: 'dsm', x: h.x, y: h.y, z: h.z, r: 220, yaw: 11.8 }); RT.fxAdd({ k: 'dsm', x: x - Math.cos(face) * 250, y: y - Math.sin(face) * 250, z: z + 140, r: 260, yaw: 11.8 }); later(v, 0.5, () => { RT.fxAdd({ k: 'mhornx', x, y, z: z + 140, r: 420, yaw: face }); RT.madHornHit(v, x, y, z + 60, 450, 320000 * (1 + (v.rpm || 0) * 0.25), 5, face, true, by); }); } },
  step: { key: '2', name: '다크 스텝', desc: '조준 방향으로 1.5km 암흑 도약', cd: 8, fn(v) { RT.ANC.step.fn(v); } },
  salvo: { key: '3', name: '썬더 캐논 일제사격', desc: '등의 썬더 캐논 16발을 조준 지역에 퍼부음 (한 발이 저거넛 캐논 이상)', cd: 18, fn(v) { const [x, y, z] = aimOf(v); for (let i = 0; i < 16; i++) later(v, i * 0.14, () => RT.madCannon(v, [x + G.rand(-450, 450), y + G.rand(-450, 450), z], i % 2 ? 'canL' : 'canR')); } },
  field: { key: '4', name: '썬더 필드', desc: '8초간 몸 주위 1km에 전기장 — 적 감전·마비, 날아오는 공격 소멸', cd: 25, fn(v) { v.fieldT = RT.t + 8; } },
  revolve: { key: '5', name: '리볼빙 실드', desc: '10초간 정면 실드 — 앞에서 오는 모든 공격(하전입자포 포함)을 막고 실탄은 되돌려 보냄', cd: 30, fn(v) { v.revT = RT.t + 10; } },
  fort: { key: '6', name: '이동 요새', desc: '20초간 다리를 고정 — 받는 피해 70% 감소, 캐논 자동 포격, 주변 아군 회복·보급', cd: 45, fn(v) { v.fortT = RT.t + 20; v.fortP = [v.x, v.y]; RT.fxAdd({ k: 'stomp', x: v.x, y: v.y, z: v.z + 1, r: 900 }); } },
  deploy: { key: '7', name: '부대 출격', desc: '내부 기지에서 병사 16명 · 저거넛 메카 2 · 반중력 함선 2 출격', cd: 60, fn(v, by) { const n = v.fac >= 0 ? G.S.nations[v.fac] : null, h = P(v, 'hatch'), aim = aimOf(v); RT.fxAdd({ k: 'hj', x: h.x, y: h.y, z: h.z, r: 120, yaw: 3 }); for (let i = 0; i < 16; i++) { const x = h.x + G.rand(-120, 120), y = h.y + G.rand(-120, 120); const g = n ? RT.spawnSoldier(n, x, y, {}) : RT.mkHuman('soldier', x, y, v.fac, 'rifle'); g.z = W().ground(x, y); g.front = true; g.objective = { x: aim[0], y: aim[1] }; g.madOf = v; } for (let i = 0; i < 2; i++) { const m = RT.mkVehicle('juggmech', h.x + (i ? 150 : -150), h.y, v.yaw, v.fac, 'aa', n); m.ai = 'mil'; m.objective = { x: aim[0], y: aim[1] }; m.madOf = v; } for (let i = 0; i < 2; i++) { const sh = RT.mkVehicle('gravcorvette', h.x, h.y + (i ? 200 : -200), v.yaw, v.fac, 'aa', n); sh.ai = 'mil'; sh.alt = 300; sh.z = W().surface(h.x, h.y) + 300; sh.objective = { x: aim[0], y: aim[1] }; sh.side = i ? 1 : -1; sh.madOf = v; } say(by, '🪖 내부 기지에서 부대가 출격했습니다 (조준 지점으로 진격)', 'good'); } },
  quake: { key: '8', name: '지진 돌격', desc: '앞으로 내달리며 대지를 내리찍어 1.8km 충격파', cd: 15, fn(v) { const a = v.yaw; v.x = G.clamp(v.x + Math.cos(a) * 300, 500, W().PW - 500); v.y = G.clamp(v.y + Math.sin(a) * 300, 500, W().PH - 500); v.z = W().ground(v.x, v.y); for (const h of RT.humans) if (h.veh === v) { h.x = v.x; h.y = v.y; h.z = v.z; } if (v.pods) RT.podPlace(v); RT.ANC.quake.fn(v); } },
  dome: { key: '9', name: '다크 돔', desc: '6초간 몸 주위를 암흑 차원으로 감싸 날아오는 모든 공격을 삼킴', cd: 28, fn(v) { RT.ANC.dome.fn(v); } },
  roar: { key: '0', name: '썬더 로어', desc: '반경 3km 적 마비·통신 두절, 아군 회복', cd: 35, fn(v) { RT.fxAdd({ k: 'roar', x: v.x, y: v.y, z: v.z + v.d.H * 0.6, r: 3000 }); RT.fxAdd({ k: 'mfield', x: v.x, y: v.y, z: v.z + v.d.H * 0.5, r: 1500 }); hostiles(v, v.x, v.y, 3000, (e) => { e.stunT = Math.max(e.stunT || 0, RT.t + (e.kind === 'h' ? 6 : 3)); e.jamT = Math.max(e.jamT || 0, RT.t + 20); e.tgt = null; if (e.pid) G.Net.notify(e.pid, '⚡ 매드썬더의 포효! 몸이 굳었습니다', 'bad'); }); for (const e of RT.humans.concat(RT.vehicles)) { if (e.dead || e === v || Math.hypot(e.x - v.x, e.y - v.y) > 3000 || !(e.fac === v.fac || (e.fac >= 0 && v.fac >= 0 && Sim.allied(e.fac, v.fac)))) continue; e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.3); } } },
  upper: { key: '-', name: '드릴 어퍼', desc: '회전 뿔을 치켜올려 앞쪽 900m의 적을 하늘로 띄움 (마비 4초)', cd: 14, fn(v, by) { const face = v.yaw; RT.fxAdd({ k: 'mupper', x: v.x + Math.cos(face) * v.d.L * 0.7, y: v.y + Math.sin(face) * v.d.L * 0.7, z: v.z, r: 900, yaw: face }); v.hornT = RT.t + 0.8; let n = 0; ctxRun(v, () => hostiles(v, v.x, v.y, 900 + v.d.L * 0.5, (e) => { if (Math.abs(G.angNorm(Math.atan2(e.y - v.y, e.x - v.x) - face)) > 0.8) return; RT.damage(e, 150000, true, v.driver || v); n++; if (e.dead) return; e.stunT = Math.max(e.stunT || 0, RT.t + 4); if (e.sh) e.sh.hp = 0; e.shUp = false; if (e.kind === 'h') { e.air = true; e.vz = 45; } else if (e.d.kind !== 'static' && !e.d.war && !e.d.mother) { e.z += 180; e.vz = 40; if (e.d.kind === 'ground' || e.d.kind === 'mech') e.air = true; } })); say(by, '🌀 드릴 어퍼 — ' + n + '대상을 띄웠습니다', 'good'); } },
  drush: { key: '=', name: '다크 러쉬', desc: '다크 디멘션으로 조준 지점(8km 이내)에 뛰어들어 그대로 6초 돌진', cd: 35, fn(v, by) { const [x, y] = aimOf(v); const dd = Math.hypot(x - v.x, y - v.y); if (dd > 8000) return say(by, '너무 멉니다 (8km 이내)', 'bad'), true; const face = Math.atan2(y - v.y, x - v.x), R = Math.round(Math.max(v.d.L, v.d.W) * 0.6); const f0 = { x: v.x + Math.cos(face) * v.d.L * 0.6, y: v.y + Math.sin(face) * v.d.L * 0.6 }; RT.fxAdd({ k: 'dsm', x: f0.x, y: f0.y, z: v.z + v.d.H * 0.5, r: R, yaw: 11.2 }); const tx = G.clamp(x - Math.cos(face) * 600, 500, W().PW - 500), ty = G.clamp(y - Math.sin(face) * 600, 500, W().PH - 500); RT.fxAdd({ k: 'dsm', x: tx, y: ty, z: W().ground(tx, ty) + v.d.H * 0.5, r: R, yaw: 11.2 }); v.yaw = face; later(v, 0.7, () => { v.x = tx; v.y = ty; v.z = W().ground(tx, ty); v.vx = v.vy = 0; for (const h of RT.humans) if (h.veh === v) { h.x = tx; h.y = ty; h.z = v.z; } if (v.pods) RT.podPlace(v); RT.madRush(v, by, 6, true); }); } },
};

// ---------------------------------------------------------------- 조작 연결 (데스사우러 처리보다 먼저)
const _dw5 = RT.driveWar;
RT.driveWar = function (p, v, inp, aim) {
  if (!v.d.mad) return _dw5(p, v, inp, aim);
  v.aimPt = aim; v._aimPt = aim;
  if (inp.f1 && (v.eyeCd || 0) < RT.t) { v.eyeCd = RT.t + 0.08; v.eyeT = RT.t + 0.2; for (const s of ['eyeL', 'eyeR']) RT.eyeBeam(v, P(v, s), aim, 4500, 1); }
  const fp = p._mfPrev || [];
  if (inp.f2) RT.madHorn(v, aim, p.id);
  if (inp.f3 && (v.canCd || 0) < RT.t) { v.canCd = RT.t + 0.65; v.canSide = !v.canSide; RT.madCannon(v, aim, v.canSide ? 'canL' : 'canR'); }
  p._mfPrev = [!!inp.f1, !!inp.f2, !!inp.f3]; void fp;
};
const _wsk5 = RT.warSkill;
RT.warSkill = function (v, key, aim, by) {
  if (!v.d.mad) return _wsk5(v, key, aim, by);
  const sk = v.d.skills[key];
  if (sk === 'rpm') { v.rpm = ((v.rpm || 0) + 1) % 4; RT.fxAdd({ k: 'mhorn', x: hornPt(v).x, y: hornPt(v).y, z: hornPt(v).z, r: 60 + v.rpm * 30, yaw: v.yaw }); return say(by, '🦏 드릴 뿔 회전 ' + ['정지', '저속 (방어막 파괴)', '중속', '최고속 — 닿기만 해도 갈아버림'][v.rpm] + ' (' + v.rpm + '/3)', 'info'); }
  if (sk === 'rush') return RT.madRush(v, by);
  if (sk === 'bolt') return RT.madBolt(v, aim || aimOf(v), by);
};
const _aiw5 = RT.aiWar;
RT.aiWar = function (v, t, c, dist) {
  if (!v.d.mad) return _aiw5(v, t, c, dist);
  v.rpm = Math.max(v.rpm || 0, 2);
  const aim = [c.x, c.y, c.z + (c.kind === 'v' ? c.d.H * 0.5 : 1)];
  v.aimPt = aim;
  if (dist < 900) RT.madHorn(v, aim, null);
  if (!(v.rushT > RT.t) && !(v.rushCd > RT.t) && dist > 1200 && dist < 6000 && Math.random() < 0.01) RT.madRush(v, null);
  if (dist < 7000 && !(v.boltCd > RT.t) && Math.random() < 0.02) RT.madBolt(v, aim, null);
  if ((v.canCd || 0) < RT.t && dist < 15000) { v.canCd = RT.t + 1.6; v.canSide = !v.canSide; RT.madCannon(v, aim, v.canSide ? 'canL' : 'canR'); }
  if ((v.eyeCd || 0) < RT.t && dist < 8500) { v.eyeCd = RT.t + 0.15; for (const s of ['eyeL', 'eyeR']) RT.eyeBeam(v, P(v, s), aim, 4500, 1); }
  if (v.hp < v.maxHp * 0.6 && !(v.revT > RT.t) && Math.random() < 0.01) { v.ancCd = v.ancCd || {}; if (!(v.ancCd.revolve > RT.t)) { v.ancCd.revolve = RT.t + 30; v.revT = RT.t + 10; } }
};
const _anc5 = RT.ancSkill;
RT.ancSkill = function (p, a) {
  const h = p._e, v = h && h.veh;
  if (!v || !v.d.mad) return _anc5(p, a);
  const S = RT.MAD[a.sk]; if (!S) return null;
  v.ancCd = v.ancCd || {};
  if ((v.ancCd[a.sk] || 0) > RT.t) return S.name + ' 재사용 대기 ' + Math.ceil(v.ancCd[a.sk] - RT.t) + '초';
  if ((a.sk === 'dhorn' || a.sk === 'drush' || a.sk === 'step') && RT.jamLeft(p)) return '📡 통신 교란 중 — 다크 디멘션 불가';
  if (S.fn(v, p.id) === true) return null;
  v.ancCd[a.sk] = RT.t + S.cd;
  G.Net.notify(p.id, '🦏 ' + S.name, 'info');
  return null;
};
const _cpcR5 = RT.cpcRemote;
RT.cpcRemote = function (p, a) { const h = p._e, v = h && h.veh; if (v && v.d.mad) return '매드썬더에는 하전입자포가 없습니다 (1: 다크 혼으로 원거리 공격)'; return _cpcR5(p, a); };

// ---------------------------------------------------------------- 피해: 약점 코어 ×3 · 그 외 두꺼운 장갑 · 돌진 90% 감소 · 이동 요새 70% 감소 · 리볼빙 실드 정면 차단
const _wcd5 = RT.warCoreDmg;
RT.warCoreDmg = function (v, dmg, att) {
  if (!v.d.mad) return _wcd5(v, dmg, att);
  const C0 = RT._dmgCtx;
  let src = C0 && C0.x !== undefined ? C0 : null;
  if (!src && att && att.x !== undefined && att !== v) src = att.veh || att;
  if (v.revT > RT.t && src && Math.abs(G.angNorm(Math.atan2(src.y - v.y, src.x - v.x) - v.yaw)) < 1.3 && Math.hypot(src.x - v.x, src.y - v.y) > v.d.L * 0.3) {
    if (!(v._revFx > RT.t)) { v._revFx = RT.t + 0.15; const f = { x: v.x + Math.cos(v.yaw) * v.d.L * 0.75, y: v.y + Math.sin(v.yaw) * v.d.L * 0.75 }; RT.fxAdd({ k: 'rfl', x: f.x, y: f.y, z: v.z + v.d.H * 0.5, r: 60 }); }
    return 0;
  }
  const c = G.warCore(v, v.d);
  let core = false;
  if (src) core = Math.hypot(src.x - c.x, src.y - c.y) < c.r + (C0 && C0.jugg ? 40 : 0) && (src.z === undefined || Math.abs(src.z - c.z) < c.r * 1.6);
  let k = core ? 3 : 0.2;
  if (core) { v.coreHitT = RT.t + 0.5; if (!(v._coreFx > RT.t)) { v._coreFx = RT.t + 0.3; RT.fxAdd({ k: 'rfl', x: c.x, y: c.y, z: c.z, r: 40 }); } if (v.driver && v.driver.pid && !(v._coreWarn > RT.t)) { v._coreWarn = RT.t + 3; G.Net.notify(v.driver.pid, '⚠ 등 코어(약점) 피격! 피해 ×3', 'bad'); } }
  if (v.rushT > RT.t) k *= 0.1;
  if (v.fortT > RT.t) k *= 0.3;
  return dmg * k;
};

// ---------------------------------------------------------------- 매 틱
RT.madTick = function (v, dt) {
  const t = RT.t;
  // 돌진: 조준 방향으로 조향하며 질주, 앞의 모든 것을 뚫음
  if (v.rushT > t) {
    const aim = v.aimPt; if (aim) v.yaw += G.clamp(G.angNorm(Math.atan2(aim[1] - v.y, aim[0] - v.x) - v.yaw), -0.6 * dt, 0.6 * dt);
    // 점점 빨라짐: 2초 만에 정격의 3배 → 10배 (시속 2,000km 이상), 멈추지 않고 계속 돌진
    const el = t - (v.rush0 || t), sp = v.d.speed * (3 + 7 * G.clamp(el / 2.5, 0, 1)), nx = G.clamp(v.x + Math.cos(v.yaw) * sp * dt, 600, W().PW - 600), ny = G.clamp(v.y + Math.sin(v.yaw) * sp * dt, 600, W().PH - 600);
    // 지도 끝에 닿으면 멈추지 않고 안쪽으로 크게 선회하며 계속 돌진
    const ex = v.x + Math.cos(v.yaw) * sp * 1.5, ey = v.y + Math.sin(v.yaw) * sp * 1.5;
    if (ex < 1500 || ey < 1500 || ex > W().PW - 1500 || ey > W().PH - 1500) v.yaw += G.clamp(G.angNorm(Math.atan2(W().PH / 2 - v.y, W().PW / 2 - v.x) - v.yaw), -2.5 * dt, 2.5 * dt);
    if (v.z < 12000) { v.x = nx; v.y = ny; v.z = W().ground(nx, ny); } else { v.x = nx; v.y = ny; }
    v.spd = sp; v.rpm = 3;
    for (const h of RT.humans) if (h.veh === v) { h.x = v.x; h.y = v.y; h.z = v.z; }
    if (v.pods) RT.podPlace(v);
    if ((v.rushTk || 0) < t) {
      v.rushTk = t + 0.12;
      const h = hornPt(v);
      RT.madHornHit(v, h.x, h.y, h.z, 420, 200000, 3, v.yaw, true, v.driver && v.driver.pid);
      ctxRun(v, () => hostiles(v, v.x, v.y, v.d.L * 0.55, (e) => { RT.damage(e, 60000, true, v.driver || v); if (!e.dead && e.kind === 'v' && e.d.kind !== 'static' && !e.d.war && !e.d.mother) { const a = Math.atan2(e.y - v.y, e.x - v.x); e.x += Math.cos(a) * 150; e.y += Math.sin(a) * 150; } }));
      if (v.z < 12000) RT.damageBuildings(h.x, h.y, v.z + 50, 80000, 380);
      RT.fxAdd({ k: 'stomp', x: v.x, y: v.y, z: v.z + 1, r: 500 });
    }
  } else if (v.rushT && v.rushT <= t) { v.rushT = 0; v.spd = 0; if (v.driver && v.driver.pid) G.Net.notify(v.driver.pid, '🦏 돌진 종료', 'info'); }
  // 최고속 회전 뿔: 닿기만 해도 갈아버림
  if ((v.rpm || 0) >= 3 && !(v.rushT > t) && (v.grindTk || 0) < t) { v.grindTk = t + 0.4; const h = hornPt(v); ctxRun(v, () => hostiles(v, h.x, h.y, 200, (e) => { if (Math.abs(e.z - h.z) > 300) return; RT.damage(e, 40000, true, v.driver || v); if (e.sh) e.sh.hp = 0; e.shUp = false; })); }
  // 이동 요새: 제자리 고정 · 자동 포격 · 아군 회복·보급
  if (v.fortT > t) {
    if (v.fortP) { v.x = v.fortP[0]; v.y = v.fortP[1]; v.spd = 0; v.vx = v.vy = 0; }
    if ((v.fortTk || 0) < t) {
      v.fortTk = t + 1.1;
      let best = null, bd = 12000; hostiles(v, v.x, v.y, 12000, (e, d) => { if (d < bd && (e.kind === 'v' || d < 3000)) { bd = d; best = e; } });
      if (best) { v.canSide = !v.canSide; RT.madCannon(v, [best.x, best.y, best.z + (best.kind === 'v' ? best.d.H * 0.5 : 1)], v.canSide ? 'canL' : 'canR'); }
      for (const e of RT.humans.concat(RT.vehicles)) {
        if (e.dead || e === v || e.podOf === v || (e.d && e.d.war) || Math.abs(e.x - v.x) > 1500 || Math.abs(e.y - v.y) > 1500 || !(e.fac === v.fac || (e.fac >= 0 && v.fac >= 0 && Sim.allied(e.fac, v.fac)))) continue;
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * (e.kind === 'h' ? 0.05 : 0.025));
        if (e.kind === 'v' && e.rl) e.rl = e.rl.map(() => 0);
      }
      RT.fxAdd({ k: 'mfort', x: v.x, y: v.y, z: v.z + 2, r: 1500 });
    }
  } else if (v.fortP) v.fortP = null;
  // 썬더 필드
  if (v.fieldT > t && (v.fieldTk || 0) < t) {
    v.fieldTk = t + 0.4;
    const R = 1000, cz = v.z + v.d.H * 0.5;
    ctxRun(v, () => hostiles(v, v.x, v.y, R, (e) => { RT.damage(e, 35000, true, v.driver || v); if (!e.dead) { e.stunT = Math.max(e.stunT || 0, t + 1); e.jamT = Math.max(e.jamT || 0, t + 10); } }));
    for (const p of RT.projs) { if (p.dead || p.owner === v || (p.owner && p.owner.podOf === v) || Math.abs(p.x - v.x) > R || Math.abs(p.y - v.y) > R) continue; if (Math.hypot(p.x - v.x, p.y - v.y, p.z - cz) < R && p.owner && hostileTo(v, p.owner.kind ? p.owner : v)) { p.dead = true; if (Math.random() < 0.3) RT.fxAdd({ k: 'mbolt', x: Math.round(v.x), y: Math.round(v.y), z: Math.round(cz), r: Math.round(p.x) + ',' + Math.round(p.y) + ',' + Math.round(p.z), yaw: 9 }); } }
    RT.fxAdd({ k: 'mfield', x: v.x, y: v.y, z: cz, r: R });
  }
  // 리볼빙 실드: 정면 실탄 반사
  if (v.revT > t) RT.reflectProjs(v, v.yaw, v.d.L * 0.95, 1.3, false);
  // 스냅샷 (vehicle[18]): [회전 단계, 돌진, 실드, 요새, 필드, 뿔 공격, 캐논 발사, 번개]
  v.cpcSnap = [v.rpm || 0, v.rushT > t ? 1 : 0, v.revT > t ? 1 : 0, v.fortT > t ? 1 : 0, v.fieldT > t ? 1 : 0, v.hornT > t ? 1 : 0, v.canT > t ? 1 : 0, v.boltT > t ? 1 : 0];
};
const _u5 = RT.update;
RT.update = function (dt) {
  _u5(dt);
  for (const v of RT.vehicles) if (v.d.mad && !v.dead) RT.madTick(v, dt);
};
module.exports = RT;

// ============================================================ 매드썬더 내부: 고대 최강국의 지하 기지 — 잠든 고대 병기
// 처음 들어가면 미로 곳곳에 고대 병기를 '잠든 상태'(행동 정지)로 배치. 적이 다가오거나 공격하면 깨어나 덮친다.
RT.madArsenal = function (v, slot) {
  v.madArsenal = true;
  const R = G.dsiRect(slot), M = G.madMaze(slot), n = v.fac >= 0 ? G.S.nations[v.fac] : null;
  const cells = []; for (let i = 0; i < M.nx; i++) for (let j = 0; j < M.ny; j++) if (M.dist[i][j] >= 4 && !(i === M.far[0] && j === M.far[1])) cells.push([i, j]);
  // 깊은 곳일수록 강한 병기
  cells.sort((a, b) => M.dist[a[0]][a[1]] - M.dist[b[0]][b[1]]);
  const pick = (lo, hi) => { const a = cells[Math.floor(G.rand(lo, hi) * (cells.length - 1))]; const c = M.cc(a[0], a[1]); return { x: c.x + G.rand(-60, 60), y: c.y + G.rand(-60, 60) }; };
  const sleepV = (vt, lo, hi, f) => { const p = pick(lo, hi); const o = RT.mkVehicle(vt, p.x, p.y, G.rand(0, 6.28), v.fac, 'aa', n); o.z = R.z; o.dsiOf = v; o.keep = true; o.ai = 'mil'; o.sleep = true; o.stunT = 1e12; o.madOrig = true; if (f) f(o); return o; };
  for (let k = 0; k < 8; k++) sleepV('gravtank', 0, 0.5);
  for (let k = 0; k < 6; k++) sleepV('warmech', 0.2, 0.8);
  for (let k = 0; k < 4; k++) sleepV('gravmech', 0.4, 0.95);
  for (let k = 0; k < 5; k++) sleepV('juggmech', 0.55, 1);
  for (let k = 0; k < 3; k++) sleepV('gravcorvette', 0.3, 1, (o) => { o.alt = 180; o.z = R.z + 220; });
  for (let k = 0; k < 10; k++) sleepV('bturret', 0.1, 1, (o) => { o.ai = 'static'; o.weapons = ['bt_rail']; o.cd = [0]; o.mag = [G.WEAPONS.bt_rail.mag]; o.rl = [0]; o.hp = o.maxHp = 25000; });
  for (let k = 0; k < 26; k++) {
    const p = pick(0, 1); if (RT.amsSolid(p.x, p.y, R.z + 1, 2)) continue;
    const g = n ? RT.spawnSoldier(n, p.x, p.y, {}) : RT.mkHuman('soldier', p.x, p.y, v.fac, 'rifle');
    g.weapon = 'plasma'; g.z = R.z; g.dsiOf = v; g.front = true; g.speed = 4.5; g.hp = g.maxHp = 400; g.sleep = true; g.stunT = 1e12;
  }
};
RT.madWake = function (v, ins) {
  if (!ins.length) return;
  const hostile = ins.filter((p) => RT.hostile(v.driver || v, p._e));
  if (!hostile.length) return;
  const woke = [];
  const wake = (o) => { o.sleep = false; o.stunT = 0; const t = hostile[0]._e; o.objective = { x: t.x, y: t.y }; if (o.kind === 'h') o.hunter = t; woke.push(o); RT.fxAdd({ k: 'hj', x: o.x, y: o.y, z: o.z + 10, r: o.kind === 'h' ? 6 : 40, yaw: 3 }); };
  const sl = RT.vehicles.filter((o) => o.dsiOf === v && o.sleep && !o.dead).concat(RT.humans.filter((h) => h.dsiOf === v && h.sleep && !h.dead));
  for (const o of sl) {
    const near = hostile.some((p) => Math.hypot(p._e.x - o.x, p._e.y - o.y) < (o.kind === 'h' ? 160 : 320));
    if (near || o.hp < o.maxHp) wake(o);
  }
  // 연쇄 각성: 깨어난 병기 주변의 잠든 병기도 눈을 뜸
  for (const w of woke.slice()) for (const o of sl) if (o.sleep && Math.hypot(o.x - w.x, o.y - w.y) < 240) wake(o);
  if (woke.length && !(v.madWakeMsg > RT.t)) {
    v.madWakeMsg = RT.t + 6;
    const vs = woke.filter((o) => o.kind !== 'h').map((o) => o.d.name), hs = woke.length - vs.length;
    for (const p of hostile) G.Net.notify(p.id, '⚠ 잠들어 있던 고대 병기가 깨어났다! ' + (vs.length ? [...new Set(vs)].join('·') + ' ' + vs.length + '기' : '') + (hs ? ' · 고대 수비병 ' + hs + '명' : ''), 'war');
  }
};
