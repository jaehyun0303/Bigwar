'use strict';
// BIGWAR 게임 코어: 전송 계층과 무관한 서버 권위 로직 (Node 서버 / 브라우저 워커 공용)
// host 옵션: { store: { load() -> {world, accounts}|null, save(worldStr, accStr) }, hash(pw, salt), randHex(n), now(), log(), debug, prof, daySec, seed, missedCap }
require('../shared/util.js');
require('../shared/data.js');
require('../shared/world.js');
require('../shared/sim.js');
const Sim = G.Sim;
const P = require('./players.js');
const RT = require('./rt.js');
require('./rt2.js');
require('./rt3.js');
require('./rt4.js');
require('./rt5.js');
const Cmd = require('./command.js');
let host = null;
let accounts = {};
const strip = (k, v) => (k[0] === '_' || k === 'input' || k === 'online' ? undefined : v);
function save() {
  try {
    G.S.savedAt = Date.now();
    for (const p of Object.values(G.S.players)) if (p._e) { p.x = p._e.x; p.y = p._e.y; p.hp = p._e.hp; }
    host.store.save(JSON.stringify(G.S, strip), JSON.stringify(accounts));
  } catch (e) { console.error('save failed', e); }
}
function boot() {
  const saved = host.store.load();
  if (saved && saved.accounts) accounts = saved.accounts;
  if (saved && saved.world) {
    G.S = saved.world;
    G.World.gen(G.S.seed);
    G.S.settings.daySec = host.daySec || G.S.settings.daySec;
    Cmd.restore();
    const missed = Math.min(host.missedCap || 60, Math.floor((Date.now() - (G.S.savedAt || Date.now())) / (G.S.settings.daySec * 1000)));
    G.S.lastMissed = missed;
    for (let i = 0; i < missed; i++) Sim.day(true);
    host.log('world loaded: day ' + G.S.day + ', missed days simulated: ' + missed);
  } else {
    const seed = host.seed || Math.floor(Math.random() * 1e9);
    Sim.newWorld(seed);
    G.S.settings.daySec = host.daySec || 180;
    for (let i = 0; i < 20; i++) Sim.day(true);
    host.log('new world seed ' + seed);
  }
  G.S.players = G.S.players || {};
  if (G.S.genVer !== G.World.GEN_VER) { G.S.destroyed = []; G.S.genVer = G.World.GEN_VER; for (const n of G.S.nations) { if (n.seabase) delete n.seabase; } }
  G.S.destroyed = G.S.destroyed || [];
  for (const i of G.S.destroyed) { G.World.tiles[i] = G.World.TT.RUBBLE; G.World.bht[i] = 0; }
  Sim.updateDev();
  G.S.orders = G.S.orders || [];
  G.S.chat = G.S.chat || [];
  for (const n of G.S.nations) { n.posts = n.posts || {}; n.frontPri = n.frontPri || {}; n.frontPosture = n.frontPosture || {}; if (n.policy.autoAir === undefined) n.policy.autoAir = true; }
  for (const p of Object.values(G.S.players)) p.online = false;
}

const clients = new Map(); // pid -> ws
G.Hooks = {
  daily: () => { P.daily(); RT.tmDaily(); },
  onTransfer: (p, a, b) => P.onTransfer(p, a, b),
  onNationDied: (n) => { P.onNationDied(n); },
  successor: (n) => P.successor(n),
  candidates: (n) => P.candidates(n),
  becomeLeader: (n, pid, msg) => P.becomeLeader(n, pid, msg),
  loseLeadership: (n, msg, coup) => P.loseLeadership(n, msg, coup),
  frontBonus: (nid, pid) => Cmd.frontBonus(nid, pid),
  onNuke: (prov, jg) => RT.onNuke(prov, jg),
  rebuild: (i) => { if (G.World.restoreTile(i)) { const W0 = G.World; RT.fxAdd({ k: 'rb', x: (i % W0.W + 0.5) * W0.T, y: (Math.floor(i / W0.W) + 0.5) * W0.T, z: W0.el[i], r: W0.bht[i], yaw: i }); } },
  onStrike: (prov, k) => RT.onStrike(prov, k),
  onLog: (e) => {
    for (const [pid, ws] of clients) {
      const p = G.S.players[pid];
      if (e.type === 'major' || e.nats.includes(p.nation)) send(ws, { t: 'toast', msg: e.msg, type: e.type });
    }
  },
};
const send = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o, strip)); };
G.Net = {
  send: (pid, o) => { const ws = clients.get(pid); if (ws) send(ws, o); },
  notify: (pid, msg, type) => { const ws = clients.get(pid); if (ws) send(ws, { t: 'toast', msg, type: type || 'player' }); else if (G.S.players[pid]) P.note(G.S.players[pid], msg); },
  broadcastChat: (msg) => chat({ from: '📢', msg, ch: 'all' }),
  pushAll: () => { for (const [pid] of clients) if (G.S.players[pid]) pushState(G.S.players[pid]); },
};
function chat(c) {
  c.day = G.S.day;
  G.S.chat.push(c);
  if (G.S.chat.length > 200) G.S.chat.shift();
  for (const [pid, ws] of clients) {
    if (c.ch === 'nation' && G.S.players[pid].nation !== c.nation) continue;
    send(ws, { t: 'chat', c });
  }
}

// ------------------------------------------------------------ 상태 전송
function stateFor(p) {
  const S = G.S;
  const n = P.nation(p);
  return {
    t: 'state', day: S.day, daySec: S.settings.daySec, dayLeft: S.settings.daySec - dayT,
    nations: S.nations, provinces: S.provinces, invasion: S.invasion || null, minv: S.minv || null, tmTrip: S.tmTrip ? { name: S.tmTrip.name, from: S.tmTrip.from, to: S.tmTrip.to, until: S.tmTrip.until, by: S.tmTrip.by } : null, tmSnaps: (S.tmSnaps || []).map((x) => ({ d: x.day, l: x.label || '' })), timeSpeed: S.timeSpeed || 1, wars: S.wars, peaceOffers: S.peaceOffers, destroyed: S.destroyed, alliances: S.alliances || [], allyInvites: S.allyInvites || [], alien: Sim.alien(),
    orders: S.orders.filter((o) => o.status !== 'done' || (n && o.nid === n.id)).map((o) => (n && o.nid === n.id ? o : { id: o.id, nid: o.nid, vt: o.vt, count: o.alive, mission: '?', status: o.status })),
    players: Object.values(S.players).map((q) => ({ id: q.id, name: q.name, nation: q.nation, rank: q.rank, on: !!q.online, post: P.post(q) })),
    log: S.log.filter((e) => e.type === 'major' || e.nats.includes(p.nation)).slice(-150),
    me: Object.assign({}, p, { admin: canAdmin(p), airLimit: P.airLimit(p), canArmy: P.canArmy(p), coupChance: P.coupChance(p), revProvinces: P.revProvinces(p), rankName: P.rankName(p) }),
  };
}
const pushState = (p) => G.Net.send(p.id, stateFor(p));

