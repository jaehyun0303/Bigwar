'use strict';
// 군사 지휘: 항공 작전 명령(편대·대형·임무·무장), 편대 비행 AI, 전선 지휘
const Cmd = (G.Cmd = { aiT: 0, flakT: 0 });
const RT = G.RT, P = G.P, Sim = G.Sim;
const W = () => G.World;
const S = () => G.S;
const orders = () => S().orders;
const members = (o) => RT.vehicles.filter((v) => v.flight === o.id && !v.dead);
const city = (pid) => W().cities[pid];

Cmd.leader = function (o) {
  const m = members(o).sort((a, b) => a.slot - b.slot);
  return m[0] || null;
};
Cmd.homeFor = function (nid, target) {
  const own = Sim.provsOf(nid);
  if (!own.length) return null;
  const tc = city(target);
  const best = own.map((p) => city(p.id)).sort((a, b) => Math.hypot(a.px - tc.px, a.py - tc.py) - Math.hypot(b.px - tc.px, b.py - tc.py))[0];
  return best;
};

// ------------------------------------------------------------ 명령 생성
Cmd.create = function (issuer, n, opts, isAI) {
  const vt = opts.vt, d = G.VEHICLES[vt];
  if (!d || d.kind !== 'jet') return '항공기 종류 오류';
  const unit = d.units[0];
  if (!Sim.unitAvail(n, unit)) return d.name + ' — 기술 미개발';
  const count = G.clamp(Math.floor(+opts.count || 0), 1, 24);
  const mission = G.MISSIONS[opts.mission] ? opts.mission : 'cap';
  const formation = G.FORMATIONS[opts.formation] ? opts.formation : 'finger4';
  const lo = d.loadouts[opts.lo] ? opts.lo : d.loadouts[G.MISSIONS[mission].lo] ? G.MISSIONS[mission].lo : Object.keys(d.loadouts)[0];
  const target = +opts.target;
  const tp = S().provinces[target];
  if (!tp) return '목표 지역 오류';
  if (mission === 'strike' && !Sim.atWar(n.id, tp.owner)) return '전략 폭격은 교전국 지역만 가능합니다.';
  if (mission === 'intercept' && tp.owner !== n.id) return '요격은 자국 영공에서만 가능합니다.';
  let p = null;
  if (!isAI) {
    p = issuer;
    const lim = P.airLimit(p);
    if (!lim) return '항공 지휘권이 없습니다. (소령 이상 또는 공군참모총장·국방장관)';
    const used = orders().filter((o) => o.issuer === p.id && o.status !== 'done').reduce((s, o) => s + o.count, 0);
    if (used + count > lim) return '지휘 가능 항공기 초과 (한도 ' + lim + '기, 운용 중 ' + used + '기)';
    if (opts.lead) {
      if (n.leaderPid !== p.id && p.rank < d.rank) return '직접 출격하려면 ' + G.RANKS[d.rank].name + ' 이상이어야 합니다.';
      const h = p._e;
      if (!h || h.veh || h.dead) return '도보 상태에서만 출격할 수 있습니다.';
      const near = Sim.provsOf(n.id).some((q) => { const c = city(q.id); return Math.hypot(h.x - c.armory.x, h.y - c.armory.y) < 150 || Math.hypot(h.x - c.runway.x, h.y - c.runway.y) < 250; });
      if (!near) return '직접 출격은 자국 병기창·활주로에서만 가능합니다.';
    }
  }
  const need = count + (opts.lead ? 1 : 0);
  if ((n.stock[unit] || 0) < need) return '재고 부족 (' + d.name + ' ' + Math.floor(n.stock[unit] || 0) + '기 보유, ' + need + '기 필요)';
  const home = Cmd.homeFor(n.id, target);
  if (!home) return '출격 기지 없음';
  n.stock[unit] -= need;
  const o = { id: RT.idc++, nid: n.id, issuer: p ? p.id : null, issuerName: p ? p.name : n.name + ' 공군', vt, unit, count, formation, mission, lo, target, status: 'active', t0: RT.t, endurance: opts.endurance || 600, home: home.id, alive: count, kills: 0, ai: !!isAI, roe: 'free', lead: !!opts.lead, created: S().day };
  orders().push(o);
  // 편대 생성: 활주로 상공에서 대형을 갖추고 출격
  const tc = city(target), yaw = Math.atan2(tc.py - home.runway.y, tc.px - home.runway.x);
  const base = { x: home.runway.x, y: home.runway.y, z: W().surface(home.runway.x, home.runway.y) + 350 };
  const off = G.FORMATIONS[formation].off;
  const place = (slot) => {
    const f = off[Math.min(slot, off.length - 1)];
    return { x: base.x + Math.cos(yaw) * f[0] - Math.sin(yaw) * f[1], y: base.y + Math.sin(yaw) * f[0] + Math.cos(yaw) * f[1], z: base.z + f[2] };
  };
  for (let i = 0; i < count; i++) {
    const slot = opts.lead ? i + 1 : i, pos = place(slot);
    const v = RT.mkVehicle(vt, pos.x, pos.y, yaw, n.id, lo, n);
    Object.assign(v, { ai: 'flight', flight: o.id, slot, unit, z: pos.z, spd: d.speed * 0.6 });
    RT.setEuler(v);
  }
  if (opts.lead) {
    const pos = place(0), h = p._e;
    const v = RT.mkVehicle(vt, pos.x, pos.y, yaw, n.id, lo, n);
    Object.assign(v, { flight: o.id, slot: 0, unit, z: pos.z, spd: d.speed * 0.6, thr: 0.7, keep: true });
    RT.setEuler(v);
    RT.enterVehicle(h, v);
  }
  const msg = '✈ 작전 명령: ' + o.issuerName + ' — ' + d.name + ' ' + count + '기 ' + G.FORMATIONS[formation].name + ', ' + G.MISSIONS[mission].name + ' → ' + tp.name + ' [' + G.LOADOUT_NAMES[lo] + ']' + (o.lead ? ' (편대장 직접 출격)' : '');
  Sim.log(msg, 'war', [n.id]);
  return null;
};
Cmd.join = function (p, oid) {
  const o = orders().find((x) => x.id === +oid && x.status === 'active');
  const n = P.nation(p);
  if (!o || !n || o.nid !== n.id) return '합류할 수 없는 편대입니다.';
  const d = G.VEHICLES[o.vt];
  if (n.leaderPid !== p.id && p.rank < d.rank) return G.RANKS[d.rank].name + ' 이상만 조종할 수 있습니다.';
  const h = p._e;
  if (!h || h.veh || h.dead) return '도보 상태에서만 출격할 수 있습니다.';
  const near = Sim.provsOf(n.id).some((q) => { const c = city(q.id); return Math.hypot(h.x - c.armory.x, h.y - c.armory.y) < 150 || Math.hypot(h.x - c.runway.x, h.y - c.runway.y) < 250; });
  if (!near) return '자국 병기창·활주로에서만 합류할 수 있습니다.';
  if ((n.stock[o.unit] || 0) < 1) return '여분의 기체가 없습니다.';
  const L = Cmd.leader(o);
  if (!L) return '편대가 없습니다.';
  n.stock[o.unit] -= 1;
  const slot = Math.max(...members(o).map((m) => m.slot)) + 1;
  const f = G.FORMATIONS[o.formation].off[Math.min(slot, 23)];
  const v = RT.mkVehicle(o.vt, L.x + Math.cos(L.yaw) * f[0] - Math.sin(L.yaw) * f[1], L.y + Math.sin(L.yaw) * f[0] + Math.cos(L.yaw) * f[1], L.yaw, n.id, o.lo, n);
  Object.assign(v, { flight: o.id, slot, unit: o.unit, z: L.z + f[2], spd: L.spd, thr: 0.75, keep: true });
  RT.setEuler(v);
  o.count++; o.alive++;
  RT.enterVehicle(h, v);
  Sim.log('✈ ' + p.name + '이(가) 편대 #' + o.id + '에 합류했습니다. (' + slot + '번기)', 'war', [n.id]);
  return null;
};
Cmd.canControl = (p, o) => { const n = P.nation(p); return n && o.nid === n.id && (o.issuer === p.id || n.leaderPid === p.id || P.airLimit(p) >= 24); };
Cmd.command = function (p, oid, what) {
  const o = orders().find((x) => x.id === +oid);
  if (!o || o.status === 'done') return '편대 없음';
  if (!Cmd.canControl(p, o)) return '이 편대에 대한 지휘권이 없습니다.';
  if (what === 'rtb') { o.status = 'rtb'; return null; }
  if (what === 'free' || what === 'hold') { o.roe = what; return null; }
  if (G.FORMATIONS[what]) { o.formation = what; return null; }
  if (/^t\d+$/.test(what)) { const t = +what.slice(1); if (S().provinces[t]) { o.target = t; o.onStation = false; o.bombed = false; } return null; }
  return '알 수 없는 명령';
};
Cmd.cancelByIssuer = (pid) => orders().forEach((o) => { if (o.issuer === pid && o.status === 'active') o.status = 'rtb'; });
Cmd.memberLost = function (v) {
  const o = orders().find((x) => x.id === v.flight);
  if (!o) return;
  o.alive = Math.max(0, o.alive - 1);
  if (v.lastAtt) { const att = v.lastAtt.flight ? orders().find((x) => x.id === v.lastAtt.flight) : null; if (att) att.kills++; }
};

