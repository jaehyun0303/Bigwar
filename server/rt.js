'use strict';
// 서버 권위 실시간 3D 시뮬레이션. 좌표: x(동), y(남), z(고도) [m]
const THREE = require('./math.js');
const RT = (G.RT = { humans: [], vehicles: [], projs: [], fx: [], pickups: [], noise: [], t: 0, idc: 1 });
const W = () => G.World;
const Sim = G.Sim;
const P = G.P;
const V3 = THREE.Vector3, Q = THREE.Quaternion;
const AX = new V3(1, 0, 0), AY = new V3(0, 1, 0), AZ = new V3(0, 0, 1);
const GRAV = 9.81;
const turnTo = (cur, target, rate, dt) => cur + G.clamp(G.angNorm(target - cur), -rate * dt, rate * dt);

// ------------------------------------------------------------ 생성
RT.mkHuman = function (role, x, y, fac, weapon) {
  const W0 = G.WEAPONS[weapon || 'pistol'];
  const h = { id: RT.idc++, kind: 'h', role, x, y, z: W().ground(x, y), r: 0.4, yaw: Math.random() * 6.28, pitch: 0, hp: 100, maxHp: 100, fac, weapon: weapon || 'pistol', mag: W0.mag, rl: 0, cd: Math.random() * 0.5, veh: null, speed: role === 'civ' ? 1.5 : 3.6, goal: null, tgt: null, tgtT: Math.random(), side: Math.random() < 0.5 ? 1 : -1, stuck: 0, pside: false, runT: 0, moving: 0 };
  RT.humans.push(h);
  return h;
};
RT.mkVehicle = function (vt, x, y, yaw, fac, lo, nation) {
  const d = G.VEHICLES[vt];
  const weapons = G.loadoutFor(vt, lo || 'aa', nation);
  const v = { id: RT.idc++, kind: 'v', vt, d, x, y, z: W().surface(x, y), yaw: yaw || 0, pitch: 0, roll: 0, spd: 0, vx: 0, vy: 0, vz: 0, hp: d.hp, maxHp: d.hp, fac: fac === undefined ? null : fac, driver: null, ai: null, turret: yaw || 0, gunPitch: 0, weapons, cd: weapons.map(() => 0), mag: weapons.map((w) => G.WEAPONS[w].mag), rl: weapons.map(() => 0), pside: false, crash: 0, stuckT: 0, revT: 0, tgtT: 0, runHit: {}, thr: 0, color: Math.floor(Math.random() * 8), in: {} };
  if (d.kind === 'jet') { v.q = new Q(); RT.setEuler(v); }
  RT.vehicles.push(v);
  return v;
};
RT.fxAdd = (o) => { o.tm = RT.t; RT.fx.push(o); };
RT.setEuler = function (v) {
  // 게임 yaw(동→남) → three: Y축 -yaw, 이후 로컬 Z(피치), 로컬 X(롤)
  const qy = new Q().setFromAxisAngle(AY, -v.yaw), qp = new Q().setFromAxisAngle(AZ, v.pitch), qr = new Q().setFromAxisAngle(AX, v.roll);
  v.q.copy(qy).multiply(qp).multiply(qr);
};
RT.fromQuat = function (v) {
  const f = AX.clone().applyQuaternion(v.q), r = AZ.clone().applyQuaternion(v.q);
  v.yaw = Math.atan2(f.z, f.x); v.pitch = Math.asin(G.clamp(f.y, -1, 1)); v.roll = Math.asin(G.clamp(-r.y, -1, 1));
  return { f, r };
};

// ------------------------------------------------------------ 적대
RT.playerOf = (e) => (e.pid ? G.S.players[e.pid] : e.driver && e.driver.pid ? G.S.players[e.driver.pid] : e.owner ? RT.playerOf(e.owner) : null);
RT.playerHostile = function (p, f) {
  if (f === -9 || f === -7) return true;
  if (f === null || f === undefined || f < 0) return false;
  if (p.nation >= 0 && Sim.atWar(p.nation, f)) return true;
  if (p.nation === f) return (p.wanted[f] || 0) >= 30;
  return (p.wanted[f] || 0) >= 10;
};
RT.hostile = function (a, b) {
  if (a === b || a.role === 'civ' || b.role === 'civ') return false;
  if (a.fac === null || b.fac === null) return false;
  const pa = a.pid ? G.S.players[a.pid] : a.driver && a.driver.pid ? G.S.players[a.driver.pid] : null;
  const pb = b.pid ? G.S.players[b.pid] : b.driver && b.driver.pid ? G.S.players[b.driver.pid] : null;
  if (pa && pb) {
    if (pa.nation >= 0 && pa.nation === pb.nation) return false;
    return (pa.nation >= 0 && pb.nation >= 0 && Sim.atWar(pa.nation, pb.nation)) || (pa.pvp && pb.pvp);
  }
  if (a.fac === -9 || b.fac === -9 || a.fac === -7 || b.fac === -7) return a.fac !== b.fac;
  if (pa) return RT.playerHostile(pa, b.fac);
  if (pb) return RT.playerHostile(pb, a.fac);
  return Sim.atWar(a.fac, b.fac);
};
const isAir = (e) => e.kind === 'v' && e.d.kind !== 'ground' && e.z - (e.z > 20000 ? RT.floorAt(e.x, e.y, e.z) : W().surface(e.x, e.y)) > 15;
// 함선은 길쭉하므로 기준점(ref)에 가장 가까운 선체 축 위의 점을 중심으로 사용
const shipPt = (e, ref) => {
  const d = e.d, cx = Math.cos(e.yaw), cy = Math.sin(e.yaw), half = d.L * 0.45;
  const t = ref ? G.clamp((ref.x - e.x) * cx + (ref.y - e.y) * cy, -half, half) : 0;
  return { x: e.x + cx * t, y: e.y + cy * t, z: e.z + d.H * 0.25, r: Math.max(2, d.W * 0.6) };
};
const center = (e, ref) => (e.kind === 'v' && e.d.kind === 'ship' ? shipPt(e, ref) : e.kind === 'h' ? { x: e.x, y: e.y, z: e.z + 0.9, r: 0.55 } : { x: e.x, y: e.y, z: e.z + (e.d.kind === 'ground' || e.d.kind === 'mech' || e.d.kind === 'static' ? e.d.H / 2 : 0), r: e.d.kind === 'jet' ? e.d.L * 0.45 : e.d.kind === 'heli' ? e.d.L * 0.35 : Math.max(e.d.L, e.d.W) * 0.42 });

// ------------------------------------------------------------ 사격
RT.shoot = function (src, wkey, ox, oy, oz, dx, dy, dz, aimTarget) {
  const W0 = G.WEAPONS[wkey], n = W0.pellets || 1, kind = W0.proj || 'bullet';
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  const inherit = src.kind === 'v' && src.d.kind !== 'ground' ? src.vel || { x: 0, y: 0, z: 0 } : { x: 0, y: 0, z: 0 };
  for (let i = 0; i < n; i++) {
    const s = W0.spread * (src.ads ? 0.35 : 1);
    let ex = dx + (Math.random() - 0.5) * 2 * s, ey = dy + (Math.random() - 0.5) * 2 * s, ez = dz + (Math.random() - 0.5) * 2 * s;
    const el = Math.hypot(ex, ey, ez); ex /= el; ey /= el; ez /= el;
    const sp = kind === 'bomb' ? 0 : W0.speed;
    const p = { kind, x: ox, y: oy, z: oz, vx: ex * sp + inherit.x, vy: ey * sp + inherit.y, vz: ez * sp + inherit.z, dmg: W0.dmg, splash: W0.splash || 0, anti: !!W0.anti, life: kind === 'bomb' ? 30 : (W0.range / Math.max(1, W0.speed)) * 1.15, owner: src, fac: src.fac, pside: src.pside, aa: !!W0.airHit, homing: W0.homing, grav: kind === 'missile' || kind === 'laser' || kind === 'torpedo' || kind === 'energy' || kind === 'jugg' ? 0 : kind === 'rocket' ? 0.25 : kind === 'plasma' || kind === 'grav' ? 0.1 : 1, gravity: !!W0.gravity, id: RT.idc++ };
    if (W0.homing) p.target = aimTarget || RT.seek(p, W0.homing, 3000);
    if (W0.nuke) p.mnuke = true;
    if (W0.asroc) p.asroc = true;
    if (W0.dc) { p.dc = true; p.underwater = true; p.grav = 1; p.life = 60; p.vx = dx * 6; p.vy = dy * 6; p.vz = 2; const sub = RT.vehicles.filter((o) => !o.dead && o.d.sub && src.fac !== o.fac && Math.hypot(o.x - ox, o.y - oy) < 600).sort((a, b) => Math.hypot(a.x - ox, a.y - oy) - Math.hypot(b.x - ox, b.y - oy))[0]; p.dcDepth = sub ? sub.z : -60; }
    if (oz < -1) p.underwater = true;
    if (kind === 'torpedo') { p.underwater = true; p.grav = 0; }
    if (W0.arc && src._aimPt) {
      const ap = src._aimPt, sx = ap[0] + G.rand(-1, 1) * (W0.splash || 0) * 0.6, sy = ap[1] + G.rand(-1, 1) * (W0.splash || 0) * 0.6;
      p.tpoint = { x: sx, y: sy, z: ap[2] > 20000 ? ap[2] : W().surface(sx, sy) + 1 }; p.grav = 0; p.life = 120; p.turn = W0.low ? 1.2 : 0.9;
      const dist = Math.hypot(sx - ox, sy - oy);
      p.climbT = W0.low ? 0.8 : Math.min(6, 1 + dist / 4000);
      const up = W0.low ? 0.25 : 0.95, hz = Math.sqrt(1 - up * up), hl = Math.hypot(sx - ox, sy - oy) || 1;
      p.vx = ((sx - ox) / hl) * hz * W0.speed; p.vy = ((sy - oy) / hl) * hz * W0.speed; p.vz = up * W0.speed;
      if (W0.low) p.cruise = W().surface(ox, oy) + 60;
    }
    RT.projs.push(p);
  }
  RT.noise.push({ x: ox, y: oy, t: RT.t });
};
RT.seek = function (p, mode, range) {
  let best = null, bd = range;
  const hd = Math.hypot(p.vx, p.vy, p.vz) || 1;
  const pool = mode === 'naval' ? RT.vehicles.filter((v) => !v.dead && v.d.kind === 'ship' && !v.d.mother && (v.driver || v.ai)) : mode === 'any' ? RT.vehicles.filter((v) => !v.dead && (v.driver || v.ai) && v.sat === undefined).concat(RT.humans.filter((h) => !h.dead && !h.veh)) : mode === 'ship' ? RT.vehicles.filter((v) => !v.dead && v.d.kind === 'ship' && (v.driver || v.ai)) : mode === 'air' ? RT.vehicles.filter((v) => !v.dead && isAir(v)) : RT.vehicles.filter((v) => !v.dead && !isAir(v) && (v.driver || v.ai)).concat(RT.humans.filter((h) => !h.dead && !h.veh));
  for (const t of pool) {
    if (!RT.hostile(p.owner, t)) continue;
    if (t.d && t.d.stealth && Math.random() < 0.5) continue;
    const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z, d = Math.hypot(dx, dy, dz);
    if (d > bd) continue;
    if ((dx * p.vx + dy * p.vy + dz * p.vz) / (d * hd) < 0.55) continue; // 시커 시야각
    bd = d; best = t;
  }
  return best;
};
RT.muzzle = function (e) { // 사람 총구 위치
  return { x: e.x + Math.cos(e.yaw) * 0.6, y: e.y + Math.sin(e.yaw) * 0.6, z: e.z + 1.45 };
};
RT.humanFire = function (h, tx, ty, tz) {
  const W0 = G.WEAPONS[h.weapon];
  if (h.rl > 0 || h.cd > 0) return false;
  if (W0.melee) {
    h.cd = 1 / W0.rate; h.protect = 0;
    RT.fxAdd({ k: 'sw', x: h.x, y: h.y, z: h.z + 1.3, yaw: h.yaw });
    const fx = Math.cos(h.yaw), fy = Math.sin(h.yaw);
    const cut = (t) => { const c = center(t, h), dx = c.x - h.x, dy = c.y - h.y, d = Math.hypot(dx, dy); if (d < W0.range + (c.r || 0.5) && Math.abs(c.z - h.z - 1) < 4 && (dx * fx + dy * fy) / (d || 1) > 0.25 && RT.hostile(h, t)) RT.damage(t, W0.dmg, true, h); };
    for (const t of RT.humans) if (!t.dead && !t.veh && t !== h && Math.abs(t.x - h.x) < 8 && Math.abs(t.y - h.y) < 8) cut(t);
    for (const t of RT.vehicles) if (!t.dead && (t.driver || t.ai) && Math.abs(t.x - h.x) < 40 && Math.abs(t.y - h.y) < 40) cut(t);
    return true;
  }
  if (h.mag <= 0) { h.rl = W0.reload; return false; }
  if (W0.charge) {
    if (!h.chargeT) { h.chargeT = RT.t + W0.charge; RT.fxAdd({ k: 'ch', x: h.x, y: h.y, z: h.z + 1.4, r: W0.charge, yaw: h.id }); return false; }
    if (RT.t < h.chargeT) return false;
    h.chargeT = 0;
  }
  h.cd = 1 / W0.rate; h.mag--;
  h.protect = 0;
  const m = RT.muzzle(h);
  if (W0.charge) { const dd = Math.hypot(tx - m.x, ty - m.y, tz - m.z); if (dd < 150) { const k = 150 / Math.max(1, dd); tx = m.x + (tx - m.x) * k; ty = m.y + (ty - m.y) * k; tz = Math.max(m.z + 2, m.z + (tz - m.z) * k); } }
  RT.shoot(h, h.weapon, m.x, m.y, m.z, tx - m.x, ty - m.y, tz - m.z);
  if (h.mag <= 0) h.rl = W0.reload;
  return true;
};
RT.vehFire = function (v, i, dx, dy, dz, tgt) {
  const wk = v.weapons[i];
  if (!wk) return false;
  const W0 = G.WEAPONS[wk];
  if (v.cd[i] > 0 || v.rl[i] > 0) return false;
  if (v.d.war) return RT.warFire(v, i, dx, dy, dz);
  if (W0.charge && v.mag[i] > 0) {
    v.chargeT = v.chargeT || {};
    if (!v.chargeT[i]) { v.chargeT[i] = RT.t + W0.charge; RT.fxAdd({ k: 'ch', x: v.x, y: v.y, z: v.z + v.d.H * 0.5, r: W0.charge, yaw: v.id }); return false; }
    if (RT.t < v.chargeT[i]) return false;
    v.chargeT[i] = 0;
  }
  if (v.mag[i] <= 0) { if (W0.reload) v.rl[i] = W0.reload; return false; }
  v.cd[i] = 1 / W0.rate; v.mag[i]--;
  const d = v.d;
  let ox, oy, oz;
  if (d.kind === 'mech' && W0.melee) {
    const face = Math.atan2(dy, dx), att = v.driver || v;
    let hitAny = false;
    for (const e of RT.humans.concat(RT.vehicles)) {
      if (e === v || e === v.driver || e.dead || (e.kind === 'h' && e.veh) || e.sat !== undefined || (e.d && e.d.mother)) continue;
      const rr = W0.range + (e.kind === 'v' ? Math.max(e.d.L, e.d.W) * 0.4 : 0), dd = Math.hypot(e.x - v.x, e.y - v.y);
      if (dd > rr || Math.abs(e.z - v.z) > d.H + 4 || Math.abs(G.angNorm(Math.atan2(e.y - v.y, e.x - v.x) - face)) > 1.0) continue;
      if (!(RT.hostile(att, e) || e.role === 'civ' || (e.kind === 'v' && !e.driver && !e.ai))) continue;
      RT.damage(e, W0.dmg, true, att); hitAny = true;
      if (W0.knock && !e.dead) { const a = face; if (e.kind === 'h') { e.air = true; e.vz = 14; e.x += Math.cos(a) * 8; e.y += Math.sin(a) * 8; } else if (e.d.kind !== 'ship') { e.x += Math.cos(a) * 12; e.y += Math.sin(a) * 12; } }
    }
    RT.damageBuildings(v.x + Math.cos(face) * W0.range * 0.7, v.y + Math.sin(face) * W0.range * 0.7, v.z + d.H * 0.4, W0.dmg * 0.3, 6);
    RT.fxAdd({ k: W0.knock ? 'pn' : 'msw', x: v.x + Math.cos(face) * W0.range * 0.6, y: v.y + Math.sin(face) * W0.range * 0.6, z: v.z + d.H * 0.55, r: W0.knock ? 6 : d.L, yaw: face });
    v.meleeT = RT.t + 0.35; v.meleeSlot = i;
    void hitAny;
    return true;
  }
  if (d.kind === 'mech') {
    const s0 = i === 0 ? 1 : i === 1 ? -1 : 0, c = Math.cos(v.yaw), sn = Math.sin(v.yaw);
    ox = v.x + c * d.L * 0.45 - sn * s0 * d.W * 0.55; oy = v.y + sn * d.L * 0.45 + c * s0 * d.W * 0.55; oz = v.z + d.H * (s0 ? 0.6 : 0.95);
    if (v._aimPt) { dx = v._aimPt[0] - ox; dy = v._aimPt[1] - oy; dz = v._aimPt[2] - oz; }
  } else if (d.mother) {
    if (W0.proj === 'mbeam') { RT.motherBeam(v, v._aimPt); if (v.mag[i] <= 0 && W0.reload) v.rl[i] = W0.reload; return true; }
    const o = RT.msOrigin(v, wk, i); ox = o.x; oy = o.y; oz = o.z;
    if (v._aimPt) { dx = v._aimPt[0] - ox; dy = v._aimPt[1] - oy; dz = v._aimPt[2] - oz; }
  } else if (d.kind === 'static') { ox = v.x + dx * 8; oy = v.y + dy * 8; oz = v.z + 8 + dz * 8; }
  else if (d.kind === 'ship') {
    const W0s = G.WEAPONS[wk], fx = Math.cos(v.yaw), fy = Math.sin(v.yaw);
    if (W0s.proj === 'torpedo') { ox = v.x + fx * d.L * 0.48; oy = v.y + fy * d.L * 0.48; oz = d.sub ? v.z : -3; dz = 0; }
    else if (W0s.dc) { ox = v.x - fx * d.L * 0.48; oy = v.y - fy * d.L * 0.48; oz = 1; dx = -fx * 0.2; dy = -fy * 0.2; dz = 0; }
    else if (d.sub && W0s.proj === 'missile') { ox = v.x + fx * d.L * 0.2; oy = v.y + fy * d.L * 0.2; oz = v.z + d.H * 0.5; dz = Math.max(dz, 0.9); }
    else if (W0s.proj === 'missile') { ox = v.x - fx * d.L * 0.05; oy = v.y - fy * d.L * 0.05; oz = v.z + d.H * 0.6; dz = Math.max(dz, 0.5); }
    else { ox = v.x + fx * d.L * 0.3 + Math.cos(v.turret) * 4; oy = v.y + fy * d.L * 0.3 + Math.sin(v.turret) * 4; oz = v.z + d.H * 0.35; }
  } else if (d.kind === 'ground') { const len = d.L * 0.6; ox = v.x + Math.cos(v.turret) * len; oy = v.y + Math.sin(v.turret) * len; oz = v.z + d.H * 0.85; }
  else if (W0.proj === 'bomb') { ox = v.x; oy = v.y; oz = v.z - 2; }
  else { ox = v.x + dx * d.L * 0.55; oy = v.y + dy * d.L * 0.55; oz = v.z + dz * d.L * 0.55 - (d.kind === 'heli' ? 1 : 0); }
  RT.shoot(v, wk, ox, oy, oz, dx, dy, dz, tgt);
  if (d.sub) v.revealT = Math.max(v.revealT || 0, RT.t + (W0.proj === 'torpedo' ? 4 : 10));
  if (v.mag[i] <= 0 && W0.reload) v.rl[i] = W0.reload;
  return true;
};
const fwd = (v) => ({ x: Math.cos(v.yaw) * Math.cos(v.pitch), y: Math.sin(v.yaw) * Math.cos(v.pitch), z: Math.sin(v.pitch) });

// ------------------------------------------------------------ 피해
RT.damage = function (t, dmg, anti, att) {
  if (t.dead || t.podAtt) return;
  if (t.kind === 'v' && !anti) dmg *= 1 - t.d.armor;
  if (t.kind === 'h' && t.veh) return;
  if (t.protect > RT.t) return;
  if (t.pid && G.S.players[t.pid] && G.S.players[t.pid].god) return;
  if (RT.msSpare(t)) return;
  if (t.minvG) { dmg = RT.minvGate(t, dmg, att); if (dmg <= 0) return; }
  if (t.reflectT > RT.t && RT.warReflectDmg && RT.warReflectDmg(t, dmg, att)) return;
  if (t.shUp) { dmg = RT.shieldBlock(t, dmg, att); if (dmg <= 0) return; }
  if (t.d && t.d.war) dmg = RT.warCoreDmg(t, dmg, att);
  const tn = t.fac >= 0 ? G.S.nations[t.fac] : null;
  if (tn && !tn.dead && t.role !== 'civ') { const ef = Sim.eff(tn); if (t.kind === 'h' && ef.garmor) dmg *= 1 - ef.garmor * (anti ? 0.5 : 1); if (t.kind === 'v' && ef.varmor && t.d.units) dmg *= 1 - ef.varmor; }
  t.hp -= dmg;
  t.hitT = 0.2;
  if (att && dmg > 0 && t.role !== 'civ') { const dp = att.pid ? G.S.players[att.pid] : att.driver && att.driver.pid ? G.S.players[att.driver.pid] : null; if (dp && t.pid !== dp.id) dp._hits = (dp._hits || 0) + 1; }
  const ap = att ? RT.playerOf(att) : null;
  if (ap && !t.pside && (att.pid || (att.driver && att.driver.pid))) RT.onPlayerHit(ap, t);
  if (t.kind === 'h' && !t.pid) { if (att && (!t.tgt || Math.random() < 0.3) && RT.hostile(t, att.veh || att)) t.tgt = att.veh || att; t.runT = 4; }
  if (t.hp <= 0) RT.kill(t, att);
};
RT.bhp = {};
RT.collapse = function (i, quiet) {
  const Wd = W(), TT = Wd.TT;
  if (Wd.tiles[i] !== TT.BUILD) return false;
  const h = Wd.bht[i], x = (i % Wd.W + 0.5) * Wd.T, y = (Math.floor(i / Wd.W) + 0.5) * Wd.T, z = Wd.el[i];
  Wd.tiles[i] = TT.RUBBLE; Wd.bht[i] = 0; delete RT.bhp[i];
  (G.S.destroyed = G.S.destroyed || []).push(i);
  const pr0 = G.S.provinces[Wd.prov[i]];
  if (quiet) { if (pr0) pr0.infra = Math.max(0.5, pr0.infra - 0.002 - h * 0.00005); return true; }
  RT.fxAdd({ k: 'bd', x, y, z, r: h, yaw: i });
  for (const e of RT.humans) if (!e.dead && !e.veh && Math.abs(e.x - x) < 14 && Math.abs(e.y - y) < 14 && e.z > z + 1) { e.air = true; e.vz = 0; }
  const pr = G.S.provinces[Wd.prov[i]];
  if (pr) pr.infra = Math.max(0.5, pr.infra - 0.002 - h * 0.00005);
};
RT.damageBuildings = function (x, y, z, dmg, rad) {
  const Wd = W(), T = Wd.T, r = rad + T * 0.5;
  const tx0 = Math.floor((x - r) / T), tx1 = Math.floor((x + r) / T), ty0 = Math.floor((y - r) / T), ty1 = Math.floor((y + r) / T);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    if (tx < 0 || ty < 0 || tx >= Wd.W || ty >= Wd.H) continue;
    const i = ty * Wd.W + tx;
    if (Wd.tiles[i] !== Wd.TT.BUILD || z > Wd.el[i] + Wd.bht[i] + 6) continue;
    const d = Math.hypot((tx + 0.5) * T - x, (ty + 0.5) * T - y);
    if (d > r + T * 0.5) continue;
    RT.bhp[i] = (RT.bhp[i] || 0) + dmg * (1 - Math.min(0.8, d / (r + T)));
    if (RT.bhp[i] > 300 + Wd.bht[i] * 20) RT.collapse(i);
  }
};
RT.explode = function (x, y, z, dmg, rad, att, anti) {
  RT.fxAdd({ k: z < -1.5 ? 'uw' : 'x', x, y, z, r: rad });
  if (dmg >= 80 && rad >= 4) RT.damageBuildings(x, y, z, dmg, rad);
  RT.noise.push({ x, y, t: RT.t });
  const hit = (e) => {
    const c = center(e, { x, y }), d = Math.hypot(c.x - x, c.y - y, c.z - z);
    if (e.kind === 'v' && e.d.sub && e.z < -4 && z > -1) return;
    if (d < rad + c.r) RT.damage(e, dmg * (1 - Math.min(1, d / (rad + c.r)) * 0.7), anti, att);
  };
  for (const h of RT.humans) if (!h.dead && !h.veh && Math.abs(h.x - x) < rad + 2 && Math.abs(h.y - y) < rad + 2) hit(h);
  for (const v of RT.vehicles) { const m = rad + 30 + (v.d.kind === 'ship' ? v.d.L / 2 : 0); if (!v.dead && Math.abs(v.x - x) < m && Math.abs(v.y - y) < m) hit(v); }
};
RT.onPlayerHit = function (p, t) {
  if (RT._dmgCtx && RT._dmgCtx.msFac !== null && RT._dmgCtx.msFac !== undefined) return;
  let f = t.fac;
  if (t.role === 'civ') f = G.S.provinces[W().provAt(t.x, t.y)].owner;
  if (f === null || f === undefined || f < 0 || RT.playerHostile(p, f)) return;
  if (p.missions.some((m) => m.type === 'kill' && m.target === f)) return;
  const tp = t.pid ? G.S.players[t.pid] : null;
  if (tp) return;
  p.wanted[f] = (p.wanted[f] || 0) + (t.role === 'civ' ? 3 : 4);
  if (p.wanted[f] >= 10 && !p._warned) { p._warned = true; G.Net.notify(p.id, '🚨 ' + G.S.nations[f].name + ' 군경이 당신을 적으로 간주합니다!', 'war'); }
};
RT.kill = function (t, att) {
  if (t.dead) return;
  t.dead = true;
  const ap = att ? RT.playerOf(att) : null;
  const direct = att && (att.pid || (att.driver && att.driver.pid));
  if (t.kind === 'h') {
    RT.fxAdd({ k: 'd', x: t.x, y: t.y, z: t.z, id: t.id });
    if ((t.role === 'soldier' || t.role === 'bandit') && Math.random() < 0.55) RT.pickups.push({ id: RT.idc++, x: t.x, y: t.y, z: t.z, v: G.randi(15, 70) * (t.role === 'bandit' ? 2 : 1), life: 60 });
    if (t.pid) RT.playerDied(t, att);
    if (t.minv) RT.onMinvKill(t, ap);
  } else {
    RT.explode(t.x, t.y, t.z, 150, Math.max(6, t.d.L * 0.6), att, true);
    RT.fxAdd({ k: 'w', x: t.x, y: t.y, z: RT.floorAt(t.x, t.y, t.z), vt: t.vt, yaw: t.yaw });
    if (t.driver) { const dr = t.driver; RT.exitVehicle(t, true); RT.damage(dr, t.d.kind === 'jet' ? 30 : 60, true, att); }
    for (const s of RT.passengers(t)) { RT.disembark(s, t, true); RT.damage(s, 40, true, att); }
    if (t.npcCrew) t.npcCrew = null;
    if (t.fac >= 0 && t.unit && !t.flight) { const n = G.S.nations[t.fac]; if (n && n.stock[t.unit]) n.stock[t.unit] = Math.max(0, n.stock[t.unit] - (t.ai === 'mil' ? 0.08 : 0)); }
    if (t.flight && G.Cmd) G.Cmd.memberLost(t);
    if (t.fortress) RT.onFortressKill(t, ap);
    if (t.invader) RT.onInvaderKill(t, ap);
    if (t.baseId !== undefined) RT.onBaseKill(t, ap);
    if (t.seabase !== undefined) RT.onSeabaseKill(t, ap);
    if (t.minv) RT.onMinvKill(t, ap);
  }
  if (ap && t.pid !== ap.id) RT.onPlayerKill(ap, t, direct ? 1 : 0.3);
};
RT.onPlayerKill = function (p, t, mult) {
  const S = G.S;
  const msK = RT._dmgCtx && RT._dmgCtx.msFac !== null && RT._dmgCtx.msFac !== undefined;
  if (msK && (t.role === 'civ' || t.fac === null || t.fac === undefined || t.fac < 0 || !(p.nation >= 0 && Sim.atWar(p.nation, t.fac)))) { if (mult === 1) p.kills++; return; }
  if (mult === 1) p.kills++;
  const f = t.role === 'civ' ? S.provinces[W().provAt(t.x, t.y)].owner : t.fac;
  if (t.role === 'civ') {
    if (mult < 1) return;
    if (f >= 0) { p.wanted[f] = (p.wanted[f] || 0) + 15; if (p.nation === f) P.addMerit(p, -30); }
    p.popularity = Math.max(0, (p.popularity || 0) - 1);
    return;
  }
  if (t.fortress) return;
  if (f === -7 && t.kind === 'h') { P.addMerit(p, 20 * mult, '외계 병사 처치'); p.money += Math.round(300 * mult); return; }
  if (f === -7) { P.addMerit(p, 120 * mult, '외계 전투정 격추'); p.money += Math.round(2000 * mult); return; }
  if (f === -9) { P.addMerit(p, 2 * mult); P.missionEvent(p, 'kill', { role: 'bandit', faction: -9 }); return; }
  if (f === null || f < 0) return;
  const veh = t.kind === 'v';
  if (p.nation >= 0 && Sim.atWar(p.nation, f)) {
    const m = veh ? (t.d.kind === 'jet' ? 70 : t.d.kind === 'heli' ? 45 : t.d.tank ? 35 : 20) : 6;
    P.addMerit(p, m * mult, veh ? t.d.name + ' 격파' : '');
    if (mult === 1) P.missionEvent(p, 'kill', { faction: f, role: t.role });
    const en = S.nations[f];
    if (!veh) { const u = ['u_assault', 'u_inf', 'u_at', 'u_motor'].find((k) => (en.stock[k] || 0) > 1); if (u) en.stock[u] -= 0.012; }
    const pr = S.provinces[W().provAt(t.x, t.y)];
    if (pr.owner === f) {
      pr.control -= (veh ? 2.5 : 0.55) * mult;
      if (pr.control <= 0) {
        Sim.transfer(pr, p.nation, 'war');
        P.addMerit(p, 150, pr.name + ' 점령');
        G.Net.notify(p.id, '🏴 당신의 활약으로 ' + pr.name + '을(를) 점령했습니다!', 'major');
      }
    } else if (pr.owner === p.nation) pr.control = Math.min(100, pr.control + 0.4 * mult);
  } else if (mult === 1) {
    if (p.missions.some((m) => m.type === 'kill' && m.target === f)) { P.missionEvent(p, 'kill', { faction: f, role: t.role }); return; }
    if (t.pid) return;
    p.wanted[f] = (p.wanted[f] || 0) + 25;
    if (p.nation === f && !P.isLeader(p)) { P.addMerit(p, -60); if (p.wanted[f] >= 50) P.expel(p, '아군 살해'); }
  }
};
RT.playerDied = function (h, att) {
  const p = G.S.players[h.pid];
  p.deaths++;
  const loss = Math.round(p.money * 0.1);
  p.money -= loss;
  h.deadT = 5;
  G.Net.notify(p.id, '💀 사망했습니다. 병원비 ' + G.money(loss) + ' 지불. 잠시 후 부활합니다.', 'bad');
  const ap = att ? RT.playerOf(att) : null;
  if (ap && ap !== p) G.Net.broadcastChat('⚔ ' + ap.name + ' → ' + p.name);
};
// 초공간 도약: 짧은 거리 순간이동 (장애물 직전까지), 잠깐 무적
RT.warp = function (h, tx, ty, tz, maxD) {
  let dx = tx - h.x, dy = ty - h.y, d = Math.hypot(dx, dy);
  if (d < 3) return;
  if (d > maxD) { tx = h.x + (dx / d) * maxD; ty = h.y + (dy / d) * maxD; tz = null; }
  tx = G.clamp(tx, 10, W().PW - 10); ty = G.clamp(ty, 10, W().PH - 10);
  let z = W().ground(tx, ty), air = false;
  if (W().tileAt(tx, ty) === W().TT.BUILD) { z = W().buildingH(tx, ty); air = true; }
  else if (W().tileAt(tx, ty) === W().TT.WATER) { const p = W().randomWalkable(tx, ty, 5, 120); if (!p) return; tx = p.x; ty = p.y; z = W().ground(tx, ty); }
  RT.fxAdd({ k: 'wp', x: h.x, y: h.y, z: h.z + 1, r: 5 });
  h.x = tx; h.y = ty; h.z = z; h.air = air; h.vz = 0; h.dash = null;
  h.protect = Math.max(h.protect || 0, RT.t + 0.4);
  RT.fxAdd({ k: 'wp', x: tx, y: ty, z: z + 1, r: 5 });
};
RT.blink = function (e, dx, dy, dz, dist) {
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  const sx = e.x, sy = e.y, sz = e.z;
  let x = sx, y = sy, z = sz + 1;
  for (let s = 1; s <= dist; s++) {
    const nx = sx + dx * s, ny = sy + dy * s, nz = Math.max(sz + 1 + dz * s, W().ground(nx, ny) + 0.5);
    if (W().blocked3(nx, ny, nz) || (W().tileAt(nx, ny) === W().TT.WATER && nz < 1) || nx < 5 || ny < 5 || nx > W().PW - 5 || ny > W().PH - 5) break;
    x = nx; y = ny; z = nz;
  }
  RT.fxAdd({ k: 'bl', x: sx, y: sy, z: sz + 1, r: 3 });
  e.x = x; e.y = y;
  const g = W().ground(x, y);
  if (z - 1 > g + 0.5) { e.air = true; e.z = z - 1; e.vz = 0; } else e.z = g;
  e.protect = Math.max(e.protect || 0, RT.t + 0.3);
  RT.fxAdd({ k: 'bl', x, y, z, r: 3 });
};
RT.respawn = function (h) {
  const p = G.S.players[h.pid], S = G.S;
  // 안전한 부활 지점: 자국 > 중립, 전선·적 병력·사망 지점에서 먼 곳
  let best = null, bd = 1e12;
  for (const c of W().cities) {
    const o = S.provinces[c.id].owner;
    const ok = o === p.nation || (o >= 0 ? !RT.playerHostile(p, o) : false);
    if (!ok) continue;
    const front = o >= 0 && W().adj[c.id].some((q) => { const qo = S.provinces[q].owner; return qo === -1 || (qo >= 0 && (Sim.atWar(o, qo) || RT.playerHostile(p, qo))); });
    let foes = 0;
    for (const e of RT.humans) if (!e.dead && !e.pid && Math.abs(e.x - c.hq.x) < 700 && Math.abs(e.y - c.hq.y) < 700 && RT.hostile(h, e)) foes++;
    for (const e of RT.vehicles) if (!e.dead && e.ai === 'mil' && Math.abs(e.x - c.hq.x) < 1500 && Math.abs(e.y - c.hq.y) < 1500 && RT.hostile(h, e)) foes += 3;
    const died = Math.hypot(c.hq.x - h.x, c.hq.y - h.y);
    const score = died * 0.2 + (o === p.nation ? 0 : 8000) + (front ? 15000 : 0) + foes * 4000 + (died < 400 ? 20000 : 0);
    if (score < bd) { bd = score; best = c; }
  }
  if (!best) best = W().cities.reduce((a, c) => (S.provinces[c.id].owner === -1 || !a ? c : a), null) || W().cities[0];
  RT.humans = RT.humans.filter((x) => x !== h);
  const x = best.hq.x + 25, y = best.hq.y + 25;
  const nh = RT.spawnPlayer(p, x, y, true);
  // 부활 지점 주변의 적대 AI 정리
  RT.humans.forEach((e) => { if (!e.pid && !e.dead && Math.hypot(e.x - x, e.y - y) < 300 && RT.hostile(nh, e)) e.dead = true; });
  RT.vehicles.forEach((e) => { if (!e.driver && e.ai === 'mil' && e.d.kind !== 'jet' && Math.hypot(e.x - x, e.y - y) < 600 && RT.hostile(nh, e)) e.dead = true; });
  nh.protect = RT.t + 10;
  G.Net.notify(p.id, '🛡 ' + best.name + '에서 부활 — 10초간 보호됩니다 (사격하거나 탑승하면 해제)', 'info');
  return nh;
};
RT.spawnPlayer = function (p, x, y, full) {
  const h = RT.mkHuman('player', x, y, p.nation, p.weapons[p.cur] || 'pistol');
  h.pid = p.id; h.pside = true; h.speed = 4.2;
  const n = P.nation(p);
  h.maxHp = 100 * (1 + (n ? Sim.eff(n).hp : 0));
  h.hp = full || !(p.hp > 0) ? h.maxHp : Math.min(h.maxHp, p.hp);
  h.name = p.name;
  p._e = h;
  return h;
};
RT.removePlayer = function (p) {
  const h = p._e;
  if (!h) return;
  if (h.veh) RT.exitVehicle(h.veh, true);
  p.x = h.x; p.y = h.y; p.hp = h.hp;
  RT.humans = RT.humans.filter((x) => x !== h);
  RT.humans.forEach((s) => { if (s.leader === h) s.dead = true; });
  p._e = null;
};

