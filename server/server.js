'use strict';
// BIGWAR 서버: HTTP 정적 파일 + WebSocket 게임 서버 (서버 권위)
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const ROOT = path.join(__dirname, '..');
const DATA = process.env.BIGWAR_DATA || path.join(ROOT, 'data');
const PORT = +process.env.PORT || 8080;
const TICK = 1 / 30;

require('../shared/util.js');
require('../shared/data.js');
require('../shared/world.js');
require('../shared/sim.js');
const Sim = G.Sim;
const P = require('./players.js');
const RT = require('./rt.js');
const Cmd = require('./command.js');

// ------------------------------------------------------------ 저장소
fs.mkdirSync(DATA, { recursive: true });
const WORLD_FILE = path.join(DATA, 'world.json'), ACC_FILE = path.join(DATA, 'accounts.json');
let accounts = {};
const strip = (k, v) => (k[0] === '_' || k === 'input' || k === 'online' ? undefined : v);
function save() {
  try {
    G.S.savedAt = Date.now();
    for (const p of Object.values(G.S.players)) if (p._e) { p.x = p._e.x; p.y = p._e.y; p.hp = p._e.hp; }
    fs.writeFileSync(WORLD_FILE + '.tmp', JSON.stringify(G.S, strip));
    fs.renameSync(WORLD_FILE + '.tmp', WORLD_FILE);
    fs.writeFileSync(ACC_FILE, JSON.stringify(accounts));
  } catch (e) { console.error('save failed', e); }
}
function boot() {
  if (fs.existsSync(ACC_FILE)) accounts = JSON.parse(fs.readFileSync(ACC_FILE, 'utf8'));
  if (fs.existsSync(WORLD_FILE)) {
    G.S = JSON.parse(fs.readFileSync(WORLD_FILE, 'utf8'));
    G.World.gen(G.S.seed);
    G.S.settings.daySec = +process.env.DAY_SEC || G.S.settings.daySec;
    Cmd.restore();
    const missed = Math.min(60, Math.floor((Date.now() - (G.S.savedAt || Date.now())) / (G.S.settings.daySec * 1000)));
    for (let i = 0; i < missed; i++) Sim.day(true);
    console.log('world loaded: day', G.S.day, 'missed days simulated:', missed);
  } else {
    const seed = +process.env.SEED || Math.floor(Math.random() * 1e9);
    Sim.newWorld(seed);
    G.S.settings.daySec = +process.env.DAY_SEC || 180;
    for (let i = 0; i < 20; i++) Sim.day(true);
    console.log('new world seed', seed);
  }
  G.S.players = G.S.players || {};
  G.S.orders = G.S.orders || [];
  G.S.chat = G.S.chat || [];
  for (const n of G.S.nations) { n.posts = n.posts || {}; n.frontPri = n.frontPri || {}; n.frontPosture = n.frontPosture || {}; if (n.policy.autoAir === undefined) n.policy.autoAir = true; }
  for (const p of Object.values(G.S.players)) p.online = false;
}