// ------------------------------------------------------------ 갱신
Cmd.objective = function (o, L) {
  const tc = city(o.target), mis = G.MISSIONS[o.mission];
  const gz = W().ground(tc.px, tc.py);
  if (o.status === 'rtb') { const h = city(o.home); return { x: h.runway.x, y: h.runway.y, z: W().surface(h.runway.x, h.runway.y) + 450, spd: 0.75 }; }
  if (o.mission === 'strike') return { x: tc.px, y: tc.py, z: gz + mis.alt, spd: 0.8 };
  if (o.mission === 'intercept') {
    let best = null, bd = 12000;
    for (const v of RT.vehicles) {
      if (v.dead || v.d.kind !== 'jet' || !(v.flight || v.driver) || !Sim.atWar(o.nid, v.fac)) continue;
      const d = Math.hypot(v.x - tc.px, v.y - tc.py);
      if (d < bd) { bd = d; best = v; }
    }
    if (best) return { x: best.x, y: best.y, z: best.z, spd: 1 };
  }
  const rad = o.mission === 'cas' ? 800 : 1300, a = RT.t * (o.mission === 'cas' ? 0.18 : 0.12) + o.id;
  const ox = tc.px + Math.cos(a) * rad, oy = tc.py + Math.sin(a) * rad;
  return { x: ox, y: oy, z: Math.max(W().ground(ox, oy), gz) + mis.alt, spd: 0.7 };
};