// ------------------------------------------------------------ 탑승
RT.enterVehicle = function (h, v) {
  const p = G.S.players[h.pid];
  if (v.driver || v.dead) return;
  if (v.ai === 'traffic') {
    const civ = RT.mkHuman('civ', v.x + 3, v.y, G.S.provinces[W().provAt(v.x, v.y)].owner);
    civ.runT = 8;
    if (civ.fac >= 0 && !RT.playerHostile(p, civ.fac)) p.wanted[civ.fac] = (p.wanted[civ.fac] || 0) + 4;
    v.ai = null;
  } else if (v.ai) return;
  if (v.d.units && v.fac !== null && v.fac !== p.nation && !RT.playerHostile(p, v.fac) && v.fac >= 0) { p.wanted[v.fac] = (p.wanted[v.fac] || 0) + 20; G.Net.notify(p.id, '군용 장비 탈취! 수배도 상승', 'bad'); }
  h.protect = 0;
  v.driver = h; h.veh = v; v.pside = true; v.fac = p.nation; v.ai = null; v.thr = v.d.kind === 'jet' ? Math.max(v.thr, v.spd / v.d.speed) : 0;
  { const nb = RT.squadBoard(h, v); if (nb) G.Net.notify(p.id, '🪖 분대원 ' + nb + '명 동승', 'info'); }
  if (v.d.kind === 'mech') G.Net.notify(p.id, '🤖 ' + v.d.name + ' 탑승 — WASD 이동(시점 기준) · 마우스 조준 · 좌/우/휠클릭 무장 · X 대시 · Q/F' + (v.d.skills.c ? '/C' : '') + ' 스킬' + (v.d.shield ? ' · R 쉴드' : '') + (v.d.hover ? ' · Space/Z 고도' : ' · Space 점프') + (v.d.jugg ? ' · Shift/Ctrl 속도 조절' : ' · Shift 질주') + (v.d.gf ? ' · B 초공간 대시 · M 지도 도약' : ''), 'info');
  else G.Net.notify(p.id, v.d.name + ' 탑승 — ' + (v.d.kind === 'jet' ? 'Shift/Ctrl 추력 · W/S 피치 · A/D 롤 · Q/E 요 · 좌클릭 기관포 · 우클릭/스페이스 무장' : v.d.kind === 'heli' ? 'WASD 이동 · Space/Ctrl 상승/하강 · 마우스 방향 · 좌/우클릭 무장' : v.d.kind === 'ship' ? 'W/S 기관 · A/D 타 · 마우스 함포 조준 · 좌클릭/우클릭/X/R 무장' + (v.d.sub ? ' · Z 잠항 / Space 부상' : '') : 'W/S 가속 · A/D 조향 · 마우스 포탑 · 좌/우클릭 사격'), 'info');
};
RT.exitVehicle = function (v, forced) {
  const h = v.driver;
  if (!h) return;
  if (!v.d.mother) for (const s of RT.passengers(v)) if (s.role === 'squad' && s.leader === h) RT.disembark(s, v, forced);
  if (v.d.mother) { v.driver = null; h.veh = null; v.pside = false; v.in = {}; h.aboard = v; h.station = null; h.lx = RT.MS.stations.pilot[0] - 6; h.ly = 0; const w = RT.msToWorld(v, h.lx, h.ly); h.x = w.x; h.y = w.y; h.z = v.z; return; }
  if (v.d.kind === 'ship') {
    const pos = W().randomWalkable(v.x, v.y, v.d.W / 2 + 2, Math.max(90, v.d.L * 0.75)) || (forced ? W().randomWalkable(v.x, v.y, 50, 900) : null);
    if (!pos) { if (!forced) G.Net.notify(h.pid, '바다 한가운데서는 하선할 수 없습니다. 해안에 붙이세요.', 'bad'); else { v.driver = null; h.veh = null; RT.damage(h, 999, true, v.lastAtt); } return; }
    v.driver = null; h.veh = null; v.pside = false; v.in = {};
    h.x = pos.x; h.y = pos.y; h.z = W().ground(pos.x, pos.y);
    return;
  }
  const air = v.z - W().surface(v.x, v.y) > 4;
  if (!forced && v.d.kind === 'jet' && (v.spd > v.d.stall * 0.6 || air)) { v.crash = 6; G.Net.notify(h.pid, '비상 탈출! 낙하산 강하', 'bad'); }
  if (!forced && v.d.kind === 'heli' && air) { v.crash = 5; }
  v.driver = null; h.veh = null; v.pside = false;
  let pos = null;
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI, 0]) {
    const x = v.x + Math.cos(v.yaw + a) * (v.d.W / 2 + 1.5), y = v.y + Math.sin(v.yaw + a) * (v.d.W / 2 + 1.5);
    if (!W().collides(x, y, 0.4)) { pos = { x, y }; break; }
  }
  if (!pos) pos = W().randomWalkable(v.x, v.y, 3, 40) || { x: v.x, y: v.y };
  h.x = pos.x; h.y = pos.y;
  h.z = air && !forced ? v.z : W().ground(h.x, h.y);
  if (h.z > W().ground(h.x, h.y) + 3) h.chute = true;
};

// ------------------------------------------------------------ 이동
// 외계 궤도 요새 갑판 (상공 15km)
RT.fortress = () => { const A = G.S.alien; return A && !A.fallen && A.fortress && !A.fortress.down ? A.fortress : null; };
RT.platformZ = function (x, y, z) {
  if (z === undefined || z > 20000) { const pz = RT.amsPlat ? RT.amsPlat(x, y, z) : -1e9; if (pz > -1e8 || z !== undefined) return pz; }
  const F = RT.fortress();
  if (!F || Math.hypot(x - F.x, y - F.y) > G.FORTRESS.r) return -1e9;
  return F.z + G.FORTRESS.deck;
};
RT.highBlocked = (e, x, y) => e.z > 3000 && RT.platformZ(x, y, e.z) < -1e8 && !e.air;
const tryMove = (e, a, d) => {
  const nx = e.x + Math.cos(a) * d, ny = e.y + Math.sin(a) * d;
  if (e.z > 3000 ? RT.platformZ(nx, ny, e.z) > -1e8 && !(RT.amsSolid && RT.amsSolid(nx, ny, e.z, e.r)) : !W().collides(nx, ny, e.r)) { e.x = nx; e.y = ny; return true; }
  return false;
};
RT.moveToward = function (e, tx, ty, sp, dt) {
  const a = Math.atan2(ty - e.y, tx - e.x), d = sp * dt;
  e.moving = 1;
  if (tryMove(e, a, d)) { e.stuck = Math.max(0, e.stuck - dt); return true; }
  for (const k of [0.7, 1.4, 2.1]) if (tryMove(e, a + e.side * k, d)) return true;
  for (const k of [0.7, 1.4]) if (tryMove(e, a - e.side * k, d)) { e.side = -e.side; return true; }
  e.stuck += dt;
  if (e.stuck > 1) { e.side = -e.side; e.stuck = 0; e.goal = null; }
  return false;
};

// ------------------------------------------------------------ 메인 틱
RT.update = function (dt) {
  RT.t += dt;
  RT.msAboardPre();
  for (const p of Object.values(G.S.players)) if (p.online && p._e) RT.controlPlayer(p, p._e, dt);
  RT.msAboardPost();
  for (const h of RT.humans) if (!h.dead && !h.veh && !h.pid && !h.roomNpc && !(h.stunT > RT.t)) RT.aiHuman(h, dt);
  for (const h of RT.humans) {
    if (h.cd > 0) h.cd -= dt;
    if (h.rl > 0) { h.rl -= dt; if (h.rl <= 0) h.mag = G.WEAPONS[h.weapon].mag; }
    if (h.hitT > 0) h.hitT -= dt;
    if (h.room && !h.veh) { h.z = h.room.z; h.air = false; h.vz = 0; if (!RT.roomBound(h.room, h.x, h.y)) { h.x = G.clamp(h.x, h.room.x - h.room.w / 2 + 1, h.room.x + h.room.w / 2 - 1); h.y = G.clamp(h.y, h.room.y - h.room.d / 2 + 1, h.room.y + h.room.d / 2 - 1); } continue; }
    if (!h.veh && !h.dead && !h.aboard) {
      const pz = RT.platformZ(h.x, h.y, h.z);
      if (h.z > 3000 && pz > -1e8 && !h.air && !h.chute) { h.z = pz; continue; }
      if (h.z > 3000 && pz < -1e8 && !h.air && !h.chute) { h.air = true; h.vz = 0; }
      const g = Math.max(W().ground(h.x, h.y), h.z >= pz - 3 ? pz : -1e9);
      if (h.chute) { h.z -= 6 * dt; if (h.z <= g) { h.z = g; h.chute = false; } }
      else if (h.air) {
        if (!h.odmFly) h.vz = (h.vz || 0) - GRAV * (h.agv ? (h.agDash > RT.t ? 0.15 : 0.55) : h.glide && h.vz < 0 ? 0.12 : 0.75) * dt;
        if (h.glide && h.vz < -3) h.vz = -3;
        h.z += h.vz * dt;
        const floor = Math.max(g, W().tileAt(h.x, h.y) === W().TT.BUILD ? W().buildingH(h.x, h.y) : g);
        if (h.z <= floor) {
          if (floor > 3000) { h.z = floor; h.vz = 0; h.jumps = 0; h.air = false; continue; }
          const n0 = h.fac >= 0 ? G.S.nations[h.fac] : null;
          if (h.vz < -14 && !h.odmOn && !(n0 && Sim.eff(n0).garmor)) RT.damage(h, (-h.vz - 14) * 8, true, null);
          h.z = floor; h.vz = 0; h.jumps = 0; if (floor <= g + 0.1) h.air = false;
        }
      } else h.z = Math.max(g, W().tileAt(h.x, h.y) === W().TT.WATER ? 0 : g);
    }
  }
  RT.satTick(dt);
  if (!(RT._domeT > RT.t)) { RT._domeT = RT.t + 1; RT.domeTick(); }
  RT.motherTick();
  RT.emergencyTick();
  for (const v of RT.vehicles) if (!v.dead) RT.updVehicle(v, dt);
  for (const v of RT.vehicles) if (v.mother !== undefined && !v.dead) RT.msDockedPos(v);
  for (const h of RT.humans) if (h.veh) { h.x = h.veh.x; h.y = h.veh.y; h.z = h.veh.z; }
  RT.msAboardPre();
  RT.updProjs(dt);
  for (const k of RT.pickups) {
    k.life -= dt;
    for (const p of Object.values(G.S.players)) {
      const h = p._e;
      if (h && !h.dead && Math.hypot(k.x - h.x, k.y - h.y) < (h.veh ? 4 : 1.5)) { k.life = 0; p.money += k.v; G.Net.send(p.id, { t: 'float', msg: '+' + G.money(k.v) }); break; }
    }
  }
  RT.pickups = RT.pickups.filter((k) => k.life > 0);
  RT.noise = RT.noise.filter((n) => RT.t - n.t < 3);
  RT.humans = RT.humans.filter((h) => !h.dead || h.pid);
  RT.vehicles = RT.vehicles.filter((v) => !v.dead);
  RT.fx = RT.fx.filter((f) => RT.t - f.tm < 1);
  if (G.Cmd) G.Cmd.update(dt);
};

RT.controlPlayer = function (p, h, dt) {
  if (h.dead) {
    h.deadT -= dt;
    if (h.deadT <= 0) RT.respawn(h);
    return;
  }
  const inp = p.input || {};
  const k = inp.k || {};
  p.x = h.x; p.y = h.y; p.hp = h.hp; h.fac = p.nation;
  RT.hyperTick(p);
  if (RT.transitTick(p)) { h.moving = 0; return; }
  if (h.veh && h.passenger) { h.yaw = inp.cy || 0; return; }
  if (h.veh && h.veh.podAtt) return RT.drivePodAtt(p, h.veh, inp);
  if (h.veh && h.veh.d.kind === 'mech') return RT.driveMech(p, h.veh, inp, dt);
  if (h.veh) return RT.drivePlayer(p, h.veh, inp, dt);
  if (h.stunT > RT.t) { h.moving = 0; return; }
  { const k0 = inp.k || {}; h.shUp = !!k0.b && !h.veh && !h.aboard && !!RT.shieldOf(h) && !(h.sh.brokeT > RT.t); if (h.sh) RT.shieldTick(h, dt); }
  if (h.station && h.aboard) { h.yaw = inp.cy || 0; if (inp.f1) RT.motherFire(h.aboard, h.station, inp.aim, p.id, !p._sfPrev); p._sfPrev = !!inp.f1; return; }
  if (h.chute) return;
  const cy = inp.cy || 0;
  let mf = (k.w ? 1 : 0) - (k.s ? 1 : 0), ms = (k.d ? 1 : 0) - (k.a ? 1 : 0);
  h.moving = mf || ms ? 1 : 0;
  const nat = P.nation(p), eff = nat ? Sim.eff(nat) : null;
  // 반중력 기동: 다단 점프(4회) · 초공간 도약(X) · 공중 자유 이동 · 활공(Space 유지)
  const ag = !!(eff && eff.fly);
  if (ag && !h.room && !h.aboard && !h.veh) { RT.agMove(p, h, inp, k, mf, ms, cy, dt); h.yaw = cy; h.pitch = inp.cp || 0; h.ads = !!inp.ads; h.weapon = p.weapons[p.cur] || 'pistol'; { const W1 = G.WEAPONS[h.weapon]; if (inp.f1 && (W1.auto || !p._fired) && inp.aim && !(h.shUp && !RT.SHIELDS[h.sh.tier].energy)) { if (RT.humanFire(h, inp.aim[0], inp.aim[1], inp.aim[2])) p._fired = true; } if (!inp.f1) { p._fired = false; h.chargeT = 0; } } if (h.hp < h.maxHp && RT.t - (h.lastHit || 0) > (nat && nat.techs.fut_nano ? 2 : 6)) h.hp = Math.min(h.maxHp, h.hp + dt * (nat && nat.techs.fut_nano ? 15 : 3)); return; }
  h.agv = false;
  if (k.space && !p._sp) {
    if (!h.air) { h.air = true; h.vz = ag ? 11 : 5; h.jumps = 1; }
    else if (ag && (h.jumps || 0) < 4) { h.vz = Math.max(h.vz, 0) + 10; h.jumps = (h.jumps || 0) + 1; RT.fxAdd({ k: 'bl', x: h.x, y: h.y, z: h.z, r: 1 }); }
  }
  p._sp = !!k.space;
  h.glide = ag && !!k.space;
  if (ag) {
    // X: 대시 도약 (초고속 돌진) — 제한 없음
    if (k.x && !p._bx) {
      let dx = Math.cos(cy) * mf - Math.sin(cy) * ms, dy = Math.sin(cy) * mf + Math.cos(cy) * ms, dz = 0;
      if (!mf && !ms) { const cp = inp.cp || 0; dx = Math.cos(cy) * Math.cos(cp); dy = Math.sin(cy) * Math.cos(cp); dz = Math.sin(cp); }
      const l = Math.hypot(dx, dy, dz) || 1;
      h.dash = { x: dx / l, y: dy / l, z: dz / l, t: 0.22 };
      h.protect = Math.max(h.protect || 0, RT.t + 0.3);
      RT.fxAdd({ k: 'bl', x: h.x, y: h.y, z: h.z + 1, r: 2 });
    }
    // Z: 공간 도약 (조준점으로 순간이동, 최대 500m) — 제한 없음
    if (k.z && !p._bz && inp.aim) RT.warp(h, inp.aim[0], inp.aim[1], inp.aim[2], 500);
  }
  p._bx = !!k.x; p._bz = !!k.z;
  if (h.dash) {
    const sp = 170 * dt, nx = h.x + h.dash.x * sp, ny = h.y + h.dash.y * sp, nz = Math.max(W().ground(nx, ny), h.z + h.dash.z * sp);
    if (W().blocked3(nx, ny, nz + 0.8) || (W().tileAt(nx, ny) === W().TT.WATER && nz < 0.5)) h.dash.t = 0;
    else { h.x = G.clamp(nx, 5, W().PW - 5); h.y = G.clamp(ny, 5, W().PH - 5); if (nz > W().ground(nx, ny) + 0.3) { h.air = true; h.z = nz; h.vz = Math.max(h.vz || 0, h.dash.z * 20); } }
    if (Math.random() < 0.6) RT.fxAdd({ k: 'tr', x: h.x, y: h.y, z: h.z + 1 });
    h.dash.t -= dt;
    if (h.dash.t <= 0) h.dash = null;
    mf = ms = 0;
  }
  if (mf || ms) {
    const l = Math.hypot(mf, ms);
    const tile = W().tileAt(h.x, h.y);
    const sp = (h.shUp ? RT.SHIELDS[h.sh.tier].slow : 1) * (h.air ? (ag ? 18 : 4) : h.speed * (ag ? 1.4 : 1)) * (k.shift ? 1.65 : 1) * (tile === W().TT.FOREST || tile === W().TT.JUNGLE || tile === W().TT.SNOW ? 0.8 : 1) * (eff && eff.hp >= 0.6 ? 1.25 : 1);
    const ax = (Math.cos(cy) * mf - Math.sin(cy) * ms) / l, ay = (Math.sin(cy) * mf + Math.cos(cy) * ms) / l;
    const nx = h.x + ax * sp * dt, ny = h.y + ay * sp * dt;
    const blocked = (x, y) => (h.room ? !RT.roomBound(h.room, x, y) : h.aboard || h.z > 3000 ? false : h.air ? W().blocked3(x, y, h.z + 0.5) || (W().tileAt(x, y) === W().TT.WATER && h.z < 0.5) : W().collides(x, y, h.r));
    if (!blocked(nx, h.y)) h.x = nx;
    if (!blocked(h.x, ny)) h.y = ny;
    h.x = G.clamp(h.x, 2, W().PW - 2); h.y = G.clamp(h.y, 2, W().PH - 2);
  }
  h.yaw = cy; h.pitch = inp.cp || 0; h.ads = !!inp.ads;
  h.weapon = p.weapons[p.cur] || 'pistol';
  const W0 = G.WEAPONS[h.weapon];
  if (inp.f1 && (W0.auto || !p._fired) && inp.aim && !(h.shUp && !RT.SHIELDS[h.sh.tier].energy)) { if (RT.humanFire(h, inp.aim[0], inp.aim[1], inp.aim[2])) p._fired = true; }
  if (!inp.f1) { p._fired = false; h.chargeT = 0; }
  if (h.hp < h.maxHp && RT.t - (h.lastHit || 0) > (nat && nat.techs.fut_nano ? 2 : 6)) h.hp = Math.min(h.maxHp, h.hp + dt * (nat && nat.techs.fut_nano ? 15 : 3));
};

RT.drivePlayer = function (p, v, inp, dt) {
  const k = inp.k || {}, d = v.d;
  if (d.gf && k.b && !p._bb) RT.hyperDash(v);
  else if (false) {
    // 반중력 함대: 초공간 도약 — 조준점으로 순간이동 (최대 4km)
    v.boostT = RT.t + 1.5;
    let tx = inp.aim[0], ty = inp.aim[1];
    const dd = Math.hypot(tx - v.x, ty - v.y);
    if (dd > 4000) { tx = v.x + ((tx - v.x) / dd) * 4000; ty = v.y + ((ty - v.y) / dd) * 4000; }
    RT.fxAdd({ k: 'wp', x: v.x, y: v.y, z: v.z, r: d.L * 0.3 });
    v.x = G.clamp(tx, 150, W().PW - 150); v.y = G.clamp(ty, 150, W().PH - 150);
    v.z = Math.max(W().surface(v.x, v.y), W().buildingH(v.x, v.y)) + 30 + (v.alt || 0);
    RT.fxAdd({ k: 'wp', x: v.x, y: v.y, z: v.z, r: d.L * 0.3 });
  } else if (!d.gf && (d.hover || d.vtol) && k.b && !p._bb && (v.boostT || 0) < RT.t) {
    v.boostT = RT.t + 3;
    const f = d.kind === 'jet' ? fwd(v) : { x: Math.cos(v.yaw), y: Math.sin(v.yaw), z: 0 };
    const dist = d.kind === 'jet' ? 300 : 120, sx = v.x, sy = v.y, sz = v.z;
    let x = sx, y = sy, z = sz;
    for (let s = 5; s <= dist; s += 5) { const nx = sx + f.x * s, ny = sy + f.y * s, nz = sz + f.z * s; if ((d.kind === 'jet' ? W().blocked3(nx, ny, nz) : W().solidHover(nx, ny)) || nx < 50 || ny < 50 || nx > W().PW - 50 || ny > W().PH - 50) break; x = nx; y = ny; z = nz; }
    RT.fxAdd({ k: 'bl', x: sx, y: sy, z: sz + 2, r: 8 }); v.x = x; v.y = y; if (d.kind === 'jet') v.z = z; RT.fxAdd({ k: 'bl', x, y, z: v.z + 2, r: 8 });
  }
  p._bb = !!k.b;
  const aim = inp.aim || [v.x + Math.cos(inp.cy || 0) * 500, v.y + Math.sin(inp.cy || 0) * 500, v.z];
  if (d.kind === 'ground') {
    v.in = { thr: (k.w ? 1 : 0) - (k.s ? 1 : 0), st: (k.d ? 1 : 0) - (k.a ? 1 : 0) };
    const ta = Math.atan2(aim[1] - v.y, aim[0] - v.x);
    v.turret = d.turret ? (d.tank ? turnTo(v.turret, ta, 0.9, dt) : ta) : v.yaw;
    const hd = Math.hypot(aim[0] - v.x, aim[1] - v.y);
    v.gunPitch = G.clamp(Math.atan2(aim[2] - (v.z + d.H * 0.85), hd), -0.15, d.tank ? 0.35 : 0.9);
    const dir = { x: Math.cos(v.turret) * Math.cos(v.gunPitch), y: Math.sin(v.turret) * Math.cos(v.gunPitch), z: Math.sin(v.gunPitch) };
    v._aimPt = aim;
    [inp.f1, inp.f2, inp.f3].forEach((on, i) => { if (on && v.weapons[i]) RT.vehFire(v, i, dir.x, dir.y, G.WEAPONS[v.weapons[i]].arc ? 0.8 : dir.z); });
  } else if (d.kind === 'ship') {
    v.in = { thr: (k.w ? 1 : 0) - (k.s ? 1 : 0), st: (k.d ? 1 : 0) - (k.a ? 1 : 0), up: (k.space ? 1 : 0) - (k.z ? 1 : 0) };
    const gx = v.x + Math.cos(v.yaw) * d.L * 0.3, gy = v.y + Math.sin(v.yaw) * d.L * 0.3;
    v.turret = turnTo(v.turret, Math.atan2(aim[1] - gy, aim[0] - gx), 0.8, dt);
    const hd = Math.hypot(aim[0] - gx, aim[1] - gy);
    v.gunPitch = G.clamp(Math.atan2(aim[2] - (v.z + d.H * 0.35), hd), -0.1, 0.8);
    v._aimPt = aim;
    if (d.mother) {
      const roles = ['beam', 'jugg', 'nuke', 'msl'];
      const prev = p._mfPrev || [];
      [inp.f1, inp.f2, inp.f3, inp.f4].forEach((on, i) => { const r = roles[i]; if (on && !(v.crew && v.crew[r])) RT.motherFire(v, r, inp.aim || aim, p.id, !prev[i]); });
      p._mfPrev = [!!inp.f1, !!inp.f2, !!inp.f3, !!inp.f4];
      return;
    }
    [inp.f1, inp.f2, inp.f3, inp.f4].forEach((on, i) => {
      const wk = v.weapons[i];
      if (!on || !wk) return;
      const W0 = G.WEAPONS[wk];
      if (W0.homing) {
        if (v['_f' + i] && !W0.auto) return;
        v['_f' + i] = true;
        const tgt = RT.nearestHostile(v, aim[0], aim[1], aim[2], W0.homing, W0.homing === 'air' ? 1500 : 800);
        if (!tgt && W0.homing === 'air') return G.Net.notify(p.id, '조준점 근처에 적 항공기가 없습니다', 'bad');
        const tx = (tgt || { x: aim[0] }).x - v.x, ty = (tgt || { y: aim[1] }).y - v.y, l = Math.hypot(tx, ty) || 1;
        RT.vehFire(v, i, tx / l, ty / l, 0.3, tgt);
      } else {
        const dir = { x: Math.cos(v.turret) * Math.cos(v.gunPitch), y: Math.sin(v.turret) * Math.cos(v.gunPitch), z: Math.sin(v.gunPitch) };
        RT.vehFire(v, i, dir.x, dir.y, dir.z);
      }
    });
    [inp.f1, inp.f2, inp.f3, inp.f4].forEach((on, i) => { if (!on) v['_f' + i] = false; });
  } else if (d.kind === 'heli') {
    v.in = { mf: (k.w ? 1 : 0) - (k.s ? 1 : 0), ms: (k.d ? 1 : 0) - (k.a ? 1 : 0), up: (k.space ? 1 : 0) - (k.ctrl ? 1 : 0) };
    v.yaw = turnTo(v.yaw, inp.cy || 0, 1.6, dt);
    const dx = aim[0] - v.x, dy = aim[1] - v.y, dz = aim[2] - v.z;
    if (v.z - W().surface(v.x, v.y) > 3) [inp.f1, inp.f2, inp.f3].forEach((on, i) => { if (on && v.weapons[i]) RT.vehFire(v, i, dx, dy, dz); });
  } else {
    const st = inp.st || [0, 0, 0];
    v.in = { sp: G.clamp(+st[0] || 0, -1, 1), sr: G.clamp(+st[1] || 0, -1, 1), sy: G.clamp(+st[2] || 0, -1, 1), up: d.vtol ? (k.space ? 1 : 0) - (k.z ? 1 : 0) : 0 };
    if (k.shift) v.thr = Math.min(1, v.thr + dt * 0.6);
    if (k.ctrl) v.thr = Math.max(0, v.thr - dt * 0.6);
    const f = fwd(v);
    [inp.f1, inp.f2, inp.f3].forEach((on, i) => {
      if (!on || !v.weapons[i]) return;
      const W0 = G.WEAPONS[v.weapons[i]];
      if (!W0.auto && v['_f' + i]) return;
      v['_f' + i] = true;
      let tgt = null;
      if (W0.homing) { tgt = RT.seek({ x: v.x, y: v.y, z: v.z, vx: f.x, vy: f.y, vz: f.z, owner: v }, W0.homing, W0.range); if (!tgt && W0.homing === 'air') return G.Net.notify(p.id, '록온 대상 없음', 'bad'); }
      RT.vehFire(v, i, f.x, f.y, f.z, tgt);
    });
    [inp.f1, inp.f2, inp.f3].forEach((on, i) => { if (!on) v['_f' + i] = false; });
  }
};

// ------------------------------------------------------------ 차량 물리
RT.updVehicle = function (v, dt) {
  const d = v.d;
  for (let i = 0; i < v.cd.length; i++) { if (v.cd[i] > 0) v.cd[i] -= dt; if (v.rl[i] > 0) { v.rl[i] -= dt; if (v.rl[i] <= 0) v.mag[i] = G.WEAPONS[v.weapons[i]].mag; } }
  if (v.hitT > 0) v.hitT -= dt;
  if (v.ai === 'traffic') return RT.aiTraffic(v, dt);
  if (d.kind === 'sat' || v.aboardMs || v.podAtt) return;
  if (d.kind === 'static') {
    if (!v.weapons.length || v.stunT > RT.t) return;
    v.tgtT -= dt;
    if (v.tgtT <= 0) { v.tgtT = 0.7; v.tgt = RT.findTarget(v, v.baseId !== undefined ? G.WEAPONS[v.weapons[0]].range : 2500, true); if (v.tgt && v.tgt.kind === 'h' && Math.hypot(v.tgt.x - v.x, v.tgt.y - v.y) > (v.baseId !== undefined ? 700 : 350)) v.tgt = null; if (v.tgt && v.secret && Math.hypot(v.tgt.x - v.x, v.tgt.y - v.y) > 600 && !(v.hitT > 0)) v.tgt = null; }
    const t = v.tgt;
    if (t && !t.dead && !(t.kind === 'h' && t.veh) && !(t.protect > RT.t)) { const c = center(t, v), dist = Math.hypot(c.x - v.x, c.y - v.y, c.z - v.z), tt = dist / 1200, vx = t.vel ? t.vel.x : 0, vy = t.vel ? t.vel.y : 0, vz = t.vel ? t.vel.z : 0; const dx = c.x + vx * tt - v.x, dy = c.y + vy * tt - v.y, dz = c.z + vz * tt - v.z - 6; const l = Math.hypot(dx, dy, dz); v.turret = Math.atan2(dy, dx); RT.vehFire(v, 0, dx / l, dy / l, dz / l); }
    return;
  }
  if (v.stunT > RT.t && !v.driver) v.in = {};
  else if (v.ai === 'mil') RT.aiVehicle(v, dt);
  if (v.ai === 'boat') { if (!v.goal || Math.hypot(v.goal.x - v.x, v.goal.y - v.y) < 60) v.goal = W().randomWater(v.x, v.y, 300, 1500) || { x: v.x + 100, y: v.y }; const a = Math.atan2(v.goal.y - v.y, v.goal.x - v.x); v.in = { thr: 0.6, st: G.clamp(G.angNorm(a - v.yaw) * 2, -1, 1) }; }
  if (v.ai === 'flight' && G.Cmd) G.Cmd.aiMember(v, dt);
  if (v.crash > 0) {
    v.crash -= dt;
    v.pitch = Math.max(-0.8, v.pitch - dt * 0.25);
    if (v.q) RT.setEuler(v);
    const f = fwd(v);
    v.x += f.x * v.spd * dt; v.y += f.y * v.spd * dt; v.z += f.z * v.spd * dt - 8 * dt;
    if (Math.random() < 0.4) RT.fxAdd({ k: 's', x: v.x, y: v.y, z: v.z });
    if (v.crash <= 0 || v.z <= RT.floorAt(v.x, v.y, v.z) + 1 || W().blocked3(v.x, v.y, v.z)) RT.kill(v, v.lastAtt || null);
    return;
  }
  const inp = v.driver || v.ai ? v.in || {} : {};
  if (d.kind === 'ground') RT.physGround(v, inp, dt);
  else if (d.kind === 'ship') RT.physShip(v, inp, dt);
  else if (d.kind === 'mech') RT.physMech(v, inp, dt);
  else if (d.kind === 'heli') RT.physHeli(v, inp, dt);
  else if (v.ai === 'flight' || v.ai === 'mil') RT.physJetAI(v, dt);
  else RT.physJet(v, inp, dt);
  v.x = G.clamp(v.x, 5, W().PW - 5); v.y = G.clamp(v.y, 5, W().PH - 5);
  if (v.hp < v.maxHp * 0.3 && Math.random() < 0.1) RT.fxAdd({ k: 's', x: v.x, y: v.y, z: v.z + 1 });
};

