'use strict';
// 고대병기: 데스사우러 — 하전입자포(하전입자팬 흡수 → 7초 조준 추적 빔) · 눈 레이저 · 멸망의 빛 · 다크 디멘션 꼬리치기/원거리 포격
const RT = G.RT;
const W = () => G.World;
const Sim = G.Sim;

const hostileTo = (v, e) => { const att = v.driver || v; return RT.hostile(att, e) || (e.kind === 'v' && !e.driver && !e.ai && e.fac !== v.fac && e.fac !== null); };
// 광선 끝점: 지형·건물에 닿는 곳 (최대 26km)
RT.beamEnd = function (sx, sy, sz, dx, dy, dz, max) {
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  const Wd = W();
  for (let t = 30; t < (max || 26000); t += 25) {
    const x = sx + dx * t, y = sy + dy * t, z = sz + dz * t;
    if (x < 0 || y < 0 || x > Wd.PW || y > Wd.PH) return { x: G.clamp(x, 0, Wd.PW), y: G.clamp(y, 0, Wd.PH), z };
    if (z < 12000 && (z <= Wd.ground(x, y) || Wd.blocked3(x, y, z))) return { x, y, z: Math.max(z, Wd.ground(x, y)) };
    if (z > 12000 && RT.amsWall && RT.amsWall(x, y, z)) return { x, y, z };
  }
  return { x: sx + dx * (max || 26000), y: sy + dy * (max || 26000), z: sz + dz * (max || 26000) };
};
// 광선 선분 주변 피해
RT.beamSweep = function (v, s, e, rad, dmg) {
  const dx = e.x - s.x, dy = e.y - s.y, dz = e.z - s.z, L2 = dx * dx + dy * dy + dz * dz || 1;
  const near = (o) => { const t = G.clamp(((o.x - s.x) * dx + (o.y - s.y) * dy + (o.z - s.z) * dz) / L2, 0, 1); return Math.hypot(o.x - (s.x + dx * t), o.y - (s.y + dy * t), o.z - (s.z + dz * t)); };
  const att = v.driver || v;
  for (const o of RT.vehicles) { if (o === v || o.dead || o.podOf === v || o.sat !== undefined) continue; if (near(o) < rad + Math.max(o.d.L, o.d.W) * 0.4 && hostileTo(v, o)) RT.damage(o, dmg, true, att); }
  for (const h of RT.humans) { if (h.dead || h.veh || h === v.driver) continue; if (near(h) < rad && (hostileTo(v, h) || h.role === 'civ')) RT.damage(h, dmg, true, att); }
};
const ctxRun = (v, f) => { const c0 = RT._dmgCtx; RT._dmgCtx = { msFac: v.fac }; try { return f(); } finally { RT._dmgCtx = c0; } };