Cmd.update = function (dt) {
  Cmd.flakT += dt;
  const flak = Cmd.flakT >= 1;
  if (flak) Cmd.flakT = 0;
  for (const o of orders()) {
    if (o.status === 'done') continue;
    const m = members(o);
    if (!m.length) {
      o.status = 'done';
      Sim.log('✈ 편대 #' + o.id + ' (' + G.VEHICLES[o.vt].name + ') ' + (o.returned ? '귀환 완료' : '전멸') + ' — 격추 ' + o.kills, 'war', [o.nid]);
      continue;
    }
    const L = Cmd.leader(o);
    const n = S().nations[o.nid];
    if (!n || n.dead) { m.forEach((v) => { if (!v.driver) v.dead = true; }); o.status = 'done'; continue; }
    if (o.status === 'active' && RT.t - o.t0 > o.endurance) { o.status = 'rtb'; }
    if (o.status === 'active' && m.every((v) => v.driver || v.weapons.every((w, i) => v.mag[i] <= (w === 'v_gun' ? 120 : 0)))) o.status = 'rtb';
    const tc = city(o.target);
    o.onStation = o.status === 'active' && Math.hypot(L.x - tc.px, L.y - tc.py) < 2500;
    if (o.mission === 'strike' && o.status === 'active' && !o.bombed && Math.hypot(L.x - tc.px, L.y - tc.py) < 300) {
      o.bombed = true;
      const bombers = m.filter((v) => v.weapons.includes('v_bomb')).length;
      Cmd.strikeEffect(o, bombers);
      setTimeout(() => { if (o.status === 'active') o.status = 'rtb'; }, 4000);
    }
    if (o.status === 'rtb') {
      const h = city(o.home);
      for (const v of m) {
        if (v.driver) continue;
        if (Math.hypot(v.x - h.runway.x, v.y - h.runway.y) < 700) { v.dead = true; n.stock[o.unit] = (n.stock[o.unit] || 0) + 1; o.returned = true; }
      }
    }
    // 대공 사격 (적 영공)
    if (flak) for (const v of m) {
      const pr = S().provinces[W().provAt(v.x, v.y)];
      if (pr.owner < 0 || !Sim.atWar(o.nid, pr.owner)) continue;
      const en = S().nations[pr.owner], aa = Sim.power(en).aa;
      const agl = v.z - W().surface(v.x, v.y);
      const ch = Math.min(0.06, aa / 25000) * (v.d.stealth ? 0.35 : 1) * (agl > 3000 ? 0.4 : 1);
      if (Math.random() < 0.25) RT.fxAdd({ k: 'f', x: v.x + G.rand(-80, 80), y: v.y + G.rand(-80, 80), z: v.z + G.rand(-40, 60) });
      if (Math.random() < ch) { RT.fxAdd({ k: 'x', x: v.x, y: v.y, z: v.z, r: 8 }); v.lastAtt = null; RT.damage(v, v.maxHp * G.rand(0.3, 0.8), true, null); }
    }
  }
  S().orders = orders().filter((o) => o.status !== 'done' || S().day - o.created < 3);
  Cmd.aiT += dt;
  if (Cmd.aiT > 25) { Cmd.aiT = 0; Cmd.aiOrders(); }
};