RT.physGround = function (v, inp, dt) {
  const d = v.d, tile = W().tileAt(v.x, v.y), TT = W().TT;
  const onRoad = tile === TT.ROAD || tile === TT.BRIDGE || tile === TT.RUNWAY || tile === TT.PLAZA || tile === TT.BASE;
  const maxS = d.speed * (d.hover ? 1 : onRoad ? 1 : W().slow(tile) * (d.tank ? 1.1 : 0.8));
  const thr = inp.thr || 0;
  if (thr) v.spd += thr * d.accel * dt * (thr * v.spd < 0 ? 2.2 : 1);
  else v.spd *= 1 - dt * 0.8;
  v.spd = G.clamp(v.spd, -maxS * 0.35, maxS);
  const st = inp.st || 0;
  v.yaw += st * d.turn * dt * (d.tank ? 1 : G.clamp(v.spd / 6, -1, 1));
  const nx = v.x + Math.cos(v.yaw) * v.spd * dt, ny = v.y + Math.sin(v.yaw) * v.spd * dt;
  const rr = d.W * 0.45;
  if (d.hover) {
    if (!W().solidHover(nx, ny) && !W().solidHover(nx + rr, ny + rr) && !W().solidHover(nx - rr, ny - rr)) { v.x = nx; v.y = ny; } else v.spd *= -0.3;
    v.z = G.lerp(v.z, W().surface(v.x, v.y) + 1.6, Math.min(1, dt * 6));
    return;
  }
  // 외계 마더쉽 내부/외피 위: 평평한 바닥, 기둥·벽 충돌
  if (v.z > 20000 && RT.platformZ(v.x, v.y, v.z) > -1e8) {
    if (!RT.amsSolid(nx, ny, v.z, rr) && RT.platformZ(nx, ny, v.z) > -1e8) { v.x = nx; v.y = ny; } else v.spd *= -0.3;
    v.z = RT.floorAt(v.x, v.y, v.z);
    return;
  }
  // 경사
  const g0 = W().ground(v.x, v.y), g1 = W().ground(nx, ny), slope = (g1 - g0) / Math.max(0.01, Math.hypot(nx - v.x, ny - v.y));
  if (slope > 0.6) v.spd *= 0.9;
  if (!W().collides(nx, ny, rr)) { v.x = nx; v.y = ny; }
  else {
    if (Math.abs(v.spd) > 12 && !d.tank) RT.damage(v, Math.abs(v.spd) * 4, true, null);
    if (!W().collides(nx, v.y, rr)) v.x = nx; else if (!W().collides(v.x, ny, rr)) v.y = ny; else v.spd *= -0.3;
    v.spd *= 0.6;
  }
  v.z = W().ground(v.x, v.y);
  if (Math.abs(v.spd) > 4) for (const h of RT.humans) {
    if (h.dead || h.veh || Math.abs(h.x - v.x) > 8 || Math.abs(h.y - v.y) > 8) continue;
    // 차량 OBB 근사
    const dx = h.x - v.x, dy = h.y - v.y, lx = dx * Math.cos(-v.yaw) - dy * Math.sin(-v.yaw), ly = dx * Math.sin(-v.yaw) + dy * Math.cos(-v.yaw);
    if (Math.abs(lx) < d.L / 2 + 0.4 && Math.abs(ly) < d.W / 2 + 0.4 && !(v.runHit[h.id] > RT.t)) {
      v.runHit[h.id] = RT.t + 0.6;
      RT.damage(h, Math.abs(v.spd) * 6, true, v);
      h.x += Math.cos(v.yaw) * 2; h.y += Math.sin(v.yaw) * 2;
    }
  }
  for (const o of RT.vehicles) {
    if (o === v || o.dead || o.d.kind !== 'ground' || Math.abs(o.x - v.x) > 15 || Math.abs(o.y - v.y) > 15) continue;
    const dx = o.x - v.x, dy = o.y - v.y, dd = Math.hypot(dx, dy), mn = (d.L + o.d.L) * 0.3;
    if (dd < mn && dd > 0.01) {
      const push = (mn - dd) / 2;
      if (!W().collides(v.x - (dx / dd) * push, v.y - (dy / dd) * push, rr)) { v.x -= (dx / dd) * push; v.y -= (dy / dd) * push; }
      if (!W().collides(o.x + (dx / dd) * push, o.y + (dy / dd) * push, o.d.W * 0.45)) { o.x += (dx / dd) * push; o.y += (dy / dd) * push; }
      if (Math.abs(v.spd) > 8) { RT.damage(o, Math.abs(v.spd) * 3, true, v); v.spd *= 0.5; }
    }
  }
};

RT.nearestHostile = function (src, x, y, z, mode, r) {
  let best = null, bd = r;
  for (const t of RT.vehicles) {
    if (t.dead || !(t.driver || t.ai) || t === src) continue;
    if (mode !== 'any' && (mode === 'air' ? !isAir(t) : isAir(t))) continue;
    if ((mode === 'ship' || mode === 'naval') && t.d.kind !== 'ship') continue;
    if (mode === 'naval' && RT.subHidden(t) && Math.hypot(t.x - x, t.y - y) > 800) continue;
    if (!RT.hostile(src, t)) continue;
    const c = center(t, { x, y }), d = Math.hypot(c.x - x, c.y - y, mode === 'air' ? c.z - z : 0);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
};
// 함선: 수면 위 이동, 관성, 속도 비례 타효, 좌초
RT.physShip = function (v, inp, dt) {
  const d = v.d, thr = inp.thr || 0;
  if (thr) v.spd += thr * d.accel * dt * (thr * v.spd < 0 ? 1.5 : 1);
  else v.spd *= 1 - dt * 0.08;
  v.spd = G.clamp(v.spd, -d.speed * 0.3, d.speed * (d.sub && v.z < -4 ? 0.8 : 1));
  const rud = G.clamp(Math.abs(v.spd) / (d.speed * 0.25), 0.15, 1) * Math.sign(v.spd || 1);
  v.yaw += (inp.st || 0) * d.turn * dt * rud;
  v.roll = G.lerp(v.roll, -(inp.st || 0) * 0.06 * Math.min(1, Math.abs(v.spd) / d.speed), dt);
  const fx = Math.cos(v.yaw), fy = Math.sin(v.yaw), nx = v.x + fx * v.spd * dt, ny = v.y + fy * v.spd * dt;
  const bow = Math.sign(v.spd || 1) * d.L * 0.48;
  if (d.grav) {
    // 반중력 함선: 바다·육지 위를 떠서 항행 (고층 건물은 넘어감)
    const bx = nx + fx * bow, by = ny + fy * bow;
    const hiF = v.z > 20000 && RT.amsIn(nx, ny) ? RT.floorAt(nx, ny, v.z) : null;
    const want = v.spaceZ ? v.spaceZ - (v.alt || 0) : hiF !== null ? hiF + (v.z < G.AMS.z + G.AMS.H - 50 ? 40 : d.mother ? 1500 : 60) : Math.max(W().surface(bx, by), W().surface(nx, ny), W().buildingH(bx, by), W().buildingH(nx, ny)) + (d.mother ? 1500 : d.giant ? 120 : 30);
    v.alt = G.clamp((v.alt || 0) + (inp.up || 0) * (d.mother ? 250 : d.giant ? 120 : 25) * dt, 0, d.mother ? 12000 : d.space ? 15500 : d.giant ? 2500 : 600);
    if (nx > 100 && ny > 100 && nx < W().PW - 100 && ny < W().PH - 100) { v.x = nx; v.y = ny; } else v.spd *= -0.2;
    v.z = G.lerp(v.z, want + (hiF !== null && v.z < G.AMS.z + G.AMS.H - 50 ? Math.min(v.alt || 0, G.AMS.H - 400) : v.alt), Math.min(1, dt * 1.5));
    v.vel = { x: fx * v.spd, y: fy * v.spd, z: 0 };
    return;
  }
  if (W().isWater(nx + fx * bow, ny + fy * bow) && W().isWater(nx, ny)) { v.x = nx; v.y = ny; }
  else { if (Math.abs(v.spd) > 5 && !(v.groundT > RT.t)) { v.groundT = RT.t + 1.5; RT.damage(v, Math.abs(v.spd) * 25, true, null); if (v.driver) G.Net.notify(v.driver.pid, '⚠ 좌초! 후진(S)으로 빠져나오세요', 'bad'); } v.spd *= -0.2; }
  if (d.sub) {
    const floor = W().ground(v.x, v.y) + d.W * 0.6 + 2;
    v.depth = G.clamp((v.depth || 0) + (inp.up || 0) * (d.dive || 4) * dt, Math.max(floor, -(d.maxDepth || 300) * 1.15), 0);
    if ((v.depth || 0) <= floor + 0.5 && (inp.up || 0) < 0 && Math.abs(v.spd) > 4 && !(v.groundT > RT.t)) { v.groundT = RT.t + 1.5; RT.damage(v, Math.abs(v.spd) * 30, true, null); if (v.driver) G.Net.notify(v.driver.pid, '⚠ 해저에 충돌! 부상(Space)하세요', 'bad'); }
    v.z = v.depth;
    if (v.z < -(d.maxDepth || 300) && !(v.crushT > RT.t)) { v.crushT = RT.t + 1; RT.damage(v, v.maxHp * 0.04, true, null); if (v.driver) G.Net.notify(v.driver.pid, '⚠ 압궤 심도 초과! 선체 손상 — 부상하세요 (최대 ' + d.maxDepth + 'm)', 'bad'); }
  }
  else v.z = Math.sin(RT.t * 0.7 + v.id) * 0.3;
  v.vel = { x: fx * v.spd, y: fy * v.spd, z: 0 };
};
RT.physHeli = function (v, inp, dt) {
  const d = v.d, hi = v.z > 20000, g = hi ? RT.floorAt(v.x, v.y, v.z) : W().surface(v.x, v.y);
  const piloted = !!(v.driver || v.ai);
  const agl = v.z - g;
  if (piloted) {
    const mf = inp.mf || 0, ms = inp.ms || 0;
    const ax = Math.cos(v.yaw) * mf - Math.sin(v.yaw) * ms, ay = Math.sin(v.yaw) * mf + Math.cos(v.yaw) * ms;
    if (agl > 2) { v.vx += ax * d.accel * dt; v.vy += ay * d.accel * dt; }
    v.vz = G.lerp(v.vz, (inp.up || 0) * 9, dt * 2);
    v.pitch = G.lerp(v.pitch, -mf * 0.25, dt * 3); v.roll = G.lerp(v.roll, ms * 0.25, dt * 3);
  } else { v.vz = G.lerp(v.vz, -6, dt); v.pitch *= 0.95; v.roll *= 0.95; }
  v.vx *= 1 - dt * 0.4; v.vy *= 1 - dt * 0.4;
  const s = Math.hypot(v.vx, v.vy);
  if (s > d.speed) { v.vx *= d.speed / s; v.vy *= d.speed / s; }
  const nx = v.x + v.vx * dt, ny = v.y + v.vy * dt, nz = v.z + v.vz * dt;
  if ((hi ? RT.amsSolid(nx, ny, nz, d.L * 0.4) : W().blocked3(nx, ny, nz)) && nz > (hi ? g : W().ground(nx, ny)) + 0.5) {
    if (s > 15) RT.damage(v, s * 15, true, v.lastAtt);
    v.vx *= -0.3; v.vy *= -0.3;
  } else { v.x = nx; v.y = ny; v.z = nz; }
  if (v.z <= g) { if (v.vz < -8) RT.damage(v, -v.vz * 40, true, null); v.z = g; v.vz = Math.max(0, v.vz); v.vx *= 0.8; v.vy *= 0.8; }
  v.z = Math.min(v.z, hi ? G.AMS.z + G.AMS.H + 6000 : 2500);
  v.spd = s; v.vel = { x: v.vx, y: v.vy, z: v.vz };
};

// 플레이어 전투기: 쿼터니언 비행 모델 (양력·실속·뱅크 선회·중력)
const _q = new Q();
RT.physJet = function (v, inp, dt) {
  const d = v.d, piloted = !!v.driver;
  const g = Math.max(W().surface(v.x, v.y), v.z >= RT.platformZ(v.x, v.y, v.z) - 5 ? RT.platformZ(v.x, v.y, v.z) : -1e9);
  const gear = 1.6;
  const onGround = v.z <= g + gear + 0.05;
  let { f, r } = RT.fromQuat(v);
  const eff = G.clamp(v.spd / (d.stall * 1.3), 0.12, 1);
  if (piloted) {
    const canRotate = !onGround || v.spd > d.stall * 0.85 || d.vtol;
    if (canRotate) {
      _q.setFromAxisAngle(AZ, inp.sp * d.pitchRate * eff * dt); v.q.multiply(_q);
      if (!onGround || d.vtol) { _q.setFromAxisAngle(AX, inp.sr * d.rollRate * dt); v.q.multiply(_q); }
    }
    _q.setFromAxisAngle(AY, -inp.sy * d.yawRate * dt * (onGround ? 1.5 : 1)); v.q.multiply(_q);
  } else v.thr = Math.max(0, v.thr - dt * 0.2);
  ({ f, r } = RT.fromQuat(v));
  // 뱅크 선회
  if (!onGround) { _q.setFromAxisAngle(AY, r.y * 1.0 * eff * dt * (9.81 / Math.max(40, v.spd)) * 12); v.q.premultiply(_q); }
  // 실속 (반중력기는 실속 없음, 수직 이동)
  let sink = 0;
  if (d.vtol) { const k = (inp.up || 0); v.vtolZ = G.lerp(v.vtolZ || 0, k * 25, dt * 3); sink = -v.vtolZ; }
  else if (!onGround && v.spd < d.stall) {
    const k = 1 - v.spd / d.stall;
    _q.setFromAxisAngle(AZ, -k * 1.3 * dt); v.q.multiply(_q);
    sink = k * 25;
  }
  v.q.normalize();
  ({ f, r } = RT.fromQuat(v));
  const drag = d.thrust / (d.speed * d.speed);
  const thin = !d.space && !d.vtol && v.z > 9000 && v.z < 20000 ? Math.max(0.05, 1 - (v.z - 9000) / 2500) : 1;
  v.spd += (v.thr * d.thrust * thin - drag * v.spd * v.spd * (onGround ? 1 : 1 + Math.abs(inp.sp || 0) * 0.6) - GRAV * f.y - (onGround && v.thr < 0.25 ? 12 : 0)) * dt;
  v.spd = Math.max(0, v.spd);
  v.vel = { x: f.x * v.spd, y: f.z * v.spd, z: f.y * v.spd - sink };
  let nx = v.x + v.vel.x * dt, ny = v.y + v.vel.y * dt, nz = v.z + v.vel.z * dt;
  const plat = RT.platformZ(nx, ny, v.z), onPlat = plat > -1e8 && v.z >= plat - 5;
  const gN = onPlat ? plat : W().surface(nx, ny);
  if (nz <= gN + gear) {
    const tile = W().tileAt(nx, ny), TT = W().TT;
    const flatOk = onPlat || (tile !== TT.BUILD && tile !== TT.FOREST && tile !== TT.WATER);
    const gentle = d.vtol ? v.vel.z > -15 : v.vel.z > -6 && Math.abs(v.roll) < 0.35 && v.pitch > -0.12;
    if (!flatOk || !gentle) { RT.kill(v, v.lastAtt || null); return; }
    nz = gN + gear;
    if (v.pitch < 0 || v.roll !== 0) { v.pitch = Math.max(0, v.pitch); v.roll = 0; RT.setEuler(v); }
    if (tile !== TT.RUNWAY && tile !== TT.ROAD && v.spd > 30) v.spd *= 1 - dt * 0.8;
  }
  if ((W().blocked3(nx, ny, nz) || (nz > 20000 && RT.amsSolid(nx, ny, nz, d.L * 0.4))) && nz > gN + gear + 0.5) { RT.kill(v, v.lastAtt || null); return; }
  v.x = nx; v.y = ny; v.z = Math.min(nz, v.z > 20000 ? 40000 : d.space || d.vtol ? 30000 : 12000);
  // 맵 경계 → 자동 선회
  const m = 200;
  if (v.x < m || v.y < m || v.x > W().PW - m || v.y > W().PH - m) { _q.setFromAxisAngle(AY, 0.8 * dt); v.q.premultiply(_q); }
};

// AI 항공기: 운동학 모델
RT.physJetAI = function (v, dt) {
  const d = v.d, o = v.nav || { x: v.x + Math.cos(v.yaw) * 500, y: v.y + Math.sin(v.yaw) * 500, z: v.z, spd: d.speed * 0.7 };
  const dx = o.x - v.x, dy = o.y - v.y, hd = Math.hypot(dx, dy);
  const desYaw = Math.atan2(dy, dx), maxTurn = (GRAV * 6) / Math.max(60, v.spd);
  const dyaw = G.angNorm(desYaw - v.yaw), tr = G.clamp(dyaw * 1.8, -maxTurn, maxTurn);
  v.yaw += tr * dt;
  v.roll = G.lerp(v.roll, G.clamp(Math.atan((tr * v.spd) / GRAV), -1.35, 1.35), dt * 3);
  const g = RT.floorAt(v.x, v.y, v.z), ahead = RT.floorAt(v.x + Math.cos(v.yaw) * v.spd * 3, v.y + Math.sin(v.yaw) * v.spd * 3, v.z);
  let desPitch = G.clamp(Math.atan2(o.z - v.z, Math.max(150, hd)), -0.5, 0.45);
  if (v.z < Math.max(g, ahead) + 90) desPitch = Math.max(desPitch, 0.35);
  v.pitch = G.lerp(v.pitch, desPitch, dt * 2);
  v.spd = G.lerp(v.spd, G.clamp(o.spd, d.stall * 1.2, d.speed), dt * 0.8);
  const f = fwd(v);
  v.vel = { x: f.x * v.spd, y: f.y * v.spd, z: f.z * v.spd };
  v.x += v.vel.x * dt; v.y += v.vel.y * dt; v.z += v.vel.z * dt;
  if (v.z > 20000 && RT.amsIn(v.x, v.y)) { const A = G.AMS, top = v.z >= A.z + A.H - 50; if (!top) { if (v.z < A.z + 25) { v.z = A.z + 25; v.pitch = Math.max(v.pitch, 0.2); } if (v.z > A.z + A.H - 130) { v.z = A.z + A.H - 130; v.pitch = Math.min(v.pitch, -0.1); } } else if (v.z < A.z + A.H + 25) { v.z = A.z + A.H + 25; v.pitch = Math.max(v.pitch, 0.2); } RT.setEuler(v); return; }
  if (v.z < W().surface(v.x, v.y) + 3 || W().blocked3(v.x, v.y, v.z)) { RT.kill(v, v.lastAtt || null); return; }
  RT.setEuler(v);
};

RT.aiTraffic = function (v, dt) {
  const T0 = W().T, tx = Math.floor(v.x / T0), ty = Math.floor(v.y / T0);
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  if (v.dir === undefined) v.dir = 0;
  const [dx, dy] = dirs[v.dir];
  const cx = tx * T0 + T0 / 2, cy = ty * T0 + T0 / 2;
  let blocked = false;
  const ax = v.x + dx * 7, ay = v.y + dy * 7;
  for (const h of RT.humans) if (!h.dead && !h.veh && Math.abs(h.x - ax) < 3.5 && Math.abs(h.y - ay) < 3.5) { blocked = true; break; }
  if (!blocked) for (const o of RT.vehicles) if (o !== v && !o.dead && o.d.kind === 'ground' && Math.abs(o.x - ax) < 4 && Math.abs(o.y - ay) < 4) { blocked = true; break; }
  v.spd = G.lerp(v.spd, blocked ? 0 : 13, dt * 2);
  v.yaw = turnTo(v.yaw, Math.atan2(dy, dx), 4, dt);
  // 우측 차선 (진행 방향 오른쪽 4m)
  const lane = 4, lx = cx - dy * lane, ly = cy + dx * lane;
  const near = Math.abs(v.x - lx) < 1.2 && Math.abs(v.y - ly) < 1.2;
  if (near && v.lastTile !== tx + ty * 1000) {
    v.lastTile = tx + ty * 1000;
    const isRoad = (x, y) => { const t = W().tile(x, y); return t === W().TT.ROAD || t === W().TT.BRIDGE; };
    const opts = [0, 1, 2, 3].filter((i) => i !== (v.dir + 2) % 4 && isRoad(tx + dirs[i][0], ty + dirs[i][1]));
    if (!isRoad(tx + dx, ty + dy) || (opts.length > 1 && Math.random() < 0.25)) v.dir = opts.length ? G.pick(opts) : (v.dir + 2) % 4;
  }
  const [ndx, ndy] = dirs[v.dir];
  const tlx = cx - ndy * lane, tly = cy + ndx * lane;
  if (ndx) v.y = G.lerp(v.y, tly, dt * 3); else v.x = G.lerp(v.x, tlx, dt * 3);
  v.x += ndx * v.spd * dt; v.y += ndy * v.spd * dt;
  v.z = W().ground(v.x, v.y);
};

// ------------------------------------------------------------ AI
RT.findTarget = function (e, range, canAir) {
  let best = null, bd = range;
  for (const h of RT.humans) {
    if (h.dead || h.veh || Math.abs(h.x - e.x) > bd || Math.abs(h.y - e.y) > bd) continue;
    if (h.protect > RT.t || Math.abs(h.z - e.z) > 2500) continue;
    const dd = Math.hypot(h.x - e.x, h.y - e.y);
    if (h.fac >= 0 && dd > 60 && G.S.nations[h.fac] && G.S.nations[h.fac].techs.fut_camo) continue;
    if (dd < bd && RT.hostile(e, h)) { bd = dd; best = h; }
  }
  for (const v of RT.vehicles) {
    if (v.dead || !(v.driver || v.ai) || v.ai === 'traffic' || v.sat !== undefined) continue;
    if (Math.abs(v.x - e.x) > bd + 500 || Math.abs(v.y - e.y) > bd + 500 || Math.abs(v.z - e.z) > 4000) continue;
    const air = isAir(v);
    if (air && !canAir) continue;
    if (v.d.sub && v.z < -4 && RT.subHidden(v) && !(e.kind === 'v' && e.weapons && (e.weapons.includes('v_torp') || e.weapons.includes('v_htorp') || e.weapons.includes('v_sbtorp')) && Math.hypot(v.x - e.x, v.y - e.y) < 1200 * (1 - (v.d.quiet || 0) * 0.5))) continue;
    if (v.d.stealth && Math.random() < 0.6) continue;
    const dd = Math.hypot(v.x - e.x, v.y - e.y, air ? (v.z - e.z) * 0.5 : 0);
    if (dd < bd && RT.hostile(e, v)) { bd = dd; best = v; }
  }
  return best;
};

RT.aiHuman = function (h, dt) {
  h.moving = 0;
  if (h.role === 'civ') {
    if (h.runT <= 0) for (const n of RT.noise) if (Math.abs(n.x - h.x) < 80 && Math.abs(n.y - h.y) < 80) { h.runT = 5; h.fleeX = n.x; h.fleeY = n.y; break; }
    if (h.runT > 0) {
      h.runT -= dt;
      const a = Math.atan2(h.y - (h.fleeY || h.y), h.x - (h.fleeX || h.x + 1));
      RT.moveToward(h, h.x + Math.cos(a) * 20, h.y + Math.sin(a) * 20, 5, dt);
      h.yaw = a;
      return;
    }
    if (!h.goal || Math.hypot(h.goal.x - h.x, h.goal.y - h.y) < 2) h.goal = W().randomWalkable(h.x, h.y, 10, 60) || { x: h.x, y: h.y };
    const g = h.goal;
    RT.moveToward(h, g.x, g.y, h.speed, dt);
    h.yaw = Math.atan2(g.y - h.y, g.x - h.x);
    return;
  }
  const W0 = G.WEAPONS[h.weapon];
  h.tgtT -= dt;
  if (h.tgtT <= 0) {
    h.tgtT = 0.4 + Math.random() * 0.3;
    const t = RT.findTarget(h, Math.min(W0.range, 350), W0.airHit);
    h.tgt = t;
    h.los = t ? W().los3(h.x, h.y, h.z + 1.5, t.x, t.y, center(t).z) : false;
  }
  let t = h.tgt;
  if (t && (t.dead || (t.kind === 'h' && t.veh) || Math.hypot(t.x - h.x, t.y - h.y) > 500)) t = h.tgt = null;
  if (t) {
    const c = center(t), d = Math.hypot(c.x - h.x, c.y - h.y), a = Math.atan2(c.y - h.y, c.x - h.x);
    h.yaw = turnTo(h.yaw, a, 5, dt);
    h.pitch = Math.atan2(c.z - h.z - 1.45, d);
    if (!h.los || d > Math.min(W0.range, 350) * 0.7) RT.moveToward(h, c.x, c.y, h.speed, dt);
    else if (Math.random() < 0.5) tryMove(h, a + h.side * Math.PI / 2, h.speed * 0.4 * dt);
    // 반중력 보병 AI: 도약으로 회피·접근, 가끔 점프
    const hn = h.fac >= 0 ? G.S.nations[h.fac] : null;
    if (hn && hn.techs.fut_gravpack && (h.blinkT || 0) < RT.t) {
      h.blinkT = RT.t + G.rand(2.5, 5);
      const side = a + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2 + (d > 120 ? -Math.sign(G.angNorm(a)) * 0 : 0);
      const toward = d > 150 && Math.random() < 0.5;
      RT.blink(h, Math.cos(toward ? a : side), Math.sin(toward ? a : side), 0, toward ? 35 : 18);
      if (Math.random() < 0.4) { h.air = true; h.vz = 10; }
    }
    if (h.los && d < W0.range && Math.abs(G.angNorm(h.yaw - a)) < 0.2) {
      const tt = d / W0.speed, vx = t.vel ? t.vel.x : t.kind === 'v' ? Math.cos(t.yaw) * t.spd : 0, vy = t.vel ? t.vel.y : t.kind === 'v' ? Math.sin(t.yaw) * t.spd : 0;
      const err = 1 + d * 0.012; // AI 조준 오차
      RT.humanFire(h, c.x + vx * tt + (Math.random() - 0.5) * err, c.y + vy * tt + (Math.random() - 0.5) * err, c.z + (Math.random() - 0.5) * err * 0.5 + 0.5 * GRAV * tt * tt);
    }
    return;
  }
  if (h.role === 'squad') {
    const L = h.leader;
    if (!L || L.dead) { h.dead = true; return; }
    const fo = L.veh || L, d = Math.hypot(fo.x - h.x, fo.y - h.y);
    if (d > 250) { const p = W().randomWalkable(fo.x, fo.y, 8, 25); if (p) { h.x = p.x; h.y = p.y; } }
    if (d > 6) RT.moveToward(h, fo.x + Math.cos(h.id) * 4, fo.y + Math.sin(h.id) * 4, d > 30 ? 6 : 4, dt);
    h.yaw = Math.atan2(fo.y - h.y, fo.x - h.x);
    return;
  }
  if (!h.goal || Math.hypot(h.goal.x - h.x, h.goal.y - h.y) < 4) {
    if (h.front && h.objective) h.goal = W().randomWalkable(h.objective.x, h.objective.y, 0, 60) || h.objective;
    else h.goal = W().randomWalkable(h.home ? h.home.x : h.x, h.home ? h.home.y : h.y, 10, 120) || { x: h.x, y: h.y };
  }
  const g = h.goal;
  RT.moveToward(h, g.x, g.y, h.speed * (h.front ? 1 : 0.5), dt);
  h.yaw = turnTo(h.yaw, Math.atan2(g.y - h.y, g.x - h.x), 4, dt);
  h.pitch = 0;
};

RT.aiShip = function (v, dt) {
  const d = v.d;
  v.tgtT -= dt;
  if (v.tgtT <= 0) {
    v.tgtT = 0.8;
    v.tgt = RT.findTarget(v, 7000, true);
    v.los = v.tgt ? W().los3(v.x, v.y, v.z + d.H * 0.6, v.tgt.x, v.tgt.y, center(v.tgt, v).z) : false;
  }
  let t = v.tgt;
  if (t && (t.dead || (t.kind === 'h' && t.veh))) t = v.tgt = null;
  const goal = t ? center(t, v) : v.objective || v.goal;
  v.in = {};
  if (goal) {
    const dist = Math.hypot(goal.x - v.x, goal.y - v.y);
    let a = Math.atan2(goal.y - v.y, goal.x - v.x);
    if (t && dist < 2500) a += Math.PI / 2 * (v.side || 1); // 측면 기동 (함포 사격)
    const look = Math.max(200, d.L * 2);
    let pick = null;
    for (const off of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2]) { const b = a + off; if (d.grav) { pick = a; break; } if (W().isWater(v.x + Math.cos(b) * look, v.y + Math.sin(b) * look) && W().isWater(v.x + Math.cos(b) * look * 0.5, v.y + Math.sin(b) * look * 0.5)) { pick = b; break; } }
    if (pick === null) { v.in.thr = -0.5; v.in.st = 1; }
    else { v.in.st = G.clamp(G.angNorm(pick - v.yaw) * 2, -1, 1); v.in.thr = t || dist > 300 ? 1 : 0; }
    if (d.sub) { const want = t ? -Math.min((d.maxDepth || 300) * 0.4, 260) : -30, fl = W().ground(v.x, v.y) + 20; const w2 = Math.max(want, fl); v.in.up = v.z > w2 + 3 ? -1 : v.z < w2 - 3 ? 1 : 0; }
  }
  if (d.asw && !(v.pingT > RT.t) && RT.vehicles.some((o) => o.d.sub && !o.dead && o.fac !== v.fac && Math.hypot(o.x - v.x, o.y - v.y) < 7000)) { v.pingT = RT.t + 7; RT.sonarPing(v, 8000); }
  if (!t) return;
  const c = center(t, v), dist = Math.hypot(c.x - v.x, c.y - v.y), air = isAir(t);
  if (d.grav && dist > 2500 && (v.boostT || 0) < RT.t) { v.boostT = RT.t + 8; RT.fxAdd({ k: 'wp', x: v.x, y: v.y, z: v.z, r: d.L * 0.3 }); const a = Math.atan2(v.y - c.y, v.x - c.x); v.x = c.x + Math.cos(a) * 1200; v.y = c.y + Math.sin(a) * 1200; RT.fxAdd({ k: 'wp', x: v.x, y: v.y, z: v.z, r: d.L * 0.3 }); }
  // 함포
  const gx = v.x + Math.cos(v.yaw) * d.L * 0.3, gy = v.y + Math.sin(v.yaw) * d.L * 0.3, ta = Math.atan2(c.y - gy, c.x - gx);
  v.turret = turnTo(v.turret, ta, 0.8, dt);
  v.weapons.forEach((wk, i) => {
    const W0 = G.WEAPONS[wk];
    if (v.mag[i] <= 0 || dist > W0.range) return;
    if (W0.homing === 'air' && !air) return;
    if (W0.homing && W0.homing !== 'air' && air) return;
    if ((W0.homing === 'ship' || W0.homing === 'naval') && t.d && t.d.kind !== 'ship') return;
    if (W0.asroc && !(t.d && t.d.sub)) return;
    if (W0.arc) v._aimPt = [c.x, c.y, c.z];
    if (W0.dc) { if (!(t.d && t.d.sub) || dist > 350) return; RT.vehFire(v, i, 0, 0, 0); return; }
    if (W0.nuke) return;
    if (wk === 'v_ciws' && (!air || dist > 1800)) return;
    if (W0.homing) { if ((v['_m' + i] || 0) > RT.t) return; v['_m' + i] = RT.t + (W0.homing === 'air' ? 3 : 8); const l = Math.hypot(c.x - v.x, c.y - v.y) || 1; RT.vehFire(v, i, (c.x - v.x) / l, (c.y - v.y) / l, 0.4, t); return; }
    if (Math.abs(G.angNorm(v.turret - ta)) > 0.05 || !v.los) return;
    const tt = dist / W0.speed;
    v.gunPitch = G.clamp(Math.atan2(c.z - v.z - d.H * 0.35 + 0.5 * GRAV * tt * tt, dist), -0.1, 0.8);
    const err = air ? 0.01 : 0.004;
    RT.vehFire(v, i, Math.cos(v.turret + G.rand(-err, err)) * Math.cos(v.gunPitch), Math.sin(v.turret + G.rand(-err, err)) * Math.cos(v.gunPitch), Math.sin(v.gunPitch));
  });
};
RT.aiVehicle = function (v, dt) {
  const d = v.d;
  if (d.kind === 'ship') return RT.aiShip(v, dt);
  if (d.kind === 'mech') return RT.aiMech(v, dt);
  v.tgtT -= dt;
  if (v.tgtT <= 0) {
    v.tgtT = 0.5;
    v.tgt = RT.findTarget(v, d.kind === 'ground' ? (v.weapons[0] && G.WEAPONS[v.weapons[0]].arc ? 6000 : 1200) : 1500, d.kind !== 'ground' || v.weapons.includes('v_mg'));
    v.los = v.tgt ? W().los3(v.x, v.y, v.z + (d.kind === 'ground' ? d.H : 0), v.tgt.x, v.tgt.y, center(v.tgt).z) : false;
  }
  let t = v.tgt;
  if (t && (t.dead || (t.kind === 'h' && t.veh))) t = v.tgt = null;
  const goal = t || v.goal || v.objective;
  v.in = {};
  if (!goal || !v.weapons.length) return;
  const c = t ? center(t) : { x: goal.x, y: goal.y, z: W().ground(goal.x, goal.y) };
  const dx = c.x - v.x, dy = c.y - v.y, dist = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  if (d.kind === 'ground') {
    const arcV = v.weapons[0] && G.WEAPONS[v.weapons[0]].arc;
    const want = t ? (arcV ? (dist > 5000 ? 1 : 0) : dist > 700 || !v.los ? 1 : 0) : dist > 25 ? 1 : 0;
    const diff = G.angNorm(a - v.yaw);
    v.in.st = G.clamp(diff * 2, -1, 1);
    v.in.thr = want ? (Math.abs(diff) < 1.2 ? 1 : 0.3) : 0;
    if (v.revT > 0) { v.revT -= dt; v.in.thr = -1; v.in.st = -v.in.st; }
    else if (want && Math.abs(v.spd) < 1) { v.stuckT += dt; if (v.stuckT > 2) { v.revT = 1.5; v.stuckT = 0; } } else v.stuckT = 0;
    if (t) {
      v.turret = d.turret ? turnTo(v.turret, a, 0.8, dt) : v.yaw;
      const W0 = G.WEAPONS[v.weapons[0]], tt = dist / W0.speed;
      v.gunPitch = G.clamp(Math.atan2(c.z - v.z - d.H * 0.85 + 0.5 * GRAV * tt * tt, dist), -0.15, 0.6);
      v._aimPt = [c.x, c.y, c.z];
      if (G.WEAPONS[v.weapons[0]].arc && dist > 600 && dist < G.WEAPONS[v.weapons[0]].range && Math.abs(G.angNorm(v.turret - a)) < 0.2) RT.vehFire(v, 0, Math.cos(a), Math.sin(a), 0.8);
      else if (v.los && Math.abs(G.angNorm(v.turret - a)) < 0.06) {
        const dir = { x: Math.cos(v.turret) * Math.cos(v.gunPitch), y: Math.sin(v.turret) * Math.cos(v.gunPitch), z: Math.sin(v.gunPitch) };
        const anti = G.WEAPONS[v.weapons[0]].anti;
        if (t.kind === 'v' || !anti || dist > 150) RT.vehFire(v, 0, dir.x, dir.y, dir.z);
        if (v.weapons[1] && (t.kind === 'h' || isAir(t))) RT.vehFire(v, 1, dir.x, dir.y, dir.z);
      }
    } else v.turret = turnTo(v.turret, v.yaw, 0.6, dt);
  } else if (d.kind === 'heli') {
    const desired = t ? 450 : 30, cruise = W().surface(v.x, v.y) + (t ? 80 : 120);
    if (dist > desired) { v.in.mf = 1; }
    else if (t) v.in.ms = 0.6;
    v.in.up = G.clamp((Math.max(cruise, W().buildingH(v.x, v.y) + 30) - v.z) / 20, -1, 1);
    v.yaw = turnTo(v.yaw, a, 1.2, dt);
    if (t && dist < 1500 && Math.abs(G.angNorm(v.yaw - a)) < 0.15) {
      const dz = c.z - v.z, l = Math.hypot(dx, dy, dz);
      v.weapons.forEach((w, i) => { if (i === 0 || t.kind === 'v' || Math.random() < 0.03) RT.vehFire(v, i, dx / l, dy / l, dz / l, t); });
    }
  } else if (d.kind === 'jet') {
    // 단독 공중 전력 (편대 외)
    G.Cmd && G.Cmd.dogfight(v, t, dt, goal);
  }
};

