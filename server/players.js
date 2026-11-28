'use strict';
// 플레이어 경력 (멀티플레이): 입대, 승진, 임무, 건국, 혁명, 쿠데타, 선거, 보직
const P = (G.P = {});
const S = () => G.S;
const Sim = G.Sim;
const notify = (p, msg, type) => G.Net && G.Net.notify(p.id, msg, type || 'player');

P.create = function (id, name) {
  return {
    id, name, x: 0, y: 0, hp: 100, money: 3000, nation: -1, rank: 0, merit: 0, joined: 0,
    weapons: ['pistol'], cur: 0, wanted: {}, duty: 'normal', missions: [], rev: { target: -1, support: {}, arms: 0, last: {} },
    candidate: false, popularity: 0, kills: 0, deaths: 0, history: [], formerNations: [], betrayed: [], created: Date.now(),
  };
};
P.all = () => Object.values(S().players);
P.of = (nid) => P.all().filter((p) => p.nation === nid);
P.nation = (p) => (p.nation >= 0 ? S().nations[p.nation] : null);
P.isLeader = (p) => { const n = P.nation(p); return !!(n && n.leaderPid === p.id); };
P.post = (p) => { const n = P.nation(p); if (!n) return null; return Object.keys(n.posts || {}).find((k) => n.posts[k] === p.id) || null; };
P.rankName = (p) => {
  const n = P.nation(p);
  if (!n) return '무국적 용병';
  if (n.leaderPid === p.id) return Sim.title(n);
  const post = P.post(p);
  return G.RANKS[p.rank].name + (post ? ' · ' + G.POSTS[post].name : '');
};
P.note = (p, msg) => { p.history.push({ day: S().day, msg }); if (p.history.length > 100) p.history.shift(); };

// 지휘권
P.airLimit = (p) => {
  const n = P.nation(p);
  if (!n) return 0;
  if (n.leaderPid === p.id) return 24;
  const post = P.post(p);
  if (post && G.POSTS[post].air) return 24;
  return G.airCommandLimit(p.rank);
};
P.canArmy = (p) => { const n = P.nation(p); if (!n) return false; if (n.leaderPid === p.id) return true; const post = P.post(p); return (post && G.POSTS[post].army) || p.rank >= 13; };

P.join = function (p, nid) {
  const n = S().nations[nid];
  if (!n || n.dead) return '존재하지 않는 국가';
  if ((p.wanted[nid] || 0) > 0) return '수배 중인 국가에는 입대할 수 없습니다.';
  if (p.nation >= 0) return '이미 다른 국가 소속입니다. 먼저 전역하세요.';
  if (p.betrayed.includes(nid)) return '반역자로 낙인찍혀 입대가 거부되었습니다.';
  p.nation = nid; p.rank = 0; p.merit = 0; p.joined = S().day; p.candidate = false;
  P.note(p, n.name + '군에 이병으로 입대');
  notify(p, '🎖 ' + n.name + ' 군에 입대했습니다. 계급: 이병', 'major');
  return null;
};
P.leave = function (p, quiet) {
  const n = P.nation(p);
  if (!n || n.leaderPid === p.id) return;
  for (const k in n.posts) if (n.posts[k] === p.id) delete n.posts[k];
  p.formerNations.push(n.id);
  P.note(p, n.name + '에서 전역 (' + G.RANKS[p.rank].name + ')');
  if (!quiet) notify(p, n.name + '에서 전역했습니다.');
  p.nation = -1; p.rank = 0; p.merit = 0; p.candidate = false;
  p.missions = p.missions.filter((m) => m.merc);
  if (G.Cmd) G.Cmd.cancelByIssuer(p.id);
};
P.expel = function (p, reason) {
  const n = P.nation(p);
  if (!n || n.leaderPid === p.id) return;
  p.betrayed.push(n.id);
  notify(p, '⛔ ' + n.name + '에서 불명예 제대: ' + reason, 'bad');
  p.wanted[n.id] = Math.max(p.wanted[n.id] || 0, 40);
  P.leave(p, true);
};