function snapFor(p, lastTm) {
  const me = p._e;
  if (!me) return null;
  const cx = me.veh ? me.veh.x : me.x, cy = me.veh ? me.veh.y : me.y;
  const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
  const e = [];
  for (const h of RT.humans) {
    if (h.veh || (h.dead && !h.pid) || (h.dark && h !== me)) continue;
    if (Math.abs(h.x - cx) > 900 || Math.abs(h.y - cy) > 900) continue;
    const role = { player: 0, civ: 1, soldier: 2, bandit: 3, squad: 4 }[h.role];
    e.push(['h', h.id, r1(h.x), r1(h.y), r1(h.z), r2(h.yaw), r2(h.pitch), r2(h.hp / h.maxHp), h.fac === null ? -1 : h.fac, role, G.PERSONAL_WEAPONS.indexOf(h.weapon), (h.moving ? 1 : 0) | (h.chute ? 2 : 0) | (h.dead ? 4 : 0) | (h.hitT > 0 ? 8 : 0) | (h.shUp ? 16 : 0) | (h.stunT > RT.t ? 32 : 0) | (h.agFast ? 64 : 0) | (h.agDash > RT.t ? 128 : 0) | (h.reflectT > RT.t ? 256 : 0) | (h.odmOn ? 512 : 0) | (h.reeling ? 1024 : 0) | (h.burstT > RT.t ? 2048 : 0), h.name || (h.color !== undefined ? h.color : 0), h.sh ? h.sh.tier : -1, h.hook ? (() => { const A = RT.odmAnchorPos(h.hook); return A ? [r1(A.x), r1(A.y), r1(A.z)] : 0; })() : 0, h.odmOn === 'ap' ? 2 : h.odmOn ? 1 : 0]);
  }
  for (const v of RT.vehicles) {
    const air = v.d.kind !== 'ground' && v.d.kind !== 'ship';
    if (v.d.sub && v.z < -15 && v !== me.veh && v.fac !== p.nation && !(v.revealT > RT.t) && Math.hypot(v.x - cx, v.y - cy) > 700) continue;
    if (v.secret && v.fac !== p.nation && !(p.nation >= 0 && v.fac >= 0 && Sim.allied(v.fac, p.nation)) && Math.hypot(v.x - cx, v.y - cy) > 600) continue;
    if (v.driver && v.driver.dark && v !== me.veh) continue;
    const R = v.d.mother ? 45000 : v.minv === 'heart' || v.minv === 'core' ? 30000 : v.d.ancient ? 30000 : v.fortress || v.minv || v.d.war || v.sat !== undefined || v.d.giant ? 9000 : air ? 7000 : v.d.kind === 'ship' ? 7000 : 1300;
    if (Math.abs(v.x - cx) > R || Math.abs(v.y - cy) > R) continue;
    const q = v.q ? [r2(v.q.x * 100) / 100, r2(v.q.y * 100) / 100, r2(v.q.z * 100) / 100, r2(v.q.w * 100) / 100] : null;
    e.push(['v', v.id, v.vt, r1(v.x), r1(v.y), r1(v.z), r2(v.yaw), r2(v.pitch), r2(v.roll), r2(v.turret), r2(v.gunPitch), r2(v.hp / v.maxHp), v.fac === null ? -1 : v.fac, (v.driver ? 1 : 0) | (v.ai ? 2 : 0) | (v.flight ? 4 : 0) | (v.hitT > 0 ? 8 : 0) | (v.shieldOn || v.shUp ? 16 : 0) | (v.spinT > RT.t ? 32 : 0) | (v.eyeT > RT.t ? 64 : 0) | (v.meleeT > RT.t ? 128 : 0) | (v.meleeSlot === 1 ? 256 : 0) | (v.pend && Object.keys(v.pend).length ? 512 : 0) | (v.stCh ? 1024 | (RT.t - v.stCh >= 2.5 ? 2048 : 0) | (RT.t - v.stCh >= 6 ? 4096 : 0) : 0) | (v.meleeSlot === 2 ? 8192 : 0) | (v.stingT > RT.t ? 16384 : 0) | (v.stunT > RT.t ? 32768 : 0) | (v.reflectT > RT.t ? 65536 : 0) | (v.stingOutT > RT.t ? 131072 : 0) | (v.coreOpenT > RT.t ? 262144 : 0) | (v.eyeT > RT.t ? 64 : 0), r1(v.spd), v.color, q, v.driver && v.driver.name ? v.driver.name : v.flight ? '#' + v.flight + '-' + v.slot : '', v.d.ancient ? v.cpcSnap || 0 : v.d.war && v.pods ? v.pods.reduce((m, q, i) => m | (!q || q.dead || !q.podAtt ? 1 << i : 0), 0) : v.podAtt ? 1 : 0]);
  }
  const pr = [];
  for (const q of RT.projs) {
    const PR = q.kind === 'jugg' || q.sting || q.strategic || q.mnuke || (q.owner && q.owner.d && (q.owner.d.giant || q.owner.d.mother)) ? 16000 : q.kind === 'missile' || q.kind === 'sbeam' ? 5000 : 1600;
    if (Math.abs(q.x - cx) > PR || Math.abs(q.y - cy) > PR) continue;
    pr.push([q.id, ['bullet', 'rocket', 'shell', 'missile', 'bomb', 'laser', 'plasma', 'torpedo', 'energy', 'grav', 'jugg', 'sbeam', 'sting', 'spear'].indexOf(q.sting ? 'sting' : q.kind), r1(q.x), r1(q.y), r1(q.z), r1(q.vx), r1(q.vy), r1(q.vz), q.owner ? q.owner.id : 0]);
  }
  const BIGFX = { rb: 4000, mb: 15000, mbx: 15000, n: 30000, jx: 12000, hj: 6000, tb: 6000, bda: 6000, mcas: 40000, amx: 40000, emp: 8000, stf: 8000, jaw: 6000, claw: 6000, arc: 4000, dg: 4000, dk: 4000, dsm: 8000, eyeb: 12000, mbolt: 12000, mhorn: 8000, mhornx: 8000, mfield: 8000, mupper: 8000, mfort: 6000 };
  const fx = RT.fx.filter((f) => { const R = BIGFX[f.k] || 3000; return f.tm > lastTm && Math.abs(f.x - cx) < R && Math.abs(f.y - cy) < R; }).map((f) => [f.k, r1(f.x), r1(f.y), r1(f.z), f.r || f.vt || 0, f.yaw || f.id || 0]);
  const pk = RT.pickups.filter((k) => Math.abs(k.x - cx) < 300 && Math.abs(k.y - cy) < 300).map((k) => [k.id, r1(k.x), r1(k.y), r1(k.z)]);
  const v = me.veh;
  const meInfo = { e: me.id, dead: !!me.dead, hp: Math.round(me.hp), maxHp: Math.round(me.maxHp), w: me.weapon, mag: me.mag, rl: me.rl > 0, money: Math.floor(p.money), wanted: p.wanted, prot: me.protect > RT.t + 0.5 ? Math.ceil(me.protect - RT.t) : 0, air: !!me.air, hits: p._hits || 0, kills: p.kills, x: r1(me.x), y: r1(me.y), z: r1(me.z) };
  { const ms = v && v.d.mother ? v : me.aboard; if (ms && !ms.dead) { meInfo.ms = ms.id; meInfo.st = v === ms ? 'pilot' : me.station || ''; meInfo.crew = Object.assign({ pilot: ms.driver ? ms.driver.name || '?' : '' }, Object.fromEntries(Object.entries(ms.crew || {}).map(([r, c]) => [r, c.name || '?']))); meInfo.mw = ms.mag; meInfo.mrl = ms.weapons.map((w, i) => Math.ceil(Math.max(ms.rl[i], ms.cd[i] > 1 ? ms.cd[i] : 0))); meInfo.mch = ms.weapons.map((w, i) => (ms.pend && ms.pend[i] ? Math.max(0.1, Math.round((ms.pend[i].t - RT.t) * 10) / 10) : 0)); if (me.aboard) meInfo.ab = 1; } }
  if (me.passenger) meInfo.pas = 1;
  if (v && v.d.kind === 'ship' && !v.d.mother) { meInfo.son = RT.sonarContacts(v, p); if (v.d.sub) meInfo.mdep = v.d.maxDepth; meInfo.gnd = Math.round(G.World.ground(v.x, v.y)); }
  if (me.room) { const R = me.room; meInfo.room = { k: R.kind, key: R.key, x: r1(R.x), y: r1(R.y), z: r1(R.z), w: R.w, d: R.d, h: R.h, name: R.name, v: R.var || 0, own: R.fac === p.nation, base: R.baseId || 0, cid: R.cid }; }
  if (me.sh) meInfo.sh = [Math.round(me.sh.hp), RT.SHIELDS[me.sh.tier].hp, me.sh.tier, me.sh.brokeT > RT.t ? Math.ceil(me.sh.brokeT - RT.t) : 0];
  if (me.stunT > RT.t) meInfo.stun = 1;
  if (v && v.d.kind === 'mech') { meInfo.mech = 1; meInfo.skc = Object.fromEntries(Object.entries(v.d.skills || {}).map(([k0, sk]) => [k0, [sk, Math.max(0, Math.ceil(((v.skCd || {})[sk] || 0) - RT.t))]])); if (v.d.jugg) meInfo.smul = r2(v.spdMul || 1); if (v.sh) meInfo.sh = [Math.round(v.sh.hp), RT.SHIELDS[v.sh.tier].hp * 2, v.sh.tier, v.sh.brokeT > RT.t ? 1 : 0]; }
  if (G.S.invasion && G.S.invasion.active) meInfo.inv = Math.round((G.S.invasion.hp / G.S.invasion.maxHp) * 1000) / 10;
  { const M = G.S.minv; if (M && !M.down && me.z > 20000 && RT.amsIn(me.x, me.y)) meInfo.minv = { top: me.z >= G.AMS.z + G.AMS.H - 50 ? 1 : 0, off: RT.minvOff > RT.t ? Math.ceil(RT.minvOff - RT.t) : 0, k: Math.round(RT.minvProg(me.x) * 100), heart: M.heartHp ? Math.round(M.heartHp / G.VEHICLES.amheart.hp * 1000) / 10 : 100 }; }
  if (me.dark) meInfo.dark = { t: Math.round((RT.t - me.dark.t0) * 10) / 10, tx: me.dark.tx, ty: me.dark.ty, vis: p._darkVis && me.dark.vis ? p._darkVis : null };
  if (me.jamT > RT.t || (v && v.jamT > RT.t)) meInfo.jam = 1;
  if (v && v.d.war) meInfo.war = { ch: v.stCh ? Math.round((RT.t - v.stCh) * 10) / 10 : 0, cd: Math.max(0, Math.ceil(((v.stCd || 0) - RT.t) * 10) / 10) };
  if (p._gateCd > RT.t) meInfo.gcd = Math.ceil(p._gateCd - RT.t);
  if (me.odmOn && p.odm) { const O = p.odm, pr0 = G.S.provinces[G.World.provAt(me.x, me.y)]; meInfo.odm = { t: me.odmOn, gas: Math.round(O.gas), blade: Math.round(O.blade), spare: O.spare, ammo: O.ammo, mag: O.mag, spears: O.spears, w: p.odmW, hook: me.hook ? 1 : 0, spd: Math.round(me.odSpd || 0), city: me.z < 3000 && G.World.inCity(me.x, me.y, 2) && !(pr0 && pr0.owner >= 0 && RT.playerHostile(p, pr0.owner)) ? 1 : 0 }; }
  { const dv = RT.dsiOf(me); if (dv) { const R = G.dsiRect(dv.dsiSlot), re = RT.vehicles.find((o) => o.dsiReactor === dv && !o.dead); meInfo.dsi = { s: dv.dsiSlot, rhp: re ? Math.round((re.hp / re.maxHp) * 100) : 0, down: dv.dsiDownT > RT.t ? Math.ceil(dv.dsiDownT - RT.t) : 0, shp: Math.round((dv.hp / dv.maxHp) * 100), own: dv.fac === p.nation ? 1 : 0, gate: Math.round(Math.hypot(me.x - R.gate.x, me.y - R.gate.y)) }; if (dv.d.mad) { const M = G.madMaze(dv.dsiSlot), rr = Math.hypot(me.x - M.reactor.x, me.y - M.reactor.y), ci = Math.floor((me.x - R.x0) / M.c), cj = Math.floor((me.y - R.y0) / M.c); meInfo.dsi.mad = 1; meInfo.dsi.rd = rr < 700 ? Math.round(rr) : 0; meInfo.dsi.depth = M.dist[ci] && M.dist[ci][cj] >= 0 ? Math.round((M.dist[ci][cj] / M.maxD) * 100) : 0; meInfo.dsi.sleep = RT.vehicles.filter((o) => o.dsiOf === dv && o.sleep && !o.dead).length + RT.humans.filter((h0) => h0.dsiOf === dv && h0.sleep && !h0.dead).length; } } }
  { const jl = RT.jamLeft(p); if (jl) { meInfo.jam = 1; meInfo.jamT = jl; } }
  if (v && v.d.pod) meInfo.pod = { att: v.podAtt ? 1 : 0, m: v.podMode, i: v.podIdx, near: v.podOf && !v.podOf.dead ? Math.round(Math.hypot(v.x - v.podOf.x, v.y - v.podOf.y)) : -1 };
  if (v && v.d.war && v.pods) meInfo.pods = v.pods.map((q) => (!q || q.dead ? 'x' : q.podAtt ? (q.npcCrew || q.driver ? 'C' : 'A') : q.podMode));
  if (p._hj) meInfo.hj = Math.max(0, Math.ceil((p._hj.t - RT.t) * 10) / 10);
  if (v) Object.assign(meInfo, { v: v.id, vt: v.vt, vhp: Math.round(v.hp), vmax: v.maxHp, ws: v.weapons, vmag: v.mag, vrl: v.rl.map((x) => x > 0), thr: r2(v.thr), spd: r1(v.spd), agl: r1(v.z - G.World.surface(v.x, v.y)), fl: v.flight || 0 });
  const dp = RT.darkPortalSnap(cx, cy);
  if (v && v.d.mad) meInfo.anc = { mad: 1, rpm: v.rpm || 0, rush: v.rushT > RT.t ? Math.ceil(v.rushT - RT.t) : 0, rushCd: v.rushCd > RT.t ? Math.ceil(v.rushCd - RT.t) : 0, boltCd: v.boltCd > RT.t ? Math.ceil(v.boltCd - RT.t) : 0, rev: v.revT > RT.t ? Math.ceil(v.revT - RT.t) : 0, fort: v.fortT > RT.t ? Math.ceil(v.fortT - RT.t) : 0, field: v.fieldT > RT.t ? Math.ceil(v.fieldT - RT.t) : 0, gate: v.gateMode || 'reflect', sk: Object.keys(RT.MAD).map((k) => [k, Math.max(0, Math.ceil(((v.ancCd || {})[k] || 0) - RT.t))]), dome: v.domeT > RT.t ? 1 : 0 };
  else if (v && v.d.ancient) meInfo.anc = { cpc: v.cpc ? v.cpc.ph : 0, cpcCd: v.cpcCd > RT.t ? Math.ceil(v.cpcCd - RT.t) : 0, doom: v.doom ? 1 : 0, doomCd: v.doomCd > RT.t ? Math.ceil(v.doomCd - RT.t) : 0, dtCd: v.dtCd > RT.t ? Math.ceil(v.dtCd - RT.t) : 0, core: v.coreOpenT > RT.t ? Math.ceil(v.coreOpenT - RT.t) : 0, gate: v.gateMode || 'reflect', sk: Object.keys(RT.ANC).map((k) => [k, Math.max(0, Math.ceil(((v.ancCd || {})[k] || 0) - RT.t))]), dome: v.domeT > RT.t ? 1 : 0 };
  if (v && v.d.war) meInfo.wdark = { cd: v.darkCd > RT.t ? Math.ceil(v.darkCd - RT.t) : 0, open: RT.darkPortals.some((P0) => P0.v === v) ? 1 : 0, go: v.darkGo ? 1 : 0 };
  return { t: 's', tm: RT.t, e, p: pr, fx, k: pk, me: meInfo, dp };
}