// ------------------------------------------------------------ 투사체 (구간-구 교차 판정)
RT.updProjs = function (dt) {
  for (const p of RT.projs) {
    if (p.dead) continue;
    p.life -= dt;
    if (RT.satAbsorb(p) || RT.domeAbsorb(p)) continue;
    if (p.climbT > 0) { p.climbT -= dt; if (p.cruise) p.vz = G.clamp((p.cruise - p.z) * 0.5, -40, 40); }
    else if (p.tpoint) {
      const s = Math.hypot(p.vx, p.vy, p.vz), tx = p.tpoint.x - p.x, ty = p.tpoint.y - p.y, tz = p.tpoint.z - p.z, tl = Math.hypot(tx, ty, tz) || 1;
      const k = Math.min(1, (p.turn || 1.5) * dt);
      let nx = p.vx / s + (tx / tl - p.vx / s) * k, ny = p.vy / s + (ty / tl - p.vy / s) * k, nz = p.vz / s + (tz / tl - p.vz / s) * k;
      const nl = Math.hypot(nx, ny, nz); p.vx = (nx / nl) * s; p.vy = (ny / nl) * s; p.vz = (nz / nl) * s;
      if (tl < s * dt * 1.5) { p.x = p.tpoint.x; p.y = p.tpoint.y; p.z = p.tpoint.z; RT.impact(p, null); continue; }
      if ((p.cruise || p.cruiseAlt) && Math.hypot(tx, ty) > 900) { const ca = Math.max(W().surface(p.x, p.y), W().surface(p.x + p.vx, p.y + p.vy)) + 60; p.vz = G.clamp((ca - p.z) * 1.2, -80, 80); }
    }
    if (p.homing && p.target && !p.target.dead) {
      const c = center(p.target), s = Math.hypot(p.vx, p.vy, p.vz);
      let tx = c.x - p.x, ty = c.y - p.y, tz = c.z - p.z;
      const tl = Math.hypot(tx, ty, tz);
      if (tl > 1) {
        tx /= tl; ty /= tl; tz /= tl;
        const k = Math.min(1, 3.2 * dt);
        let nx = p.vx / s + (tx - p.vx / s) * k, ny = p.vy / s + (ty - p.vy / s) * k, nz = p.vz / s + (tz - p.vz / s) * k;
        const nl = Math.hypot(nx, ny, nz);
        p.vx = (nx / nl) * s; p.vy = (ny / nl) * s; p.vz = (nz / nl) * s;
      }
      if (p.target.d && p.target.d.stealth && Math.random() < 0.01) p.target = null;
    }
    if (p.kind === 'missile') { const s = Math.hypot(p.vx, p.vy, p.vz); if (s < 900) { const k = 1 + dt * 0.6; p.vx *= k; p.vy *= k; p.vz *= k; } }
    p.vz -= GRAV * p.grav * dt;
    if (p.kind === 'torpedo') {
      const fl = W().ground(p.x, p.y) + 2;
      if (!p.target || p.target.dead) { p.vz = G.clamp((-6 - p.z) * 0.6, -15, 15); }
      if (p.z > -1.5) { p.z = -1.5; if (p.vz > 0) p.vz = 0; }
      if (p.z < fl) { RT.impact(p, null); continue; }
      if (Math.random() < 0.15) RT.fxAdd({ k: 'bb', x: p.x, y: p.y, z: p.z });
    }
    if (p.dc && p.z < 0) {
      p.vx *= 0.92; p.vy *= 0.92; p.vz = -9; p.grav = 0;
      const near = RT.vehicles.some((o) => !o.dead && o.d.sub && o.fac !== p.fac && Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) < 22);
      if (near || p.z <= p.dcDepth || p.z < W().ground(p.x, p.y) + 3) { RT.impact(p, null); continue; }
    }
    if (p.underwater && p.kind !== 'torpedo' && !p.dc && p.z > 0.5) p.underwater = false;
    // 함정 CIWS / 함대공 요격
    if (p.kind === 'missile' && p.t0 === undefined) p.t0 = RT.t;
    if (p.kind === 'missile' && !p.hyper && RT.t - p.t0 > 0.8) {
      let shot = false;
      for (const v of RT.vehicles) {
        if (v.dead || v.d.kind !== 'ship' || !(v.driver || v.ai) || v === p.owner || Math.abs(v.x - p.x) > 2500 || Math.abs(v.y - p.y) > 2500) continue;
        if (p.owner && !RT.hostile(v, p.owner)) continue;
        const dd = Math.hypot(v.x - p.x, v.y - p.y), ci = v.weapons.indexOf('v_ciws'), sa = v.weapons.indexOf('v_sam');
        let ch = 0;
        if (ci >= 0 && v.mag[ci] > 0 && dd < 1500) { ch += 0.8 * dt; v.mag[ci] = Math.max(0, v.mag[ci] - 1); }
        if (sa >= 0 && v.mag[sa] > 0 && dd < 2500 && dd > 600) ch += 0.5 * dt;
        if (Math.random() < ch * (v.vt === 'aegis' ? 1.6 : 1)) { shot = true; RT.fxAdd({ k: 'x', x: p.x, y: p.y, z: p.z, r: 5 }); break; }
      }
      if (shot) { p.dead = true; continue; }
    }
    const x0 = p.x, y0 = p.y, z0 = p.z, x1 = p.x + p.vx * dt, y1 = p.y + p.vy * dt, z1 = p.z + p.vz * dt;
    // 지형/건물
    const seg = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.max(1, Math.ceil(seg / 4));
    let wallT = 2;
    if (p.kind === 'torpedo') { for (let i = 1; i <= n; i++) { const k = i / n; if (!W().isWater(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k)) { wallT = k; break; } } }
    else for (let i = 1; i <= n; i++) { const k = i / n; if ((z0 > 20000 && RT.amsWall(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, z0 + (z1 - z0) * k)) || W().blocked3(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, z0 + (z1 - z0) * k) || z0 + (z1 - z0) * k < (p.underwater ? W().ground(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k) : 0)) { wallT = k; break; } }
    // 엔티티
    let hit = null, hitT = wallT;
    const own = p.owner, ownDriver = own && own.driver;
    const test = (e) => {
      const c = center(e, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 });
      const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, fx = x0 - c.x, fy = y0 - c.y, fz = z0 - c.z;
      const aa = dx * dx + dy * dy + dz * dz, bb = 2 * (fx * dx + fy * dy + fz * dz), cc = fx * fx + fy * fy + fz * fz - c.r * c.r;
      if (cc < 0) return 0;
      const disc = bb * bb - 4 * aa * cc;
      if (disc < 0 || aa === 0) return null;
      const t = (-bb - Math.sqrt(disc)) / (2 * aa);
      return t >= 0 && t <= 1 ? t : null;
    };
    const minx = Math.min(x0, x1) - 30, maxx = Math.max(x0, x1) + 30, miny = Math.min(y0, y1) - 30, maxy = Math.max(y0, y1) + 30;
    const byPlayer = own && (own.pid || (ownDriver && ownDriver.pid));
    if (p.kind !== 'torpedo') for (const h of RT.humans) {
      if (h.dead || h.veh || h === own || h === ownDriver || h.x < minx || h.x > maxx || h.y < miny || h.y > maxy) continue;
      if (!p.pside && h.fac === p.fac && h.role !== 'civ' && !h.pid) continue;
      if (p.pside && h.pside && !byPlayer) continue;
      if (h.pid && own && (own.pid || ownDriver) && !RT.hostile(own, h)) continue;
      const t = test(h);
      if (t !== null && t < hitT) { hitT = t; hit = h; }
    }
    for (const v of RT.vehicles) {
      const sm = v.d.kind === 'ship' ? v.d.L / 2 : 0;
      if (v.dead || v === own || v.podAtt || v.x < minx - sm || v.x > maxx + sm || v.y < miny - sm || v.y > maxy + sm) continue;
      if ((p.kind === 'torpedo') !== (v.d.kind === 'ship') && p.kind === 'torpedo') continue;
      if (v.d.sub && v.z < -4 && p.kind !== 'torpedo') continue;
      if (p.dc) continue;
      if (isAir(v) && p.kind === 'shell') continue;
      if (v.d.kind === 'jet' && isAir(v) && !p.aa && p.kind !== 'rocket') continue;
      if (!p.pside && v.fac === p.fac && (v.driver || v.ai)) continue;
      if (p.pside && v.pside && !byPlayer) continue;
      const t = test(v);
      if (t !== null && t < hitT) { hitT = t; hit = v; }
    }
    if (hit || wallT <= 1) {
      p.x = x0 + (x1 - x0) * Math.min(1, hitT); p.y = y0 + (y1 - y0) * Math.min(1, hitT); p.z = z0 + (z1 - z0) * Math.min(1, hitT);
      RT.impact(p, hit);
      continue;
    }
    p.x = x1; p.y = y1; p.z = z1;
    if (p.kind === 'missile' && p.target && Math.hypot(p.target.x - p.x, p.target.y - p.y, p.target.z - p.z) < 8) { RT.impact(p, p.target); continue; } // 근접신관
    if (p.life <= 0) { if (p.splash) RT.impact(p, null); else p.dead = true; }
  }
  RT.projs = RT.projs.filter((p) => !p.dead);
};
RT.juggBlast = function (x, y, z, rad, dmg, att, fxk) {
  const ctx0 = RT._dmgCtx; RT._dmgCtx = { x, y, jugg: true, msFac: ctx0 && ctx0.msFac !== undefined ? ctx0.msFac : RT.msFacOf(att) };
  try { RT.juggBlast0(x, y, z, rad, dmg, att, fxk); } finally { RT._dmgCtx = ctx0; }
};
RT.juggBlast0 = function (x, y, z, rad, dmg, att, fxk) {
  if (fxk !== false) RT.fxAdd({ k: fxk || 'jx', x, y, z, r: rad });
  const Wd = W(), rt = Math.ceil(rad / Wd.T);
  const cx = Math.floor(x / Wd.T), cy = Math.floor(y / Wd.T);
  let nC = 0;
  if (z < 12000) for (let dy = -rt; dy <= rt; dy++) for (let dx = -rt; dx <= rt; dx++) { if (dx * dx + dy * dy > rt * rt) continue; const tx = cx + dx, ty = cy + dy; if (tx >= 0 && ty >= 0 && tx < Wd.W && ty < Wd.H && !RT.msSpareTile(ty * Wd.W + tx) && RT.collapse(ty * Wd.W + tx, true)) nC++; }
  if (nC) RT.fxAdd({ k: 'bda', x, y, z, r: rad });
  for (const e of RT.humans) { if (e.dead || e.veh || e.aboard || Math.abs(e.z - z) > rad * 2 || RT.msSpare(e)) continue; const d = Math.hypot(e.x - x, e.y - y); if (d > rad * 1.6) continue; if (d < rad) RT.damage(e, dmg * (1 - d / (rad * 1.2)), true, att); e.air = true; e.vz = 30 * (1 - d / (rad * 1.6)) + 8; const a = Math.atan2(e.y - y, e.x - x); e.x += Math.cos(a) * 10; e.y += Math.sin(a) * 10; }
  for (const v of RT.vehicles) { if (v.dead || v.sat !== undefined || Math.abs(v.z + v.d.H * 0.5 - z) > rad * 1.5 + v.d.H * 0.5 || (att && (v === att || v.driver === att || att.veh === v))) continue; const d = Math.hypot(v.x - x, v.y - y); if (d < rad * 1.3) { v.lastAtt = att; RT.damage(v, dmg * 2 * (1 - d / (rad * 1.5)), true, att); if (v.d.kind === 'ground') { v.spd = -20; v.yaw += G.rand(-2, 2); } } }
  RT.noise.push({ x, y, t: RT.t });
};
// 모선 아군 보호: 같은 나라·동맹의 병력·민간인·건물은 모선 무장에 피해를 입지 않고 수배도 붙지 않음
RT.friendFac = (a, b) => a >= 0 && b >= 0 && (a === b || Sim.allied(a, b));
RT.msFacOf = (src) => { if (!src) return null; if (src.d && src.d.mother) return src.fac; if (src.aboard && src.aboard.d && src.aboard.d.mother) return src.aboard.fac; if (src.veh && src.veh.d && src.veh.d.mother) return src.veh.fac; return null; };
RT.msSpare = function (t) {
  const C0 = RT._dmgCtx; if (!C0 || C0.msFac === undefined || C0.msFac === null) return false;
  const f = C0.msFac;
  if (t.kind === 'h') { if (t.role === 'civ') { const o = G.S.provinces[W().provAt(t.x, t.y)].owner; return o < 0 || RT.friendFac(f, o); } if (t.pid) { const q = G.S.players[t.pid]; return !!q && RT.friendFac(f, q.nation); } return RT.friendFac(f, t.fac); }
  if (t.d && t.d.mother) return true;
  if (t.fac === null || t.fac === undefined) { const o = G.S.provinces[W().provAt(t.x, t.y)].owner; return o < 0 || RT.friendFac(f, o); }
  return RT.friendFac(f, t.fac);
};
RT.msSpareTile = (i) => { const C0 = RT._dmgCtx; if (!C0 || C0.msFac === undefined || C0.msFac === null) return false; const o = G.S.provinces[W().prov[i]].owner; return o < 0 ? false : RT.friendFac(C0.msFac, o); };
RT.impact = function (p, hit) {
  RT._dmgCtx = { x: p.x - (p.vx || 0) * 0.05, y: p.y - (p.vy || 0) * 0.05, z: p.z, jugg: p.kind === 'jugg', msFac: RT.msFacOf(p.owner) };
  try { RT.impact0(p, hit); } finally { RT._dmgCtx = null; }
};
RT.impact0 = function (p, hit) {
  p.dead = true;
  if (p.nukeOf) { RT.onNuke(p.nukeOf, false, true); return; }
  if (p.mnuke) { RT.motherNuke(p.x, p.y, p.z, p.owner); return; }
  if (p.asroc) {
    const x = p.x, y = p.y;
    if (!W().isWater(x, y)) { RT.explode(x, y, p.z, 300, 6, p.owner, true); return; }
    const tg = RT.vehicles.filter((o) => !o.dead && o.d.kind === 'ship' && (o.driver || o.ai) && p.owner && RT.hostile(p.owner, o) && Math.hypot(o.x - x, o.y - y) < 2000).sort((a, b) => (b.d.sub ? 1 : 0) - (a.d.sub ? 1 : 0) || Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    RT.fxAdd({ k: 'uw', x, y, z: -2, r: 4 });
    RT.projs.push({ kind: 'torpedo', x, y, z: -6, vx: 0, vy: 0, vz: -4, dmg: 4200, splash: 12, anti: true, life: 80, owner: p.owner, fac: p.fac, pside: p.pside, homing: 'naval', target: tg || null, underwater: true, grav: 0, id: RT.idc++ });
    const pr = RT.projs[RT.projs.length - 1]; const a0 = tg ? Math.atan2(tg.y - y, tg.x - x) : Math.random() * 6.28; pr.vx = Math.cos(a0) * 34; pr.vy = Math.sin(a0) * 34;
    return;
  }
  if (p.kind === 'jugg') { if (hit && hit.kind === 'v') hit.lastAtt = p.owner; RT.juggBlast(p.x, p.y, p.z, p.splash, p.dmg, p.owner); if (p.strat) RT.onNuke(p.strat, true, true); return; }
  if (p.gravity) {
    RT.fxAdd({ k: 'gv', x: p.x, y: p.y, z: p.z, r: 14 });
    for (const e of RT.humans) { if (e.dead || e.veh || e === p.owner || Math.abs(e.x - p.x) > 14 || Math.abs(e.y - p.y) > 14) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d > 14) continue; e.air = true; e.vz = 16 + (14 - d); const a = Math.atan2(e.y - p.y, e.x - p.x); e.x += Math.cos(a) * 3; e.y += Math.sin(a) * 3; }
    for (const v of RT.vehicles) { if (v.dead || v.d.kind !== 'ground' || Math.hypot(v.x - p.x, v.y - p.y) > 16) continue; v.spd *= -0.5; v.yaw += G.rand(-1, 1); v.hitT = 0.5; }
  }
  if (hit) { if (hit.kind === 'v') hit.lastAtt = p.owner; RT.damage(hit, p.dmg, p.anti, p.owner); }
  if (p.splash) RT.explode(p.x, p.y, p.z, p.dmg * 0.6, p.splash, p.owner, p.anti);
  else RT.fxAdd({ k: hit ? (hit.kind === 'h' ? 'b' : 'm') : 'i', x: p.x, y: p.y, z: p.z });
};

// ------------------------------------------------------------ 스폰 (플레이어별 관심 영역)
RT.pickWeapon = function (n) {
  let pool = ['rifle', 'rifle'];
  if (n.techs.inf_smg) pool.push('smg');
  if (n.techs.inf_assault) pool = ['ar', 'ar', 'ar'];
  if (n.techs.inf_lmg) pool.push('lmg');
  if (n.techs.inf_sniper && Math.random() < 0.4) pool.push('sniper');
  if (n.techs.inf_rpg) pool.push('rpg');
  if (n.techs.fut_laser) pool.push('laser', 'laser');
  if (n.techs.fut_railgun) pool.push('rail');
  if (n.techs.fut_plasma) pool.push('plasma');
  return G.pick(pool);
};
RT.infStock = (n) => ['u_inf', 'u_assault', 'u_at', 'u_special', 'u_atgm', 'u_motor', 'u_mech', 'u_exo'].reduce((s, k) => s + (n.stock[k] || 0), 0);
RT.spawnSoldier = function (n, x, y, o) {
  const h = RT.mkHuman('soldier', x, y, n.id, RT.pickWeapon(n));
  h.maxHp = h.hp = 100 * (1 + Sim.eff(n).hp);
  Object.assign(h, o || {});
  return h;
};
RT.pickShip = function (n) {
  const c = ['patrol', 'destroyer', 'aegis', 'sub', 'ssn', 'deepsub', 'sub', 'carrier', 'gravcorvette', 'gravfrigate', 'gravdestroyer', 'gravcruiser'].filter((k) => G.VEHICLES[k].units.some((u) => (n.stock[u] || 0) >= 1) && (k !== 'carrier' || Math.random() < 0.2));
  return c.length ? G.pick(c) : null;
};
RT.pickMilVehicle = function (n, air) {
  const c = G.MIL_VEHICLES.filter((k) => { const d = G.VEHICLES[k]; return (air ? d.kind === 'heli' : d.kind === 'ground' || (d.kind === 'mech' && Math.random() < 0.35)) && d.units.some((u) => (n.stock[u] || 0) >= 1) && ((k !== 'tel' && k !== 'mlrs') || Math.random() < 0.12); });
  return c.length ? G.pick(c.slice(-2)) : null;
};
RT.spawnMilVehicle = function (n, vt, x, y, o) {
  const d = G.VEHICLES[vt];
  const v = RT.mkVehicle(vt, x, y, Math.random() * 6.28, n.id, 'ag', n);
  v.ai = 'mil';
  v.unit = d.units.find((u) => (n.stock[u] || 0) >= 1);
  if (d.kind === 'heli') v.z = W().surface(x, y) + 100;
  Object.assign(v, o || {});
  return v;
};

// 외계 궤도 요새: 상태/정적 포탑/코어/갑판 병력
RT.fortressState = function () {
  const A = G.S.alien;
  if (!A || A.fallen) return null;
  if (!A.fortress) A.fortress = { x: W().PW / 2, y: W().PH / 2, z: G.FORTRESS.z, down: false, downDay: 0, turrets: 10, core: true };
  const F = A.fortress;
  if (F.down && G.S.day - F.downDay >= 30) { F.down = false; F.turrets = 10; F.core = true; Sim.log('👽 ' + A.name + '의 궤도 요새가 재건되었습니다.', 'major', Sim.alive().map((x) => x.id)); }
  return F;
};
RT.fortressTick = function (online) {
  const F = RT.fortressState();
  const ents = RT.vehicles.filter((v) => v.fortress);
  if (!F || F.down) { ents.forEach((v) => (v.dead = true)); RT.vehicles = RT.vehicles.filter((v) => !v.fortress); return; }
  const deckZ = F.z + G.FORTRESS.deck;
  if (!ents.length) {
    for (let i = 0; i < F.turrets; i++) {
      const a = (i / 10) * Math.PI * 2, r = G.FORTRESS.r * 0.82;
      const t = RT.mkVehicle('aturret', F.x + Math.cos(a) * r, F.y + Math.sin(a) * r, a, -7, 'aa', null);
      t.z = deckZ; t.fortress = 'turret'; t.idx = i; t.ai = 'static';
    }
    if (F.core) { const c = RT.mkVehicle('acore', F.x, F.y, 0, -7, 'aa', null); c.z = deckZ; c.fortress = 'core'; c.ai = 'static'; }
  }
  const up = online.filter((p) => p._e && Math.hypot(p._e.x - F.x, p._e.y - F.y) < 6000 && p._e.z > 3000);
  if (!up.length) return;
  const onDeck = up.some((p) => RT.platformZ(p._e.x, p._e.y, p._e.z) > -1e8 && Math.abs(p._e.z - deckZ) < 40);
  const soldiers = RT.humans.filter((h) => h.fac === -7 && !h.dead).length;
  if (onDeck && soldiers < 8 && Math.random() < 0.12) {
    const a = Math.random() * 6.28, r = Math.random() * G.FORTRESS.r * 0.7;
    if (up.some((p) => Math.hypot(p._e.x - (F.x + Math.cos(a) * r), p._e.y - (F.y + Math.sin(a) * r)) < 150)) return;
    const h = RT.mkHuman('soldier', F.x + Math.cos(a) * r, F.y + Math.sin(a) * r, -7, 'energy');
    h.z = deckZ; h.hp = h.maxHp = 150; h.speed = 4; h.alien = true; h.objective = { x: F.x, y: F.y };
  }
  if (RT.vehicles.filter((v) => v.vt === 'ufo' && !v.dead).length < 4 && Math.random() < 0.05) {
    const a = Math.random() * 6.28, u = RT.mkVehicle('ufo', F.x + Math.cos(a) * 2500, F.y + Math.sin(a) * 2500, a + Math.PI, -7, 'aa', null);
    u.ai = 'mil'; u.z = F.z + 200 + Math.random() * 600; u.spd = 200; u.objective = { x: F.x, y: F.y }; u.keep = true; RT.setEuler(u);
  }
};
RT.onFortressKill = function (t, p) {
  const A = G.S.alien, F = A && A.fortress;
  if (!F) return;
  if (t.fortress === 'turret') { F.turrets = Math.max(0, F.turrets - 1); A.hp = Math.max(1, A.hp - 3000); if (p) { P.addMerit(p, 60, '외계 포탑 파괴'); p.money += 1500; } }
  if (t.fortress === 'core') {
    F.core = false; F.down = true; F.downDay = G.S.day;
    A.hp -= A.maxHp * 0.35;
    RT.fxAdd({ k: 'jx', x: t.x, y: t.y, z: t.z, r: 400 });
    RT.vehicles.forEach((v) => { if (v.fortress) v.dead = true; });
    RT.humans.forEach((h) => { if (h.alien) h.dead = true; });
    if (p) { P.addMerit(p, 2500, '외계 궤도 요새 격파'); p.money += 60000; const n = P.nation(p); if (n) { n.rpBank = (n.rpBank || 0) + 8000; n.stabMod += 10; } }
    Sim.log('🌌 ' + (p ? p.name : '누군가') + '이(가) ' + A.name + '의 궤도 요새 코어를 파괴했습니다! 제국 전력 -35%', 'major', Sim.alive().map((x) => x.id));
    if (A.hp <= 0) {
      const n = p && P.nation(p);
      A.fallen = true; A.hp = 0; A.fallenBy = n ? n.id : -1; A.fallenDay = G.S.day;
      if (n) n.rpBank = (n.rpBank || 0) + 60000;
      Sim.alive().forEach((x) => { x.expedition = false; });
      Sim.log('🌌 ' + A.name + '이(가) 몰락했습니다! 외계 기술이 지구에 전해져 미래 과학 연구가 가능해졌습니다.', 'major', Sim.alive().map((x) => x.id));
    }
    // 갑판 위 사람은 추락
    RT.humans.forEach((h) => { if (h.z > 3000 && !h.veh) { h.air = true; h.vz = 0; } });
  }
};
RT.spawnFor = function (p) {
  const pe = p._e, S = G.S;
  if (!pe || pe.dead || pe.z > 3000) return;
  const px = pe.x, py = pe.y;
  const cnt = (list, f, r) => { let c = 0; for (const e of list) if (!e.dead && f(e) && Math.abs(e.x - px) < r && Math.abs(e.y - py) < r) c++; return c; };
  const pid = W().provAt(px, py), prov = S.provinces[pid], city = W().cities[pid], owner = prov.owner, on = Sim.N(owner);
  const T = W().T;
  const awayFromPlayers = (o, m) => o && Object.values(S.players).every((q) => !q._e || Math.hypot(o.x - q._e.x, o.y - q._e.y) > m);
  const inCity = Math.hypot(px - city.px, py - city.py) < (city.rr + 6) * T;
  const dev = prov.dev || 0;
  if (inCity && cnt(RT.humans, (h) => h.role === 'civ', 300) < 22 + dev * 6) {
    const pos = W().randomWalkable(px, py, 90, 280, (x, y) => W().inCity(x, y, 1));
    if (pos && awayFromPlayers(pos, 60)) { const c = RT.mkHuman('civ', pos.x, pos.y, owner); c.color = G.randi(0, 7); }
  }
  if (cnt(RT.vehicles, (v) => v.vt === 'car' && !v.ai && !v.driver, 400) < 10) {
    const r = W().randomRoad(px, py, 120, 380);
    if (r && !RT.vehicles.some((o) => Math.hypot(o.x - r.x, o.y - r.y) < 12)) RT.mkVehicle('car', r.x + (Math.random() < 0.5 ? -6 : 6), r.y + (Math.random() < 0.5 ? -6 : 6), Math.random() < 0.5 ? 0 : Math.PI / 2, null);
  }
  if (cnt(RT.vehicles, (v) => v.ai === 'traffic', 450) < (inCity ? 10 + dev * 2 : 5)) {
    const r = W().randomRoad(px, py, 150, 420);
    if (r && !RT.vehicles.some((o) => Math.hypot(o.x - r.x, o.y - r.y) < 20)) { const v = RT.mkVehicle(on && on.techs.trn_bus && inCity && Math.random() < 0.3 ? 'bus' : 'car', r.x, r.y, 0, null); v.ai = 'traffic'; v.dir = G.randi(0, 3); v.lastTile = -1; }
  }
  if (on) {
    const want = Math.min(10, Math.ceil(RT.infStock(on) / 3));
    if (cnt(RT.humans, (h) => h.role === 'soldier' && h.fac === owner && !h.front, 500) < want) {
      const pos = W().randomWalkable(city.px, city.py, 20, city.rr * T + 100);
      if (pos && awayFromPlayers(pos, 150)) RT.spawnSoldier(on, pos.x, pos.y, { home: { x: city.px, y: city.py } });
    }
  } else if (cnt(RT.humans, (h) => h.role === 'bandit', 500) < 6) {
    const pos = W().randomWalkable(city.px, city.py, 20, city.rr * T + 80);
    if (pos && awayFromPlayers(pos, 150)) { const b = RT.mkHuman('bandit', pos.x, pos.y, -9, G.pick(['pistol', 'smg', 'shotgun', 'rifle'])); b.home = { x: city.px, y: city.py }; }
  }
  // 평시 순찰: 도로 위 군용 차량 · 상공 헬기
  if (on && cnt(RT.vehicles, (v) => v.fac === owner && v.ai === 'mil', 1200) < 2 && Math.random() < 0.04) {
    const vt = RT.pickMilVehicle(on, false), r = W().randomRoad(px, py, 250, 700);
    if (vt && r && awayFromPlayers(r, 150)) { const g = W().randomRoad(px, py, 300, 900) || r; RT.spawnMilVehicle(on, vt, r.x, r.y, { objective: { x: g.x, y: g.y }, patrol: true }); }
  }
  if (on && cnt(RT.vehicles, (v) => v.fac === owner && v.ai === 'mil' && v.d.kind === 'heli', 2500) < 1 && Math.random() < 0.01) {
    const vt = RT.pickMilVehicle(on, true);
    if (vt) { const a = Math.random() * 6.28; RT.spawnMilVehicle(on, vt, px + Math.cos(a) * 1500, py + Math.sin(a) * 1500, { objective: { x: px - Math.cos(a) * 1500, y: py - Math.sin(a) * 1500 }, patrol: true }); }
  }
  // 전선
  for (const q of W().adj[pid]) {
    const qo = S.provinces[q].owner;
    if (!(owner >= 0 && qo >= 0 && Sim.atWar(owner, qo))) continue;
    const A = S.nations[qo], D = S.nations[owner];
    const objective = { x: city.px, y: city.py };
    const atk = A.frontPosture[q] === 'hold' ? 0.4 : 1, defk = D.frontPosture[pid] === 'attack' ? 1.3 : 1;
    if (RT.infStock(A) >= 1 && cnt(RT.humans, (h) => h.fac === A.id && h.front, 800) < 18 * atk) {
      const bp = W().borderPoint(q, pid, px, py, 160, 500);
      if (bp && awayFromPlayers(bp, 120)) RT.spawnSoldier(A, bp.x, bp.y, { front: true, objective, speed: 3.8 });
    }
    if (RT.infStock(D) >= 1 && cnt(RT.humans, (h) => h.fac === D.id && h.front, 800) < 16 * defk) {
      const bp = W().borderPoint(pid, q, px, py, 140, 500);
      if (bp && awayFromPlayers(bp, 100)) RT.spawnSoldier(D, bp.x, bp.y, { front: true, objective: bp, speed: 3.6 });
    }
    // 공중전: 전투기 출격
    for (const N of [A, D]) {
      if (cnt(RT.vehicles, (v) => v.fac === N.id && v.ai === 'mil' && v.d.kind === 'jet', 3500) < 2 && Math.random() < 0.025) {
        const types = G.AIRCRAFT.filter((k) => !G.VEHICLES[k].space && G.VEHICLES[k].units.some((u) => (N.stock[u] || 0) >= 1));
        if (types.length) { const vt = G.pick(types), a = Math.random() * 6.28, j = RT.mkVehicle(vt, px + Math.cos(a) * 3000, py + Math.sin(a) * 3000, a + Math.PI, N.id, 'aa', N); j.ai = 'mil'; j.z = W().surface(j.x, j.y) + 450 + Math.random() * 400; j.spd = G.VEHICLES[vt].speed * 0.6; j.objective = { x: px, y: py }; j.unit = G.VEHICLES[vt].units[0]; RT.setEuler(j); }
      }
    }
    // 포병 탄막: 접경선 근처에 포탄이 쏟아짐
    if (Math.random() < 0.22) {
      const N = Math.random() < 0.5 ? A : D, other = N === A ? D : A, from = N === A ? q : pid, into = N === A ? pid : q;
      const bp = W().borderPoint(into, from, px, py, 120, 600);
      if (bp && awayFromPlayers(bp, 70) && (N.stock.u_art || N.stock.u_spg || N.stock.u_mlrs || RT.infStock(N) > 5)) {
        const tz = W().surface(bp.x, bp.y), a = Math.random() * 6.28;
        RT.projs.push({ kind: 'shell', x: bp.x + Math.cos(a) * 250, y: bp.y + Math.sin(a) * 250, z: tz + 450, vx: -Math.cos(a) * 160, vy: -Math.sin(a) * 160, vz: -120, dmg: 380, splash: 13, anti: true, life: 12, owner: null, fac: N.id, pside: false, grav: 1, id: RT.idc++ });
        void other;
      }
    }
    for (const [N, from, into, obj] of [[A, q, pid, objective], [D, pid, q, null]]) {
      if (cnt(RT.vehicles, (v) => v.fac === N.id && v.ai === 'mil' && v.d.kind === 'ground', 1000) < 4 && Math.random() < 0.3) {
        const vt = RT.pickMilVehicle(N, false), bp = W().borderPoint(from, into, px, py, 300, 700);
        if (vt && bp && awayFromPlayers(bp, 200)) RT.spawnMilVehicle(N, vt, bp.x, bp.y, { objective: obj || bp });
      }
      if (cnt(RT.vehicles, (v) => v.fac === N.id && v.ai === 'mil' && v.d.kind === 'heli', 1800) < 2 && Math.random() < 0.06) {
        const vt = RT.pickMilVehicle(N, true);
        if (vt) { const a = Math.random() * 6.28; RT.spawnMilVehicle(N, vt, px + Math.cos(a) * 1200, py + Math.sin(a) * 1200, { objective: obj || { x: px, y: py } }); }
      }
    }
  }
  // 해군: 바다 근처 또는 함선 탑승 중
  const atSea = (pe.veh && pe.veh.d.kind === 'ship') || W().nearWater(px, py, 400);
  if (atSea) {
    const pn = P.nation(p);
    const foes = new Set();
    if (pn) Sim.warsOf(pn.id).forEach((w) => foes.add(Sim.enemyOf(w, pn.id)));
    if (owner >= 0) Sim.warsOf(owner).forEach((w) => foes.add(Sim.enemyOf(w, owner)));
    for (const f of foes) {
      const N = S.nations[f];
      if (!N || N.dead || cnt(RT.vehicles, (v) => v.fac === f && v.d.kind === 'ship' && v.ai === 'mil', 7000) >= 4 || Math.random() > 0.12) continue;
      const vt = RT.pickShip(N), pos = W().randomWater(px, py, 2500, 4500);
      if (vt && pos) { const v = RT.spawnMilVehicle(N, vt, pos.x, pos.y, { objective: { x: px, y: py } }); v.side = Math.random() < 0.5 ? 1 : -1; v.depth = 0; }
    }
    RT.vehicles.forEach((v) => { if (v.ai === 'mil' && v.d.kind === 'ship' && RT.hostile(v, pe)) v.objective = { x: px, y: py }; });
    // 아군 함대도 출동 → 함대 대 함대 해전
    const myN = pn || (owner >= 0 ? S.nations[owner] : null);
    if (myN && foes.size && cnt(RT.vehicles, (v) => v.fac === myN.id && v.d.kind === 'ship' && v.ai === 'mil', 7000) < 3 && Math.random() < 0.08) {
      const vt = RT.pickShip(myN), pos = W().randomWater(px, py, 800, 2500);
      if (vt && pos) { const v = RT.spawnMilVehicle(myN, vt, pos.x, pos.y, { objective: { x: px, y: py } }); v.side = Math.random() < 0.5 ? 1 : -1; v.depth = 0; v.pside = true; }
    }
    if (cnt(RT.vehicles, (v) => v.ai === 'boat', 3000) < 3 && Math.random() < 0.2) { const pos = W().randomWater(px, py, 600, 2500); if (pos) { const b = RT.mkVehicle('boat', pos.x, pos.y, Math.random() * 6.28, null); b.ai = 'boat'; } }
  }
  // 외계 제국 습격 (우주 원정 중인 국가 영토)
  const AL = S.alien, pnat = P.nation(p);
  if (AL && !AL.fallen && ((pnat && pnat.expedition) || (owner >= 0 && S.nations[owner].expedition)) && cnt(RT.vehicles, (v) => v.fac === -7, 5000) < 3 && Math.random() < 0.04) {
    const a = Math.random() * 6.28, u = RT.mkVehicle('ufo', px + Math.cos(a) * 2500, py + Math.sin(a) * 2500, a + Math.PI, -7, 'aa', null);
    u.ai = 'mil'; u.z = W().surface(u.x, u.y) + 500; u.spd = 200; u.objective = { x: px, y: py }; RT.setEuler(u);
    G.Net.notify(p.id, '👽 외계 전투정이 접근합니다!', 'war');
  }
  // 분대원
  const n = P.nation(p);
  const squadMax = n ? (n.leaderPid === p.id ? 6 : G.RANKS[p.rank].squad) : 0;
  const squad = RT.humans.filter((h) => h.role === 'squad' && h.leader === pe && !h.dead);
  if (squad.length > squadMax) squad.slice(squadMax).forEach((h) => (h.dead = true));
  p._squadT = (p._squadT || 0) - 0.7;
  if (n && squad.length < squadMax && p._squadT <= 0 && (owner === p.nation || W().adj[pid].some((q) => Sim.atWar(p.nation, S.provinces[q].owner))) && !RT.playerHostile(p, owner)) {
    p._squadT = 12;
    const pos = W().randomWalkable(px, py, 20, 50);
    if (pos) { const s = RT.spawnSoldier(n, pos.x, pos.y); s.role = 'squad'; s.pside = true; s.leader = pe; s.speed = 4; G.Net.notify(p.id, '분대원 합류', 'info'); }
  }
  // 수배 추격대
  if (on && (p.wanted[owner] || 0) >= 10 && cnt(RT.humans, (h) => h.fac === owner && h.hunter === pe, 500) < Math.min(8, Math.ceil(p.wanted[owner] / 12))) {
    const pos = W().randomWalkable(px, py, 150, 300);
    if (pos && RT.infStock(on) >= 1) RT.spawnSoldier(on, pos.x, pos.y, { hunter: pe, front: true, objective: { x: px, y: py } });
  }
  RT.humans.forEach((h) => { if (h.hunter === pe) h.objective = { x: px, y: py }; });
};
RT.spawner = function () {
  const online = Object.values(G.S.players).filter((p) => p.online && p._e);
  const near = (e, r) => online.some((p) => Math.abs(e.x - p._e.x) < r && Math.abs(e.y - p._e.y) < r);
  RT.humans = RT.humans.filter((h) => h.pid || (h.roomNpc && RT.humans.some((q) => q.pid && q.room && q.room.key === h.room.key)) || (h.role === 'squad' && h.leader && !h.leader.dead && h.leader.pid && G.S.players[h.leader.pid]._e === h.leader) || (h.dsiOf && !h.dsiOf.dead && RT.dsiLive && RT.dsiLive[h.dsiOf.dsiSlot] === h.dsiOf && near(h, 9000)) || (h.madOf && !h.madOf.dead && near(h, 4000)) || near(h, 700));
  RT.vehicles = RT.vehicles.filter((v) => v.driver || v.flight || v.fortress || v.parade || v.baseId !== undefined || (v.invader && near(v, 9000)) || (v.minv && near(v, 14000)) || (v.d.war && v.dsiSlot !== undefined && RT.dsiLive && RT.dsiLive[v.dsiSlot] === v) || (v.podOf && !v.podOf.dead && (v.podOf.driver || near(v.podOf, 3000))) || v.spaceZ || v.seabase !== undefined || v.sat !== undefined || v.mother !== undefined || v.emerg || (v.keep && near(v, 3000)) || (v.dsiOf && !v.dsiOf.dead && RT.dsiLive && RT.dsiLive[v.dsiOf.dsiSlot] === v.dsiOf && near(v, 9000)) || (v.madOf && !v.madOf.dead && near(v, 6000)) || near(v, v.d.kind === 'ship' ? 7000 : v.ai === 'mil' && v.d.kind !== 'ground' ? 2500 : 900));
  for (const p of online) RT.spawnFor(p);
  RT.fortressTick(online);
  RT.baseTick(online);
  RT.baseRepair();
  RT.invasionTick(online);
  RT.seabaseTick(online);
  RT.minvTick(online);
  RT.capitalTick(online);
  RT.giantTick();
  if (RT.humans.length > 140 * Math.max(1, online.length)) RT.humans = RT.humans.filter((h) => h.pid || h.role === 'squad' || near(h, 350));
};