P.addMerit = function (p, x, reason) {
  const n = P.nation(p);
  if (!n || n.leaderPid === p.id) return;
  p.merit = Math.max(0, p.merit + x);
  if (x >= 20 && reason && G.Net) G.Net.send(p.id, { t: 'float', msg: '+' + Math.round(x) + ' 공훈 ' + reason });
  P.checkPromotion(p);
};
P.checkPromotion = function (p) {
  const n = P.nation(p);
  if (!n || n.leaderPid === p.id) return;
  let changed = false;
  while (p.rank < G.RANKS.length - 1 && p.merit >= G.RANKS[p.rank + 1].merit) {
    if (p.rank + 1 === 17 && P.of(n.id).some((o) => o !== p && o.rank === 17)) break;
    p.rank++; changed = true;
  }
  if (changed) {
    const r = G.RANKS[p.rank];
    P.note(p, r.name + '(으)로 진급');
    notify(p, '⭐ 진급! ' + n.name + '군 ' + r.name + ' (일급 ' + G.money(r.salary) + (r.squad ? ', 분대원 ' + r.squad + '명' : '') + (G.airCommandLimit(p.rank) ? ', 항공기 ' + G.airCommandLimit(p.rank) + '기 지휘' : '') + ')', 'promo');
    Sim.log(p.name + '이(가) ' + n.name + '군 ' + r.name + '(으)로 진급', 'politics', [n.id]);
  }
};

P.daily = function () {
  for (const p of P.all()) {
    const n = P.nation(p);
    for (const k in p.wanted) { p.wanted[k] = Math.max(0, p.wanted[k] - 3); if (!p.wanted[k]) delete p.wanted[k]; }
    if (n && n.leaderPid !== p.id) {
      const d = G.DUTY[p.duty], r = G.RANKS[p.rank];
      const sal = r.salary * (p.online ? 1 : d.salary);
      n.treasury -= sal; p.money += sal;
      if (!p.online) {
        const war = Sim.warsOf(n.id).length > 0;
        P.addMerit(p, d.merit * (war ? 2 : 1) * (1 + p.rank * 0.05));
        if (Math.random() < d.risk * (war ? 2 : 0.5)) { const c = Math.round(p.money * 0.04); p.money -= c; P.note(p, '복무 중 부상 — 치료비 ' + G.money(c)); }
      }
    }
    const rv = p.rev;
    if (rv.target >= 0) {
      const t = S().nations[rv.target];
      if (!t || t.dead) { rv.target = -1; rv.support = {}; }
      else for (const k in rv.support) {
        if (S().provinces[k].owner !== rv.target) { delete rv.support[k]; continue; }
        rv.support[k] = G.clamp(rv.support[k] - 0.4 + (t.stability < 35 ? (35 - t.stability) * 0.03 : 0), 0, 100);
      }
    }
    p.missions = p.missions.filter((m) => { if (m.expires && S().day > m.expires) { notify(p, '임무 기한 만료: ' + m.title); return false; } return true; });
  }
};

