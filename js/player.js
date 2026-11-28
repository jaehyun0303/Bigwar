'use strict';
// 플레이어 개인 경력: 입대, 승진, 임무, 건국, 혁명, 쿠데타, 선거
(function () {
  const P = (G.P = {});
  const S = () => G.S;
  const Sim = () => G.Sim;

  P.newPlayer = function (name) {
    return {
      name: name || '무명 용병', x: 0, y: 0, hp: 100, money: 3000, nation: -1, rank: 0, merit: 0, joined: 0,
      weapons: ['pistol'], cur: 0, wanted: {}, duty: 'normal', missions: [], offers: {}, rev: { target: -1, support: {}, arms: 0, last: {} },
      candidate: false, popularity: 0, kills: 0, deaths: 0, history: [], formerNations: [],
    };
  };
  P.get = () => S().player;
  P.nation = () => { const p = P.get(); return p.nation >= 0 ? S().nations[p.nation] : null; };
  P.isLeader = () => { const n = P.nation(); return !!(n && n.player); };
  P.rankName = () => { const p = P.get(), n = P.nation(); if (!n) return '무국적 용병'; if (n.player) return Sim().title(n); return G.RANKS[p.rank].name; };
  P.note = (msg) => { const p = P.get(); p.history.push({ day: S().day, msg }); if (p.history.length > 100) p.history.shift(); };

  P.join = function (nid) {
    const p = P.get(), n = S().nations[nid];
    if (!n || n.dead) return '존재하지 않는 국가';
    if ((p.wanted[nid] || 0) > 0) return '수배 중인 국가에는 입대할 수 없습니다.';
    if (p.nation >= 0) return '이미 다른 국가 소속입니다. 먼저 전역하세요.';
    if (p.formerNations.includes(nid) && p.betrayed && p.betrayed.includes(nid)) return '반역자로 낙인찍혀 입대가 거부되었습니다.';
    p.nation = nid; p.rank = 0; p.merit = 0; p.joined = S().day; p.candidate = false;
    P.note(n.name + '군에 이병으로 입대');
    Sim().log('🎖 ' + n.name + ' 군에 입대했습니다. 계급: 이병', 'player', true);
    return null;
  };
  P.leave = function (quiet) {
    const p = P.get(), n = P.nation();
    if (!n) return;
    if (n.player) return;
    p.formerNations.push(n.id);
    P.note(n.name + '에서 전역 (' + G.RANKS[p.rank].name + ')');
    if (!quiet) Sim().log(n.name + '에서 전역했습니다.', 'player', true);
    p.nation = -1; p.rank = 0; p.merit = 0; p.candidate = false;
    p.missions = p.missions.filter((m) => !m.giver || m.merc);
  };
  P.expel = function (reason) {
    const p = P.get(), n = P.nation();
    if (!n || n.player) return;
    p.betrayed = p.betrayed || []; p.betrayed.push(n.id);
    Sim().log('⛔ ' + n.name + '에서 불명예 제대: ' + reason, 'player', true);
    p.wanted[n.id] = Math.max(p.wanted[n.id] || 0, 40);
    P.leave(true);
  };

  P.addMerit = function (x, reason) {
    const p = P.get(), n = P.nation();
    if (!n || n.player) return;
    p.merit = Math.max(0, p.merit + x);
    if (x >= 20 && reason) G.UI && G.UI.float('+' + Math.round(x) + ' 공훈 ' + reason);
    P.checkPromotion();
  };
  P.checkPromotion = function () {
    const p = P.get(), n = P.nation();
    if (!n || n.player) return;
    let changed = false;
    while (p.rank < G.RANKS.length - 1 && p.merit >= G.RANKS[p.rank + 1].merit) {
      if (p.rank + 1 === 17 && n.marshal && n.marshal !== p.name) break;
      p.rank++; changed = true;
    }
    if (changed) {
      const r = G.RANKS[p.rank];
      P.note(r.name + '(으)로 진급');
      Sim().log('⭐ 진급! ' + n.name + '군 ' + r.name + ' (일급 ' + G.money(r.salary) + (r.squad ? ', 분대원 ' + r.squad + '명' : '') + ')', 'promo', true);
    }
  };

  P.daily = function (offline) {
    const p = P.get(), n = P.nation();
    for (const k in p.wanted) { p.wanted[k] = Math.max(0, p.wanted[k] - 3); if (!p.wanted[k]) delete p.wanted[k]; }
    if (n && !n.player) {
      const d = G.DUTY[p.duty], r = G.RANKS[p.rank];
      const sal = r.salary * (offline ? d.salary : 1);
      n.treasury -= sal; p.money += sal;
      if (offline) {
        const war = Sim().warsOf(n.id).length > 0;
        P.addMerit(d.merit * (war ? 2 : 1) * (1 + p.rank * 0.05));
        if (Math.random() < d.risk * (war ? 2 : 0.5)) { const c = Math.round(p.money * 0.04); p.money -= c; Sim().log('🩹 복무 중 부상 — 치료비 ' + G.money(c), 'player', true); }
      }
      p.popularity = G.clamp((p.popularity || 0) + (offline ? 0.05 : 0), 0, 30);
    }
    // 혁명 지지 자연 변화
    const rv = p.rev;
    if (rv.target >= 0) {
      const t = S().nations[rv.target];
      if (!t || t.dead) { rv.target = -1; rv.support = {}; }
      else for (const k in rv.support) {
        const pr = S().provinces[k];
        if (pr.owner !== rv.target) { delete rv.support[k]; continue; }
        rv.support[k] = G.clamp(rv.support[k] - 0.4 + (t.stability < 35 ? (35 - t.stability) * 0.03 : 0), 0, 100);
      }
    }
    // 임무 만료
    p.missions = p.missions.filter((m) => { if (m.expires && S().day > m.expires) { Sim().log('임무 기한 만료: ' + m.title, 'player', true); return false; } return true; });
  };

  P.becomeLeader = function (n, msg) {
    const p = P.get();
    if (p.nation >= 0 && p.nation !== n.id) P.leave(true);
    n.player = true; n.leader = p.name; p.nation = n.id; n.lastSucc = S().day; n.lastElection = S().day;
    p.candidate = false;
    P.note(n.name + '의 ' + Sim().title(n) + '(으)로 취임');
    Sim().log('👑 ' + msg + ' 당신은 이제 ' + n.name + '의 ' + Sim().title(n) + '입니다!', 'major', true);
  };
  P.loseLeadership = function (n, msg, coup) {
    const p = P.get();
    n.player = false; n.leader = G.genName();
    P.note(n.name + ' 정권 상실: ' + msg);
    Sim().log('📉 ' + msg + ' ' + n.name + '의 지도자 자리를 잃었습니다.', 'major', true);
    if (coup) { p.nation = -1; p.wanted[n.id] = 60; p.betrayed = (p.betrayed || []).concat([n.id]); }
    else { p.rank = Math.max(p.rank, 13); p.merit = Math.max(p.merit, G.RANKS[p.rank].merit); }
  };
  P.nationDied = function (n) {
    const p = P.get();
    n.player = false;
    P.note('조국 ' + n.name + ' 멸망');
    p.nation = -1; p.rank = 0; p.merit = 0;
  };
  P.onProvinceTransfer = function (prov, from, to) {
    const p = P.get();
    p.missions.forEach((m) => { if (m.type === 'capture' && m.prov === prov.id && to === p.nation) m.done = true; });
  };

  // ------------------------------------------------ 건국 / 쿠데타 / 선거
  P.FOUND_COST = 20000;
  P.found = function (provId, name, gov) {
    const p = P.get(), pr = S().provinces[provId];
    if (pr.owner !== -1) return '무주지에서만 건국할 수 있습니다.';
    if (p.money < P.FOUND_COST) return '자금이 부족합니다. (' + G.money(P.FOUND_COST) + ' 필요)';
    if (P.isLeader()) return '이미 국가 원수입니다.';
    p.money -= P.FOUND_COST;
    if (p.nation >= 0) P.leave(true);
    const n = Sim().createNation({ name, gov, provinces: [provId], capital: provId, player: true, leader: p.name, treasury: 6000, stock: { u_inf: 8 }, manpower: 3000 });
    n.stability = 65;
    p.nation = n.id;
    P.note(name + ' 건국');
    Sim().log('🏛 ' + name + ' 건국! 당신은 초대 ' + Sim().title(n) + '입니다.', 'major', true);
    return null;
  };
  P.coupChance = function () {
    const p = P.get(), n = P.nation();
    if (!n || n.player) return 0;
    return G.clamp(15 + (p.rank - 15) * 15 + (50 - n.stability) * 0.6 - n.policy.budget.security * 0.5, 2, 85) * G.GOVS[n.gov].coup;
  };
  P.coup = function (newGov) {
    const p = P.get(), n = P.nation();
    if (!n || n.player || p.rank < 14) return '쿠데타는 소장 이상만 가능합니다.';
    const ch = P.coupChance();
    if (Math.random() * 100 < ch) {
      n.gov = newGov || 'junta'; n._eff = null; n.stabMod -= 15;
      P.becomeLeader(n, '💥 쿠데타 성공! (성공률 ' + Math.round(ch) + '%)');
    } else {
      Sim().log('💀 쿠데타 실패! (성공률 ' + Math.round(ch) + '%) 반역자로 수배되었습니다.', 'major', true);
      P.expel('쿠데타 기도'); p.wanted[n.id] = 100;
    }
    return null;
  };
  P.runElection = function () {
    const p = P.get(), n = P.nation();
    if (!n || G.GOVS[n.gov].succession !== 'election') return '선거가 없는 체제입니다.';
    if (p.rank < 10) return '소령 이상만 출마할 수 있습니다.';
    if (p.money < 10000) return '선거 자금 $10,000이 필요합니다.';
    p.money -= 10000; p.candidate = true;
    Sim().log('🗳 다음 선거(' + (180 - (S().day - n.lastElection)) + '일 후)에 출마 등록했습니다.', 'player', true);
    return null;
  };

  // ------------------------------------------------ 혁명
  P.revAction = function (kind) {
    const p = P.get(), here = S().provinces[G.World.provAt(p.x, p.y)], t = Sim().N(here.owner), rv = p.rev;
    if (!t) return '무주지에서는 혁명을 일으킬 수 없습니다.';
    if (t.player) return '자신의 국가에서는 혁명을 일으킬 수 없습니다.';
    if (rv.target >= 0 && rv.target !== t.id) { rv.support = {}; rv.arms = 0; }
    rv.target = t.id;
    const cost = { cell: 1500, prop: 300, arms: 3000, bribe: 5000 }[kind];
    if (p.money < cost) return '자금 부족 (' + G.money(cost) + ')';
    if (kind !== 'arms' && rv.last[here.id] === S().day) return '이 지역에서는 오늘 이미 활동했습니다. (하루 1회)';
    p.money -= cost;
    rv.last[here.id] = S().day;
    const eff = Sim().eff(t), unrest = (100 - t.stability) / 100;
    let gain = 0;
    if (kind === 'cell') gain = 5 + unrest * 12;
    else if (kind === 'prop') gain = 1.5 + unrest * 5;
    else if (kind === 'bribe') gain = 3 + unrest * 4;
    else if (kind === 'arms') rv.arms = Math.min(1, rv.arms + 0.12);
    rv.support[here.id] = G.clamp((rv.support[here.id] || 0) + gain * (1 - Math.min(0.6, eff.revRes)), 0, 100);
    if (kind === 'bribe') t.stabMod -= 3;
    const detect = 0.04 + eff.revRes * 0.15 + t.policy.budget.security / 300 + (kind === 'arms' ? 0.06 : 0);
    if (Math.random() < detect) {
      rv.support[here.id] *= 0.5;
      p.wanted[t.id] = Math.max(p.wanted[t.id] || 0, 45);
      if (p.nation === t.id) P.expel('반정부 활동 적발');
      Sim().log('🚨 비밀경찰에 혁명 활동이 적발되었습니다! ' + t.name + '에서 수배됨.', 'player', true);
    }
    return null;
  };
  P.revProvinces = function () {
    const p = P.get(), rv = p.rev;
    if (rv.target < 0) return [];
    return Object.keys(rv.support).map(Number).filter((k) => rv.support[k] >= 50 && S().provinces[k].owner === rv.target);
  };
  P.revolution = function (name, gov) {
    const p = P.get(), rv = p.rev, t = Sim().N(rv.target);
    const ids = P.revProvinces();
    if (!t || !ids.length) return '지지율 50% 이상인 지역이 없습니다.';
    if (ids.length >= Sim().provsOf(t.id).length) {
      // 전국 혁명: 정권 교체
      t.gov = gov; t._eff = null; t.stabMod -= 10; t.leader = p.name;
      if (p.nation >= 0 && p.nation !== t.id) P.leave(true);
      p.nation = t.id; t.player = true; t.name = name || t.name;
      rv.target = -1; rv.support = {};
      Sim().log('🔥 전국적 혁명 성공! 구 정권이 무너지고 ' + t.name + '(' + G.GOVS[gov].name + ')가 수립되었습니다.', 'major', true);
      return null;
    }
    if (p.nation >= 0) P.leave(true);
    const avg = ids.reduce((s, k) => s + rv.support[k], 0) / ids.length;
    const r = Sim().rebellion(t, S().provinces[ids[0]], { provIds: ids, name, gov, player: true, leader: p.name, frac: 0.15 + avg / 400 + rv.arms * 0.15 });
    p.nation = r.id;
    rv.target = -1; rv.support = {}; rv.arms = 0;
    P.note(name + ' 혁명 정부 수립');
    return null;
  };

  // ------------------------------------------------ 임무
  P.genOffers = function (nid, merc) {
    const n = S().nations[nid], out = [], p = P.get();
    const wars = Sim().warsOf(nid);
    const mult = merc ? 1 : 1 + p.rank * 0.12;
    for (const w of wars) {
      const e = Sim().N(Sim().enemyOf(w, nid));
      const need = G.randi(8, 20);
      out.push({ type: 'kill', title: e.name + ' 병력 ' + need + '명 사살', target: e.id, need, have: 0, reward: Math.round(need * 90 * mult), merit: merc ? 0 : need * 6, giver: nid, merc });
      const tps = Sim().provsOf(e.id).filter((pr) => G.World.adj[pr.id].some((q) => S().provinces[q].owner === nid));
      if (tps.length && !merc) { const tp = G.pick(tps); out.push({ type: 'capture', title: tp.name + ' 점령 작전 참가 (지역 함락까지)', prov: tp.id, reward: Math.round(4000 * mult), merit: 300, giver: nid, expires: S().day + 60 }); }
    }
    const own = Sim().provsOf(nid);
    if (own.length > 1 && !merc) {
      const cand = own.filter((q) => q.id !== G.World.provAt(p.x, p.y));
      const pr = cand.length ? G.pick(cand) : null;
      if (pr) out.push({ type: 'deliver', title: pr.name + '(으)로 차량 수송', prov: pr.id, reward: Math.round(600 * mult), merit: 25, giver: nid, expires: S().day + 20 });
    }
    out.push({ type: 'bandit', title: '무장 강도단 ' + 6 + '명 소탕', need: 6, have: 0, reward: Math.round(700 * mult), merit: merc ? 0 : 20, giver: nid, merc });
    return out.slice(0, 4);
  };
  P.accept = function (m) {
    const p = P.get();
    if (p.missions.length >= 4) return '진행 중인 임무가 너무 많습니다. (최대 4)';
    p.missions.push(m);
    Sim().log('📋 임무 수락: ' + m.title, 'player', true);
    return null;
  };
  P.missionEvent = function (ev, data) {
    const p = P.get();
    for (const m of p.missions) {
      if (m.done) continue;
      if (ev === 'kill' && m.type === 'kill' && data.faction === m.target) m.have++;
      if (ev === 'kill' && m.type === 'bandit' && data.role === 'bandit') m.have++;
      if (ev === 'arrive' && m.type === 'deliver' && data.prov === m.prov && data.inVeh) m.done = true;
      if ((m.type === 'kill' || m.type === 'bandit') && m.have >= m.need) m.done = true;
    }
    P.completeMissions();
  };
  P.completeMissions = function () {
    const p = P.get();
    for (const m of p.missions.filter((x) => x.done)) {
      p.money += m.reward;
      const n = S().nations[m.giver];
      if (n && !n.dead) n.treasury -= m.reward * 0.5;
      if (m.merit && p.nation === m.giver) P.addMerit(m.merit, '임무');
      p.popularity = Math.min(30, (p.popularity || 0) + 1);
      Sim().log('✅ 임무 완료: ' + m.title + ' — 보상 ' + G.money(m.reward) + (m.merit && p.nation === m.giver ? ', 공훈 +' + m.merit : ''), 'player', true);
    }
    p.missions = p.missions.filter((x) => !x.done);
  };

  // ------------------------------------------------ 지도자 행동
  P.leaderAct = {
    withdraw(amount) {
      const n = P.nation(), p = P.get();
      amount = Math.min(amount, Math.max(0, n.treasury));
      n.treasury -= amount; p.money += amount; n.stabMod -= amount / 1500;
      Sim().log('국고에서 ' + G.money(amount) + ' 인출 (부패 스캔들로 안정도 하락)', 'player', true);
    },
    deposit(amount) { const n = P.nation(), p = P.get(); amount = Math.min(amount, p.money); p.money -= amount; n.treasury += amount; n.stabMod += amount / 6000; },
    gov(g) {
      const n = P.nation();
      if (n.gov === g) return;
      n.gov = g; n._eff = null; n.stabMod -= 28; n.lastElection = S().day;
      Sim().log('🏛 정체 변경: ' + G.GOVS[g].name + ' — 체제 전환으로 혼란 발생', 'major', true);
    },
    annex(pid) {
      const n = P.nation(), pr = S().provinces[pid];
      if (pr.owner !== -1) return '무주지가 아닙니다.';
      if (!Sim().provsOf(n.id).some((q) => G.World.adj[q.id].includes(pid))) return '인접한 무주지만 병합할 수 있습니다.';
      if (n.treasury < 6000) return '국고 $6,000 필요';
      n.treasury -= 6000; Sim().transfer(pr, n.id, 'annex');
      return null;
    },
    war(tid) { const n = P.nation(), t = S().nations[tid]; Sim().declareWar(n, t, '(당신의 명령)'); n.stabMod -= G.STANCES[n.policy.stance].war ? 0 : 8; },
    peace(tid) {
      const n = P.nation(), t = S().nations[tid], w = S().wars.find((x) => (x.a === n.id && x.b === tid) || (x.b === n.id && x.a === tid));
      if (!w) return;
      if (n.peaceAsk === S().day) return '오늘은 이미 강화를 제안했습니다.';
      n.peaceAsk = S().day;
      const ratio = Sim().power(t).total / (Sim().power(n).total + 1);
      if (t.weariness > 30 || ratio < 0.8 || Math.random() < 0.15) { Sim().makePeace(w, '(당신의 제안 수락)'); return null; }
      return t.name + '이(가) 강화 제안을 거부했습니다.';
    },
    acceptPeace(fromId) {
      const n = P.nation(), w = S().wars.find((x) => (x.a === n.id && x.b === fromId) || (x.b === n.id && x.a === fromId));
      if (w) Sim().makePeace(w, '(강화 제안 수락)');
    },
    gift(tid) { const n = P.nation(), t = S().nations[tid]; if (n.treasury < 2000) return '국고 부족'; n.treasury -= 2000; t.rel[n.id] = Math.min(100, (t.rel[n.id] || 0) + 15); n.rel[tid] = Math.min(100, (n.rel[tid] || 0) + 10); return null; },
    nuke(pid) { const n = P.nation(), pr = S().provinces[pid]; if (!Sim().atWar(n.id, pr.owner)) return '전쟁 중인 국가만 공격할 수 있습니다.'; return Sim().nuke(n, pr) ? null : '사용 가능한 핵무기가 없습니다.'; },
  };
})();