// ------------------------------------------------------------ 반중력 위성 (국가 전략 자산)
RT.SAT = { alt: 650, speed: 2600, dome: 240, maxE: 1000 };
RT.SAT_MAX = 3;
RT.satOf = (nid, k) => RT.vehicles.find((v) => v.sat === nid && (v.satIdx || 0) === (k || 0) && !v.dead);
RT.satList = (n) => (n.sat ? [n.sat].concat(n.satX || []) : []);
RT.satState = function (n) {
  if (!n.sat) { const c = G.World.cities[n.capital] || G.World.cities[0]; n.sat = { x: c.px, y: c.py, tx: c.px, ty: c.py, energy: RT.SAT.maxE, shield: true, auto: true, ops: [] }; }
  return n.sat;
};
RT.satCan = (p, n) => !!(n && n.techs.fut_gravsat && (n.leaderPid === p.id || (n.sat && n.sat.ops.includes(p.id))));
RT.satTick = function (dt) {
  for (const n of G.S.nations) {
    if (n.dead || !n.techs.fut_gravsat) { const v0 = n && RT.satOf(n.id); if (v0) v0.dead = true; continue; }
    RT.satState(n);
    RT.satList(n).forEach((S0, k) => RT.satTickOne(n, S0, k, dt));
  }
  RT.vehicles.forEach((v) => { if (v.sat !== undefined && !v.dead) { const n = G.S.nations[v.sat]; if (!n || !RT.satList(n)[v.satIdx || 0]) v.dead = true; } });
};
RT.satTickOne = function (n, S0, k, dt) {
  {
    let v = RT.satOf(n.id, k);
    if (!v) { v = RT.mkVehicle('gravsat', S0.x, S0.y, 0, n.id, 'aa', n); v.sat = n.id; v.satIdx = k; v.ai = 'sat'; v.keep = true; v.z = RT.satGround(S0.x, S0.y) + RT.SAT.alt; }
    // 자동 모드: 수도 또는 위협받는 접경 도시 상공
    if (S0.auto && !(v.cmdT > RT.t)) {
      const ws = Sim.warsOf(n.id);
      let goal = G.World.cities[n.capital];
      if (ws.length) { const frs = Sim.provsOf(n.id).filter((p) => G.World.adj[p.id].some((q) => Sim.atWar(n.id, G.S.provinces[q].owner))); const fr = frs[k % Math.max(1, frs.length)]; if (fr) goal = G.World.cities[fr.id]; }
      else if (k > 0) { const own = Sim.provsOf(n.id).filter((p) => p.id !== n.capital); if (own[k - 1]) goal = G.World.cities[own[k - 1].id]; }
      if (goal && !(v.autoGoalT > RT.t)) { S0.tx = goal.px; S0.ty = goal.py; v.autoGoalT = RT.t + 20; }
    }
    // 고기동: 목표로 초고속 이동
    const dx = S0.tx - v.x, dy = S0.ty - v.y, dist = Math.hypot(dx, dy);
    if (dist > 2) { const sp = Math.min(dist, Math.min(RT.SAT.speed, 60 + dist * 1.5) * dt); v.x += (dx / dist) * sp; v.y += (dy / dist) * sp; v.yaw = Math.atan2(dy, dx); v.spd = sp / dt; } else v.spd = 0;
    v.z = G.lerp(v.z, RT.satGround(v.x, v.y) + RT.SAT.alt, Math.min(1, dt * 2));
    v.turret += dt * 0.6;
    v.vel = { x: 0, y: 0, z: 0 };
    S0.x = v.x; S0.y = v.y;
    S0.energy = Math.min(RT.SAT.maxE, S0.energy + dt * 12);
    v.shieldOn = S0.shield && S0.energy > 50;
    v.hp = v.maxHp;
    // 포격 명령
    if (v.fireCmd && dist < 2600 && Math.hypot(v.fireCmd.x - v.x, v.fireCmd.y - v.y) < 2600) {
      if (!(v.satCd > RT.t) && S0.energy >= 40) { RT.satShoot(v, v.fireCmd.x, v.fireCmd.y, v.fireCmd.z, v.fireCmd.by); S0.energy -= 40; v.fireCmd.n--; v.satCd = RT.t + 0.45; }
      if (v.fireCmd.n <= 0) v.fireCmd = null;
    } else if (v.fireCmd && !(v.cmdT > RT.t)) v.fireCmd = null;
    // 자동 방어 사격 (플레이어 근처에서만)
    if (S0.auto && !v.fireCmd && RT.anyPlayerNear(v.x, v.y, 4000)) {
      v.tgtT = (v.tgtT || 0) - dt;
      if (v.tgtT <= 0) { v.tgtT = 2.2; const g = { x: v.x, y: v.y, z: RT.satGround(v.x, v.y), fac: n.id, kind: 'v', d: v.d }; const t = RT.findTarget(Object.assign(g, { z: g.z + 5 }), 1400, true); if (t && S0.energy >= 80) { const c = center(t); RT.satShoot(v, c.x, c.y, c.z, null); S0.energy -= 40; } }
    }
  }
};
RT.satGround = (x, y) => Math.max(W().surface(x, y), W().buildingH(x, y));
RT.satShoot = function (v, x, y, z, by) {
  const ox = v.x, oy = v.y, oz = v.z - 12, dx = x - ox, dy = y - oy, dz = z - oz, l = Math.hypot(dx, dy, dz) || 1;
  const W0 = G.WEAPONS.v_satcannon;
  RT.projs.push({ kind: 'sbeam', x: ox, y: oy, z: oz, vx: (dx / l) * W0.speed, vy: (dy / l) * W0.speed, vz: (dz / l) * W0.speed, dmg: W0.dmg, splash: W0.splash, anti: true, airHit: true, life: l / W0.speed + 1, owner: by || v, fac: v.fac, pside: !!by, grav: 0, id: RT.idc++ });
  RT.fxAdd({ k: 'm', x: ox, y: oy, z: oz });
};
// 방어막: 위성 아래 돔 안으로 들어온 적 투사체를 흡수 (흡수한 에너지 일부는 위성 에너지로)
RT.satAbsorb = function (p) {
  if (p.kind === 'sbeam' || p.sting) return false;
  for (const v of RT.vehicles) {
    if (v.sat === undefined || v.dead || !v.shieldOn) continue;
    if (Math.abs(p.x - v.x) > RT.SAT.dome || Math.abs(p.y - v.y) > RT.SAT.dome || p.z > v.z) continue;
    const gz = RT.satGround(v.x, v.y), dd = Math.hypot(p.x - v.x, p.y - v.y, (p.z - gz) * 1.2);
    if (dd > RT.SAT.dome) continue;
    let hostile;
    if (p.strategic) { const pr = G.S.provinces[W().provAt(p.tpoint ? p.tpoint.x : p.x, p.tpoint ? p.tpoint.y : p.y)]; hostile = pr && pr.owner === v.sat; }
    else if (p.owner) hostile = p.owner.fac !== v.fac && RT.hostile(p.owner, v);
    else hostile = p.fac !== undefined && p.fac !== v.fac && p.fac !== -1;
    if (!hostile) continue;
    const S0 = RT.satList(G.S.nations[v.sat])[v.satIdx || 0], cost = Math.min(400, 5 + (p.dmg || 50) / 20);
    if (!S0) continue;
    if (S0.energy < cost) continue;
    S0.energy -= cost * 0.5;
    p.dead = true;
    RT.fxAdd({ k: 'ab', x: p.x, y: p.y, z: p.z, r: Math.min(30, 3 + (p.splash || 2)) });
    return true;
  }
  return false;
};
RT.satAct = function (p, a) {
  const n = P.nation(p), h = p._e;
  if (!n || !n.techs.fut_gravsat) return '반중력 위성 기술이 없습니다. (미래 과학 → 반중력 위성)';
  RT.satState(n);
  const lead = n.leaderPid === p.id, list = RT.satList(n);
  let k = G.clamp(+a.idx || 0, 0, list.length - 1);
  if (a.op === 'fire' && a.idx === undefined) { let bd = 1e12; list.forEach((q, j) => { const d = Math.hypot(q.x - +a.x, q.y - +a.y); if (d < bd) { bd = d; k = j; } }); }
  const S0 = list[k], v = RT.satOf(n.id, k);
  if (a.op === 'launch') {
    if (!lead) return '국가 원수만 위성을 추가 발사할 수 있습니다.';
    if (list.length >= RT.SAT_MAX) return '반중력 위성은 최대 ' + RT.SAT_MAX + '기까지 운용할 수 있습니다.';
    const cost = 30000;
    if (n.treasury < cost) return '국고 부족 ($30,000 필요)';
    n.treasury -= cost;
    const c = G.World.cities[n.capital] || G.World.cities[0];
    n.satX = n.satX || []; n.satX.push({ x: c.px, y: c.py, tx: c.px, ty: c.py, energy: RT.SAT.maxE, shield: true, auto: true });
    Sim.log('🛰 ' + n.name + '이(가) ' + (list.length + 1) + '번째 반중력 위성을 궤도에 올렸습니다.', 'info', [n.id]);
    return null;
  }
  if (a.op === 'grant' || a.op === 'revoke') {
    if (!lead) return '국가 원수만 권한을 부여할 수 있습니다.';
    const q = G.S.players[a.pid];
    if (!q || q.nation !== n.id) return '자국 국민이 아닙니다.';
    S0.ops = S0.ops.filter((x) => x !== q.id);
    if (a.op === 'grant') S0.ops.push(q.id);
    Sim.log('🛰 ' + q.name + '에게 반중력 위성 조종 권한이 ' + (a.op === 'grant' ? '부여' : '회수') + '되었습니다.', 'info', [n.id]);
    G.Net.notify(q.id, a.op === 'grant' ? '🛰 반중력 위성 태블릿 권한을 받았습니다! (Y)' : '🛰 위성 권한이 회수되었습니다.', a.op === 'grant' ? 'good' : 'bad');
    return null;
  }
  if (!RT.satCan(p, n)) return '위성 조종 권한이 없습니다. 국가 원수에게 권한을 요청하세요.';
  if (!v) return '위성이 아직 궤도에 없습니다.';
  const under = () => ({ x: v.x, y: v.y });
  v.cmdT = RT.t + 40;
  switch (a.op) {
    case 'move': { const x = +a.x, y = +a.y; if (!(x >= 0 && y >= 0 && x <= W().PW && y <= W().PH)) return '좌표 오류'; S0.tx = x; S0.ty = y; return null; }
    case 'call': if (!h) return; S0.tx = h.x; S0.ty = h.y; return null;
    case 'msTele': {
      const ms = RT.msOf(n.id);
      if (!ms) return '출격한 모선이 없습니다.';
      if (S0.energy < 300) return '위성 에너지가 부족합니다 (300 필요).';
      if (Math.hypot(S0.tx - v.x, S0.ty - v.y) > 30) return '위성이 이동 중입니다. 도착 후 사용하세요.';
      if (ms._satTp) return '모선 전송이 이미 진행 중입니다.';
      S0.energy -= 300;
      ms._satTp = { t: RT.t + 3, x: v.x, y: v.y, by: p.id };
      RT.fxAdd({ k: 'hj', x: ms.x, y: ms.y, z: ms.z, r: 400, yaw: 1 });
      RT.fxAdd({ k: 'tb', x: v.x, y: v.y, z: RT.satGround(v.x, v.y), r: RT.SAT.alt });
      G.Net.notify(p.id, '🛰 위성 ' + (k + 1) + '호가 모선 전송 좌표를 고정했습니다 — 3초 후 모선이 위성 아래로 순간이동', 'major');
      return null;
    }
    case 'shield': S0.shield = !S0.shield; G.Net.notify(p.id, '🛡 위성 방어막 ' + (S0.shield ? '전개' : '해제'), 'info'); return null;
    case 'auto': S0.auto = !S0.auto; G.Net.notify(p.id, '🛰 자동 방어 ' + (S0.auto ? '켜짐' : '꺼짐'), 'info'); return null;
    case 'fire': {
      const x = +a.x, y = +a.y, z = +a.z;
      if (!isFinite(x) || !isFinite(y)) return;
      if (S0.energy < 40) return '위성 에너지가 부족합니다.';
      v.fireCmd = { x, y, z: isFinite(z) ? z : W().surface(x, y), n: 1, by: h };
      if (Math.hypot(x - v.x, y - v.y) > 2400) { const l = Math.hypot(x - v.x, y - v.y); S0.tx = x - ((x - v.x) / l) * 1500; S0.ty = y - ((y - v.y) / l) * 1500; }
      return null;
    }
    case 'tele': {
      if (!h || h.dead) return;
      if (S0.energy < 60) return '위성 에너지가 부족합니다.';
      if (Math.hypot(S0.tx - v.x, S0.ty - v.y) > 30) return '위성이 이동 중입니다. 도착 후 사용하세요.';
      const pos = W().randomWalkable(v.x, v.y, 0, 60) || W().randomWalkable(v.x, v.y, 0, 300);
      if (!pos) return '위성 아래에 착지할 곳이 없습니다 (바다).';
      S0.energy -= 60;
      RT.fxAdd({ k: 'tb', x: h.x, y: h.y, z: h.z, r: 0 });
      const veh = h.veh;
      if (veh && (veh.d.kind === 'ground' || veh.d.kind === 'heli')) { veh.x = pos.x; veh.y = pos.y; veh.z = W().surface(pos.x, pos.y) + (veh.d.kind === 'heli' ? 3 : 0); veh.spd = 0; }
      else { if (veh) RT.exitVehicle(veh, true); h.x = pos.x; h.y = pos.y; h.z = W().ground(pos.x, pos.y); h.air = false; h.vz = 0; }
      h.protect = Math.max(h.protect || 0, RT.t + 3);
      RT.humans.forEach((s) => { if (s.role === 'squad' && s.leader === h && !s.dead) { const q = W().randomWalkable(pos.x, pos.y, 3, 15); if (q) { s.x = q.x; s.y = q.y; s.z = W().ground(q.x, q.y); } } });
      RT.fxAdd({ k: 'tb', x: pos.x, y: pos.y, z: W().ground(pos.x, pos.y), r: v.z - W().ground(pos.x, pos.y) });
      return null;
    }
    case 'supply': {
      if (S0.energy < 150) return '위성 에너지가 부족합니다 (150 필요).';
      S0.energy -= 150;
      const u = under(); let c = 0;
      for (const e of RT.humans) if (!e.dead && !e.veh && Math.hypot(e.x - u.x, e.y - u.y) < 180 && (e.fac === n.id || e.pid)) { e.hp = e.maxHp; e.mag = G.WEAPONS[e.weapon].mag; c++; }
      for (const e of RT.vehicles) if (!e.dead && e.sat === undefined && e.fac === n.id && Math.hypot(e.x - u.x, e.y - u.y) < 220) { e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.5); e.mag = e.weapons.map((w) => G.WEAPONS[w].mag); c++; }
      const pr = G.S.provinces[W().provAt(u.x, u.y)];
      if (pr && pr.owner === n.id) pr.control = Math.min(100, pr.control + 4);
      RT.fxAdd({ k: 'tb', x: u.x, y: u.y, z: W().ground(u.x, u.y), r: v.z - W().ground(u.x, u.y) });
      G.Net.notify(p.id, '📦 보급 빔: ' + c + '개 아군 유닛 치료·재보급', 'good');
      return null;
    }
    case 'drop': {
      const d = G.VEHICLES[a.v];
      if (!d || !d.units || !(d.kind === 'ground' || d.kind === 'heli')) return '투하할 수 없는 장비입니다.';
      if (!lead && p.rank < d.rank) return G.RANKS[d.rank].name + ' 이상만 사용할 수 있습니다.';
      const uk = d.units.find((k) => (n.stock[k] || 0) >= 1);
      if (!uk) return '국가 재고가 없습니다.';
      if (S0.energy < 200) return '위성 에너지가 부족합니다 (200 필요).';
      const pos = W().randomWalkable(v.x, v.y, 5, 60);
      if (!pos) return '위성 아래에 투하할 공간이 없습니다.';
      S0.energy -= 200; n.stock[uk] -= 1;
      const nv = RT.mkVehicle(a.v, pos.x, pos.y, Math.random() * 6.28, n.id, a.lo || 'ag', n);
      nv.unit = uk; nv.keep = true;
      if (a.crew) { const cr = RT.spawnSoldier(n, pos.x, pos.y, {}); cr.veh = nv; cr.passenger = true; nv.npcCrew = cr; nv.ai = 'mil'; nv.guard = h; nv.pside = true; nv.objective = { x: h.x, y: h.y }; if (d.kind === 'heli') nv.z = W().surface(pos.x, pos.y) + 40; }
      RT.fxAdd({ k: 'tb', x: pos.x, y: pos.y, z: W().ground(pos.x, pos.y), r: v.z - W().ground(pos.x, pos.y) });
      G.Net.notify(p.id, '📦 ' + d.name + ' 투하 완료 — 위성 아래에서 탑승하세요', 'good');
      return null;
    }
  }
  return null;
};
// 거대 함선: 함재기 발진
RT.giantTick = function () {
  for (const v of RT.vehicles) {
    if (v.dead || !v.d.launches || !(v.driver || v.ai)) continue;
    const wing = RT.vehicles.filter((j) => j.escort === v && !j.dead);
    if (wing.length < 4 && !(v.launchT > RT.t)) {
      v.launchT = RT.t + 12;
      const j = RT.mkVehicle(v.d.launches, v.x, v.y, v.yaw, v.fac, 'aa', v.fac >= 0 ? G.S.nations[v.fac] : null);
      j.ai = 'mil'; j.escort = v; j.keep = true; j.pside = !!v.driver;
      j.z = v.z + v.d.H * 0.6; j.spd = G.VEHICLES[v.d.launches].speed * 0.5; j.objective = { x: v.x, y: v.y }; RT.setEuler(j);
    }
    for (const j of wing) j.objective = { x: v.x + Math.cos(v.yaw) * 600, y: v.y + Math.sin(v.yaw) * 600 };
  }
  RT.vehicles.forEach((j) => { if (j.escort && j.escort.dead) j.escort = null, (j.keep = false); });
};

// ------------------------------------------------------------ 초공간 도약 (지도 지정) · 비상 프로토콜
RT.isGF = (v) => !!(v && v.d && v.d.gf);
// 모선 탑승자(조종석·무장석·격납고)가 모선을 도약시킬 수 있는지: 조종사이거나, 조종석이 비었고 조종 자격이 있을 때
RT.msJumper = function (p) {
  const h = p._e, n = P.nation(p), v = h && (h.veh && h.veh.d.mother ? h.veh : h.aboard);
  if (!v || !n || v.fac !== n.id) return null;
  if (v.driver === h) return v;
  if (v.driver && v.driver !== h) return null;
  return n.leaderPid === p.id || p.rank >= 12 ? v : null;
};
RT.canHyper = function (p) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead || !n || !n.techs.fut_hyperjump) return false;
  if (RT.msJumper(p)) return true;
  if (h.veh) return RT.isGF(h.veh);
  return !!(n.techs.fut_gravpack && !h.aboard && !h.station);
};
RT.hyperJump = function (p, x, y) {
  const h = p._e, n = P.nation(p);
  if (!n || !n.techs.fut_hyperjump) return '초공간 도약 항법 기술이 필요합니다. (미래 과학)';
  const msV = RT.msJumper(p);
  if (!msV && h && (h.aboard || (h.veh && h.veh.d.mother))) return (h.aboard || h.veh).driver ? '다른 승무원이 조종 중입니다. 조종사만 도약할 수 있습니다.' : G.RANKS[12].name + ' 이상 또는 국가 원수만 모선을 도약시킬 수 있습니다.';
  if (!RT.canHyper(p)) return '반중력 함대(전투기·함선·호버전차)에 탑승하거나 반중력 갑옷이 있어야 합니다.';
  if (!msV && h.veh && h.veh.driver !== h) return '조종석에서만 가능합니다.';
  if (p._hj) return '이미 도약 충전 중입니다.';
  if ((p._hjCd || 0) > RT.t) return '도약 엔진 냉각 중 (' + Math.ceil(p._hjCd - RT.t) + '초)';
  if (!(x >= 100 && y >= 100 && x <= W().PW - 100 && y <= W().PH - 100)) return '좌표 오류';
  const v = msV || h.veh, charge = v && v.d.mother ? 4 : v && v.d.giant ? 2.5 : 1.2;
  p._hj = { x, y, t: RT.t + charge };
  const e = v || h;
  RT.fxAdd({ k: 'hj', x: e.x, y: e.y, z: e.z + (v ? v.d.H * 0.3 : 1), r: v ? Math.min(400, v.d.L * 0.6) : 6, yaw: 1 });
  G.Net.notify(p.id, '🌀 초공간 도약 충전… ' + charge + '초', 'info');
  return null;
};
RT.hyperTick = function (p) {
  const J = p._hj, h = p._e;
  if (!J || RT.t < J.t) return;
  p._hj = null;
  if (!h || h.dead || !RT.canHyper(p)) return;
  const v = RT.msJumper(p) || h.veh, e = v || h;
  RT.fxAdd({ k: 'hj', x: e.x, y: e.y, z: e.z, r: v ? Math.min(400, v.d.L * 0.6) : 6, yaw: 2 });
  let x = J.x, y = J.y;
  if (v) {
    const d = v.d, agl = v.z - W().surface(v.x, v.y);
    if (d.kind === 'mech') { v.x = x; v.y = y; v.z = Math.max(W().surface(x, y), d.hover ? W().buildingH(x, y) + 3 : -1e9); v.vx = v.vy = 0; }
    else if (d.kind === 'ground' && !d.hover) { const q = W().randomWalkable(x, y, 0, 200); if (!q) return G.Net.notify(p.id, '도약 실패: 착지할 땅이 없습니다 (육지를 지정하세요)', 'bad'); x = q.x; y = q.y; v.x = x; v.y = y; v.z = W().surface(x, y); v.spd = 0; }
    else if (d.kind === 'ground') { v.x = x; v.y = y; v.z = W().surface(x, y); v.spd = 0; }
    else if (d.kind === 'ship') { v.x = x; v.y = y; v.z = Math.max(W().surface(x, y), W().buildingH(x, y)) + (d.mother ? 1500 : d.giant ? 120 : 30) + (v.alt || 0); }
    else { v.x = x; v.y = y; v.z = W().surface(x, y) + Math.max(60, Math.min(agl, 3000)); }
  } else {
    const q = W().randomWalkable(x, y, 0, 120); if (!q) return G.Net.notify(p.id, '도약 실패: 착지할 땅이 없습니다', 'bad');
    h.x = q.x; h.y = q.y; h.z = W().ground(q.x, q.y); h.air = false; h.vz = 0; h.protect = Math.max(h.protect || 0, RT.t + 2);
  }
  p._hjCd = RT.t + (v && v.d.mother ? 12 : 6);
  G.Net.notify(p.id, '🌀 초공간 도약 완료', 'good');
  RT.fxAdd({ k: 'hj', x: e.x, y: e.y, z: e.z + (v ? v.d.H * 0.3 : 1), r: v ? Math.min(400, v.d.L * 0.6) : 6, yaw: 3 });
};
// B: 초공간 대시 — 진행 방향으로 순식간에 돌진
RT.hyperDash = function (v) {
  const d = v.d;
  if (v.jamT > RT.t || (v.driver && v.driver.jamT > RT.t)) { if (v.driver && v.driver.pid && !(v._jw > RT.t)) { v._jw = RT.t + 2; G.Net.notify(v.driver.pid, '📡 통신 교란 — 초공간 대시 불가', 'bad'); } return; }
  if ((v.boostT || 0) > RT.t) return;
  v.boostT = RT.t + (d.mother ? 6 : d.giant ? 3 : 1.2);
  const f = d.kind === 'jet' ? fwd(v) : { x: Math.cos(v.yaw), y: Math.sin(v.yaw), z: 0 };
  const dist = d.mother ? 3000 : d.kind === 'ground' ? 260 : d.kind === 'jet' ? 700 : 600 + d.L;
  const sx = v.x, sy = v.y, sz = v.z;
  let x = sx, y = sy, z = sz;
  for (let s = 10; s <= dist; s += 10) {
    const nx = sx + f.x * s, ny = sy + f.y * s, nz = sz + f.z * s;
    if (nx < 100 || ny < 100 || nx > W().PW - 100 || ny > W().PH - 100) break;
    if (d.kind === 'ground' ? W().solidHover(nx, ny) : d.kind === 'jet' ? W().blocked3(nx, ny, nz) : false) break;
    x = nx; y = ny; z = nz;
  }
  v.x = x; v.y = y; if (d.kind === 'jet') v.z = z;
  RT.fxAdd({ k: 'hd', x: sx, y: sy, z: sz + d.H * 0.4, r: Math.round(Math.hypot(x - sx, y - sy)), yaw: Math.atan2(y - sy, x - sx) });
};
RT.emergency = function (p) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead) return;
  if (!n || !n.techs.fut_emergency) return '비상 프로토콜 기술이 필요합니다. (미래 과학)';
  if (n.leaderPid !== p.id && p.rank < 9) return G.RANKS[9].name + ' 이상만 비상 프로토콜을 발동할 수 있습니다.';
  if ((p._emCd || 0) > RT.t) return '비상 프로토콜 재사용 대기 (' + Math.ceil(p._emCd - RT.t) + '초)';
  const avail = (k) => G.VEHICLES[k].units.some((u) => (n.stock[u] || 0) >= 1);
  const gfs = G.MIL_VEHICLES.filter((k) => { const d = G.VEHICLES[k]; return d.gf && !d.giant && (avail(k) || d.units.some((u) => Sim.unitAvail(n, u))); });
  if (!gfs.length) return '출동 가능한 반중력 함대가 없습니다. (반중력 전투기·호버탱크·반중력 함선 기술 필요)';
  p._emCd = RT.t + 120;
  const pick = (kinds, m) => { const c = gfs.filter((k) => kinds.includes(G.VEHICLES[k].kind)); return c.length ? Array.from({ length: m }, () => G.pick(c)) : []; };
  const list = pick(['jet'], 3).concat(pick(['ground'], 3), pick(['ship'], 2));
  const x = h.x, y = h.y;
  list.forEach((vt, i) => {
    const d = G.VEHICLES[vt], a = (i / list.length) * 6.283 + Math.random() * 0.4;
    const r = d.kind === 'ground' ? 40 + Math.random() * 60 : d.kind === 'ship' ? 160 + d.L : 300;
    let px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (d.kind === 'ground') { const q = W().randomWalkable(px, py, 0, 80); if (!q) return; px = q.x; py = q.y; }
    const v = RT.mkVehicle(vt, px, py, a + Math.PI, n.id, d.kind === 'jet' ? 'ag' : 'aa', n);
    v.ai = 'mil'; v.keep = true; v.pside = true; v.guard = h; v.emerg = RT.t + 90; v.objective = { x, y };
    v.unit = d.units[0];
    if (d.kind === 'jet') { v.z = W().surface(px, py) + 350; v.spd = d.speed * 0.5; v.thr = 0.6; RT.setEuler(v); }
    else if (d.kind === 'ship') { v.z = Math.max(W().surface(px, py), W().buildingH(px, py)) + 60; v.depth = 0; v.side = 1; }
    RT.fxAdd({ k: 'hj', x: v.x, y: v.y, z: v.z + d.H * 0.3, r: Math.min(60, d.L * 0.6), yaw: 3 });
  });
  if (n.techs.fut_gravsat && n.sat) { n.sat.tx = x; n.sat.ty = y; const sv = RT.satOf(n.id); if (sv) sv.cmdT = RT.t + 60; }
  Sim.log('🚨 ' + p.name + '이(가) 비상 프로토콜을 발동했습니다! 반중력 함대 초공간 도약 출동', 'war', [n.id]);
  G.Net.notify(p.id, '🚨 비상 프로토콜 발동 — 반중력 함대 ' + list.length + '기가 초공간 도약으로 도착! (90초간 호위)', 'major');
  return null;
};
RT.emergencyTick = function () {
  for (const v of RT.vehicles) {
    if (v.dead || (!v.emerg && !v.guard)) continue;
    const g = v.guard;
    if (g && !g.dead) {
      const gx = g.veh ? g.veh.x : g.x, gy = g.veh ? g.veh.y : g.y;
      const far = Math.hypot(v.x - gx, v.y - gy);
      v.objective = { x: gx + Math.cos(v.id) * 60, y: gy + Math.sin(v.id) * 60 };
      if (v.emerg && far > 2500 && v.d.kind !== 'jet') { RT.fxAdd({ k: 'hj', x: v.x, y: v.y, z: v.z, r: 20, yaw: 2 }); const q = v.d.kind === 'ground' ? W().randomWalkable(gx, gy, 30, 120) : { x: gx + 200, y: gy }; if (q) { v.x = q.x; v.y = q.y; if (v.d.kind === 'ground') v.z = W().surface(q.x, q.y); } RT.fxAdd({ k: 'hj', x: v.x, y: v.y, z: v.z, r: 20, yaw: 3 }); }
    }
    if (v.emerg && (RT.t > v.emerg || !g || g.dead)) { RT.fxAdd({ k: 'hj', x: v.x, y: v.y, z: v.z, r: Math.min(60, v.d.L * 0.6), yaw: 2 }); v.dead = true; }
    else if (!v.emerg && v.guard && (!g || g.dead || !g.pid)) { v.guard = null; }
  }
};