// ------------------------------------------------------------ 행동 처리
const nearCity = (p, key, dist, ownOnly) => {
  const h = p._e;
  if (!h) return null;
  for (const c of G.World.cities) {
    if (ownOnly && G.S.provinces[c.id].owner !== p.nation) continue;
    if (Math.hypot(h.x - c[key].x, h.y - c[key].y) < dist) return c;
  }
  return null;
};
const leaderN = (p) => (P.isLeader(p) ? P.nation(p) : null);
const ACTS = {
  enter(p) {
    const h = p._e;
    if (!h || h.dead) return;
    if (h.aboard || (h.veh && h.veh.d.mother)) return RT.msUse(p);
    if (h.room) return RT.exitRoom(p);
    if (!h.veh) { // 데스스팅거 내부 출입 (등 코어 ↔ 동력로 구역)
      const inV = RT.dsiOf(h);
      if (inV) { const R = G.dsiRect(inV.dsiSlot); if (Math.hypot(h.x - R.gate.x, h.y - R.gate.y) < 90 && h.z < R.z + 60) return RT.dsiExit(p); return '서쪽 끝 입구(🌀)에서 E로 나갈 수 있습니다.'; }
      const st = RT.vehicles.find((v) => !v.dead && v.d.war && (() => { const c = G.warCore(v, v.d); return Math.hypot(c.x - h.x, c.y - h.y, c.z - h.z) < c.r + 30; })());
      if (st) return RT.dsiEnter(p, st);
    }
    if (h.veh && h.passenger) { const v0 = h.veh; RT.disembark(h, v0); G.Net.notify(p.id, v0.d.name + '에서 하차', 'info'); return; }
    if (!h.veh) { // 아군이 운전 중인 차량·함선에 승객으로 탑승
      const ally = RT.vehicles.find((v) => !v.dead && v.driver && v.driver !== h && !v.aboardMs && RT.seats(v) > RT.passengers(v).length && Math.hypot(v.x - h.x, v.y - h.y) - Math.max(v.d.L, v.d.W) / 2 < 5 && Math.abs(v.z - h.z) < 6 && (v.fac === p.nation && p.nation >= 0) && !RT.vehicles.some((o) => !o.dead && !o.driver && !o.ai && Math.hypot(o.x - h.x, o.y - h.y) - Math.max(o.d.L, o.d.W) / 2 < 4));
      if (ally) { RT.boardPassenger(h, ally); G.Net.notify(p.id, '🧍 ' + ally.d.name + '에 승객으로 탑승 (' + (ally.driver.name || '아군') + ' 운전) — E: 하차', 'good'); return; }
    }
    if (h.veh) return RT.exitVehicle(h.veh);
    let best = null, bd = 4;
    for (const v of RT.vehicles) { if (v.dead || v.driver || (v.ai && v.ai !== 'traffic')) continue; const hd = v.d.war ? G.warHead(v, v.d) : null; const d = hd ? Math.hypot(hd.x - h.x, hd.y - h.y) - 35 : Math.hypot(v.x - h.x, v.y - h.y) - Math.max(v.d.L, v.d.W) / 2; if (d < bd && Math.abs(v.z - h.z) < 4) { bd = d; best = v; } }
    if (!best) { // 데스스팅거 꼬리 쪽: 빈 꼬리 마디에 탑승
      const st = RT.vehicles.find((v) => !v.dead && v.d.war && (Math.hypot(v.x - Math.cos(v.yaw) * v.d.L * 0.3 - h.x, v.y - Math.sin(v.yaw) * v.d.L * 0.3 - h.y) < (v.d.ancient ? 260 : 110) || (v.d.ancient && Math.hypot(v.x + Math.cos(v.yaw) * v.d.L * 0.13 - h.x, v.y + Math.sin(v.yaw) * v.d.L * 0.13 - h.y) < 220)) && (v.fac === p.nation || (p.nation >= 0 && v.fac >= 0 && Sim.allied(v.fac, p.nation))));
      const q = st && RT.podsOf(st).filter((o) => o.podAtt && !o.driver).sort((a, b) => (a.npcCrew ? 1 : 0) - (b.npcCrew ? 1 : 0))[0];
      if (q) { if (q.npcCrew) RT.podLeave(q.npcCrew); RT.fxAdd({ k: 'tb', x: h.x, y: h.y, z: h.z, r: Math.max(50, q.z - h.z) }); RT.enterVehicle(h, q); G.Net.notify(p.id, q.d.fixed && st.d.mad ? '🦏 매드썬더 등 포좌 탑승 — 조준·사격' : q.d.fixed ? '🦖 데스사우러 ' + (q.podIdx < 3 ? '꼬리' : '코어 주변') + ' 포좌 탑승 — 조준·사격' : '🦂 꼬리 ' + (q.podIdx + 1) + '번 마디 탑승 — 조준·사격 가능 · [N] 분리 시 모드 · [Shift+N] 분리 출격', 'good'); return; }
    }
    if (best) RT.enterVehicle(h, best);
    else return RT.enterRoom(p);
  },
  reload(p) { const h = p._e; if (h && !h.veh && h.odmOn) return RT.odmAct(p, { op: 'reload' }); if (h && !h.veh) { const W0 = G.WEAPONS[h.weapon]; if (h.mag < W0.mag && h.rl <= 0) h.rl = W0.reload; } },
  weapon(p, a) { const i = +a.v; if (p.weapons[i] && p._e) { p.cur = i; p._e.weapon = p.weapons[i]; p._e.mag = Math.min(p._e.mag, G.WEAPONS[p.weapons[i]].mag); p._e.rl = G.WEAPONS[p.weapons[i]].reload * 0.5; } },
  hq(p) {
    const c = nearCity(p, 'hq', 45);
    if (!c) return '정부 청사 근처가 아닙니다.';
    const o = G.S.provinces[c.id].owner;
    const merc = o < 0 || p.nation !== o;
    p._offers = o >= 0 && RT.playerHostile(p, o) ? [] : P.genOffers(p, o, merc);
    G.Net.send(p.id, { t: 'hq', cid: c.id, offers: p._offers });
  },
  acceptM(p, a) { const m = (p._offers || [])[+a.v]; if (!m) return; const r = P.accept(p, m); if (!r) p._offers.splice(+a.v, 1); return r; },
  dropM(p, a) { p.missions.splice(+a.v, 1); },
  join(p, a) { if (!nearCity(p, 'hq', 45)) return '정부 청사에서 입대하세요.'; return P.join(p, +a.v); },
  leave(p) { P.leave(p); },
  found(p, a) { const c = nearCity(p, 'hq', 45); if (!c) return '시청 근처가 아닙니다.'; return P.found(p, c.id, a.name, a.gov); },
  duty(p, a) { if (G.DUTY[a.v]) p.duty = a.v; },
  runElection(p) { return P.runElection(p); },
  coup(p, a) { return P.coup(p, a.v); },
  rev(p, a) { return P.revAction(p, a.v); },
  revolution(p, a) { return P.revolution(p, a.name, a.gov); },
  heal(p) { if (!nearCity(p, 'hq', 50) && !nearCity(p, 'armory', 60, true)) return '청사/병기창 근처가 아닙니다.'; const h = p._e; h.hp = h.maxHp; h.mag = G.WEAPONS[h.weapon].mag; if (h.veh) h.veh.mag = h.veh.weapons.map((w) => G.WEAPONS[w].mag); },
  getW(p, a) {
    const n = P.nation(p);
    if (!n || !nearCity(p, 'armory', 60, true)) return '자국 병기창이 아닙니다.';
    const wr = G.WEAPON_RANK;
    if (!(a.v in wr) || !Sim.weaponAvail(n, a.v)) return '미개발 화기';
    if (n.leaderPid !== p.id && p.rank < wr[a.v]) return '계급 부족';
    if (!p.weapons.includes(a.v)) p.weapons.push(a.v);
    p.cur = p.weapons.indexOf(a.v);
  },
  reqV(p, a) {
    const n = P.nation(p), c = nearCity(p, 'armory', 60, true);
    const h = p._e;
    if (!n || !c) return '자국 병기창이 아닙니다.';
    if (h.veh) return '도보 상태에서만 출고할 수 있습니다.';
    const d = G.VEHICLES[a.v];
    if (!d || !d.units) return '장비 오류';
    if (d.mother) return '모선은 병기창의 모선 카드에서 출격하세요.';
    const u = d.units.find((k) => (n.stock[k] || 0) >= 1);
    if (!u) return '재고가 없습니다.';
    if (n.leaderPid !== p.id && p.rank < d.rank) return G.RANKS[d.rank].name + ' 이상만 사용할 수 있습니다.';
    n.stock[u] -= 1;
    let v;
    if (d.kind === 'ship' && d.grav) {
      v = RT.mkVehicle(a.v, c.armory.x, c.armory.y, 0, p.nation, a.lo, n);
      v.z = G.World.surface(v.x, v.y) + (d.giant ? 250 : 40);
    } else if (d.kind === 'ship') {
      if (!c.port) { n.stock[u] += 1; return '이 도시에는 항구가 없습니다.'; }
      v = RT.mkVehicle(a.v, c.port.x, c.port.y, c.port.yaw, p.nation, a.lo, n);
      v.depth = 0;
    } else if (d.kind === 'jet') {
      const rw = c.runway;
      v = RT.mkVehicle(a.v, rw.x, rw.y, rw.dir > 0 ? 0 : Math.PI, p.nation, a.lo, n);
      v.z = G.World.surface(rw.x, rw.y) + 1.6; RT.setEuler(v);
    } else {
      const pos = G.World.randomWalkable(c.armory.x, c.armory.y, 5, 40) || { x: c.armory.x + 10, y: c.armory.y };
      v = RT.mkVehicle(a.v, pos.x, pos.y, 0, p.nation, a.lo, n);
    }
    v.unit = u; v.keep = true;
    h.x = v.x; h.y = v.y;
    RT.enterVehicle(h, v);
  },
  buyW(p, a) {
    if (!nearCity(p, 'shop', 40)) return '암시장 근처가 아닙니다.';
    const W0 = G.WEAPONS[a.v];
    if (!W0 || !G.PERSONAL_WEAPONS.includes(a.v) || p.weapons.includes(a.v)) return;
    if (W0.tech && !Sim.alive().some((n) => n.techs[W0.tech])) return '아직 세상에 없는 무기';
    const pr = Math.round(W0.price * 1.5);
    if (p.money < pr) return '자금 부족';
    p.money -= pr; p.weapons.push(a.v); p.cur = p.weapons.length - 1;
  },
  buyBoat(p) {
    const c = nearCity(p, 'shop', 40);
    if (!c) return '암시장 근처가 아닙니다.';
    if (!c.port) return '이 도시에는 항구가 없습니다.';
    if (p.money < 1500) return '자금 부족';
    p.money -= 1500;
    const v = RT.mkVehicle('boat', c.port.x, c.port.y, c.port.yaw, null);
    v.keep = true;
    const h = p._e; h.x = v.x; h.y = v.y; RT.enterVehicle(h, v);
  },
  buyHeal(p) { if (!nearCity(p, 'shop', 40)) return '암시장 근처가 아닙니다.'; if (p.money < 200) return '자금 부족'; p.money -= 200; p._e.hp = p._e.maxHp; },
  buyCar(p) {
    if (!nearCity(p, 'shop', 40)) return '암시장 근처가 아닙니다.';
    if (p.money < 800) return '자금 부족';
    p.money -= 800;
    const r = G.World.randomRoad(p._e.x, p._e.y, 5, 60) || { x: p._e.x + 5, y: p._e.y };
    RT.mkVehicle('car', r.x, r.y, 0, null).keep = true;
  },
  // 지도자
  tax(p, a) { const n = leaderN(p); if (n) n.policy.tax = G.clamp(+a.v || 0, 0, 0.6); },
  budget(p, a) { const n = leaderN(p); if (n && a.k in n.policy.budget) n.policy.budget[a.k] = G.clamp(Math.round(+a.v || 0), 0, 80); },
  pol(p, a) {
    const n = leaderN(p);
    const allowed = { conscription: G.CONSCRIPT, stance: G.STANCES, focus: G.FOCUS, doctrine: G.DOCTRINES, nukePolicy: G.NUKE_POLICY };
    if (!n || !allowed[a.k] || !allowed[a.k][a.v]) return;
    n.policy[a.k] = a.v;
    if (a.k === 'doctrine' || a.k === 'nukePolicy') Sim.autoProd(n);
  },
  auto(p, a) { const n = leaderN(p); if (n && ['autoResearch', 'autoProduction', 'autoDiplomacy', 'autoAir'].includes(a.k)) n.policy[a.k] = !!a.v; },
  tech(p, a) {
    const n = leaderN(p);
    if (!n || !G.TECH[a.v] || n.techs[a.v]) return;
    const i = n.rq.indexOf(a.v);
    if (i >= 0) { n.rq.splice(i, 1); return; }
    const add = (t) => { if (n.techs[t] || n.rq.includes(t)) return; G.TECH[t].req.forEach(add); n.rq.push(t); };
    add(a.v);
  },
  unq(p, a) { const n = leaderN(p); if (n) n.rq = n.rq.filter((t) => t !== a.v); },
  pw(p, a) { const n = leaderN(p); if (n && G.UNITS[a.u]) n.prodW[a.u] = G.clamp(Math.round(((n.prodW[a.u] || 0) + (+a.d || 0)) * 10) / 10, 0, 20); },
  changeGov(p, a) { const n = leaderN(p); if (n) P.leaderAct.gov(p, n, a.v); },
  withdraw(p, a) { const n = leaderN(p); if (n) P.leaderAct.withdraw(p, n, a.v); },
  deposit(p, a) { const n = leaderN(p); if (n) P.leaderAct.deposit(p, n, a.v); },
  war(p, a) { const n = leaderN(p); return n ? P.leaderAct.war(p, n, a.v) : '권한 없음'; },
  peace(p, a) { const n = leaderN(p); return n ? P.leaderAct.peace(p, n, a.v) : '권한 없음'; },
  acceptPeace(p, a) { const n = leaderN(p); if (n) P.leaderAct.acceptPeace(p, n, a.v); },
  gift(p, a) { const n = leaderN(p); return n ? P.leaderAct.gift(p, n, a.v) : '권한 없음'; },
  annex(p, a) { const n = leaderN(p); return n ? P.leaderAct.annex(p, n, +a.v) : '권한 없음'; },
  nuke(p, a) { const n = leaderN(p); return n ? P.leaderAct.nuke(p, n, +a.v) : '권한 없음'; },
  allyCreate(p, a) { const n = leaderN(p); if (!n) return '국가 원수만 가능합니다.'; return Sim.createAlliance(n, a.name); },
  allyInvite(p, a) {
    const n = leaderN(p), t = G.S.nations[+a.v], al = n && Sim.allianceOf(n.id);
    if (!al) return '먼저 연합을 창설하세요.';
    if (!t || t.dead) return '대상 오류';
    if (al.members.length >= 6) return '연합은 최대 6개국입니다.';
    if (t.leaderPid) { (G.S.allyInvites = G.S.allyInvites || []).push({ al: al.id, to: t.id, day: G.S.day }); G.Net.notify(t.leaderPid, '🤝 ' + al.name + '에서 가입 초대가 왔습니다. (외교 탭)', 'major'); return '상대국 지도자에게 초대를 보냈습니다.'; }
    if (!Sim.wouldJoin(t, al) && Math.random() > 0.25) return t.name + '이(가) 가입을 거절했습니다. (관계를 개선하거나 공동의 적이 필요)';
    return Sim.joinAlliance(t, al);
  },
  allyAccept(p, a) { const n = leaderN(p), inv = (G.S.allyInvites || []).find((x) => x.al === +a.v && n && x.to === n.id), al = Sim.alliances().find((x) => x.id === +a.v); if (!n || !inv || !al) return '초대가 없습니다.'; G.S.allyInvites = G.S.allyInvites.filter((x) => x !== inv); return Sim.joinAlliance(n, al); },
  allyLeave(p) { const n = leaderN(p); if (!n) return '국가 원수만 가능합니다.'; Sim.leaveAlliance(n); },
  allyCall(p, a) { const n = leaderN(p), al = n && Sim.allianceOf(n.id), e = G.S.nations[+a.v]; if (!al || !e) return '오류'; let k = 0; for (const m of al.members) { const x = Sim.N(m); if (m !== n.id && !Sim.atWar(m, e.id) && !x.leaderPid) { Sim.declareWar(x, e, '(' + al.name + ' 참전 요청)', true); k++; } } return k ? null : '참전할 수 있는 동맹국이 없습니다.'; },
  expedition(p) { const n = leaderN(p); if (!n) return '국가 원수만 가능합니다.'; if (!n.techs.spc_xeno) return '우주 개발 → 외계 문명 접촉 기술이 필요합니다.'; if (Sim.alien().fallen) return '외계 제국은 이미 몰락했습니다.'; n.expedition = !n.expedition; Sim.log(n.expedition ? '🚀 ' + n.name + '이(가) ' + Sim.alien().name + '에 대한 우주 원정을 개시했습니다!' : '🛰 ' + n.name + '이(가) 우주 원정을 중단했습니다.', 'major', Sim.alive().map((x) => x.id)); },
  strike(p, a) { const n = leaderN(p), pr = G.S.provinces[+a.v]; if (!n) return '권한 없음'; if (!pr || !Sim.atWar(n.id, pr.owner)) return '전쟁 중인 국가의 지역만 타격할 수 있습니다.'; return Sim.missileStrike(n, pr, a.u); },
  sat(p, a) { return RT.satAct(p, a); },
  crewUp(p) { return RT.crewUp(p); },
  enterRoom(p) { return RT.enterRoom(p); },
  roomUse(p, a) { return RT.roomUse(p, a); },
  baseBuild(p, a) {
    const n = P.nation(p);
    if (!n || n.leaderPid !== p.id) return '국가 원수만 기지를 건설할 수 있습니다.';
    const e = Sim.buildBase(n, a.type, +a.x, +a.y, { secret: !!a.secret, name: a.name ? String(a.name).slice(0, 24) : null });
    if (!e) G.Net.notify(p.id, G.BASE_TYPES[a.type].icon + ' ' + G.BASE_TYPES[a.type].name + ' 건설 완료!', 'good');
    return e;
  },
  baseDemolish(p, a) {
    const n = P.nation(p);
    if (!n || n.leaderPid !== p.id) return '국가 원수만 가능합니다.';
    const b = Sim.bases(n).find((q) => q.id === +a.v); if (!b) return;
    n.bases = n.bases.filter((q) => q !== b); RT.vehicles.forEach((v) => { if (v.baseId === b.id) v.dead = true; });
    G.Net.notify(p.id, b.name + ' 철거', 'info');
  },
  baseSecret(p, a) {
    const n = P.nation(p);
    if (!n || n.leaderPid !== p.id) return '국가 원수만 가능합니다.';
    if (!n.techs.bas_secret) return '비밀 기지 기술이 필요합니다.';
    const b = Sim.bases(n).find((q) => q.id === +a.v); if (!b) return;
    b.secret = !b.secret; RT.vehicles.forEach((v) => { if (v.baseId === b.id) v.secret = b.secret; });
  },
  sonar(p) { return RT.sonarAct(p); },
  transit(p, a) { return RT.transit(p, a); },
  transitList(p, a) { const h = p._e; if (!h) return; const from = G.World.cities.find((c) => Math.hypot(h.x - c.stations[a.mode].x, h.y - c.stations[a.mode].y) < 30); if (!from) return '정류장/역 근처가 아닙니다.'; G.Net.send(p.id, { t: 'transit', mode: a.mode, cid: from.id, list: RT.transitDests(p, a.mode, from) }); },
  gov(p, a) { return RT.govAct(p, a); },
  // 인베이전 상태 전달
  hjump(p, a) { return RT.hyperJump(p, +a.x, +a.y); },
  pod(p, a) { return RT.podAct(p, a); },
  odm(p, a) { return RT.odmAct(p, a); },
  warDark(p, a) { return RT.warDark(p, a); },
  cpcRemote(p, a) { return RT.cpcRemote(p, a); },
  anc(p, a) { return RT.ancSkill(p, a); },
  warGate(p) { return RT.warGateMode(p); },
  minvEnter(p) { return RT.minvEnter(p); },
  minvExit(p) { const h = p._e; if (!h || !(h.z > 20000)) return '외계 마더쉽에 있지 않습니다.'; if (h.aboard || (h.veh && h.veh.d.mother)) return '모선에 탑승 중입니다 — 모선은 격침 후 자동 귀환합니다.'; RT.minvExit(p); },
  minvCall(p) { return RT.minvCall(p); },
  dark(p, a) { return RT.darkEnter(p, a.x, a.y); },
  darkGate(p) { return RT.darkGate(p); },
  tmTravel(p, a) { const r = RT.tmTravel(p, a.i); if (!r) Object.values(G.S.players).forEach((q) => q.online && pushState(q)); return r; },
  tmReturn(p) { const r = RT.tmReturn(p); if (!r) Object.values(G.S.players).forEach((q) => q.online && pushState(q)); return r; },
  tmSpeed(p, a) { const r = RT.tmSpeed(p, a.k); if (!r) pushState(p); return r; },
  tmResearch(p) { const r = RT.tmResearch(p); if (!r) pushState(p); return r; },
  emergency(p) { return RT.emergency(p); },
  msUse(p) { return RT.msUse(p); },
  msDeploy(p) {
    const n = P.nation(p), h = p._e;
    if (!n || !h) return '소속 국가가 없습니다.';
    if (n.leaderPid !== p.id && p.rank < 15) return '국가 원수 또는 ' + G.RANKS[15].name + ' 이상만 모선을 출격시킬 수 있습니다.';
    if (n.mother) return '모선은 이미 출격해 있습니다. (탑승 버튼으로 승선)';
    if ((n.stock.u_mothership || 0) < 1) return '모선이 없습니다. (미래 과학 → 모선 연구 후 생산)';
    n.stock.u_mothership -= 1;
    n.mother = { x: Math.round(h.x), y: Math.round(h.y), yaw: 0, alt: 1000 };
    RT.motherTick();
    Sim.log('🛸 ' + n.name + '의 모선이 출격했습니다! 하늘이 가려집니다.', 'major', Sim.alive().map((x) => x.id));
    return null;
  },
  msBoard(p, a) {
    const n = P.nation(p), h = p._e;
    if (!n || !h || h.dead) return;
    const v = RT.msOf(n.id);
    if (!v) return '출격한 모선이 없습니다.';
    RT.msBoard(p, v, h);
    if (a && a.seat === 'pilot') { h.lx = RT.MS.stations.pilot[0] - 3; h.ly = 0; const w = RT.msToWorld(v, h.lx, h.ly); h.x = w.x; h.y = w.y; return RT.msUse(p); }
    return null;
  },
  orbit(p, a) {
    const n = P.nation(p), c = nearCity(p, 'armory', 60, true), h = p._e;
    if (!n || !c) return '자국 병기창에서만 궤도 발사할 수 있습니다.';
    if (h.veh) return '도보 상태에서만 가능합니다.';
    const F = RT.fortressState();
    if (!F) return '외계 제국은 이미 몰락했습니다.';
    if (F.down) return '궤도 요새가 파괴되어 재건 중입니다. (' + (30 - (G.S.day - F.downDay)) + '일 후)';
    if (!n.techs.spc_xeno) return '우주 개발 → 외계 문명 접촉 기술이 필요합니다.';
    const d = G.VEHICLES.spacefighter;
    if (n.leaderPid !== p.id && p.rank < d.rank) return G.RANKS[d.rank].name + ' 이상만 사용할 수 있습니다.';
    if ((n.stock.u_spacefighter || 0) < 1) return '우주 전투기 재고가 없습니다. (생산 필요)';
    n.stock.u_spacefighter -= 1;
    const ang = Math.random() * 6.28;
    const v = RT.mkVehicle('spacefighter', F.x + Math.cos(ang) * 3500, F.y + Math.sin(ang) * 3500, ang + Math.PI, p.nation, a.lo, n);
    v.z = F.z - 300; v.spd = 320; v.thr = 0.7; RT.setEuler(v);
    v.unit = 'u_spacefighter'; v.keep = true;
    h.x = v.x; h.y = v.y; h.z = v.z;
    RT.enterVehicle(h, v);
    G.Net.notify(p.id, '🚀 궤도 발사! 외계 궤도 요새가 전방에 있습니다. 갑판에 착륙(속도 줄이고 F)하거나 포탑·코어를 공격하세요.', 'major');
  },
  jugg(p, a) { const n = leaderN(p), pr = G.S.provinces[+a.v]; if (!n) return '권한 없음'; if (!pr || !Sim.atWar(n.id, pr.owner)) return '전쟁 중인 국가의 지역만 타격할 수 있습니다.'; if ((n.stock.u_juggernaut || 0) < 1) return '저거넛 캐논이 없습니다. (테크: 저거넛 캐논 → 생산)'; pr._jugg = true; Sim.nuke(n, pr); return null; },
  appoint(p, a) { return P.appoint(p, a.post, a.v); },
  // 작전 지휘
  airOrder(p, a) { const n = P.nation(p); if (!n) return '소속 국가가 없습니다.'; return Cmd.create(p, n, a, false); },
  flightCmd(p, a) { return Cmd.command(p, a.oid, a.v); },
  joinFlight(p, a) { return Cmd.join(p, a.oid); },
  frontPri(p, a) { const n = P.nation(p); if (!n || !P.canArmy(p)) return '지상군 지휘권이 없습니다. (준장 이상 또는 육군참모총장·국방장관)'; n.frontPri[+a.prov] = G.clamp(+a.v || 1, 0.2, 3); Sim.log('🎖 ' + p.name + ': ' + G.S.provinces[+a.prov].name + ' 전선 우선순위 ' + n.frontPri[+a.prov], 'politics', [n.id]); },
  posture(p, a) { const n = P.nation(p); if (!n || !P.canArmy(p)) return '지상군 지휘권이 없습니다.'; if (!['attack', 'hold', 'normal'].includes(a.v)) return; if (a.v === 'normal') delete n.frontPosture[+a.prov]; else n.frontPosture[+a.prov] = a.v; Sim.log('🎖 ' + p.name + ': ' + G.S.provinces[+a.prov].name + ' 전선 태세 → ' + ({ attack: '총공세', hold: '방어 고수', normal: '일반' }[a.v]), 'politics', [n.id]); },
};
const canAdmin = (p) => !!(host.debug || host.adminAll || p.admin);
// 테스트용 관리자 명령
ACTS.admin = function (p, a) {
  if (!canAdmin(p)) return '관리자 권한이 없습니다.';
  const h = p._e, n = P.nation(p), v = a.v;
  const say = (m) => G.Net.notify(p.id, '🛠 ' + m, 'info');
  switch (a.op) {
    case 'money': p.money += +v || 0; if (n && n.leaderPid === p.id) n.treasury += +v || 0; return say('자금 ' + G.money(+v) + (n && n.leaderPid === p.id ? ' (국고에도 지급)' : ''));
    case 'rank': p.rank = G.clamp(+v, 0, 17); p.merit = G.RANKS[p.rank].merit; return say('계급 → ' + G.RANKS[p.rank].name);
    case 'god': p.god = !p.god; return say('무적 ' + (p.god ? '켜짐' : '꺼짐'));
    case 'heal': if (h) { h.hp = h.maxHp; if (h.veh) { h.veh.hp = h.veh.maxHp; h.veh.mag = h.veh.weapons.map((w) => G.WEAPONS[w].mag); } } return say('치료·보급');
    case 'weapons': if (n) G.PERSONAL_WEAPONS.forEach((w) => { if (!p.weapons.includes(w)) p.weapons.push(w); }); else p.weapons = G.PERSONAL_WEAPONS.slice(); return say('모든 화기 지급');
    case 'tech': {
      if (!n) return '소속 국가가 없습니다.';
      const list = v === 'all' ? G.TECHS : v === 'nofut' ? G.TECHS.filter((t) => t.br !== 'fut') : G.TECH[v] ? [G.TECH[v]] : [];
      const addReq = (t) => { if (n.techs[t.id]) return; t.req.forEach((r) => addReq(G.TECH[r])); n.techs[t.id] = true; };
      list.forEach(addReq); n._eff = null; Sim.autoProd(n); Sim.updateDev();
      return say('기술 해금: ' + (v === 'all' ? '전체' : v === 'nofut' ? '현대까지' : G.TECH[v] ? G.TECH[v].name : '?'));
    }
    case 'stock': if (!n || !G.UNITS[a.u]) return '국가/부대 오류'; n.stock[a.u] = (n.stock[a.u] || 0) + (+v || 1); return say(G.UNITS[a.u].name + ' +' + (+v || 1));
    case 'spawn': {
      const d = G.VEHICLES[v];
      if (!d || !h) return '장비 오류';
      if (h.veh) RT.exitVehicle(h.veh, true);
      let x = h.x + Math.cos(h.yaw) * 12, y = h.y + Math.sin(h.yaw) * 12;
      if (d.kind === 'ship' && d.grav) { x = h.x; y = h.y; }
      else if (d.kind === 'ship') { const w = G.World.isWater(h.x, h.y) ? { x: h.x, y: h.y } : G.World.randomWater(h.x, h.y, 50, 4000); if (!w) return '근처에 바다가 없습니다.'; x = w.x; y = w.y; }
      const veh = RT.mkVehicle(v, x, y, h.yaw, p.nation, a.lo || 'aa', n);
      veh.keep = true;
      if (h.z > 20000) { const fz = RT.floorAt(x, y, h.z); veh.z = fz + (d.kind === 'jet' ? 300 : d.grav ? 60 : d.hover ? 10 : 0); if (d.kind === 'jet') { veh.spd = d.speed * 0.6; veh.thr = 0.7; RT.setEuler(veh); } h.x = veh.x; h.y = veh.y; RT.enterVehicle(h, veh); return say(d.name + ' 소환'); }
      if (d.kind === 'jet') { veh.z = G.World.surface(x, y) + 500; veh.spd = d.speed * 0.6; veh.thr = 0.7; RT.setEuler(veh); }
      if (d.kind === 'heli') veh.z = G.World.surface(x, y) + 2;
      if (d.grav) veh.z = G.World.surface(x, y) + (d.giant ? 250 : 40);
      h.x = veh.x; h.y = veh.y;
      RT.enterVehicle(h, veh);
      return say(d.name + ' 소환');
    }
    case 'tp': {
      if (!h) return;
      let x = +a.x, y = +a.y;
      if (a.city !== undefined) { const c = G.World.cities[+a.city]; x = c.hq.x + 25; y = c.hq.y + 25; }
      if (h.veh && h.veh.d.kind !== 'jet' && h.veh.d.kind !== 'heli') RT.exitVehicle(h.veh, true);
      const pos = G.World.collides(x, y, 0.5) ? G.World.randomWalkable(x, y, 1, 300) || { x, y } : { x, y };
      const tgt = h.veh || h;
      tgt.x = pos.x; tgt.y = pos.y;
      if (!h.veh) h.z = G.World.ground(pos.x, pos.y);
      else if (h.veh.d.kind === 'jet' || h.veh.d.kind === 'heli') h.veh.z = Math.max(h.veh.z, G.World.surface(pos.x, pos.y) + 300);
      return say('순간이동');
    }
    case 'join': { const t = G.S.nations[+v]; if (!t || t.dead) return '국가 오류'; if (p.nation >= 0 && p.nation !== t.id) { if (P.isLeader(p)) P.loseLeadership(P.nation(p), '관리자 이동'); P.leave(p, true); } p.wanted = {}; p.betrayed = []; if (p.nation !== t.id) P.join(p, t.id); return say(t.name + ' 소속'); }
    case 'leader': if (!n) return '소속 국가가 없습니다.'; P.becomeLeader(n, p.id, '(관리자)'); return;
    case 'war': { const t = G.S.nations[+v]; if (!n || !t || t === n) return '대상 오류'; Sim.declareWar(n, t, '(관리자)'); return; }
    case 'peace': { const w = G.S.wars.find((x) => n && ((x.a === n.id && x.b === +v) || (x.b === n.id && x.a === +v))); if (w) Sim.makePeace(w, '(관리자)'); return; }
    case 'unwanted': p.wanted = {}; return say('수배 해제');
    case 'mother': { if (!n) return '국가 없음'; n.techs.fut_mothership = true; n.techs.fut_hyperjump = true; if (!n.mother) n.mother = { x: Math.round(h.x), y: Math.round(h.y), yaw: 0, alt: 800 }; RT.motherTick(); RT.msBoard(p, RT.msOf(n.id), h); return say('모선 출격 + 탑승'); }
    case 'invasion': { if (v === 'win') { Sim.invasionStart(); Sim.invasionEnd(n ? n.id : -1, p.name); return say('플래닛 인베이전 격퇴 처리 (메카 해금)'); } return Sim.invasionStart('(관리자)') ? say('플래닛 인베이전 시작') : '이미 진행 중이거나 격퇴됨'; }
    case 'minv': {
      if (!Sim.invasionWon()) { Sim.invasionStart(); Sim.invasionEnd(n ? n.id : -1, p.name); }
      const M = RT.minvState(); if (M.down) { M.down = false; M.heartHp = 0; RT.minvOff = 0; }
      if (v === 'core' || v === 'top') { const K = G.amsKeys(), A = G.AMS, e = h.veh || h; p._minvRet = p._minvRet || { x: e.x, y: e.y, z: e.z }; e.x = K.core.x - (v === 'top' ? 3000 : 1400); e.y = K.core.y; e.z = v === 'top' ? A.z + A.H + (h.veh && h.veh.d.kind === 'jet' ? 300 : 2) : A.z + (h.veh && h.veh.d.kind === 'jet' ? 300 : h.veh && h.veh.d.hover ? 10 : 0); if (h.veh && h.veh.q) RT.setEuler(h.veh); h.x = e.x; h.y = e.y; h.z = e.z; h.air = false; h.protect = RT.t + 6; return say(v === 'top' ? '외계 마더쉽 외피 위로 이동' : '외계 마더쉽 코어 앞으로 이동'); }
      if (v === 'off') { const c = RT.vehicles.find((x) => x.minv === 'core'); if (c) { RT._dmgCtx = { jugg: true }; RT.minvGate(c, 1, h); RT._dmgCtx = null; return say('코어 정지 처리'); } return '코어 없음 (마더쉽 안에서 사용)'; }
      if (v === 'win') { RT.minvVictory(p); return say('외계 마더쉽 격침 처리'); }
      return RT.minvEnter(p) || say('외계 마더쉽 진입');
    }
    case 'dd': { if (!n) return '국가 없음'; n.minvWon = true; ['fut_msup', 'dd_dark', 'dd_time', 'wm_frame', 'wm_stinger', 'wm_saurer', 'wm_mad'].forEach((t) => { const addReq = (x) => { if (n.techs[x]) return; G.TECH[x].req.forEach(addReq); n.techs[x] = true; }; addReq(t); }); n._eff = null; n.stock.u_dstinger = (n.stock.u_dstinger || 0) + 2; Sim.autoProd(n); return say('마더쉽 인베이드 클리어 + 다크 디멘션·타임머신·데스스팅거 해금'); }
    case 'odm': { if (!n) return '국가 없음'; ['inf_odm', 'inf_odmap', 'inf_tspear'].forEach((t) => { const add = (x) => { if (n.techs[x]) return; G.TECH[x].req.forEach(add); n.techs[x] = true; }; add(t); }); n._eff = null; p.odm = null; return say('입체기동장치·대인 입체기동장치·뇌창 해금 (G: 장착)'); }
    case 'dsi': { if (h.veh) RT.exitVehicle(h.veh, true); const st = RT.vehicles.filter((x) => !x.dead && x.d.war).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0]; if (!st) return '근처에 데스스팅거가 없습니다.'; return RT.dsiEnter(p, st) || say('데스스팅거 내부 진입'); }
    case 'snap': { G.S.tmSnaps = G.S.tmSnaps || []; G.S.tmSnaps.push(RT.tmSnapshot()); return say('타임머신 기록 저장 (D+' + G.S.day + ')'); }
    case 'fort': { const F = RT.fortressState(); if (!F) return say('외계 제국 없음'); if (F.down) { F.down = false; F.turrets = 10; F.core = true; } if (h.veh) RT.exitVehicle(h.veh); h.x = F.x + 200; h.y = F.y; h.z = F.z + G.FORTRESS.deck; h.air = false; h.protect = RT.t + 8; return say('궤도 요새 갑판으로 이동'); }
    case 'alien': { const A = Sim.alien(); A.hp = 1; if (n) { n.techs.spc_xeno = true; n.expedition = true; n.stock.u_spacecruiser = (n.stock.u_spacecruiser || 0) + 5; } Sim.space(); return say('외계 제국 몰락 처리'); }
    case 'ufo': { if (!h) return; const a = Math.random() * 6.28, u = RT.mkVehicle('ufo', h.x + Math.cos(a) * 900, h.y + Math.sin(a) * 900, a + Math.PI, -7, 'aa', null); u.ai = 'mil'; u.z = G.World.surface(u.x, u.y) + 300; u.spd = 200; u.objective = { x: h.x, y: h.y }; RT.setEuler(u); return say('외계 전투정 소환'); }
    case 'days': { const k = G.clamp(+v || 1, 1, 500); for (let i = 0; i < k; i++) Sim.day(false); return say(k + '일 진행 (D+' + G.S.day + ')'); }
    case 'daySec': G.S.settings.daySec = G.clamp(+v || 60, 5, 3600); return say('하루 길이 ' + G.S.settings.daySec + '초');
    case 'enemy': {
      if (!h) return;
      const foe = G.S.nations.find((x) => !x.dead && n && Sim.atWar(n.id, x.id)) || G.S.nations.find((x) => !x.dead && x.id !== p.nation);
      if (!foe) return '적국 없음';
      if (n && !Sim.atWar(n.id, foe.id)) Sim.declareWar(n, foe, '(관리자 테스트)');
      if (v === 'tank') { const vt = RT.pickMilVehicle(foe, false) || 'tank'; const pos = G.World.randomWalkable(h.x, h.y, 150, 300); if (pos) RT.spawnMilVehicle(foe, vt, pos.x, pos.y, { objective: { x: h.x, y: h.y } }); }
      else if (v === 'ship') { const pos = G.World.randomWater(h.x, h.y, 1500, 3500); if (!pos) return '근처에 바다가 없습니다.'; RT.spawnMilVehicle(foe, G.pick(['patrol', 'destroyer']), pos.x, pos.y, { objective: { x: h.x, y: h.y } }); }
      else for (let i = 0; i < 6; i++) { const pos = G.World.randomWalkable(h.x, h.y, 60, 160); if (pos) RT.spawnSoldier(foe, pos.x, pos.y, { front: true, objective: { x: h.x, y: h.y }, hunter: h }); }
      return say(foe.name + ' 병력 소환 (' + (v || '보병') + ')');
    }
  }
  return '알 수 없는 명령';
};
ACTS.dbg = function (p, a) {
  if (!host.debug) return '디버그 비활성';
  const h = p._e;
  if (a.x !== undefined && h) { if (h.veh) RT.exitVehicle(h.veh, true); h.x = +a.x; h.y = +a.y; h.z = G.World.ground(h.x, h.y); }
  if (a.setNation !== undefined) { p.nation = +a.setNation; }
  if (a.rank !== undefined) { p.rank = +a.rank; p.merit = G.RANKS[p.rank].merit; }
  if (a.money) p.money += +a.money;
  const n = P.nation(p);
  if (n && a.stock) { for (const k in a.stock) n.stock[k] = (n.stock[k] || 0) + +a.stock[k]; }
  if (n && a.techs) { a.techs.forEach((t) => (n.techs[t] = true)); n._eff = null; }
  if (a.war !== undefined && n) Sim.declareWar(n, G.S.nations[+a.war], 'debug');
  if (a.estock) { const t = G.S.nations[+a.estock.n]; for (const k in a.estock.s) t.stock[k] = (t.stock[k] || 0) + a.estock.s[k]; for (const k of a.estock.techs || []) t.techs[k] = true; t._eff = null; }
  if (a.leader && n) P.becomeLeader(n, p.id, 'debug');
};