P.becomeLeader = function (n, pid, msg) {
  const p = S().players[pid];
  if (!p) return;
  if (n.leaderPid && n.leaderPid !== pid) P.loseLeadership(n, '권력을 잃었습니다.');
  if (p.nation >= 0 && p.nation !== n.id) P.leave(p, true);
  for (const k in n.posts) if (n.posts[k] === pid) delete n.posts[k];
  n.leaderPid = pid; n.leader = p.name; p.nation = n.id; n.lastSucc = S().day; n.lastElection = S().day;
  p.candidate = false;
  P.note(p, n.name + '의 ' + Sim.title(n) + '(으)로 취임');
  Sim.log('👑 ' + msg + ' ' + p.name + '이(가) ' + n.name + '의 ' + Sim.title(n) + '(으)로 취임했습니다!', 'major', Sim.alive().map((x) => x.id));
};
P.loseLeadership = function (n, msg, coup) {
  const p = S().players[n.leaderPid];
  n.leaderPid = null; n.leader = G.genName();
  if (!p) return;
  P.note(p, n.name + ' 정권 상실: ' + msg);
  notify(p, '📉 ' + msg + ' ' + n.name + '의 지도자 자리를 잃었습니다.', 'bad');
  if (coup) { p.nation = -1; p.wanted[n.id] = 60; p.betrayed.push(n.id); }
  else { p.rank = Math.max(p.rank, 13); p.merit = Math.max(p.merit, G.RANKS[p.rank].merit); }
};
P.successor = function (n) {
  const c = P.of(n.id).filter((p) => p.rank >= 15).sort((a, b) => b.merit - a.merit);
  for (const p of c) if (Math.random() < 0.35 + (p.rank - 15) * 0.15) return p.id;
  return null;
};
P.candidates = function (n) {
  const out = P.of(n.id).filter((p) => p.candidate).map((p) => ({ pid: p.id, name: p.name, chance: G.clamp(15 + (p.rank - 9) * 6 + (p.popularity || 0), 5, 75) }));
  P.of(n.id).forEach((p) => (p.candidate = false));
  return out;
};
P.onTransfer = function (prov, from, to) {
  for (const p of P.all()) {
    if (p.rev && p.rev.support) delete p.rev.support[prov.id];
    p.missions.forEach((m) => { if (m.type === 'capture' && m.prov === prov.id && to === p.nation) m.done = true; });
    P.completeMissions(p);
  }
};
P.onNationDied = function (n) {
  for (const p of P.of(n.id)) { P.note(p, '조국 ' + n.name + ' 멸망'); p.nation = -1; p.rank = 0; p.merit = 0; notify(p, '☠ 조국 ' + n.name + '이(가) 멸망했습니다. 무국적이 되었습니다.', 'bad'); }
};

// ------------------------------------------------ 건국 / 쿠데타 / 선거 / 보직
P.FOUND_COST = 20000;
P.found = function (p, provId, name, gov) {
  const pr = S().provinces[provId];
  if (!pr || pr.owner !== -1) return '무주지에서만 건국할 수 있습니다.';
  if (p.money < P.FOUND_COST) return '자금이 부족합니다. (' + G.money(P.FOUND_COST) + ' 필요)';
  if (P.isLeader(p)) return '이미 국가 원수입니다.';
  if (!G.GOVS[gov]) return '잘못된 정체';
  name = String(name || '').slice(0, 24) || '신생 공화국';
  p.money -= P.FOUND_COST;
  if (p.nation >= 0) P.leave(p, true);
  const n = Sim.createNation({ name, gov, provinces: [provId], capital: provId, leaderPid: p.id, leader: p.name, treasury: 6000, stock: { u_inf: 8 }, manpower: 3000 });
  n.stability = 65;
  p.nation = n.id;
  P.note(p, name + ' 건국');
  Sim.log('🏛 ' + p.name + '이(가) ' + name + '을(를) 건국했습니다!', 'major', Sim.alive().map((x) => x.id));
  return null;
};
P.coupChance = function (p) {
  const n = P.nation(p);
  if (!n || n.leaderPid === p.id) return 0;
  return G.clamp(15 + (p.rank - 15) * 15 + (50 - n.stability) * 0.6 - n.policy.budget.security * 0.5 + (P.post(p) === 'defense' || P.post(p) === 'army' ? 15 : 0), 2, 85) * G.GOVS[n.gov].coup;
};
P.coup = function (p, newGov) {
  const n = P.nation(p);
  if (!n || n.leaderPid === p.id || p.rank < 14) return '쿠데타는 소장 이상만 가능합니다.';
  const ch = P.coupChance(p);
  if (Math.random() * 100 < ch) {
    n.gov = G.GOVS[newGov] ? newGov : 'junta'; n._eff = null; n.stabMod -= 15;
    P.becomeLeader(n, p.id, '💥 쿠데타 성공! (성공률 ' + Math.round(ch) + '%)');
  } else {
    notify(p, '💀 쿠데타 실패! (성공률 ' + Math.round(ch) + '%) 반역자로 수배되었습니다.', 'bad');
    Sim.log('💀 ' + n.name + '에서 ' + p.name + '의 쿠데타 기도가 진압되었습니다.', 'major', [n.id]);
    P.expel(p, '쿠데타 기도'); p.wanted[n.id] = 100;
  }
  return null;
};
P.runElection = function (p) {
  const n = P.nation(p);
  if (!n || G.GOVS[n.gov].succession !== 'election') return '선거가 없는 체제입니다.';
  if (n.leaderPid === p.id) return '현직 지도자입니다.';
  if (p.rank < 10) return '소령 이상만 출마할 수 있습니다.';
  if (p.money < 10000) return '선거 자금 $10,000이 필요합니다.';
  p.money -= 10000; p.candidate = true;
  notify(p, '🗳 다음 선거(' + (180 - (S().day - n.lastElection)) + '일 후)에 출마 등록했습니다.');
  return null;
};
P.appoint = function (p, post, targetPid) {
  const n = P.nation(p);
  if (!n || n.leaderPid !== p.id) return '국가 원수만 임명할 수 있습니다.';
  if (!G.POSTS[post]) return '잘못된 보직';
  if (!targetPid) { delete n.posts[post]; return null; }
  const t = S().players[targetPid];
  if (!t || t.nation !== n.id || t.id === p.id) return '자국 군인만 임명할 수 있습니다.';
  if (t.rank < 10) return '소령 이상만 임명할 수 있습니다.';
  for (const k in n.posts) if (n.posts[k] === t.id) delete n.posts[k];
  n.posts[post] = t.id;
  Sim.log('📜 ' + n.name + ': ' + t.name + '이(가) ' + G.POSTS[post].name + '(으)로 임명되었습니다.', 'politics', [n.id]);
  notify(t, '📜 ' + G.POSTS[post].name + '(으)로 임명되었습니다! 작전 지휘 탭을 확인하세요.', 'major');
  return null;
};