// ------------------------------------------------------------ 훅 (시뮬 → 서버)
const clients = new Map(); // pid -> ws
G.Hooks = {
  daily: () => P.daily(),
  onTransfer: (p, a, b) => P.onTransfer(p, a, b),
  onNationDied: (n) => { P.onNationDied(n); },
  successor: (n) => P.successor(n),
  candidates: (n) => P.candidates(n),
  becomeLeader: (n, pid, msg) => P.becomeLeader(n, pid, msg),
  loseLeadership: (n, msg, coup) => P.loseLeadership(n, msg, coup),
  frontBonus: (nid, pid) => Cmd.frontBonus(nid, pid),
  onNuke: (prov) => RT.onNuke(prov),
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
    nations: S.nations, provinces: S.provinces, wars: S.wars, peaceOffers: S.peaceOffers,
    orders: S.orders.filter((o) => o.status !== 'done' || (n && o.nid === n.id)).map((o) => (n && o.nid === n.id ? o : { id: o.id, nid: o.nid, vt: o.vt, count: o.alive, mission: '?', status: o.status })),
    players: Object.values(S.players).map((q) => ({ id: q.id, name: q.name, nation: q.nation, rank: q.rank, on: !!q.online, post: P.post(q) })),
    log: S.log.filter((e) => e.type === 'major' || e.nats.includes(p.nation)).slice(-150),
    me: Object.assign({}, p, { airLimit: P.airLimit(p), canArmy: P.canArmy(p), coupChance: P.coupChance(p), revProvinces: P.revProvinces(p), rankName: P.rankName(p) }),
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
    if (h.veh || (h.dead && !h.pid)) continue;
    if (Math.abs(h.x - cx) > 900 || Math.abs(h.y - cy) > 900) continue;
    const role = { player: 0, civ: 1, soldier: 2, bandit: 3, squad: 4 }[h.role];
    e.push(['h', h.id, r1(h.x), r1(h.y), r1(h.z), r2(h.yaw), r2(h.pitch), r2(h.hp / h.maxHp), h.fac === null ? -1 : h.fac, role, G.PERSONAL_WEAPONS.indexOf(h.weapon), (h.moving ? 1 : 0) | (h.chute ? 2 : 0) | (h.dead ? 4 : 0) | (h.hitT > 0 ? 8 : 0), h.name || (h.color !== undefined ? h.color : 0)]);
  }
  for (const v of RT.vehicles) {
    const air = v.d.kind !== 'ground';
    const R = air ? 7000 : 1300;
    if (Math.abs(v.x - cx) > R || Math.abs(v.y - cy) > R) continue;
    const q = v.q ? [r2(v.q.x * 100) / 100, r2(v.q.y * 100) / 100, r2(v.q.z * 100) / 100, r2(v.q.w * 100) / 100] : null;
    e.push(['v', v.id, v.vt, r1(v.x), r1(v.y), r1(v.z), r2(v.yaw), r2(v.pitch), r2(v.roll), r2(v.turret), r2(v.gunPitch), r2(v.hp / v.maxHp), v.fac === null ? -1 : v.fac, (v.driver ? 1 : 0) | (v.ai ? 2 : 0) | (v.flight ? 4 : 0) | (v.hitT > 0 ? 8 : 0), r1(v.spd), v.color, q, v.driver && v.driver.name ? v.driver.name : v.flight ? '#' + v.flight + '-' + v.slot : '']);
  }
  const pr = [];
  for (const q of RT.projs) {
    if (Math.abs(q.x - cx) > 1600 || Math.abs(q.y - cy) > 1600) continue;
    pr.push([q.id, ['bullet', 'rocket', 'shell', 'missile', 'bomb'].indexOf(q.kind), r1(q.x), r1(q.y), r1(q.z), r1(q.vx), r1(q.vy), r1(q.vz)]);
  }
  const fx = RT.fx.filter((f) => f.tm > lastTm && Math.abs(f.x - cx) < 3000 && Math.abs(f.y - cy) < 3000).map((f) => [f.k, r1(f.x), r1(f.y), r1(f.z), f.r || f.vt || 0, f.yaw || f.id || 0]);
  const pk = RT.pickups.filter((k) => Math.abs(k.x - cx) < 300 && Math.abs(k.y - cy) < 300).map((k) => [k.id, r1(k.x), r1(k.y), r1(k.z)]);
  const v = me.veh;
  const meInfo = { e: me.id, dead: !!me.dead, hp: Math.round(me.hp), maxHp: Math.round(me.maxHp), w: me.weapon, mag: me.mag, rl: me.rl > 0, money: Math.floor(p.money), wanted: p.wanted, x: r1(me.x), y: r1(me.y), z: r1(me.z) };
  if (v) Object.assign(meInfo, { v: v.id, vt: v.vt, vhp: Math.round(v.hp), vmax: v.maxHp, ws: v.weapons, vmag: v.mag, vrl: v.rl.map((x) => x > 0), thr: r2(v.thr), spd: r1(v.spd), agl: r1(v.z - G.World.surface(v.x, v.y)), fl: v.flight || 0 });
  return { t: 's', tm: RT.t, e, p: pr, fx, k: pk, me: meInfo };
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
    if (h.veh) return RT.exitVehicle(h.veh);
    let best = null, bd = 4;
    for (const v of RT.vehicles) { if (v.dead || v.driver || (v.ai && v.ai !== 'traffic')) continue; const d = Math.hypot(v.x - h.x, v.y - h.y) - Math.max(v.d.L, v.d.W) / 2; if (d < bd && Math.abs(v.z - h.z) < 4) { bd = d; best = v; } }
    if (best) RT.enterVehicle(h, best);
  },
  reload(p) { const h = p._e; if (h && !h.veh) { const W0 = G.WEAPONS[h.weapon]; if (h.mag < W0.mag && h.rl <= 0) h.rl = W0.reload; } },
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
    const wr = { pistol: 0, shotgun: 0, rifle: 0, smg: 1, ar: 2, lmg: 3, sniper: 4, rpg: 4 };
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
    const u = d.units.find((k) => (n.stock[k] || 0) >= 1);
    if (!u) return '재고가 없습니다.';
    if (n.leaderPid !== p.id && p.rank < d.rank) return G.RANKS[d.rank].name + ' 이상만 사용할 수 있습니다.';
    n.stock[u] -= 1;
    let v;
    if (d.kind === 'jet') {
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
  appoint(p, a) { return P.appoint(p, a.post, a.v); },
  // 작전 지휘
  airOrder(p, a) { const n = P.nation(p); if (!n) return '소속 국가가 없습니다.'; return Cmd.create(p, n, a, false); },
  flightCmd(p, a) { return Cmd.command(p, a.oid, a.v); },
  joinFlight(p, a) { return Cmd.join(p, a.oid); },
  frontPri(p, a) { const n = P.nation(p); if (!n || !P.canArmy(p)) return '지상군 지휘권이 없습니다. (준장 이상 또는 육군참모총장·국방장관)'; n.frontPri[+a.prov] = G.clamp(+a.v || 1, 0.2, 3); Sim.log('🎖 ' + p.name + ': ' + G.S.provinces[+a.prov].name + ' 전선 우선순위 ' + n.frontPri[+a.prov], 'politics', [n.id]); },
  posture(p, a) { const n = P.nation(p); if (!n || !P.canArmy(p)) return '지상군 지휘권이 없습니다.'; if (!['attack', 'hold', 'normal'].includes(a.v)) return; if (a.v === 'normal') delete n.frontPosture[+a.prov]; else n.frontPosture[+a.prov] = a.v; Sim.log('🎖 ' + p.name + ': ' + G.S.provinces[+a.prov].name + ' 전선 태세 → ' + ({ attack: '총공세', hold: '방어 고수', normal: '일반' }[a.v]), 'politics', [n.id]); },
};
if (process.env.BIGWAR_DEBUG) ACTS.dbg = function (p, a) {
  const h = p._e;
  if (a.x !== undefined && h) { if (h.veh) RT.exitVehicle(h.veh, true); h.x = +a.x; h.y = +a.y; h.z = G.World.ground(h.x, h.y); }
  if (a.rank !== undefined) { p.rank = +a.rank; p.merit = G.RANKS[p.rank].merit; }
  if (a.money) p.money += +a.money;
  const n = P.nation(p);
  if (n && a.stock) { for (const k in a.stock) n.stock[k] = (n.stock[k] || 0) + +a.stock[k]; }
  if (n && a.techs) { a.techs.forEach((t) => (n.techs[t] = true)); n._eff = null; }
  if (a.war !== undefined && n) Sim.declareWar(n, G.S.nations[+a.war], 'debug');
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

function hashPw(pw, salt) { return crypto.scryptSync(String(pw), salt, 32).toString('hex'); }
function login(ws, m) {
  const name = String(m.name || '').trim().slice(0, 16), pw = String(m.pass || '');
  if (name.length < 2 || pw.length < 4) return send(ws, { t: 'loginErr', msg: '이름 2자 이상, 비밀번호 4자 이상' });
  let acc = accounts[name];
  if (m.mode === 'register') {
    if (acc) return send(ws, { t: 'loginErr', msg: '이미 존재하는 이름입니다.' });
    const salt = crypto.randomBytes(16).toString('hex');
    const pid = 'p' + crypto.randomBytes(6).toString('hex');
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
  const old = clients.get(p.id);
  if (old && old !== ws) { send(old, { t: 'kicked' }); old.close(); }
  ws.pid = p.id;
  clients.set(p.id, ws);
  p.online = true;
  if (!p._e) RT.spawnPlayer(p, p.x, p.y, false);
  send(ws, { t: 'welcome', pid: p.id, seed: G.S.seed });
  pushState(p);
  send(ws, { t: 'chatlog', list: G.S.chat.filter((c) => c.ch === 'all' || c.nation === p.nation).slice(-40) });
  chat({ from: '📢', msg: p.name + ' 접속', ch: 'all' });
}

// ------------------------------------------------------------ HTTP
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
  ws.lastTm = 0;
  ws.on('message', (d) => onMessage(ws, d.toString()));
  ws.on('close', () => {
    if (!ws.pid || clients.get(ws.pid) !== ws) return;
    const p = G.S.players[ws.pid];
    clients.delete(ws.pid);
    p.online = false;
    RT.removePlayer(p);
    save();
  });
});

// ------------------------------------------------------------ 루프
let dayT = 0, spawnT = 0, snapT = 0, saveT = 0, last = Date.now();
function tick() {
  const now = Date.now();
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const t0 = process.hrtime.bigint();
  try {
    RT.update(dt);
    dayT += dt;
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
  if (process.env.BIGWAR_PROF) {
    const ms = Number(process.hrtime.bigint() - t0) / 1e6;
    prof.n++; prof.sum += ms; prof.max = Math.max(prof.max, ms);
    if (prof.n >= 300) { console.log('tick avg', (prof.sum / prof.n).toFixed(2), 'ms max', prof.max.toFixed(1), 'humans', RT.humans.length, 'veh', RT.vehicles.length, 'projs', RT.projs.length); prof.n = prof.sum = prof.max = 0; }
  }
}
const prof = { n: 0, sum: 0, max: 0 };

boot();
setInterval(tick, TICK * 1000);
server.listen(PORT, () => console.log('BIGWAR server on http://localhost:' + PORT));
process.on('SIGINT', () => { save(); process.exit(0); });
process.on('SIGTERM', () => { save(); process.exit(0); });
module.exports = { ACTS, stateFor, snapFor };