function onMessage(ws, msg) {
  let m;
  try { m = JSON.parse(msg); } catch (e) { return; }
  if (m.t === 'login') return login(ws, m);
  const p = ws.pid && G.S.players[ws.pid];
  if (!p) return;
  if (m.t === 'in') { p.input = m; return; }
  if (m.t === 'chat') { const text = String(m.msg || '').slice(0, 200).trim(); if (text) chat({ from: p.name, msg: text, ch: m.ch === 'nation' && p.nation >= 0 ? 'nation' : 'all', nation: p.nation }); return; }
  if (m.t === 'state') return pushState(p);
  if (m.t === 'act') {
    const f = ACTS[m.a];
    if (!f) return;
    let r;
    try { r = f(p, m); } catch (e) { console.error('act error', m.a, e); r = '오류'; }
    if (r) send(ws, { t: 'toast', msg: r, type: 'bad' });
    pushState(p);
  }
}

// 통신 교란: 호출·순간이동 계열 행동 차단
for (const k of ['emergency', 'sat', 'hjump', 'msBoard', 'msDeploy', 'minvCall', 'dark', 'transit', 'crewUp']) {
  const f0 = ACTS[k]; if (!f0) continue;
  ACTS[k] = (p, a) => { const j = RT.jamLeft(p); if (j) return '📡 통신 교란 중 — 호출·순간이동 불가 (' + j + '초)'; return f0(p, a); };
}
{ const f0 = ACTS.roomUse; if (f0) ACTS.roomUse = (p, a) => { const j = RT.jamLeft(p); if (j && a && a.v === 'recall') return '📡 통신 교란 중 — 모선 호출 불가 (' + j + '초)'; return f0(p, a); }; }
function hashPw(pw, salt) { return host.hash(String(pw), salt); }
function login(ws, m) {
  const name = String(m.name || '').trim().slice(0, 16), pw = String(m.pass || '');
  if (name.length < 2 || pw.length < 4) return send(ws, { t: 'loginErr', msg: '이름 2자 이상, 비밀번호 4자 이상' });
  let acc = accounts[name];
  if (m.mode === 'register') {
    if (acc) return send(ws, { t: 'loginErr', msg: '이미 존재하는 이름입니다.' });
    const salt = host.randHex(16);
    const pid = 'p' + host.randHex(6);
    acc = accounts[name] = { salt, hash: hashPw(pw, salt), pid };
    const p = (G.S.players[pid] = P.create(pid, name));
    let c;
    if (m.start === 'join') {
      const n = G.pick(Sim.alive());
      c = G.World.cities[n.capital];
      P.join(p, n.id);
      p.weapons = ['pistol', 'rifle']; p.cur = 1;
    } else {
      const neutral = G.S.provinces.filter((q) => q.owner === -1);
      c = G.World.cities[(neutral.length ? G.pick(neutral) : G.pick(G.S.provinces)).id];
    }
    p.x = c.hq.x + 25; p.y = c.hq.y + 25;
    save();
  } else {
    if (!acc || hashPw(pw, acc.salt) !== acc.hash) return send(ws, { t: 'loginErr', msg: '이름 또는 비밀번호가 틀립니다.' });
  }
  const p = G.S.players[acc.pid];
  p.admin = (host.admins || []).includes(name);
  const old = clients.get(p.id);
  if (old && old !== ws) { send(old, { t: 'kicked' }); old.close(); }
  ws.pid = p.id;
  clients.set(p.id, ws);
  p.online = true;
  if (!p._e) RT.spawnPlayer(p, p.x, p.y, false);
  send(ws, { t: 'welcome', pid: p.id, seed: G.S.seed, missed: G.S.lastMissed || 0 });
  G.S.lastMissed = 0;
  pushState(p);
  send(ws, { t: 'chatlog', list: G.S.chat.filter((c) => c.ch === 'all' || c.nation === p.nation).slice(-40) });
  chat({ from: '📢', msg: p.name + ' 접속', ch: 'all' });
}