// ------------------------------------------------ 혁명
P.revAction = function (p, kind) {
  const here = S().provinces[G.World.provAt(p.x, p.y)], t = Sim.N(here.owner), rv = p.rev;
  if (!t) return '무주지에서는 혁명을 일으킬 수 없습니다.';
  if (t.leaderPid === p.id) return '자신의 국가에서는 혁명을 일으킬 수 없습니다.';
  const cost = { cell: 1500, prop: 300, arms: 3000, bribe: 5000 }[kind];
  if (!cost) return '잘못된 행동';
  if (rv.target >= 0 && rv.target !== t.id) { rv.support = {}; rv.arms = 0; }
  rv.target = t.id;
  if (p.money < cost) return '자금 부족 (' + G.money(cost) + ')';
  if (kind !== 'arms' && rv.last[here.id] === S().day) return '이 지역에서는 오늘 이미 활동했습니다. (하루 1회)';
  p.money -= cost;
  rv.last[here.id] = S().day;
  const eff = Sim.eff(t), unrest = (100 - t.stability) / 100;
  let gain = 0;
  if (kind === 'cell') gain = 5 + unrest * 12;
  else if (kind === 'prop') gain = 1.5 + unrest * 5;
  else if (kind === 'bribe') { gain = 3 + unrest * 4; t.stabMod -= 3; }
  else rv.arms = Math.min(1, rv.arms + 0.12);
  rv.support[here.id] = G.clamp((rv.support[here.id] || 0) + gain * (1 - Math.min(0.6, eff.revRes)), 0, 100);
  const detect = 0.04 + eff.revRes * 0.15 + t.policy.budget.security / 300 + (kind === 'arms' ? 0.06 : 0);
  if (Math.random() < detect) {
    rv.support[here.id] *= 0.5;
    p.wanted[t.id] = Math.max(p.wanted[t.id] || 0, 45);
    if (p.nation === t.id) P.expel(p, '반정부 활동 적발');
    notify(p, '🚨 비밀경찰에 혁명 활동이 적발되었습니다! ' + t.name + '에서 수배됨.', 'bad');
  }
  return null;
};
P.revProvinces = (p) => (p.rev.target < 0 ? [] : Object.keys(p.rev.support).map(Number).filter((k) => p.rev.support[k] >= 50 && S().provinces[k].owner === p.rev.target));
P.revolution = function (p, name, gov) {
  const rv = p.rev, t = Sim.N(rv.target), ids = P.revProvinces(p);
  if (!t || !ids.length) return '지지율 50% 이상인 지역이 없습니다.';
  if (!G.GOVS[gov]) gov = 'democracy';
  name = String(name || '').slice(0, 24) || '혁명 공화국';
  if (ids.length >= Sim.provsOf(t.id).length) {
    if (t.leaderPid) P.loseLeadership(t, '혁명으로 정권이 무너졌습니다!', true);
    t.gov = gov; t._eff = null; t.stabMod -= 10; t.name = name;
    if (p.nation >= 0 && p.nation !== t.id) P.leave(p, true);
    P.becomeLeader(t, p.id, '🔥 전국적 혁명 성공!');
    rv.target = -1; rv.support = {};
    return null;
  }
  if (p.nation >= 0) P.leave(p, true);
  const avg = ids.reduce((s, k) => s + rv.support[k], 0) / ids.length;
  const r = Sim.rebellion(t, S().provinces[ids[0]], { provIds: ids, name, gov, leaderPid: p.id, leader: p.name, frac: 0.15 + avg / 400 + rv.arms * 0.15 });
  p.nation = r.id;
  rv.target = -1; rv.support = {}; rv.arms = 0;
  P.note(p, name + ' 혁명 정부 수립');
  return null;
};