Cmd.strikeEffect = function (o, bombers) {
  const tp = S().provinces[o.target];
  if (!tp || !Sim.atWar(o.nid, tp.owner) || !bombers) return;
  const pow = bombers * (o.vt === 'bomber' ? 3 : 1);
  tp.control -= 2.5 * pow;
  tp.infra = Math.max(0.5, tp.infra - 0.04 * pow);
  tp.pop *= Math.pow(0.996, pow);
  const en = S().nations[tp.owner];
  if (en) { en.stabMod -= pow * 0.5; Sim.attrit(en, 0.002 * pow); }
  Sim.log('💣 ' + S().nations[o.nid].name + ' 편대 #' + o.id + '이(가) ' + tp.name + '을(를) 폭격! (통제력·인프라 피해)', 'war', [o.nid, tp.owner]);
  if (tp.control <= 0) Sim.transfer(tp, o.nid, 'war');
};

// 전략 전투 보너스 (sim.js에서 호출)
Cmd.frontBonus = function (nid, provId) {
  const out = { air: 0, atk: 0 };
  for (const o of orders()) {
    if (o.nid !== nid || o.target !== provId || !o.onStation) continue;
    const U = G.UNITS[o.unit], k = o.alive * 2.5;
    if (o.mission === 'cas') out.atk += U.atk * k * (o.lo === 'ag' ? 1.3 : 0.7);
    else out.air += U.air * k;
  }
  return out;
};

// ------------------------------------------------------------ 편대원 AI
Cmd.aiMember = function (v, dt) {
  const o = orders().find((x) => x.id === v.flight);
  if (!o || o.status === 'done') { v.ai = 'mil'; v.flight = null; return; }
  const L = Cmd.leader(o);
  v.tgtT -= dt;
  if (v.tgtT <= 0) {
    v.tgtT = 0.6;
    v.tgt = null;
    if (o.roe === 'free' && o.status === 'active') {
      const air = RT.findTarget(v, o.mission === 'cap' || o.mission === 'intercept' || v.weapons.includes('v_aam') ? 3500 : 1500, true);
      if (air && air.kind === 'v' && air.d.kind !== 'ground' && air.z - W().surface(air.x, air.y) > 15) v.tgt = air;
      else if (o.mission === 'cas' || o.lo === 'ag') { const g = RT.findTarget(v, 1800, false); if (g) v.tgt = g; }
    }
  }
  if (v.tgt && !v.tgt.dead) return Cmd.dogfight(v, v.tgt, dt);
  // 폭격
  if (o.mission === 'strike' && o.status === 'active') {
    const tc = city(o.target), bi = v.weapons.indexOf('v_bomb');
    if (bi >= 0 && Math.hypot(v.x - tc.px, v.y - tc.py) < 260) { const f = { x: Math.cos(v.yaw), y: Math.sin(v.yaw), z: 0 }; RT.vehFire(v, bi, f.x, f.y, f.z); }
  }
  if (L === v || !L) { v.nav = Object.assign({}, Cmd.objective(o, v)); v.nav.spd *= v.d.speed; return; }
  // 대형 유지
  const off = G.FORMATIONS[o.formation].off[Math.min(v.slot, 23)];
  const ly = L.yaw, fx = Math.cos(ly), fy = Math.sin(ly);
  const sx = L.x + fx * off[0] - fy * off[1], sy = L.y + fy * off[0] + fx * off[1], sz = L.z + off[2];
  const ahead = (sx - v.x) * fx + (sy - v.y) * fy;
  const look = Math.max(180, v.spd * 1.5);
  v.nav = { x: sx + fx * look, y: sy + fy * look, z: sz, spd: G.clamp((L.spd || v.d.speed * 0.6) + G.clamp(ahead * 0.4, -60, 90), v.d.stall * 1.15, v.d.speed) };
};

