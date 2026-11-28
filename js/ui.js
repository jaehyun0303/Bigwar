'use strict';
(function () {
  const UI = (G.UI = { tab: 'career', view: -1, open: false });
  const $ = (id) => document.getElementById(id);
  const Sim = () => G.Sim;
  const P = () => G.P;
  const S = () => G.S;
  const e = G.esc;

  // ------------------------------------------------------------ 토스트
  UI.toast = function (msg, type) {
    const box = $('toasts');
    if (!box) return;
    const d = document.createElement('div');
    d.className = 'toast t-' + (type || 'info');
    d.textContent = msg;
    box.appendChild(d);
    while (box.children.length > 7) box.removeChild(box.firstChild);
    setTimeout(() => d.classList.add('fade'), 5500);
    setTimeout(() => d.remove(), 6500);
  };
  UI.float = function (msg) {
    const d = document.createElement('div');
    d.className = 'floater'; d.textContent = msg;
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 1600);
  };

  // ------------------------------------------------------------ HUD
  UI.hud = function () {
    const p = S().player, Game = G.Game, pe = Game.pe;
    if (!pe) return;
    const pid = G.World.provAt(pe.x, pe.y), pr = S().provinces[pid], on = Sim().N(pr.owner), n = P().nation();
    $('hud-date').textContent = G.dateStr(S().day) + ' (D+' + S().day + ')';
    const wars = on ? Sim().warsOf(on.id).length : 0;
    $('hud-loc').innerHTML = '<b>' + e(pr.name) + '</b> — ' + (on ? '<span style="color:' + on.color + '">■</span> ' + e(on.name) : '무주지 (무법지대)') + (wars ? ' <span class="warn">⚔ 전쟁 중</span>' : '') + (pr.control < 99 ? ' · 통제력 ' + Math.round(pr.control) + '%' : '');
    const hpP = Math.max(0, pe.hp / pe.maxHp);
    $('hpbar').style.width = hpP * 100 + '%';
    $('hpbar').style.background = hpP < 0.3 ? '#e33' : '#4c4';
    $('hud-money').textContent = G.money(p.money);
    $('hud-rank').innerHTML = (n ? '<span style="color:' + n.color + '">■</span> ' + e(n.name) + ' · ' : '') + '<b>' + e(P().rankName()) + '</b>' + (n && !n.player && p.rank < G.RANKS.length - 1 ? ' <small>공훈 ' + Math.floor(p.merit) + '/' + G.RANKS[p.rank + 1].merit + '</small>' : '');
    const wl = Object.keys(p.wanted).filter((k) => p.wanted[k] >= 1).map((k) => { const lv = Math.min(5, Math.ceil(p.wanted[k] / 20)); return '<span class="' + (p.wanted[k] >= 10 ? 'warn' : '') + '">' + e(S().nations[k].name) + ' ' + '★'.repeat(lv) + '</span>'; });
    $('hud-wanted').innerHTML = wl.length ? '수배: ' + wl.join(' ') : '';
    const v = pe.veh;
    if (v) {
      const ws = v.d.weapons.map((w, i) => (['LMB', 'RMB', 'SPC'][i]) + ' ' + G.WEAPONS[w].name + ' ' + (v.rl[i] > 0 ? '재장전' : v.mag[i] > 90 ? '' : v.mag[i])).join(' | ');
      $('hud-weapon').innerHTML = '<b>' + e(v.d.name) + '</b> 내구도 ' + Math.max(0, Math.round(v.hp)) + '/' + v.maxHp + ' · 속도 ' + Math.round(Math.abs(v.spd) * 0.36) + 'km/h<br><small>' + e(ws) + '</small>';
    } else {
      const W0 = G.WEAPONS[pe.weapon];
      $('hud-weapon').innerHTML = '<b>' + e(W0.name) + '</b> ' + (pe.rl > 0 ? '재장전 중...' : pe.mag + '/' + W0.mag) + '<br><small>' + p.weapons.map((w, i) => (i === p.cur ? '[' : '') + (i + 1) + ':' + G.WEAPONS[w].name + (i === p.cur ? ']' : '')).join(' ') + '</small>';
    }
    // 상호작용 안내
    let pr2 = '';
    if (Game.deadT <= 0) {
      if (pe.veh) pr2 = '[E] 하차';
      else {
        const nv = Game.nearestVehicle();
        if (nv) pr2 = '[E] ' + nv.d.name + ' 탑승' + (nv.ai === 'traffic' ? ' (차량 탈취)' : '');
        const np = Game.nearPoints();
        if (np.hq) pr2 = '[F] ' + np.hq.name + ' 정부 청사';
        if (np.armory) pr2 = '[F] 군 병기창';
        if (np.shop) pr2 = '[F] 암시장';
      }
    }
    $('prompt').textContent = pr2;
    $('prompt').style.display = pr2 ? 'block' : 'none';
    // 임무
    $('hud-missions').innerHTML = p.missions.map((m) => '▸ ' + e(m.title) + (m.need ? ' (' + m.have + '/' + m.need + ')' : '')).join('<br>');
    $('pausebadge').style.display = Game.userPause ? 'block' : 'none';
  };

  // ------------------------------------------------------------ 패널
  const TABS = [['career', '내 정보'], ['nation', '국가 현황'], ['policy', '정책'], ['tech', '테크트리'], ['military', '군수·생산'], ['diplo', '외교·전쟁'], ['world', '세계 정세'], ['missions', '임무'], ['revolution', '혁명'], ['log', '기록'], ['settings', '설정']];
  UI.viewN = function () {
    let id = UI.view;
    const p = S().player;
    if (id < 0 || !S().nations[id] || S().nations[id].dead) id = p.nation >= 0 ? p.nation : S().provinces[G.World.provAt(p.x, p.y)].owner;
    if (id < 0 || S().nations[id].dead) id = Sim().alive()[0] ? Sim().alive()[0].id : -1;
    return S().nations[id];
  };
  UI.canEdit = function () { const n = UI.viewN(); return n && n.player && S().player.nation === n.id; };
  UI.openPanel = function (tab, view) {
    if (tab) UI.tab = tab;
    if (view !== undefined) UI.view = view;
    UI.open = true;
    $('panel').classList.remove('hidden');
    UI.renderPanel();
  };
  UI.closeAll = function () {
    UI.open = false;
    $('panel').classList.add('hidden');
    $('modal').classList.add('hidden');
    $('bigmap').classList.add('hidden');
  };
  UI.anyOpen = () => UI.open || !$('modal').classList.contains('hidden') || !$('bigmap').classList.contains('hidden');
  UI.onDay = function () {
    if (UI.open && ['nation', 'military', 'world', 'tech', 'diplo', 'career', 'revolution', 'log'].includes(UI.tab) && !UI.editing) UI.renderPanel(true);
    if (!$('bigmap').classList.contains('hidden')) UI.drawBigmap();
  };

  UI.renderPanel = function (keepScroll) {
    const n = UI.viewN();
    const body = $('panel-body');
    const sc = keepScroll ? body.scrollTop : 0;
    const sel = Sim().alive().map((x) => '<option value="' + x.id + '"' + (n && x.id === n.id ? ' selected' : '') + '>' + e(x.name) + (x.player ? ' (나)' : '') + '</option>').join('');
    $('panel-tabs').innerHTML = TABS.map(([k, v]) => '<button class="tab' + (UI.tab === k ? ' on' : '') + '" data-a="tab" data-v="' + k + '">' + v + '</button>').join('') +
      '<span class="spacer"></span><label class="viewsel">보기: <select data-c="view">' + sel + '</select></label><button class="close" data-a="close">✕</button>';
    const fn = UI.tabs[UI.tab];
    body.innerHTML = fn ? fn(n) : '';
    body.scrollTop = sc;
    if (UI.tab === 'tech') UI.drawTechLines();
  };

  const stat = (k, v, cls) => '<div class="stat"><span>' + k + '</span><b class="' + (cls || '') + '">' + v + '</b></div>';
  const bar = (v, max, col) => '<div class="pbar"><div style="width:' + G.clamp((v / max) * 100, 0, 100) + '%;background:' + (col || '#4a90d9') + '"></div></div>';
  const btn = (a, v, label, dis, cls) => '<button class="btn ' + (cls || '') + '" data-a="' + a + '" data-v="' + e(v) + '"' + (dis ? ' disabled' : '') + '>' + label + '</button>';
  const selOpts = (obj, cur, nameKey) => Object.keys(obj).map((k) => '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + e(nameKey ? obj[k][nameKey] : obj[k]) + '</option>').join('');

  UI.tabs = {};
  UI.tabs.career = function () {
    const p = S().player, n = P().nation(), r = G.RANKS[p.rank];
    let h = '<h2>' + e(p.name) + '</h2><div class="grid2"><div class="card">';
    h += stat('소속', n ? '<span style="color:' + n.color + '">' + e(n.name) + '</span>' : '무국적');
    h += stat('직위', e(P().rankName()));
    if (n && !n.player) {
      const nx = G.RANKS[p.rank + 1];
      h += stat('공훈', Math.floor(p.merit) + (nx ? ' / ' + nx.merit + ' (다음: ' + nx.name + ')' : ''));
      if (nx) h += bar(p.merit - r.merit, nx.merit - r.merit, '#d4a017');
      h += stat('일급', G.money(r.salary));
      h += stat('분대 지휘', r.squad ? r.squad + '명' : '없음 (하사 이상)');
      h += stat('복무일', S().day - p.joined + '일');
    }
    h += stat('보유 자금', G.money(p.money));
    h += stat('사살 / 사망', p.kills + ' / ' + p.deaths);
    h += stat('대중 인지도', Math.round(p.popularity || 0));
    h += '</div><div class="card"><h3>오프라인 복무 정책</h3><p class="hint">게임을 끈 동안 당신의 캐릭터가 따를 방침입니다.</p>';
    h += '<select data-c="duty">' + Object.keys(G.DUTY).map((k) => '<option value="' + k + '"' + (p.duty === k ? ' selected' : '') + '>' + G.DUTY[k].name + ' — ' + G.DUTY[k].desc + '</option>').join('') + '</select>';
    h += '<h3>장비 접근 권한</h3><p class="hint">' + G.MIL_VEHICLES.map((k) => { const d = G.VEHICLES[k]; return (n && (n.player || p.rank >= d.rank) ? '✅' : '🔒') + ' ' + d.name + ' (' + G.RANKS[d.rank].name + ')'; }).join('<br>') + '</p></div></div>';
    h += '<div class="card"><h3>경력 행동</h3>';
    if (n && !n.player) {
      const gov = G.GOVS[n.gov];
      h += btn('leave', '', '전역 (국적 이탈)');
      if (gov.succession === 'election') h += btn('runElection', '', '선거 출마 ($10,000, 소령 이상)' + (p.candidate ? ' — 등록됨' : ''), p.candidate || p.rank < 10);
      h += btn('coup', '', '쿠데타 (소장 이상, 성공률 ' + Math.round(P().coupChance()) + '%)', p.rank < 14, 'danger');
      if (gov.succession === 'party' || gov.succession === 'hereditary') h += '<p class="hint">이 체제는 승계 시 고위 장성(중장 이상)이 지명될 수 있습니다.</p>';
    } else if (n && n.player) h += '<p>당신은 국가 원수입니다. "정책" 탭에서 국가를 운영하세요. 오프라인 중에는 설정한 정책대로 국가가 자동 운영됩니다.</p>';
    else h += '<p>무국적 용병입니다. 각 도시의 <b>정부 청사</b>에서 입대하거나, 무주지에서 <b>건국</b>(' + G.money(P().FOUND_COST) + ')하거나, 어디서든 <b>혁명</b>을 준비할 수 있습니다.</p>';
    h += '</div><div class="card"><h3>경력 기록</h3><div class="loglist">' + p.history.slice().reverse().map((x) => '<div>D+' + x.day + ' ' + e(x.msg) + '</div>').join('') + '</div></div>';
    return h;
  };

  UI.tabs.nation = function (n) {
    if (!n) return '<p>국가 없음</p>';
    const st = n.stats, pw = Sim().power(n), provs = Sim().provsOf(n.id), gov = G.GOVS[n.gov], eff = Sim().eff(n);
    let h = '<h2><span style="color:' + n.color + '">■</span> ' + e(n.name) + '</h2>';
    h += '<p class="hint">' + e(gov.name) + ' · ' + Sim().title(n) + ' ' + e(n.leader) + (n.player ? ' (당신)' : '') + ' · 건국 D+' + n.founded + '</p>';
    h += '<div class="grid3"><div class="card"><h3>경제</h3>';
    h += stat('국고', G.money(n.treasury), n.treasury < 0 ? 'bad' : '');
    h += stat('GDP/일', G.money(st.gdp)) + stat('세입/일', G.money(st.revenue)) + stat('군 유지비/일', G.money(st.upkeep));
    h += stat('공업력(IC)/일', Math.round(st.ic || 0)) + stat('연구력(RP)/일', Math.round(st.rp || 0));
    h += stat('인구', G.fmt((st.pop || 0) * 1000)) + stat('병력 자원', G.fmt(n.manpower));
    h += '</div><div class="card"><h3>정치</h3>';
    h += stat('안정도', Math.round(n.stability) + '%', n.stability < 30 ? 'bad' : '') + bar(n.stability, 100, n.stability < 30 ? '#e33' : '#4c4');
    h += stat('전쟁 피로도', Math.round(n.weariness)) + stat('세율', G.pct(n.policy.tax) + ' (한계 ' + G.pct(gov.maxTax) + ')');
    h += stat('징병', G.CONSCRIPT[n.policy.conscription].name) + stat('외교 성향', G.STANCES[n.policy.stance].name);
    if (gov.succession === 'election') h += stat('다음 선거', Math.max(0, 180 - (S().day - n.lastElection)) + '일 후');
    h += '</div><div class="card"><h3>군사력</h3>';
    h += stat('종합 전투력', G.fmt(pw.total)) + stat('지상 공격/방어', G.fmt(pw.atk) + ' / ' + G.fmt(pw.def)) + stat('공군 / 방공', G.fmt(pw.air) + ' / ' + G.fmt(pw.aa)) + stat('해군', G.fmt(pw.nav)) + stat('미사일 / 핵', pw.msl + ' / ' + pw.nukes);
    h += stat('연구 완료 기술', Object.keys(n.techs).length + ' / ' + G.TECHS.length);
    h += '</div></div><div class="card"><h3>영토 (' + provs.length + ')</h3><table><tr><th>지역</th><th>인구</th><th>인프라</th><th>통제력</th><th>해안</th></tr>';
    provs.forEach((p) => (h += '<tr><td>' + (n.capital === p.id ? '★ ' : '') + e(p.name) + '</td><td>' + G.fmt(p.pop * 1000) + '</td><td>' + p.infra.toFixed(2) + '</td><td>' + Math.round(p.control) + '%</td><td>' + (p.coastal ? '⚓' : '') + '</td></tr>'));
    h += '</table></div><div class="card"><h3>기술 보정</h3><p class="hint">' + (G.effText(Object.fromEntries(Object.entries(eff).filter(([, v]) => v))) || '없음') + '</p></div>';
    return h;
  };

  UI.tabs.policy = function (n) {
    if (!n) return '';
    const ed = UI.canEdit(), pol = n.policy, b = pol.budget, dis = ed ? '' : ' disabled';
    const sum = b.mil + b.res + b.infra + b.welfare + b.security;
    let h = '<h2>국가 정책 — ' + e(n.name) + '</h2>' + (ed ? '<p class="hint">설정한 정책은 온라인/오프라인 모두 적용됩니다. 오프라인 동안 국가는 이 방침에 따라 자동 운영됩니다.</p>' : '<p class="warn">국가 원수만 정책을 변경할 수 있습니다. (열람 전용)</p>');
    h += '<div class="grid2"><div class="card"><h3>재정</h3>';
    h += '<label>세율: <b>' + G.pct(pol.tax) + '</b> (정체 한계 ' + G.pct(G.GOVS[n.gov].maxTax) + ', 초과 시 안정도 급락)<input type="range" min="0" max="60" value="' + Math.round(pol.tax * 100) + '" data-c="tax"' + dis + '></label>';
    h += '<h3>예산 배분 (세입 대비, 합계 ' + sum + '%' + (sum > 100 ? ' → 비례 축소' : sum < 100 ? ' · 잔여는 국고 적립' : '') + ')</h3>';
    for (const [k, lbl] of [['mil', '국방 (생산)'], ['res', '연구 개발'], ['infra', '인프라'], ['welfare', '복지'], ['security', '치안·정보']]) h += '<label>' + lbl + ': <b>' + b[k] + '%</b><input type="range" min="0" max="80" value="' + b[k] + '" data-c="budget" data-k="' + k + '"' + dis + '></label>';
    h += '</div><div class="card"><h3>국가 방침</h3>';
    h += '<label>징병 제도<select data-c="pol" data-k="conscription"' + dis + '>' + selOpts(G.CONSCRIPT, pol.conscription, 'name') + '</select></label>';
    h += '<label>외교 성향<select data-c="pol" data-k="stance"' + dis + '>' + selOpts(G.STANCES, pol.stance, 'name') + '</select></label>';
    h += '<label>연구 방향 (자동 연구)<select data-c="pol" data-k="focus"' + dis + '>' + selOpts(G.FOCUS, pol.focus, 'name') + '</select></label>';
    h += '<label>군 편제 교리 (자동 생산)<select data-c="pol" data-k="doctrine"' + dis + '>' + selOpts(G.DOCTRINES, pol.doctrine, 'name') + '</select></label>';
    h += '<label>핵 사용 정책<select data-c="pol" data-k="nukePolicy"' + dis + '>' + selOpts(G.NUKE_POLICY, pol.nukePolicy) + '</select></label>';
    h += '<h3>자동 운영 (오프라인 포함)</h3>';
    for (const [k, lbl] of [['autoResearch', '자동 연구 — 대기열이 비면 연구 방향에 따라 선택'], ['autoProduction', '자동 생산 — 군 편제 교리에 따라 생산 비중 설정'], ['autoDiplomacy', '자동 외교 — 외교 성향에 따라 선전포고/강화/병합/핵 결정']]) h += '<label class="chk"><input type="checkbox" data-c="auto" data-k="' + k + '"' + (pol[k] ? ' checked' : '') + dis + '> ' + lbl + '</label>';
    h += '</div></div>';
    if (ed) {
      h += '<div class="grid2"><div class="card"><h3>정체 변경</h3><p class="hint">체제 전환은 큰 혼란(안정도 -28)을 야기합니다.</p><select id="govsel">' + selOpts(G.GOVS, n.gov, 'name') + '</select> ' + btn('changeGov', '', '정체 변경', false, 'danger');
      h += '<div class="hint">' + Object.keys(G.GOVS).map((k) => '<b>' + G.GOVS[k].name + '</b>: ' + G.GOVS[k].desc).join('<br>') + '</div></div>';
      h += '<div class="card"><h3>국고 ↔ 개인 자금</h3><input type="number" id="amt" value="5000" min="0" step="1000"> ' + btn('withdraw', '', '국고에서 인출 (부패)') + btn('deposit', '', '사재 헌납') + '</div></div>';
    }
    return h;
  };

  UI.tabs.tech = function (n) {
    if (!n) return '';
    const ed = UI.canEdit();
    const brs = Object.keys(G.BRANCHES);
    let h = '<div class="techtop"><div><h2>테크트리 — ' + e(n.name) + '</h2><p class="hint">연구력 ' + Math.round(n.stats.rp || 0) + ' RP/일 · ' + (ed ? '클릭: 연구 대기열 추가/제거 (선행 기술 자동 포함)' : '열람 전용') + ' · 초록=완료, 파랑=연구 가능, 노랑=연구 중, 회색=잠김</p>';
    h += '<div class="queue">대기열: ' + (n.rq.length ? n.rq.map((t, i) => '<span class="qitem">' + (i + 1) + '. ' + e(G.TECH[t].name) + ' ' + Math.floor(((n.rprog[t] || 0) / G.TECH[t].cost) * 100) + '%' + (ed ? ' <a data-a="unq" data-v="' + t + '">✕</a>' : '') + '</span>').join('') : '<i>비어 있음' + (n.policy.autoResearch || !n.player ? ' (자동 연구)' : ' — 연구 정지 중!') + '</i>') + '</div></div>';
    h += '<div id="techdetail" class="card">기술 위에 마우스를 올리면 상세 정보가 표시됩니다.</div></div>';
    h += '<div class="techwrap"><svg id="techsvg"></svg><table class="techtree"><tr><th></th>';
    for (let t = 0; t <= G.MAX_TIER; t++) h += '<th>' + (t === 0 ? '기초' : t + '단계') + '</th>';
    h += '</tr>';
    for (const br of brs) {
      h += '<tr><th class="brname" style="color:' + G.BRANCHES[br].color + '">' + G.BRANCHES[br].name + '</th>';
      for (let t = 0; t <= G.MAX_TIER; t++) {
        h += '<td>';
        for (const x of G.TECHS) {
          if (x.br !== br || x.tier !== t) continue;
          const done = n.techs[x.id], avail = Sim().techAvail(n, x.id), qi = n.rq.indexOf(x.id), prog = n.rprog[x.id] || 0;
          const cls = done ? 'done' : qi === 0 || (qi >= 0 && avail && prog > 0) ? 'cur' : avail ? 'avail' : 'lock';
          h += '<div class="tnode ' + cls + '" id="tn_' + x.id + '" data-a="tech" data-v="' + x.id + '" data-h="' + x.id + '" style="border-color:' + G.BRANCHES[br].color + '">' + e(x.name) + (qi >= 0 ? '<span class="qn">' + (qi + 1) + '</span>' : '') + '<small>' + (done ? '완료' : x.cost + ' RP') + '</small>' + (!done && prog ? bar(prog, x.cost, '#fc4') : '') + '</div>';
        }
        h += '</td>';
      }
      h += '</tr>';
    }
    h += '</table></div>';
    return h;
  };
  UI.techDetail = function (id) {
    const x = G.TECH[id], n = UI.viewN(), d = $('techdetail');
    if (!d || !x) return;
    const unl = x.unl.map((u) => (G.UNITS[u] ? '🛡 ' + G.UNITS[u].name : G.WEAPONS[u.slice(2)] ? '🔫 ' + G.WEAPONS[u.slice(2)].name : u)).join(', ');
    const veh = G.MIL_VEHICLES.filter((k) => G.VEHICLES[k].units.some((u) => x.unl.includes(u))).map((k) => '🚙 ' + G.VEHICLES[k].name + ' 탑승');
    d.innerHTML = '<b style="color:' + G.BRANCHES[x.br].color + '">[' + G.BRANCHES[x.br].name + '] ' + e(x.name) + '</b> — ' + x.cost + ' RP' + (n.techs[id] ? ' ✅' : '') + '<br>' + e(x.desc) +
      (x.req.length ? '<br>선행: ' + x.req.map((r) => (n.techs[r] ? '✅' : '❌') + e(G.TECH[r].name)).join(', ') : '') +
      (Object.keys(x.eff).length ? '<br>효과: ' + G.effText(x.eff) : '') + (unl || veh.length ? '<br>해금: ' + [unl].concat(veh).filter(Boolean).join(', ') : '');
  };
  UI.drawTechLines = function () {
    const svg = $('techsvg'), wrap = svg && svg.parentElement;
    if (!svg) return;
    const tbl = wrap.querySelector('table');
    svg.setAttribute('width', tbl.offsetWidth); svg.setAttribute('height', tbl.offsetHeight);
    const n = UI.viewN();
    let s = '';
    const pos = (id) => { const el = $('tn_' + id); return el ? { x: el.offsetLeft + tbl.offsetLeft, y: el.offsetTop + tbl.offsetTop, w: el.offsetWidth, h: el.offsetHeight, el } : null; };
    // offsetLeft relative to offsetParent (td) — compute via bounding rects instead
    const wr = wrap.getBoundingClientRect();
    const rp = (id) => { const el = $('tn_' + id); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left - wr.left + wrap.scrollLeft, y: r.top - wr.top + wrap.scrollTop, w: r.width, h: r.height }; };
    for (const x of G.TECHS) {
      const b = rp(x.id);
      if (!b) continue;
      for (const r of x.req) {
        const a = rp(r);
        if (!a) continue;
        const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x, y2 = b.y + b.h / 2, mx = (x1 + x2) / 2;
        const col = n.techs[r] ? (n.techs[x.id] ? '#3c6' : '#58a') : '#555';
        s += '<path d="M' + x1 + ',' + y1 + ' C' + mx + ',' + y1 + ' ' + mx + ',' + y2 + ' ' + x2 + ',' + y2 + '" stroke="' + col + '" fill="none" stroke-width="1.5" opacity="0.6"/>';
      }
    }
    svg.innerHTML = s;
    void pos;
  };

  UI.tabs.military = function (n) {
    if (!n) return '';
    const ed = UI.canEdit(), pw = Sim().power(n);
    let h = '<h2>군수·생산 — ' + e(n.name) + '</h2><p class="hint">일일 공업력 ' + Math.round(n.stats.ic || 0) + ' IC · 국방 예산 ' + G.money(n.stats.mil) + '/일 · 병력 자원 ' + G.fmt(n.manpower) + (ed ? ' · 생산 비중(가중치)을 조정하세요. ' + (n.policy.autoProduction ? '<span class="warn">자동 생산이 켜져 있어 10일마다 교리에 따라 재설정됩니다.</span>' : '') : '') + '</p>';
    h += '<table><tr><th>부대/장비</th><th>분류</th><th>보유</th><th>비용</th><th>IC</th><th>병력</th><th>공/방/공군/방공/해군</th><th>생산 진행</th><th>생산 비중</th></tr>';
    for (const u of G.UNIT_ORDER) {
      const U = G.UNITS[u], av = Sim().unitAvail(n, u), cnt = n.stock[u] || 0;
      if (!av && cnt < 0.01) continue;
      const w = n.prodW[u] || 0;
      h += '<tr><td>' + e(U.name) + '</td><td>' + G.CAT_NAMES[U.cat] + '</td><td><b>' + (cnt >= 10 ? Math.floor(cnt) : cnt.toFixed(1)) + '</b></td><td>' + G.money(U.cost) + '</td><td>' + U.ic + '</td><td>' + U.man + '</td><td>' + [U.atk, U.def, U.air, U.aa, U.nav].join('/') + '</td><td>' + (av ? bar(n.pprog[u] || 0, U.ic, '#fc4') : '-') + '</td><td>' + (av ? (ed ? btn('pw', u + ':-1', '−') + ' <b>' + (+w).toFixed(1) + '</b> ' + btn('pw', u + ':1', '+') : (+w).toFixed(1)) : '미개발') + '</td></tr>';
    }
    h += '</table>';
    h += '<div class="card"><h3>전투력 요약</h3>' + stat('지상 공격', G.fmt(pw.atk)) + stat('지상 방어', G.fmt(pw.def)) + stat('제공력', G.fmt(pw.air)) + stat('항공 타격', G.fmt(pw.airAtk)) + stat('방공', G.fmt(pw.aa)) + stat('해군', G.fmt(pw.nav)) + '</div>';
    return h;
  };

  UI.tabs.diplo = function (n) {
    if (!n) return '';
    const ed = UI.canEdit(), S0 = S();
    let h = '<h2>외교·전쟁 — ' + e(n.name) + '</h2>';
    const offers = S0.peaceOffers.filter((o) => o.to === n.id);
    if (offers.length) h += '<div class="card"><h3>📜 강화 제안</h3>' + offers.map((o) => e(S0.nations[o.from].name) + ' — ' + (ed ? btn('acceptPeace', o.from, '수락') : '')).join('<br>') + '</div>';
    h += '<table><tr><th>국가</th><th>정체</th><th>관계</th><th>전투력</th><th>상태</th>' + (ed ? '<th>행동</th>' : '') + '</tr>';
    const myP = Sim().power(n).total;
    for (const o of Sim().alive()) {
      if (o === n) continue;
      const war = Sim().atWar(n.id, o.id), rel = Math.round(n.rel[o.id] || 0);
      const nb = Sim().provsOf(n.id).some((p) => G.World.adj[p.id].some((q) => S0.provinces[q].owner === o.id));
      h += '<tr><td><span style="color:' + o.color + '">■</span> ' + e(o.name) + (o.player ? ' (나)' : '') + '</td><td>' + G.GOVS[o.gov].name + '</td><td class="' + (rel < -30 ? 'bad' : rel > 30 ? 'good' : '') + '">' + rel + '</td><td>' + G.fmt(Sim().power(o).total) + ' (' + Math.round((Sim().power(o).total / (myP + 1)) * 100) + '%)</td><td>' + (war ? '<span class="bad">⚔ 전쟁 (' + (S0.day - Sim().warsOf(n.id).find((w) => w.a === o.id || w.b === o.id).start) + '일)</span>' : nb ? '국경 인접' : '') + '</td>';
      if (ed) h += '<td>' + (war ? btn('peace', o.id, '강화 제안') : btn('war', o.id, '선전포고', false, 'danger') + btn('gift', o.id, '원조 $2000')) + '</td>';
      h += '</tr>';
    }
    h += '</table>';
    if (ed) {
      const ann = [];
      Sim().provsOf(n.id).forEach((p) => G.World.adj[p.id].forEach((q) => { if (S0.provinces[q].owner === -1 && !ann.includes(q)) ann.push(q); }));
      h += '<div class="grid2"><div class="card"><h3>무주지 병합 (국고 $6,000)</h3>' + (ann.length ? ann.map((q) => btn('annex', q, e(S0.provinces[q].name) + ' 병합')).join('') : '<p class="hint">인접한 무주지가 없습니다.</p>') + '</div>';
      const pw = Sim().power(n);
      h += '<div class="card"><h3>☢ 핵 공격 (보유 ' + pw.nukes + ')</h3>';
      if (pw.nukes > 0) {
        const tg = S0.provinces.filter((p) => p.owner >= 0 && Sim().atWar(n.id, p.owner));
        h += tg.length ? tg.map((p) => btn('nuke', p.id, '☢ ' + e(p.name) + ' (' + e(S0.nations[p.owner].name) + ')', false, 'danger')).join('') : '<p class="hint">전쟁 중인 적이 없습니다.</p>';
        h += '<p class="warn">핵 사용 시 전 세계 국가와의 관계가 크게 악화되고 안정도가 하락합니다.</p>';
      } else h += '<p class="hint">핵무기가 없습니다. 핵 기술(원자폭탄 등)을 연구하고 생산하세요.</p>';
      h += '</div></div>';
    }
    const wars = S0.wars;
    h += '<div class="card"><h3>세계의 전쟁 (' + wars.length + ')</h3>' + (wars.map((w) => e(S0.nations[w.a].name) + ' ⚔ ' + e(S0.nations[w.b].name) + ' — ' + (S0.day - w.start) + '일째').join('<br>') || '평화') + '</div>';
    return h;
  };

  UI.tabs.world = function () {
    const S0 = S();
    let h = '<h2>세계 정세</h2><table><tr><th>국가</th><th>정체</th><th>지도자</th><th>영토</th><th>인구</th><th>GDP/일</th><th>전투력</th><th>안정도</th><th>기술</th><th>성향</th></tr>';
    for (const n of Sim().alive().sort((a, b) => Sim().power(b).total - Sim().power(a).total)) {
      h += '<tr><td><a data-a="viewN" data-v="' + n.id + '"><span style="color:' + n.color + '">■</span> ' + e(n.name) + '</a>' + (n.player ? ' 👑' : '') + '</td><td>' + G.GOVS[n.gov].name + '</td><td>' + e(n.leader) + '</td><td>' + Sim().provsOf(n.id).length + '</td><td>' + G.fmt((n.stats.pop || 0) * 1000) + '</td><td>' + G.money(n.stats.gdp) + '</td><td>' + G.fmt(Sim().power(n).total) + '</td><td class="' + (n.stability < 30 ? 'bad' : '') + '">' + Math.round(n.stability) + '%</td><td>' + Object.keys(n.techs).length + '</td><td>' + G.STANCES[n.policy.stance].name + '</td></tr>';
    }
    h += '</table><div class="card"><h3>지역</h3><table><tr><th>지역</th><th>소유</th><th>인구</th><th>통제력</th></tr>';
    S0.provinces.forEach((p) => (h += '<tr><td>' + e(p.name) + '</td><td>' + e(Sim().nname(p.owner)) + '</td><td>' + G.fmt(p.pop * 1000) + '</td><td>' + Math.round(p.control) + '%</td></tr>'));
    return h + '</table></div>';
  };

  UI.tabs.missions = function () {
    const p = S().player;
    let h = '<h2>진행 중인 임무 (' + p.missions.length + '/4)</h2><p class="hint">새 임무는 각 도시의 정부 청사(F)에서 받을 수 있습니다. 무국적일 때는 용병 계약을 받습니다.</p>';
    h += p.missions.map((m, i) => '<div class="card">' + e(m.title) + (m.need ? ' — ' + m.have + '/' + m.need : '') + '<br><small>보상 ' + G.money(m.reward) + (m.merit ? ' · 공훈 ' + m.merit : '') + (m.expires ? ' · 기한 D+' + m.expires : '') + ' · 의뢰: ' + e(Sim().nname(m.giver)) + '</small> ' + btn('dropM', i, '포기') + '</div>').join('') || '<p>없음</p>';
    return h;
  };

  UI.tabs.revolution = function () {
    const p = S().player, rv = p.rev, pid = G.World.provAt(p.x, p.y), pr = S().provinces[pid], here = Sim().N(pr.owner);
    let h = '<h2>혁명</h2><p class="hint">정권이 불안정할수록 지지를 모으기 쉽습니다. 정보기관 기술과 치안 예산은 적발 확률을 높입니다. 지지율 50% 이상인 지역은 혁명 개시 시 독립하며, 전 지역이 50%를 넘으면 정권을 통째로 무너뜨립니다.</p>';
    if (!here) h += '<p class="warn">현재 위치는 무주지입니다. 이곳에서는 건국이 가능합니다 (정부 청사).</p>';
    else if (here.player) h += '<p class="warn">자신의 국가입니다.</p>';
    else {
      h += '<div class="card"><h3>현재 위치: ' + e(pr.name) + ' (' + e(here.name) + ', 안정도 ' + Math.round(here.stability) + '%)</h3>';
      h += '지지율: <b>' + Math.round(rv.target === here.id ? rv.support[pid] || 0 : 0) + '%</b>' + bar(rv.target === here.id ? rv.support[pid] || 0 : 0, 100, '#e33') + '<br>';
      if (rv.target >= 0 && rv.target !== here.id) h += '<p class="warn">다른 국가(' + e(S().nations[rv.target].name) + ')에 대한 혁명 조직이 해산됩니다.</p>';
      h += btn('rev', 'cell', '지하 조직 확장 ($1,500)') + btn('rev', 'prop', '선전물 배포 ($300)') + btn('rev', 'bribe', '관료 매수 ($5,000)') + btn('rev', 'arms', '무기 밀반입 ($3,000)') + '</div>';
    }
    if (rv.target >= 0) {
      const t = S().nations[rv.target];
      h += '<div class="card"><h3>대상: ' + e(t.name) + '</h3><table><tr><th>지역</th><th>지지율</th></tr>';
      Sim().provsOf(t.id).forEach((q) => (h += '<tr><td>' + e(q.name) + '</td><td>' + Math.round(rv.support[q.id] || 0) + '% ' + bar(rv.support[q.id] || 0, 100, '#e33') + '</td></tr>'));
      h += '</table>무기 비축: ' + Math.round(rv.arms * 100) + '% (혁명 시 이탈 병력 증가)<br>';
      const ids = P().revProvinces();
      h += '<h3>혁명 개시</h3>국명: <input id="revname" value="' + e(pr.name) + ' 혁명 공화국"> 정체: <select id="revgov">' + selOpts(G.GOVS, 'democracy', 'name') + '</select> ' + btn('revolution', '', '🔥 혁명 개시 (' + ids.length + '개 지역)', !ids.length, 'danger') + '</div>';
    }
    return h;
  };

  UI.tabs.log = function () {
    return '<h2>기록</h2><div class="loglist">' + S().log.slice().reverse().slice(0, 250).map((x) => '<div class="l-' + x.type + (x.mine ? ' mine' : '') + '">D+' + x.day + ' ' + e(x.msg) + '</div>').join('') + '</div>';
  };

  UI.tabs.settings = function () {
    const st = S().settings;
    return '<h2>설정</h2><div class="grid2"><div class="card"><h3>시간</h3>' +
      '<label>온라인: 하루 = <input type="number" min="1" max="60" value="' + st.daySec + '" data-c="set" data-k="daySec"> 초</label>' +
      '<label>오프라인: 하루 = <input type="number" min="0.1" max="60" step="0.1" value="' + st.offlineMinPerDay + '" data-c="set" data-k="offlineMinPerDay"> 분</label>' +
      '<label>오프라인 최대 진행: <input type="number" min="0" max="5000" value="' + st.offlineCap + '" data-c="set" data-k="offlineCap"> 일</label>' +
      '<p class="hint">게임을 끈 동안 흐른 시간만큼 세계가 진행되며, 당신의 국가와 캐릭터는 설정된 정책에 따라 행동합니다.</p></div>' +
      '<div class="card"><h3>저장</h3>' + btn('save', '', '지금 저장') + btn('export', '', '세이브 내보내기') + btn('import', '', '세이브 불러오기') + btn('wipe', '', '세이브 삭제 후 새 게임', false, 'danger') + '<p class="hint">자동 저장: 20초마다 및 창을 닫을 때.</p></div></div>' +
      '<div class="card"><h3>조작법</h3><p>WASD 이동 · 마우스 조준 · 좌클릭 사격 · Shift 달리기 · R 재장전 · 1~8 무기 교체 · E 차량 탑승/하차 · F 상호작용(청사/병기창/암시장)<br>' +
      '차량: W/S 가속·후진, A/D 조향, 마우스 포탑 조준 · 헬기: WASD 이동, 마우스 방향 · 전투기: W 가속, S 감속, A/D 선회, 좌/우클릭/스페이스 무장<br>' +
      'Tab 국가 패널 · T 테크트리 · C 내 정보 · J 임무 · M 전략 지도 · P 일시정지 · 휠 확대/축소 · Esc 닫기</p></div>';
  };

  // ------------------------------------------------------------ 모달 (청사/병기창/암시장)
  UI.modal = function (html) {
    $('modal-body').innerHTML = html + '<div class="mfoot"><button class="btn" data-a="closeModal">닫기 (Esc)</button></div>';
    $('modal').classList.remove('hidden');
  };
  UI.openHQ = function (cid) {
    UI.ctxCity = cid;
    const p = S().player, pr = S().provinces[cid], o = Sim().N(pr.owner), my = P().nation();
    let h = '<h2>' + e(pr.name) + ' ' + (o ? '정부 청사' : '시청') + '</h2>';
    if (!o) {
      h += '<p>이 지역은 어느 국가에도 속하지 않은 <b>무주지</b>입니다. 무장 강도단이 활개칩니다.</p>';
      if (!P().isLeader()) {
        h += '<div class="card"><h3>🏛 건국 (' + G.money(P().FOUND_COST) + ')</h3>국명: <input id="fname" value="' + e(pr.name) + ' 공화국"> 정체: <select id="fgov">' + selOpts(G.GOVS, 'democracy', 'name') + '</select> ' + btn('found', cid, '건국 선포', p.money < P().FOUND_COST) + (p.money < P().FOUND_COST ? '<p class="hint">자금 부족: 보유 ' + G.money(p.money) + '</p>' : '') + '</div>';
      } else h += '<p class="hint">국가 원수는 외교 탭에서 인접 무주지를 병합할 수 있습니다.</p>';
      UI.offers = P().genOffers(-1, true).filter((m) => m.type === 'bandit').map((m) => Object.assign(m, { giver: -1, title: pr.name + ' 주민 의뢰: 강도단 소탕' }));
    } else {
      h += '<p><span style="color:' + o.color + '">■</span> <b>' + e(o.name) + '</b> · ' + G.GOVS[o.gov].name + ' · ' + Sim().title(o) + ' ' + e(o.leader) + ' · 안정도 ' + Math.round(o.stability) + '%</p>';
      const hostile = G.Game.playerHostile(o.id);
      if (hostile) h += '<p class="warn">⚠ 이 국가는 당신에게 적대적입니다!</p>';
      if (my && my.id === o.id) {
        h += btn('heal', '', '의무실 치료 (무료)') + btn('openPanel', 'nation', '국가 패널 열기');
        UI.offers = P().genOffers(o.id, false);
      } else if (!my && !hostile) {
        h += '<div class="card"><h3>🎖 입대</h3><p>이병으로 입대합니다. 공을 세우면 승진하며, 고위 장성이 되면 정권을 노릴 수 있습니다.</p>' + btn('join', o.id, o.name + ' 군 입대') + '</div>';
        UI.offers = P().genOffers(o.id, true);
      } else UI.offers = hostile ? [] : P().genOffers(o.id, true);
    }
    if (UI.offers && UI.offers.length) h += '<div class="card"><h3>📋 ' + (my && o && my.id === o.id ? '군 임무' : '용병 계약') + '</h3>' + UI.offers.map((m, i) => '<div>' + e(m.title) + ' — ' + G.money(m.reward) + (m.merit && my && o && my.id === o.id ? ' · 공훈 ' + m.merit : '') + ' ' + btn('acceptM', i, '수락') + '</div>').join('') + '</div>';
    UI.modal(h);
  };
  UI.openArmory = function (cid) {
    const p = S().player, pr = S().provinces[cid], n = P().nation();
    let h = '<h2>' + e(pr.name) + ' 군 병기창</h2>';
    if (!n || pr.owner !== n.id) { UI.modal(h + '<p class="warn">소속 국가의 병기창이 아닙니다. 민간인은 출입할 수 없습니다.</p>'); return; }
    const rk = n.player ? 99 : p.rank;
    const wr = { pistol: 0, shotgun: 0, rifle: 0, smg: 1, ar: 2, lmg: 3, sniper: 4, rpg: 4 };
    h += '<div class="card"><h3>개인 화기 지급</h3>' + G.PERSONAL_WEAPONS.map((w) => { const W0 = G.WEAPONS[w], ok = Sim().weaponAvail(n, w), has = p.weapons.includes(w); return '<div>' + e(W0.name) + ' (' + G.RANKS[wr[w]].name + '+) ' + (has ? '✅ 보유' : !ok ? '🔒 미개발' : btn('getW', w, '수령', rk < wr[w])) + '</div>'; }).join('') + '</div>';
    h += '<div class="card"><h3>장비 출고 (국가 재고에서 차감)</h3>' + G.MIL_VEHICLES.map((k) => { const d = G.VEHICLES[k], st = d.units.reduce((s, u) => s + (n.stock[u] || 0), 0); return '<div>' + e(d.name) + ' — 재고 ' + Math.floor(st) + ' · ' + G.RANKS[d.rank].name + '+ ' + btn('reqV', k, '출고', st < 1 || rk < d.rank) + '</div>'; }).join('') + '</div>';
    h += btn('heal', '', '탄약 보급 및 치료');
    UI.modal(h);
  };
  UI.openShop = function (cid) {
    const p = S().player;
    const known = (w) => !G.WEAPONS[w].tech || Sim().alive().some((n) => n.techs[G.WEAPONS[w].tech]);
    let h = '<h2>암시장</h2><p>국적 불문, 돈만 있으면 됩니다. 보유 ' + G.money(p.money) + '</p><div class="card">';
    h += G.PERSONAL_WEAPONS.filter((w) => w !== 'pistol').map((w) => { const W0 = G.WEAPONS[w], pr = Math.round(W0.price * 1.5), has = p.weapons.includes(w); return '<div>' + e(W0.name) + ' — ' + G.money(pr) + ' ' + (has ? '✅' : !known(w) ? '🔒 아직 세상에 없는 기술' : btn('buyW', w, '구매', p.money < pr)) + '</div>'; }).join('');
    h += '<div>구급 상자 (체력 회복) — $200 ' + btn('buyHeal', '', '구매', p.money < 200) + '</div>';
    h += '<div>중고 승용차 — $800 ' + btn('buyCar', '', '구매', p.money < 800) + '</div></div>';
    UI.modal(h);
  };

  // ------------------------------------------------------------ 대형 지도
  UI.openBigmap = function () { $('bigmap').classList.remove('hidden'); UI.drawBigmap(); };
  UI.drawBigmap = function () {
    UI.bmScale = G.Render.bigmap($('bigmapc'), UI.bmHover);
    const id = UI.bmHover;
    const info = $('bigmapinfo');
    if (id === undefined || id === null) { info.innerHTML = '<h3>전략 지도</h3><p class="hint">지역 위에 마우스를 올리세요.<br>빨간 점선 = 교전 중인 전선<br>금색 테두리 = 수도<br>막대 = 지역 통제력</p>' + UI.legend(); return; }
    const p = S().provinces[id], n = Sim().N(p.owner);
    let h = '<h3>' + e(p.name) + '</h3>' + stat('소유', n ? '<span style="color:' + n.color + '">' + e(n.name) + '</span>' : '무주지') + stat('인구', G.fmt(p.pop * 1000)) + stat('인프라', p.infra.toFixed(2)) + stat('통제력', Math.round(p.control) + '%') + stat('해안', p.coastal ? '예' : '아니오');
    if (n) { const pw = Sim().power(n); h += stat('국가 전투력', G.fmt(pw.total)) + stat('정체', G.GOVS[n.gov].name) + stat('안정도', Math.round(n.stability) + '%'); }
    info.innerHTML = h + UI.legend();
  };
  UI.legend = function () {
    return '<h3>국가</h3>' + Sim().alive().map((n) => '<div><span style="color:' + n.color + '">■</span> ' + e(n.name) + ' (' + Sim().provsOf(n.id).length + ')' + (n.player ? ' 👑' : '') + '</div>').join('');
  };

  // ------------------------------------------------------------ 오프라인 보고서
  UI.offlineReport = function (days, before) {
    const p = S().player, n = P().nation(), rep = Sim().report;
    const mine = rep.filter((x) => x.mine || x.type === 'major');
    let h = '<h2>🕰 오프라인 보고서</h2><p>당신이 없는 동안 <b>' + days + '일</b>이 흘렀습니다. (' + G.dateStr(S().day) + ')</p><div class="card">';
    h += stat('자금', G.money(before.money) + ' → ' + G.money(p.money));
    if (n) {
      h += stat('직위', e(before.rank) + ' → ' + e(P().rankName()));
      if (!n.player) h += stat('공훈', Math.floor(before.merit) + ' → ' + Math.floor(p.merit));
      h += stat('영토', before.provs + ' → ' + Sim().provsOf(n.id).length) + stat('연구 기술', before.techs + ' → ' + Object.keys(n.techs).length) + stat('국고', G.money(before.treasury) + ' → ' + G.money(n.treasury));
    } else if (before.nation >= 0) h += stat('소속', '국가를 잃었습니다');
    h += '</div><div class="card"><h3>주요 사건 (' + mine.length + ')</h3><div class="loglist">' + mine.slice(-80).reverse().map((x) => '<div class="l-' + x.type + '">D+' + x.day + ' ' + e(x.msg) + '</div>').join('') + '</div></div>';
    UI.modal(h);
  };

  // ------------------------------------------------------------ 이벤트 처리
  UI.acts = {
    tab(v) { UI.tab = v; UI.renderPanel(); },
    close() { UI.closeAll(); },
    closeModal() { $('modal').classList.add('hidden'); },
    viewN(v) { UI.view = +v; UI.tab = 'nation'; UI.renderPanel(); },
    openPanel(v) { $('modal').classList.add('hidden'); UI.openPanel(v, -1); },
    tech(id) {
      const n = UI.viewN();
      if (!UI.canEdit() || n.techs[id]) return;
      const i = n.rq.indexOf(id);
      if (i >= 0) { n.rq.splice(i, 1); UI.renderPanel(true); return; }
      const add = (t) => { if (n.techs[t] || n.rq.includes(t)) return; G.TECH[t].req.forEach(add); n.rq.push(t); };
      add(id);
      UI.renderPanel(true);
    },
    unq(id) { const n = UI.viewN(); n.rq = n.rq.filter((t) => t !== id); UI.renderPanel(true); },
    pw(v) { const [u, d] = v.split(':'), n = UI.viewN(); n.prodW[u] = Math.max(0, Math.round(((n.prodW[u] || 0) + +d) * 10) / 10); UI.renderPanel(true); },
    changeGov() { P().leaderAct.gov($('govsel').value); UI.renderPanel(true); },
    withdraw() { P().leaderAct.withdraw(+$('amt').value || 0); UI.renderPanel(true); },
    deposit() { P().leaderAct.deposit(+$('amt').value || 0); UI.renderPanel(true); },
    war(v) { if (confirm(S().nations[v].name + '에 선전포고하시겠습니까?')) { P().leaderAct.war(+v); UI.renderPanel(true); } },
    peace(v) { const r = P().leaderAct.peace(+v); if (r) UI.toast(r, 'bad'); UI.renderPanel(true); },
    acceptPeace(v) { P().leaderAct.acceptPeace(+v); UI.renderPanel(true); },
    gift(v) { const r = P().leaderAct.gift(+v); if (r) UI.toast(r, 'bad'); UI.renderPanel(true); },
    annex(v) { const r = P().leaderAct.annex(+v); if (r) UI.toast(r, 'bad'); UI.renderPanel(true); },
    nuke(v) { if (confirm('정말로 ' + S().provinces[v].name + '에 핵공격을 하시겠습니까?')) { const r = P().leaderAct.nuke(+v); if (r) UI.toast(r, 'bad'); UI.renderPanel(true); } },
    leave() { if (confirm('전역하시겠습니까? 계급과 공훈이 초기화됩니다.')) { P().leave(); UI.renderPanel(); } },
    runElection() { const r = P().runElection(); if (r) UI.toast(r, 'bad'); UI.renderPanel(); },
    coup() { if (confirm('쿠데타를 일으키시겠습니까? 실패하면 반역자가 됩니다. 성공률 ' + Math.round(P().coupChance()) + '%')) { P().coup('junta'); UI.renderPanel(); } },
    rev(v) { const r = P().revAction(v); if (r) UI.toast(r, 'bad'); UI.renderPanel(true); },
    revolution() { const r = P().revolution($('revname').value || '혁명 공화국', $('revgov').value); if (r) UI.toast(r, 'bad'); UI.renderPanel(); },
    dropM(i) { S().player.missions.splice(+i, 1); UI.renderPanel(); },
    acceptM(i) { const m = UI.offers[+i]; if (!m) return; const r = P().accept(m); if (r) UI.toast(r, 'bad'); else { UI.offers.splice(+i, 1); UI.openHQ(UI.ctxCity); } },
    join(v) { const r = P().join(+v); if (r) UI.toast(r, 'bad'); UI.openHQ(UI.ctxCity); },
    found(v) { const r = P().found(+v, $('fname').value || '신생 공화국', $('fgov').value); if (r) UI.toast(r, 'bad'); else { $('modal').classList.add('hidden'); UI.openPanel('policy', -1); } },
    heal() { const pe = G.Game.pe; pe.hp = pe.maxHp; pe.mag = G.WEAPONS[pe.weapon].mag; UI.toast('치료 및 보급 완료', 'info'); },
    getW(w) { const p = S().player; if (!p.weapons.includes(w)) p.weapons.push(w); p.cur = p.weapons.indexOf(w); UI.openArmory(UI.ctxCity === undefined ? G.World.provAt(p.x, p.y) : G.World.provAt(p.x, p.y)); },
    reqV(k) { const r = G.Game.requisition(k); if (r) UI.toast(r, 'bad'); else UI.closeAll(); },
    buyW(w) { const p = S().player, pr = Math.round(G.WEAPONS[w].price * 1.5); if (p.money < pr) return; p.money -= pr; p.weapons.push(w); p.cur = p.weapons.length - 1; UI.openShop(); },
    buyHeal() { const p = S().player; if (p.money < 200) return; p.money -= 200; G.Game.pe.hp = G.Game.pe.maxHp; UI.openShop(); },
    buyCar() { const p = S().player, pe = G.Game.pe; if (p.money < 800) return; p.money -= 800; const r = G.World.randomRoad(pe.x, pe.y, 30, 200); const v = G.Game.mkVehicle('car', r ? r.x : pe.x + 40, r ? r.y : pe.y, 0, null); v.keep = true; UI.closeAll(); UI.toast('승용차가 근처 도로에 준비되었습니다.', 'info'); },
    save() { G.Save.save(); UI.toast('저장 완료', 'info'); },
    export() { const blob = new Blob([G.Save.serialize()], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'bigwar_save.json'; a.click(); },
    import() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = () => { const f = i.files[0]; if (!f) return; f.text().then((t) => { localStorage.setItem(G.Save.KEY, t); location.reload(); }); }; i.click(); },
    wipe() { if (confirm('세이브를 삭제하고 새 게임을 시작합니까?')) { G.Save.wipe(); location.reload(); } },
  };
  UI.changes = {
    view(el) { UI.view = +el.value; UI.renderPanel(); },
    duty(el) { S().player.duty = el.value; },
    tax(el) { UI.viewN().policy.tax = +el.value / 100; UI.renderPanel(true); },
    budget(el) { UI.viewN().policy.budget[el.dataset.k] = +el.value; UI.renderPanel(true); },
    pol(el) { const n = UI.viewN(); n.policy[el.dataset.k] = el.value; if (el.dataset.k === 'doctrine' || el.dataset.k === 'nukePolicy') Sim().autoProd(n); UI.renderPanel(true); },
    auto(el) { UI.viewN().policy[el.dataset.k] = el.checked; },
    set(el) { const v = +el.value; if (v >= 0) S().settings[el.dataset.k] = v; },
  };

  UI.init = function () {
    document.addEventListener('click', (ev) => {
      const t = ev.target.closest('[data-a]');
      if (!t || t.disabled) return;
      const f = UI.acts[t.dataset.a];
      if (f) { ev.preventDefault(); f(t.dataset.v); }
    });
    document.addEventListener('change', (ev) => {
      const t = ev.target.closest('[data-c]');
      if (!t) return;
      const f = UI.changes[t.dataset.c];
      if (f) f(t);
    });
    document.addEventListener('mouseover', (ev) => { const t = ev.target.closest('[data-h]'); if (t) UI.techDetail(t.dataset.h); });
    const bm = $('bigmapc');
    bm.addEventListener('mousemove', (ev) => {
      const r = bm.getBoundingClientRect(), s = UI.bmScale || 1;
      const tx = Math.floor((ev.clientX - r.left) / s), ty = Math.floor((ev.clientY - r.top) / s);
      if (tx < 0 || ty < 0 || tx >= G.World.W || ty >= G.World.H) return;
      const id = G.World.prov[ty * G.World.W + tx];
      if (id !== UI.bmHover) { UI.bmHover = id; UI.drawBigmap(); }
    });
  };
})();