// ------------------------------------------------ 임무
P.genOffers = function (p, nid, merc) {
  const out = [];
  const mult = merc ? 1 : 1 + p.rank * 0.12;
  if (nid < 0) return [{ type: 'bandit', title: '주민 의뢰: 무장 강도단 6명 소탕', need: 6, have: 0, reward: 700, merit: 0, giver: -1, merc: true }];
  for (const w of Sim.warsOf(nid)) {
    const e = Sim.N(Sim.enemyOf(w, nid));
    const need = G.randi(8, 20);
    out.push({ type: 'kill', title: e.name + ' 병력 ' + need + '명 사살', target: e.id, need, have: 0, reward: Math.round(need * 90 * mult), merit: merc ? 0 : need * 6, giver: nid, merc });
    const tps = Sim.provsOf(e.id).filter((pr) => G.World.adj[pr.id].some((q) => S().provinces[q].owner === nid));
    if (tps.length && !merc) { const tp = G.pick(tps); out.push({ type: 'capture', title: tp.name + ' 점령 작전 참가 (지역 함락까지)', prov: tp.id, reward: Math.round(4000 * mult), merit: 300, giver: nid, expires: S().day + 60 }); }
  }
  const own = Sim.provsOf(nid).filter((q) => q.id !== G.World.provAt(p.x, p.y));
  if (own.length && !merc) { const pr = G.pick(own); out.push({ type: 'deliver', title: pr.name + '(으)로 차량 수송', prov: pr.id, reward: Math.round(600 * mult), merit: 25, giver: nid, expires: S().day + 20 }); }
  out.push({ type: 'bandit', title: '무장 강도단 6명 소탕', need: 6, have: 0, reward: Math.round(700 * mult), merit: merc ? 0 : 20, giver: nid, merc });
  return out.slice(0, 4);
};
P.accept = function (p, m) {
  if (p.missions.length >= 4) return '진행 중인 임무가 너무 많습니다. (최대 4)';
  p.missions.push(m);
  notify(p, '📋 임무 수락: ' + m.title);
  return null;
};
P.missionEvent = function (p, ev, data) {
  for (const m of p.missions) {
    if (m.done) continue;
    if (ev === 'kill' && m.type === 'kill' && data.faction === m.target) m.have++;
    if (ev === 'kill' && m.type === 'bandit' && data.role === 'bandit') m.have++;
    if (ev === 'arrive' && m.type === 'deliver' && data.prov === m.prov && data.inVeh) m.done = true;
    if ((m.type === 'kill' || m.type === 'bandit') && m.have >= m.need) m.done = true;
  }
  P.completeMissions(p);
};
P.completeMissions = function (p) {
  for (const m of p.missions.filter((x) => x.done)) {
    p.money += m.reward;
    const n = S().nations[m.giver];
    if (n && !n.dead) n.treasury -= m.reward * 0.5;
    if (m.merit && p.nation === m.giver) P.addMerit(p, m.merit, '임무');
    p.popularity = Math.min(30, (p.popularity || 0) + 1);
    notify(p, '✅ 임무 완료: ' + m.title + ' — 보상 ' + G.money(m.reward), 'major');
  }
  p.missions = p.missions.filter((x) => !x.done);
};

