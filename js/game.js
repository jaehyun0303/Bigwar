'use strict';
// 실시간 오픈월드: 엔티티, AI, 전투, 입력, 스폰
(function () {
  const Game = (G.Game = {
    humans: [], vehicles: [], projs: [], fx: [], pickups: [], noise: [],
    cam: { x: 0, y: 0, z: 1, uz: 1 }, keys: {}, mouse: { x: 0, y: 0, wx: 0, wy: 0, l: false, r: false },
    paused: false, dayT: 0, spawnT: 0, hudT: 0, saveT: 0, wantT: 0, squadT: 0, t: 0, pe: null, deadT: 0, flash: 0, idc: 1, warned: {},
  });
  const T = () => G.World.T;
  const Sim = () => G.Sim;
  const PL = () => G.S.player;

  // ------------------------------------------------------------ 생성
  Game.mkHuman = function (role, x, y, fac, weapon) {
    const W0 = G.WEAPONS[weapon || 'pistol'];
    const h = { id: Game.idc++, kind: 'h', role, x, y, r: 9, ang: Math.random() * 6.28, hp: 100, maxHp: 100, fac, weapon: weapon || 'pistol', mag: W0.mag, rl: 0, cd: Math.random() * 0.5, veh: null, speed: role === 'civ' ? 70 : 120, goal: null, tgt: null, tgtT: Math.random(), side: Math.random() < 0.5 ? 1 : -1, stuck: 0, color: '#999', pside: false, runT: 0, hitT: 0 };
    Game.humans.push(h);
    return h;
  };
  Game.mkVehicle = function (vt, x, y, ang, fac) {
    const d = G.VEHICLES[vt];
    const v = { id: Game.idc++, kind: 'v', vt, d, x, y, ang: ang || 0, spd: 0, vx: 0, vy: 0, hp: d.hp, maxHp: d.hp, fac: fac === undefined ? null : fac, driver: null, ai: null, turret: ang || 0, cd: d.weapons.map(() => 0), mag: d.weapons.map((w) => G.WEAPONS[w].mag), rl: d.weapons.map(() => 0), alt: 0, r: Math.max(d.w, d.h) * 0.42, pside: false, color: vt === 'car' ? G.pick(['#c0392b', '#2980b9', '#f1c40f', '#ecf0f1', '#2c3e50', '#16a085', '#8e44ad', '#d35400']) : '#556', crash: 0, stuckT: 0, revT: 0, tgtT: 0, runHit: {} };
    if (fac !== null && fac !== undefined && fac >= 0) v.color = G.S.nations[fac].color;
    Game.vehicles.push(v);
    return v;
  };
  Game.fxAdd = (o) => Game.fx.push(Object.assign({ t: 0, life: 0.5 }, o));

  // ------------------------------------------------------------ 적대 판정
  Game.playerHostile = function (f) {
    const p = PL();
    if (f === -9) return true;
    if (f === null || f === undefined || f < 0) return false;
    if (p.nation >= 0 && Sim().atWar(p.nation, f)) return true;
    return (p.wanted[f] || 0) >= 10;
  };
  Game.hostile = function (a, b) {
    if (a === b || a.role === 'civ' || b.role === 'civ') return false;
    if (a.fac === null || b.fac === null) return false;
    if (a.pside && b.pside) return false;
    if (a.fac === -9 || b.fac === -9) return !(a.fac === -9 && b.fac === -9);
    if (a.pside || b.pside) return Game.playerHostile(a.pside ? b.fac : a.fac);
    return Sim().atWar(a.fac, b.fac);
  };

  // ------------------------------------------------------------ 무기 발사
  Game.shoot = function (src, wkey, ang, ox, oy, aimX, aimY) {
    const W0 = G.WEAPONS[wkey], n = W0.pellets || 1;
    const kind = W0.proj || 'bullet';
    const aa = !!(W0.airHit || wkey === 'v_mg' || wkey === 'lmg');
    for (let i = 0; i < n; i++) {
      const a = ang + (Math.random() - 0.5) * 2 * W0.spread;
      const p = { kind, x: ox, y: oy, vx: Math.cos(a) * W0.speed, vy: Math.sin(a) * W0.speed, dmg: W0.dmg, splash: W0.splash || 0, anti: !!W0.anti, life: W0.range / Math.max(1, W0.speed), owner: src, fac: src.fac, pside: src.pside, aa, t: 0, ang: a };
      if (kind === 'bomb') { p.vx = Math.cos(src.ang) * (src.spd || 0) * 0.5; p.vy = Math.sin(src.ang) * (src.spd || 0) * 0.5; p.life = 0.8; }
      if (W0.homing) {
        let best = null, bd = 350;
        const pool = Game.targetsFor(src);
        for (const t of pool) { const d = Math.hypot(t.x - aimX, t.y - aimY); if (d < bd) { bd = d; best = t; } }
        p.target = best;
      }
      Game.projs.push(p);
    }
    Game.noise.push({ x: ox, y: oy, t: Game.t });
    if (kind === 'bullet') Game.fxAdd({ type: 'flash', x: ox, y: oy, life: 0.06, ang });
    else if (kind !== 'bomb') Game.fxAdd({ type: 'smoke', x: ox, y: oy, life: 0.6, r: 10 });
    if (src === Game.pe || src.driver === Game.pe) G.Audio && G.Audio.shot(kind);
  };
  Game.targetsFor = function (src) {
    const out = [];
    for (const h of Game.humans) if (!h.dead && !h.veh && Game.hostile(src, h)) out.push(h);
    for (const v of Game.vehicles) if (!v.dead && (v.driver || v.ai) && Game.hostile(src, v)) out.push(v);
    return out;
  };
  // 사람 사격 (탄창/재장전 처리)
  Game.humanFire = function (h, tx, ty) {
    const W0 = G.WEAPONS[h.weapon];
    if (h.rl > 0 || h.cd > 0) return false;
    if (h.mag <= 0) { h.rl = W0.reload; return false; }
    h.cd = 1 / W0.rate; h.mag--;
    const ang = Math.atan2(ty - h.y, tx - h.x);
    Game.shoot(h, h.weapon, ang, h.x + Math.cos(ang) * 14, h.y + Math.sin(ang) * 14, tx, ty);
    if (h.mag <= 0) h.rl = W0.reload;
    return true;
  };
  Game.vehFire = function (v, i, ang, tx, ty) {
    const wk = v.d.weapons[i];
    if (!wk) return false;
    const W0 = G.WEAPONS[wk];
    if (v.cd[i] > 0 || v.rl[i] > 0) return false;
    if (v.mag[i] <= 0) { v.rl[i] = W0.reload; return false; }
    v.cd[i] = 1 / W0.rate; v.mag[i]--;
    const len = v.d.w * 0.5;
    const ox = v.x + Math.cos(ang) * len, oy = v.y + Math.sin(ang) * len;
    Game.shoot(v, wk, ang, ox, oy, tx, ty);
    if (v.mag[i] <= 0 && W0.reload) v.rl[i] = W0.reload;
    return true;
  };

  // ------------------------------------------------------------ 피해
  Game.damage = function (t, dmg, anti, att) {
    if (t.dead) return;
    if (t.kind === 'v' && !anti) dmg *= 1 - t.d.armor;
    if (t.kind === 'h' && t.veh) return;
    if (t === Game.pe && G.S.godMode) dmg = 0;
    t.hp -= dmg;
    t.hitT = 0.15; t.lastHit = Game.t;
    if (att && (att === Game.pe || att.driver === Game.pe) && !t.pside) Game.onPlayerHit(t);
    if (t.kind === 'h' && t.role !== 'player') { if (att && (!t.tgt || Math.random() < 0.3) && Game.hostile(t, att)) t.tgt = att.veh || att; t.runT = 4; }
    if (t.hp <= 0) Game.kill(t, att);
  };
  Game.explode = function (x, y, dmg, rad, att, anti) {
    Game.fxAdd({ type: 'boom', x, y, life: 0.6, r: rad });
    for (let i = 0; i < 4; i++) Game.fxAdd({ type: 'smoke', x: x + G.rand(-rad, rad) * 0.4, y: y + G.rand(-rad, rad) * 0.4, life: 1.5 + Math.random(), r: rad * 0.4 });
    Game.noise.push({ x, y, t: Game.t });
    const doHit = (e) => {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < rad + (e.r || 9)) Game.damage(e, dmg * (1 - (d / (rad + 20)) * 0.6), anti, att);
    };
    for (const h of Game.humans) if (!h.dead && !h.veh) doHit(h);
    for (const v of Game.vehicles) if (!v.dead && v.d.kind === 'ground') doHit(v);
    if (Math.hypot(Game.pe.x - x, Game.pe.y - y) < 600) { Game.shake = Math.max(Game.shake || 0, 8 * (1 - Math.hypot(Game.pe.x - x, Game.pe.y - y) / 600)); G.Audio && G.Audio.boom(); }
  };

  Game.onPlayerHit = function (t) {
    const p = PL();
    let f = t.fac;
    if (t.role === 'civ') f = G.S.provinces[G.World.provAt(t.x, t.y)].owner;
    if (f === null || f === undefined || f < 0) return;
    if (Game.playerHostile(f)) return;
    if (p.missions.some((m) => m.type === 'kill' && m.target === f)) return;
    p.wanted[f] = (p.wanted[f] || 0) + (t.role === 'civ' ? 3 : 4);
    if (p.wanted[f] >= 10 && !Game.warned[f]) { Game.warned[f] = 1; G.UI.toast('🚨 ' + G.S.nations[f].name + ' 군경이 당신을 적으로 간주합니다!', 'war'); }
  };

  Game.kill = function (t, att) {
    if (t.dead) return;
    t.dead = true;
    const byPlayer = att && (att === Game.pe || att.driver === Game.pe);
    const bySquad = att && att.pside && !byPlayer;
    if (t.kind === 'h') {
      Game.fxAdd({ type: 'blood', x: t.x, y: t.y, life: 20, r: 10 });
      if (t.role === 'soldier' || t.role === 'bandit') if (Math.random() < 0.55) Game.pickups.push({ x: t.x, y: t.y, kind: 'cash', v: G.randi(15, 70) * (t.role === 'bandit' ? 2 : 1), life: 40 });
      if (t === Game.pe) Game.playerDied();
    } else {
      Game.explode(t.x, t.y, 120, 80, att, true);
      Game.fxAdd({ type: 'wreck', x: t.x, y: t.y, ang: t.ang, w: t.d.w, h: t.d.h, life: 25 });
      if (t.driver) { const dr = t.driver; Game.exitVehicle(t, true); Game.damage(dr, 60, true, att); }
      // 전략적 손실 반영
      if (t.fac >= 0 && t.unit) { const n = G.S.nations[t.fac]; if (n.stock[t.unit]) n.stock[t.unit] = Math.max(0, n.stock[t.unit] - 0.08); }
    }
    if (byPlayer || bySquad) Game.onPlayerKill(t, byPlayer ? 1 : 0.3);
  };

  Game.onPlayerKill = function (t, mult) {
    const p = PL(), S = G.S;
    if (mult === 1) p.kills++;
    const f = t.role === 'civ' ? S.provinces[G.World.provAt(t.x, t.y)].owner : t.fac;
    if (t.role === 'civ') {
      if (mult < 1) return;
      if (f >= 0) { p.wanted[f] = (p.wanted[f] || 0) + 15; if (p.nation === f) { G.P.addMerit(-30); if (!G.P.isLeader()) G.UI.toast('민간인 살해로 공훈 -30', 'bad'); } }
      p.popularity = Math.max(0, (p.popularity || 0) - 1);
      return;
    }
    if (f === -9) { G.P.addMerit(2 * mult); G.P.missionEvent('kill', { role: 'bandit', faction: -9 }); return; }
    if (f === null || f < 0) return;
    const veh = t.kind === 'v';
    if (p.nation >= 0 && Sim().atWar(p.nation, f)) {
      const m = veh ? (t.d.kind === 'jet' ? 60 : t.d.kind === 'heli' ? 45 : t.d.tank ? 35 : 20) : 6;
      G.P.addMerit(m * mult, veh ? t.d.name + ' 격파' : '');
      if (mult === 1) G.P.missionEvent('kill', { faction: f, role: t.role });
      const en = S.nations[f];
      if (!veh) { const u = ['u_assault', 'u_inf', 'u_at', 'u_motor'].find((k) => (en.stock[k] || 0) > 1); if (u) en.stock[u] -= 0.012; }
      const pr = S.provinces[G.World.provAt(t.x, t.y)];
      if (pr.owner === f) {
        pr.control -= (veh ? 2.5 : 0.55) * mult;
        if (pr.control <= 0) {
          Sim().transfer(pr, p.nation, 'war');
          G.P.addMerit(150, pr.name + ' 점령');
          G.UI.toast('🏴 당신의 활약으로 ' + pr.name + '을(를) 점령했습니다!', 'major');
        }
      } else if (pr.owner === p.nation) pr.control = Math.min(100, pr.control + 0.4 * mult);
    } else if (mult === 1) {
      if (p.missions.some((m) => m.type === 'kill' && m.target === f)) { G.P.missionEvent('kill', { faction: f, role: t.role }); return; }
      if (Game.playerHostile(f) && p.wanted[f] >= 10) { p.wanted[f] += 4; return; }
      p.wanted[f] = (p.wanted[f] || 0) + 25;
      if (p.nation === f && !G.P.isLeader()) { G.P.addMerit(-60); if (p.wanted[f] >= 50) G.P.expel('아군 살해'); }
    }
  };

  Game.playerDied = function () {
    const p = PL();
    p.deaths++;
    Game.deadT = 3;
    const loss = Math.round(p.money * 0.1);
    p.money -= loss;
    G.UI.toast('💀 사망했습니다. 병원비 ' + G.money(loss) + ' 지불. 잠시 후 부활합니다.', 'bad');
  };
  Game.respawn = function () {
    const p = PL(), S = G.S;
    let best = null, bd = 1e12;
    for (const c of G.World.cities) {
      const o = S.provinces[c.id].owner;
      const ok = o === p.nation || (o >= 0 ? !Game.playerHostile(o) : true);
      if (!ok) continue;
      const d = Math.hypot(c.hq.x - Game.pe.x, c.hq.y - Game.pe.y) + (o === p.nation ? 0 : 2000);
      if (d < bd) { bd = d; best = c; }
    }
    best = best || G.World.cities[0];
    Game.humans = Game.humans.filter((h) => h !== Game.pe);
    Game.spawnPlayer(best.hq.x + 40, best.hq.y + 40);
  };
  Game.spawnPlayer = function (x, y) {
    const p = PL();
    const h = Game.mkHuman('player', x, y, p.nation, p.weapons[p.cur] || 'pistol');
    h.pside = true; h.speed = 150; h.color = '#ffffff';
    const n = G.P.nation();
    h.maxHp = 100 * (1 + (n ? Sim().eff(n).hp : 0));
    h.hp = Math.min(h.maxHp, p.hp > 0 ? p.hp : h.maxHp);
    if (Game.deadT > 0 || p.hp <= 0) h.hp = h.maxHp;
    Game.pe = h;
    Game.deadT = 0;
    Game.cam.x = x; Game.cam.y = y;
  };

  // ------------------------------------------------------------ 탑승
  Game.enterVehicle = function (v) {
    const pe = Game.pe, p = PL();
    if (v.driver || v.dead) return;
    if (v.ai) {
      if (v.ai === 'traffic') {
        const civ = Game.mkHuman('civ', v.x + 30, v.y, G.S.provinces[G.World.provAt(v.x, v.y)].owner);
        civ.runT = 8; civ.color = '#c9b';
        const f = civ.fac;
        if (f >= 0 && !Game.playerHostile(f)) p.wanted[f] = (p.wanted[f] || 0) + 4;
        v.ai = null;
      } else return;
    }
    const mil = v.d.units;
    if (mil && v.fac !== null && v.fac !== p.nation && !Game.playerHostile(v.fac)) {
      if (v.fac >= 0) p.wanted[v.fac] = (p.wanted[v.fac] || 0) + 20;
      G.UI.toast('군용 장비 탈취! 수배도 상승', 'bad');
    }
    v.driver = pe; pe.veh = v; v.pside = true; v.fac = p.nation; v.ai = null;
    G.UI.toast(v.d.name + ' 탑승' + (v.d.weapons.length ? ' — 좌클릭/우클릭' + (v.d.weapons.length > 2 ? '/스페이스' : '') + ' 사격' : ''), 'info');
  };
  Game.exitVehicle = function (v, forced) {
    const pe = v.driver;
    if (!pe) return;
    if (!forced && v.d.kind === 'jet' && v.spd > v.d.minSpeed * 0.5) { v.crash = 2.5; G.UI.toast('비상 탈출!', 'bad'); }
    if (!forced && v.d.kind === 'heli' && v.alt > 0.6) { v.crash = 2; G.UI.toast('헬기에서 낙하산 강하!', 'bad'); }
    v.driver = null; pe.veh = null; v.pside = false;
    let pos = null;
    for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI, 0]) {
      const x = v.x + Math.cos(v.ang + a) * (v.r + 18), y = v.y + Math.sin(v.ang + a) * (v.r + 18);
      if (!G.World.collides(x, y, 9)) { pos = { x, y }; break; }
    }
    if (!pos && v.d.kind !== 'ground') pos = { x: v.x, y: v.y };
    if (!pos) pos = G.World.randomWalkable(v.x, v.y, 20, 120) || { x: v.x, y: v.y };
    pe.x = pos.x; pe.y = pos.y;
  };

  // ------------------------------------------------------------ 이동 유틸
  const tryMove = (e, a, d) => {
    const nx = e.x + Math.cos(a) * d, ny = e.y + Math.sin(a) * d;
    if (!G.World.collides(nx, ny, e.r)) { e.x = nx; e.y = ny; return true; }
    return false;
  };
  Game.moveToward = function (e, tx, ty, sp, dt) {
    const a = Math.atan2(ty - e.y, tx - e.x), d = sp * dt;
    if (tryMove(e, a, d)) { e.stuck = Math.max(0, e.stuck - dt); return true; }
    for (const k of [0.7, 1.4, 2.1]) if (tryMove(e, a + e.side * k, d)) return true;
    for (const k of [0.7, 1.4]) if (tryMove(e, a - e.side * k, d)) { e.side = -e.side; return true; }
    e.stuck += dt;
    if (e.stuck > 1) { e.side = -e.side; e.stuck = 0; e.goal = null; }
    return false;
  };
  const turnTo = (cur, target, rate, dt) => { const d = G.angNorm(target - cur); return cur + G.clamp(d, -rate * dt, rate * dt); };

  // ------------------------------------------------------------ 메인 업데이트
  Game.update = function (dt) {
    Game.t += dt;
    if (Game.shake) Game.shake = Math.max(0, Game.shake - dt * 20);
    if (Game.flash > 0) Game.flash -= dt;
    const pe = Game.pe;
    // 전략 시간
    Game.dayT += dt;
    if (Game.dayT >= G.S.settings.daySec) { Game.dayT = 0; Sim().day(false); G.UI.onDay(); }
    if (Game.deadT > 0) { Game.deadT -= dt; if (Game.deadT <= 0) Game.respawn(); }
    else Game.controlPlayer(dt);

    for (const h of Game.humans) if (!h.dead && !h.veh && h !== pe) Game.aiHuman(h, dt);
    for (const h of Game.humans) { if (h.cd > 0) h.cd -= dt; if (h.rl > 0) { h.rl -= dt; if (h.rl <= 0) h.mag = G.WEAPONS[h.weapon].mag; } if (h.hitT > 0) h.hitT -= dt; }
    for (const v of Game.vehicles) if (!v.dead) Game.updVehicle(v, dt);
    if (pe.veh) { pe.x = pe.veh.x; pe.y = pe.veh.y; }
    Game.updProjs(dt);
    for (const f of Game.fx) f.t += dt;
    Game.fx = Game.fx.filter((f) => f.t < f.life);
    // 줍기
    for (const k of Game.pickups) {
      k.life -= dt;
      if (Game.deadT <= 0 && Math.hypot(k.x - pe.x, k.y - pe.y) < (pe.veh ? 40 : 22)) { k.life = 0; PL().money += k.v; G.UI.float('+' + G.money(k.v)); }
    }
    Game.pickups = Game.pickups.filter((k) => k.life > 0);
    Game.noise = Game.noise.filter((n) => Game.t - n.t < 3);
    Game.humans = Game.humans.filter((h) => !h.dead || h === pe);
    Game.vehicles = Game.vehicles.filter((v) => !v.dead);

    Game.spawnT -= dt;
    if (Game.spawnT <= 0) { Game.spawnT = 0.7; Game.spawner(); }
    Game.wantT += dt;
    if (Game.wantT > 6) { Game.wantT = 0; const w = PL().wanted; for (const k in w) { w[k] = Math.max(0, w[k] - 1); if (!w[k]) delete w[k]; } }
    // 카메라
    const fo = pe.veh || pe;
    const kz = pe.veh ? (pe.veh.d.kind === 'jet' ? 0.55 : pe.veh.d.kind === 'heli' ? 0.75 : pe.veh.d.tank ? 0.85 : 0.9) : 1;
    Game.cam.z = G.lerp(Game.cam.z, kz * Game.cam.uz, dt * 2);
    const lead = pe.veh ? 0.4 : 0;
    Game.cam.x = G.lerp(Game.cam.x, fo.x + (pe.veh ? Math.cos(fo.ang) * fo.spd * lead : 0), dt * 6);
    Game.cam.y = G.lerp(Game.cam.y, fo.y + (pe.veh ? Math.sin(fo.ang) * fo.spd * lead : 0), dt * 6);
    Game.checkArrival();
  };

  Game.checkArrival = function () {
    const pe = Game.pe, pr = G.World.provAt(pe.x, pe.y), c = G.World.cities[pr];
    if (Math.hypot(pe.x - c.hq.x, pe.y - c.hq.y) < 260 && PL().missions.length) G.P.missionEvent('arrive', { prov: pr, inVeh: !!pe.veh });
  };

  Game.controlPlayer = function (dt) {
    const pe = Game.pe, k = Game.keys, m = Game.mouse, p = PL();
    p.x = pe.x; p.y = pe.y; p.hp = pe.hp; pe.fac = p.nation;
    if (pe.dead) return;
    if (pe.veh) return Game.drivePlayer(pe.veh, dt);
    let mx = 0, my = 0;
    if (k.KeyW || k.ArrowUp) my -= 1;
    if (k.KeyS || k.ArrowDown) my += 1;
    if (k.KeyA || k.ArrowLeft) mx -= 1;
    if (k.KeyD || k.ArrowRight) mx += 1;
    const sp = pe.speed * (k.ShiftLeft || k.ShiftRight ? 1.6 : 1) * (G.World.tileAt(pe.x, pe.y) === G.World.TT.FOREST ? 0.75 : 1);
    if (mx || my) {
      const l = Math.hypot(mx, my), d = (sp * dt) / l;
      const nx = pe.x + mx * d, ny = pe.y + my * d;
      if (!G.World.collides(nx, pe.y, pe.r)) pe.x = nx;
      if (!G.World.collides(pe.x, ny, pe.r)) pe.y = ny;
    }
    pe.ang = Math.atan2(m.wy - pe.y, m.wx - pe.x);
    pe.weapon = p.weapons[p.cur] || 'pistol';
    const W0 = G.WEAPONS[pe.weapon];
    if (m.l && (W0.auto || !m.lUsed)) { if (Game.humanFire(pe, m.wx, m.wy)) m.lUsed = true; }
    // 체력 회복
    if (pe.hp < pe.maxHp && Game.t - (pe.lastHit || 0) > 5) pe.hp = Math.min(pe.maxHp, pe.hp + dt * 2);
  };

  Game.drivePlayer = function (v, dt) {
    const k = Game.keys, m = Game.mouse;
    const thr = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    const st = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    v.in = { thr, st, mx: (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), my: (k.KeyS ? 1 : 0) - (k.KeyW ? 1 : 0) };
    const aimA = Math.atan2(m.wy - v.y, m.wx - v.x);
    if (v.d.kind === 'ground') v.turret = v.d.tank ? turnTo(v.turret, aimA, 2.6, dt) : aimA;
    else if (v.d.kind === 'heli') v.ang = turnTo(v.ang, aimA, 3, dt);
    const fireA = v.d.kind === 'jet' ? v.ang : v.d.kind === 'heli' ? v.ang : v.turret;
    if (v.d.kind === 'heli' && v.alt < 0.5) return;
    const slots = [m.l, m.r, k.Space];
    slots.forEach((on, i) => { if (on && v.d.weapons[i]) Game.vehFire(v, i, fireA, m.wx, m.wy); });
  };

  // ------------------------------------------------------------ 차량
  Game.updVehicle = function (v, dt) {
    const d = v.d;
    for (let i = 0; i < v.cd.length; i++) { if (v.cd[i] > 0) v.cd[i] -= dt; if (v.rl[i] > 0) { v.rl[i] -= dt; if (v.rl[i] <= 0) v.mag[i] = G.WEAPONS[d.weapons[i]].mag; } }
    if (v.hitT > 0) v.hitT -= dt;
    if (v.ai && v.ai !== 'traffic') Game.aiVehicle(v, dt);
    else if (v.ai === 'traffic') { Game.aiTraffic(v, dt); return; }
    const inp = v.driver || v.ai ? v.in || { thr: 0, st: 0, mx: 0, my: 0 } : { thr: 0, st: 0, mx: 0, my: 0 };
    if (v.crash > 0) {
      v.crash -= dt;
      v.x += Math.cos(v.ang) * v.spd * dt; v.y += Math.sin(v.ang) * v.spd * dt;
      v.alt = Math.max(0, v.alt - dt * 0.5);
      if (Math.random() < 0.3) Game.fxAdd({ type: 'smoke', x: v.x, y: v.y, life: 1.2, r: 14 });
      if (v.crash <= 0) Game.kill(v, null);
      return;
    }
    if (d.kind === 'ground') {
      const tile = G.World.tileAt(v.x, v.y);
      const maxS = d.speed * (tile === G.World.TT.FOREST ? 0.55 : tile === G.World.TT.ROAD || tile === G.World.TT.BRIDGE ? 1 : d.tank ? 0.9 : 0.75);
      if (inp.thr) v.spd += inp.thr * d.accel * dt * (inp.thr * v.spd < 0 ? 2 : 1);
      else v.spd *= 1 - dt * 1.5;
      v.spd = G.clamp(v.spd, -maxS * 0.4, maxS);
      v.ang += inp.st * d.turn * dt * G.clamp(v.spd / 120, -1, 1) * (d.tank ? 1.4 : 1);
      if (d.tank && Math.abs(v.spd) < 30) v.ang += inp.st * d.turn * dt * 0.6;
      if (!d.turret) v.turret = v.ang;
      const nx = v.x + Math.cos(v.ang) * v.spd * dt, ny = v.y + Math.sin(v.ang) * v.spd * dt;
      const rr = d.h * 0.48;
      if (!G.World.collides(nx, ny, rr)) { v.x = nx; v.y = ny; }
      else {
        if (Math.abs(v.spd) > 220 && !d.tank) Game.damage(v, Math.abs(v.spd) * 0.08, true, null);
        if (!G.World.collides(nx, v.y, rr)) v.x = nx; else if (!G.World.collides(v.x, ny, rr)) v.y = ny; else v.spd *= -0.3;
        v.spd *= 0.7;
      }
      // 보행자 충돌
      if (Math.abs(v.spd) > 90) for (const h of Game.humans) {
        if (h.dead || h.veh) continue;
        if (Math.abs(h.x - v.x) > 50 || Math.abs(h.y - v.y) > 50) continue;
        if (Math.hypot(h.x - v.x, h.y - v.y) < v.r + 6 && !(v.runHit[h.id] > Game.t)) {
          v.runHit[h.id] = Game.t + 0.5;
          Game.damage(h, Math.abs(v.spd) * 0.3, true, v.driver ? v : v);
          h.x += Math.cos(v.ang) * 20; h.y += Math.sin(v.ang) * 20;
        }
      }
      // 차량 간 충돌
      for (const o of Game.vehicles) {
        if (o === v || o.dead || o.d.kind !== 'ground') continue;
        const dx = o.x - v.x, dy = o.y - v.y, dd = Math.hypot(dx, dy), mn = v.r + o.r - 8;
        if (dd < mn && dd > 0.1) {
          const push = (mn - dd) / 2;
          if (!G.World.collides(v.x - (dx / dd) * push, v.y - (dy / dd) * push, rr)) { v.x -= (dx / dd) * push; v.y -= (dy / dd) * push; }
          if (!G.World.collides(o.x + (dx / dd) * push, o.y + (dy / dd) * push, o.d.h * 0.48)) { o.x += (dx / dd) * push; o.y += (dy / dd) * push; }
          if (Math.abs(v.spd) > 150) { Game.damage(o, Math.abs(v.spd) * 0.05, true, v); v.spd *= 0.5; }
        }
      }
    } else if (d.kind === 'heli') {
      const piloted = !!(v.driver || v.ai);
      v.alt = G.clamp(v.alt + (piloted ? dt * 0.5 : -dt * 0.4), 0, 1);
      if (v.alt > 0.4) {
        let ax = inp.mx, ay = inp.my;
        if (v.driver === null && v.ai) { ax = inp.mx; ay = inp.my; }
        const l = Math.hypot(ax, ay) || 1;
        v.vx += (ax / l) * d.accel * dt; v.vy += (ay / l) * d.accel * dt;
      }
      v.vx *= 1 - dt * 1.2; v.vy *= 1 - dt * 1.2;
      const s = Math.hypot(v.vx, v.vy);
      if (s > d.speed) { v.vx *= d.speed / s; v.vy *= d.speed / s; }
      if (v.alt < 0.4) { v.vx *= 0.8; v.vy *= 0.8; }
      v.x = G.clamp(v.x + v.vx * dt, 40, G.World.PW - 40); v.y = G.clamp(v.y + v.vy * dt, 40, G.World.PH - 40);
      v.spd = s; v.rotor = (v.rotor || 0) + dt * (10 + v.alt * 20);
    } else if (d.kind === 'jet') {
      const piloted = !!(v.driver || v.ai);
      if (piloted) {
        v.spd = G.clamp(v.spd + (inp.thr >= 0 ? (inp.thr ? 1 : 0.15) : -1) * d.accel * dt, v.alt > 0.9 ? d.minSpeed : 0, d.speed);
        v.ang += inp.st * d.turn * dt * (v.alt > 0.5 ? 1 : 0.4);
      } else v.spd = Math.max(0, v.spd - dt * 200);
      v.alt = G.clamp(v.spd / d.minSpeed, 0, 1);
      const nx = v.x + Math.cos(v.ang) * v.spd * dt, ny = v.y + Math.sin(v.ang) * v.spd * dt;
      if (v.alt < 0.5 && G.World.collides(nx, ny, 14)) { if (v.spd > 120) Game.damage(v, v.spd * 0.2, true, null); v.spd = 0; }
      else { v.x = G.clamp(nx, 40, G.World.PW - 40); v.y = G.clamp(ny, 40, G.World.PH - 40); }
      if (v.x <= 41 || v.y <= 41 || v.x >= G.World.PW - 41 || v.y >= G.World.PH - 41) v.ang += Math.PI * dt * 1.5;
    }
    if (v.hp < v.maxHp * 0.3 && Math.random() < 0.15) Game.fxAdd({ type: 'smoke', x: v.x, y: v.y, life: 1.2, r: 12, dark: true });
  };

  Game.aiTraffic = function (v, dt) {
    const T0 = T(), tx = Math.floor(v.x / T0), ty = Math.floor(v.y / T0);
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    if (v.dir === undefined) v.dir = 0;
    const [dx, dy] = dirs[v.dir];
    const cx = tx * T0 + T0 / 2, cy = ty * T0 + T0 / 2;
    // 앞 차단 확인
    let blocked = false;
    const ax = v.x + dx * 45, ay = v.y + dy * 45;
    for (const h of Game.humans) if (!h.dead && !h.veh && Math.abs(h.x - ax) < 22 && Math.abs(h.y - ay) < 22) { blocked = true; break; }
    if (!blocked) for (const o of Game.vehicles) if (o !== v && !o.dead && Math.abs(o.x - ax) < 26 && Math.abs(o.y - ay) < 26) { blocked = true; break; }
    const target = 150;
    v.spd = G.lerp(v.spd, blocked ? 0 : target, dt * 3);
    v.ang = turnTo(v.ang, Math.atan2(dy, dx), 6, dt);
    const near = Math.abs(v.x - cx) < 4 && Math.abs(v.y - cy) < 4;
    if (near && v.lastTile !== tx + ty * 1000) {
      v.lastTile = tx + ty * 1000;
      const isRoad = (x, y) => { const t = G.World.tile(x, y); return t === G.World.TT.ROAD || t === G.World.TT.BRIDGE; };
      const opts = [0, 1, 2, 3].filter((i) => i !== (v.dir + 2) % 4 && isRoad(tx + dirs[i][0], ty + dirs[i][1]));
      if (!isRoad(tx + dx, ty + dy) || (opts.length > 1 && Math.random() < 0.25)) v.dir = opts.length ? G.pick(opts) : (v.dir + 2) % 4;
      v.x = cx; v.y = cy;
    }
    const [ndx, ndy] = dirs[v.dir];
    // 차선 유지: 진행 방향 축에 고정
    if (ndx) v.y = G.lerp(v.y, cy, dt * 5); else v.x = G.lerp(v.x, cx, dt * 5);
    v.x += ndx * v.spd * dt; v.y += ndy * v.spd * dt;
    v.in = { thr: 0, st: 0, mx: 0, my: 0 };
  };

  Game.findTarget = function (e, range, canAir) {
    let best = null, bd = range;
    const x = e.x, y = e.y;
    for (const h of Game.humans) {
      if (h.dead || h.veh) continue;
      const d = Math.abs(h.x - x) + Math.abs(h.y - y);
      if (d > bd * 1.4) continue;
      const dd = Math.hypot(h.x - x, h.y - y);
      if (dd < bd && Game.hostile(e, h)) { bd = dd; best = h; }
    }
    for (const v of Game.vehicles) {
      if (v.dead || !(v.driver || v.ai) || v.ai === 'traffic') continue;
      if (v.d.kind === 'jet' && v.alt > 0.5 && !canAir) continue;
      if (v.d.stealth && Math.random() < 0.6) continue;
      const dd = Math.hypot(v.x - x, v.y - y);
      if (dd < bd && Game.hostile(e, v)) { bd = dd; best = v; }
    }
    return best;
  };

  Game.aiHuman = function (h, dt) {
    const pe = Game.pe;
    if (h.role === 'civ') {
      // 총성 → 도주
      if (h.runT <= 0) for (const n of Game.noise) if (Math.hypot(n.x - h.x, n.y - h.y) < 380) { h.runT = 5; h.fleeX = n.x; h.fleeY = n.y; break; }
      if (h.runT > 0) {
        h.runT -= dt;
        const a = Math.atan2(h.y - (h.fleeY || pe.y), h.x - (h.fleeX || pe.x));
        Game.moveToward(h, h.x + Math.cos(a) * 100, h.y + Math.sin(a) * 100, 180, dt);
        h.ang = a;
        return;
      }
      if (!h.goal || Math.hypot(h.goal.x - h.x, h.goal.y - h.y) < 12) h.goal = G.World.randomWalkable(h.x, h.y, 60, 260) || { x: h.x, y: h.y };
      const g = h.goal;
      Game.moveToward(h, g.x, g.y, h.speed, dt);
      h.ang = Math.atan2(g.y - h.y, g.x - h.x);
      return;
    }
    const W0 = G.WEAPONS[h.weapon];
    h.tgtT -= dt;
    if (h.tgtT <= 0) {
      h.tgtT = 0.35 + Math.random() * 0.3;
      const t = Game.findTarget(h, Math.min(W0.range, 800), W0.airHit || h.weapon === 'lmg');
      h.tgt = t;
      h.los = t ? G.World.los(h.x, h.y, t.x, t.y) : false;
    }
    let t = h.tgt;
    if (t && (t.dead || (t.kind === 'h' && t.veh) || Math.hypot(t.x - h.x, t.y - h.y) > 1100)) t = h.tgt = null;
    if (t) {
      const d = Math.hypot(t.x - h.x, t.y - h.y), a = Math.atan2(t.y - h.y, t.x - h.x);
      h.ang = turnTo(h.ang, a, 7, dt);
      if (!h.los || d > W0.range * 0.8) Game.moveToward(h, t.x, t.y, h.speed, dt);
      else if (h.role === 'squad' || Math.random() < 0.5) { const sa = a + h.side * Math.PI / 2; tryMove(h, sa, h.speed * 0.4 * dt); }
      if (h.los && d < W0.range && Math.abs(G.angNorm(h.ang - a)) < 0.25) {
        const lead = t.kind === 'v' ? 0.15 : 0.05;
        Game.humanFire(h, t.x + (t.vx || Math.cos(t.ang) * (t.spd || 0)) * lead * (d / W0.speed) * 6, t.y + (t.vy || Math.sin(t.ang) * (t.spd || 0)) * lead * (d / W0.speed) * 6);
      }
      return;
    }
    if (h.role === 'squad') {
      const fo = pe.veh || pe;
      const d = Math.hypot(fo.x - h.x, fo.y - h.y);
      if (d > 1500) { const p = G.World.randomWalkable(fo.x, fo.y, 60, 160); if (p) { h.x = p.x; h.y = p.y; } }
      if (d > 90) { Game.moveToward(h, fo.x + Math.cos(h.id) * 50, fo.y + Math.sin(h.id) * 50, d > 300 ? 190 : 140, dt); h.ang = Math.atan2(fo.y - h.y, fo.x - h.x); }
      return;
    }
    if (!h.goal || Math.hypot(h.goal.x - h.x, h.goal.y - h.y) < 30) {
      if (h.front && h.objective) h.goal = G.World.randomWalkable(h.objective.x, h.objective.y, 0, 220) || h.objective;
      else h.goal = G.World.randomWalkable(h.home ? h.home.x : h.x, h.home ? h.home.y : h.y, 50, 400) || { x: h.x, y: h.y };
    }
    const g = h.goal;
    Game.moveToward(h, g.x, g.y, h.speed * (h.front ? 1 : 0.6), dt);
    h.ang = turnTo(h.ang, Math.atan2(g.y - h.y, g.x - h.x), 5, dt);
  };

  Game.aiVehicle = function (v, dt) {
    const d = v.d;
    v.tgtT -= dt;
    if (v.tgtT <= 0) {
      v.tgtT = 0.5;
      v.tgt = Game.findTarget(v, d.kind === 'jet' ? 1600 : 1000, d.kind !== 'ground' || d.weapons.includes('v_mg'));
      v.los = v.tgt ? d.kind !== 'ground' || G.World.los(v.x, v.y, v.tgt.x, v.tgt.y) : false;
    }
    let t = v.tgt;
    if (t && (t.dead || (t.kind === 'h' && t.veh))) t = v.tgt = null;
    const goal = t || v.goal || v.objective;
    v.in = { thr: 0, st: 0, mx: 0, my: 0 };
    if (!goal) return;
    const dx = goal.x - v.x, dy = goal.y - v.y, dist = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (d.kind === 'ground') {
      const want = t ? (dist > 550 || !v.los ? 1 : 0) : dist > 120 ? 1 : 0;
      const diff = G.angNorm(a - v.ang);
      v.in.st = G.clamp(diff * 2, -1, 1);
      v.in.thr = want ? (Math.abs(diff) < 1.2 ? 1 : 0.3) : 0;
      if (v.revT > 0) { v.revT -= dt; v.in.thr = -1; v.in.st = -v.in.st; }
      else if (want && Math.abs(v.spd) < 15) { v.stuckT += dt; if (v.stuckT > 1.5) { v.revT = 1; v.stuckT = 0; } } else v.stuckT = 0;
      if (t) {
        v.turret = turnTo(v.turret, a, 2.2, dt);
        if (v.los && Math.abs(G.angNorm(v.turret - a)) < 0.12 && dist < 950) {
          if (t.kind === 'v' || dist > 300) Game.vehFire(v, 0, v.turret, t.x, t.y);
          if (d.weapons[1] && (t.kind === 'h' || !G.WEAPONS[d.weapons[0]].anti)) Game.vehFire(v, 1, v.turret, t.x, t.y);
          if (t.kind === 'h' && d.weapons[0] === 'v_mg') Game.vehFire(v, 0, v.turret, t.x, t.y);
        }
      } else v.turret = turnTo(v.turret, v.ang, 2, dt);
      if (!d.turret) v.turret = v.ang;
    } else if (d.kind === 'heli') {
      const desired = t ? 380 : 60;
      if (dist > desired) { v.in.mx = Math.cos(a); v.in.my = Math.sin(a); }
      else if (t) { const sa = a + Math.PI / 2; v.in.mx = Math.cos(sa) * 0.6; v.in.my = Math.sin(sa) * 0.6; }
      v.ang = turnTo(v.ang, a, 2.5, dt);
      if (t && dist < 900 && Math.abs(G.angNorm(v.ang - a)) < 0.2 && v.alt > 0.6) d.weapons.forEach((w, i) => { if (i === 0 || t.kind === 'v' || Math.random() < 0.02) Game.vehFire(v, i, v.ang, t.x, t.y); });
    } else if (d.kind === 'jet') {
      v.in.thr = 1;
      const diff = G.angNorm(a - v.ang);
      if (v.passT > 0) { v.passT -= dt; v.in.st = 0; }
      else { v.in.st = G.clamp(diff * 2, -1, 1); if (dist < 160) v.passT = 1.4; }
      if (t && dist < 950 && Math.abs(diff) < 0.18) { Game.vehFire(v, 0, v.ang, t.x, t.y); if (t.kind === 'v') Game.vehFire(v, 1, v.ang, t.x, t.y); if (dist < 250 && d.weapons[2]) Game.vehFire(v, 2, v.ang, t.x, t.y); }
    }
  };

  // ------------------------------------------------------------ 투사체
  Game.updProjs = function (dt) {
    for (const p of Game.projs) {
      if (p.dead) continue;
      p.t += dt; p.life -= dt;
      if (p.kind === 'missile' && p.target && !p.target.dead) {
        const a = Math.atan2(p.target.y - p.y, p.target.x - p.x), cur = Math.atan2(p.vy, p.vx), s = Math.hypot(p.vx, p.vy);
        const na = turnTo(cur, a, 4, dt);
        p.vx = Math.cos(na) * s; p.vy = Math.sin(na) * s;
        if (Math.random() < 0.6) Game.fxAdd({ type: 'smoke', x: p.x, y: p.y, life: 0.6, r: 5 });
      }
      if (p.kind === 'rocket' && Math.random() < 0.5) Game.fxAdd({ type: 'smoke', x: p.x, y: p.y, life: 0.5, r: 4 });
      if (p.kind === 'bomb') {
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.life <= 0) { p.dead = true; Game.explode(p.x, p.y, p.dmg, p.splash, p.owner, true); }
        continue;
      }
      const sp = Math.hypot(p.vx, p.vy) * dt, steps = Math.max(1, Math.ceil(sp / 12));
      for (let s = 0; s < steps && !p.dead; s++) {
        p.x += (p.vx * dt) / steps; p.y += (p.vy * dt) / steps;
        if (G.World.bulletBlock(p.x, p.y)) { Game.impact(p, null); break; }
        const hit = Game.projHit(p);
        if (hit) Game.impact(p, hit);
      }
      if (!p.dead && p.life <= 0) { if (p.splash) Game.impact(p, null); else p.dead = true; }
    }
    Game.projs = Game.projs.filter((p) => !p.dead);
  };
  Game.projHit = function (p) {
    const own = p.owner;
    for (const h of Game.humans) {
      if (h.dead || h.veh || h === own || (own && own.driver === h)) continue;
      if (Math.abs(h.x - p.x) > 14 || Math.abs(h.y - p.y) > 14) continue;
      if (!p.pside && h.fac === p.fac && h.role !== 'civ') continue;
      if (p.pside && (h.pside || (own !== Game.pe && own.driver !== Game.pe && h.fac === p.fac && h.role !== 'civ'))) continue;
      if (Math.hypot(h.x - p.x, h.y - p.y) < h.r + 2) return h;
    }
    for (const v of Game.vehicles) {
      if (v.dead || v === own) continue;
      if (Math.abs(v.x - p.x) > 45 || Math.abs(v.y - p.y) > 45) continue;
      if (v.d.kind === 'jet' && v.alt > 0.5 && !p.aa) continue;
      if (v.d.kind === 'heli' && v.alt > 0.5 && p.kind === 'shell') continue;
      if (own && own.kind === 'v' && own.d.kind === 'jet' && v.d.kind === 'ground' && p.kind === 'bullet' && Math.random() < 0.5) {}
      if (!p.pside && v.fac === p.fac && (v.driver || v.ai)) continue;
      if (p.pside && (v.pside || (own !== Game.pe && own.driver !== Game.pe && v.fac === p.fac))) continue;
      if (Math.hypot(v.x - p.x, v.y - p.y) < v.r) return v;
    }
    return null;
  };
  Game.impact = function (p, hit) {
    p.dead = true;
    const att = p.owner;
    if (hit) Game.damage(hit, p.dmg, p.anti, att);
    if (p.splash) Game.explode(p.x, p.y, p.dmg * 0.6, p.splash, att, p.anti);
    else Game.fxAdd({ type: 'spark', x: p.x, y: p.y, life: 0.15 });
  };

  // ------------------------------------------------------------ 스폰 매니저
  Game.pickWeapon = function (n) {
    const pool = ['rifle', 'rifle'];
    if (n.techs.inf_smg) pool.push('smg');
    if (n.techs.inf_assault) pool.splice(0, 2, 'ar', 'ar', 'ar');
    if (n.techs.inf_lmg) pool.push('lmg');
    if (n.techs.inf_sniper && Math.random() < 0.4) pool.push('sniper');
    if (n.techs.inf_rpg) pool.push('rpg');
    return G.pick(pool);
  };
  Game.infStock = (n) => ['u_inf', 'u_assault', 'u_at', 'u_special', 'u_atgm', 'u_motor', 'u_mech'].reduce((s, k) => s + (n.stock[k] || 0), 0);
  Game.spawnSoldier = function (n, x, y, o) {
    const h = Game.mkHuman('soldier', x, y, n.id, Game.pickWeapon(n));
    h.maxHp = h.hp = 100 * (1 + Sim().eff(n).hp);
    h.color = n.color;
    Object.assign(h, o || {});
    return h;
  };
  Game.pickMilVehicle = function (n, air) {
    const c = G.MIL_VEHICLES.filter((k) => { const d = G.VEHICLES[k]; return (air ? d.kind !== 'ground' : d.kind === 'ground') && d.units.some((u) => (n.stock[u] || 0) >= 1); });
    if (!c.length) return null;
    return G.pick(c.slice(-2));
  };
  Game.spawnMilVehicle = function (n, vt, x, y, o) {
    const d = G.VEHICLES[vt];
    const v = Game.mkVehicle(vt, x, y, Math.random() * 6.28, n.id);
    v.ai = 'mil';
    v.unit = d.units.find((u) => (n.stock[u] || 0) >= 1);
    if (d.kind === 'jet') { v.spd = d.minSpeed * 1.2; v.alt = 1; }
    if (d.kind === 'heli') v.alt = 1;
    Object.assign(v, o || {});
    return v;
  };

  Game.spawner = function () {
    const pe = Game.pe, S = G.S, p = PL();
    if (!pe) return;
    const px = pe.x, py = pe.y;
    // 디스폰
    const far = (e, r) => Math.hypot(e.x - px, e.y - py) > r;
    Game.humans = Game.humans.filter((h) => h === pe || h.role === 'squad' || !far(h, 2300));
    Game.vehicles = Game.vehicles.filter((v) => v.driver || v.keep || !far(v, v.d.kind === 'jet' ? 3500 : 2300));
    const cnt = (list, f, r) => { let c = 0; for (const e of list) if (!e.dead && f(e) && Math.hypot(e.x - px, e.y - py) < r) c++; return c; };
    const pid = G.World.provAt(px, py), prov = S.provinces[pid], city = G.World.cities[pid], owner = prov.owner, on = Sim().N(owner);
    const offscreen = (o) => o && Math.hypot(o.x - px, o.y - py) > 650;
    const inCity = Math.hypot(px - city.px, py - city.py) < (city.rr + 12) * T();
    // 민간인
    if (inCity && cnt(Game.humans, (h) => h.role === 'civ', 1200) < 22) {
      const pos = G.World.randomWalkable(px, py, 680, 1100, (x, y) => G.World.inCity(x, y, 2));
      if (pos) { const c = Game.mkHuman('civ', pos.x, pos.y, owner); c.color = G.pick(['#d8c3a5', '#8e8d8a', '#e98074', '#e85a4f', '#7395ae', '#557a95', '#b1a296', '#c5cbe3']); }
    }
    // 주차/교통 차량
    if (cnt(Game.vehicles, (v) => v.vt === 'car' && !v.ai && !v.driver, 1500) < 10) {
      const r = G.World.randomRoad(px, py, 600, 1400);
      if (r && !Game.vehicles.some((o) => Math.hypot(o.x - r.x, o.y - r.y) < 70)) Game.mkVehicle('car', r.x + (Math.random() < 0.5 ? -9 : 9), r.y, Math.random() < 0.5 ? 0 : Math.PI / 2, null);
    }
    if (cnt(Game.vehicles, (v) => v.ai === 'traffic', 1500) < (inCity ? 8 : 4)) {
      const r = G.World.randomRoad(px, py, 650, 1400);
      if (r && !Game.vehicles.some((o) => Math.hypot(o.x - r.x, o.y - r.y) < 70)) { const v = Game.mkVehicle('car', r.x, r.y, 0, null); v.ai = 'traffic'; v.dir = G.randi(0, 3); v.lastTile = -1; }
    }
    // 순찰 병력 / 무장 강도
    if (on) {
      const want = Math.min(6, Math.ceil(Game.infStock(on) / 3));
      if (cnt(Game.humans, (h) => h.role === 'soldier' && h.fac === owner && !h.front, 1500) < want) {
        const pos = G.World.randomWalkable(city.px, city.py, 100, city.rr * T() + 400);
        if (offscreen(pos)) Game.spawnSoldier(on, pos.x, pos.y, { home: { x: city.px, y: city.py } });
      }
    } else if (cnt(Game.humans, (h) => h.role === 'bandit', 1500) < 6) {
      const pos = G.World.randomWalkable(city.px, city.py, 100, city.rr * T() + 300);
      if (offscreen(pos)) { const b = Game.mkHuman('bandit', pos.x, pos.y, -9, G.pick(['pistol', 'smg', 'shotgun', 'rifle'])); b.color = '#2b2b2b'; b.home = { x: city.px, y: city.py }; }
    }
    // 전선
    const fronts = [];
    for (const q of G.World.adj[pid]) {
      const qo = S.provinces[q].owner;
      if (owner >= 0 && qo >= 0 && Sim().atWar(owner, qo)) fronts.push({ att: qo, def: owner, from: q, into: pid });
    }
    for (const f of fronts) {
      const A = S.nations[f.att], D = S.nations[f.def];
      const objective = { x: city.px, y: city.py };
      if (Game.infStock(A) >= 1 && cnt(Game.humans, (h) => h.fac === A.id && h.front, 1800) < 9) {
        const bp = G.World.borderPoint(f.from, f.into, px, py, 600, 1500);
        if (bp) Game.spawnSoldier(A, bp.x, bp.y, { front: true, objective, speed: 115 });
      }
      if (Game.infStock(D) >= 1 && cnt(Game.humans, (h) => h.fac === D.id && h.front, 1800) < 9) {
        const bp = G.World.borderPoint(f.into, f.from, px, py, 550, 1500);
        if (bp) Game.spawnSoldier(D, bp.x, bp.y, { front: true, objective: bp, speed: 110 });
      }
      for (const [N, from, into, obj] of [[A, f.from, f.into, objective], [D, f.into, f.from, null]]) {
        if (cnt(Game.vehicles, (v) => v.fac === N.id && v.ai === 'mil' && v.d.kind === 'ground', 2200) < 2 && Math.random() < 0.25) {
          const vt = Game.pickMilVehicle(N, false), bp = G.World.borderPoint(from, into, px, py, 700, 1600);
          if (vt && bp) Game.spawnMilVehicle(N, vt, bp.x, bp.y, { objective: obj || bp });
        }
        if (cnt(Game.vehicles, (v) => v.fac === N.id && v.ai === 'mil' && v.d.kind !== 'ground', 3000) < 1 && Math.random() < 0.06) {
          const vt = Game.pickMilVehicle(N, true);
          if (vt) { const a = Math.random() * 6.28; Game.spawnMilVehicle(N, vt, px + Math.cos(a) * 1500, py + Math.sin(a) * 1500, { objective: obj || { x: px, y: py } }); }
        }
      }
    }
    // 분대원
    const n = G.P.nation();
    const squadMax = n ? (n.player ? 6 : G.RANKS[p.rank].squad) : 0;
    const squad = Game.humans.filter((h) => h.role === 'squad' && !h.dead);
    if (squad.length > squadMax) squad.slice(squadMax).forEach((h) => (h.dead = true));
    Game.squadT -= 0.7;
    if (squad.length < squadMax && Game.squadT <= 0 && (owner === p.nation || fronts.length) && !Game.playerHostile(owner)) {
      Game.squadT = 12;
      const pos = G.World.randomWalkable(px, py, 200, 400);
      if (pos) { const s = Game.spawnSoldier(n, pos.x, pos.y); s.role = 'squad'; s.pside = true; s.fac = n.id; s.color = '#e8e8e8'; s.speed = 140; G.UI.toast('분대원 합류', 'info'); }
    }
    // 수배 추격대
    for (const k in p.wanted) {
      if (p.wanted[k] < 10 || +k !== owner || !on) continue;
      if (cnt(Game.humans, (h) => h.fac === owner && h.hunter, 1500) < Math.min(8, Math.ceil(p.wanted[k] / 12))) {
        const pos = G.World.randomWalkable(px, py, 700, 1100);
        if (pos && Game.infStock(on) >= 1) Game.spawnSoldier(on, pos.x, pos.y, { hunter: true, front: true, objective: { x: px, y: py } });
      }
      Game.humans.forEach((h) => { if (h.hunter) h.objective = { x: px, y: py }; });
    }
    // 상한
    if (Game.humans.length > 110) Game.humans = Game.humans.filter((h) => h === pe || h.role === 'squad' || !far(h, 1300));
  };

  Game.nearPoints = function () {
    const pe = Game.pe, pid = G.World.provAt(pe.x, pe.y), c = G.World.cities[pid];
    const out = {};
    if (Math.hypot(pe.x - c.hq.x, pe.y - c.hq.y) < 70) out.hq = c;
    if (Math.hypot(pe.x - c.armory.x, pe.y - c.armory.y) < 80) out.armory = c;
    if (Math.hypot(pe.x - c.shop.x, pe.y - c.shop.y) < 60) out.shop = c;
    return out;
  };
  Game.nearestVehicle = function () {
    const pe = Game.pe;
    let best = null, bd = 60;
    for (const v of Game.vehicles) { if (v.dead || v.driver || (v.ai && v.ai !== 'traffic')) continue; const d = Math.hypot(v.x - pe.x, v.y - pe.y) - v.r; if (d < bd) { bd = d; best = v; } }
    return best;
  };
  Game.interactKey = function () {
    const pe = Game.pe;
    if (Game.deadT > 0) return;
    if (pe.veh) return Game.exitVehicle(pe.veh);
    const v = Game.nearestVehicle();
    if (v) Game.enterVehicle(v);
  };
  Game.useKey = function () {
    if (Game.pe.veh || Game.deadT > 0) return;
    const np = Game.nearPoints();
    if (np.hq) G.UI.openHQ(np.hq.id);
    else if (np.armory) G.UI.openArmory(np.armory.id);
    else if (np.shop) G.UI.openShop(np.shop.id);
  };
  Game.requisition = function (vt) {
    const p = PL(), n = G.P.nation(), c = G.World.cities[G.World.provAt(Game.pe.x, Game.pe.y)];
    const d = G.VEHICLES[vt], u = d.units.find((k) => (n.stock[k] || 0) >= 1);
    if (!u) return '재고가 없습니다.';
    if (!n.player && p.rank < d.rank) return G.RANKS[d.rank].name + ' 이상만 사용할 수 있습니다.';
    n.stock[u] -= 1;
    const pos = G.World.randomWalkable(c.armory.x, c.armory.y, 40, 110) || { x: c.armory.x + 60, y: c.armory.y };
    const v = Game.mkVehicle(vt, pos.x, pos.y, 0, p.nation);
    v.unit = u; v.keep = true;
    if (d.kind === 'jet') { v.x = c.armory.x; v.y = c.armory.y; }
    Game.enterVehicle(v);
    return null;
  };

  Game.onNuke = function (prov) {
    const pe = Game.pe;
    if (!pe) return;
    const c = G.World.cities[prov.id];
    const d = Math.hypot(pe.x - c.px, pe.y - c.py);
    if (d < 2500) {
      Game.flash = 2.5; Game.shake = 30;
      Game.fxAdd({ type: 'nuke', x: c.px, y: c.py, life: 6, r: 900 });
      for (const h of Game.humans) { const dd = Math.hypot(h.x - c.px, h.y - c.py); if (dd < 900) Game.damage(h, 400 * (1 - dd / 1000), true, null); }
      for (const v of Game.vehicles) { const dd = Math.hypot(v.x - c.px, v.y - c.py); if (dd < 900) Game.damage(v, 3000 * (1 - dd / 1000), true, null); }
    }
  };
})();