// ------------------------------------------------------------ 모선 (마더쉽)
RT.MS = {
  hall: { x: 460, y: 220 },
  stations: { pilot: [448, 0], beam: [436, -36], jugg: [436, 36], nuke: [420, -72], msl: [420, 72] },
  pads: { fighter: [-240, -110], ship: [-240, 110], exit: [-440, 0], lift: [-410, 40], liftb: [390, 0] },
  roleW: { beam: 'm_beam', jugg: 'm_jugg', nuke: 'm_nuke', msl: 'm_msl' },
  names: { pilot: '조종석', beam: '모선 에너지 캐논', jugg: '저거넛 캐논 발사기', nuke: '핵 발사기', msl: '일반 탄두 발사기', fighter: '전투기 발진 패드', ship: '함선 발진 패드', exit: '지상 강하 패드', lift: '함교 직행 리프트', liftb: '격납고 리프트' },
};
RT.msOf = (nid) => RT.vehicles.find((v) => v.mother === nid && !v.dead);
RT.msToWorld = (v, lx, ly) => { const c = Math.cos(v.yaw), s = Math.sin(v.yaw); return { x: v.x + c * lx - s * ly, y: v.y + s * lx + c * ly }; };
RT.msToLocal = (v, x, y) => { const c = Math.cos(v.yaw), s = Math.sin(v.yaw), dx = x - v.x, dy = y - v.y; return { lx: c * dx + s * dy, ly: -s * dx + c * dy }; };
RT.motherTick = function () {
  // 1) 국가 기록 → 모선 개체 보장
  for (const n of G.S.nations) {
    if (!n.mother) continue;
    if (n.dead) { n.mother = null; continue; }
    if (RT.msOf(n.id)) continue;
    if (n.mother.lost) { n.mother = null; continue; }
    const v = RT.mkVehicle('mothership', n.mother.x, n.mother.y, n.mother.yaw || 0, n.id, 'aa', n);
    v.mother = n.id; v.keep = true; v.alt = n.mother.alt || 1000; v.crew = {}; v.unit = 'u_mothership';
    v.z = Math.max(W().surface(v.x, v.y), W().buildingH(v.x, v.y)) + 1500 + v.alt;
    if (n.mother.hp) v.hp = n.mother.hp;
  }
  // 2) 모든 모선 개체를 직접 처리 (소유 국가 기록이 어긋나도 무장·승무원·착함이 멈추지 않게)
  for (const v of RT.vehicles) {
    if (v.dead || !v.d.mother) continue;
    let n = G.S.nations[v.mother];
    if (!n || n.dead || !n.mother || (RT.msOf(n.id) && RT.msOf(n.id) !== v)) {
      const dn = v.driver && v.driver.pid && G.S.players[v.driver.pid] ? G.S.nations[G.S.players[v.driver.pid].nation] : null;
      const cand = [dn, G.S.nations[v.fac], n].find((x) => x && !x.dead && (!x.mother || !RT.msOf(x.id) || RT.msOf(x.id) === v));
      if (cand) { n = cand; v.mother = n.id; v.fac = n.id; n.mother = n.mother || { x: Math.round(v.x), y: Math.round(v.y), yaw: v.yaw, alt: v.alt || 0 }; }
    }
    v.crew = v.crew || {};
    if (n && n.mother && RT.msOf(n.id) === v) { n.mother.x = Math.round(v.x); n.mother.y = Math.round(v.y); n.mother.yaw = v.yaw; n.mother.alt = v.alt; n.mother.hp = Math.round(v.hp); }
    const live = (c) => c && !c.dead && c.pid && G.S.players[c.pid] && G.S.players[c.pid]._e === c && G.S.players[c.pid].online !== false;
    for (const r in v.crew) { const c = v.crew[r]; if (!live(c) || c.station !== r || c.aboard !== v) delete v.crew[r]; }
    if (v.driver && (!live(v.driver) || v.driver.veh !== v)) { if (v.driver.veh === v) v.driver.veh = null; v.driver = null; v.in = {}; }
    if (v._satTp && RT.t >= v._satTp.t) {
      const T0 = v._satTp; v._satTp = null;
      RT.fxAdd({ k: 'hj', x: v.x, y: v.y, z: v.z, r: 400, yaw: 2 });
      v.x = G.clamp(T0.x, 200, W().PW - 200); v.y = G.clamp(T0.y, 200, W().PH - 200);
      v.z = Math.max(W().surface(v.x, v.y), W().buildingH(v.x, v.y)) + 1500 + (v.alt || 0); v.spd = 0;
      RT.fxAdd({ k: 'hj', x: v.x, y: v.y, z: v.z, r: 400, yaw: 3 });
      G.Net.notify(T0.by, '🛸 모선이 위성 좌표로 순간이동했습니다!', 'good');
    }
    RT.msDockTick(v);
    // 충전 무장: 한 번 누르면 충전 완료 시 자동 발사
    if (v.pend) for (const i in v.pend) { const P0 = v.pend[i]; if (RT.t >= P0.t) { delete v.pend[i]; v._aimPt = P0.aim; v.chargeT = v.chargeT || {}; if (!(v.chargeT[i] > 0)) v.chargeT[i] = RT.t - 0.01; const ok = RT.vehFire(v, +i, P0.aim[0] - v.x, P0.aim[1] - v.y, P0.aim[2] - v.z); if (P0.by) G.Net.notify(P0.by, ok ? '💥 ' + G.WEAPONS[v.weapons[i]].name + ' 발사!' : '⚠ ' + G.WEAPONS[v.weapons[i]].name + ' 발사 실패 (재장전 ' + Math.ceil(Math.max(v.rl[i], v.cd[i])) + '초 남음) — 준비되면 다시 누르세요', ok ? 'major' : 'bad'); } }
  }
};
// 탑승자 위치를 모선 좌표계로 유지
RT.msAboardPre = function () {
  for (const h of RT.humans) {
    if (!h.aboard || h.veh) continue;
    const v = h.aboard;
    if (v.dead) { h.aboard = null; h.station = null; h.air = true; h.vz = 0; continue; }
    const w = RT.msToWorld(v, h.lx, h.ly); h.x = w.x; h.y = w.y; h.z = v.z;
  }
};
RT.msAboardPost = function () {
  for (const h of RT.humans) {
    if (!h.aboard || h.veh) continue;
    const v = h.aboard;
    if (h.station) { const st = RT.MS.stations[h.station]; h.lx = st[0] - 3; h.ly = st[1]; }
    else { const l = RT.msToLocal(v, h.x, h.y); h.lx = G.clamp(l.lx, -RT.MS.hall.x + 2, RT.MS.hall.x - 2); h.ly = G.clamp(l.ly, -RT.MS.hall.y + 2, RT.MS.hall.y - 2); }
    const w = RT.msToWorld(v, h.lx, h.ly); h.x = w.x; h.y = w.y; h.z = v.z; h.air = false; h.vz = 0; h.chute = false;
  }
};
RT.msBoard = function (p, v, h) {
  if (h.veh) RT.exitVehicle(h.veh, true);
  RT.fxAdd({ k: 'tb', x: h.x, y: h.y, z: h.z, r: Math.max(50, v.z - h.z) });
  h.aboard = v; h.station = null; h.lx = RT.MS.pads.exit[0] + 12; h.ly = 0;
  const w = RT.msToWorld(v, h.lx, h.ly); h.x = w.x; h.y = w.y; h.z = v.z; h.air = false; h.protect = Math.max(h.protect || 0, RT.t + 2);
  G.Net.notify(p.id, '🛸 모선 격납고에 탑승 — 앞쪽 함교의 콘솔에서 F: 조종석/무장석 · 뒤쪽 패드에서 F: 전투기·함선 발진 / 지상 강하', 'major');
};
RT.msUse = function (p) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead) return;
  const v = h.veh && h.veh.d.mother ? h.veh : h.aboard;
  if (!v) return null;
  // 조종석/무장석에서 일어나기
  if (h.veh === v) { RT.exitVehicle(v); return null; }
  if (h.station) { delete v.crew[h.station]; G.Net.notify(p.id, RT.MS.names[h.station] + '에서 일어났습니다', 'info'); h.station = null; return null; }
  const l = RT.msToLocal(v, h.x, h.y);
  const dockedNear = RT.vehicles.filter((c) => c.aboardMs === v && Math.hypot(c.lx - l.lx, c.ly - l.ly) < Math.max(24, c.d.L * 0.8)).sort((a, b) => Math.hypot(a.lx - l.lx, a.ly - l.ly) - Math.hypot(b.lx - l.lx, b.ly - l.ly))[0];
  if (dockedNear) { if (dockedNear.fac !== (n && n.id)) return '자국 기체가 아닙니다.'; RT.msLaunchDocked(p, v, dockedNear); return null; }
  let best = null, bd = 16;
  for (const [k, pos] of Object.entries(RT.MS.stations).concat(Object.entries(RT.MS.pads))) { const d = Math.hypot(pos[0] - l.lx, pos[1] - l.ly); if (d < bd) { bd = d; best = k; } }
  if (!best) return '콘솔이나 패드 가까이에서 F를 누르세요.';
  const lead = n && n.leaderPid === p.id, own = n && v.fac === n.id;
  if (best === 'lift' || best === 'liftb') {
    const to = best === 'lift' ? [RT.MS.stations.pilot[0] - 30, 0] : [RT.MS.pads.exit[0] + 40, 20];
    h.lx = to[0]; h.ly = to[1]; const w = RT.msToWorld(v, h.lx, h.ly); h.x = w.x; h.y = w.y;
    RT.fxAdd({ k: 'tr', x: w.x, y: w.y, z: v.z + 1 });
    return null;
  }
  if (best === 'exit') {
    const q = W().randomWalkable(v.x, v.y, 0, 600) || W().randomWalkable(v.x, v.y, 0, 3000);
    if (!q) return '모선 아래에 착지할 땅이 없습니다 (바다 위).';
    h.aboard = null; h.station = null; h.x = q.x; h.y = q.y; h.z = W().ground(q.x, q.y); h.protect = Math.max(h.protect || 0, RT.t + 2);
    RT.fxAdd({ k: 'tb', x: q.x, y: q.y, z: h.z, r: v.z - h.z });
    G.Net.notify(p.id, '⬇ 지상 강하 완료 — 다시 타려면 O (모바일: 🛸승선 버튼) · 어디서든 전송 빔으로 승선', 'info');
    return null;
  }
  if (!own) return '자국 모선이 아닙니다.';
  if (best === 'fighter' || best === 'ship') {
    const types = best === 'fighter' ? ['gravint', 'grav'] : ['gravdestroyer', 'gravcorvette', 'gravfrigate'];
    const vt = types.find((k) => G.VEHICLES[k].units.some((u) => n.techs[G.UNITS[u].tech])) || types[types.length - 1];
    const d = G.VEHICLES[vt];
    if (!lead && p.rank < d.rank) return G.RANKS[d.rank].name + ' 이상만 출격할 수 있습니다.';
    const nv = RT.mkVehicle(vt, v.x + Math.cos(v.yaw) * 200, v.y + Math.sin(v.yaw) * 200, v.yaw, n.id, best === 'fighter' ? 'aa' : 'aa', n);
    nv.keep = true; nv.unit = d.units[0];
    if (d.kind === 'jet') { nv.z = v.z - v.d.H / 2 - 60; nv.spd = d.speed * 0.6; nv.thr = 0.7; RT.setEuler(nv); }
    else { nv.alt = Math.max(0, v.z - v.d.H / 2 - 80 - Math.max(W().surface(nv.x, nv.y), W().buildingH(nv.x, nv.y)) - 30); nv.z = v.z - v.d.H / 2 - 80; nv.depth = 0; }
    h.aboard = null; h.station = null; h.x = nv.x; h.y = nv.y; h.z = nv.z;
    RT.enterVehicle(h, nv);
    RT.fxAdd({ k: 'hj', x: nv.x, y: nv.y, z: nv.z, r: d.L * 0.6, yaw: 3 });
    G.Net.notify(p.id, '🛫 모선 격납고에서 ' + d.name + ' 발진!', 'good');
    return null;
  }
  if (best === 'pilot') {
    if (!lead && p.rank < 12) return G.RANKS[12].name + ' 이상 또는 국가 원수만 모선을 조종할 수 있습니다.';
    if (v.driver) return '이미 ' + (v.driver.name || '누군가') + '이(가) 조종 중입니다.';
    h.lx = RT.MS.stations.pilot[0] - 3; h.ly = 0;
    RT.enterVehicle(h, v);
    G.Net.notify(p.id, '🛸 모선 조종석 — 외부 스크린으로 조종. W/S 추진 · A/D 선회 · Space/Z 고도 · B 초공간 대시 · M 지도에서 초공간 도약 · 좌클릭 에너지 캐논 · 우클릭 저거넛 · X 핵 · R 일반 탄두 (다른 승무원이 맡은 무장은 제외) · F 일어나기', 'major');
    return null;
  }
  if (!lead && p.rank < 7) return G.RANKS[7].name + ' 이상만 무장석에 앉을 수 있습니다.';
  if (v.crew[best] && v.crew[best] !== h) return RT.MS.names[best] + '은(는) 이미 다른 승무원이 맡고 있습니다.';
  v.crew[best] = h; h.station = best;
  G.Net.notify(p.id, '🎯 ' + RT.MS.names[best] + ' 담당 — 외부 스크린에서 조준 · 좌클릭 발사 · F 일어나기', 'major');
  return null;
};
// 모선 무장 발사 (조준점 기준)
RT.motherFire = function (v, role, aim, by, edge) {
  const wk = RT.MS.roleW[role], i = v.weapons.indexOf(wk);
  if (i < 0) return;
  const W0 = G.WEAPONS[wk];
  if (!aim) aim = [v.x + Math.cos(v.yaw) * 3000, v.y + Math.sin(v.yaw) * 3000, 0];
  aim = aim.slice();
  // 사거리 밖 조준점: 에너지 캐논은 함체 바로 아래, 나머지는 최대 사거리 지점으로 보정
  const dist = Math.hypot(aim[0] - v.x, aim[1] - v.y), maxR = wk === 'm_beam' ? v.d.L * 0.5 : W0.range;
  if (dist > maxR) {
    if (wk === 'm_beam') { aim[0] = v.x; aim[1] = v.y; }
    else { const k = (maxR * 0.98) / dist; aim[0] = v.x + (aim[0] - v.x) * k; aim[1] = v.y + (aim[1] - v.y) * k; }
    aim[2] = W().surface(aim[0], aim[1]);
  }
  aim[0] = G.clamp(aim[0], 10, W().PW - 10); aim[1] = G.clamp(aim[1], 10, W().PH - 10);
  v._aimPt = aim;
  if (W0.charge) {
    v.pend = v.pend || {};
    if (v.pend[i]) { v.pend[i].aim = aim; return; }
    if (edge === false) return; // 누르고 있는 동안 자동 재예약 방지 — 다시 눌러야 다음 발사 예약
    if (v.mag[i] <= 0 && !(v.rl[i] > 0)) v.rl[i] = W0.reload;
    const wait = Math.max(0, v.cd[i], v.rl[i] > 0 ? v.rl[i] : 0, v.mag[i] <= 0 && !(v.rl[i] > 0) ? W0.reload : 0);
    v.chargeT = v.chargeT || {}; v.chargeT[i] = RT.t + wait + W0.charge;
    v.pend[i] = { t: RT.t + wait + W0.charge + 0.05, aim, by };
    RT.fxAdd({ k: 'ch', x: v.x, y: v.y, z: v.z - v.d.H * 0.5, r: W0.charge, yaw: v.id });
    if (by) G.Net.notify(by, '⚡ ' + W0.name + (wait > 0.2 ? ' 재장전 ' + Math.ceil(wait) + '초 후 ' : ' ') + '충전 ' + W0.charge + '초 → 자동 발사', 'info');
    return;
  }
  RT.vehFire(v, i, aim[0] - v.x, aim[1] - v.y, aim[2] - v.z);
};
RT.msOrigin = function (v, wk, i) {
  const d = v.d, W0 = G.WEAPONS[wk], k = W0.mag - v.mag[i];
  const slot = wk === 'm_jugg' ? [[d.L * 0.25, -d.W * 0.18], [d.L * 0.25, d.W * 0.18]][k % 2]
    : wk === 'm_nuke' ? [[-d.L * 0.05, -d.W * 0.12], [-d.L * 0.05, 0], [-d.L * 0.05, d.W * 0.12], [-d.L * 0.15, -d.W * 0.12], [-d.L * 0.15, 0], [-d.L * 0.15, d.W * 0.12]][k % 6]
    : [-d.L * 0.3 + (k % 5) * d.L * 0.06, (k < 5 ? -1 : 1) * d.W * 0.25];
  const w = RT.msToWorld(v, slot[0], slot[1]);
  return { x: w.x, y: w.y, z: wk === 'm_jugg' ? v.z - d.H * 0.5 - 20 : v.z + d.H * 0.5 + 20 };
};
// 모선 에너지 캐논: 함체 아래로 거대한 에너지 빔들을 쏟아부음
RT.motherBeam = function (v, aim) {
  const att = v.driver || Object.values(v.crew || {})[0] || v;
  let cx = v.x, cy = v.y;
  if (aim && Math.hypot(aim[0] - v.x, aim[1] - v.y) < v.d.L * 0.5) { cx = aim[0]; cy = aim[1]; }
  const pts = [[0, 0]];
  for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; pts.push([Math.cos(a) * 650, Math.sin(a) * 650]); }
  for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + 0.5; pts.push([Math.cos(a) * 1300, Math.sin(a) * 1300]); }
  RT.fxAdd({ k: 'ch', x: v.x, y: v.y, z: v.z - v.d.H * 0.5, r: 4, yaw: v.id });
  pts.forEach(([ox, oy], i) => {
    setTimeout(() => {
      if (v.dead) return;
      const x = G.clamp(cx + ox, 5, W().PW - 5), y = G.clamp(cy + oy, 5, W().PH - 5), gz = RT.floorAt(x, y, v.z);
      RT.fxAdd({ k: 'mb', x, y, z: gz, r: Math.max(100, v.z - v.d.H * 0.5 - gz), yaw: i === 0 ? 1 : 0 });
      const c0 = RT._dmgCtx; RT._dmgCtx = { x, y, jugg: true, msFac: v.fac }; try { RT.juggBlast(x, y, gz + 2, i === 0 ? 520 : 380, i === 0 ? 400000 : 220000, att, 'mbx'); } finally { RT._dmgCtx = c0; }
    }, 300 + i * 160);
  });
  setTimeout(() => {
    const gz = W().surface(cx, cy);
    RT.fxAdd({ k: 'n', x: cx, y: cy, z: gz, r: 2400, yaw: 2 });
    const pr = G.S.provinces[W().provAt(cx, cy)];
    if (pr && !(pr.owner >= 0 && RT.friendFac(v.fac, pr.owner))) { pr.pop = Math.max(10, pr.pop * 0.35); pr.infra = Math.max(0.5, pr.infra - 1.2); if (pr.owner >= 0 && pr.owner !== v.fac) { pr.control -= 70; if (pr.control <= 0 && v.fac >= 0 && Sim.atWar(v.fac, pr.owner)) Sim.transfer(pr, v.fac, 'war'); } }
    const nn = G.S.nations[v.fac];
    Sim.log('🛸 ' + (nn ? nn.name : '?') + '의 모선이 ' + (pr ? pr.name : '?') + ' 일대에 모선 에너지 캐논을 발사했습니다! 대지가 증발했습니다.', 'major', Sim.alive().map((x) => x.id));
  }, 300 + pts.length * 160 + 300);
};
RT.motherNuke = function (x, y, z, att) {
  RT.fxAdd({ k: 'n', x, y, z, r: 1000, yaw: 0 });
  RT.juggBlast(x, y, z, 560, 150000, att, false);
  const pr = z > 12000 ? null : G.S.provinces[W().provAt(x, y)], an = att && att.fac >= 0 ? G.S.nations[att.fac] : null;
  if (pr && !(an && pr.owner >= 0 && RT.friendFac(an.id, pr.owner))) { pr.pop = Math.max(10, pr.pop * 0.6); pr.infra = Math.max(0.5, pr.infra - 0.6); if (pr.owner >= 0 && (!an || pr.owner !== an.id)) pr.control -= 40; }
  Sim.log('☢ ' + (an ? an.name + '의 ' + (att && att.d ? att.d.name : '모선') + '이(가) ' : '') + (pr ? pr.name : z > 12000 ? '외계 마더쉽' : '') + '에 핵탄두를 ' + (att && att.d && att.d.sub ? '발사' : '투하') + '했습니다!', 'major', Sim.alive().map((q) => q.id));
};

// ------------------------------------------------------------ 대중교통 (버스 · 지하철 · 철도)
RT.TRANSIT = {
  bus: { tech: 'trn_bus', name: '버스', icon: '🚌', base: 20, perKm: 4 },
  metro: { tech: 'trn_subway', name: '지하철', icon: '🚇', base: 40, perKm: 5, range: 15000 },
  rail: { tech: 'trn_rail', name: '열차', icon: '🚆', base: 80, perKm: 6 },
};
RT.railTier = (n) => (n.techs.trn_hyperloop ? 3 : n.techs.trn_maglev ? 2 : n.techs.trn_hsr ? 1 : 0);
RT.transitDests = function (p, mode, from) {
  const S = G.S, own = S.provinces[from.id].owner, on = Sim.N(own), M = RT.TRANSIT[mode];
  if (!on || !on.techs[M.tech]) return [];
  const ok = (c) => { const o = S.provinces[c.id].owner; return c.id !== from.id && !RT.playerHostile(p, o) && !(o >= 0 && own >= 0 && o !== own && Sim.atWar(o, own)); };
  let list = [];
  if (mode === 'bus') list = W().adj[from.id].map((i) => W().cities[i]).filter(ok);
  else if (mode === 'metro') list = W().cities.filter((c) => S.provinces[c.id].owner === own && ok(c) && Math.hypot(c.px - from.px, c.py - from.py) < M.range);
  else {
    const tier = RT.railTier(on);
    list = W().cities.filter((c) => { const o = S.provinces[c.id].owner, n2 = Sim.N(o); if (!ok(c) || !n2 || !n2.techs.trn_rail) return false; return o === own || Sim.allied(o, own) || tier >= 1; });
  }
  return list.map((c) => {
    const km = Math.hypot(c.px - from.px, c.py - from.py) / 1000;
    const tier = mode === 'rail' ? RT.railTier(on) : 0;
    const dur = mode === 'bus' ? 3 + km * 0.4 : mode === 'metro' ? 2 + km * 0.15 : [5 + km * 0.25, 3 + km * 0.08, 2 + km * 0.04, 1.2 + km * 0.015][tier];
    return { id: c.id, name: c.name, km: Math.round(km * 10) / 10, fare: Math.round(M.base + km * M.perKm * (mode === 'rail' ? 1 + tier * 0.3 : 1)), dur: Math.round(dur * 10) / 10, owner: S.provinces[c.id].owner };
  });
};
RT.transit = function (p, a) {
  const h = p._e, M = RT.TRANSIT[a.mode];
  if (!h || h.dead || !M) return;
  if (h.veh) return '도보 상태에서만 이용할 수 있습니다.';
  if (p._transit) return '이미 이동 중입니다.';
  const from = W().cities.find((c) => Math.hypot(h.x - c.stations[a.mode].x, h.y - c.stations[a.mode].y) < 30);
  if (!from) return M.name + ' 정류장/역 근처가 아닙니다.';
  const d = RT.transitDests(p, a.mode, from).find((x) => x.id === +a.to);
  if (!d) return '갈 수 없는 목적지입니다.';
  if (p.money < d.fare) return '요금이 부족합니다 ($' + d.fare + ')';
  p.money -= d.fare;
  const on = Sim.N(G.S.provinces[from.id].owner); if (on) on.treasury += d.fare;
  const to = W().cities[d.id].stations[a.mode];
  p._transit = { t: RT.t + d.dur, x: to.x, y: to.y };
  h.protect = Math.max(h.protect || 0, RT.t + d.dur + 2);
  G.Net.send(p.id, { t: 'ride', mode: a.mode, from: from.name, to: d.name, dur: d.dur, tier: on ? RT.railTier(on) : 0 });
  return null;
};
RT.transitTick = function (p) {
  const J = p._transit, h = p._e;
  if (!J) return false;
  if (RT.t < J.t) return true;
  p._transit = null;
  if (h && !h.dead) { h.x = J.x + G.rand(-3, 3); h.y = J.y + G.rand(-3, 3); h.z = W().ground(h.x, h.y); h.air = false; h.vz = 0; }
  return false;
};
// ------------------------------------------------------------ 수도 · 정부 본부
RT.parade = function (n, c) {
  const T = W().T, sx = (c.x - 6) * T, sy = c.hq.y + 30, ex = (c.x + 8) * T;
  const wpn = RT.pickWeapon(n);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) {
    const h = RT.mkHuman('soldier', sx - r * 4, sy - 8 + k * 4, n.id, wpn);
    h.parade = RT.t + 70; h.objective = { x: ex - r * 4, y: sy - 8 + k * 4 }; h.speed = 1.4; h.maxHp = h.hp = 200;
  }
  const vt = RT.pickMilVehicle(n, false) || G.MIL_VEHICLES.find((k) => G.VEHICLES[k].kind === 'ground' && G.VEHICLES[k].units.some((u) => Sim.unitAvail(n, u)));
  if (vt) for (let k = 0; k < 3; k++) { const v = RT.mkVehicle(vt, sx - 30 - k * 18, sy, 0, n.id, 'ag', n); v.ai = 'mil'; v.parade = RT.t + 70; v.objective = { x: ex - k * 18, y: sy }; v.keep = true; }
  RT.fxAdd({ k: 'pr', x: c.hq.x, y: c.hq.y, z: c.elev, r: 0 });
};
RT.capitalTick = function (online) {
  RT.humans.forEach((h) => { if (h.parade && RT.t > h.parade) h.dead = true; });
  RT.vehicles.forEach((v) => { if (v.parade && RT.t > v.parade) v.dead = true; });
  for (const p of online) {
    const pe = p._e; if (!pe || pe.z > 3000) continue;
    const c = W().cities[W().provAt(pe.x, pe.y)], pr = G.S.provinces[c.id], n = Sim.N(pr.owner);
    if (!n || n.capital !== c.id || Math.hypot(pe.x - c.hq.x, pe.y - c.hq.y) > 600) continue;
    // 근위대: 정부 본부 정문 경비
    const posts = [[-30, 34], [-18, 34], [18, 34], [30, 34], [-40, -10], [40, -10]];
    const guards = RT.humans.filter((h) => h.guardOf === c.id && !h.dead);
    if (guards.length < posts.length && !RT.playerHostile(p, n.id)) {
      const k = posts.findIndex((_, i) => !guards.some((g) => g.post === i));
      if (k >= 0) { const [ox, oy] = posts[k]; const g = RT.spawnSoldier(n, c.hq.x + ox, c.hq.y + oy - 8, { guardOf: c.id, post: k, home: { x: c.hq.x + ox, y: c.hq.y + oy - 8 } }); g.maxHp = g.hp = g.hp * 2.5; g.speed = 0; g.yaw = Math.PI / 2; }
    }
  }
};
RT.govAct = function (p, a) {
  const n = P.nation(p), S = G.S;
  if (!n || n.leaderPid !== p.id) return '국가 원수만 가능합니다.';
  const cap = W().cities[n.capital], h = p._e;
  const atHQ = cap && h && Math.hypot(h.x - cap.hq.x, h.y - cap.hq.y) < 60;
  if (!atHQ) return '수도의 정부 본부에서만 가능합니다.';
  n.govCd = n.govCd || {};
  const cd = (k, days) => { if ((n.govCd[k] || -1e9) + days > S.day) return '재사용 대기 (' + ((n.govCd[k] + days) - S.day) + '일)'; n.govCd[k] = S.day; return null; };
  switch (a.op) {
    case 'capMove': {
      const pr = S.provinces[+a.v];
      if (!pr || pr.owner !== n.id || pr.id === n.capital) return '자국의 다른 도시만 수도로 정할 수 있습니다.';
      const cost = 20000 + Sim.provsOf(n.id).length * 2000;
      if (n.treasury < cost) return '국고 부족 ($' + G.fmt(cost) + ' 필요)';
      const e = cd('capMove', 30); if (e) return e;
      n.treasury -= cost; const old = W().cities[n.capital];
      n.capital = pr.id; n.stabMod -= 6;
      Sim.log('🏛 ' + n.name + '이(가) 수도를 ' + (old ? old.name : '?') + '에서 ' + pr.name + '(으)로 이전했습니다.', 'major', Sim.alive().map((x) => x.id));
      return null;
    }
    case 'soe': {
      n.soe = !n.soe; n._eff = null;
      Sim.log(n.soe ? '🚨 ' + n.name + ' 정부가 국가 비상사태를 선포했습니다! (동원 강화·경제 위축)' : '✅ ' + n.name + ' 정부가 국가 비상사태를 해제했습니다.', 'major', Sim.alive().map((x) => x.id));
      return null;
    }
    case 'speech': {
      const e = cd('speech', 10); if (e) return e;
      n.stabMod += 6; p.popularity = (p.popularity || 0) + 5;
      Sim.log('🎤 ' + p.name + '이(가) 정부 본부에서 대국민 연설을 했습니다. (안정도 상승)', 'info', [n.id]);
      RT.fxAdd({ k: 'pr', x: cap.hq.x, y: cap.hq.y, z: cap.elev, r: 1 });
      return null;
    }
    case 'parade': {
      const cost = 8000; if (n.treasury < cost) return '국고 부족 ($8,000 필요)';
      const e = cd('parade', 30); if (e) return e;
      n.treasury -= cost; n.stabMod += 5;
      Sim.alive().forEach((x) => { if (x !== n && Sim.atWar(x.id, n.id)) x.stabMod -= 1; });
      RT.parade(n, cap);
      Sim.log('🎖 ' + n.name + '이(가) 수도 ' + cap.name + '에서 대규모 열병식을 거행했습니다!', 'major', Sim.alive().map((x) => x.id));
      return null;
    }
  }
  return null;
};