// ------------------------------------------------ 지도자 행동
P.leaderAct = {
  withdraw(p, n, amount) { amount = G.clamp(+amount || 0, 0, Math.max(0, n.treasury)); n.treasury -= amount; p.money += amount; n.stabMod -= amount / 1500; notify(p, '국고에서 ' + G.money(amount) + ' 인출 (부패 스캔들로 안정도 하락)'); },
  deposit(p, n, amount) { amount = G.clamp(+amount || 0, 0, p.money); p.money -= amount; n.treasury += amount; n.stabMod += amount / 6000; },
  gov(p, n, g) { if (!G.GOVS[g] || n.gov === g) return; n.gov = g; n._eff = null; n.stabMod -= 28; n.lastElection = S().day; Sim.log('🏛 ' + n.name + ' 정체 변경: ' + G.GOVS[g].name, 'major', [n.id]); },
  annex(p, n, pid) {
    const pr = S().provinces[pid];
    if (!pr || pr.owner !== -1) return '무주지가 아닙니다.';
    if (!Sim.provsOf(n.id).some((q) => G.World.adj[q.id].includes(pr.id))) return '인접한 무주지만 병합할 수 있습니다.';
    if (n.treasury < 6000) return '국고 $6,000 필요';
    n.treasury -= 6000; Sim.transfer(pr, n.id, 'annex');
    return null;
  },
  war(p, n, tid) { const t = Sim.N(+tid); if (!t || t.dead || t === n) return '대상 오류'; Sim.declareWar(n, t, '(' + p.name + '의 명령)'); return null; },
  peace(p, n, tid) {
    tid = +tid;
    const t = Sim.N(tid), w = S().wars.find((x) => (x.a === n.id && x.b === tid) || (x.b === n.id && x.a === tid));
    if (!w) return '전쟁 중이 아닙니다.';
    if (n.peaceAsk === S().day) return '오늘은 이미 강화를 제안했습니다.';
    n.peaceAsk = S().day;
    if (t.leaderPid) { S().peaceOffers.push({ from: n.id, to: tid, day: S().day }); G.Net && G.Net.notify(t.leaderPid, '📜 ' + n.name + '이(가) 강화를 제안했습니다.', 'war'); return '상대국 지도자(플레이어)에게 강화 제안을 보냈습니다.'; }
    const ratio = Sim.power(t).total / (Sim.power(n).total + 1);
    if (t.weariness > 30 || ratio < 0.8 || Math.random() < 0.15) { Sim.makePeace(w, '(강화 제안 수락)'); return null; }
    return t.name + '이(가) 강화 제안을 거부했습니다.';
  },
  acceptPeace(p, n, fromId) { const w = S().wars.find((x) => (x.a === n.id && x.b === +fromId) || (x.b === n.id && x.a === +fromId)); if (w && S().peaceOffers.some((o) => o.from === +fromId && o.to === n.id)) Sim.makePeace(w, '(강화 제안 수락)'); },
  gift(p, n, tid) { const t = Sim.N(+tid); if (!t) return '대상 오류'; if (n.treasury < 2000) return '국고 부족'; n.treasury -= 2000; t.rel[n.id] = Math.min(100, (t.rel[n.id] || 0) + 15); n.rel[t.id] = Math.min(100, (n.rel[t.id] || 0) + 10); return null; },
  nuke(p, n, pid) { const pr = S().provinces[pid]; if (!pr || !Sim.atWar(n.id, pr.owner)) return '전쟁 중인 국가만 공격할 수 있습니다.'; return Sim.nuke(n, pr) ? null : '사용 가능한 핵무기가 없습니다.'; },
};

module.exports = P;