// ---------------------------------------------------------------- 하전입자포
RT.cpcStart = function (v, by, dark) {
  if (v.cpc || v.doom) return by && G.Net.notify(by, '이미 포격 중입니다', 'bad');
  if ((v.cpcCd || 0) > RT.t) return by && G.Net.notify(by, '하전입자포 재충전 ' + Math.ceil(v.cpcCd - RT.t) + '초', 'bad');
  v.cpc = { ph: 1, t: RT.t + 3.2, by, dark: dark || null, n: 0, tick: 0 };
  RT.fxAdd({ k: 'cpcc', x: v.x, y: v.y, z: v.z + v.d.H * 0.6, r: 2500, yaw: v.id });
  if (by) G.Net.notify(by, '⚡ 하전입자팬 가동 — 주변의 공격·에너지·통신·방어막을 흡수하는 중... (3초 후 하전입자포 7초 발사, 조준을 움직이면 빔이 따라감)' + (dark ? ' · 🌑 다크 디멘션 원거리 포격' : ''), 'major');
};
RT.cpcTick = function (v, dt) {
  const C = v.cpc;
  const fan = G.saurerPt(v, v.d, 'fan');
  v.stunT = Math.max(v.stunT || 0, RT.t + 0.12); // 포격 중엔 제자리
  if (C.ph === 1) {
    // 하전입자팬: 투사체 흡수
    for (const p of RT.projs) { if (p.dead || !p.owner || p.owner === v || p.owner.podOf === v || Math.abs(p.x - fan.x) > 2500 || Math.abs(p.y - fan.y) > 2500) continue; if (Math.hypot(p.x - fan.x, p.y - fan.y, p.z - fan.z) > 2500 || !hostileTo(v, p.owner.kind ? p.owner : v)) continue; p.dead = true; C.n++; if (Math.random() < 0.3) RT.fxAdd({ k: 'abs', x: p.x, y: p.y, z: p.z, r: Math.round(fan.x), yaw: Math.round(fan.y) }); }
    if ((C.tick || 0) < RT.t) {
      C.tick = RT.t + 0.5;
      // 방어막 파괴 · 통신 흡수 · 기지 돔 흡수
      for (const e of RT.humans.concat(RT.vehicles)) {
        if (e.dead || e === v || e.podOf === v || (e.kind === 'h' && e.veh) || Math.abs(e.x - v.x) > 3000 || Math.abs(e.y - v.y) > 3000 || !hostileTo(v, e)) continue;
        if (Math.hypot(e.x - v.x, e.y - v.y) > 3000) continue;
        if (e.sh && e.sh.hp > 0) { e.sh.hp = 0; e.sh.brokeT = RT.t + 30; RT.fxAdd({ k: 'shx', x: e.x, y: e.y, z: e.z + 2, r: 4, yaw: e.sh.tier }); }
        e.shUp = false; e.jamT = Math.max(e.jamT || 0, RT.t + 40);
      }
      let off = 0;
      for (const D of RT.domeList.slice()) if (Math.hypot(D.c.px - v.x, D.c.py - v.y) < 3000 + D.R && !RT.friendFac(v.fac, D.n.id)) { if (D.n.domes) D.n.domes[D.pid] = 0; RT.domeOff[D.n.id + ':' + D.pid] = RT.t + 180; RT.fxAdd({ k: 'domex', x: D.c.px, y: D.c.py, z: D.c.elev, r: D.R, yaw: D.tier }); off++; }
      if (off) { RT.domeList = RT.domeList.filter((D) => !RT.domeIsOff(D.n.id, D.pid)); if (G.Net.pushAll) G.Net.pushAll(); }
      RT.fxAdd({ k: 'cpcc', x: v.x, y: v.y, z: v.z + v.d.H * 0.6, r: 2500, yaw: v.id });
    }
    if (RT.t >= C.t) {
      C.ph = 2; C.t = RT.t + 7; C.tick = 0; C.ptick = 0;
      C.aim0 = (v.aimPt || [v.x + Math.cos(v.yaw) * 5000, v.y + Math.sin(v.yaw) * 5000, v.z]).slice();
      const pw = 1 + Math.min(1, C.n / 40) * 0.3; C.pw = pw;
      if (C.by) G.Net.notify(C.by, '💥 하전입자포 발사! (흡수 ' + C.n + '발 → 위력 ×' + pw.toFixed(2) + ')', 'major');
      Sim.log('🦖 데스사우러가 하전입자포를 발사했습니다!', 'major', Sim.alive().map((x) => x.id));
    }
    v.cpcSnap = [1, Math.round(fan.x), Math.round(fan.y), Math.round(fan.z), 0, 0, 0];
    return;
  }
  // 발사: 조준점을 따라 방향이 바뀜
  const aim = v.aimPt || C.aim0;
  let s, dir;
  if (C.dark) {
    const tx = C.dark.x + (aim[0] - C.aim0[0]), ty = C.dark.y + (aim[1] - C.aim0[1]);
    s = { x: C.dark.x - 1500, y: C.dark.y, z: W().surface(C.dark.x, C.dark.y) + 1600 };
    dir = [tx - s.x, ty - s.y, W().surface(tx, ty) - s.z];
  } else {
    s = G.saurerPt(v, v.d, 'mouth');
    // 몸이 조준 방향으로 천천히 회전, 빔은 정면 ±75° 안에서만
    let ay = Math.atan2(aim[1] - v.y, aim[0] - v.x); const dy0 = G.angNorm(ay - v.yaw);
    v.yaw += G.clamp(dy0, -0.35 * dt, 0.35 * dt);
    ay = v.yaw + G.clamp(G.angNorm(ay - v.yaw), -1.3, 1.3);
    const hd = Math.max(300, Math.hypot(aim[0] - s.x, aim[1] - s.y));
    dir = [Math.cos(ay) * hd, Math.sin(ay) * hd, aim[2] - s.z];
  }
  const e = RT.beamEnd(s.x, s.y, s.z, dir[0], dir[1], dir[2]);
  v.cpcSnap = [C.dark ? 4 : 2, Math.round(s.x), Math.round(s.y), Math.round(s.z), Math.round(e.x), Math.round(e.y), Math.round(e.z)];
  if (RT.t >= (C.tick || 0)) {
    C.tick = RT.t + 0.2;
    ctxRun(v, () => {
      RT.juggBlast(e.x, e.y, e.z, 420, 380000 * C.pw, v.driver || v, false);
      RT.beamSweep(v, s, e, 70, 90000 * C.pw);
    });
    RT.fxAdd({ k: 'cpch', x: e.x, y: e.y, z: e.z, r: 420 });
  }
  if (RT.t >= (C.ptick || 0) && e.z < 12000) {
    C.ptick = RT.t + 1;
    const pr = G.S.provinces[W().provAt(e.x, e.y)];
    if (pr && !(pr.owner >= 0 && RT.friendFac(v.fac, pr.owner))) { pr.pop = Math.max(10, pr.pop * 0.88); pr.infra = Math.max(0.5, pr.infra - 0.25); if (pr.owner >= 0) { pr.control -= 12; if (pr.control <= 0 && v.fac >= 0 && Sim.atWar(v.fac, pr.owner)) Sim.transfer(pr, v.fac, 'war'); } }
  }
  if (RT.t >= C.t) { v.cpc = null; v.cpcSnap = null; v.cpcCd = RT.t + 40; }
};
// ---------------------------------------------------------------- 멸망의 빛 (가슴 코어 노출 → 붉은 빛)
RT.doomStart = function (v, by) {
  if (v.cpc || v.doom) return by && G.Net.notify(by, '이미 포격 중입니다', 'bad');
  if ((v.doomCd || 0) > RT.t) return by && G.Net.notify(by, '멸망의 빛 재충전 ' + Math.ceil(v.doomCd - RT.t) + '초', 'bad');
  v.doom = { ph: 1, t: RT.t + 1.5, by }; v.coreOpenT = RT.t + 10;
  const c = G.warCore(v, v.d); RT.fxAdd({ k: 'doomc', x: c.x, y: c.y, z: c.z, r: c.r });
  if (by) G.Net.notify(by, '🔴 가슴 코어 개방 — 멸망의 빛 충전 (코어 노출 10초: 이 동안 코어가 약점 ×4)', 'major');
};
RT.doomTick = function (v) {
  const D = v.doom, c = G.warCore(v, v.d);
  v.stunT = Math.max(v.stunT || 0, RT.t + 0.12);
  if (D.ph === 1) { v.cpcSnap = [5, Math.round(c.x), Math.round(c.y), Math.round(c.z), 0, 0, 0]; if (RT.t >= D.t) { D.ph = 2; D.t = RT.t + 3; D.tick = 0; } return; }
  const aim = v.aimPt || [v.x + Math.cos(v.yaw) * 4000, v.y + Math.sin(v.yaw) * 4000, v.z];
  let ay = Math.atan2(aim[1] - v.y, aim[0] - v.x); v.yaw += G.clamp(G.angNorm(ay - v.yaw), -0.35 / 30, 0.35 / 30); ay = v.yaw + G.clamp(G.angNorm(ay - v.yaw), -1.3, 1.3);
  const hd = Math.max(300, Math.hypot(aim[0] - c.x, aim[1] - c.y));
  const e = RT.beamEnd(c.x, c.y, c.z, Math.cos(ay) * hd, Math.sin(ay) * hd, aim[2] - c.z, 18000);
  v.cpcSnap = [3, Math.round(c.x), Math.round(c.y), Math.round(c.z), Math.round(e.x), Math.round(e.y), Math.round(e.z)];
  if (RT.t >= (D.tick || 0)) {
    D.tick = RT.t + 0.25;
    ctxRun(v, () => { RT.juggBlast(e.x, e.y, e.z, 650, 600000, v.driver || v, false); RT.beamSweep(v, c, e, 120, 150000); });
    RT.fxAdd({ k: 'doomx', x: e.x, y: e.y, z: e.z, r: 650 });
  }
  if (RT.t >= D.t) { v.doom = null; v.cpcSnap = null; v.doomCd = RT.t + 50; }
};
// ---------------------------------------------------------------- 다크 디멘션 꼬리치기 (꼬리만 적 앞으로)
RT.darkTail = function (v, aim, by) {
  if ((v.dtCd || 0) > RT.t) return by && G.Net.notify(by, '다크 꼬리치기 재충전 ' + Math.ceil(v.dtCd - RT.t) + '초', 'bad');
  const x = aim ? aim[0] : v.x + Math.cos(v.yaw) * 3000, y = aim ? aim[1] : v.y + Math.sin(v.yaw) * 3000;
  if (Math.hypot(x - v.x, y - v.y) > 20000) return by && G.Net.notify(by, '너무 멉니다 (20km 이내)', 'bad');
  v.dtCd = RT.t + 8;
  const gz = W().surface(x, y), yaw = Math.atan2(y - v.y, x - v.x);
  RT.fxAdd({ k: 'dsm', x, y, z: gz + 200, r: 350, yaw: 0 });
  const tp = G.saurerPt(v, v.d, 'tail'); RT.fxAdd({ k: 'dsm', x: tp.x, y: tp.y, z: tp.z, r: 250, yaw: 0 });
  v.dtPend = { x, y, z: gz, t: RT.t + 0.6, yaw };
  if (by) G.Net.notify(by, '🌑 꼬리를 다크 디멘션으로 보냅니다!', 'info');
};
RT.darkTailTick = function (v) {
  const P0 = v.dtPend; if (!P0 || RT.t < P0.t) return;
  v.dtPend = null;
  RT.fxAdd({ k: 'dtail', x: P0.x, y: P0.y, z: P0.z, r: 500, yaw: P0.yaw });
  const att = v.driver || v;
  ctxRun(v, () => {
    for (const e of RT.humans.concat(RT.vehicles)) {
      if (e.dead || e === v || e.podOf === v || (e.kind === 'h' && e.veh) || e.sat !== undefined) continue;
      const d = Math.hypot(e.x - P0.x, e.y - P0.y) - (e.kind === 'v' ? Math.max(e.d.L, e.d.W) * 0.4 : 0);
      if (d > 500 || Math.abs(e.z - P0.z) > 400 || !(hostileTo(v, e) || e.role === 'civ')) continue;
      RT.damage(e, 260000 * (1 - Math.max(0, d) / 650), true, att);
      if (!e.dead && e.kind === 'h') { e.air = true; e.vz = 30; }
      if (!e.dead && e.kind === 'v' && e.d.kind !== 'static' && !e.d.mother && !e.d.war) { const a = Math.atan2(e.y - P0.y, e.x - P0.x); e.x += Math.cos(a) * 120; e.y += Math.sin(a) * 120; }
    }
    if (P0.z < 12000) RT.damageBuildings(P0.x, P0.y, P0.z, 60000, 350);
  });
};
// ---------------------------------------------------------------- 조작 연결
const _dw = RT.driveWar;
RT.driveWar = function (p, v, inp, aim) {
  if (!v.d.ancient) return _dw(p, v, inp, aim);
  v.aimPt = aim; v._aimPt = aim;
  // 좌클릭: 눈 레이저 (누르고 있기)
  if (inp.f1 && !v.cpc && !v.doom && (v.eyeCd || 0) < RT.t) {
    v.eyeCd = RT.t + 0.08; v.eyeT = RT.t + 0.2;
    for (const side of ['eyeL', 'eyeR']) { const o = G.saurerPt(v, v.d, side); RT.shoot(v, 'w_eye2', o.x, o.y, o.z, aim[0] - o.x, aim[1] - o.y, aim[2] - o.z); }
  }
  const fp = p._mfPrev || [];
  if (inp.f2 && !fp[1]) RT.warMelee(v, 'claw', aim, p.id);
  if (inp.f3 && !fp[2]) RT.warSkill(v, 'c0', aim, p.id);
  p._mfPrev = [!!inp.f1, !!inp.f2, !!inp.f3];
};
const _wsk = RT.warSkill;
RT.warSkill = function (v, key, aim, by) {
  if (!v.d.ancient) return _wsk(v, key, aim, by);
  const sk = key === 'c0' ? 'tailsweep' : v.d.skills[key];
  if (sk === 'cpc') return RT.cpcStart(v, by, null);
  if (sk === 'doom') return RT.doomStart(v, by);
  if (sk === 'darktail') return RT.darkTail(v, aim || v.aimPt, by);
  return _wsk(v, key === 'c0' ? 'tailsweep' : key, aim, by);
};
const _aiw = RT.aiWar;
RT.aiWar = function (v, t, c, dist) {
  if (!v.d.ancient) return _aiw(v, t, c, dist);
  if (v.cpc || v.doom) return;
  if (dist < 900) { RT.warMelee(v, 'claw', [c.x, c.y, c.z], null); return; }
  if (dist > 2500 && !(v.cpcCd > RT.t) && Math.random() < 0.02) return RT.cpcStart(v, null, null);
  if (dist < 6000 && Math.random() < 0.01) return RT.darkTail(v, [c.x, c.y, c.z], null);
  if ((v.eyeCd || 0) < RT.t) { v.eyeCd = RT.t + 0.15; for (const side of ['eyeL', 'eyeR']) { const o = G.saurerPt(v, v.d, side); RT.shoot(v, 'w_eye2', o.x, o.y, o.z, c.x - o.x, c.y - o.y, c.z - o.z); } }
};
// 원거리 하전입자포 (다크 디멘션 앞에 쏴서 먼 곳으로)
RT.cpcRemote = function (p, a) {
  const h = p._e, v = h && h.veh;
  if (!v || !v.d.ancient) return '데스사우러 조종석에서만 사용할 수 있습니다.';
  if (RT.jamLeft(p)) return '📡 통신 교란 중';
  RT.cpcStart(v, p.id, { x: G.clamp(+a.x, 200, W().PW - 200), y: G.clamp(+a.y, 200, W().PH - 200) });
  if (v.cpc) { RT.fxAdd({ k: 'dsm', x: v.cpc.dark.x - 1500, y: v.cpc.dark.y, z: W().surface(v.cpc.dark.x, v.cpc.dark.y) + 1600, r: 300, yaw: 0 }); const m = G.saurerPt(v, v.d, 'mouth'); RT.fxAdd({ k: 'dsm', x: m.x + Math.cos(v.yaw) * 120, y: m.y + Math.sin(v.yaw) * 120, z: m.z, r: 200, yaw: 0 }); }
  return null;
};
RT.warGateMode = function (p) {
  const h = p._e, v = h && h.veh; if (!v || !v.d.war) return '워 메카에서만';
  v.gateMode = v.gateMode === 'flow' ? 'reflect' : 'flow';
  G.Net.notify(p.id, '🌑 다크 게이트: ' + (v.gateMode === 'flow' ? '흘려보내기 (적 공격을 다크 디멘션으로 삼킴)' : '반사 (쏜 쪽으로 되돌림)') + ' — L로 개방', 'info');
  return null;
};
const _u4 = RT.update;
RT.update = function (dt) {
  _u4(dt);
  for (const v of RT.vehicles) {
    if (!v.d.ancient || v.dead) continue;
    if (v.cpc) RT.cpcTick(v, dt); else if (v.doom) RT.doomTick(v);
    if (v.dtPend) RT.darkTailTick(v);
  }
};
module.exports = RT;