// ------------------------------------------------------------ 승객 · 아군 승무원
RT.seats = (v) => { const d = v.d; if (d.mother || d.kind === 'jet' || d.kind === 'static' || d.kind === 'sat') return 0; if (v.vt === 'bus') return 20; if (d.kind === 'heli') return 6; if (d.kind === 'ship') return Math.min(30, Math.max(2, Math.round(d.L / 6))); if (v.vt === 'apc') return 8; return v.vt === 'car' || v.vt === 'jeep' ? 3 : 4; };
RT.passengers = (v) => RT.humans.filter((h) => h.veh === v && h.passenger && !h.dead);
RT.boardPassenger = function (h, v) {
  h.veh = v; h.passenger = true; h.x = v.x; h.y = v.y; h.z = v.z; h.air = false;
};
RT.disembark = function (h, v, forced) {
  h.passenger = false; h.veh = null;
  const air = v.d.kind !== 'ground' && v.d.kind !== 'ship' && v.z - W().surface(v.x, v.y) > 6;
  const shipAir = v.d.kind === 'ship' && v.d.grav && v.z - W().surface(v.x, v.y) > 8;
  const pos = W().randomWalkable(v.x, v.y, (v.d.W || 3) / 2 + 2, Math.max(25, (v.d.L || 6) * 0.8)) || { x: v.x + 4, y: v.y };
  h.x = pos.x; h.y = pos.y;
  if (air || shipAir) { h.x = v.x; h.y = v.y; h.z = v.z - 2; h.chute = true; h.air = false; }
  else h.z = W().ground(h.x, h.y);
  if (forced) h.protect = Math.max(h.protect || 0, RT.t + 1);
};
// 운전자가 타면 근처 분대원이 함께 탑승, 내리면 함께 하차
RT.squadBoard = function (h, v) {
  let seats = RT.seats(v) - RT.passengers(v).length;
  if (seats <= 0) return 0;
  let n0 = 0;
  for (const s of RT.humans) {
    if (seats <= 0) break;
    if (s.dead || s.veh || s.role !== 'squad' || s.leader !== h || Math.hypot(s.x - h.x, s.y - h.y) > 45) continue;
    RT.boardPassenger(s, v); seats--; n0++;
  }
  return n0;
};
// 분대원이 근처의 빈 아군 장비(위성 투하·비상 프로토콜 등)에 올라 AI로 운용하며 호위
RT.crewUp = function (p) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead || !n) return;
  const squad = RT.humans.filter((s) => s.role === 'squad' && s.leader === h && !s.dead && !s.veh && Math.hypot(s.x - h.x, s.y - h.y) < 150);
  if (!squad.length) return '근처에 분대원이 없습니다. (계급이 오르면 분대원이 합류합니다)';
  const empty = RT.vehicles.filter((v) => !v.dead && !v.driver && !v.aboardMs && !v.d.mother && v.sat === undefined && (v.ai === null || v.ai === undefined) && v.fac === n.id && v.d.units && ['ground', 'heli', 'ship'].includes(v.d.kind) && Math.hypot(v.x - h.x, v.y - h.y) < 250);
  let k = 0;
  for (const v of empty) {
    const s = squad.shift(); if (!s) break;
    s.veh = v; s.passenger = true; v.npcCrew = s;
    v.ai = 'mil'; v.guard = h; v.keep = true; v.pside = true; v.objective = { x: h.x, y: h.y };
    if (v.d.kind === 'ship') { v.depth = 0; v.side = 1; }
    if (v.d.kind === 'heli') v.z = Math.max(v.z, W().surface(v.x, v.y) + 60);
    RT.fxAdd({ k: 'tr', x: v.x, y: v.y, z: v.z + 2 });
    k++;
  }
  if (!k) return '분대원이 탈 빈 아군 장비가 근처(250m)에 없습니다. 위성 물자 투하나 병기창 출고 후 사용하세요.';
  G.Net.notify(p.id, '🪖 분대원 ' + k + '명이 아군 장비에 탑승해 당신을 호위합니다', 'good');
  return null;
};
// ------------------------------------------------------------ 모선 착함 (전투기·함선으로 격납고 진입)
RT.msBay = (v) => { const w = RT.msToWorld(v, -300, 0); return { x: w.x, y: w.y, z: v.z - v.d.H * 0.5 - 60 }; };
RT.msDockTick = function (v) {
  const bay = RT.msBay(v);
  for (const c of RT.vehicles) {
    if (c.dead || c === v || c.aboardMs || !c.driver || !c.driver.pid || c.fac !== v.fac) continue;
    const d = c.d; if (!(d.kind === 'jet' || d.kind === 'heli' || (d.kind === 'ship' && d.grav && !d.giant))) continue;
    if (Math.hypot(c.x - bay.x, c.y - bay.y) > 260 || c.z < bay.z - 450 || c.z > v.z) continue;
    // 착함
    const docked = RT.vehicles.filter((o) => o.aboardMs === v).length;
    const slot = d.kind === 'ship' ? [-150 + (docked % 4) * 120, 150] : [-380 + (docked % 12) * 40, -150 + Math.floor(docked / 12) * 40];
    const h = c.driver, p = G.S.players[h.pid];
    c.driver = null; h.veh = null; c.pside = false; c.in = {}; c.spd = 0; c.thr = 0; c.vel = { x: 0, y: 0, z: 0 };
    c.aboardMs = v; c.lx = slot[0]; c.ly = slot[1]; c.keep = true;
    RT.passengers(c).forEach((s) => { s.passenger = false; s.veh = null; s.aboard = v; s.lx = slot[0] + 10; s.ly = slot[1] + 8; });
    h.aboard = v; h.station = null; h.lx = slot[0] + 6; h.ly = slot[1] + (slot[1] > 0 ? -10 : 10);
    RT.msDockedPos(v);
    const w = RT.msToWorld(v, h.lx, h.ly); h.x = w.x; h.y = w.y; h.z = v.z;
    RT.fxAdd({ k: 'hj', x: bay.x, y: bay.y, z: bay.z, r: 40, yaw: 3 });
    if (p) G.Net.notify(p.id, '🛬 모선 격납고에 착함했습니다! 기체 옆에서 E: 다시 발진 · 함교로는 [F] 함교 직행 리프트', 'major');
  }
};
RT.msDockedPos = function (v) {
  for (const c of RT.vehicles) {
    if (c.aboardMs !== v) continue;
    if (v.dead) { c.aboardMs = null; c.keep = false; continue; }
    const w = RT.msToWorld(v, c.lx, c.ly); c.x = w.x; c.y = w.y; c.z = v.z + (c.d.kind === 'ship' ? c.d.H * 0.3 + 2 : c.d.kind === 'jet' ? 1.6 : 0.2);
    c.yaw = v.yaw; c.pitch = 0; c.roll = 0; if (c.q) RT.setEuler(c); c.spd = 0; c.vel = { x: 0, y: 0, z: 0 };
  }
};
RT.msLaunchDocked = function (p, v, c) {
  const h = p._e, d = c.d, bay = RT.msBay(v);
  c.aboardMs = null;
  c.x = bay.x; c.y = bay.y; c.z = bay.z - 80; c.yaw = v.yaw;
  if (d.kind === 'jet') { c.spd = d.speed * 0.6; c.thr = 0.7; c.pitch = 0; RT.setEuler(c); }
  else if (d.kind === 'ship') { c.alt = Math.max(0, c.z - Math.max(W().surface(c.x, c.y), W().buildingH(c.x, c.y)) - 30); c.depth = 0; }
  h.aboard = null; h.station = null; h.x = c.x; h.y = c.y; h.z = c.z;
  c.ai = null; RT.enterVehicle(h, c);
  RT.squadBoard(h, c);
  RT.fxAdd({ k: 'hj', x: c.x, y: c.y, z: c.z, r: Math.min(60, d.L * 0.6), yaw: 3 });
  G.Net.notify(p.id, '🛫 ' + d.name + ' 모선에서 발진!', 'good');
};

// ------------------------------------------------------------ 해양전: 소나 · 해저 기지
RT.subHidden = (v) => v.d.sub && v.z < -15 && !(v.revealT > RT.t);
RT.sonarPing = function (src, range, by) {
  let n0 = 0;
  for (const v of RT.vehicles) {
    if (v.dead || !v.d.sub || v === src || !(v.driver || v.ai)) continue;
    if (src.fac !== null && v.fac === src.fac) continue;
    const d = Math.hypot(v.x - src.x, v.y - src.y);
    if (d > range * (1 - (v.d.quiet || 0) * 0.35)) continue;
    v.revealT = RT.t + 25; n0++;
  }
  RT.fxAdd({ k: 'sp', x: src.x, y: src.y, z: Math.min(src.z, -2), r: range });
  return n0;
};
RT.sonarAct = function (p) {
  const h = p._e, v = h && h.veh;
  if (!v || v.d.kind !== 'ship' || v.d.mother) return '함선·잠수함에 탑승해야 소나를 쓸 수 있습니다.';
  if ((v.pingT || 0) > RT.t) return '소나 재충전 중 (' + Math.ceil(v.pingT - RT.t) + '초)';
  v.pingT = RT.t + 6;
  const n = P.nation(p), range = (v.d.asw ? 10000 : v.d.sub ? 7000 : 5000) * (n && n.techs.nav_asw ? 1.2 : 1);
  const k = RT.sonarPing(v, range, p.id);
  if (v.d.sub) v.revealT = RT.t + 8; // 능동 소나는 자기 위치도 노출
  G.Net.notify(p.id, '📡 능동 소나 핑 — 반경 ' + (range / 1000).toFixed(0) + 'km, 잠수함 ' + k + '척 탐지' + (v.d.sub ? ' (내 위치도 8초간 노출)' : ''), k ? 'war' : 'info');
  return null;
};
RT.sonarContacts = function (v, p) {
  if (!v || v.d.kind !== 'ship') return null;
  const out = [];
  for (const o of RT.vehicles) {
    if (o === v || o.dead || o.d.kind !== 'ship' || o.d.mother || !(o.driver || o.ai)) continue;
    const dx = o.x - v.x, dy = o.y - v.y, d = Math.hypot(dx, dy);
    if (d > 9000) continue;
    if (o.d.sub && o.z < -15 && !(o.revealT > RT.t) && d > 700) continue;
    out.push([Math.round(dx), Math.round(dy), Math.round(Math.min(0, o.z)), o.d.sub ? 1 : 0, RT.hostile(v.driver || v, o) ? 1 : o.fac === v.fac ? 0 : 2]);
    if (out.length >= 40) break;
  }
  return out;
};
RT.seabaseSite = function (n) {
  const c = W().cities[n.capital];
  if (!c) return null;
  const T = W().T;
  for (let r = 6; r < 180; r += 3) for (let k = 0; k < 24; k++) {
    const a = (k / 24) * 6.283, x = c.px + Math.cos(a) * r * T, y = c.py + Math.sin(a) * r * T;
    if (x < 300 || y < 300 || x > W().PW - 300 || y > W().PH - 300 || !W().isWater(x, y)) continue;
    const g = W().ground(x, y);
    if (g < -140 && g > -700) return { x: Math.round(x), y: Math.round(y) };
  }
  return null;
};
RT.seabaseTick = function (online) {
  for (const n of G.S.nations) {
    const live = RT.vehicles.find((v) => v.seabase === n.id && !v.dead);
    if (n.dead || !n.techs.nav_seabase) { if (live) live.dead = true; continue; }
    if (!n.seabase) { const s0 = RT.seabaseSite(n); n.seabase = s0 ? { x: s0.x, y: s0.y, down: false, downDay: 0 } : { none: true }; }
    const B = n.seabase;
    if (B.none) continue;
    if (B.down && G.S.day - B.downDay >= 20) { B.down = false; Sim.log('🌊 ' + n.name + '의 해저 기지가 재건되었습니다.', 'info', [n.id]); }
    if (B.down) { if (live) live.dead = true; continue; }
    const near = online.some((p) => p._e && Math.hypot(p._e.x - B.x, p._e.y - B.y) < 9000);
    if (!near) { if (live) live.dead = true; continue; }
    let v = live;
    if (!v) { v = RT.mkVehicle('seabase', B.x, B.y, 0, n.id, 'aa', n); v.seabase = n.id; v.ai = 'static'; v.keep = true; v.z = W().ground(B.x, B.y) + 2; }
    // 기지 소나: 주변 적 잠수함 자동 탐지 · 아군 함정 보급
    if (!(v.pingT > RT.t)) { v.pingT = RT.t + 5; RT.sonarPing(v, 4000); }
    for (const o of RT.vehicles) if (!o.dead && o.fac === n.id && o.d.kind === 'ship' && !o.d.mother && Math.hypot(o.x - v.x, o.y - v.y) < 350) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.02); o.mag = o.weapons.map((w) => G.WEAPONS[w].mag); }
  }
};
RT.onSeabaseKill = function (t, ap) {
  const n = G.S.nations[t.seabase];
  if (!n || !n.seabase) return;
  n.seabase.down = true; n.seabase.downDay = G.S.day;
  for (const u of ['u_sub', 'u_ssn', 'u_deepsub']) if (n.stock[u]) n.stock[u] *= 0.8;
  if (ap) { P.addMerit(ap, 400, n.name + ' 해저 기지 파괴'); ap.money += 15000; }
  Sim.log('🌊 ' + n.name + '의 해저 기지가 ' + (ap ? ap.name + '에 의해 ' : '') + '파괴되었습니다! 잠수함 전력 손실', 'major', Sim.alive().map((x) => x.id));
};

// ------------------------------------------------------------ 방패 (개인) · 기지 방어막
RT.SHIELDS = [
  { id: 'wood', name: '나무 방패', hp: 400, regen: 0.02, slow: 0.55, tech: null },
  { id: 'iron', name: '철 방패', hp: 1100, regen: 0.025, slow: 0.6, tech: 'shd_iron' },
  { id: 'mecha', name: '메카 방패', hp: 2000, regen: 0.04, slow: 0.75, tech: 'shd_mecha' },
  { id: 'blue', name: '블루 에너지 쉴드', hp: 3200, regen: 0.09, slow: 0.9, tech: 'shd_blue', energy: true },
  { id: 'beam', name: '빔 에너지 쉴드', hp: 5000, regen: 0.1, slow: 0.92, tech: 'shd_beam', energy: true },
  { id: 'plasma', name: '플라즈마 에너지 쉴드', hp: 8000, regen: 0.11, slow: 0.94, tech: 'shd_plasma', energy: true, juggBreak: true },
  { id: 'doom', name: '둠 에너지 쉴드', hp: 14000, regen: 0.12, slow: 0.96, tech: 'shd_doom', energy: true, juggBlock: true },
  { id: 'jugg', name: '저거넛 에너지 쉴드', hp: 22000, regen: 0.14, slow: 1, tech: 'shd_jugg', energy: true, juggBlock: true },
];
RT.SHIELD_IDX = Object.fromEntries(RT.SHIELDS.map((s, i) => [s.id, i]));
RT.natShieldTier = (n) => { let k = 0; if (n) RT.SHIELDS.forEach((s, i) => { if (s.tech && n.techs[s.tech]) k = i; }); return k; };
// 개체의 방패 상태 (사람: 플레이어만, 차량: 저거넛 쉴드 장착 메카)
RT.shieldOf = function (e) {
  if (e.kind === 'h') {
    const p = e.pid && G.S.players[e.pid];
    if (!p) return null;
    const tier = RT.natShieldTier(P.nation(p));
    if (!e.sh || e.sh.tier !== tier) e.sh = { tier, hp: RT.SHIELDS[tier].hp, brokeT: 0, hitT: 0 };
    return e.sh;
  }
  if (e.kind === 'v' && e.d.shield) { const tier = RT.SHIELD_IDX[e.d.shield]; if (!e.sh) e.sh = { tier, hp: RT.SHIELDS[tier].hp * 2, brokeT: 0, hitT: 0 }; return e.sh; }
  return null;
};
RT.shieldTick = function (e, dt) {
  const S0 = e.sh; if (!S0) return;
  const T = RT.SHIELDS[S0.tier], max = T.hp * (e.kind === 'v' ? 2 : 1);
  if (RT.t - S0.hitT > 2 && S0.hp < max) S0.hp = Math.min(max, S0.hp + max * T.regen * dt);
  if (S0.hp <= 0 && !(S0.brokeT > RT.t)) S0.hp = max * 0.2;
};
// 피해 차단: 방패를 든 방향(정면 ±75°)에서 온 공격을 막는다
RT.shieldBlock = function (t, dmg, att) {
  if (!t.shUp) return dmg;
  const S0 = RT.shieldOf(t); if (!S0 || S0.brokeT > RT.t || S0.hp <= 0) return dmg;
  const C0 = RT._dmgCtx, src = C0 && C0.x !== undefined ? C0 : att && att.x !== undefined ? att : null;
  if (!src) return dmg;
  const a = Math.atan2(src.y - t.y, src.x - t.x), face = t.kind === 'v' ? (t.turret !== undefined ? t.turret : t.yaw) : t.yaw;
  if (Math.abs(G.angNorm(a - face)) > 1.3 && Math.hypot(src.x - t.x, src.y - t.y) > 3) return dmg;
  const T = RT.SHIELDS[S0.tier];
  S0.hitT = RT.t;
  if (C0 && C0.jugg) {
    if (T.juggBlock) { S0.hp -= T.hp * 0.25; RT.fxAdd({ k: 'shb', x: t.x, y: t.y, z: t.z + 1.5, r: 12, yaw: S0.tier }); if (t.pid) G.Net.notify(t.pid, '🛡 ' + T.name + '이(가) 저거넛 캐논을 막아냈습니다!', 'good'); return 0; }
    if (T.juggBreak) { S0.hp = 0; S0.brokeT = RT.t + 10; t.stunT = RT.t + 2.5; RT.fxAdd({ k: 'shx', x: t.x, y: t.y, z: t.z + 1.5, r: 10, yaw: S0.tier }); if (t.pid) G.Net.notify(t.pid, '💥 저거넛 캐논에 ' + T.name + '이(가) 부서졌습니다! 스턴', 'bad'); return Math.min(dmg, t.maxHp * 0.15); }
    return dmg;
  }
  const absorbed = Math.min(S0.hp, dmg);
  S0.hp -= absorbed;
  RT.fxAdd({ k: 'shb', x: t.x, y: t.y, z: t.z + (t.kind === 'v' ? t.d.H * 0.5 : 1.3), r: Math.min(8, 1 + dmg / 300), yaw: S0.tier });
  if (S0.hp <= 0) { S0.brokeT = RT.t + (T.energy ? 6 : 12); RT.fxAdd({ k: 'shx', x: t.x, y: t.y, z: t.z + 1.3, r: 4, yaw: S0.tier }); if (t.pid) G.Net.notify(t.pid, '🛡 ' + T.name + ' 파괴 — ' + (T.energy ? 6 : 12) + '초 후 복구', 'bad'); }
  return dmg - absorbed;
};
// 기지 방어막 (돔): 블루 쉴드 → 수도, 빔 쉴드부터 → 모든 도시
RT.domeList = [];
RT.domeTick = function () {
  RT.domeList = [];
  RT.baseDomes();
  for (const n of G.S.nations) {
    if (n.dead) continue;
    const tier = RT.natShieldTier(n);
    if (tier < 3) continue;
    n.domes = n.domes || {};
    for (const p of Sim.provsOf(n.id)) {
      if (!(p.id === n.capital || tier >= 4)) continue;
      const c = W().cities[p.id], max = 15000 * (tier - 2);
      if (n.domes[p.id] === undefined) n.domes[p.id] = max;
      if (n.domes[p.id] > 0 && !RT.domeIsOff(n.id, p.id)) RT.domeList.push({ n, c, pid: p.id, tier, R: c.rr * W().T + 140, max });
    }
  }
};
RT.domeAbsorb = function (p) {
  if (!RT.domeList.length || p.kind === 'sbeam' || p.sting) return false;
  for (const D of RT.domeList) {
    const dx = p.x - D.c.px, dy = p.y - D.c.py;
    if (Math.abs(dx) > D.R || Math.abs(dy) > D.R) continue;
    const gz = D.c.elev, dd = Math.hypot(dx, dy, p.z - gz);
    if (dd > D.R) continue;
    const o = p.owner;
    if (o && Math.hypot(o.x - D.c.px, o.y - D.c.py, (o.z || 0) - gz) < D.R) continue; // 안쪽에서 쏜 것은 통과
    const hostile = p.strategic ? true : o ? o.fac !== D.n.id && (o.fac === -7 || o.fac === -9 || (o.fac >= 0 && Sim.atWar(o.fac, D.n.id)) || (o.pid && RT.playerHostile(G.S.players[o.pid], D.n.id)) || (o.driver && o.driver.pid && RT.playerHostile(G.S.players[o.driver.pid], D.n.id))) : p.fac !== D.n.id;
    if (!hostile) continue;
    if (D.missileOnly && !(p.kind === 'missile' || p.kind === 'shell' || p.kind === 'rocket' || p.kind === 'bomb' || p.strategic)) continue;
    if (p.kind === 'jugg') {
      if (D.tier >= 6) { D.n.domes[D.pid] -= D.max * 0.35; p.dead = true; RT.fxAdd({ k: 'dome', x: p.x, y: p.y, z: p.z, r: 60, yaw: D.tier }); return true; }
      D.n.domes[D.pid] = 0; RT.fxAdd({ k: 'domex', x: D.c.px, y: D.c.py, z: gz, r: D.R, yaw: D.tier }); Sim.log('🛡 ' + D.c.name + '의 기지 방어막이 저거넛 캐논에 붕괴했습니다!', 'war', [D.n.id]);
      return false;
    }
    D.n.domes[D.pid] -= Math.min(4000, (p.dmg || 50) * (p.splash ? 1.5 : 0.5));
    p.dead = true;
    RT.fxAdd({ k: 'dome', x: p.x, y: p.y, z: p.z, r: Math.min(30, 3 + (p.splash || 2)), yaw: D.tier });
    if (D.n.domes[D.pid] <= 0) { D.n.domes[D.pid] = 0; RT.fxAdd({ k: 'domex', x: D.c.px, y: D.c.py, z: gz, r: D.R, yaw: D.tier }); Sim.log('🛡 ' + D.c.name + '의 기지 방어막이 무너졌습니다!', 'war', [D.n.id]); }
    return true;
  }
  return false;
};
// ------------------------------------------------------------ 플래닛 인베이전 (외계 반중력 함대 침공)
RT.invasionTick = function (online) {
  const I = G.S.invasion;
  if (!I || !I.active) return;
  for (const p of online) {
    const pe = p._e; if (!pe || pe.dead || pe.z > 3000) continue;
    const near = (f) => RT.vehicles.filter((v) => !v.dead && v.fac === -7 && f(v) && Math.hypot(v.x - pe.x, v.y - pe.y) < 7000).length;
    if (near((v) => v.vt === 'aship') < 2 && Math.random() < 0.03) {
      const a = Math.random() * 6.28, x = G.clamp(pe.x + Math.cos(a) * 4500, 300, W().PW - 300), y = G.clamp(pe.y + Math.sin(a) * 4500, 300, W().PH - 300);
      const v = RT.mkVehicle('aship', x, y, a + Math.PI, -7, 'aa', null); v.ai = 'mil'; v.invader = true; v.objective = { x: pe.x, y: pe.y }; v.side = 1; v.alt = 120;
      v.z = Math.max(W().surface(x, y), W().buildingH(x, y)) + 150; RT.fxAdd({ k: 'hj', x, y, z: v.z, r: 80, yaw: 3 });
      G.Net.notify(p.id, '👽 침략군 반중력 전함이 초공간 도약으로 나타났습니다!', 'war');
    }
    if (near((v) => v.vt === 'ufo') < 4 && Math.random() < 0.06) {
      const a = Math.random() * 6.28, u = RT.mkVehicle('ufo', pe.x + Math.cos(a) * 2500, pe.y + Math.sin(a) * 2500, a + Math.PI, -7, 'aa', null);
      u.ai = 'mil'; u.invader = true; u.z = W().surface(u.x, u.y) + 400; u.spd = 200; u.objective = { x: pe.x, y: pe.y }; RT.setEuler(u);
    }
    RT.vehicles.forEach((v) => { if (v.invader && !v.dead && Math.hypot(v.x - pe.x, v.y - pe.y) < 9000) v.objective = { x: pe.x, y: pe.y }; });
  }
};
RT.onInvaderKill = function (t, ap) {
  const I = G.S.invasion; if (!I || !I.active) return;
  const dmg = t.vt === 'aship' ? 60000 : 12000;
  I.hp -= dmg;
  if (ap) { P.addMerit(ap, t.vt === 'aship' ? 400 : 100, '침략군 ' + t.d.name + ' 격파'); ap.money += t.vt === 'aship' ? 12000 : 2500; }
  if (I.hp <= 0) Sim.invasionEnd(ap ? ap.nation : -1, ap ? ap.name : null);
};
// ------------------------------------------------------------ 메카
RT.MECH_CD = { spin: 4, eyelaser: 6, stomp: 5, barrage: 8, charge: 5 };
RT.mechSkill = function (v, key, aim, by) {
  const d = v.d, sk = d.skills && d.skills[key];
  if (!sk) return;
  v.skCd = v.skCd || {};
  if ((v.skCd[sk] || 0) > RT.t) { if (by && !(v._skWarn > RT.t)) { v._skWarn = RT.t + 1; G.Net.notify(by, '스킬 재사용 대기 ' + Math.ceil(v.skCd[sk] - RT.t) + '초', 'bad'); } return; }
  v.skCd[sk] = RT.t + RT.MECH_CD[sk];
  if (sk === 'spin') { v.spinT = RT.t + 0.9; v.spinHits = 0; RT.fxAdd({ k: 'spin', x: v.x, y: v.y, z: v.z + d.H * 0.5, r: d.L * 1.7 }); }
  else if (sk === 'eyelaser') { v.eyeT = RT.t + 1.8; v.eyeAim = aim; }
  else if (sk === 'stomp') { v.stompT = RT.t + (d.hover ? 0.05 : 0.25); }
  else if (sk === 'barrage') { v.barrage = 10; v.barT = 0; v.eyeAim = aim; }
  else if (sk === 'charge') { v.chargeRun = RT.t + 1.3; }
};
RT.mechAoE = function (v, R, dmg, lift, by) {
  for (const e of RT.humans) { if (e.dead || e.veh || e === v.driver) continue; const dd = Math.hypot(e.x - v.x, e.y - v.y); if (dd > R || Math.abs(e.z - v.z) > R) continue; if (!(RT.hostile(v.driver || v, e) || e.role === 'civ')) continue; RT.damage(e, dmg * (1 - dd / (R * 1.3)), true, v.driver || v); const a = Math.atan2(e.y - v.y, e.x - v.x); e.air = true; e.vz = lift; e.x += Math.cos(a) * 6; e.y += Math.sin(a) * 6; }
  for (const o of RT.vehicles) { if (o === v || o.dead || o.sat !== undefined || o.d.mother) continue; const dd = Math.hypot(o.x - v.x, o.y - v.y) - Math.max(o.d.L, o.d.W) * 0.4; if (dd > R || Math.abs(o.z - v.z) > R + o.d.H) continue; if (!RT.hostile(v.driver || v, o) && o.driver) continue; RT.damage(o, dmg * 1.5 * (1 - Math.max(0, dd) / (R * 1.3)), true, v.driver || v); if (o.d.kind === 'ground' || o.d.kind === 'mech') { const a = Math.atan2(o.y - v.y, o.x - v.x); o.x += Math.cos(a) * 8; o.y += Math.sin(a) * 8; o.spd = 0; } }
  RT.damageBuildings(v.x, v.y, v.z, dmg * 0.5, R * 0.6);
};
RT.mechTick = function (v, dt) {
  const d = v.d, att = v.driver || v;
  if (v.spinT > RT.t) { v.yaw += dt * 14; const ph = 1 - (v.spinT - RT.t) / 0.9; if ((ph > 0.3 && v.spinHits === 0) || (ph > 0.7 && v.spinHits === 1)) { v.spinHits++; RT.mechAoE(v, d.L * 1.7, d.jugg ? 6000 : 2200, 14); } }
  if (v.stompT && RT.t >= v.stompT) { v.stompT = 0; RT.fxAdd({ k: 'stomp', x: v.x, y: v.y, z: W().surface(v.x, v.y) + 0.5, r: d.L * 3 }); RT.mechAoE(v, d.L * 3, d.jugg ? 5000 : 1800, 18); }
  if (v.eyeT > RT.t && !(v.eyeCd > RT.t)) {
    v.eyeCd = RT.t + 0.08;
    const aim = v.aimPt || v.eyeAim || [v.x + Math.cos(v.yaw) * 500, v.y + Math.sin(v.yaw) * 500, v.z];
    for (const s of [-1, 1]) { const ox = v.x + Math.cos(v.yaw) * d.L * 0.35 + Math.cos(v.yaw + Math.PI / 2) * s * d.W * 0.08, oy = v.y + Math.sin(v.yaw) * d.L * 0.35 + Math.sin(v.yaw + Math.PI / 2) * s * d.W * 0.08, oz = v.z + d.H * 0.86; RT.shoot(v, 'm_laser', ox, oy, oz, aim[0] - ox, aim[1] - oy, aim[2] - oz); const pr = RT.projs[RT.projs.length - 1]; pr.dmg = d.jugg ? 420 : 200; pr.eye = true; }
  }
  if (v.barrage > 0) { v.barT -= dt; if (v.barT <= 0) { v.barT = 0.14; v.barrage--; const aim = v.aimPt || v.eyeAim || [v.x + Math.cos(v.yaw) * 800, v.y + Math.sin(v.yaw) * 800, v.z]; const ox = v.x + G.rand(-3, 3), oy = v.y + G.rand(-3, 3), oz = v.z + d.H * 0.95; RT.shoot(v, 'm_missile', ox, oy, oz, aim[0] - ox + G.rand(-40, 40), aim[1] - oy + G.rand(-40, 40), aim[2] - oz + 60); } }
  // 충전 무장 예약 발사
  if (v.pend) for (const i in v.pend) { const P0 = v.pend[i]; if (RT.t >= P0.t) { delete v.pend[i]; v._aimPt = P0.aim; v.chargeT = v.chargeT || {}; v.chargeT[i] = RT.t - 0.01; const ok = RT.vehFire(v, +i, P0.aim[0] - v.x, P0.aim[1] - v.y, P0.aim[2] - v.z); if (P0.by && ok) G.Net.notify(P0.by, '💥 ' + G.WEAPONS[v.weapons[i]].name + ' 발사!', 'major'); } }
  // 돌진 충돌 (저거넛 메카: 부딪힌 쪽만 피해)
  const spd = Math.hypot(v.vx || 0, v.vy || 0);
  if (spd > 8 && (d.ram || d.crush) && (v.driver || v.ai)) {
    v.ramHit = v.ramHit || {};
    const R = Math.max(d.L, d.W) * 0.6;
    for (const o of RT.vehicles) {
      if (o === v || o.dead || o.sat !== undefined || o.d.mother || o.aboardMs || Math.abs(o.x - v.x) > R + 20 || Math.abs(o.y - v.y) > R + 20) continue;
      if (Math.hypot(o.x - v.x, o.y - v.y) - Math.max(o.d.L, o.d.W) * 0.4 > R || Math.abs(o.z - v.z) > d.H) continue;
      if (!(RT.hostile(att, o) || (!o.driver && !o.ai && o.fac !== v.fac))) continue;
      if ((v.ramHit[o.id] || 0) > RT.t) continue; v.ramHit[o.id] = RT.t + 0.6;
      RT.damage(o, spd * (d.ram ? 160 : 40) * (v.chargeRun > RT.t ? 3 : 1), true, att);
      const a = Math.atan2(o.y - v.y, o.x - v.x); o.x += Math.cos(a) * (d.ram ? 10 : 3); o.y += Math.sin(a) * (d.ram ? 10 : 3);
      if (!d.ram) RT.damage(v, spd * 20, true, null);
      RT.fxAdd({ k: 'pn', x: o.x, y: o.y, z: o.z + 2, r: d.ram ? 8 : 4 });
    }
    for (const e of RT.humans) { if (e.dead || e.veh || e === v.driver || e.aboard || Math.abs(e.x - v.x) > R || Math.abs(e.y - v.y) > R || Math.abs(e.z - v.z) > d.H) continue; if (!(RT.hostile(att, e) || e.role === 'civ')) continue; if ((v.ramHit['h' + e.id] || 0) > RT.t) continue; v.ramHit['h' + e.id] = RT.t + 0.8; RT.damage(e, spd * 20, true, att); const a = Math.atan2(e.y - v.y, e.x - v.x); e.air = true; e.vz = 10; e.x += Math.cos(a) * 5; e.y += Math.sin(a) * 5; }
  }
};
RT.physMech = function (v, inp, dt) {
  const d = v.d;
  v.vx = v.vx || 0; v.vy = v.vy || 0; v.vz = v.vz || 0;
  RT.mechTick(v, dt);
  let mx = 0, my = 0, run = 1;
  if (inp.mv) { mx = inp.mv[0]; my = inp.mv[1]; }
  else if (inp.thr) { mx = Math.cos(v.yaw) * inp.thr; my = Math.sin(v.yaw) * inp.thr; if (inp.st) v.yaw += inp.st * 1.6 * dt; }
  const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
  if (d.jugg) { v.spdMul = G.clamp((v.spdMul || 1) + ((inp.faster ? 1 : 0) - (inp.slower ? 1 : 0)) * dt * Math.max(1.2, (v.spdMul || 1) * 0.9), 0.25, 10); run = v.spdMul; }
  else run = inp.faster ? 1.6 : 1;
  if (v.chargeRun > RT.t) { mx = Math.cos(v.yaw); my = Math.sin(v.yaw); run = (d.jugg ? 2.5 : 2) * 1.8; }
  const sp = d.speed * run * (v.shUp ? 0.7 : 1) * (v.stunT > RT.t ? 0 : 1);
  const k = Math.min(1, dt * (d.hover ? (d.jugg ? 2.5 : 3) : 6));
  v.vx += (mx * sp - v.vx) * k; v.vy += (my * sp - v.vy) * k;
  if (v.dashT > RT.t) { v.vx = v.dashV[0]; v.vy = v.dashV[1]; }
  if (!inp.mv && ml > 0.1 && !(v.spinT > RT.t)) v.yaw = turnTo(v.yaw, Math.atan2(my, mx), 2.5, dt);
  const nx = G.clamp(v.x + v.vx * dt, 20, W().PW - 20), ny = G.clamp(v.y + v.vy * dt, 20, W().PH - 20);
  if (d.hover) {
    const vRate = d.jugg ? 80 * Math.max(1, (v.spdMul || 1) * 0.8) : 30;
    v.alt = G.clamp((v.alt || 0) + ((inp.up || 0) * vRate + (inp.climb || 0) * sp) * dt, 0, d.jugg ? 14000 : 400);
    const hi = v.z > 20000, floor = hi ? RT.floorAt(nx, ny, v.z) : Math.max(W().surface(nx, ny), W().buildingH(nx, ny) + 2);
    if (hi && RT.amsSolid(nx, ny, v.z, d.L * 0.4)) { v.vx *= -0.3; v.vy *= -0.3; } else { v.x = nx; v.y = ny; }
    v.z = G.lerp(v.z, floor + 3 + v.alt + Math.sin(RT.t * 1.5 + v.id) * 0.6, Math.min(1, dt * (d.jugg ? 8 : 3)));
  } else {
    // 보행: 건물은 부수고 지나가거나 막힘, 깊은 물은 못 감
    const R = Math.max(d.W * 0.4, 1);
    let ok = true;
    if (v.z > 20000) { if (RT.amsSolid(nx, ny, v.z, R) || RT.platformZ(nx, ny, v.z) < -1e8) ok = false; }
    else for (const [ox, oy] of [[R, 0], [-R, 0], [0, R], [0, -R], [0, 0]]) {
      const x = nx + ox, y = ny + oy, i = W().idx(x, y), t = W().tiles[i];
      if (t === W().TT.BUILD && d.war && RT.friendTileOf(v, i)) continue;
      if (t === W().TT.BUILD) { if (d.crush && W().bht[i] < d.H * 1.4 && Math.hypot(v.vx, v.vy) > 3) RT.collapse(i); else if (W().bht[i] + W().el[i] > v.z + 1.5) ok = false; }
      if (W().isWater(x, y) && W().ground(x, y) < -d.H * 0.55) ok = false;
    }
    if (ok) { v.x = nx; v.y = ny; } else { v.vx *= -0.2; v.vy *= -0.2; }
    const g = v.z > 20000 ? RT.floorAt(v.x, v.y, v.z) : Math.max(W().ground(v.x, v.y), W().isWater(v.x, v.y) ? W().ground(v.x, v.y) : -1e9);
    if (inp.jump && v.z <= g + 0.3 && !(v.stunT > RT.t)) v.vz = d.jump || 12;
    v.vz -= 22 * dt; v.z += v.vz * dt;
    if (v.z <= g) { if (v.vz < -18 && d.crush) { RT.fxAdd({ k: 'stomp', x: v.x, y: v.y, z: g + 0.5, r: d.L * 1.5 }); RT.mechAoE(v, d.L * 1.5, 600, 8); } v.z = g; v.vz = 0; }
  }
  v.spd = Math.hypot(v.vx, v.vy);
  v.vel = { x: v.vx, y: v.vy, z: 0 };
  if (v.sh) RT.shieldTick(v, dt);
};
RT.mechDash = function (v, dx, dy) {
  if ((v.dashCd || 0) > RT.t) return;
  const l = Math.hypot(dx, dy) || 1, sp = v.d.speed * (v.d.hover ? 5 : 3.5);
  v.dashV = [(dx / l) * sp, (dy / l) * sp]; v.dashT = RT.t + 0.35; v.dashCd = RT.t + (v.d.jugg ? 0.8 : 1.4);
  RT.fxAdd({ k: 'hd', x: v.x, y: v.y, z: v.z + v.d.H * 0.4, r: Math.round(sp * 0.35), yaw: Math.atan2(dy, dx) });
};
// 충전 무장: 한 번 누르면 충전 후 자동 발사
RT.mechPress = function (v, i, aim, by, edge) {
  const wk = v.weapons[i]; if (!wk) return;
  const W0 = G.WEAPONS[wk];
  if (W0.proj === 'jugg') {
    aim = aim.slice(); const dx = aim[0] - v.x, dy = aim[1] - v.y, dz = aim[2] - v.z, dd = Math.hypot(dx, dy, dz) || 1, MIN = 400;
    if (dd < MIN) { const fx = dd > 5 ? dx / dd : Math.cos(v.yaw), fy = dd > 5 ? dy / dd : Math.sin(v.yaw), fz = dd > 5 ? dz / dd : 0; aim[0] = v.x + fx * MIN; aim[1] = v.y + fy * MIN; aim[2] = v.z + fz * MIN; }
  }
  v._aimPt = aim;
  if (!W0.charge) return RT.vehFire(v, i, aim[0] - v.x, aim[1] - v.y, aim[2] - (v.z + v.d.H * 0.6));
  v.pend = v.pend || {};
  if (v.pend[i]) { v.pend[i].aim = aim; return; }
  if (!edge) return;
  if (v.mag[i] <= 0 && !(v.rl[i] > 0)) v.rl[i] = W0.reload;
  const wait = Math.max(0, v.cd[i], v.rl[i] > 0 ? v.rl[i] : 0);
  v.pend[i] = { t: RT.t + wait + W0.charge + 0.05, aim, by };
  RT.fxAdd({ k: 'ch', x: v.x, y: v.y, z: v.z + v.d.H * 0.6, r: W0.charge, yaw: v.id });
  if (by) G.Net.notify(by, '⚡ ' + W0.name + (wait > 0.2 ? ' 재장전 ' + Math.ceil(wait) + '초 후 ' : ' ') + '충전 ' + W0.charge + '초 → 자동 발사', 'info');
};
RT.driveMech = function (p, v, inp, dt) {
  const k = inp.k || {}, mk = inp.mk || {}, d = v.d, cy = inp.cy || 0;
  const f = (k.w ? 1 : 0) - (k.s ? 1 : 0), r = (k.d ? 1 : 0) - (k.a ? 1 : 0);
  const mv = [Math.cos(cy) * f - Math.sin(cy) * r, Math.sin(cy) * f + Math.cos(cy) * r];
  const cp = inp.cp || 0, fly = d.jugg && ((v.alt || 0) > 15 || f > 0 && cp > 0.15);
  if (fly) { const ch = Math.cos(cp); mv[0] *= f ? ch : 1; mv[1] *= f ? ch : 1; }
  v.in = { mv, up: d.hover ? (k.space ? 1 : 0) - (k.z ? 1 : 0) : 0, climb: fly ? Math.sin(cp) * f : 0, jump: !d.hover && k.space, faster: k.shift, slower: k.ctrl };
  if (!(v.spinT > RT.t)) v.yaw = turnTo(v.yaw, cy, d.jugg ? 3 : 2.4, dt);
  const aim = inp.aim || [v.x + Math.cos(cy) * 500, v.y + Math.sin(cy) * 500, v.z];
  v.aimPt = aim; v.turret = Math.atan2(aim[1] - v.y, aim[0] - v.x);
  v.gunPitch = G.clamp(Math.atan2(aim[2] - (v.z + d.H * 0.6), Math.hypot(aim[0] - v.x, aim[1] - v.y)), -0.8, 0.9);
  const prev = p._mkPrev || {};
  if (mk.x && !prev.x) RT.mechDash(v, Math.hypot(mv[0], mv[1]) > 0.1 ? mv[0] : Math.cos(cy), Math.hypot(mv[0], mv[1]) > 0.1 ? mv[1] : Math.sin(cy));
  if (d.gf && k.b && !p._bb) RT.hyperDash(v);
  p._bb = !!k.b;
  for (const key of ['q', 'f', 'c']) if (mk[key] && !prev[key]) RT.mechSkill(v, key, aim, p.id);
  p._mkPrev = Object.assign({}, mk);
  if (d.shield) RT.shieldOf(v);
  v.shUp = !!(inp.f4 && d.shield) && !(v.sh && v.sh.brokeT > RT.t);
  if (v.stunT > RT.t) return;
  if (d.war) return RT.driveWar(p, v, inp, aim);
  const fp = p._mfPrev || [];
  [inp.f1, inp.f2, inp.f3].forEach((on, i) => { if (on && v.weapons[i]) RT.mechPress(v, i, aim, p.id, !fp[i]); });
  p._mfPrev = [!!inp.f1, !!inp.f2, !!inp.f3];
};
RT.aiMech = function (v, dt) {
  const d = v.d;
  v.tgtT -= dt;
  if (v.tgtT <= 0) { v.tgtT = 0.6; v.tgt = RT.findTarget(v, 1600, true); }
  let t = v.tgt; if (t && (t.dead || (t.kind === 'h' && t.veh))) t = v.tgt = null;
  const goal = t || v.objective || v.goal;
  v.in = {};
  if (!goal) return;
  const c = t ? center(t, v) : { x: goal.x, y: goal.y, z: W().ground(goal.x, goal.y) };
  const dx = c.x - v.x, dy = c.y - v.y, dist = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  const keep = t ? (v.weapons.some((w) => G.WEAPONS[w].melee) ? 12 : 300) : 20;
  const mvk = dist > keep ? 1 : dist < keep * 0.5 ? -0.6 : 0;
  v.in = { mv: [Math.cos(a) * mvk + Math.cos(a + Math.PI / 2) * (v.side || 1) * (t && dist < 600 ? 0.4 : 0), Math.sin(a) * mvk + Math.sin(a + Math.PI / 2) * (v.side || 1) * (t && dist < 600 ? 0.4 : 0)] };
  v.yaw = turnTo(v.yaw, a, 2, dt); v.turret = a;
  if (!t) return;
  v.aimPt = [c.x, c.y, c.z];
  if (d.war) return RT.aiWar(v, t, c, dist);
  v.weapons.forEach((wk, i) => { const W0 = G.WEAPONS[wk]; if (dist > (W0.melee ? W0.range + 6 : W0.range) || v.mag[i] <= 0) return; RT.mechPress(v, i, [c.x, c.y, c.z], null, true); });
  if (d.skills && Math.random() < dt * 0.25) RT.mechSkill(v, Math.random() < 0.5 ? 'q' : 'f', [c.x, c.y, c.z], null);
};