// 공중전·지상공격 기동 (AI)
Cmd.dogfight = function (v, t, dt, goal) {
  if (!t || t.dead) { v.nav = goal ? { x: goal.x, y: goal.y, z: (goal.z || W().surface(goal.x, goal.y)) + 400, spd: v.d.speed * 0.7 } : v.nav; return; }
  const d = v.d, air = t.kind === 'v' && t.d.kind !== 'ground' && t.z - W().surface(t.x, t.y) > 15;
  const tv = t.vel || { x: t.kind === 'v' ? Math.cos(t.yaw) * t.spd : 0, y: t.kind === 'v' ? Math.sin(t.yaw) * t.spd : 0, z: 0 };
  const tz = t.z + (t.kind === 'h' ? 1 : 0);
  const dist = Math.hypot(t.x - v.x, t.y - v.y, tz - v.z);
  const lead = dist / 1050;
  const ax = t.x + tv.x * lead, ay = t.y + tv.y * lead, az = tz + tv.z * lead;
  if (v.passT > 0) {
    v.passT -= dt;
    v.nav = { x: v.x + Math.cos(v.yaw) * 1000, y: v.y + Math.sin(v.yaw) * 1000, z: W().surface(v.x, v.y) + 600, spd: d.speed };
    return;
  }
  v.nav = { x: ax, y: ay, z: air ? az : az, spd: air ? d.speed * 0.95 : d.speed * 0.75 };
  const fx = Math.cos(v.yaw) * Math.cos(v.pitch), fy = Math.sin(v.yaw) * Math.cos(v.pitch), fz = Math.sin(v.pitch);
  const dx = ax - v.x, dy = ay - v.y, dz = az - v.z, l = Math.hypot(dx, dy, dz) || 1;
  const cos = (fx * dx + fy * dy + fz * dz) / l;
  v.weapons.forEach((w, i) => {
    const W0 = G.WEAPONS[w];
    if (w === 'v_bomb') return;
    if (W0.homing === 'air' && !air) return;
    if (W0.homing === 'ground' && air) return;
    if (w === 'v_rocket' && air) return;
    const okAng = W0.homing ? cos > 0.85 : cos > 0.996;
    const okRange = W0.homing ? dist > 300 && dist < W0.range * 0.8 : dist < Math.min(1000, W0.range);
    if (okAng && okRange) {
      if (W0.homing && v._mslT > RT.t) return;
      if (W0.homing) v._mslT = RT.t + 4;
      RT.vehFire(v, i, dx / l, dy / l, dz / l, W0.homing ? t : null);
    }
  });
  if (!air && dist < 350) v.passT = 3.5;
  if (air && dist < 120) v.passT = 1.5;
};

// ------------------------------------------------------------ AI 국가 공군 운용
Cmd.aiOrders = function () {
  for (const n of Sim.alive()) {
    if (n.leaderPid && n.policy.autoAir === false) continue;
    const wars = Sim.warsOf(n.id);
    if (!wars.length) continue;
    const active = orders().filter((o) => o.nid === n.id && o.ai && o.status !== 'done').length;
    if (active >= 2 || Math.random() < 0.5) continue;
    const types = G.AIRCRAFT.filter((vt) => Sim.unitAvail(n, G.VEHICLES[vt].units[0]) && (n.stock[G.VEHICLES[vt].units[0]] || 0) >= 3);
    if (!types.length) continue;
    const vt = types[types.length - 1];
    const fronts = Sim.fronts().filter((f) => f.w.a === n.id || f.w.b === n.id);
    if (!fronts.length) continue;
    const f = G.pick(fronts);
    const mine = f.w.a === n.id ? f.pa : f.pb, theirs = f.w.a === n.id ? f.pb : f.pa;
    const r = Math.random();
    const mission = vt === 'bomber' || (r < 0.15 && G.VEHICLES[vt].loadouts.bomb) ? 'strike' : r < 0.55 ? 'cas' : 'cap';
    const cnt = Math.min(vt === 'bomber' ? 3 : 4, Math.floor(n.stock[G.VEHICLES[vt].units[0]] * 0.5));
    Cmd.create(null, n, { vt, count: cnt, mission, formation: vt === 'bomber' ? 'box' : G.pick(['finger4', 'vic', 'echelon', 'diamond']), target: mission === 'cap' ? mine.id : theirs.id, endurance: 400 }, true);
  }
};

// 서버 재시작 시 진행 중이던 편대는 귀환 처리
Cmd.restore = function () {
  for (const o of orders()) {
    if (o.status === 'done') continue;
    const n = S().nations[o.nid];
    if (n && !n.dead) n.stock[o.unit] = (n.stock[o.unit] || 0) + o.alive;
    o.status = 'done'; o.returned = true;
  }
};

module.exports = Cmd;