let dayT = 0, spawnT = 0, snapT = 0, saveT = 0, last = Date.now();
const TICK = 1 / 30;
function tick() {
  const now = Date.now();
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const t0 = Date.now();
  try {
    RT.update(dt);
    dayT += dt * (G.S.timeSpeed || 1);
    if (dayT >= G.S.settings.daySec) {
      dayT = 0;
      Sim.day(false);
      for (const p of Object.values(G.S.players)) if (p.online) pushState(p);
    }
    spawnT -= dt;
    if (spawnT <= 0) { spawnT = 0.7; RT.spawner(); }
    snapT -= dt;
    if (snapT <= 0) {
      snapT = 1 / 15;
      for (const [pid, ws] of clients) {
        const s = snapFor(G.S.players[pid], ws.lastTm);
        if (s) { send(ws, s); ws.lastTm = RT.t; }
      }
    }
    saveT += dt;
    if (saveT > 60) { saveT = 0; save(); }
  } catch (e) { console.error('tick error', e); }
  if (host.prof) {
    const ms = Date.now() - t0;
    prof.n++; prof.sum += ms; prof.max = Math.max(prof.max, ms);
    if (prof.n >= 300) { host.log('tick avg', (prof.sum / prof.n).toFixed(2), 'ms max', prof.max.toFixed(1), 'humans', RT.humans.length, 'veh', RT.vehicles.length, 'projs', RT.projs.length); prof.n = prof.sum = prof.max = 0; }
  }
}
const prof = { n: 0, sum: 0, max: 0 };

module.exports = {
  init(opts) { host = opts; boot(); },
  tick, save,
  // conn: { send(str), close(), readyState } — 반환: { message(str), close() }
  connect(conn) {
    conn.lastTm = 0;
    return {
      message: (d) => onMessage(conn, d),
      close: () => {
        if (!conn.pid || clients.get(conn.pid) !== conn) return;
        const p = G.S.players[conn.pid];
        clients.delete(conn.pid);
        p.online = false;
        RT.removePlayer(p);
        save();
      },
    };
  },
  ACTS, stateFor, snapFor,
};
