'use strict';
// 전략 시뮬레이션: 국가 경제, 연구, 생산, 전쟁, 정치, AI
(function () {
  const G = (typeof window !== 'undefined' ? window : globalThis).G;
  const Sim = (G.Sim = { offline: false, report: [] });
  const W = () => G.World;

  // ---------------------------------------------------------------- 유틸
  Sim.N = (id) => (id >= 0 ? G.S.nations[id] : null);
  Sim.alive = () => G.S.nations.filter((n) => !n.dead);
  Sim.provsOf = (id) => G.S.provinces.filter((p) => p.owner === id);
  Sim.warsOf = (id) => G.S.wars.filter((w) => w.a === id || w.b === id);
  Sim.atWar = (a, b) => a !== b && a >= 0 && b >= 0 && G.S.wars.some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a));
  Sim.enemyOf = (w, id) => (w.a === id ? w.b : w.a);
  Sim.isPlayerNation = (n) => n && !!n.leaderPid;
  Sim.auto = (n, what) => !n.leaderPid || n.policy[what];
  const H = () => G.Hooks || {};
  Sim.title = (n) => G.LEADER_TITLE[n.gov] || '지도자';
  Sim.nname = (id) => (id >= 0 ? G.S.nations[id].name : '무주지');

  // nats: 관련 국가 id 배열 (서버가 해당 국민에게 알림)
  Sim.log = function (msg, type, nats) {
    const e = { day: G.S.day, msg, type: type || 'info', nats: Array.isArray(nats) ? nats.filter((x) => x >= 0) : [] };
    G.S.log.push(e);
    if (G.S.log.length > 500) G.S.log.splice(0, G.S.log.length - 500);
    if (H().onLog) H().onLog(e);
  };

  Sim.eff = function (n) {
    if (n._eff) return n._eff;
    const e = { ind: 0, gdp: 0, tax: 0, res: 0, stab: 0, man: 0, pow: 0, powInf: 0, powArm: 0, powArt: 0, powAir: 0, powNav: 0, aa: 0, revRes: 0, nukeDef: 0, nukePow: 0, hp: 0, fly: 0, camo: 0, garmor: 0, varmor: 0 };
    for (const id in n.techs) { const t = G.TECH[id]; if (t) for (const k in t.eff) e[k] += t.eff[k]; }
    if (n.soe) { e.man += 0.35; e.stab += 4; e.gdp -= 0.12; e.pow += 0.1; e.revRes += 0.2; }
    n._eff = e;
    return e;
  };
  Sim.has = (n, id) => !!n.techs[id];
  Sim.alienFallen = () => !!(G.S.alien && G.S.alien.fallen);
  Sim.invasionWon = () => !!(G.S.invasion && G.S.invasion.won);
  Sim.techAvail = (n, id) => !n.techs[id] && G.TECH[id].req.every((r) => n.techs[r]) && ((G.TECH[id].br !== 'fut' && G.TECH[id].br !== 'shd') || Sim.alienFallen() || id === 'shd_iron' || id === 'shd_mecha') && (G.TECH[id].br !== 'mec' || Sim.invasionWon()) && (!Sim.MINV_TECH[id] || Sim.minvWon(n));
  // 마더쉽 인베이드를 클리어한 국가만 연구 가능
  Sim.MINV_TECH = { fut_msup: 1, dd_dark: 1, wm_frame: 1 };
  Sim.minvWon = (n) => !!(n && n.minvWon);
  // 플래닛 인베이전
  Sim.invasionStart = function (reason) {
    const S = G.S;
    if (S.invasion && (S.invasion.active || S.invasion.won)) return false;
    const tot = Sim.alive().reduce((a, n) => a + Sim.power(n).total, 0);
    S.invasion = { active: true, won: false, hp: Math.max(250000, tot * 30), maxHp: Math.max(250000, tot * 30), day: S.day };
    Sim.log('👽 플래닛 인베이전! 고도로 발전한 외계 반중력 함대가 행성을 침공했습니다! ' + (reason || '') + ' — 모든 국가가 힘을 합쳐 격퇴하세요. 격퇴하면 메카 기술이 해금됩니다.', 'major', Sim.alive().map((x) => x.id));
    return true;
  };
  Sim.invasionEnd = function (nid, by) {
    const I = G.S.invasion; if (!I || !I.active) return;
    I.active = false; I.won = true; I.hp = 0; I.wonDay = G.S.day;
    Sim.alive().forEach((n) => { n.rpBank = (n.rpBank || 0) + 8000; n.stabMod += 6; });
    const n = Sim.N(nid); if (n) { n.rpBank += 30000; n.stabMod += 10; }
    Sim.log('🌍 플래닛 인베이전 격퇴! ' + (by ? by + '의 활약으로 ' : '') + '외계 침략 함대가 물러갔습니다. 메카 기술(테크트리 "메카")이 해금되었습니다!', 'major', Sim.alive().map((x) => x.id));
  };
  Sim.invasionDay = function () {
    const S = G.S, A = S.alien;
    if (!S.invasion && A && A.fallen && S.day >= (A.fallenDay || 0) + 10) Sim.invasionStart('(외계 제국 붕괴 후 잔존 함대의 보복)');
    const I = S.invasion; if (!I || !I.active) return;
    // 각국 군사력이 침략군을 깎고, 침략군은 도시를 공격
    for (const n of Sim.alive()) { const pw = Sim.power(n).total; I.hp -= pw * 1.0; if (Math.random() < 0.25) { const ps = Sim.provsOf(n.id); if (ps.length) { const p = G.pick(ps); if (Sim.domeHit && Sim.domeHit(n, p.id, 3000)) continue; p.control -= 6; p.infra = Math.max(0.5, p.infra - 0.04); Sim.attrit(n, 0.01); } } }
    if (I.hp <= 0) Sim.invasionEnd(-1, null);
  };
  // 기지 방어막 (전략 공격 흡수)
  Sim.domeTier = (n) => { const L = ['shd_blue', 'shd_beam', 'shd_plasma', 'shd_doom', 'shd_jugg']; let k = 0; L.forEach((t, i) => { if (n.techs[t]) k = i + 3; }); return k; };
  Sim.domeHit = function (n, pid, cost, jugg) {
    const tier = Sim.domeTier(n);
    if (tier < 3 || !(pid === n.capital || tier >= 4) || !n.domes || !(n.domes[pid] > 0)) return false;
    if (jugg && tier < 6) { n.domes[pid] = 0; Sim.log('🛡 ' + G.S.provinces[pid].name + '의 기지 방어막이 저거넛 캐논에 붕괴했습니다!', 'war', [n.id]); return false; }
    n.domes[pid] -= cost;
    if (n.domes[pid] <= 0) { n.domes[pid] = 0; Sim.log('🛡 ' + G.S.provinces[pid].name + '의 기지 방어막이 무너졌습니다!', 'war', [n.id]); }
    return true;
  };
  Sim.unitAvail = (n, u) => !!n.techs[G.UNITS[u].tech];
  Sim.weaponAvail = (n, w) => { const W0 = G.WEAPONS[w]; return !W0.tech || !!n.techs[W0.tech]; };

  Sim.newPolicy = function (gov, stance) {
    return {
      tax: 0.25, budget: { mil: 38, res: 22, infra: 12, welfare: 12, security: 8 },
      conscription: 'limited', stance: stance || 'defensive', focus: 'balanced', doctrine: 'balanced', nukePolicy: 'retaliation',
      autoResearch: true, autoProduction: true, autoDiplomacy: true,
    };
  };

  Sim.createNation = function (o) {
    const S = G.S, id = S.nations.length;
    const used = new Set(Sim.alive().map((n) => n.color));
    const color = o.color || G.NATION_COLORS.find((c) => !used.has(c)) || '#' + ((Math.random() * 0xffffff) | 0).toString(16).padStart(6, '0');
    const n = {
      id, name: o.name, color, gov: o.gov || 'democracy', leader: o.leader || G.genName(), leaderPid: o.leaderPid || null, dead: false, posts: {}, frontPri: {}, frontPosture: {},
      treasury: o.treasury || 5000, techs: {}, rq: [], rprog: {}, rpBank: 0, stock: {}, prodW: {}, pprog: {},
      manpower: o.manpower || 4000, stability: o.stability || 60, stabMod: 0, weariness: 0, rel: {},
      policy: Sim.newPolicy(o.gov, o.stance), founded: S.day, lastElection: S.day, lastSucc: S.day, nukedBy: {}, capital: o.capital,
      stats: {}, peaceCd: 0,
    };
    (o.techs || G.START_TECHS).forEach((t) => (n.techs[t] = true));
    G.START_TECHS.forEach((t) => (n.techs[t] = true));
    Object.assign(n.stock, o.stock || { u_inf: 10 });
    if (o.policy) Object.assign(n.policy, o.policy);
    S.nations.push(n);
    (o.provinces || []).forEach((pid) => { const p = S.provinces[pid]; p.owner = id; p.control = 100; p.unrest = 0; });
    if (n.capital === undefined && o.provinces && o.provinces.length) n.capital = o.provinces[0];
    Sim.autoProd(n);
    W().ownerDirty = true;
    return n;
  };

  // ---------------------------------------------------------------- 세계 생성
  Sim.newWorld = function (seed) {
    const S = (G.S = { version: 1, seed, day: 0, nations: [], provinces: [], wars: [], log: [], peaceOffers: [], settings: { daySec: 180 }, players: {}, orders: [], chat: [], savedAt: Date.now() });
    G.World.gen(seed);
    const r = G.rng(seed + 77);
    S.provinces = G.World.cities.map((c) => ({ id: c.id, name: c.name, owner: -1, control: 100, pop: Math.round(300 + r() * 1100), infra: 1 + r() * 0.5, coastal: G.World.coastal[c.id] }));
    const govs = ['democracy', 'constmon', 'absmon', 'junta', 'communist', 'fascist', 'theocracy', 'democracy', 'constmon', 'communist', 'junta', 'democracy', 'absmon', 'fascist'];
    const stances = ['defensive', 'opportunist', 'aggressive', 'opportunist', 'aggressive', 'defensive', 'opportunist', 'defensive', 'opportunist', 'aggressive', 'defensive', 'opportunist', 'pacifist', 'aggressive'];
    const nNat = 14, caps = [];
    const cities = G.World.cities;
    // 서로 멀리 떨어진 수도
    caps.push(Math.floor(r() * cities.length));
    while (caps.length < nNat) {
      let best = -1, bd = -1;
      cities.forEach((c) => { if (caps.includes(c.id)) return; const d = Math.min(...caps.map((k) => Math.hypot(cities[k].x - c.x, cities[k].y - c.y))); if (d > bd) { bd = d; best = c.id; } });
      caps.push(best);
    }
    const used = new Set(), TYPES = { democracy: ['공화국', '연방', '합중국'], constmon: ['왕국', '연합왕국'], absmon: ['왕국', '대공국', '제국'], junta: ['국', '군정 공화국'], communist: ['인민공화국', '사회주의 연방'], fascist: ['제국', '국가'], theocracy: ['신성국', '교국'] };
    const owned = {};
    caps.forEach((c, i) => (owned[c] = i));
    // 인접 지역 하나씩 확장
    for (let round = 0; round < 2; round++) caps.forEach((c, i) => {
      const mine = Object.keys(owned).filter((k) => owned[k] === i).map(Number);
      const cand = [...new Set(mine.flatMap((m) => G.World.adj[m]))].filter((a) => owned[a] === undefined);
      if (cand.length && r() < 0.8) owned[G.pick(cand, r)] = i;
    });
    for (let i = 0; i < nNat; i++) {
      const gov = govs.splice(Math.floor(r() * govs.length), 1)[0];
      const provs = Object.keys(owned).filter((k) => owned[k] === i).map(Number);
      const n = Sim.createNation({ name: G.World.placeName(r, used) + ' ' + G.pick(TYPES[gov], r), gov, provinces: provs, capital: caps[i], stance: stances[i], treasury: 6000 + r() * 4000, stock: { u_inf: 22 + Math.floor(r() * 10) } });
      n.policy.nukePolicy = gov === 'fascist' || gov === 'junta' ? 'firstStrike' : 'retaliation';
      n.policy.focus = G.pick(Object.keys(G.FOCUS), r);
      n.policy.doctrine = G.pick(Object.keys(G.DOCTRINES), r);
      // 초기 기술 랜덤 연구
      for (let k = 0; k < 6 + Math.floor(r() * 6); k++) { const c = G.TECHS.filter((t) => t.tier <= 3 && Sim.techAvail(n, t.id)); if (c.length) n.techs[G.pick(c, r).id] = true; }
      n._eff = null;
      Sim.autoProd(n);
      n.stability = G.GOVS[gov].stab + 5;
    }
    Sim.alive().forEach((a) => Sim.alive().forEach((b) => { if (a !== b) a.rel[b.id] = Math.round(r() * 40 - 20); }));
    Sim.log('세계가 생성되었습니다. ' + nNat + '개 국가와 ' + S.provinces.filter((p) => p.owner < 0).length + '개의 무주지.', 'major');
    G.World.ownerDirty = true;
  };

  // ---------------------------------------------------------------- 하루 진행
  // 도시 발전 단계: 국가 기술 시대 + 인프라 + 인구 + 수도
  Sim.devOf = (p) => { const n = Sim.N(p.owner); if (!n) return p.infra > 1.3 ? 1 : 0; return G.clamp(Math.round(G.era(n) * 1.1 + (p.infra - 1) * 1.6 + (p.pop > 1500 ? 0.5 : 0) + (n.capital === p.id ? 0.8 : 0) + 0.6), 0, Math.min(5, G.era(n) + 2)); };
  Sim.updateDev = function () { for (const p of G.S.provinces) { const d = Sim.devOf(p); if (p.dev !== d) { if (p.dev !== undefined && d > p.dev && Sim.N(p.owner)) Sim.log('🏙 ' + p.name + '이(가) 발전했습니다 (' + d + '단계)', 'info', [p.owner]); p.dev = d; } if (G.World.applyDev) G.World.applyDev(p.id, p.dev); } };
  // ---------------------------------------------------------------- 기지 (원하는 위치에 건설)
  Sim.bases = (n) => (n.bases = n.bases || []);
  Sim.baseCount = (n, type) => Sim.bases(n).filter((b) => b.type === type && !b.down).length;
  Sim.baseCheck = function (n, type, x, y) {
    const T0 = G.BASE_TYPES[type], Wd = G.World;
    if (!T0) return '기지 종류 오류';
    if (!n.techs[T0.tech]) return G.TECH[T0.tech].name + ' 기술이 필요합니다.';
    if (!(x > 300 && y > 300 && x < Wd.PW - 300 && y < Wd.PH - 300)) return '맵 가장자리에는 지을 수 없습니다.';
    if (Sim.bases(n).length >= 14) return '기지는 최대 14곳까지 지을 수 있습니다.';
    const pid = Wd.provAt(x, y), pr = G.S.provinces[pid];
    if (T0.water) {
      if (!Wd.isWater(x, y)) return '해양 기지는 바다(해안 근처)에 지어야 합니다.';
      if (!Wd.nearWater(x, y, 10) || Wd.ground(x, y) < -400) return '너무 깊습니다 — 해안 가까운 바다를 고르세요.';
      let land = null; for (let r = 50; r < 1200 && !land; r += 50) for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (!Wd.isWater(px, py)) { land = Wd.provAt(px, py); break; } }
      if (land === null || G.S.provinces[land].owner !== n.id) return '자국 해안 1.2km 이내 바다여야 합니다.';
    } else {
      if (!pr || pr.owner !== n.id) return '자국 영토 안에만 지을 수 있습니다.';
      if (Wd.isWater(x, y)) return '육지에 지어야 합니다.';
      const c = Wd.cities[pid]; if (Math.hypot(c.px - x, c.py - y) < c.rr * Wd.T + 60) return '도심과 너무 가깝습니다 — 도시 밖에 지으세요.';
    }
    for (const m of Sim.alive()) for (const b of Sim.bases(m)) if (Math.hypot(b.x - x, b.y - y) < 500) return '다른 기지와 너무 가깝습니다 (500m 이상).';
    return null;
  };
  Sim.buildBase = function (n, type, x, y, opts) {
    const e = Sim.baseCheck(n, type, x, y); if (e) return e;
    const T0 = G.BASE_TYPES[type];
    if (n.treasury < T0.cost) return '국고 부족 ($' + G.fmt(T0.cost) + ' 필요)';
    n.treasury -= T0.cost;
    G.S.baseSeq = (G.S.baseSeq || 0) + 1;
    const pr = G.S.provinces[G.World.provAt(x, y)];
    const b = { id: G.S.baseSeq, type, x: Math.round(x), y: Math.round(y), name: (opts && opts.name) || (pr ? pr.name : '') + ' ' + T0.name, secret: !!(opts && opts.secret && n.techs.bas_secret), down: false, built: G.S.day };
    Sim.bases(n).push(b);
    Sim.log((b.secret ? '🕵 ' : T0.icon + ' ') + n.name + '이(가) ' + (b.secret ? '비밀 ' : '') + T0.name + '을(를) 건설했습니다' + (b.secret ? '' : ' — ' + b.name), b.secret ? 'info' : 'info', [n.id]);
    return null;
  };
  Sim.baseAI = function (n) {
    if ((G.S.day + n.id * 3) % 25 !== 0 || n.treasury < 60000 || Sim.bases(n).length >= 6) return;
    const types = Object.keys(G.BASE_TYPES).filter((t) => n.techs[G.BASE_TYPES[t].tech] && t !== 'fleet' && Sim.baseCount(n, t) < (t === 'fort' ? 3 : 1));
    if (!types.length) return;
    const type = G.pick(types), ps = Sim.provsOf(n.id); if (!ps.length) return;
    for (let k = 0; k < 20; k++) {
      const c = G.World.cities[G.pick(ps).id], a = Math.random() * 6.283, d = c.rr * G.World.T + 250 + Math.random() * 900;
      let x = c.px + Math.cos(a) * d, y = c.py + Math.sin(a) * d;
      if (G.BASE_TYPES[type].water) { const w = G.World.randomWater ? G.World.randomWater(c.px, c.py, 300, 1200) : null; if (!w) continue; x = w.x; y = w.y; }
      if (!Sim.buildBase(n, type, x, y, { secret: n.techs.bas_secret && Math.random() < 0.3 })) return;
    }
  };
  Sim.day = function (offline) {
    const S = G.S;
    S.day++;
    for (const n of Sim.alive()) Sim.economy(n);
    Sim.wars();
    for (const n of Sim.alive()) { Sim.ai(n); if (Sim.auto(n, 'autoProduction')) Sim.baseAI(n); }
    for (const n of Sim.alive()) for (const b of Sim.bases(n)) { if (b.down && S.day - b.downDay >= 10) { b.down = false; Sim.log('🏗 ' + n.name + '의 ' + b.name + ' 재건 완료', 'info', [n.id]); } const pr = S.provinces[G.World.provAt(b.x, b.y)]; if (!G.BASE_TYPES[b.type].water && pr && pr.owner !== n.id && pr.owner >= 0) { const nn = Sim.N(pr.owner); n.bases = n.bases.filter((q) => q !== b); if (nn) { Sim.bases(nn).push(b); Sim.log('🏴 ' + nn.name + '이(가) ' + n.name + '의 ' + b.name + '을(를) 점령했습니다!', 'war', [n.id, nn.id]); } } }
    Sim.politics();
    Sim.space();
    Sim.allianceAI();
    Sim.updateDev();
    Sim.invasionDay();
    // 파괴된 건물 복구: 소유국이 국고로 재건 (무주지는 천천히 자연 복구)
    if (S.destroyed && S.destroyed.length) {
      const W0 = G.World, keep = [], rebuilt = {};
      for (const i of S.destroyed) {
        const pr = S.provinces[W0.prov[i]], n = pr ? Sim.N(pr.owner) : null;
        const atWar = n && Sim.warsOf(n.id).some(() => true) && pr.control < 60;
        const chance = n ? (atWar ? 0.05 : 0.22) * (n.techs.ind_auto ? 1.5 : 1) * (n.techs.fut_megastruct ? 2 : 1) : 0.04;
        if (Math.random() < chance && (!n || n.treasury > 50)) { if (n) n.treasury -= 25 + (W0.bht0 ? W0.bht0[i] : 10) * 2; rebuilt[pr ? pr.id : -1] = (rebuilt[pr ? pr.id : -1] || 0) + 1; if (H().rebuild) H().rebuild(i); }
        else keep.push(i);
      }
      S.destroyed = keep;
      const tot = Object.values(rebuilt).reduce((a, b) => a + b, 0);
      if (tot > 30) for (const pid in rebuilt) if (rebuilt[pid] > 15 && S.provinces[pid]) Sim.log('🏗 ' + S.provinces[pid].name + '에서 무너진 건물 ' + rebuilt[pid] + '채를 재건했습니다.', 'info', [S.provinces[pid].owner]);
    }
    for (const n of Sim.alive()) if (n.domes) { const mx = 15000 * Math.max(1, Sim.domeTier(n) - 2); for (const k in n.domes) n.domes[k] = Math.min(mx, n.domes[k] + mx * 0.3); }
    if (H().daily) H().daily(offline);
    for (const n of S.nations) if (!n.dead && !Sim.provsOf(n.id).length) Sim.kill(n);
  };

  Sim.economy = function (n) {
    const S = G.S, gov = G.GOVS[n.gov], eff = Sim.eff(n), pol = n.policy, cs = G.CONSCRIPT[pol.conscription];
    const provs = Sim.provsOf(n.id);
    if (!provs.length) return;
    const atWar = Sim.warsOf(n.id).length > 0;
    let gdp = 0, ic = 0, pop = 0;
    for (const p of provs) {
      const cf = 0.5 + 0.5 * p.control / 100;
      gdp += p.pop * 2 * (0.6 + 0.4 * p.infra) * cf * (p.id === n.capital ? 1.25 : 1);
      ic += p.pop * 0.025 * (0.5 + 0.5 * p.infra) * cf;
      pop += p.pop;
    }
    gdp *= (1 + eff.gdp) * gov.gdp * (1 + cs.gdp) * (atWar ? 0.95 : 1) * (1 + 0.08 * Math.min(4, Sim.baseCount(n, 'bank')));
    ic *= (1 + eff.ind) * gov.ind * (1 + 0.1 * Math.min(4, Sim.baseCount(n, 'factory')));
    const revenue = gdp * pol.tax * (1 + eff.tax);
    let upkeep = 0;
    for (const u in n.stock) upkeep += n.stock[u] * G.UNITS[u].cost * 0.003;
    const pool = Math.max(0, revenue - upkeep);
    n.treasury += revenue - upkeep;
    const b = pol.budget, bs = Math.max(100, b.mil + b.res + b.infra + b.welfare + b.security);
    const mil = (pool * b.mil) / bs, res = (pool * b.res) / bs, inf = (pool * b.infra) / bs, wel = (pool * b.welfare) / bs, sec = (pool * b.security) / bs;
    n.treasury -= res + inf + wel + sec;
    const rp = (3 + Math.sqrt(res) * 1.6) * (1 + eff.res) * gov.res * (1 + 0.15 * Math.min(4, Sim.baseCount(n, 'lab'))) * (n.techs.dd_time && n.tmRes > G.S.day ? 3 : 1);
    Sim.research(n, rp);
    const spent = Sim.produce(n, ic, mil);
    n.treasury -= spent;
    const welShare = b.welfare / bs, secShare = b.security / bs;
    // 잉여 국고 → 인프라 투자
    let invest = 0;
    if (n.treasury > 40000) { invest = (n.treasury - 40000) * 0.01; n.treasury -= invest; }
    for (const p of provs) {
      p.infra = G.clamp(p.infra + (inf + invest) / provs.length / (p.pop * 40 + 1) - 0.0004, 0.5, 3);
      p.pop *= 1 + 0.00015 + welShare * 0.0005 - (atWar ? 0.0001 : 0);
      p.control = Math.min(100, p.control + (atWar ? 0.6 : 3));
    }
    const manRate = cs.rate * (1 + eff.man) * gov.man;
    n.manpower = Math.min(pop * manRate * 2500, n.manpower + pop * manRate * 15);
    let occ = 0;
    for (const p of provs) { if (p.unrest > 0) { occ += p.unrest; p.unrest = Math.max(0, p.unrest - 0.25 - secShare); } }
    const over = Math.max(0, provs.length - 4) * 2.2;
    const target = gov.stab + eff.stab + welShare * 30 + secShare * 25 - Math.max(0, pol.tax - gov.maxTax) * 220 - n.weariness * 0.35 - cs.stab - (n.treasury < 0 ? 15 : 0) + n.stabMod - occ * 0.06 - over;
    n.stabMod *= 0.95;
    n.stability += (G.clamp(target, 0, 100) - n.stability) * 0.07;
    n.weariness = Math.max(0, n.weariness - (atWar ? 0 : 1.2));
    if (n.peaceCd > 0) n.peaceCd--;
    n.stats = { gdp, revenue, upkeep, rp, ic, mil, res, inf, wel, sec, pop, spent };
  };

  Sim.research = function (n, rp) {
    const q = n.rq;
    for (let i = q.length - 1; i >= 0; i--) if (n.techs[q[i]] || !G.TECH[q[i]]) q.splice(i, 1);
    if (!q.length && Sim.auto(n, 'autoResearch')) { const t = Sim.pickResearch(n); if (t) q.push(t); }
    let id = q.find((t) => Sim.techAvail(n, t));
    if (!id) { n.rpBank = Math.min(5000, n.rpBank + rp * 0.5); return; }
    n.rprog[id] = (n.rprog[id] || 0) + rp + n.rpBank;
    n.rpBank = 0;
    const T = G.TECH[id];
    if (n.rprog[id] >= T.cost) {
      n.rpBank = n.rprog[id] - T.cost;
      n.techs[id] = true;
      delete n.rprog[id];
      q.splice(q.indexOf(id), 1);
      n._eff = null;
      Sim.log(n.name + ' — 기술 연구 완료: ' + T.name + (T.unl.length ? ' (신규 장비 해금)' : ''), 'tech', [n.id]);
      if (T.unl.some((u) => G.UNITS[u]) && Sim.auto(n, 'autoProduction')) Sim.autoProd(n);
    }
  };

  Sim.pickResearch = function (n) {
    const fw = G.FOCUS[n.policy.focus].w;
    let best = null, bs = -1;
    for (const t of G.TECHS) {
      if (!Sim.techAvail(n, t.id)) continue;
      const s = ((fw[t.br] || 1) / (t.cost + 50)) * (0.75 + Math.random() * 0.5) * (t.br === 'nav' && !Sim.provsOf(n.id).some((p) => p.coastal) ? 0.2 : 1);
      if (s > bs) { bs = s; best = t.id; }
    }
    return best;
  };

  Sim.produce = function (n, ic, money) {
    const w = n.prodW;
    let tw = 0;
    for (const u in w) if (w[u] > 0 && Sim.unitAvail(n, u)) tw += w[u];
    if (!tw) return 0;
    let spent = 0;
    for (const u in w) {
      if (!(w[u] > 0) || !Sim.unitAvail(n, u)) continue;
      const U = G.UNITS[u], share = w[u] / tw;
      const prog = n.pprog[u] || 0;
      if (prog >= U.ic) { // 병력 부족으로 대기
        if (n.manpower >= U.man) { n.pprog[u] = prog - U.ic; n.manpower -= U.man; n.stock[u] = (n.stock[u] || 0) + 1; }
        continue;
      }
      const use = Math.min(ic * share, (money * share * U.ic) / U.cost);
      n.pprog[u] = prog + use;
      spent += (use * U.cost) / U.ic;
      while (n.pprog[u] >= U.ic && n.manpower >= U.man) { n.pprog[u] -= U.ic; n.manpower -= U.man; n.stock[u] = (n.stock[u] || 0) + 1; }
    }
    return spent;
  };

  Sim.autoProd = function (n) {
    const D = G.DOCTRINES[n.policy.doctrine].w, best = {}, second = {};
    for (const u of G.UNIT_ORDER) if (Sim.unitAvail(n, u)) { const c = G.UNITS[u].cat; if (best[c]) second[c] = best[c]; best[c] = u; }
    const coastal = Sim.provsOf(n.id).some((p) => p.coastal);
    const w = {};
    for (const c in best) {
      let wt = D[c] || 0;
      if (c === 'nav' && !coastal) wt = 0;
      if (c === 'nuke' && n.policy.nukePolicy === 'never') wt = 0;
      w[best[c]] = wt;
      if (second[c] && (c === 'inf' || c === 'arm')) w[second[c]] = wt * 0.3;
    }
    n.prodW = w;
  };

  Sim.power = function (n) {
    if (n._pw && n._pwDay === G.S.day) return n._pw;
    const eff = Sim.eff(n), gov = G.GOVS[n.gov], base = (1 + eff.pow) * gov.pow;
    const p = { atk: 0, def: 0, air: 0, airAtk: 0, aa: 0, nav: 0, nukes: 0, msl: 0, total: 0 };
    for (const u in n.stock) {
      const c = n.stock[u];
      if (c <= 0) continue;
      const U = G.UNITS[u], m = base * (1 + (eff[U.pk] || 0));
      if (U.cat === 'air' || U.cat === 'cas') { p.air += c * U.air * m; p.airAtk += c * U.atk * m; } else p.atk += c * U.atk * m;
      p.def += c * U.def * m;
      p.aa += c * U.aa * m * (1 + eff.aa);
      p.nav += c * U.nav * m;
      if (U.cat === 'nuke') p.nukes += Math.floor(c);
      if (U.cat === 'msl') p.msl += Math.floor(c);
    }
    p.total = p.atk + p.def + p.air * 1.5 + p.airAtk + p.aa + p.nav * 0.5;
    n._pw = p; n._pwDay = G.S.day;
    return p;
  };

  Sim.attrit = function (n, frac) {
    let lost = 0;
    for (const u in n.stock) {
      const U = G.UNITS[u];
      if (U.cat === 'msl' || U.cat === 'nuke') continue;
      const f = frac * (U.cat === 'air' ? 0.5 : U.cat === 'nav' ? 0.25 : 1);
      const d = n.stock[u] * f;
      n.stock[u] -= d;
      lost += d * U.man;
    }
    n._pw = null;
    n.weariness += lost / 2500;
    return lost;
  };

  // ---------------------------------------------------------------- 전쟁
  Sim.declareWar = function (a, b, reason, noChain) {
    if (Sim.atWar(a.id, b.id) || a === b) return;
    if (Sim.allied(a.id, b.id)) return;
    G.S.wars.push({ a: a.id, b: b.id, start: G.S.day });
    a.rel[b.id] = Math.min(a.rel[b.id] || 0, -60); b.rel[a.id] = Math.min(b.rel[a.id] || 0, -60);
    b.stabMod += 5; a.stabMod -= 3;
    G.S.peaceOffers = G.S.peaceOffers.filter((o) => !((o.from === a.id && o.to === b.id) || (o.from === b.id && o.to === a.id)));
    Sim.log('⚔ ' + a.name + '이(가) ' + b.name + '에 선전포고! ' + (reason || ''), 'war', [a.id, b.id]);
    // 연합: 공격받은 쪽 동맹국 자동 참전 (상호 방위)
    if (!noChain) {
      const al = Sim.allianceOf(b.id);
      if (al) for (const mid of al.members) {
        const m = Sim.N(mid);
        if (!m || m.dead || mid === b.id || mid === a.id || Sim.atWar(mid, a.id)) continue;
        if (m.leaderPid && !m.policy.autoDiplomacy) { Sim.log('📯 ' + al.name + ' 동맹국 ' + b.name + '이(가) 공격받았습니다! 외교 탭에서 참전할 수 있습니다.', 'war', [mid]); continue; }
        Sim.declareWar(m, a, '(' + al.name + ' 상호 방위 조약)', true);
      }
    }
  };
  Sim.makePeace = function (w, msg) {
    const i = G.S.wars.indexOf(w);
    if (i < 0) return;
    G.S.wars.splice(i, 1);
    const A = Sim.N(w.a), B = Sim.N(w.b);
    A.rel[B.id] = -20; B.rel[A.id] = -20;
    A.peaceCd = 60; B.peaceCd = 60;
    G.S.peaceOffers = G.S.peaceOffers.filter((o) => !((o.from === w.a && o.to === w.b) || (o.from === w.b && o.to === w.a)));
    Sim.log('🕊 ' + A.name + '와(과) ' + B.name + ' 강화 조약 체결. ' + (msg || ''), 'war', [w.a, w.b]);
  };

  Sim.fronts = function () {
    const S = G.S, out = [];
    for (const w of S.wars) {
      for (const pa of Sim.provsOf(w.a)) for (const q of W().adj[pa.id]) { const pb = S.provinces[q]; if (pb.owner === w.b) out.push({ w, pa, pb }); }
    }
    return out;
  };

  Sim.wars = function () {
    const S = G.S, fronts = Sim.fronts(), fc = {};
    const pri = (N, pid) => G.clamp(N.frontPri[pid] || 1, 0.2, 3);
    for (const f of fronts) { fc[f.w.a] = (fc[f.w.a] || 0) + pri(Sim.N(f.w.a), f.pa.id); fc[f.w.b] = (fc[f.w.b] || 0) + pri(Sim.N(f.w.b), f.pb.id); }
    const posture = (N, pid) => ({ attack: [1.35, 0.9], hold: [0.15, 1.25] }[N.frontPosture[pid]] || [1, 1]);
    const bonus = (nid, a, b) => { const fb = H().frontBonus; if (!fb) return { air: 0, atk: 0 }; const x = fb(nid, a), y = fb(nid, b); return { air: x.air + y.air, atk: x.atk + y.atk }; };
    for (const f of fronts) {
      const { w, pa, pb } = f;
      if (pa.owner !== w.a || pb.owner !== w.b) continue;
      const A = Sim.N(w.a), B = Sim.N(w.b);
      if (A.dead || B.dead) continue;
      const PA = Sim.power(A), PB = Sim.power(B), sA = pri(A, pa.id) / fc[A.id], sB = pri(B, pb.id) / fc[B.id];
      const bA = bonus(A.id, pa.id, pb.id), bB = bonus(B.id, pa.id, pb.id);
      const airA = PA.air * sA + bA.air, airB = PB.air * sB + bB.air;
      const supA = airA / (airA + airB + PB.aa * sB * 0.6 + 1), supB = airB / (airB + airA + PA.aa * sA * 0.6 + 1);
      const stA = G.STANCES[A.policy.stance], stB = G.STANCES[B.policy.stance], poA = posture(A, pa.id), poB = posture(B, pb.id);
      const offA = ((PA.atk + PA.airAtk * supA * 1.5 + (pb.coastal ? PA.nav * 0.3 : 0)) * sA * stA.off + bA.atk * supA) * poA[0];
      const offB = ((PB.atk + PB.airAtk * supB * 1.5 + (pa.coastal ? PB.nav * 0.3 : 0)) * sB * stB.off + bB.atk * supB) * poB[0];
      const fort = (p, N) => (1 + p.infra * 0.15 + (N.capital === p.id ? 0.5 : 0)) * (1 - (p.unrest || 0) / 250);
      const defA = ((PA.def + PA.airAtk * supA * 0.4) * sA * stA.def + pa.pop * 0.03 + 5) * fort(pa, A) * poA[1];
      const defB = ((PB.def + PB.airAtk * supB * 0.4) * sB * stB.def + pb.pop * 0.03 + 5) * fort(pb, B) * poB[1];
      const rA = offA / defB, rB = offB / defA;
      if (rA > 1) pb.control -= Math.min(4, (rA - 1) * 2);
      if (rB > 1) pa.control -= Math.min(4, (rB - 1) * 2);
      Sim.attrit(A, 0.006 * sA * G.clamp(offB / (offA + defA * 0.3 + 1), 0.3, 3));
      Sim.attrit(B, 0.006 * sB * G.clamp(offA / (offB + defB * 0.3 + 1), 0.3, 3));
      A.weariness += 0.25 * sA; B.weariness += 0.25 * sB;
      // 미사일 공격
      for (const [X, Y, tp] of [[A, B, pb], [B, A, pa]]) {
        if (X.policy.stance === 'pacifist' || X.policy.stance === 'defensive') continue;
        for (const m of ['u_cm', 'u_bm']) if ((X.stock[m] || 0) >= 1 && Math.random() < 0.3) {
          X.stock[m] -= 1; tp.control -= G.UNITS[m].strike * 0.15; Sim.attrit(Y, 0.002);
          if (H().onStrike && Math.random() < 0.5) H().onStrike(tp, m, X.id);
          break;
        }
      }
      if (pb.control <= 0) Sim.transfer(pb, A.id, 'war');
      else if (pa.control <= 0) Sim.transfer(pa, B.id, 'war');
    }
    // 강화
    for (const w of S.wars.slice()) {
      const A = Sim.N(w.a), B = Sim.N(w.b), dur = S.day - w.start;
      if (A.dead || B.dead) { Sim.makePeace(w); continue; }
      const aiA = Sim.auto(A, 'autoDiplomacy'), aiB = Sim.auto(B, 'autoDiplomacy');
      const wear = Math.max(A.weariness, B.weariness);
      if (aiA && aiB) {
        const p = (wear - 45) * 0.002 + (dur > 160 ? 0.01 : 0);
        if (dur > 20 && Math.random() < p) Sim.makePeace(w, '양국 모두 전쟁에 지쳤습니다.');
      } else {
        const ai = aiA ? A : aiB ? B : null, pl = ai === A ? B : A;
        if (ai && dur > 20 && ai.weariness > 45 && Math.random() < 0.03 && !S.peaceOffers.some((o) => o.from === ai.id && o.to === pl.id)) {
          S.peaceOffers.push({ from: ai.id, to: pl.id, day: S.day });
          Sim.log('📜 ' + ai.name + '이(가) ' + pl.name + '에 강화를 제안했습니다. (외교 탭에서 수락 가능)', 'war', [ai.id, pl.id]);
        }
      }
    }
    S.peaceOffers = S.peaceOffers.filter((o) => S.day - o.day < 30 && Sim.atWar(o.from, o.to));
  };

  Sim.transfer = function (p, newOwner, reason) {
    const S = G.S, old = p.owner;
    if (old === newOwner) return;
    p.owner = newOwner; p.control = 35; p.pop *= reason === 'war' ? 0.93 : 1;
    p.unrest = reason === 'war' ? 70 : reason === 'annex' ? 25 : 0;
    if (p.core === undefined) p.core = old;
    W().ownerDirty = true;
    const on = Sim.N(old), nn = Sim.N(newOwner);
    if (on) { on.stabMod -= 6; if (on.capital === p.id) { const rest = Sim.provsOf(old).sort((a, b) => b.pop - a.pop); on.capital = rest.length ? rest[0].id : -1; on.stabMod -= 15; Sim.log('🏛 ' + on.name + '의 수도 ' + p.name + '이(가) 함락되었습니다!' + (rest.length ? ' 정부가 ' + rest[0].name + '(으)로 피난했습니다.' : ''), 'major', Sim.alive().map((x) => x.id)); } }
    const mine = [old, newOwner];
    if (reason === 'war') Sim.log('🏴 ' + p.name + ' 함락! ' + (on ? on.name : '무주지') + ' → ' + (nn ? nn.name : '무주지'), 'war', mine);
    else if (reason === 'annex') Sim.log('📌 ' + (nn ? nn.name : '') + '이(가) 무주지 ' + p.name + '을(를) 병합했습니다.', 'info', mine);
    if (H().onTransfer) H().onTransfer(p, old, newOwner);
    if (on && !Sim.provsOf(old).length) Sim.kill(on, nn);
  };

  Sim.kill = function (n, by) {
    if (n.dead) return;
    n.dead = true;
    G.S.wars.filter((w) => w.a === n.id || w.b === n.id).forEach((w) => G.S.wars.splice(G.S.wars.indexOf(w), 1));
    Sim.log('☠ ' + n.name + '이(가) 멸망했습니다' + (by ? ' (' + by.name + '에 의해)' : '') + '.', 'major', [n.id]);
    n.leaderPid = null;
    if (H().onNationDied) H().onNationDied(n);
  };

  Sim.nuke = function (att, prov) {
    const S = G.S, tgt = Sim.N(prov.owner);
    const k = (prov._jugg ? ['u_juggernaut'] : ['u_icbm', 'u_nukem', 'u_ssbn', 'u_nuke']).find((u) => (att.stock[u] || 0) >= 1);
    delete prov._jugg;
    if (!k || !tgt) return false;
    if (k !== 'u_ssbn') att.stock[k] -= 1; else att.stock[k] -= 0.34;
    const teff = Sim.eff(tgt), aeff = Sim.eff(att);
    const mine = [att.id, tgt.id];
    if (Sim.domeHit(tgt, prov.id, k === 'u_juggernaut' ? 30000 : 12000, k === 'u_juggernaut')) { Sim.log('🛡 ' + tgt.name + '의 ' + prov.name + ' 기지 방어막이 ' + att.name + '의 ' + G.UNITS[k].name + '을(를) 막아냈습니다!', 'major', Sim.alive().map((x) => x.id)); return true; }
    if (tgt.techs.fut_gravsat && Math.random() < (k === 'u_juggernaut' ? 0.2 : 0.3)) { Sim.log('🛰 ' + tgt.name + '의 반중력 위성 방어막이 ' + att.name + '의 ' + G.UNITS[k].name + '을(를) 흡수했습니다!', 'major', Sim.alive().map((x) => x.id)); return true; }
    const jg = k === 'u_juggernaut';
    if (k !== 'u_nuke' && !jg && Math.random() < teff.nukeDef * 0.6) {
      Sim.log('🛡 ' + tgt.name + '이(가) ' + att.name + '의 핵미사일을 요격했습니다!', 'major', mine);
      return true;
    }
    const pow = (1 + aeff.nukePow) * (jg ? 2.5 : 1), def = 1 - Math.min(0.6, teff.nukeDef * 0.5) * (jg ? 0.5 : 1);
    prov.pop *= Math.max(0.05, 1 - 0.55 * pow * def);
    prov.pop = Math.max(20, prov.pop);
    prov.control -= 70 * def;
    prov.infra = Math.max(0.5, prov.infra - 1);
    Sim.attrit(tgt, 0.12 * pow * def);
    tgt.stabMod -= 15; att.stabMod -= 10;
    tgt.nukedBy[att.id] = true;
    Sim.alive().forEach((n) => { if (n !== att) n.rel[att.id] = Math.max(-100, (n.rel[att.id] || 0) - 50); });
    Sim.log((jg ? '⚡ ' + att.name + '이(가) ' + tgt.name + '의 ' + prov.name + '에 저거넛 캐논을 발사했습니다! 도시가 증발했습니다.' : '☢ ' + att.name + '이(가) ' + tgt.name + '의 ' + prov.name + '에 핵공격을 감행했습니다!'), 'major', Sim.alive().map((x) => x.id));
    if (H().onNuke) H().onNuke(prov, jg);
    if (prov.control <= 0) Sim.transfer(prov, att.id, 'war');
    return true;
  };

  Sim.STRIKE_UNITS = ['u_cm', 'u_bm', 'u_hyper', 'u_orbital'];
  Sim.missileStrike = function (att, prov, want) {
    const k = want && Sim.STRIKE_UNITS.includes(want) ? ((att.stock[want] || 0) >= 1 ? want : null) : Sim.STRIKE_UNITS.find((u) => (att.stock[u] || 0) >= 1);
    const tgt = Sim.N(prov.owner);
    if (!k || !tgt) return '사용 가능한 미사일이 없습니다. (순항/탄도 미사일·궤도 폭격 생산 필요)';
    att.stock[k] -= 1;
    const U = G.UNITS[k], teff = Sim.eff(tgt);
    if (Sim.domeHit(tgt, prov.id, U.strike * 60)) { Sim.log('🛡 ' + tgt.name + '의 ' + prov.name + ' 기지 방어막이 ' + att.name + '의 ' + U.name + '을(를) 막아냈습니다.', 'war', [att.id, tgt.id]); return null; }
    if (tgt.techs.fut_gravsat && Math.random() < 0.35) { Sim.log('🛰 ' + tgt.name + '의 반중력 위성이 ' + att.name + '의 ' + U.name + '을(를) 흡수했습니다.', 'war', [att.id, tgt.id]); return null; }
    if (k !== 'u_orbital' && Math.random() < (k === 'u_hyper' ? 0.15 : 1) * Math.min(0.6, Sim.power(tgt).aa / 30000 + teff.nukeDef * 0.3)) { Sim.log('🛡 ' + tgt.name + '이(가) ' + att.name + '의 ' + U.name + '을(를) 요격했습니다.', 'war', [att.id, tgt.id]); return null; }
    prov.control -= U.strike * 0.25; prov.infra = Math.max(0.5, prov.infra - U.strike / 400);
    Sim.attrit(tgt, U.strike / 6000); tgt.stabMod -= 2;
    Sim.log('🚀 ' + att.name + '의 ' + U.name + '이(가) ' + prov.name + '을(를) 타격했습니다!', 'war', [att.id, tgt.id]);
    if (H().onStrike) H().onStrike(prov, k);
    if (prov.control <= 0) Sim.transfer(prov, att.id, 'war');
    return null;
  };

  // ---------------------------------------------------------------- 연합 (동맹 블록)
  Sim.alliances = () => (G.S.alliances = G.S.alliances || []);
  Sim.allianceOf = (nid) => Sim.alliances().find((a) => a.members.includes(nid)) || null;
  Sim.allied = (a, b) => { const x = Sim.allianceOf(a); return !!(x && x.members.includes(b)); };
  Sim.createAlliance = function (founder, name) {
    if (Sim.allianceOf(founder.id)) return '이미 연합에 가입되어 있습니다.';
    const al = { id: (G.S.allianceSeq = (G.S.allianceSeq || 0) + 1), name: String(name || founder.name + ' 연합').slice(0, 24), members: [founder.id], leader: founder.id, founded: G.S.day };
    Sim.alliances().push(al);
    Sim.log('🤝 ' + al.name + ' 창설 (맹주: ' + founder.name + ')', 'major', [founder.id]);
    return null;
  };
  Sim.joinAlliance = function (n, al) {
    if (Sim.allianceOf(n.id)) return '이미 연합에 가입되어 있습니다.';
    if (al.members.some((m) => Sim.atWar(m, n.id))) return '연합 회원국과 전쟁 중입니다.';
    al.members.push(n.id);
    al.members.forEach((m) => { if (m !== n.id) { const x = Sim.N(m); x.rel[n.id] = Math.max(x.rel[n.id] || 0, 50); n.rel[m] = Math.max(n.rel[m] || 0, 50); } });
    Sim.log('🤝 ' + n.name + '이(가) ' + al.name + '에 가입했습니다. (' + al.members.length + '개국)', 'major', al.members);
    return null;
  };
  Sim.leaveAlliance = function (n) {
    const al = Sim.allianceOf(n.id);
    if (!al) return;
    al.members = al.members.filter((m) => m !== n.id);
    Sim.log('💔 ' + n.name + '이(가) ' + al.name + '에서 탈퇴했습니다.', 'major', al.members.concat([n.id]));
    if (al.leader === n.id) al.leader = al.members[0];
    if (al.members.length < 2) { G.S.alliances = Sim.alliances().filter((x) => x !== al); if (al.members.length) Sim.log('🤝 ' + al.name + ' 해체', 'major', al.members); }
  };
  // 초대 수락 판단 (AI)
  Sim.wouldJoin = function (n, al) {
    if (Sim.allianceOf(n.id) || al.members.length >= 5) return false;
    const rel = al.members.reduce((s, m) => s + (n.rel[m] || 0), 0) / al.members.length;
    const commonFoe = Sim.warsOf(n.id).some((w) => al.members.some((m) => Sim.atWar(m, Sim.enemyOf(w, n.id))));
    const threat = Sim.alive().some((x) => !al.members.includes(x.id) && x !== n && Sim.power(x).total > Sim.power(n).total * 1.5 && G.World.adj && Sim.provsOf(x.id).some((p) => G.World.adj[p.id].some((q) => G.S.provinces[q].owner === n.id)));
    return rel + (commonFoe ? 40 : 0) + (threat ? 20 : 0) > 40;
  };
  Sim.allianceAI = function () {
    if (G.S.day % 7) return;
    for (const n of Sim.alive()) {
      if (!Sim.auto(n, 'autoDiplomacy') || Math.random() > 0.3) continue;
      const mine = Sim.allianceOf(n.id);
      if (!mine) {
        const cands = Sim.alliances().filter((al) => Sim.wouldJoin(n, al));
        if (cands.length) { Sim.joinAlliance(n, G.pick(cands)); continue; }
        if (Math.random() < 0.25 && Sim.alliances().length < 6) {
          const partner = Sim.alive().filter((x) => x !== n && !Sim.allianceOf(x.id) && !x.leaderPid && (n.rel[x.id] || 0) > -5 && !Sim.atWar(n.id, x.id)).sort((a, b) => (n.rel[b.id] || 0) - (n.rel[a.id] || 0))[0];
          if (partner) { Sim.createAlliance(n, n.name.split(' ')[0] + '-' + partner.name.split(' ')[0] + ' 조약기구'); Sim.joinAlliance(partner, Sim.allianceOf(n.id)); }
        }
      } else if (Sim.alliances().length && mine.members.some((m) => Sim.atWar(m, n.id))) Sim.leaveAlliance(n);
    }
    G.S.alliances = Sim.alliances().filter((al) => { al.members = al.members.filter((m) => Sim.N(m) && !Sim.N(m).dead); return al.members.length >= 2; });
  };

  // ---------------------------------------------------------------- 우주: 외계 제국 원정
  Sim.alien = () => (G.S.alien = G.S.alien || { name: G.ALIEN.name, hp: G.ALIEN.hp, maxHp: G.ALIEN.hp, fallen: false, raids: {} });
  Sim.spacePower = (n) => { let s = 0; const e = Sim.eff(n); for (const u in n.stock) s += (n.stock[u] || 0) * (G.UNITS[u].space || 0); return s * (1 + e.pow); };
  Sim.space = function () {
    const A = Sim.alien();
    if (A.fallen) return;
    for (const n of Sim.alive()) {
      if (!n.techs.spc_xeno) continue;
      if (!n.expedition && Sim.auto(n, 'autoDiplomacy') && Sim.spacePower(n) > 4000 && Math.random() < 0.05) { n.expedition = true; Sim.log('🚀 ' + n.name + '이(가) ' + A.name + '에 대한 우주 원정을 개시했습니다!', 'major', Sim.alive().map((x) => x.id)); }
      if (!n.expedition) continue;
      const sp = Sim.spacePower(n);
      const dmg = sp * (0.8 + Math.random() * 0.4);
      A.hp -= dmg;
      n.spaceDmg = (n.spaceDmg || 0) + dmg;
      // 외계 제국 반격: 우주 함대 손실 + 지상 습격
      for (const u in n.stock) if (G.UNITS[u].space) n.stock[u] *= 0.985;
      A.raids[n.id] = (A.raids[n.id] || 0) + 1;
      if (Math.random() < 0.15) { const ps = Sim.provsOf(n.id); if (ps.length) { const p = G.pick(ps); p.control -= 8; p.infra = Math.max(0.5, p.infra - 0.05); Sim.log('👽 ' + A.name + ' 함대가 ' + n.name + '의 ' + p.name + '을(를) 궤도 폭격했습니다!', 'war', [n.id]); } }
      if (sp < 100) { n.expedition = false; Sim.log('🛰 ' + n.name + '의 우주 함대가 전멸해 원정이 중단되었습니다.', 'major', [n.id]); }
      if (A.hp <= 0) {
        A.fallen = true; A.hp = 0; A.fallenBy = n.id; A.fallenDay = G.S.day;
        n.rpBank = (n.rpBank || 0) + 60000; n.stabMod += 25;
        Sim.alive().forEach((x) => { x.expedition = false; });
        Sim.log('🌌 ' + n.name + '이(가) ' + A.name + '을(를) 몰락시켰습니다! 외계 기술이 지구에 전해져 미래 과학 연구가 가능해졌습니다.', 'major', Sim.alive().map((x) => x.id));
        return;
      }
    }
  };

  // ---------------------------------------------------------------- AI
  Sim.ai = function (n) {
    const S = G.S;
    if (Sim.auto(n, 'autoProduction') && (S.day + n.id) % 10 === 0) Sim.autoProd(n);
    // 세력 균형: 패권국 견제
    if ((S.day + n.id) % 5 === 0) {
      const all = Sim.alive(), hg = all.reduce((a, b) => (Sim.power(a).total > Sim.power(b).total ? a : b));
      const share = Sim.provsOf(hg.id).length / S.provinces.length;
      if (hg !== n && share > 0.22) {
        n.rel[hg.id] = Math.max(-100, (n.rel[hg.id] || 0) - 2);
        if (Sim.auto(n, 'autoDiplomacy') && !Sim.atWar(n.id, hg.id) && Sim.warsOf(hg.id).length && n.policy.stance !== 'pacifist' && n.peaceCd <= 0 && Math.random() < 0.15) Sim.declareWar(n, hg, '(패권국 견제 동맹 참전)');
      }
    }
    if (!n.leaderPid && (S.day + n.id * 3) % 15 === 0) Sim.aiPolicy(n);
    if (!Sim.auto(n, 'autoDiplomacy')) return;
    const st = G.STANCES[n.policy.stance], my = Sim.power(n), wars = Sim.warsOf(n.id);
    // 선전포고
    const sprawl = Sim.provsOf(n.id).length;
    if (st.war > 0 && wars.length < 2 && n.peaceCd <= 0 && Math.random() < st.war * (sprawl > 12 ? 0.25 : 1) && !(sprawl > 18 && n.stability < 60)) {
      const nb = new Set();
      Sim.provsOf(n.id).forEach((p) => W().adj[p.id].forEach((q) => { const o = S.provinces[q].owner; if (o >= 0 && o !== n.id) nb.add(o); }));
      const ratio = n.policy.stance === 'aggressive' ? 0.95 : 0.6;
      const blocP = (x) => { const al = Sim.allianceOf(x.id); return al ? al.members.reduce((s, m) => s + Sim.power(Sim.N(m)).total, 0) : Sim.power(x).total; };
      const c = [...nb].map(Sim.N).filter((t) => !t.dead && !Sim.atWar(n.id, t.id) && !Sim.allied(n.id, t.id) && (n.rel[t.id] || 0) < 25 && t.peaceCd <= 0 && blocP(t) < blocP(n) * ratio);
      if (c.length) Sim.declareWar(n, G.pick(c), '');
    }
    // 무주지 병합
    if (n.policy.stance !== 'pacifist' && n.treasury > 9000 && Math.random() < 0.015) {
      const c = [];
      Sim.provsOf(n.id).forEach((p) => W().adj[p.id].forEach((q) => { if (S.provinces[q].owner === -1) c.push(S.provinces[q]); }));
      if (c.length) { n.treasury -= 6000; Sim.transfer(G.pick(c), n.id, 'annex'); }
    }
    // 핵 사용
    if (my.nukes > 0 && n.policy.nukePolicy !== 'never') for (const w of wars) {
      const e = Sim.N(Sim.enemyOf(w, n.id));
      const retal = n.nukedBy[e.id];
      const first = n.policy.nukePolicy === 'firstStrike' && Sim.power(e).total > my.total * 1.4 && Math.random() < 0.02;
      if (retal && Math.random() < 0.15 || first) {
        const tps = Sim.provsOf(e.id);
        if (tps.length) { Sim.nuke(n, tps.sort((a, b) => b.pop - a.pop)[0]); if (retal) delete n.nukedBy[e.id]; }
        break;
      }
    }
    // 관계 변화
    for (const k in n.rel) { const v = n.rel[k]; n.rel[k] = Sim.atWar(n.id, +k) ? Math.max(-100, v - 0.5) : v + (v < 0 ? 0.3 : -0.1); }
  };

  Sim.aiPolicy = function (n) {
    const p = n.policy, gov = G.GOVS[n.gov], atWar = Sim.warsOf(n.id).length > 0;
    if (n.stability < 40 || n.treasury > 80000) p.tax = Math.max(0.12, p.tax - 0.02); else if (n.treasury < 3000 || atWar) p.tax = Math.min(gov.maxTax, p.tax + 0.02);
    const b = p.budget;
    if (atWar) Object.assign(b, { mil: 50, res: 18, infra: 8, welfare: 10, security: 10 });
    else Object.assign(b, { mil: 33, res: 25, infra: 13, welfare: 12, security: 9 });
    if (n.stability < 35) { b.welfare += 6; b.security += 6; b.mil -= 12; }
    p.conscription = atWar && n.weariness < 40 ? 'extensive' : n.manpower < 2000 ? 'limited' : 'limited';
    if (atWar && Sim.power(n).total < 0.5 * Math.max(...Sim.warsOf(n.id).map((w) => Sim.power(Sim.N(Sim.enemyOf(w, n.id))).total))) p.conscription = 'total';
  };

  // ---------------------------------------------------------------- 정치
  Sim.politics = function () {
    const S = G.S;
    for (const n of Sim.alive()) {
      const gov = G.GOVS[n.gov], eff = Sim.eff(n), provs = Sim.provsOf(n.id);
      // 반란
      if (n.stability < 20 && provs.length >= 2 && Math.random() < (20 - n.stability) * 0.0022 * (1 - Math.min(0.8, eff.revRes))) {
        const cand = provs.filter((p) => p.id !== n.capital);
        if (cand.length) Sim.rebellion(n, G.pick(cand));
      }
      // 거대 제국 분리주의: 수도에서 먼 지역일수록 독립 위험
      if (provs.length > 7 && Math.random() < (provs.length - 7) * 0.0016 * (1 - Math.min(0.7, eff.revRes)) * (n.stability < 50 ? 1 : 0.35)) {
        const cap = G.World.cities[n.capital] || G.World.cities[provs[0].id];
        const far = provs.filter((p) => p.id !== n.capital).sort((a, b) => { const A = G.World.cities[a.id], B = G.World.cities[b.id]; return Math.hypot(B.x - cap.x, B.y - cap.y) - Math.hypot(A.x - cap.x, A.y - cap.y); });
        const p0 = far[Math.floor(Math.random() * Math.min(4, far.length))];
        const group = [p0.id].concat(G.World.adj[p0.id].filter((q) => S.provinces[q].owner === n.id && q !== n.capital && Math.random() < 0.5));
        Sim.rebellion(n, p0, { provIds: group, name: p0.name + ' ' + G.pick(['독립국', '자유연방', '공화국', '해방전선']), frac: 0.16 });
        continue;
      }
      // 점령지 독립 운동
      for (const p of provs) {
        if ((p.unrest || 0) > 40 && provs.length >= 2 && p.id !== n.capital && Math.random() < (p.unrest - 40) * 0.0004 * (1 - Math.min(0.8, eff.revRes))) {
          const core = Sim.N(p.core);
          if (core && !core.dead && Sim.atWar(core.id, n.id) === false && Math.random() < 0.5) { Sim.transfer(p, core.id, 'revolt'); Sim.log('🔥 ' + p.name + ' 주민들이 봉기하여 ' + core.name + '(으)로 복귀했습니다!', 'major', [n.id, core.id]); }
          else Sim.rebellion(n, p, { name: p.name + ' 독립 공화국', frac: 0.06 });
          break;
        }
      }
      // 승계
      const since = S.day - n.lastSucc;
      if (gov.succession === 'election' && S.day - n.lastElection >= 180) Sim.election(n);
      else if (gov.succession === 'coup' && n.stability < 32 && Math.random() < 0.004 * gov.coup) Sim.aiCoup(n);
      else if (gov.succession === 'party' && since > 240 && Math.random() < 0.01) Sim.succeed(n, '당 대회에서 새 총서기가 선출되었습니다.');
      else if (gov.succession === 'hereditary' && since > 300 && Math.random() < 0.006) Sim.succeed(n, '선왕이 서거하고 후계자가 즉위했습니다.');
      if (gov.succession !== 'coup' && n.stability < 18 && Math.random() < 0.002 * gov.coup) Sim.aiCoup(n);
    }
  };

  Sim.succeed = function (n, msg) {
    n.lastSucc = G.S.day;
    if (n.leaderPid) return; // 플레이어 정권은 세습/당 체제에서 유지
    const pid = H().successor ? H().successor(n) : null;
    if (pid) { H().becomeLeader(n, pid, msg + ' 후계자로 지명되었습니다.'); return; }
    n.leader = G.genName();
    Sim.log(n.name + ': ' + msg + ' 새 ' + Sim.title(n) + ' ' + n.leader, 'politics', [n.id]);
  };

  Sim.election = function (n) {
    const S = G.S;
    n.lastElection = S.day; n.lastSucc = S.day;
    const cands = H().candidates ? H().candidates(n) : [];
    if (n.leaderPid) {
      const pop = n.stability * 0.8 + 18 - n.weariness * 0.2;
      if (Math.random() * 100 < pop) { Sim.log('🗳 ' + n.name + ' 선거: ' + n.leader + ' 재선 성공 (지지율 ' + Math.round(pop) + '%)', 'major', [n.id]); n.stabMod += 4; return; }
      H().loseLeadership(n, '선거에서 패배했습니다. (지지율 ' + Math.round(pop) + '%)');
    }
    for (const c of cands.sort((x, y) => y.chance - x.chance)) {
      if (Math.random() * 100 < c.chance) { H().becomeLeader(n, c.pid, '🗳 선거에서 승리했습니다! (당선 확률 ' + Math.round(c.chance) + '%)'); return; }
      Sim.log('🗳 ' + n.name + ' 선거: 후보 ' + c.name + ' 낙선 (당선 확률 ' + Math.round(c.chance) + '%)', 'politics', [n.id]);
    }
    if (!n.leaderPid && Math.random() < 0.5) { n.leader = G.genName(); Sim.log('🗳 ' + n.name + ' 선거: 정권 교체. 새 ' + Sim.title(n) + ' ' + n.leader, 'politics', [n.id]); }
    else if (!n.leaderPid) Sim.log('🗳 ' + n.name + ' 선거: ' + n.leader + ' 재선.', 'politics', [n.id]);
  };

  Sim.aiCoup = function (n) {
    n.lastSucc = G.S.day;
    if (n.leaderPid) {
      if (n.policy.budget.security >= 20 && Math.random() < 0.6) { Sim.log('🛡 ' + n.name + ': 군부 쿠데타 시도를 진압했습니다! (치안 예산 효과)', 'major', [n.id]); n.stabMod += 3; return; }
      H().loseLeadership(n, '군부 쿠데타로 실각했습니다!', true);
    }
    const old = n.gov;
    if (Math.random() < 0.5) n.gov = G.pick(['junta', 'fascist', 'junta']);
    n.leader = G.genName(); n.stabMod += 8; n._eff = null;
    Sim.log('💥 ' + n.name + '에서 쿠데타 발생! 새 ' + Sim.title(n) + ' ' + n.leader + (old !== n.gov ? ' (' + G.GOVS[n.gov].name + ' 수립)' : ''), 'major', [n.id]);
  };

  Sim.rebellion = function (n, p, opts) {
    opts = opts || {};
    const provs = Sim.provsOf(n.id);
    const frac = opts.frac || 0.18;
    const gov = opts.gov || G.pick(Object.keys(G.GOVS).filter((g) => g !== n.gov));
    const stock = {};
    for (const u in n.stock) { const take = n.stock[u] * frac * (opts.provIds ? opts.provIds.length : 1) / provs.length; stock[u] = take; n.stock[u] -= take; }
    const name = opts.name || p.name + ' ' + G.pick(['해방전선', '인민공화국', '자유국', '독립공화국', '혁명정부']);
    const r = Sim.createNation({ name, gov, provinces: opts.provIds || [p.id], capital: p.id, techs: Object.keys(n.techs), stock, treasury: 4000, stance: 'defensive', leaderPid: opts.leaderPid, leader: opts.leader, manpower: 2000 });
    r.stability = 55;
    n.stabMod -= 10;
    Sim.log('🔥 ' + n.name + '에서 반란 발생! ' + r.name + ' 수립.', 'major', [n.id, r.id]);
    Sim.declareWar(n, r, '반란 진압');
    return r;
  };
})();