// ------------------------------------------------------------ 기지: 포탑 · 본관 · 방어막
RT.baseWeapon = (n) => (n.techs.bas_atk4 ? 'bt_energy' : n.techs.bas_atk3 ? 'bt_rail' : n.techs.bas_atk2 ? 'bt_msl' : 'bt_mg');
RT.baseHpMul = (n) => 1 + (n.techs.bas_def1 ? 1 : 0) + (n.techs.bas_def3 ? 2 : 0);
RT.baseZ = (b) => (G.BASE_TYPES[b.type].water ? 2 : W().surface(b.x, b.y));
RT.allBases = function () { const out = []; for (const n of G.S.nations) if (!n.dead && n.bases) for (const b of n.bases) out.push([n, b]); return out; };
RT.baseTick = function (online) {
  const live = new Map();
  for (const v of RT.vehicles) if (v.baseId !== undefined && !v.dead) { if (!live.has(v.baseId)) live.set(v.baseId, []); live.get(v.baseId).push(v); }
  const keep = new Set();
  for (const [n, b] of RT.allBases()) {
    if (b.down || !n.techs.bas_atk1 && b.type !== 'fleet' && b.type !== 'naval' && b.type !== 'fort') { /* 포탑 없음 (본관만) */ }
    const near = online.some((p) => p._e && Math.hypot(p._e.x - b.x, p._e.y - b.y) < 6000);
    if (!near || b.down) continue;
    keep.add(b.id);
    if (live.has(b.id)) { for (const v of live.get(b.id)) { v.fac = n.id; if (n.techs.bas_def2 && v.hp < v.maxHp) v.hp = Math.min(v.maxHp, v.hp + v.maxHp * 0.01 / 30); } continue; }
    const T0 = G.BASE_TYPES[b.type], gz = RT.baseZ(b), mul = RT.baseHpMul(n);
    const core = RT.mkVehicle('bcore', b.x, b.y, 0, n.id, 'aa', n); core.baseId = b.id; core.ai = 'static'; core.keep = true; core.z = gz; core.hp = core.maxHp = 40000 * mul;
    if (n.techs.bas_atk1 || b.type === 'fort') {
      const wk = RT.baseWeapon(n);
      for (let k = 0; k < T0.turrets; k++) {
        const a = (k / T0.turrets) * 6.283 + 0.4, x = b.x + Math.cos(a) * T0.R, y = b.y + Math.sin(a) * T0.R;
        const t = RT.mkVehicle('bturret', x, y, a, n.id, 'aa', n); t.weapons = [wk]; t.cd = [0]; t.mag = [9999]; t.rl = [0];
        t.baseId = b.id; t.ai = 'static'; t.keep = true; t.z = T0.water ? 4 : W().surface(x, y); t.hp = t.maxHp = 6000 * mul; t.secret = b.secret;
      }
    }
  }
  RT.vehicles.forEach((v) => { if (v.baseId !== undefined && !keep.has(v.baseId)) v.dead = true; });
};
RT.onBaseKill = function (t, ap) {
  if (t.vt !== 'bcore') return;
  for (const [n, b] of RT.allBases()) if (b.id === t.baseId) {
    b.down = true; b.downDay = G.S.day;
    RT.vehicles.forEach((v) => { if (v.baseId === b.id) v.dead = true; });
    if (ap) { P.addMerit(ap, 300, b.name + ' 파괴'); ap.money += 10000; }
    Sim.log('💥 ' + n.name + '의 ' + b.name + '이(가) 파괴되었습니다! (10일 후 재건)', 'war', [n.id].concat(ap && ap.nation >= 0 ? [ap.nation] : []));
  }
};
RT.baseDomes = function () {
  for (const [n, b] of RT.allBases()) {
    if (b.down) continue;
    const tier = n.techs.bas_pro3 ? 7 : n.techs.bas_pro2 ? 5 : n.techs.bas_pro1 ? 3 : 0;
    if (!tier) continue;
    n.domes = n.domes || {};
    const key = 'b' + b.id, max = tier === 3 ? 8000 : tier === 5 ? 30000 : 60000;
    if (n.domes[key] === undefined) n.domes[key] = max;
    if (RT.domeIsOff(n.id, key)) continue;
    n.domes[key] = Math.min(max, n.domes[key] + max * 0.002);
    if (n.domes[key] > 0) RT.domeList.push({ n, c: { px: b.x, py: b.y, elev: RT.baseZ(b), name: b.name }, pid: key, tier: tier === 7 ? 6 : tier, R: G.BASE_TYPES[b.type].R + 60, max, missileOnly: tier === 3 });
  }
};
// ------------------------------------------------------------ 실내 (기지·정부 청사·일반 건물·해저 기지)
RT.ROOM = {
  fort: { w: 70, d: 50, h: 9, name: '요새 병영' }, lab: { w: 60, d: 40, h: 10, name: '국립 연구소' }, bank: { w: 50, d: 36, h: 12, name: '금융 센터 금고' },
  factory: { w: 80, d: 50, h: 14, name: '군수 공장' }, naval: { w: 110, d: 60, h: 18, name: '해양 기지 잠수함 독' }, fleet: { w: 260, d: 160, h: 60, name: '함대 기지 격납고' },
  hq: { w: 56, d: 40, h: 12, name: '정부 청사' }, seabase: { w: 70, d: 50, h: 10, name: '해저 기지' }, bld: { w: 30, d: 22, h: 4, name: '건물 내부' },
};
RT.roomOf = (h) => h.room || null;
RT.enterRoom = function (p, a) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead || h.room) return;
  let R = null;
  const near = (x, y, r) => Math.hypot(h.x - x, h.y - y) < r;
  if (h.veh && h.veh.d.sub) { // 잠수함으로 해저 기지 / 해양 기지 독 진입
    for (const m of G.S.nations) { const B = m.seabase; if (B && !B.none && !B.down && Math.hypot(h.veh.x - B.x, h.veh.y - B.y) < 350) { if (RT.playerHostile(p, m.id) && m.id !== p.nation) return '적국 해저 기지입니다.'; R = { kind: 'seabase', key: 'sb' + m.id, x: B.x, y: B.y, z: W().ground(B.x, B.y) + 6, fac: m.id }; } }
    if (!R) return '해저 기지 근처(350m)에서 진입할 수 있습니다.';
    RT.exitVehicle(h.veh, true);
  } else if (h.veh) return '하차 후 들어가세요.';
  if (!R) for (const [m, b] of RT.allBases()) if (!b.down && near(b.x, b.y, G.BASE_TYPES[b.type].water ? 160 : 70)) {
    if (m.id !== p.nation && !(p.nation >= 0 && Sim.allied(m.id, p.nation))) return '다른 나라 기지입니다. (점령하거나 본관을 파괴하세요)';
    R = { kind: b.type, key: 'base' + b.id, baseId: b.id, x: b.x, y: b.y, z: (G.BASE_TYPES[b.type].water ? W().ground(b.x, b.y) + 3 : W().surface(b.x, b.y) - 40), fac: m.id };
  }
  if (!R) for (const c of W().cities) if (near(c.hq.x, c.hq.y, 45)) { R = { kind: 'hq', key: 'hq' + c.id, cid: c.id, x: c.hq.x, y: c.hq.y - 8, z: c.elev - 40, fac: G.S.provinces[c.id].owner }; break; }
  if (!R) { // 일반 건물
    const ang = h.yaw || 0;
    for (let d = 2; d < 14 && !R; d += 2) { const x = h.x + Math.cos(ang) * d, y = h.y + Math.sin(ang) * d, i = W().idx(x, y); if (W().tiles[i] === W().TT.BUILD) { const tx = (i % W().W + 0.5) * W().T, ty = (Math.floor(i / W().W) + 0.5) * W().T; R = { kind: 'bld', key: 'bld' + i, x: tx, y: ty, z: W().el[i] - 20, fac: G.S.provinces[W().prov[i]].owner, var: G.hash(i, 3, 7) % 5, tile: i }; } }
  }
  if (!R) return '들어갈 수 있는 건물·기지 입구가 근처에 없습니다.';
  const D = RT.ROOM[R.kind]; Object.assign(R, { w: D.w, d: D.d, h: D.h, name: D.name });
  if (R.kind !== 'seabase' && !(G.BASE_TYPES[R.kind] && G.BASE_TYPES[R.kind].water)) { let top = -1e9; for (const [dx, dy] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) top = Math.max(top, W().surface(R.x + dx * D.w / 2, R.y + dy * D.d / 2), W().buildingH(R.x + dx * D.w / 2, R.y + dy * D.d / 2) > -1e8 ? W().ground(R.x + dx * D.w / 2, R.y + dy * D.d / 2) : -1e9); R.z = Math.min(R.z, top - D.h - 25); }
  h.room = R; h.roomDoor = { x: h.x, y: h.y, z: h.z, veh: null }; h.air = false; h.vz = 0;
  h.x = R.x - D.w / 2 + 3; h.y = R.y; h.z = R.z;
  RT.roomNpcs(R);
  G.Net.notify(p.id, '🚪 ' + D.name + ' 입장 — 콘솔·시설 앞에서 F · 출구(문)에서 F로 나가기', 'info');
  return null;
};
RT.exitRoom = function (p) {
  const h = p._e; if (!h || !h.room) return;
  const R = h.room, door = h.roomDoor;
  h.room = null;
  if (R.kind === 'seabase') {
    const v = RT.mkVehicle('ssn', R.x + 200, R.y, 0, p.nation, 'aa', P.nation(p)); v.keep = true; v.depth = Math.max(W().ground(R.x + 200, R.y) + 20, -200); v.z = v.depth; RT.enterVehicle(h, v); return;
  }
  const pos = W().randomWalkable(door.x, door.y, 0, 30) || door;
  h.x = pos.x; h.y = pos.y; h.z = W().ground(pos.x, pos.y);
  if (G.BASE_TYPES[R.kind] && G.BASE_TYPES[R.kind].water) { const q = W().randomWalkable(R.x, R.y, 50, 1500); if (q) { h.x = q.x; h.y = q.y; h.z = W().ground(q.x, q.y); } }
};
RT.roomNpcs = function (R) {
  if (RT.humans.some((e) => e.room && e.room.key === R.key && !e.pid && !e.dead)) return;
  const n = R.fac >= 0 ? G.S.nations[R.fac] : null;
  const k = R.kind === 'bld' ? 3 : R.kind === 'fleet' ? 10 : 6;
  for (let i = 0; i < k; i++) {
    const x = R.x + G.rand(-R.w * 0.35, R.w * 0.35), y = R.y + G.rand(-R.d * 0.35, R.d * 0.35);
    const e = R.kind === 'bld' || R.kind === 'bank' || R.kind === 'lab' ? RT.mkHuman('civ', x, y, R.fac) : n ? RT.spawnSoldier(n, x, y, {}) : RT.mkHuman('civ', x, y, R.fac);
    e.room = R; e.z = R.z; e.speed = 0; e.roomNpc = true; e.color = G.randi(0, 7); e.yaw = Math.random() * 6.28;
  }
};
RT.roomBound = (R, x, y) => Math.abs(x - R.x) < R.w / 2 - 0.8 && Math.abs(y - R.y) < R.d / 2 - 0.8;
// 실내 시설 사용 (요새 무기고·의무실 · 해양기지 잠수함 출항 · 함대기지 모선 귀환/함선 출격 등)
RT.roomUse = function (p, a) {
  const h = p._e, R = h && h.room, n = P.nation(p);
  if (!R) return;
  const what = a.v;
  if (what === 'exit') return RT.exitRoom(p);
  if (what === 'heal') { h.hp = h.maxHp; h.mag = G.WEAPONS[h.weapon].mag; G.Net.notify(p.id, '🩺 치료·재보급 완료', 'good'); return; }
  if (what === 'weapons' && n) { G.PERSONAL_WEAPONS.forEach((w) => { if (!p.weapons.includes(w) && Sim.weaponAvail(n, w) && (n.leaderPid === p.id || p.rank >= G.WEAPON_RANK[w])) p.weapons.push(w); }); G.Net.notify(p.id, '🔫 무기고: 계급에 맞는 화기를 모두 수령했습니다', 'good'); return; }
  if (what === 'launch' || what === 'fleetship') {
    if (!n || R.fac !== n.id) return '자국 기지가 아닙니다.';
    const want = what === 'launch' ? ['deepsub', 'ssn', 'sub', 'aegis', 'destroyer', 'patrol'] : ['gravcruiser', 'gravdestroyer', 'gravfrigate', 'gravcorvette', 'skycarrier', 'titan'];
    const vt = (a.vt && want.includes(a.vt) ? [a.vt] : want).find((k) => G.VEHICLES[k].units.some((u) => (n.stock[u] || 0) >= 1));
    if (!vt) return '출격 가능한 재고가 없습니다.';
    const d = G.VEHICLES[vt]; if (n.leaderPid !== p.id && p.rank < d.rank) return G.RANKS[d.rank].name + ' 이상만 사용할 수 있습니다.';
    const u = d.units.find((k) => (n.stock[k] || 0) >= 1); n.stock[u] -= 1;
    let x = R.x, y = R.y;
    if (!d.grav) { const w = W().isWater(R.x, R.y) ? { x: R.x + 120, y: R.y } : W().randomWater(R.x, R.y, 100, 2000); if (!w) { n.stock[u] += 1; return '근처에 바다가 없습니다.'; } x = w.x; y = w.y; }
    h.room = null;
    const v = RT.mkVehicle(vt, x, y, 0, n.id, 'aa', n); v.unit = u; v.keep = true; v.depth = 0;
    if (d.grav) v.z = Math.max(W().surface(x, y), W().buildingH(x, y)) + (d.giant ? 250 : 40);
    h.x = v.x; h.y = v.y; RT.enterVehicle(h, v);
    return null;
  }
  if (what === 'warmech') {
    if (!n || R.fac !== n.id) return '자국 기지가 아닙니다.';
    const vt = a.vt === 'dsaurer' || a.vt === 'mthunder' ? a.vt : 'dstinger', d = G.VEHICLES[vt], u0 = d.units[0], tk = vt === 'dsaurer' ? 'wm_saurer' : vt === 'mthunder' ? 'wm_mad' : 'wm_stinger';
    if (!n.techs[tk]) return d.name + ' 연구가 필요합니다.';
    if ((n.stock[u0] || 0) < 1) return d.name + ' 재고가 없습니다 (군수·생산에서 생산).';
    if (n.leaderPid !== p.id && p.rank < d.rank) return G.RANKS[Math.min(d.rank, G.RANKS.length - 1)].name + ' 이상만 사용할 수 있습니다.';
    n.stock[u0] -= 1;
    const pos = W().randomWalkable(R.x, R.y, d.ancient ? 900 : 350, d.ancient ? 2500 : 900) || { x: R.x + 400, y: R.y };
    h.room = null;
    const v = RT.mkVehicle(vt, pos.x, pos.y, 0, n.id, 'aa', n); v.unit = u0; v.keep = true;
    RT.fxAdd({ k: 'stomp', x: v.x, y: v.y, z: v.z + 0.5, r: 400 });
    h.x = v.x; h.y = v.y; RT.enterVehicle(h, v);
    return null;
  }
  if (what === 'recall') {
    const ms = n && RT.msOf(n.id); if (!ms) return '출격한 모선이 없습니다.';
    RT.fxAdd({ k: 'hj', x: ms.x, y: ms.y, z: ms.z, r: 400, yaw: 2 });
    ms.x = R.x; ms.y = R.y; ms.z = Math.max(W().surface(R.x, R.y), W().buildingH(R.x, R.y)) + 1500 + (ms.alt || 0); ms.spd = 0; ms.hp = Math.min(ms.maxHp, ms.hp + ms.maxHp * 0.3);
    RT.fxAdd({ k: 'hj', x: ms.x, y: ms.y, z: ms.z, r: 400, yaw: 3 });
    G.Net.notify(p.id, '🛸 모선이 함대 기지 상공으로 귀환했습니다 (선체 30% 수리)', 'good');
    return null;
  }
  if (what === 'secret') {
    if (!n || n.leaderPid !== p.id) return '국가 원수만 설정할 수 있습니다.';
    if (!n.techs.bas_secret) return '비밀 기지 기술이 필요합니다.';
    const b = Sim.bases(n).find((q) => q.id === R.baseId); if (!b) return;
    b.secret = !b.secret; RT.vehicles.forEach((v) => { if (v.baseId === b.id) v.secret = b.secret; });
    G.Net.notify(p.id, b.secret ? '🕵 ' + b.name + ' — 비밀 기지로 지정 (타국 지도에서 숨김)' : '📢 ' + b.name + ' — 공개 기지로 전환', 'info');
    return null;
  }
  return null;
};
// 함정·모선 수리 (해양/함대 기지 주변)
RT.baseRepair = function () {
  for (const [n, b] of RT.allBases()) {
    if (b.down || (b.type !== 'naval' && b.type !== 'fleet')) continue;
    const R = b.type === 'fleet' ? 2500 : 500;
    for (const v of RT.vehicles) if (!v.dead && v.fac === n.id && v.d.kind === 'ship' && Math.hypot(v.x - b.x, v.y - b.y) < R && v.hp < v.maxHp) { v.hp = Math.min(v.maxHp, v.hp + v.maxHp * 0.01); v.mag = v.weapons.map((w) => G.WEAPONS[w].mag); }
  }
};

// ------------------------------------------------------------ 반중력 갑옷 기동 (관성 기반 · 곡선 대시 · 호버 추진)
RT.agMove = function (p, h, inp, k, mf, ms, cy, dt) {
  h.agv = true;
  const v = h.agVel || (h.agVel = { x: 0, y: 0 });
  const cp = inp.cp || 0;
  const g = W().ground(h.x, h.y), onGround = !h.air && h.z <= g + 0.3;
  // 입력 방향 (시점 기준)
  let ix = 0, iy = 0; if (mf || ms) { const l = Math.hypot(mf, ms); ix = (Math.cos(cy) * mf - Math.sin(cy) * ms) / l; iy = (Math.sin(cy) * mf + Math.cos(cy) * ms) / l; }
  const shUp = h.shUp ? RT.SHIELDS[h.sh.tier].slow : 1;
  // 대시: 시점 방향(상하 포함)으로 폭발적 가속 — 대시 중에는 시점을 따라 휘어짐 → 곡선 궤적
  if (k.x && !p._bx && !((h.agDashCd || 0) > RT.t)) {
    let dx = ix, dy = iy, dz = 0;
    if (!ix && !iy) { dx = Math.cos(cy) * Math.cos(cp); dy = Math.sin(cy) * Math.cos(cp); dz = Math.sin(cp); }
    else { dz = Math.sin(cp) * 0.6; const hl = Math.hypot(dx, dy); dx *= Math.cos(cp * 0.6) / hl; dy *= Math.cos(cp * 0.6) / hl; }
    const sp = 95;
    v.x = dx * sp; v.y = dy * sp; h.vz = dz * sp * 0.7 + (onGround ? 6 : 2);
    h.air = true; h.agDash = RT.t + 0.3; h.agDashCd = RT.t + 0.12;
    h.protect = Math.max(h.protect || 0, RT.t + 0.25);
    RT.fxAdd({ k: 'bl', x: h.x, y: h.y, z: h.z + 1, r: 2.5 });
  }
  if (k.z && !p._bz && inp.aim) { RT.warp(h, inp.aim[0], inp.aim[1], inp.aim[2], 500); v.x *= 0.5; v.y *= 0.5; }
  p._bx = !!k.x; p._bz = !!k.z;
  // 점프 / 공중 점프 (무제한에 가깝게 빠른 재점프)
  if (k.space && !p._sp) {
    if (onGround) { h.air = true; h.vz = 13; h.jumps = 1; }
    else if ((h.jumps || 0) < 6) { h.vz = Math.max(h.vz, 0) * 0.5 + 12; h.jumps = (h.jumps || 0) + 1; RT.fxAdd({ k: 'bl', x: h.x, y: h.y, z: h.z, r: 1.4 }); }
  }
  p._sp = !!k.space;
  h.glide = false;
  if (h.agDash > RT.t) {
    // 대시 중 조향: 속도 벡터를 현재 시점 방향으로 회전 (곡선 비행)
    const spH = Math.hypot(v.x, v.y), want = ix || iy ? Math.atan2(iy, ix) : cy, cur = Math.atan2(v.y, v.x), na = cur + G.clamp(G.angNorm(want - cur), -6 * dt, 6 * dt);
    v.x = Math.cos(na) * spH; v.y = Math.sin(na) * spH;
    h.vz += (Math.sin(cp) * 60 - h.vz) * Math.min(1, dt * 3);
  } else if (h.air) {
    // 공중: 관성 유지 + 강한 공중 제어 (최대 32m/s, Shift 55m/s)
    const top = (k.shift ? 55 : 32) * shUp, acc = 70;
    if (ix || iy) { const tx = ix * top, ty = iy * top; v.x += G.clamp(tx - v.x, -acc * dt, acc * dt); v.y += G.clamp(ty - v.y, -acc * dt, acc * dt); }
    else { const dmp = Math.pow(0.55, dt); v.x *= dmp; v.y *= dmp; }
    // Space 유지: 반중력 추진 — 떠오르거나 공중 정지
    if (k.space) h.vz += (6 - h.vz) * Math.min(1, dt * 4);
    else if (k.ctrl) h.vz -= 30 * dt;
  } else {
    // 지상: 빠른 가속·급정지
    const top = 10.5 * (k.shift ? 1.7 : 1) * shUp, acc = 90;
    const tx = ix * top, ty = iy * top;
    v.x += G.clamp(tx - v.x, -acc * dt, acc * dt); v.y += G.clamp(ty - v.y, -acc * dt, acc * dt);
    if (Math.hypot(v.x, v.y) > top * 1.05 && !(ix || iy)) { v.x *= Math.pow(0.02, dt); v.y *= Math.pow(0.02, dt); }
  }
  // 수평 이동 + 충돌 (벽에 닿으면 그 축 속도 소멸)
  const nx = G.clamp(h.x + v.x * dt, 2, W().PW - 2), ny = G.clamp(h.y + v.y * dt, 2, W().PH - 2);
  const blocked = (x, y) => (h.z > 3000 ? (RT.platformZ(x, y, h.z) < -1e8 && !h.air) || RT.amsSolid(x, y, h.z, 0.5) : h.air ? W().blocked3(x, y, h.z + 0.5) || (W().tileAt(x, y) === W().TT.WATER && h.z < 0.5) : W().collides(x, y, h.r));
  if (!blocked(nx, h.y)) h.x = nx; else v.x *= -0.15;
  if (!blocked(h.x, ny)) h.y = ny; else v.y *= -0.15;
  h.moving = Math.hypot(v.x, v.y) > 1 ? 1 : 0;
  h.agFast = Math.hypot(v.x, v.y, h.air ? h.vz : 0) > 16;
};
RT.anyPlayerNear = (x, y, r) => Object.values(G.S.players).some((p) => p._e && Math.hypot(p._e.x - x, p._e.y - y) < r);
// 전략 무기: 멀리서 실제로 날아와 떨어지는 탄체 생성
RT.strikeProj = function (kind, tx, ty, opts) {
  const tz = W().surface(tx, ty) + 1, a = Math.random() * 6.28;
  let x, y, z, sp;
  if (kind === 'ballistic') { x = tx + Math.cos(a) * 3500; y = ty + Math.sin(a) * 3500; z = tz + 4500; sp = 1100; }
  else if (kind === 'hyper') { x = tx + Math.cos(a) * 9000; y = ty + Math.sin(a) * 9000; z = tz + 3500; sp = 2000; }
  else if (kind === 'orbital') { x = tx + Math.cos(a) * 300; y = ty + Math.sin(a) * 300; z = tz + 7000; sp = 2200; }
  else if (kind === 'jugg') { x = tx + Math.cos(a) * 7000; y = ty + Math.sin(a) * 7000; z = tz + 1800; sp = 330; }
  else { x = tx + Math.cos(a) * 6000; y = ty + Math.sin(a) * 6000; z = tz + 70; sp = 260; }
  const dx = tx - x, dy = ty - y, dz = tz - z, l = Math.hypot(dx, dy, dz);
  const p = Object.assign({ kind: kind === 'jugg' ? 'jugg' : kind === 'orbital' ? 'shell' : 'missile', x, y, z, vx: (dx / l) * sp, vy: (dy / l) * sp, vz: (dz / l) * sp, dmg: 2500, splash: 40, anti: true, life: l / sp + 15, owner: null, fac: -1, pside: false, grav: 0, id: RT.idc++, tpoint: { x: tx, y: ty, z: tz }, turn: kind === 'cruise' ? 1.2 : 3, strategic: true, hyper: kind === 'hyper' }, opts || {});
  if (kind === 'cruise') { p.cruiseAlt = tz + 60; }
  RT.projs.push(p);
  RT.fxAdd({ k: 'wa', x: tx, y: ty, z: tz, r: Math.round(l / sp), yaw: kind === 'jugg' ? 1 : 0 });
  return p;
};
RT.onStrike = function (prov, k) {
  const c = W().cities[prov.id];
  if (RT.anyPlayerNear(c.px, c.py, 6000)) {
    const n = k === 'u_orbital' ? 4 : k === 'u_bm' ? 2 : 3;
    for (let i = 0; i < n; i++) RT.strikeProj(k === 'u_bm' ? 'ballistic' : k === 'u_hyper' ? 'hyper' : k === 'u_orbital' ? 'orbital' : 'cruise', c.px + G.rand(-220, 220), c.py + G.rand(-220, 220), { dmg: k === 'u_orbital' ? 4000 : 2500, splash: k === 'u_orbital' ? 45 : 35 });
    return;
  }
  if (true) { for (let i = 0; i < 3; i++) { const x = c.px + G.rand(-200, 200), y = c.py + G.rand(-200, 200); RT.damageBuildings(x, y, W().ground(x, y), 1500, 30); } return; }
  if (!Object.values(G.S.players).some((p) => p._e && Math.hypot(p._e.x - c.px, p._e.y - c.py) < 4000)) { for (let i = 0; i < 3; i++) { const x = c.px + G.rand(-200, 200), y = c.py + G.rand(-200, 200); RT.damageBuildings(x, y, W().ground(x, y), 1500, 30); } return; }
  for (let i = 0; i < (k === 'u_orbital' ? 5 : 2); i++) setTimeout(() => { const x = c.px + G.rand(-220, 220), y = c.py + G.rand(-220, 220); RT.explode(x, y, W().ground(x, y) + 1, 1500, k === 'u_orbital' ? 40 : 28, null, true); }, 1200 + i * 350);
};
RT.onNuke = function (prov, jg, arrived) {
  const c = W().cities[prov.id];
  if (jg && !arrived && RT.anyPlayerNear(c.px, c.py, 12000)) { RT.strikeProj('jugg', c.px, c.py, { dmg: 60000, splash: 260, strat: prov }); return; }
  if (!jg && !arrived && RT.anyPlayerNear(c.px, c.py, 12000)) { const pj = RT.strikeProj('ballistic', c.px, c.py, { dmg: 0, splash: 1, nukeOf: prov }); pj.kind = 'missile'; return; }
  const R0 = jg ? 1900 : 1100, gz0 = W().ground(c.px, c.py);
  RT.fxAdd({ k: 'n', x: c.px, y: c.py, z: gz0, r: jg ? 1600 : 1000, yaw: jg ? 1 : 0 });
  const Wd = W(), rt = Math.ceil((jg ? 1200 : 700) / Wd.T);
  for (let dy = -rt; dy <= rt; dy++) for (let dx = -rt; dx <= rt; dx++) { if (dx * dx + dy * dy > rt * rt) continue; const tx = c.x + dx, ty = c.y + dy; if (tx >= 0 && ty >= 0 && tx < Wd.W && ty < Wd.H && Math.random() < (jg ? 1 : 0.8)) RT.collapse(ty * Wd.W + tx, true); }
  RT.fxAdd({ k: 'bda', x: c.px, y: c.py, z: gz0, r: jg ? 1200 : 700 });
  for (const h of RT.humans) { if (h.aboard) continue; const dd = Math.hypot(h.x - c.px, h.y - c.py); if (dd < R0 && h.z - gz0 < R0) { RT.damage(h, 1500 * (1 - dd / (R0 * 1.15)), true, null); if (dd < R0 * 0.8) { h.air = true; h.vz = 25 * (1 - dd / R0); } } }
  for (const v of RT.vehicles) { if (v.d.mother || v.sat !== undefined) continue; const dd = Math.hypot(v.x - c.px, v.y - c.py); if (dd < R0 && v.z - gz0 < R0) RT.damage(v, 40000 * (1 - dd / (R0 * 1.15)), true, null); }
};

module.exports = RT;
