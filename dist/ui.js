'use strict';
// HUD · 패널 · 대화창 (서버 상태 기반, 모든 행동은 서버로 전송)
(function () {
  const UI = (G.UI = { tab: 'career', view: -1, open: false });
  const $ = (id) => document.getElementById(id);
  const Sim = () => G.Sim;
  const S = () => G.S;
  const me = () => G.S.player;
  const e = G.esc;
  const act = (a, o) => G.Net.act(a, o);
  const myNation = () => { const p = me(); return p && p.nation >= 0 ? S().nations[p.nation] : null; };
  const isLeader = () => { const n = myNation(); return !!(n && n.leaderPid === me().id); };
  const pname = (pid) => { const q = S().players.find((x) => x.id === pid); return q ? q.name : '?'; };

  UI.toast = function (msg, type) {
    const box = $('toasts');
    const d = document.createElement('div');
    d.className = 'toast t-' + (type || 'info');
    d.textContent = msg;
    box.appendChild(d);
    while (box.children.length > 7) box.removeChild(box.firstChild);
    setTimeout(() => d.classList.add('fade'), 6000);
    setTimeout(() => d.remove(), 7000);
  };
  // 페이지 내 확인 대화상자 (브라우저 confirm 대체)
  UI.ask = function (msg, yes) {
    const d = document.createElement('div');
    d.className = 'askbox';
    d.innerHTML = '<div class="askin"><p></p><div><button class="btn danger" data-ok>확인</button> <button class="btn" data-no>취소</button></div></div>';
    d.querySelector('p').textContent = msg;
    d.querySelector('[data-ok]').onclick = () => { d.remove(); yes(); };
    d.querySelector('[data-no]').onclick = () => d.remove();
    document.body.appendChild(d);
  };
  UI.float = function (msg) { const d = document.createElement('div'); d.className = 'floater'; d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 1600); };
  // 마더쉽 인베이드 · 다크 디멘션 · 통신 교란 · 워 메카 HUD
  UI.finalHud = function (m) {
    const mv = m.minv, el = $('hud-minv');
    if (el) {
      if (mv) {
        el.style.display = 'block';
        el.innerHTML = '👾 <b>마더쉽 인베이드</b> — ' + (mv.top ? '외피 위 · 심장부 ' + mv.heart + '%' : '코어까지 진행 ' + mv.k + '%') + (mv.off ? ' · <span class="good">⚡ 마더쉽 정지 ' + mv.off + '초</span>' : ' · <span class="bad">가동 중</span>') +
          '<br><small>' + (mv.off ? (mv.top ? '우리 모선을 불러 심장부(🎯)를 공격 — 정지 중 모선 무장 피해 ×3, 방어막 노드 파괴 시 정지 +30초' : '코어 주위 포탈(🌀)로 들어가 외피 위로 탈출') : '깊숙한 곳의 모선 코어에 저거넛 캐논을 명중시키세요 (일반 공격 무효)') + '</small><br>' +
          (mv.off ? btn('minvCall', '', '🛸 우리 모선 호출') : '') + btn('minvExit', '', '🌍 지구로 귀환');
      } else el.style.display = 'none';
    }
    const dk = $('dark');
    if (dk) {
      if (m.dark) {
        dk.style.display = 'block';
        const D = m.dark, V = D.vis;
        $('dark-t').innerHTML = '🌑 다크 디멘션 — ' + D.t.toFixed(1) + '초 · 목적지 ' + (D.tx / 1000).toFixed(1) + 'km, ' + (D.ty / 1000).toFixed(1) + 'km<br><small>Shift+L: 빠져나가 목적지에 도착' + (D.t < 8 ? ' · 오래 머무르면 과거와 미래가 보입니다...' : '') + '</small>';
        $('dark-vis').innerHTML = V ? '<div class="past"><b>👁 과거</b>' + (V.past || []).map((x) => '<div>' + e(x) + '</div>').join('') + '</div>' + (V.future ? '<div class="future"><b>👁 미래 (앞으로 30일)</b>' + V.future.map((x) => '<div>' + e(x) + '</div>').join('') + '</div>' : '') : '';
      } else dk.style.display = 'none';
    }
    const ho = $('hud-odm');
    if (ho) {
      const o = m.odm, dz = m.dsi;
      let hh = '';
      if (o) {
        const gasC = o.gas > 40 ? '#9fe0ff' : o.gas > 15 ? '#ffc040' : '#ff5040';
        hh += '🪝 <b>' + (o.t === 'ap' ? '대인 입체기동장치' : '입체기동장치') + '</b> · ' + o.spd + 'm/s' + (o.hook ? ' · <span class="good">앵커 고정</span>' : '') + '<div class="pbar"><div style="width:' + o.gas + '%;background:' + gasC + '"></div></div><small>⛽ 가스 ' + o.gas + '%';
        hh += o.t === 'ap' ? ' · 🔫 ' + o.mag + '/2 (예비 ' + o.ammo + ')' : ' · 🗡 칼날 ' + o.blade + '% (예비 ' + o.spare + '쌍)';
        if (o.spears || o.w === 'spear') hh += ' · ⚡ 뇌창 ' + o.spears;
        hh += ' · 무기: ' + (o.w === 'spear' ? '뇌창' : o.w === 'gun' ? '산탄총' : '쌍칼날') + '</small><br><small>우클릭 앵커·감기 · Space 분사 · Shift 고속 · Q 무기 · R ' + (o.t === 'ap' ? '재장전' : '칼날 교체') + ' · G 해제</small>';
        if (o.city) hh += '<br>' + btn('odmSupply', '', '⛽ 가스·칼날·뇌창 보급 ($200) — F');
        else if (o.gas < 25) hh += '<br><small class="warn">가스 부족 — 도시에서 보급하세요</small>';
      }
      if (dz && dz.mad) hh += (hh ? '<hr style="margin:4px 0;border-color:#444">' : '') + '🏛 <b>매드썬더 내부 — 고대 최강국의 지하 기지</b><br>동력 코어 ' + (dz.down ? '<span class="good">파괴됨 (재가동 ' + dz.down + '초)</span>' : dz.rhp + '%') + ' · 매드썬더 체력 ' + dz.shp + '%<br><small>깊이 ' + dz.depth + '% · ' + (dz.rd ? '<span class="good">⚡ 코어 감지 ' + dz.rd + 'm</span>' : '코어 위치 불명 — 미로의 가장 깊은 곳') + (dz.sleep ? ' · 잠든 고대 병기 ' + dz.sleep + ' (다가가면 깨어남)' : '') + '</small>';
      else if (dz) hh += (hh ? '<hr style="margin:4px 0;border-color:#444">' : '') + '🦂 <b>데스스팅거 내부 — 동력로 구역</b><br>동력로 ' + (dz.down ? '<span class="good">파괴됨 (재가동 ' + dz.down + '초)</span>' : dz.rhp + '%') + ' · 데스스팅거 체력 ' + dz.shp + '%<br><small>' + (dz.own ? '침입자를 막으세요' : '동쪽 끝 동력로를 파괴하면 치명상(최대 체력 -35% · 마비)') + ' · 입구까지 ' + dz.gate + 'm (E: 나가기)</small>';
      ho.style.display = hh ? 'block' : 'none'; if (hh) ho.innerHTML = hh;
    }
    const hp = $('hud-pod');
    if (hp) {
      const PN = { t: '전투탱크', h: '강습 비행정', j: '제트기', s: '함선' };
      if (m.pod) { hp.style.display = 'block'; hp.innerHTML = '🦂 꼬리 ' + (m.pod.i + 1) + '번 마디 — ' + (m.pod.att ? '결합 중 (포탑 사격) · 분리 시 ' + PN[m.pod.m] : PN[m.pod.m] + ' 모드 · 스팅거까지 ' + (m.pod.near >= 0 ? m.pod.near + 'm' : '—')) + '<br><small>[N] 모드 변경 · [Shift+N] ' + (m.pod.att ? '분리 출격' : '다시 결합 (700m 이내)') + '</small> ' + btn('podAct', 'mode', '🔄 모드') + btn('podAct', 'dock', m.pod.att ? '⤴ 분리' : '⤵ 결합'); }
      else if (m.pods && !m.anc) { hp.style.display = 'block'; hp.innerHTML = '🦂 꼬리 마디 ' + m.pods.map((q) => q === 'x' ? '✖' : q === 'C' ? '🟪' : q === 'A' ? '⬜' : '🔹' + PN[q]).join(' ') + '<br><small>🟪 승무원 탑승 · ⬜ 빈 마디(꼬리 쪽에서 E로 탑승) · 🔹 분리 출격 중 — [N] AI 마디 출격 · [Shift+N] 귀환</small>'; }
      else hp.style.display = 'none';
    }
    const mm = $('minimap'); if (mm) { mm.style.filter = m.jam ? 'grayscale(1) blur(4px) contrast(2)' : ''; const jl = $('jam'); if (jl) { jl.style.display = m.jam ? 'block' : 'none'; jl.textContent = '📡 통신 교란' + (m.jamT ? ' ' + m.jamT + '초 — 호출·순간이동 불가' : ''); } }
    const hw = $('hud-war');
    if (hw) {
      if (m.anc && m.anc.mad) { const A0 = m.anc; hw.style.display = 'block'; hw.innerHTML = '🦏 <b>매드썬더</b>' + (A0.rush ? ' · <b class="warn">돌진 ' + A0.rush + '초 (피해 -90%)</b>' : '') + (A0.rev ? ' · <span class="good">리볼빙 실드 ' + A0.rev + '초</span>' : '') + (A0.fort ? ' · <span class="good">이동 요새 ' + A0.fort + '초</span>' : '') + (A0.field ? ' · <span class="good">썬더 필드 ' + A0.field + '초</span>' : '') + '<br>🌀 드릴 뿔 회전(Q) <b>' + '▮'.repeat(A0.rpm) + '▯'.repeat(3 - A0.rpm) + '</b> ' + ['정지', '저속·방어막 파괴', '중속', '최고속·접촉 분쇄'][A0.rpm] + '<br>🦏 드릴 돌진(F) ' + (A0.rush ? '<b>질주 중 — 조준 방향으로 조향</b>' : A0.rushCd ? A0.rushCd + '초' : '준비') + ' · ⚡ 뿔 번개(C) ' + (A0.boltCd ? A0.boltCd + '초' : '준비') + '<br><small>좌클릭 눈 레이저 · 우클릭 드릴 뿔 찌르기 · 휠클릭 썬더 캐논 · L 다크 게이트(' + (A0.gate === 'flow' ? '흘려보내기' : '반사') + ') ' + btn('warGateMode', '', '전환') + '</small><div class="ancbar">' + G.MAD_SKILLS.map(([id, key, nm, ic]) => { const cd = (A0.sk || []).find((q) => q[0] === id); const c0 = cd ? cd[1] : 0; return '<button class="btn anc' + (c0 ? ' cd' : '') + '" data-a="ancSk" data-v="' + id + '" title="' + nm + '">' + ic + '<b>' + key + '</b><small>' + (c0 ? c0 + 's' : nm) + '</small></button>'; }).join('') + '</div>' + (m.wdark ? '<br>🌑 다크 디멘션 이동 ' + (m.wdark.go ? '<b>이동 중...</b>' : m.wdark.cd ? m.wdark.cd + '초' : '준비 (Shift+L)') + ' ' + (m.wdark.open ? btn('warDarkClose', '', '포탈 닫기') : btn('warDarkMap', '', '목적지')) : ''); }
      else if (m.anc) { const A0 = m.anc; hw.style.display = 'block'; hw.innerHTML = '🦖 <b>데스사우러</b>' + (A0.core ? ' · <span class="bad">가슴 코어 노출 ' + A0.core + '초</span>' : '') + '<br>⚡ 하전입자포(Q) ' + (A0.cpc === 1 ? '<b>팬 흡수 중...</b>' : A0.cpc === 2 ? '<b class="warn">발사 중 — 조준을 움직이면 빔이 따라감</b>' : A0.cpcCd ? A0.cpcCd + '초' : '준비') + ' · 원거리(B) ' + btn('cpcMap', '', '지도') + '<br>🔴 멸망의 빛(C) ' + (A0.doom ? '<b>발사 중</b>' : A0.doomCd ? A0.doomCd + '초' : '준비') + ' · 🌑 다크 꼬리치기(F) ' + (A0.dtCd ? A0.dtCd + '초' : '준비') + '<br><small>좌클릭 눈 레이저 · 우클릭 갈퀴 손톱 · 휠클릭 꼬리 휩쓸기 · L 다크 게이트(' + (A0.gate === 'flow' ? '흘려보내기' : '반사') + ') ' + btn('warGateMode', '', '전환') + '</small><div class="ancbar">' + G.ANC_SKILLS.map(([id, key, nm, ic]) => { const cd = (A0.sk || []).find((q) => q[0] === id); const c0 = cd ? cd[1] : 0; return '<button class="btn anc' + (c0 ? ' cd' : '') + '" data-a="ancSk" data-v="' + id + '" title="' + nm + '">' + ic + '<b>' + key + '</b><small>' + (c0 ? c0 + 's' : nm) + '</small></button>'; }).join('') + '</div>' + (m.wdark ? '<br>🌑 다크 디멘션 이동 ' + (m.wdark.go ? '<b>이동 중...</b>' : m.wdark.cd ? m.wdark.cd + '초' : '준비 (Shift+L)') + ' ' + (m.wdark.open ? btn('warDarkClose', '', '포탈 닫기') : btn('warDarkMap', '', '목적지')) : ''); }
      else if (m.war) { const t = m.war.ch, lv = t >= 6 ? 3 : t >= 2.5 ? 2 : t > 0 ? 1 : 0; hw.style.display = 'block'; hw.innerHTML = '🦂 에너지 독침 ' + (lv ? '충전 ' + t.toFixed(1) + '초 — <b class="' + (lv === 3 ? 'bad' : lv === 2 ? 'warn' : 'good') + '">' + lv + '단계 ' + ['', '통신 교란·마비·쉴드 해제', '핵 위력', '저거넛 이상'][lv] + '</b>' : m.war.cd ? '재충전 ' + m.war.cd + '초' : '준비 (좌클릭 꾹 → 놓으면 발사: 2.5초 2단계 · 6초 3단계)') + '<div class="pbar"><div style="width:' + Math.min(100, (t / 6) * 100) + '%;background:' + (lv === 3 ? '#ff3020' : lv === 2 ? '#ffa020' : '#ff40c0') + '"></div></div><small>우클릭 턱(함대 파쇄) · 휠클릭 집게(에너지 반사) · C 꼬리 휩쓸기</small>' + (m.wdark ? '<br>🌑 다크 디멘션 ' + (m.wdark.go ? '<b>이동 중...</b>' : m.wdark.cd ? '재충전 ' + m.wdark.cd + '초' : '준비 (Shift+L)') + ' ' + (m.wdark.open ? btn('warDarkClose', '', '포탈 닫기') : btn('warDarkMap', '', '목적지 선택')) : ''); }
      else hw.style.display = 'none';
    }
  };
  UI.timeWarp = function () { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:radial-gradient(circle,#c8a0ff 0%,#2a0050 70%,#000 100%);opacity:0.9;z-index:45;transition:opacity 2.5s;pointer-events:none'; document.body.appendChild(d); setTimeout(() => (d.style.opacity = 0), 600); setTimeout(() => d.remove(), 3200); };
  UI.redFlash = function () { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#ff2010;opacity:0.75;z-index:45;transition:opacity 2.5s;pointer-events:none'; document.body.appendChild(d); setTimeout(() => (d.style.opacity = 0), 300); setTimeout(() => d.remove(), 3000); };
  UI.nukeFlash = function () { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#fff;z-index:45;transition:opacity 3s;pointer-events:none'; document.body.appendChild(d); setTimeout(() => (d.style.opacity = 0), 400); setTimeout(() => d.remove(), 3500); };

  // ------------------------------------------------------------ HUD
  UI.hud = function () {
    const C = G.Client, m = C.me, p = me();
    if (!m || !p || !S().nations) return;
    const pid = G.World.provAt(m.x, m.y), pr = S().provinces[pid], on = Sim().N(pr.owner), n = myNation();
    $('hud-date').textContent = G.dateStr(S().day) + ' (D+' + S().day + ')' + (m.inv !== undefined ? '  👽 인베이전 침략군 ' + m.inv + '%' : '');
    UI.finalHud(m);
    { const SN = ['나무 방패', '철 방패', '메카 방패', '블루 에너지 쉴드', '빔 에너지 쉴드', '플라즈마 에너지 쉴드', '둠 에너지 쉴드', '저거넛 에너지 쉴드']; const sb = $('hud-shield'); if (m.sh && !m.v) { sb.style.display = 'block'; sb.innerHTML = '🛡 ' + SN[m.sh[2]] + (m.sh[3] ? ' <span class="bad">파괴 — ' + m.sh[3] + '초</span>' : '') + (m.stun ? ' <span class="bad">스턴!</span>' : '') + ' <small>(B 누르고 있기)</small><div class="pbar"><div style="width:' + Math.round((m.sh[0] / m.sh[1]) * 100) + '%;background:#' + ['8a5a2b', '9aa3ad', '8a929e', '3aa8ff', '5ff0ff', 'b050ff', 'ff8a20', 'ff5a1a'][m.sh[2]] + '"></div></div>'; } else sb.style.display = 'none'; }
    const wars = on ? Sim().warsOf(on.id).length : 0;
    $('hud-loc').innerHTML = '<b>' + e(pr.name) + '</b> — ' + (on ? '<span style="color:' + on.color + '">■</span> ' + e(on.name) : '무주지 (무법지대)') + (wars ? ' <span class="warn">⚔ 전쟁 중</span>' : '') + (pr.control < 99 ? ' · 통제력 ' + Math.round(pr.control) + '%' : '') + ' · 접속 ' + S().players.filter((x) => x.on).length + '명';
    const hp = m.v ? m.vhp / m.vmax : m.hp / m.maxHp;
    $('hpbar').style.width = Math.max(0, hp) * 100 + '%';
    $('hpbar').style.background = hp < 0.3 ? '#e33' : m.v ? '#4ab0ff' : '#4c4';
    $('hud-money').textContent = G.money(m.money);
    $('hud-rank').innerHTML = (n ? '<span style="color:' + n.color + '">■</span> ' + e(n.name) + ' · ' : '') + '<b>' + e(p.rankName) + '</b>' + (n && n.leaderPid !== p.id && p.rank < G.RANKS.length - 1 ? ' <small>공훈 ' + Math.floor(p.merit) + '/' + G.RANKS[p.rank + 1].merit + '</small>' : '');
    const wl = Object.keys(m.wanted || {}).filter((k) => m.wanted[k] >= 1).map((k) => '<span class="' + (m.wanted[k] >= 10 ? 'warn' : '') + '">' + e(S().nations[k].name) + ' ' + '★'.repeat(Math.min(5, Math.ceil(m.wanted[k] / 20))) + '</span>');
    $('hud-wanted').innerHTML = wl.length ? '수배: ' + wl.join(' ') : '';
    if (m.blink >= 0) $('hud-wanted').innerHTML = '<span style="color:#66ccff">⚡ 초공간 도약 ' + '●'.repeat(m.blink) + '○'.repeat(3 - m.blink) + ' (X)</span> ' + $('hud-wanted').innerHTML;
    if (m.prot) $('hud-wanted').innerHTML = '<span style="color:#7fe3ff">🛡 부활 보호 ' + m.prot + '초</span> ' + $('hud-wanted').innerHTML;
    if (m.v) {
      const d = G.VEHICLES[m.vt];
      if (d.kind === 'mech') { const SKN = { spin: '360° 회전 공격', eyelaser: '눈 레이저', stomp: '충격파 내려찍기', barrage: '미사일 일제사격', charge: '돌진', jaw: '파쇄 턱', claw: '에너지 블레이드 집게', tailsweep: '꼬리 휩쓸기', cpc: '하전입자포', darktail: '다크 꼬리치기', doom: '멸망의 빛', rpm: '드릴 뿔 회전', rush: '드릴 돌진', bolt: '뿔 번개' }; $('hud-weapon').innerHTML = '<b>' + e(d.name) + '</b> ' + Math.round(m.vhp) + '/' + m.vmax + ' · ' + Math.round(m.spd * 3.6) + 'km/h' + (m.smul ? ' · 출력 ×' + m.smul : '') + (m.sh ? ' · 🛡 ' + Math.round((m.sh[0] / m.sh[1]) * 100) + '%' : '') + '<br><small>' + m.ws.map((w, i) => ['좌클릭', '우클릭', '휠클릭'][i] + ' ' + G.WEAPONS[w].name + ' ' + (m.vrl[i] ? '재장전' : G.WEAPONS[w].melee ? '' : m.vmag[i])).join(' | ') + '<br>' + Object.entries(m.skc || {}).map(([k0, [sk, cd]]) => k0.toUpperCase() + ' ' + SKN[sk] + (cd ? ' (' + cd + '초)' : ' ✔')).join(' · ') + ' · X 대시' + (d.gf ? ' · B 초공간 대시' : '') + (d.shield ? ' · R 쉴드' : '') + (d.jugg ? ' · Shift/Ctrl 속도 · 시점 올리고 W 비행 · Space/Z 상승·하강' : d.hover ? ' · Space/Z 고도' : ' · Space 점프') + '</small>'; }
      else $('hud-weapon').innerHTML = '<b>' + e(d.name) + '</b> ' + Math.round(m.vhp) + '/' + m.vmax + ' · ' + Math.round(m.spd * 3.6) + 'km/h' + (d.kind === 'ship' ? (d.sub ? ' · 심도 ' + Math.round(-Math.min(0, m.agl)) + 'm' : '') : d.kind !== 'ground' ? ' · 고도 ' + Math.round(m.agl) + 'm' : '') + '<br><small>' + m.ws.map((w, i) => ['좌클릭', '우클릭', d.kind === 'jet' ? 'Space' : 'X', 'R'][i] + ' ' + G.WEAPONS[w].name + ' ' + (m.vrl[i] ? '재장전' : m.vmag[i])).join(' | ') + (m.fl ? ' · 편대 #' + m.fl : '') + '</small>';
    } else {
      const W0 = G.WEAPONS[m.w];
      $('hud-weapon').innerHTML = '<b>' + e(W0.name) + '</b> ' + (m.rl ? '재장전 중...' : m.mag + '/' + W0.mag) + '<br><small>' + p.weapons.map((w, i) => (i === p.cur ? '[' : '') + (i + 1) + ':' + G.WEAPONS[w].name + (i === p.cur ? ']' : '')).join(' ') + '</small>';
    }
    let pr2 = '';
    if (!m.dead) {
      if (m.dsi && !m.v && m.dsi.mad) pr2 = m.dsi.gate < 90 ? '[E] 🌀 매드썬더 등 위로 나가기' : '🏛 고대 최강국의 지하 기지 — 깊이 ' + m.dsi.depth + '% · ' + (m.dsi.rd ? '⚡ 동력 코어 감지 ' + m.dsi.rd + 'm' : '동력 코어 위치 불명 (가장 깊은 곳)') + (m.dsi.sleep ? ' · 잠든 고대 병기 ' + m.dsi.sleep : '');
      else if (m.dsi && !m.v) pr2 = m.dsi.gate < 90 ? '[E] 🌀 데스스팅거 등 위로 나가기' : '🦂 데스스팅거 동력로 구역 — 동쪽 끝 동력로 · 서쪽 입구 ' + m.dsi.gate + 'm';
      else if (m.room) { const pt = G.Client.roomPoint(); pr2 = pt ? '[F] ' + pt[1] : '🏠 ' + m.room.name + ' — 시설 앞에서 F · [E] 나가기'; }
      else if (m.pas) pr2 = '🧍 승객으로 탑승 중 — [E] 하차';
      else if (m.ms && m.st) pr2 = '';
      else if (m.ms && m.ab) { const r = G.Client.ents.get(m.ms); if (r && r.pos) { const a = r.data[6], dx = m.x - r.pos.x, dy = m.y - r.pos.y, lx = Math.cos(a) * dx + Math.sin(a) * dy, ly = -Math.sin(a) * dx + Math.cos(a) * dy; const I = G.Client.MSI; let best = null, bd = 16; for (const [k, q] of Object.entries(I.stations).concat(Object.entries(I.pads))) { const d = Math.hypot(q[0] - lx, q[1] - ly); if (d < bd) { bd = d; best = k; } } pr2 = best ? '[F] ' + I.names[best] : '🛸 모선 격납고 — 앞쪽 함교 콘솔(조종·무장) · 뒤쪽 발진/강하 패드'; } }
      else if (m.v && myNation() && myNation().mother && ['jet', 'heli'].includes(G.VEHICLES[m.vt].kind) && G.Client.ents.get(m.v) && [...G.Client.ents.values()].some((r) => r.vt === 'mothership' && r.pos && Math.hypot(r.pos.x - m.x, r.pos.y - m.y) < 6000)) pr2 = '🛬 모선 하부의 푸른 착함 유도빔 속으로 날아 들어가면 격납고에 착함합니다';
      else if (m.v) pr2 = G.VEHICLES[m.vt].kind === 'jet' ? '[G] 비상 탈출 · [V] 조종석 시점' : G.VEHICLES[m.vt].kind === 'ship' ? (G.Client.shipOut ? '[V] 함교로 들어가기 · ' : '🚢 함교에서 조종 중 · [V] 외부 시점 · ') + Math.round(Math.abs(m.spd || 0) * 1.94) + 'kn · [E] 하선 (해안 근처에서)' + (G.VEHICLES[m.vt].sub ? ' · [Z] 잠항 [Space] 부상' : '') : '[E] 하차';
      else {
        const np = G.Client.nearPoints();
        let nv = null, bd = 5;
        for (const [, r] of G.Client.ents) { if (r.type !== 'v' || !r.pos || (r.data[13] & 1) || ((r.data[13] & 2) && !(r.data[13] & 4) && (r.data[12] >= 0 || r.data[12] === -7))) continue; const D0 = G.VEHICLES[r.vt]; if (D0.pod && ((r.data[18] || 0) & 1)) continue; if (D0.war) { const hd = G.warHead({ x: r.pos.x, y: r.pos.y, yaw: r.data[6] }, D0); const dh = Math.hypot(hd.x - m.x, hd.y - m.y) - 35; const rx = r.pos.x - Math.cos(r.data[6]) * D0.L * 0.3, ry = r.pos.y - Math.sin(r.data[6]) * D0.L * 0.3; if (dh < bd) { bd = dh; nv = r; } else if (Math.hypot(rx - m.x, ry - m.y) < 110 && !nv) pr2 = '[E] 🦂 꼬리 마디 탑승 (포탑 사격 · 분리해 탱크·비행정·제트기·함선으로)'; else if (Math.hypot(r.pos.x - m.x, r.pos.y - m.y) < D0.L * 0.6 && !nv) pr2 = '🦂 ' + D0.name + ' — 머리 쪽 조종석 [E] 탑승 · 꼬리 쪽 [E] 꼬리 마디 탑승'; continue; } const dd = Math.hypot(r.pos.x - m.x, r.pos.y - m.y) - D0.L / 2; if (dd < bd) { bd = dd; nv = r; } }
        if (nv) pr2 = '[E] ' + G.VEHICLES[nv.vt].name + (G.VEHICLES[nv.vt].war ? ' 탑승 (머리 조종석) — 약점: 등의 코어' : ' 탑승');
        for (const [, r] of G.Client.ents) { if (r.type !== 'v' || !r.pos || !G.VEHICLES[r.vt].war) continue; const D0 = G.VEHICLES[r.vt], cc = G.warCore({ x: r.pos.x, y: r.pos.y, z: r.pos.z, yaw: r.data[6] }, D0); if (Math.hypot(cc.x - m.x, cc.y - m.y, cc.z - (m.z || 0)) < cc.r + 30) { pr2 = '[E] 🦂 등 코어 안으로 ' + (r.data[12] === me().nation ? '들어가기 (동력로 방어)' : '침투 — 동력로 파괴 시 치명상'); break; } }
        if (np.hq) pr2 = '[F] ' + np.hq.name + ' 정부 청사 · [E] 청사 안으로';
        if (np.armory) pr2 = '[F] 군 병기창 · 활주로';
        if (np.shop) pr2 = '[F] 암시장';
        { const myN = me().nation; for (const n of S().nations) for (const b of (n.bases || [])) { if (!b.down && Math.hypot(b.x - m.x, b.y - m.y) < (G.BASE_TYPES[b.type].water ? 160 : 70) && (n.id === myN || (myN >= 0 && Sim().allied(n.id, myN)))) pr2 = '[E] ' + G.BASE_TYPES[b.type].icon + ' ' + b.name + ' 입장'; } }
        if (!pr2 && !m.air && Math.abs((m.z || 0) - G.World.ground(m.x, m.y)) < 1.5) { const W0 = G.World, a = G.Client.yaw; for (let d0 = 2; d0 < 10; d0 += 2) { const i = W0.idx(m.x + Math.cos(a) * d0, m.y + Math.sin(a) * d0); if (W0.tiles[i] === W0.TT.BUILD) { pr2 = '[E] 건물 안으로 들어가기'; break; } } }
        if (np.station) pr2 = '[F] ' + UI.TRN[np.station.mode][0] + ' ' + UI.TRN[np.station.mode][1] + (np.station.mode === 'bus' ? ' 정류장' : '역') + ' — 목적지 선택';
        if (np.hq && S().nations[S().provinces[np.hq.id].owner] && S().nations[S().provinces[np.hq.id].owner].capital === np.hq.id) pr2 = '[F] 🏛 ' + np.hq.name + ' 정부 본부 (수도)';
      }
    } else pr2 = '사망 — 곧 부활합니다';
    { const nn = myNation(), hm = $('hud-ms'); if (hm) hm.style.display = nn && nn.mother && !m.ab && !m.st && !m.dead && !G.Client.touch ? 'block' : 'none'; }
    $('prompt').textContent = pr2;
    $('prompt').style.display = pr2 ? 'block' : 'none';
    $('hud-missions').innerHTML = '';
    const ob = UI.objective();
    $('hud-obj').innerHTML = ob ? '<div class="ob-h">' + (ob.mission ? '🎯 임무' : '💡 다음 할 일') + (p.missions.length > 1 ? ' <small>(' + (UI.trackIdx % p.missions.length + 1) + '/' + p.missions.length + ' · J에서 변경)</small>' : '') + '</div><div class="ob-t">' + e(ob.title) + '</div>' + (ob.where ? '<div class="ob-w">📍 ' + e(ob.where) + (ob.dist !== undefined ? ' · ' + (ob.dist >= 1000 ? (ob.dist / 1000).toFixed(1) + 'km' : Math.round(ob.dist) + 'm') + ' ' + ob.arrow : '') + '</div>' : '') + (ob.hint ? '<div class="ob-hint">' + e(ob.hint) + '</div>' : '') : '';
    UI.minimap();
  };

  // ------------------------------------------------------------ 목표 추적 · 안내
  UI.trackIdx = 0;
  const cityOf = (pid) => G.World.cities[pid];
  const nearestCity = (pred) => {
    const m = G.Client.me;
    let best = null, bd = 1e12;
    for (const c of G.World.cities) { if (!pred(c)) continue; const d = Math.hypot(c.hq.x - m.x, c.hq.y - m.y); if (d < bd) { bd = d; best = c; } }
    return best;
  };
  const hostileTo = (nid) => { const p = me(); return nid >= 0 && ((p.nation >= 0 && Sim().atWar(p.nation, nid)) || ((G.Client.me.wanted || {})[nid] || 0) >= 10); };
  UI.objective = function () {
    const p = me(), m = G.Client.me, S0 = S();
    if (!p || !m || m.dead) return null;
    let o = null;
    const A = S0.alien, F = A && !A.fallen && A.fortress, er = G.Client.ents.get(m.v || m.e);
    if (m.minv && G.amsKeys) {
      const K = G.amsKeys(), A = G.AMS, mv = m.minv, pos = er && er.pos;
      let tg = { x: K.core.x, y: K.core.y, z: A.z + 160 }, what = '모선 코어 — 저거넛 캐논을 명중시키세요';
      if (mv.top) { tg = { x: K.core.x, y: K.core.y, z: A.z + A.H + 120 }; what = '마더쉽 심장부 — 우리 모선으로 공격'; }
      else if (mv.off && pos) { const P4 = G.amsPortals().sort((a, b) => Math.hypot(a.x - pos.x, a.y - pos.y) - Math.hypot(b.x - pos.x, b.y - pos.y))[0]; tg = { x: P4.x, y: P4.y, z: A.z + 90 }; what = '🌀 포탈 — 외피 위로 탈출'; }
      o = { title: '👾 마더쉽 인베이드', target: tg, where: what, hint: mv.off ? '마더쉽 정지 ' + mv.off + '초 남음' : '진행 ' + mv.k + '%' };
    }
    else if (F && !F.down && er && er.pos && er.pos.z > 3000 && Math.hypot(er.pos.x - F.x, er.pos.y - F.y) < 8000) {
      o = { title: '👽 외계 궤도 요새 공략 — 포탑 ' + F.turrets + '/10 · 코어 ' + (F.core ? '건재' : '파괴'), target: { x: F.x, y: F.y, z: F.z + 60 }, where: A.name + ' 궤도 요새 중앙 코어', hint: '갑판 테두리의 포탑을 제거하고 중앙 코어(녹색 구체)를 파괴하세요. 코어 파괴 시 제국 전력 -35%와 막대한 보상. 갑판 밖으로 걸어나가면 추락합니다.' };
    }
    else if (p.missions.length) {
      const ms = p.missions[UI.trackIdx % p.missions.length];
      o = { mission: true, title: ms.title + (ms.need ? ' (' + ms.have + '/' + ms.need + ')' : '') };
      if (ms.type === 'kill') {
        const myP = Sim().provsOf(p.nation).map((q) => q.id);
        const c = nearestCity((c) => S0.provinces[c.id].owner === ms.target && (!myP.length || G.World.adj[c.id].some((a) => myP.includes(a)))) || nearestCity((c) => S0.provinces[c.id].owner === ms.target);
        if (c) { o.target = { x: c.px, y: c.py }; o.where = c.name + ' 방면 (' + (S0.nations[ms.target] || {}).name + ')'; }
        o.hint = (S0.nations[ms.target] || {}).name + ' 병력을 처치하세요. 접경 지역에 가면 적군이 나타납니다.';
      } else if (ms.type === 'bandit') {
        const c = nearestCity((c) => S0.provinces[c.id].owner === -1);
        if (c) { o.target = { x: c.px, y: c.py }; o.where = c.name + ' (무주지)'; o.hint = '무주지 도시 주변의 무장 강도단(검은 옷)을 처치하세요.'; }
        else o.hint = '남은 무주지가 없습니다. 임무 탭(J)에서 포기하세요.';
      } else if (ms.type === 'capture') {
        const c = cityOf(ms.prov), pr = S0.provinces[ms.prov];
        o.target = { x: c.px, y: c.py }; o.where = c.name + ' · 통제력 ' + Math.round(pr.control) + '%';
        o.hint = '해당 지역에서 적을 처치하면 통제력이 떨어집니다. 0%가 되면 점령.';
      } else if (ms.type === 'deliver') {
        const c = cityOf(ms.prov);
        o.target = { x: c.hq.x, y: c.hq.y }; o.where = c.name + ' 정부 청사';
        o.hint = m.v ? '차량에 탄 채 청사 앞(260m 이내)에 도착하세요.' : '먼저 차량에 타세요 (E). 도로의 차를 탈취해도 됩니다.';
      }
      if (ms.expires) o.hint = (o.hint || '') + ' 기한: D+' + ms.expires;
    } else {
      const n = p.nation >= 0 ? S0.nations[p.nation] : null, leader = n && n.leaderPid === p.id;
      if (leader) {
        const wars = Sim().warsOf(n.id).length;
        o = { title: wars ? '전쟁 중입니다 — 작전 지휘(K)로 편대를 출격시키고 전선 태세를 정하세요' : '정책(Tab→정책)과 테크트리(T)로 국가를 키우세요', hint: '청사에서 임무를 받거나 직접 전선에 나갈 수도 있습니다.' };
      } else if (n) {
        const c = nearestCity((c) => S0.provinces[c.id].owner === n.id);
        o = { title: '정부 청사에서 군 임무를 받으세요', hint: (Sim().warsOf(n.id).length ? '또는 전선(지도의 빨간 점선)에서 적을 처치해 공훈을 쌓으세요. ' : '') + '다음 계급까지 공훈 ' + Math.max(0, (G.RANKS[p.rank + 1] || { merit: p.merit }).merit - Math.floor(p.merit)) };
        if (c) { o.target = { x: c.hq.x, y: c.hq.y }; o.where = c.name + ' 정부 청사 (F)'; }
      } else {
        const c = nearestCity((c) => { const ow = S0.provinces[c.id].owner; return ow >= 0 && !hostileTo(ow); });
        o = { title: '정부 청사에서 입대하거나 용병 계약을 받으세요', hint: '$20,000를 모으면 무주지 시청에서 건국할 수 있습니다. (현재 ' + G.money(m.money) + ')' };
        if (c) { o.target = { x: c.hq.x, y: c.hq.y }; o.where = c.name + ' 정부 청사 (F)'; }
      }
    }
    if (o && o.target) {
      o.dist = Math.hypot(o.target.x - m.x, o.target.y - m.y);
      const a = Math.atan2(o.target.y - m.y, o.target.x - m.x) - G.Client.yaw;
      o.arrow = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][((Math.round(G.angNorm(a) / (Math.PI / 4)) % 8) + 8) % 8];
    }
    return o;
  };

  // ------------------------------------------------------------ 지도
  let ownerCanvas = null;
  const BASE = { 1: [200, 185, 140], 2: [80, 120, 60], 3: [50, 85, 40], 4: [100, 100, 100], 5: [110, 110, 115], 6: [100, 100, 100], 7: [120, 118, 105], 8: [150, 145, 135], 9: [90, 135, 65], 10: [60, 60, 60], 11: [210, 185, 130], 12: [235, 240, 245], 13: [125, 118, 108], 14: [40, 90, 35], 15: [140, 150, 120] };
  UI.ownerMap = function () {
    const Wd = G.World;
    if (ownerCanvas && !Wd.ownerDirty) return ownerCanvas;
    if (!ownerCanvas) { ownerCanvas = document.createElement('canvas'); ownerCanvas.width = Wd.W; ownerCanvas.height = Wd.H; }
    const ctx = ownerCanvas.getContext('2d'), img = ctx.createImageData(Wd.W, Wd.H), TT = Wd.TT;
    const cols = S().nations.map((n) => G.hexRgb(n.color));
    for (let i = 0; i < Wd.W * Wd.H; i++) {
      const t = Wd.tiles[i];
      let c;
      if (t === TT.WATER) { const d = Math.max(0.45, 1 + Wd.el[i] / 500); c = [22 * d, 52 * d, 88 * d]; }
      else {
        const o = S().provinces[Wd.prov[i]].owner;
        const base = BASE[t] || [70, 110, 60];
        c = o >= 0 ? base.map((b, k) => b * 0.55 + cols[o][k] * 0.45) : base;
        const x = i % Wd.W, y = (i / Wd.W) | 0;
        if (x < Wd.W - 1 && y < Wd.H - 1) { const oo = (j) => S().provinces[Wd.prov[j]].owner; if (oo(i + 1) !== o || oo(i + Wd.W) !== o) c = [20, 20, 20]; }
      }
      img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    Wd.ownerDirty = false;
    return ownerCanvas;
  };
  UI.minimap = function () {
    const cv = $('minimap'), c = cv.getContext('2d'), C = G.Client, m = C.me, Wd = G.World;
    if (!m) return;
    const air = m.vt && G.VEHICLES[m.vt].kind !== 'ground', sc = air ? 0.45 : 1.6, cx = m.x / Wd.T, cy = m.y / Wd.T, R = cv.width / 2;
    c.save();
    c.fillStyle = '#163450'; c.fillRect(0, 0, cv.width, cv.height);
    c.beginPath(); c.arc(R, R, R, 0, 7); c.clip();
    c.imageSmoothingEnabled = false;
    c.drawImage(UI.ownerMap(), R - cx * sc, R - cy * sc, Wd.W * sc, Wd.H * sc);
    const myNat = me().nation;
    for (const [id, r] of C.ents) {
      if (!r.pos) continue;
      const x = R + (r.pos.x / Wd.T - cx) * sc, y = R + (r.pos.y / Wd.T - cy) * sc;
      const fac = r.type === 'h' ? r.data[8] : r.data[12];
      const enemy = fac === -9 || (fac >= 0 && myNat >= 0 && Sim().atWar(myNat, fac));
      if (r.type === 'h' && r.data[9] === 1) continue;
      c.fillStyle = id === m.e || id === m.v ? '#ffd700' : enemy ? '#ff3b3b' : fac === myNat && fac >= 0 ? '#5fc8ff' : '#dddddd';
      const air = r.type === 'v' && G.VEHICLES[r.vt].kind !== 'ground';
      c.fillRect(x - (air ? 2.5 : 1.5), y - (air ? 2.5 : 1.5), air ? 5 : 3, air ? 5 : 3);
    }
    { const A = S().alien, F = A && !A.fallen && A.fortress;
      if (F && !F.down) { const x = R + (F.x / Wd.T - cx) * sc, y = R + (F.y / Wd.T - cy) * sc, rr = Math.max(4, (G.FORTRESS.r / Wd.T) * sc); c.strokeStyle = '#c070ff'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, rr, 0, 7); c.stroke(); } }
    { const myN = me().nation; for (const n of S().nations) { if (n.dead || !n.bases) continue; for (const b of n.bases) { if (b.down || (b.secret && n.id !== myN && !(myN >= 0 && Sim().allied(n.id, myN)))) continue; const x = R + (b.x / Wd.T - cx) * sc, y = R + (b.y / Wd.T - cy) * sc; c.fillStyle = n.color; c.fillRect(x - 3, y - 3, 6, 6); c.strokeStyle = '#fff'; c.lineWidth = 1; c.strokeRect(x - 3, y - 3, 6, 6); } } }
    const ob = UI.objective();
    if (ob && ob.target) {
      let tx = R + (ob.target.x / Wd.T - cx) * sc, ty = R + (ob.target.y / Wd.T - cy) * sc;
      const dd = Math.hypot(tx - R, ty - R);
      if (dd > R - 10) { tx = R + ((tx - R) / dd) * (R - 10); ty = R + ((ty - R) / dd) * (R - 10); }
      c.fillStyle = '#ffd36b'; c.strokeStyle = '#000'; c.lineWidth = 1.5; c.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? 3 : 7, a = (k / 10) * 6.283 - 1.57; c.lineTo(tx + Math.cos(a) * rr, ty + Math.sin(a) * rr); } c.closePath(); c.fill(); c.stroke();
    }
    c.translate(R, R); c.rotate(C.yaw + Math.PI / 2);
    c.fillStyle = '#ffd700'; c.beginPath(); c.moveTo(0, -8); c.lineTo(5, 6); c.lineTo(-5, 6); c.fill();
    c.restore();
    c.font = '10px sans-serif'; c.fillStyle = '#fff'; c.textAlign = 'center'; c.fillText('N', R, 11);
  };
  UI.openBigmap = function () { $('bigmap').classList.remove('hidden'); UI.drawBigmap(); };
  UI.drawBigmap = function () {
    const Wd = G.World, cv = $('bigmapc'), c2 = cv.getContext('2d');
    const size = G.Client && G.Client.touch || innerWidth < 760 ? Math.min(innerWidth - 24, innerHeight - 24) : Math.min(innerWidth - 380, innerHeight - 80);
    cv.width = cv.height = size;
    const s = size / Wd.W;
    UI.bmScale = s;
    c2.imageSmoothingEnabled = false;
    c2.drawImage(UI.ownerMap(), 0, 0, size, size);
    c2.strokeStyle = 'rgba(255,50,50,0.9)'; c2.lineWidth = 3; c2.setLineDash([6, 4]);
    for (const f of Sim().fronts()) { const a = Wd.cities[f.pa.id], b = Wd.cities[f.pb.id]; c2.beginPath(); c2.moveTo(a.x * s, a.y * s); c2.lineTo(b.x * s, b.y * s); c2.stroke(); }
    c2.setLineDash([]); c2.textAlign = 'center';
    for (const o of S().orders) {
      if (o.status === 'done' || o.target === undefined) continue;
      const t = Wd.cities[o.target];
      c2.fillStyle = '#7fe3ff'; c2.font = '16px sans-serif'; c2.fillText('✈', t.x * s + 14, t.y * s - 4);
    }
    for (const c of Wd.cities) {
      const p = S().provinces[c.id], n = Sim().N(p.owner), cap = n && n.capital === c.id;
      c2.fillStyle = '#fff'; c2.beginPath(); c2.arc(c.x * s, c.y * s, cap ? 5 : 3, 0, 7); c2.fill();
      if (cap) { c2.strokeStyle = '#ffd700'; c2.lineWidth = 2; c2.stroke(); }
      if (UI.bmHover === c.id) { c2.strokeStyle = '#fff'; c2.lineWidth = 3; c2.beginPath(); c2.arc(c.x * s, c.y * s, 14, 0, 7); c2.stroke(); }
      if (cap || UI.bmHover === c.id) { c2.font = 'bold 12px sans-serif'; c2.fillStyle = '#000'; c2.fillText(c.name, c.x * s + 1, c.y * s - 7); c2.fillStyle = '#fff'; c2.fillText(c.name, c.x * s, c.y * s - 8); }
      if (p.control < 99 && n) { c2.fillStyle = '#300'; c2.fillRect(c.x * s - 15, c.y * s + 20, 30, 4); c2.fillStyle = p.control < 40 ? '#f44' : '#fc4'; c2.fillRect(c.x * s - 15, c.y * s + 20, (30 * p.control) / 100, 4); }
    }
    for (const n of Sim().alive()) {
      const ps = Sim().provsOf(n.id);
      if (!ps.length) continue;
      const mx = ps.reduce((a, p) => a + Wd.cities[p.id].x, 0) / ps.length, my = ps.reduce((a, p) => a + Wd.cities[p.id].y, 0) / ps.length;
      c2.font = 'bold ' + (12 + Math.min(8, ps.length)) + 'px sans-serif'; c2.lineWidth = 3; c2.strokeStyle = 'rgba(0,0,0,0.7)'; c2.strokeText(n.name, mx * s, my * s + 22); c2.fillStyle = n.color; c2.fillText(n.name, mx * s, my * s + 22);
    }
    { const A = S().alien, F = A && !A.fallen && A.fortress;
      if (F && !F.down) { const x = (F.x / Wd.T) * s, y = (F.y / Wd.T) * s; c2.strokeStyle = '#c070ff'; c2.lineWidth = 3; c2.beginPath(); c2.arc(x, y, 12, 0, 7); c2.stroke(); c2.font = 'bold 13px sans-serif'; c2.fillStyle = '#e0b0ff'; c2.fillText('👽 외계 궤도 요새 (고도 15km)', x, y - 18); } }
    const m = G.Client.me;
    if (m) { c2.fillStyle = '#ffd700'; c2.beginPath(); c2.arc((m.x / Wd.T) * s, (m.y / Wd.T) * s, 6, 0, 7); c2.fill(); c2.strokeStyle = '#000'; c2.lineWidth = 2; c2.stroke(); }
    // 모선
    for (const r of G.Client.ents.values()) if (r.vt === 'mothership' && r.pos) { const x = (r.pos.x / Wd.T) * s, y = (r.pos.y / Wd.T) * s, L = (G.VEHICLES.mothership.L / Wd.T) * s * 0.5, a = r.data[6]; c2.save(); c2.translate(x, y); c2.rotate(a); c2.fillStyle = 'rgba(120,200,255,0.35)'; c2.strokeStyle = '#9fe0ff'; c2.lineWidth = 2; c2.beginPath(); c2.moveTo(L, 0); c2.lineTo(-L, L * 0.65); c2.lineTo(-L * 0.7, 0); c2.lineTo(-L, -L * 0.65); c2.closePath(); c2.fill(); c2.stroke(); c2.restore(); c2.fillStyle = '#dff4ff'; c2.font = 'bold 13px sans-serif'; c2.fillText('🛸 모선', x, y - L * 0.7 - 4); }
    { const myN = me().nation; for (const n of S().nations) { if (n.dead || !n.bases) continue; for (const b of n.bases) { if (b.secret && n.id !== myN && !(myN >= 0 && Sim().allied(n.id, myN))) continue; const x = (b.x / Wd.T) * s, y = (b.y / Wd.T) * s; c2.font = '15px sans-serif'; c2.fillStyle = b.down ? '#777' : '#fff'; c2.fillText((b.secret ? '🕵' : G.BASE_TYPES[b.type].icon), x, y + 5); c2.strokeStyle = n.color; c2.lineWidth = 2; c2.beginPath(); c2.arc(x, y, 9, 0, 7); c2.stroke(); } } }
    if (UI.basePlace) { cv.style.cursor = 'crosshair'; c2.fillStyle = 'rgba(255,200,80,0.1)'; c2.fillRect(0, 0, cv.width, cv.height); c2.font = 'bold 18px sans-serif'; c2.fillStyle = '#ffe08a'; c2.fillText(G.BASE_TYPES[UI.basePlace].icon + ' ' + G.BASE_TYPES[UI.basePlace].name + ' 건설 위치를 클릭하세요 (자국 영토, 도시 밖' + (G.BASE_TYPES[UI.basePlace].water ? ', 해안 바다' : '') + ')', cv.width / 2, 26); }
    if (UI.cpcMode) { cv.style.cursor = 'crosshair'; c2.fillStyle = 'rgba(60,0,90,0.3)'; c2.fillRect(0, 0, cv.width, cv.height); c2.font = 'bold 18px sans-serif'; c2.fillStyle = '#d0a0ff'; c2.fillText('🌑 원거리 하전입자포 — 포격할 지점을 클릭 (다크 디멘션으로 빔을 보냄)', cv.width / 2, 26); } else if (UI.darkMode) { cv.style.cursor = 'crosshair'; c2.fillStyle = 'rgba(20,0,40,0.35)'; c2.fillRect(0, 0, cv.width, cv.height); c2.font = 'bold 18px sans-serif'; c2.fillStyle = '#c8a0ff'; c2.fillText('🌑 다크 디멘션 — 도착 지점을 클릭하세요', cv.width / 2, 26); } else if (UI.jumpMode) { cv.style.cursor = 'crosshair'; c2.fillStyle = 'rgba(30,120,255,0.12)'; c2.fillRect(0, 0, cv.width, cv.height); c2.font = 'bold 18px sans-serif'; c2.fillStyle = '#9fe0ff'; c2.fillText('🌀 초공간 도약 — 도착 지점을 클릭하세요', cv.width / 2, 26); } else cv.style.cursor = '';
    const jb = (UI.darkMode && G.Client.me && G.Client.me.war ? '<div class="card"><b>🌑 워 메카 다크 디멘션</b><br><small>접촉한 아군 병사·전차·함선과 함께 이동</small><br>' + btn('darkKeep', '', UI.darkKeep === false ? '포탈: 도착 후 바로 소멸' : '포탈: 열어두기 (아군 계속 이동)', false, UI.darkKeep === false ? '' : 'on') + '</div>' : '') + (UI.canHyper() ? '<div class="card">' + btn('jumpMode', '', UI.jumpMode ? '🌀 도약 지점을 클릭 (취소)' : '🌀 초공간 도약 모드', false, UI.jumpMode ? 'danger' : '') + '</div>' : '');
    const id = UI.bmHover, info = $('bigmapinfo');
    if (id === undefined || id === null) { info.innerHTML = jb + '<h3>전략 지도</h3><p class="hint">빨간 점선 = 교전 전선<br>금색 테두리 = 수도<br>✈ = 작전 중인 편대 목표<br>막대 = 지역 통제력</p>' + UI.legend(); return; }
    const p = S().provinces[id], n = Sim().N(p.owner);
    let h = '<h3>' + e(p.name) + '</h3>' + stat('소유', n ? '<span style="color:' + n.color + '">' + e(n.name) + '</span>' : '무주지') + stat('인구', G.fmt(p.pop * 1000)) + stat('인프라', p.infra.toFixed(2)) + stat('통제력', Math.round(p.control) + '%') + stat('점령지 저항', Math.round(p.unrest || 0));
    if (n) h += stat('국가 전투력', G.fmt(Sim().power(n).total)) + stat('정체', G.GOVS[n.gov].name) + stat('안정도', Math.round(n.stability) + '%');
    info.innerHTML = jb + h + UI.legend();
  };
  UI.legend = () => '<h3>국가</h3>' + Sim().alive().map((n) => '<div><span style="color:' + n.color + '">■</span> ' + e(n.name) + ' (' + Sim().provsOf(n.id).length + ')' + (n.leaderPid ? ' 👑 ' + e(n.leader) : '') + '</div>').join('');

  // ------------------------------------------------------------ 패널
  const TABS = [['career', '내 정보'], ['nation', '국가 현황'], ['policy', '정책'], ['command', '작전 지휘'], ['tech', '테크트리'], ['military', '군수·생산'], ['bases', '🏰 기지'], ['diplo', '외교·전쟁'], ['world', '세계 정세'], ['missions', '임무'], ['revolution', '혁명'], ['log', '기록'], ['settings', '설정']];
  UI.viewN = function () {
    let id = UI.view;
    const p = me();
    if (id < 0 || !S().nations[id] || S().nations[id].dead) id = p.nation >= 0 ? p.nation : S().provinces[G.World.provAt(G.Client.me.x, G.Client.me.y)].owner;
    if (id < 0 || S().nations[id].dead) id = Sim().alive()[0] ? Sim().alive()[0].id : -1;
    return S().nations[id];
  };
  UI.canEdit = function () { const n = UI.viewN(); return n && n.leaderPid === me().id; };
  UI.openPanel = function (tab, view) {
    if (tab) UI.tab = tab;
    if (view !== undefined) UI.view = view;
    UI.open = true;
    $('panel').classList.remove('hidden');
    UI.renderPanel();
  };
  // ------------------------------------------------------------ 반중력 위성 태블릿
  UI.canHyper = () => { const n = myNation(), m = G.Client.me; if (!n || !m || !n.techs.fut_hyperjump || m.dead) return false; if (m.ms && (m.ab || m.st)) return true; if (m.v) return !!(G.VEHICLES[m.vt] && G.VEHICLES[m.vt].gf); return !!(n.techs.fut_gravpack && !m.ab && !m.st); };
  UI.satList = (n) => (n && n.sat ? [n.sat].concat(n.satX || []) : []);
  UI.canSat = () => { const n = myNation(), p = me(); return !!(n && p && n.techs.fut_gravsat && (n.leaderPid === p.id || (n.sat && n.sat.ops.includes(p.id)))); };
  UI.openSat = function () {
    const n = myNation(), p = me();
    if (!n || !n.techs.fut_gravsat) return UI.toast('반중력 위성이 없습니다. (테크: 미래 과학 → 반중력 위성)', 'bad');
    if (!UI.canSat()) return UI.toast('위성 조종 권한이 없습니다. 국가 원수에게 요청하세요.', 'bad');
    const list = UI.satList(n), lead = n.leaderPid === p.id;
    UI.satIdx = G.clamp(UI.satIdx || 0, 0, Math.max(0, list.length - 1));
    const st = list[UI.satIdx] || { energy: 0, x: 0, y: 0, shield: true, auto: true }, ops = (n.sat && n.sat.ops) || [];
    let h = '<h2>🛰 반중력 위성 태블릿 — ' + e(n.name) + '</h2>';
    h += '<div class="card">' + list.map((q, i) => btn('satSel', i, (i === UI.satIdx ? '▶ ' : '') + '🛰 위성 ' + (i + 1) + '호 · ' + Math.round(q.energy), false, i === UI.satIdx ? 'on' : '')).join('') + (lead && list.length < 3 ? btn('satLaunch', '', '🚀 위성 추가 발사 ($30,000) — ' + list.length + '/3') : '') + '</div>';
    h += '<div class="sattab"><div><canvas id="satmap" width="360" height="360"></canvas><p class="hint">지도를 클릭하면 선택한 위성(' + (UI.satIdx + 1) + '호)이 그 지점 상공으로 초고속 이동합니다.</p></div><div>';
    h += '<div class="card"><h3>상태</h3>에너지 ' + Math.round(st.energy) + ' / 1000' + bar(st.energy, 1000, '#3aa8ff') + '<p>방어막 ' + (st.shield ? '🛡 전개 (위성 아래 반경 240m의 적 공격 흡수)' : '해제') + ' · 자동 방어 ' + (st.auto ? '켜짐' : '꺼짐') + '</p></div>';
    h += '<div class="card"><h3>기동</h3>' + btn('satOp', 'call', '📍 내 위치로 호출') + btn('satOp', 'shield', st.shield ? '🛡 방어막 해제' : '🛡 방어막 전개') + btn('satOp', 'auto', st.auto ? '자동 방어 끄기' : '자동 방어 켜기') + '</div>';
    h += '<div class="card"><h3>🌀 텔레포트 장치</h3>' + btn('satOp', 'tele', '위성 아래로 순간이동 (에너지 60)') + (n.mother ? btn('satOp', 'msTele', '🛸 모선을 위성 아래로 순간이동 (에너지 300)', false, 'danger') : '') + '<p class="hint">분대원도 함께 이동. 차량(지상·헬기)에 탄 채로도 가능.' + (n.mother ? ' 모선 전송: 3초 후 모선 전체가 이 위성 아래로 순간이동 (탑승자 포함).' : '') + '</p></div>';
    h += '<div class="card"><h3>📦 물자 이동 장치</h3>' + btn('satOp', 'supply', '보급 빔 — 위성 아래 아군 치료·재보급 (150)') + '<div>' + G.MIL_VEHICLES.filter((k) => { const d = G.VEHICLES[k]; return d.kind === 'ground' || d.kind === 'heli'; }).filter((k) => G.VEHICLES[k].units.some((u) => (n.stock[u] || 0) >= 1)).map((k) => btn('satDrop', k, '⬇ ' + e(G.VEHICLES[k].name)) + btn('satDropCrew', k, '🪖 + 아군 승무원')).join('') + '</div><p class="hint">국가 재고의 장비를 위성 아래로 전송 (에너지 200).</p></div>';
    h += '<div class="card"><h3>⚡ 공격 장치 — 푸른 에너지 캐논</h3><p><b>H</b> (모바일: 위성포 버튼) — 조준점에 포격. 멀면 위성이 자동으로 날아가 쏩니다. 발당 에너지 40.</p></div>';
    if (lead) h += '<div class="card"><h3>🔑 태블릿 권한</h3>' + (S().players.filter((q) => q.nation === n.id && q.id !== p.id).map((q) => '<div>' + e(q.name) + ' (' + G.RANKS[q.rank].name + ')' + (q.on ? ' 🟢' : '') + ' ' + (ops.includes(q.id) ? btn('satRevoke', q.id, '권한 회수', false, 'danger') : btn('satGrant', q.id, '권한 부여')) + '</div>').join('') || '<p class="hint">권한을 줄 자국 플레이어가 없습니다.</p>') + '</div>';
    h += '</div></div>';
    UI.modal(h, 'sat');
    UI.drawSatMap();
    const cv = $('satmap');
    cv.onclick = (ev) => { const r = cv.getBoundingClientRect(), Wd = G.World; act('sat', { op: 'move', idx: UI.satIdx, x: ((ev.clientX - r.left) / r.width) * Wd.PW, y: ((ev.clientY - r.top) / r.height) * Wd.PH }); UI.toast('🛰 위성 이동', 'info'); };
  };
  UI.drawSatMap = function () {
    const cv = $('satmap'); if (!cv) return;
    const c = cv.getContext('2d'), Wd = G.World, n = myNation(), m = G.Client.me, sz = cv.width, k = sz / Wd.PW;
    c.imageSmoothingEnabled = false; c.drawImage(UI.ownerMap(), 0, 0, sz, sz);
    if (m) { c.fillStyle = '#ffd700'; c.beginPath(); c.arc(m.x * k, m.y * k, 4, 0, 7); c.fill(); }
    if (n && n.mother) { c.fillStyle = 'rgba(160,220,255,0.5)'; c.beginPath(); c.arc(n.mother.x * k, n.mother.y * k, 9, 0, 7); c.fill(); c.font = 'bold 11px sans-serif'; c.fillStyle = '#dff4ff'; c.fillText('🛸', n.mother.x * k - 6, n.mother.y * k + 4); }
    UI.satList(n).forEach((q, i) => {
      const sel = i === UI.satIdx, sx = q.x, sy = q.y;
      c.strokeStyle = sel ? '#ffffff' : '#3aa8ff'; c.lineWidth = sel ? 3 : 2; c.beginPath(); c.arc(sx * k, sy * k, sel ? 9 : 7, 0, 7); c.stroke(); c.fillStyle = '#aee8ff'; c.fillRect(sx * k - 2, sy * k - 2, 4, 4);
      if (q.tx !== undefined && Math.hypot(q.tx - sx, q.ty - sy) > 50) { c.setLineDash([4, 3]); c.beginPath(); c.moveTo(sx * k, sy * k); c.lineTo(q.tx * k, q.ty * k); c.stroke(); c.setLineDash([]); }
      c.font = 'bold 12px sans-serif'; c.fillStyle = sel ? '#ffffff' : '#aee8ff'; c.fillText('🛰' + (i + 1), sx * k + 9, sy * k - 6);
    });
  };
  setInterval(() => { if (UI.modalKind === 'sat' && !$('modal').classList.contains('hidden')) UI.drawSatMap(); }, 300);
  // ------------------------------------------------------------ 대중교통
  UI.TRN = { bus: ['🚌', '버스'], metro: ['🚇', '지하철'], rail: ['🚆', '열차'] };
  UI.openTransit = function (m) {
    const [ic, nm] = UI.TRN[m.mode], c = G.World.cities[m.cid], p = me();
    let h = '<h2>' + ic + ' ' + e(c.name) + ' ' + nm + (m.mode === 'bus' ? ' 정류장' : '역') + '</h2>';
    if (!m.list.length) h += '<p class="hint">갈 수 있는 목적지가 없습니다. (적대국·전쟁 중인 국가는 운행 중단)</p>';
    else h += '<div class="card">' + m.list.sort((a, b) => a.km - b.km).map((d) => { const o = S().nations[d.owner]; return '<div>' + (o ? '<span style="color:' + o.color + '">■</span> ' : '') + e(d.name) + ' — ' + d.km + 'km · ' + d.dur + '초 · $' + d.fare + ' ' + btn('transit', m.mode + ':' + d.id, '탑승', p.money < d.fare) + '</div>'; }).join('') + '</div>';
    h += '<p class="hint">' + (m.mode === 'bus' ? '이웃 도시로 가는 시외버스.' : m.mode === 'metro' ? '자국 근거리 도시를 잇는 지하철.' : '철도 기술(고속철도→자기부상→진공 튜브)이 높을수록 빠르고, 고속철도부터는 평화 중인 모든 나라로 운행합니다.') + '</p>';
    UI.modal(h, 'transit');
  };
  UI.ride = function (m) {
    UI.closeAll();
    const el = $('ride'), [ic, nm] = UI.TRN[m.mode];
    const tn = m.mode === 'rail' ? ['열차', '고속열차', '자기부상열차', '진공 튜브 캡슐'][m.tier || 0] : nm;
    el.className = 'ride-' + m.mode + (m.mode === 'rail' ? ' tier' + (m.tier || 0) : '');
    el.innerHTML = '<div class="rwin"><div class="rscape"></div><div class="rframe"></div></div><div class="rinfo">' + ic + ' ' + tn + ' 탑승 중<br><b>' + e(m.from) + ' → ' + e(m.to) + '</b><div class="rbar"><div style="animation-duration:' + m.dur + 's"></div></div></div>';
    el.style.display = 'flex';
    clearTimeout(UI._rideT); UI._rideT = setTimeout(() => { el.style.display = 'none'; UI.toast(ic + ' ' + m.to + ' 도착', 'good'); }, m.dur * 1000 + 300);
  };
  setTimeout(() => { const sub = document.querySelector('#title .sub'); if (sub && window.BIGWAR_VER) sub.textContent += ' · 버전 ' + window.BIGWAR_VER; }, 0);
  UI.closeAll = function () { UI.open = false; $('panel').classList.add('hidden'); $('modal').classList.add('hidden'); $('bigmap').classList.add('hidden'); };
  UI.anyOpen = () => UI.open || !$('modal').classList.contains('hidden') || !$('bigmap').classList.contains('hidden');
  UI.onState = function () {
    if (UI.open && !UI.editing) UI.renderPanel(true);
    if (!$('bigmap').classList.contains('hidden')) UI.drawBigmap();
    if (UI.modalKind === 'armory' && !$('modal').classList.contains('hidden')) UI.openArmory(UI.ctxCity);
    if (UI.modalKind === 'shop' && !$('modal').classList.contains('hidden')) UI.openShop(UI.ctxCity);
    if (UI.modalKind === 'sat' && !$('modal').classList.contains('hidden') && !UI.satHover) UI.openSat();
  };
  UI.renderPanel = function (keep) {
    const n = UI.viewN(), body = $('panel-body'), sc = keep ? body.scrollTop : 0;
    const sel = Sim().alive().map((x) => '<option value="' + x.id + '"' + (n && x.id === n.id ? ' selected' : '') + '>' + e(x.name) + (x.leaderPid === me().id ? ' (나)' : '') + '</option>').join('');
    $('panel-tabs').innerHTML = TABS.concat(me().admin ? [['admin', '🛠 관리자']] : []).map(([k, v]) => '<button class="tab' + (UI.tab === k ? ' on' : '') + '" data-a="tab" data-v="' + k + '">' + v + '</button>').join('') + '<span class="spacer"></span><label class="viewsel">보기: <select data-c="view">' + sel + '</select></label><button class="close" data-a="close">✕</button>';
    body.innerHTML = UI.tabs[UI.tab] ? UI.tabs[UI.tab](n) : '';
    body.scrollTop = sc;
    if (UI.tab === 'tech') UI.drawTechLines();
  };
  const stat = (k, v, cls) => '<div class="stat"><span>' + k + '</span><b class="' + (cls || '') + '">' + v + '</b></div>';
  const bar = (v, max, col) => '<div class="pbar"><div style="width:' + G.clamp((v / max) * 100, 0, 100) + '%;background:' + (col || '#4a90d9') + '"></div></div>';
  const btn = (a, v, label, dis, cls, extra) => '<button class="btn ' + (cls || '') + '" data-a="' + a + '" data-v="' + e(v) + '"' + (extra || '') + (dis ? ' disabled' : '') + '>' + label + '</button>';
  const selOpts = (obj, cur, nk) => Object.keys(obj).map((k) => '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + e(nk ? obj[k][nk] : obj[k]) + '</option>').join('');
  UI.tabs = {};

  UI.tabs.career = function () {
    const p = me(), n = myNation(), r = G.RANKS[p.rank], leader = isLeader();
    let h = '<h2>' + e(p.name) + '</h2><div class="grid2"><div class="card">';
    h += stat('소속', n ? '<span style="color:' + n.color + '">' + e(n.name) + '</span>' : '무국적') + stat('직위', e(p.rankName));
    if (n && !leader) {
      const nx = G.RANKS[p.rank + 1];
      h += stat('공훈', Math.floor(p.merit) + (nx ? ' / ' + nx.merit + ' (다음: ' + nx.name + ')' : '')) + (nx ? bar(p.merit - r.merit, nx.merit - r.merit, '#d4a017') : '');
      h += stat('일급', G.money(r.salary)) + stat('분대 지휘', r.squad ? r.squad + '명' : '없음 (하사 이상)') + stat('항공 지휘권', p.airLimit ? p.airLimit + '기' : '없음 (소령 이상)') + stat('지상군 지휘권', p.canArmy ? '있음' : '없음 (준장 이상)') + stat('복무일', S().day - p.joined + '일');
    }
    h += stat('보유 자금', G.money(p.money)) + stat('사살 / 사망', p.kills + ' / ' + p.deaths) + stat('대중 인지도', Math.round(p.popularity || 0));
    h += '</div><div class="card"><h3>미접속 시 복무 정책</h3><p class="hint">로그아웃한 동안 당신의 캐릭터가 따를 방침입니다.</p><select data-c="duty">' + Object.keys(G.DUTY).map((k) => '<option value="' + k + '"' + (p.duty === k ? ' selected' : '') + '>' + G.DUTY[k].name + ' — ' + G.DUTY[k].desc + '</option>').join('') + '</select>';
    h += '<h3>장비 접근 권한</h3><p class="hint">' + G.MIL_VEHICLES.map((k) => { const d = G.VEHICLES[k]; return (n && (leader || p.rank >= d.rank) ? '✅' : '🔒') + ' ' + d.name + ' (' + G.RANKS[d.rank].name + ')'; }).join('<br>') + '</p></div></div><div class="card"><h3>경력 행동</h3>';
    if (n && !leader) {
      const gov = G.GOVS[n.gov];
      h += btn('leave', '', '전역 (국적 이탈)');
      if (gov.succession === 'election') h += btn('runElection', '', '선거 출마 ($10,000, 소령 이상)' + (p.candidate ? ' — 등록됨' : ''), p.candidate || p.rank < 10);
      h += btn('coup', '', '쿠데타 (소장 이상, 성공률 ' + Math.round(p.coupChance) + '%)', p.rank < 14, 'danger');
    } else if (leader) h += '<p>당신은 국가 원수입니다. 정책·작전 지휘 탭에서 국가를 운영하세요. 접속하지 않아도 국가는 정책대로 운영됩니다.</p>';
    else h += '<p>무국적 용병입니다. 정부 청사에서 입대하거나, 무주지에서 건국($20,000)하거나, 혁명을 준비할 수 있습니다.</p>';
    h += '</div><div class="card"><h3>경력 기록</h3><div class="loglist">' + p.history.slice().reverse().map((x) => '<div>D+' + x.day + ' ' + e(x.msg) + '</div>').join('') + '</div></div>';
    return h;
  };

  UI.tabs.nation = function (n) {
    if (!n) return '<p>국가 없음</p>';
    const st = n.stats || {}, pw = Sim().power(n), provs = Sim().provsOf(n.id), gov = G.GOVS[n.gov], eff = Sim().eff(n);
    let h = '<h2><span style="color:' + n.color + '">■</span> ' + e(n.name) + '</h2><p class="hint">' + e(gov.name) + ' · ' + Sim().title(n) + ' ' + e(n.leader) + (n.leaderPid ? ' (플레이어)' : '') + ' · 건국 D+' + n.founded + '</p>';
    const posts = Object.keys(G.POSTS).map((k) => G.POSTS[k].name + ': ' + (n.posts && n.posts[k] ? e(pname(n.posts[k])) : 'AI')).join(' · ');
    h += '<p class="hint">' + posts + ' · 소속 플레이어 ' + S().players.filter((q) => q.nation === n.id).length + '명</p>';
    h += '<div class="grid3"><div class="card"><h3>경제</h3>' + stat('국고', G.money(n.treasury), n.treasury < 0 ? 'bad' : '') + stat('GDP/일', G.money(st.gdp)) + stat('세입/일', G.money(st.revenue)) + stat('군 유지비/일', G.money(st.upkeep)) + stat('공업력(IC)/일', Math.round(st.ic || 0)) + stat('연구력(RP)/일', Math.round(st.rp || 0)) + stat('인구', G.fmt((st.pop || 0) * 1000)) + stat('병력 자원', G.fmt(n.manpower));
    h += '</div><div class="card"><h3>정치</h3>' + stat('안정도', Math.round(n.stability) + '%', n.stability < 30 ? 'bad' : '') + bar(n.stability, 100, n.stability < 30 ? '#e33' : '#4c4') + stat('전쟁 피로도', Math.round(n.weariness)) + stat('세율', G.pct(n.policy.tax) + ' (한계 ' + G.pct(gov.maxTax) + ')') + stat('징병', G.CONSCRIPT[n.policy.conscription].name) + stat('외교 성향', G.STANCES[n.policy.stance].name);
    if (gov.succession === 'election') h += stat('다음 선거', Math.max(0, 180 - (S().day - n.lastElection)) + '일 후');
    h += '</div><div class="card"><h3>군사력</h3>' + stat('종합 전투력', G.fmt(pw.total)) + stat('지상 공격/방어', G.fmt(pw.atk) + ' / ' + G.fmt(pw.def)) + stat('공군 / 방공', G.fmt(pw.air) + ' / ' + G.fmt(pw.aa)) + stat('해군', G.fmt(pw.nav)) + stat('미사일 / 핵', pw.msl + ' / ' + pw.nukes) + stat('연구 완료 기술', Object.keys(n.techs).length + ' / ' + G.TECHS.length);
    h += '</div></div><div class="card"><h3>영토 (' + provs.length + ')</h3><table><tr><th>지역</th><th>인구</th><th>인프라</th><th>통제력</th><th>저항</th><th>해안</th></tr>';
    provs.forEach((p) => (h += '<tr><td>' + (n.capital === p.id ? '★ ' : '') + e(p.name) + '</td><td>' + G.fmt(p.pop * 1000) + '</td><td>' + p.infra.toFixed(2) + '</td><td>' + Math.round(p.control) + '%</td><td>' + Math.round(p.unrest || 0) + '</td><td>' + (p.coastal ? '⚓' : '') + '</td></tr>'));
    h += '</table></div><div class="card"><h3>기술 보정</h3><p class="hint">' + (G.effText(Object.fromEntries(Object.entries(eff).filter(([, v]) => v))) || '없음') + '</p></div>';
    return h;
  };

  UI.tabs.policy = function (n) {
    if (!n) return '';
    const ed = UI.canEdit(), pol = n.policy, b = pol.budget, dis = ed ? '' : ' disabled';
    const sum = b.mil + b.res + b.infra + b.welfare + b.security;
    let h = '<h2>국가 정책 — ' + e(n.name) + '</h2>' + (ed ? '<p class="hint">설정한 정책은 접속 여부와 관계없이 서버에서 계속 적용됩니다.</p>' : '<p class="warn">국가 원수만 정책을 변경할 수 있습니다. (열람 전용)</p>');
    h += '<div class="grid2"><div class="card"><h3>재정</h3><label>세율: <b>' + G.pct(pol.tax) + '</b> (한계 ' + G.pct(G.GOVS[n.gov].maxTax) + ')<input type="range" min="0" max="60" value="' + Math.round(pol.tax * 100) + '" data-c="tax"' + dis + '></label>';
    h += '<h3>예산 배분 (합계 ' + sum + '%' + (sum > 100 ? ' → 비례 축소' : sum < 100 ? ' · 잔여는 국고 적립' : '') + ')</h3>';
    for (const [k, l] of [['mil', '국방 (생산)'], ['res', '연구 개발'], ['infra', '인프라'], ['welfare', '복지'], ['security', '치안·정보']]) h += '<label>' + l + ': <b>' + b[k] + '%</b><input type="range" min="0" max="80" value="' + b[k] + '" data-c="budget" data-k="' + k + '"' + dis + '></label>';
    h += '</div><div class="card"><h3>국가 방침</h3>';
    h += '<label>징병 제도<select data-c="pol" data-k="conscription"' + dis + '>' + selOpts(G.CONSCRIPT, pol.conscription, 'name') + '</select></label>';
    h += '<label>외교 성향<select data-c="pol" data-k="stance"' + dis + '>' + selOpts(G.STANCES, pol.stance, 'name') + '</select></label>';
    h += '<label>연구 방향<select data-c="pol" data-k="focus"' + dis + '>' + selOpts(G.FOCUS, pol.focus, 'name') + '</select></label>';
    h += '<label>군 편제 교리<select data-c="pol" data-k="doctrine"' + dis + '>' + selOpts(G.DOCTRINES, pol.doctrine, 'name') + '</select></label>';
    h += '<label>핵 사용 정책<select data-c="pol" data-k="nukePolicy"' + dis + '>' + selOpts(G.NUKE_POLICY, pol.nukePolicy) + '</select></label><h3>자동 운영</h3>';
    for (const [k, l] of [['autoResearch', '자동 연구'], ['autoProduction', '자동 생산 (교리 기반)'], ['autoDiplomacy', '자동 외교 (성향 기반 선전포고·강화)'], ['autoAir', '자동 공군 운용 (AI가 편대 출격)']]) h += '<label class="chk"><input type="checkbox" data-c="auto" data-k="' + k + '"' + (pol[k] !== false ? ' checked' : '') + dis + '> ' + l + '</label>';
    h += '</div></div>';
    if (ed) {
      h += '<div class="grid2"><div class="card"><h3>정체 변경</h3><select id="govsel">' + selOpts(G.GOVS, n.gov, 'name') + '</select> ' + btn('changeGov', '', '정체 변경 (안정도 -28)', false, 'danger') + '<div class="hint">' + Object.keys(G.GOVS).map((k) => '<b>' + G.GOVS[k].name + '</b>: ' + G.GOVS[k].desc).join('<br>') + '</div></div>';
      h += '<div class="card"><h3>국고 ↔ 개인 자금</h3><input type="number" id="amt" value="5000" min="0" step="1000"> ' + btn('withdraw', '', '국고에서 인출 (부패)') + btn('deposit', '', '사재 헌납') + '</div></div>';
    }
    return h;
  };

  // ------------------------------------------------------------ 작전 지휘
  const formDiagram = (f, count) => {
    const off = G.FORMATIONS[f].off.slice(0, Math.max(1, count));
    const xs = off.map((o) => o[1]), ys = off.map((o) => -o[0]);
    const minx = Math.min(...xs, -60), maxx = Math.max(...xs, 60), miny = Math.min(...ys, -20), maxy = Math.max(...ys, 60);
    const sw = 220, sh = 150, sc = Math.min((sw - 30) / (maxx - minx || 1), (sh - 30) / (maxy - miny || 1));
    let s = '<svg class="fdiag" width="' + sw + '" height="' + sh + '"><text x="6" y="14" fill="#9aa4b1" font-size="10">▲ 진행 방향</text>';
    off.forEach((o, i) => { const x = 15 + (o[1] - minx) * sc, y = 15 + (-o[0] - miny) * sc; s += '<path d="M' + x + ',' + (y - 7) + ' L' + (x + 6) + ',' + (y + 5) + ' L' + (x - 6) + ',' + (y + 5) + 'Z" fill="' + (i === 0 ? '#ffd36b' : '#7fe3ff') + '"/>'; });
    return s + '</svg>';
  };
  UI.cmdForm = UI.cmdForm || { vt: null, count: 2, formation: 'finger4', mission: 'cap', lo: 'aa', target: null, lead: false };
  UI.tabs.command = function () {
    const p = me(), n = myNation(), f = UI.cmdForm;
    if (!n) return '<h2>작전 지휘</h2><p>소속 국가가 없습니다.</p>';
    let h = '<h2>작전 지휘 — ' + e(n.name) + '</h2><p class="hint">항공 지휘권: <b>' + (p.airLimit || 0) + '기</b> (소령 2 · 중령 4 · 대령 6 · 준장 8 · 중장 12 · 공군참모총장/국방장관/원수 24) · 지상군 지휘권: <b>' + (p.canArmy ? '있음' : '없음') + '</b></p>';
    // 항공 작전
    const types = G.AIRCRAFT.filter((vt) => Sim().unitAvail(n, G.VEHICLES[vt].units[0]));
    if (!f.vt || !types.includes(f.vt)) f.vt = types[types.length - 1] || null;
    const myOrders = S().orders.filter((o) => o.nid === n.id && o.status !== 'done');
    const used = myOrders.filter((o) => o.issuer === p.id).reduce((s, o) => s + o.count, 0);
    h += '<div class="grid2"><div class="card"><h3>✈ 항공 작전 명령</h3>';
    if (!p.airLimit) h += '<p class="warn">항공 지휘권이 없습니다. 소령으로 진급하거나 공군참모총장으로 임명되어야 합니다.</p>';
    if (!types.length) h += '<p class="warn">항공기 기술이 없습니다. (테크트리: 항공 → 프로펠러 전투기)</p>';
    else {
      const d = G.VEHICLES[f.vt], stock = Math.floor(n.stock[d.units[0]] || 0);
      const maxC = Math.max(1, Math.min(24, (p.airLimit || 0) - used, stock));
      f.count = G.clamp(f.count, 1, maxC);
      if (!d.loadouts[f.lo]) f.lo = Object.keys(d.loadouts)[0];
      h += '<label>기종<select data-c="cf" data-k="vt">' + types.map((vt) => { const dd = G.VEHICLES[vt]; return '<option value="' + vt + '"' + (vt === f.vt ? ' selected' : '') + '>' + dd.name + ' (재고 ' + Math.floor(n.stock[dd.units[0]] || 0) + ')</option>'; }).join('') + '</select></label>';
      h += '<label>편대 규모: <b>' + f.count + '기</b> (운용 중 ' + used + '/' + (p.airLimit || 0) + ')<input type="range" min="1" max="' + maxC + '" value="' + f.count + '" data-c="cf" data-k="count"></label>';
      h += '<label>대형<select data-c="cf" data-k="formation">' + selOpts(G.FORMATIONS, f.formation, 'name') + '</select></label><div class="hint">' + G.FORMATIONS[f.formation].desc + '</div>' + formDiagram(f.formation, f.count + (f.lead ? 1 : 0));
      h += '<label>임무<select data-c="cf" data-k="mission">' + selOpts(G.MISSIONS, f.mission, 'name') + '</select></label><div class="hint">' + G.MISSIONS[f.mission].desc + '</div>';
      h += '<label>무장 구성<select data-c="cf" data-k="lo">' + Object.keys(d.loadouts).map((k) => '<option value="' + k + '"' + (k === f.lo ? ' selected' : '') + '>' + G.LOADOUT_NAMES[k] + ' — ' + G.loadoutFor(f.vt, k, n).map((w) => G.WEAPONS[w].name).join(', ') + '</option>').join('') + '</select></label>';
      const targets = S().provinces.filter((q) => {
        if (f.mission === 'strike') return q.owner >= 0 && Sim().atWar(n.id, q.owner);
        if (f.mission === 'intercept') return q.owner === n.id;
        return q.owner === n.id || (q.owner >= 0 && Sim().atWar(n.id, q.owner));
      });
      if (!targets.some((q) => q.id === +f.target)) f.target = targets[0] ? targets[0].id : null;
      h += '<label>목표 지역<select data-c="cf" data-k="target">' + targets.map((q) => '<option value="' + q.id + '"' + (q.id === +f.target ? ' selected' : '') + '>' + e(q.name) + ' (' + e(Sim().nname(q.owner)) + ')</option>').join('') + '</select></label>';
      h += '<label class="chk"><input type="checkbox" data-c="cf" data-k="lead"' + (f.lead ? ' checked' : '') + '> 편대장으로 직접 출격 (자국 병기창·활주로에서, ' + G.RANKS[d.rank].name + ' 이상)</label>';
      h += btn('airOrder', '', '출격 명령', !p.airLimit || f.target === null || stock < f.count, 'big');
    }
    h += '</div><div class="card"><h3>작전 중인 편대 (' + myOrders.length + ')</h3>';
    h += myOrders.map((o) => {
      const own = o.issuer === p.id || isLeader() || p.airLimit >= 24;
      return '<div class="card"><b>#' + o.id + ' ' + G.VEHICLES[o.vt].name + ' ' + o.alive + '/' + o.count + '기</b> · ' + G.FORMATIONS[o.formation].name + ' · ' + G.MISSIONS[o.mission].name + ' → ' + e(S().provinces[o.target].name) + '<br><small>지휘: ' + e(o.issuerName) + ' · ' + G.LOADOUT_NAMES[o.lo] + ' · 상태 ' + (o.status === 'rtb' ? '귀환 중' : o.onStation ? '작전 구역 도착' : '이동 중') + ' · 교전규칙 ' + (o.roe === 'free' ? '자유 교전' : '대형 유지') + ' · 격추 ' + o.kills + '</small><br>' +
        (own ? btn('flightCmd', o.id + ':rtb', '귀환') + btn('flightCmd', o.id + ':' + (o.roe === 'free' ? 'hold' : 'free'), o.roe === 'free' ? '대형 유지' : '자유 교전') + '<select data-c="fcmd" data-oid="' + o.id + '"><option value="">대형 변경…</option>' + selOpts(G.FORMATIONS, '', 'name') + '</select>' : '') +
        (o.status === 'active' ? btn('joinFlight', o.id, '편대 합류 (조종)') : '') + '</div>';
    }).join('') || '<p class="hint">없음</p>';
    h += '</div></div>';
    // 지상 전선
    const fronts = [];
    Sim().provsOf(n.id).forEach((q) => G.World.adj[q.id].forEach((a) => { const o = S().provinces[a].owner; if (o >= 0 && Sim().atWar(n.id, o) && !fronts.includes(q)) fronts.push(q); }));
    h += '<div class="card"><h3>🎖 지상 전선 지휘</h3><p class="hint">우선순위가 높을수록 해당 전선에 병력이 집중됩니다. 총공세: 공격력 +35% / 방어 -10%. 방어 고수: 공격 중지 / 방어 +25%.</p>';
    if (!fronts.length) h += '<p class="hint">교전 중인 전선이 없습니다.</p>';
    h += '<table><tr><th>전선 (자국 지역)</th><th>통제력</th><th>우선순위</th><th>태세</th></tr>' + fronts.map((q) => {
      const pri = n.frontPri[q.id] || 1, po = n.frontPosture[q.id] || 'normal', dis = p.canArmy ? '' : ' disabled';
      return '<tr><td>' + e(q.name) + ' ↔ ' + G.World.adj[q.id].filter((a) => Sim().atWar(n.id, S().provinces[a].owner)).map((a) => e(S().provinces[a].name)).join(', ') + '</td><td>' + Math.round(q.control) + '%</td><td><input type="range" min="0.2" max="3" step="0.2" value="' + pri + '" data-c="fpri" data-k="' + q.id + '"' + dis + '> ' + pri + '</td><td><select data-c="fpos" data-k="' + q.id + '"' + dis + '>' + [['normal', '일반'], ['attack', '총공세'], ['hold', '방어 고수']].map(([k, l]) => '<option value="' + k + '"' + (k === po ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></td></tr>';
    }).join('') + '</table></div>';
    // 보직 임명
    if (isLeader()) {
      const cands = S().players.filter((q) => q.nation === n.id && q.id !== p.id && q.rank >= 10);
      h += '<div class="card"><h3>📜 보직 임명 (소령 이상 플레이어)</h3>' + Object.keys(G.POSTS).map((k) => '<label>' + G.POSTS[k].name + ' <select data-c="appoint" data-k="' + k + '"><option value="">(공석 — AI)</option>' + cands.map((q) => '<option value="' + q.id + '"' + (n.posts[k] === q.id ? ' selected' : '') + '>' + e(q.name) + ' (' + G.RANKS[q.rank].name + (q.on ? ', 접속' : '') + ')</option>').join('') + '</select></label>').join('') + '</div>';
    }
    return h;
  };

  UI.tabs.tech = function (n) {
    if (!n) return '';
    const ed = UI.canEdit();
    let h = '<div class="techtop"><div><h2>테크트리 — ' + e(n.name) + '</h2><p class="hint">연구력 ' + Math.round((n.stats || {}).rp || 0) + ' RP/일 · ' + (ed ? '클릭: 대기열 추가/제거 (선행 기술 자동 포함)' : '열람 전용') + '</p>';
    h += '<div class="queue">대기열: ' + (n.rq.length ? n.rq.map((t, i) => '<span class="qitem">' + (i + 1) + '. ' + e(G.TECH[t].name) + ' ' + Math.floor(((n.rprog[t] || 0) / G.TECH[t].cost) * 100) + '%' + (ed ? ' <a data-a="unq" data-v="' + t + '">✕</a>' : '') + '</span>').join('') : '<i>비어 있음 (자동 연구)</i>') + '</div></div><div id="techdetail" class="card">기술 위에 마우스를 올리면 상세 정보가 표시됩니다.</div></div>';
    h += '<div class="techwrap"><svg id="techsvg"></svg><table class="techtree"><tr><th></th>';
    for (let t = 0; t <= G.MAX_TIER; t++) h += '<th>' + (t === 0 ? '기초' : t + '단계') + '</th>';
    h += '</tr>';
    for (const br of Object.keys(G.BRANCHES)) {
      h += '<tr><th class="brname" style="color:' + G.BRANCHES[br].color + '">' + G.BRANCHES[br].name + '</th>';
      for (let t = 0; t <= G.MAX_TIER; t++) {
        h += '<td>';
        for (const x of G.TECHS) {
          if (x.br !== br || x.tier !== t) continue;
          const done = n.techs[x.id], avail = Sim().techAvail(n, x.id), qi = n.rq.indexOf(x.id), prog = n.rprog[x.id] || 0;
          const cls = done ? 'done' : qi >= 0 && avail ? 'cur' : avail ? 'avail' : 'lock';
          h += '<div class="tnode ' + cls + '" id="tn_' + x.id + '" data-a="tech" data-v="' + x.id + '" data-h="' + x.id + '" style="border-color:' + G.BRANCHES[br].color + '">' + e(x.name) + (qi >= 0 ? '<span class="qn">' + (qi + 1) + '</span>' : '') + '<small>' + (done ? '완료' : x.cost + ' RP') + '</small>' + (!done && prog ? bar(prog, x.cost, '#fc4') : '') + '</div>';
        }
        h += '</td>';
      }
      h += '</tr>';
    }
    return h + '</table></div>';
  };
  UI.techDetail = function (id) {
    const x = G.TECH[id], n = UI.viewN(), d = $('techdetail');
    if (!d || !x) return;
    const unl = x.unl.map((u) => (G.UNITS[u] ? '🛡 ' + G.UNITS[u].name : G.WEAPONS[u.slice(2)] ? '🔫 ' + G.WEAPONS[u.slice(2)].name : u));
    const veh = G.MIL_VEHICLES.filter((k) => G.VEHICLES[k].units.some((u) => x.unl.includes(u))).map((k) => '🚙 ' + G.VEHICLES[k].name + ' 탑승');
    d.innerHTML = '<b style="color:' + G.BRANCHES[x.br].color + '">[' + G.BRANCHES[x.br].name + '] ' + e(x.name) + '</b> — ' + x.cost + ' RP' + (n.techs[id] ? ' ✅' : '') + '<br>' + e(x.desc) + (x.req.length ? '<br>선행: ' + x.req.map((r) => (n.techs[r] ? '✅' : '❌') + e(G.TECH[r].name)).join(', ') : '') + (x.br === 'fut' && !Sim().alienFallen() ? '<br><span class="warn">🔒 외계 제국을 몰락시켜야 연구 가능 (외교 탭 → 우주)</span>' : '') + (Object.keys(x.eff).length ? '<br>효과: ' + G.effText(x.eff) : '') + (unl.length || veh.length ? '<br>해금: ' + unl.concat(veh).join(', ') : '');
  };
  UI.drawTechLines = function () {
    const svg = $('techsvg');
    if (!svg) return;
    const wrap = svg.parentElement, tbl = wrap.querySelector('table'), n = UI.viewN(), wr = wrap.getBoundingClientRect();
    svg.setAttribute('width', tbl.offsetWidth); svg.setAttribute('height', tbl.offsetHeight);
    const rp = (id) => { const el = $('tn_' + id); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left - wr.left + wrap.scrollLeft, y: r.top - wr.top + wrap.scrollTop, w: r.width, h: r.height }; };
    let s = '';
    for (const x of G.TECHS) {
      const b = rp(x.id);
      if (!b) continue;
      for (const r of x.req) {
        const a = rp(r);
        if (!a) continue;
        const x1 = a.x + a.w, y1 = a.y + a.h / 2, x2 = b.x, y2 = b.y + b.h / 2, mx = (x1 + x2) / 2;
        s += '<path d="M' + x1 + ',' + y1 + ' C' + mx + ',' + y1 + ' ' + mx + ',' + y2 + ' ' + x2 + ',' + y2 + '" stroke="' + (n.techs[r] ? (n.techs[x.id] ? '#3c6' : '#58a') : '#555') + '" fill="none" stroke-width="1.5" opacity="0.6"/>';
      }
    }
    svg.innerHTML = s;
  };

  UI.tabs.bases = function (n) {
    const p = me(), lead = n && n.leaderPid === p.id && n.id === p.nation;
    if (!n) return '<p>소속 국가가 없습니다.</p>';
    const lv = (arr) => arr.filter((t) => n.techs[t]).length;
    let h = '<div class="card"><h3>🏰 기지 기술 수준</h3><p>공격장치 ' + lv(['bas_atk1', 'bas_atk2', 'bas_atk3', 'bas_atk4']) + '/4 (' + (n.techs.bas_atk4 ? '에너지 캐논' : n.techs.bas_atk3 ? '레일건' : n.techs.bas_atk2 ? '미사일' : n.techs.bas_atk1 ? '기관포' : '포탑 없음(요새는 기관포)') + ' 포탑) · 방어장치 ' + lv(['bas_def1', 'bas_def2', 'bas_def3']) + '/3 (내구도 ×' + (1 + (n.techs.bas_def1 ? 1 : 0) + (n.techs.bas_def3 ? 2 : 0)) + (n.techs.bas_def2 ? ', 자동 수리' : '') + ') · 보호장치 ' + lv(['bas_pro1', 'bas_pro2', 'bas_pro3']) + '/3 (' + (n.techs.bas_pro3 ? '저거넛 방어막' : n.techs.bas_pro2 ? '에너지 방어막' : n.techs.bas_pro1 ? '요격망' : '없음') + ')</p><p class="hint">테크트리 "기지" 분야를 연구하면 포탑·내구도·방어막이 강해집니다. 기지 입구에서 E로 들어가 시설을 사용합니다.</p></div>';
    if (lead) {
      h += '<div class="card"><h3>🏗 기지 건설 — 종류를 고른 뒤 지도에서 위치 클릭</h3><label><input type="checkbox" id="basesecret"' + (n.techs.bas_secret ? '' : ' disabled') + '> 🕵 비밀 기지로 건설' + (n.techs.bas_secret ? '' : ' (비밀 기지 기술 필요)') + '</label><div>';
      for (const [k, T0] of Object.entries(G.BASE_TYPES)) h += btn('basePlace', k, T0.icon + ' ' + T0.name + ' $' + G.fmt(T0.cost), !n.techs[T0.tech] || n.treasury < T0.cost) + (n.techs[T0.tech] ? '' : '<small>🔒' + e(G.TECH[T0.tech].name) + '</small> ');
      h += '</div><p class="hint">요새: 성벽·포탑·병영(무기고·의무실) · 연구소: 연구 +15% · 금융 센터: GDP +8% · 군수 공장: 생산 +10% · 해양 기지(해안 바다): 잠수함·함선 출항·수리 · 함대 기지: 모선 귀환·반중력 함대 출격·수리</p></div>';
    }
    const bs = n.bases || [];
    h += '<div class="card"><h3>기지 목록 (' + bs.length + '/14)</h3>' + (bs.length ? bs.map((b) => { const T0 = G.BASE_TYPES[b.type]; return '<div>' + (b.secret ? '🕵 ' : T0.icon + ' ') + e(b.name) + ' <small>(' + T0.name + ', ' + Math.round(b.x / 1000) + 'km,' + Math.round(b.y / 1000) + 'km' + (b.down ? ', <span class="bad">파괴됨</span>' : '') + ')</small> ' + (lead ? (n.techs.bas_secret ? btn('baseSecret', b.id, b.secret ? '공개로' : '비밀로') : '') + btn('baseDemolish', b.id, '철거', false, 'danger') : '') + '</div>'; }).join('') : '<p class="hint">아직 기지가 없습니다.</p>') + '</div>';
    return h;
  };
  UI.openLaunch = function (kind) {
    const n = myNation(); if (!n) return;
    const list = kind === 'launch' ? ['deepsub', 'ssn', 'ssbn', 'sub', 'aegis', 'destroyer', 'patrol', 'gravcorvette', 'gravfrigate'] : ['gravcorvette', 'gravfrigate', 'gravdestroyer', 'gravcruiser', 'dreadnought', 'skycarrier', 'titan'];
    let h = '<h2>' + (kind === 'launch' ? '⚓ 출항' : '🚀 반중력 함대 출격') + '</h2><div class="card">' + list.map((k) => { const d = G.VEHICLES[k], st = d.units.reduce((a, u) => a + (n.stock[u] || 0), 0); return '<div>' + e(d.name) + ' — 재고 ' + Math.floor(st) + ' ' + btn('roomLaunch', kind + ':' + k, '출격', st < 1) + '</div>'; }).join('') + '</div>';
    UI.modal(h, 'launch');
  };
  UI.tabs.military = function (n) {
    if (!n) return '';
    const ed = UI.canEdit(), pw = Sim().power(n), st = n.stats || {};
    let h = '<h2>군수·생산 — ' + e(n.name) + '</h2><p class="hint">공업력 ' + Math.round(st.ic || 0) + ' IC/일 · 국방 예산 ' + G.money(st.mil) + '/일 · 병력 자원 ' + G.fmt(n.manpower) + (ed && n.policy.autoProduction ? ' · <span class="warn">자동 생산이 켜져 있어 10일마다 재설정됩니다.</span>' : '') + '</p>';
    h += '<table><tr><th>부대/장비</th><th>분류</th><th>보유</th><th>비용</th><th>IC</th><th>병력</th><th>공/방/공군/방공/해군</th><th>생산</th><th>비중</th></tr>';
    for (const u of G.UNIT_ORDER) {
      const U = G.UNITS[u], av = Sim().unitAvail(n, u), cnt = n.stock[u] || 0;
      if (!av && cnt < 0.01) continue;
      const w = n.prodW[u] || 0;
      h += '<tr><td>' + e(U.name) + '</td><td>' + G.CAT_NAMES[U.cat] + '</td><td><b>' + (cnt >= 10 ? Math.floor(cnt) : cnt.toFixed(1)) + '</b></td><td>' + G.money(U.cost) + '</td><td>' + U.ic + '</td><td>' + U.man + '</td><td>' + [U.atk, U.def, U.air, U.aa, U.nav].join('/') + '</td><td>' + (av ? bar(n.pprog[u] || 0, U.ic, '#fc4') : '-') + '</td><td>' + (av ? (ed ? btn('pw', u + ':-1', '−') + ' <b>' + (+w).toFixed(1) + '</b> ' + btn('pw', u + ':1', '+') : (+w).toFixed(1)) : '미개발') + '</td></tr>';
    }
    return h + '</table><div class="card"><h3>전투력 요약</h3>' + stat('지상 공격', G.fmt(pw.atk)) + stat('지상 방어', G.fmt(pw.def)) + stat('제공력', G.fmt(pw.air)) + stat('항공 타격', G.fmt(pw.airAtk)) + stat('방공', G.fmt(pw.aa)) + stat('해군', G.fmt(pw.nav)) + '</div>';
  };

  UI.tabs.diplo = function (n) {
    if (!n) return '';
    const ed = UI.canEdit(), S0 = S(), myP = Sim().power(n).total;
    let h = '<h2>외교·전쟁 — ' + e(n.name) + '</h2>';
    const offers = S0.peaceOffers.filter((o) => o.to === n.id);
    if (offers.length) h += '<div class="card"><h3>📜 강화 제안</h3>' + offers.map((o) => e(S0.nations[o.from].name) + ' ' + (ed ? btn('acceptPeace', o.from, '수락') : '')).join('<br>') + '</div>';
    h += '<table><tr><th>국가</th><th>정체</th><th>관계</th><th>전투력</th><th>상태</th>' + (ed ? '<th>행동</th>' : '') + '</tr>';
    for (const o of Sim().alive()) {
      if (o === n) continue;
      const war = Sim().atWar(n.id, o.id), rel = Math.round(n.rel[o.id] || 0), w = war ? Sim().warsOf(n.id).find((x) => x.a === o.id || x.b === o.id) : null;
      h += '<tr><td><span style="color:' + o.color + '">■</span> ' + e(o.name) + (o.leaderPid ? ' 👑' : '') + '</td><td>' + G.GOVS[o.gov].name + '</td><td class="' + (rel < -30 ? 'bad' : rel > 30 ? 'good' : '') + '">' + rel + '</td><td>' + G.fmt(Sim().power(o).total) + ' (' + Math.round((Sim().power(o).total / (myP + 1)) * 100) + '%)</td><td>' + (war ? '<span class="bad">⚔ 전쟁 (' + (S0.day - w.start) + '일)</span>' : '') + '</td>';
      if (ed) h += '<td>' + (war ? btn('peace', o.id, '강화 제안') : btn('war', o.id, '선전포고', false, 'danger') + btn('gift', o.id, '원조 $2000')) + '</td>';
      h += '</tr>';
    }
    h += '</table>';
    // 연합
    const als = S0.alliances || [], myAl = als.find((a) => a.members.includes(n.id));
    h += '<div class="card"><h3>🤝 연합</h3>' + (als.length ? als.map((a) => '<div><b>' + e(a.name) + '</b> — ' + a.members.map((m) => '<span style="color:' + S0.nations[m].color + '">■</span>' + e(S0.nations[m].name) + (a.leader === m ? '(맹주)' : '')).join(', ') + '</div>').join('') : '<p class="hint">결성된 연합이 없습니다.</p>');
    if (ed) {
      if (!myAl) h += '<p><input id="alname" value="' + e(n.name.split(' ')[0]) + ' 연합" style="width:180px"> ' + btn('allyCreate', '', '연합 창설') + '</p>';
      else {
        h += '<p>가입 초대: ' + Sim().alive().filter((x) => x.id !== n.id && !als.some((a) => a.members.includes(x.id))).map((x) => btn('allyInvite', x.id, e(x.name))).join('') + '</p>';
        const foes = [...new Set(myAl.members.flatMap((m) => Sim().warsOf(m).map((w) => Sim().enemyOf(w, m))))].filter((f) => !myAl.members.includes(f));
        if (foes.length) h += '<p>동맹국 참전 요청: ' + foes.map((f) => btn('allyCall', f, '⚔ ' + e(S0.nations[f].name))).join('') + '</p>';
        h += btn('allyLeave', '', '연합 탈퇴', false, 'danger');
      }
      const invs = (S0.allyInvites || []).filter((x) => x.to === n.id);
      if (invs.length) h += '<p>받은 초대: ' + invs.map((x) => { const a = als.find((y) => y.id === x.al); return a ? btn('allyAccept', a.id, e(a.name) + ' 가입') : ''; }).join('') + '</p>';
    }
    h += '<p class="hint">연합 회원국이 공격받으면 다른 회원국이 자동으로 참전합니다(상호 방위). 회원국끼리는 전쟁할 수 없습니다.</p></div>';
    const A = S0.alien || {};
    h += '<div class="card"><h3>🌌 우주 — ' + e(A.name || '외계 제국') + '</h3>' + (A.fallen ? '<p class="good">몰락함 (D+' + A.fallenDay + ', ' + e(S0.nations[A.fallenBy] ? S0.nations[A.fallenBy].name : '?') + ') — 미래 과학 연구 가능</p>' : '<p>외계 제국 전력 ' + G.fmt(A.hp) + ' / ' + G.fmt(A.maxHp) + '</p>' + bar(A.hp, A.maxHp || 1, '#a050ff') + '<p class="hint">미래 과학은 우주 개발 기술을 모두 연구하고 외계 제국을 몰락시켜야 열립니다. 우주 전투기·순양함·모함을 생산한 뒤 원정을 보내세요. 원정 중에는 외계 전투정이 영토를 습격합니다.</p>' + (ed ? (n.techs.spc_xeno ? btn('expedition', '', n.expedition ? '🛰 원정 중단' : '🚀 우주 원정 개시', false, n.expedition ? '' : 'danger') + ' 우주 전력 ' + G.fmt(Object.keys(n.stock).reduce((s, u) => s + (n.stock[u] || 0) * (G.UNITS[u].space || 0), 0)) : '<p class="warn">우주 개발 → 외계 문명 접촉 기술 필요</p>') : '') + (n.expedition ? '<p class="warn">원정 중</p>' : '')) + '</div>';
    { const M = S0.minv, won = n && n.minvWon; h += '<div class="card"><h3>👾 마더쉽 인베이드</h3>' + (!M ? '<p class="hint">플래닛 인베이전을 격퇴하면 침략군의 본거지 — 우주에 떠 있는 세계 절반 크기의 외계 마더쉽 — 의 위치가 드러납니다.</p>' : '<p class="hint">외계 마더쉽 내부로 침투해 최첨단 함대·장치·병사를 뚫고 깊숙한 곳의 <b>모선 코어</b>에 <b>저거넛 캐논</b>을 쏘세요. 저거넛 에너지가 코어를 타고 퍼져 마더쉽이 먹통이 되면, 코어 주위 포탈로 탈출해 <b>우리 모선</b>을 불러 심장부를 파괴합니다. 클리어하면 모선 강화·다크 디멘션·워 메카가 해금됩니다. (맨몸·전투기·메카·소형 반중력 함선으로 진입)</p>' + (M.down ? '<p class="warn">격침됨 (D+' + M.downDay + ') — 새 마더쉽 도착까지 ' + Math.max(1, 15 - (S0.day - M.downDay)) + '일</p>' : btn('minvEnter', '', '👾 외계 마더쉽 침투')) + (G.Client.me && G.Client.me.minv ? btn('minvExit', '', '🌍 지구로 귀환') : '')) + (won ? '<p class="good">✅ ' + e(n.name) + ' — 클리어 (모선 강화·다크 디멘션·워 메카 연구 가능)</p>' : '') + '</div>'; }
    if (n && (n.techs.dd_time || n.techs.dd_dark)) { const T = S0.tmTrip, lead = n.leaderPid === me().id; h += '<div class="card"><h3>⏳ 다크 디멘션 · 타임머신</h3>' + (n.techs.dd_dark ? '<p>🌑 <b>다크 디멘션</b>: Shift+L(또는 지도) → 목적지 지정 → 암흑 차원 진입. 8초 이상 머무르면 과거가, 16초 이상이면 미래가 보입니다. <b>L</b>: 다크 게이트 — 적 공격만 암흑 차원으로 보내 쏜 쪽으로 되돌림(반사).</p>' + btn('darkMode', '', '🌑 다크 디멘션 이동 (지도)') : '') +
      (n.techs.dd_time ? (T ? '<p class="warn">⏳ 시간 여행 중: ' + e(T.name) + ' — D+' + T.from + ' → D+' + T.to + ' (D+' + T.until + '에 자동 귀환)</p>' + btn('tmReturn', '', '⏩ 현재로 돌아오기') : '<p>과거로 일시적으로 돌아갑니다 (지도자). 세계(국가·영토·전쟁)가 그 시점으로 되돌아가고, 최대 3일 뒤 또는 [현재로 돌아오기]로 원래 시간선으로 복귀합니다. 과거에서 얻은 돈·공적은 유지됩니다.</p><div>' + (S0.tmSnaps || []).map((x, i) => btn('tmTravel', i, (x.l ? x.l + ' ' : '') + 'D+' + x.d, !lead)).reverse().join('') + '</div>') +
      '<p>하루 흐름 ×' + (S0.timeSpeed || 1) + ' ' + [1, 2, 4, 8].map((k) => btn('tmSpeed', k, '×' + k, (S0.timeSpeed || 1) === k)).join('') + '</p><p>🔬 연구 가속 (10일간 ×3, 재사용 30일)' + (n.tmRes > S0.day ? ' — <span class="good">가동 중 (D+' + n.tmRes + '까지)</span>' : '') + ' ' + btn('tmResearch', '', '가속', !lead || n.tmResCd > S0.day) + '</p>' : '') + '</div>'; }
    { const I = S0.invasion; h += '<div class="card"><h3>👽 플래닛 인베이전</h3>' + (!I ? '<p class="hint">외계 제국이 몰락하고 10일 뒤, 고도로 발전한 외계 반중력 함대가 행성을 침공합니다. 격퇴하면 메카 기술이 해금됩니다.</p>' : I.won ? '<p class="good">격퇴함 (D+' + I.wonDay + ') — 메카 기술 해금</p>' : '<p class="warn">침공 진행 중! 침략군 전력 ' + G.fmt(I.hp) + ' / ' + G.fmt(I.maxHp) + '</p>' + bar(I.hp, I.maxHp || 1, '#ff5040') + '<p class="hint">모든 국가의 군사력이 매일 침략군을 깎습니다. 플레이어 주변에 나타나는 침략군 반중력 전함(-60,000)·전투정(-12,000)을 격추하면 크게 줄어듭니다.</p>') + '</div>'; }
    if (ed) {
      const ann = [];
      Sim().provsOf(n.id).forEach((p) => G.World.adj[p.id].forEach((q) => { if (S0.provinces[q].owner === -1 && !ann.includes(q)) ann.push(q); }));
      const pw = Sim().power(n);
      const enemyProvs = S0.provinces.filter((p) => p.owner >= 0 && Sim().atWar(n.id, p.owner));
      const SU = ['u_cm', 'u_bm', 'u_hyper', 'u_orbital'], msl = SU.map((u) => Math.floor(n.stock[u] || 0)), jg = Math.floor(n.stock.u_juggernaut || 0);
      if (!SU.includes(UI.strikeU) || !msl[SU.indexOf(UI.strikeU)]) UI.strikeU = SU.find((u, i) => msl[i] > 0) || 'u_cm';
      const SN = { u_cm: '순항', u_bm: '탄도', u_hyper: '극초음속', u_orbital: '궤도' };
      h += '<div class="grid2"><div class="card"><h3>🚀 전략 타격</h3><div>' + SU.map((u, i) => btn('strikeU', u, (UI.strikeU === u ? '▶ ' : '') + SN[u] + ' ' + msl[i], msl[i] < 1)).join('') + '</div><p class="hint">순항: 저고도 지형추종 · 탄도: 고각 낙하 · 극초음속: 요격 거의 불가 · 궤도: 요격 불가·최강. 대상 지역 클릭 → 발사</p>' + (enemyProvs.length && msl.some((x) => x > 0) ? enemyProvs.map((p) => btn('strike', p.id, '🚀 ' + e(p.name))).join('') : '<p class="hint">' + (enemyProvs.length ? '미사일이 없습니다. 미사일 테크(순항/탄도)를 연구하고 군수 탭에서 생산하세요.' : '교전 중인 적이 없습니다.') + '</p>') + '</div>';
      h += '<div class="card"><h3>⚡ 저거넛 캐논 (보유 ' + jg + ')</h3>' + (jg && enemyProvs.length ? enemyProvs.map((p) => btn('jugg', p.id, '⚡ ' + e(p.name), false, 'danger')).join('') + '<p class="warn">수소폭탄보다 강력. 도시가 증발합니다.</p>' : '<p class="hint">미래 과학 → 저거넛 캐논 연구 후 생산</p>') + '</div></div>';
      h += '<div class="grid2"><div class="card"><h3>무주지 병합 ($6,000)</h3>' + (ann.length ? ann.map((q) => btn('annex', q, e(S0.provinces[q].name) + ' 병합')).join('') : '<p class="hint">인접 무주지 없음</p>') + '</div><div class="card"><h3>☢ 핵 공격 (보유 ' + pw.nukes + ')</h3>';
      if (pw.nukes > 0) h += S0.provinces.filter((p) => p.owner >= 0 && Sim().atWar(n.id, p.owner)).map((p) => btn('nuke', p.id, '☢ ' + e(p.name), false, 'danger')).join('') + '<p class="warn">전 세계 관계 악화 · 안정도 하락</p>';
      else h += '<p class="hint">핵무기 없음</p>';
      h += '</div></div>';
    }
    return h + '<div class="card"><h3>세계의 전쟁 (' + S0.wars.length + ')</h3>' + (S0.wars.map((w) => e(S0.nations[w.a].name) + ' ⚔ ' + e(S0.nations[w.b].name) + ' — ' + (S0.day - w.start) + '일째').join('<br>') || '평화') + '</div>';
  };

  UI.tabs.world = function () {
    let h = '<h2>세계 정세</h2><table><tr><th>국가</th><th>정체</th><th>지도자</th><th>영토</th><th>GDP/일</th><th>전투력</th><th>안정도</th><th>기술</th><th>플레이어</th></tr>';
    for (const n of Sim().alive().sort((a, b) => Sim().power(b).total - Sim().power(a).total)) h += '<tr><td><a data-a="viewN" data-v="' + n.id + '"><span style="color:' + n.color + '">■</span> ' + e(n.name) + '</a></td><td>' + G.GOVS[n.gov].name + '</td><td>' + e(n.leader) + (n.leaderPid ? ' 👑' : '') + '</td><td>' + Sim().provsOf(n.id).length + '</td><td>' + G.money((n.stats || {}).gdp) + '</td><td>' + G.fmt(Sim().power(n).total) + '</td><td class="' + (n.stability < 30 ? 'bad' : '') + '">' + Math.round(n.stability) + '%</td><td>' + Object.keys(n.techs).length + '</td><td>' + S().players.filter((q) => q.nation === n.id).length + '</td></tr>';
    h += '</table><div class="card"><h3>플레이어 (' + S().players.length + ')</h3><table><tr><th>이름</th><th>소속</th><th>계급</th><th>상태</th></tr>';
    for (const q of S().players.slice().sort((a, b) => b.on - a.on || b.rank - a.rank)) h += '<tr><td>' + e(q.name) + '</td><td>' + e(Sim().nname(q.nation)) + '</td><td>' + (S().nations[q.nation] && S().nations[q.nation].leaderPid === q.id ? '👑 ' + Sim().title(S().nations[q.nation]) : G.RANKS[q.rank].name) + (q.post ? ' · ' + G.POSTS[q.post].name : '') + '</td><td>' + (q.on ? '🟢 접속' : '⚪') + '</td></tr>';
    return h + '</table></div>';
  };

  UI.tabs.missions = function () {
    const p = me();
    return '<h2>진행 중인 임무 (' + p.missions.length + '/4)</h2><p class="hint">새 임무는 정부 청사(F)에서 받습니다.</p>' + (p.missions.map((m, i) => '<div class="card">' + e(m.title) + (m.need ? ' — ' + m.have + '/' + m.need : '') + '<br><small>보상 ' + G.money(m.reward) + (m.merit ? ' · 공훈 ' + m.merit : '') + (m.expires ? ' · 기한 D+' + m.expires : '') + '</small> ' + btn('trackM', i, UI.trackIdx % p.missions.length === i ? '추적 중' : '추적', UI.trackIdx % p.missions.length === i) + btn('dropM', i, '포기') + '</div>').join('') || '<p>없음 — 정부 청사(F)에서 받을 수 있습니다.</p>');
  };

  UI.tabs.revolution = function () {
    const p = me(), rv = p.rev, m = G.Client.me, pid = G.World.provAt(m.x, m.y), pr = S().provinces[pid], here = Sim().N(pr.owner);
    let h = '<h2>혁명</h2><p class="hint">정권이 불안정할수록 지지를 모으기 쉽습니다. 정보기관 기술과 치안 예산은 적발 확률을 높입니다. 지지율 50% 이상 지역은 혁명 시 독립하며, 전 지역이 넘으면 정권을 전복합니다.</p>';
    if (!here) h += '<p class="warn">현재 위치는 무주지입니다.</p>';
    else if (here.leaderPid === p.id) h += '<p class="warn">자신의 국가입니다.</p>';
    else {
      const sup = rv.target === here.id ? rv.support[pid] || 0 : 0;
      h += '<div class="card"><h3>현재 위치: ' + e(pr.name) + ' (' + e(here.name) + ', 안정도 ' + Math.round(here.stability) + '%)</h3>지지율: <b>' + Math.round(sup) + '%</b>' + bar(sup, 100, '#e33') + btn('rev', 'cell', '지하 조직 확장 ($1,500)') + btn('rev', 'prop', '선전물 배포 ($300)') + btn('rev', 'bribe', '관료 매수 ($5,000)') + btn('rev', 'arms', '무기 밀반입 ($3,000)') + '</div>';
    }
    if (rv.target >= 0 && S().nations[rv.target]) {
      const t = S().nations[rv.target];
      h += '<div class="card"><h3>대상: ' + e(t.name) + '</h3><table>' + Sim().provsOf(t.id).map((q) => '<tr><td>' + e(q.name) + '</td><td>' + Math.round(rv.support[q.id] || 0) + '% ' + bar(rv.support[q.id] || 0, 100, '#e33') + '</td></tr>').join('') + '</table>무기 비축: ' + Math.round(rv.arms * 100) + '%<h3>혁명 개시</h3>국명: <input id="revname" value="' + e(pr.name) + ' 혁명 공화국"> 정체: <select id="revgov">' + selOpts(G.GOVS, 'democracy', 'name') + '</select> ' + btn('revolution', '', '🔥 혁명 개시 (' + p.revProvinces.length + '개 지역)', !p.revProvinces.length, 'danger') + '</div>';
    }
    return h;
  };
  UI.tabs.admin = function () {
    const p = me();
    if (!p.admin) return '<p>관리자 권한이 없습니다.</p>';
    const opt = (list) => list.map(([k, v]) => '<option value="' + k + '">' + e(v) + '</option>').join('');
    const nats = opt(Sim().alive().map((n) => [n.id, n.name]));
    let h = '<h2>🛠 관리자 (테스트 모드)</h2><p class="hint">테스트용 기능입니다. 사용 기록이 남지 않으며 싱글 플레이에서는 항상 켜져 있습니다.</p><div class="grid2">';
    h += '<div class="card"><h3>캐릭터</h3>' + btn('adm', 'money:10000', '+$10,000') + btn('adm', 'money:100000', '+$100,000') + btn('adm', 'money:1000000', '+$1,000,000') + '<br>' + btn('adm', 'god:', p.god ? '무적 끄기' : '무적 켜기', false, p.god ? 'danger' : '') + btn('adm', 'heal:', '치료·탄약 보급') + btn('adm', 'weapons:', '모든 화기') + btn('adm', 'unwanted:', '수배 해제');
    h += '<label>계급 <select id="adm-rank" data-op="rank">' + opt(G.RANKS.map((r, i) => [i, r.name])) + '</select></label>' + btn('admSel', 'adm-rank', '적용') + '</div>';
    h += '<div class="card"><h3>장비 소환 (즉시 탑승)</h3><select id="adm-veh" data-op="spawn">' + opt(Object.keys(G.VEHICLES).map((k) => [k, G.VEHICLES[k].name + ' (' + { ground: '지상', heli: '헬기', jet: '항공', ship: '함정' }[G.VEHICLES[k].kind] + ')'])) + '</select> ' + btn('admSel', 'adm-veh', '소환');
    h += '<h3>순간이동</h3><select id="adm-city">' + opt(G.World.cities.map((c) => [c.id, c.name + ' (' + Sim().nname(S().provinces[c.id].owner) + ')'])) + '</select> ' + btn('admCity', '', '도시로') + btn('admTp', '', '지도에서 선택') + '</div>';
    h += '<div class="card"><h3>기술 · 재고</h3>' + btn('adm', 'tech:nofut', '현대 기술 전부') + btn('adm', 'tech:all', '미래 기술까지 전부') + '<br><select id="adm-tech" data-op="tech">' + opt(G.TECHS.map((t) => [t.id, '[' + G.BRANCHES[t.br].name + '] ' + t.name])) + '</select> ' + btn('admSel', 'adm-tech', '해금 (선행 포함)');
    h += '<br><select id="adm-unit">' + opt(G.UNIT_ORDER.map((u) => [u, G.UNITS[u].name])) + '</select> <input id="adm-cnt" type="number" value="10" min="1" style="width:70px"> ' + btn('admStock', '', '재고 지급') + '</div>';
    h += '<div class="card"><h3>국가 · 외교</h3><select id="adm-nat">' + nats + '</select><br>' + btn('admNat', 'join', '이 국가 소속') + btn('admNat', 'war', '선전포고') + btn('admNat', 'peace', '강화') + '<br>' + btn('adm', 'leader:', '내 국가의 지도자 되기');
    h += '<h3>적 소환 (교전 테스트)</h3>' + btn('adm', 'enemy:inf', '적 보병 6명') + btn('adm', 'enemy:tank', '적 전차') + btn('adm', 'enemy:ship', '적 군함') + btn('adm', 'ufo:', '외계 전투정') + '<h3>우주</h3>' + btn('adm', 'tech:fut_gravsat', '🛰 반중력 위성 해금') + btn('adm', 'spawn:skycarrier', '천공 모함 소환') + btn('adm', 'spawn:titan', '타이탄 전함 소환') + btn('adm', 'mother:', '🛸 모선 출격 + 탑승') + btn('adm', 'tech:bas_pro3', '🏰 기지 기술 전부') + btn('adm', 'money:500000', '💰 $500,000 (국고 포함)') + '<h3>방패·메카</h3>' + btn('adm', 'tech:shd_plasma', '플라즈마 쉴드까지') + btn('adm', 'tech:shd_jugg', '저거넛 쉴드까지') + btn('adm', 'invasion:', '👽 플래닛 인베이전 시작') + btn('adm', 'invasion:win', '인베이전 격퇴(메카 해금)') + btn('adm', 'spawn:exosuit', '메카슈트') + btn('adm', 'spawn:longarm', '장완 메카') + btn('adm', 'spawn:strider', '장각 메카') + btn('adm', 'spawn:warmech', '중장 메카') + btn('adm', 'spawn:gravmech', '반중력 메카') + btn('adm', 'spawn:juggmech', '저거넛 메카') + '<h3>최종 시스템 (마더쉽 인베이드 · 워 메카 · 다크 디멘션 · 타임머신)</h3>' + btn('adm', 'minv:', '👾 외계 마더쉽 침투') + btn('adm', 'minv:core', '코어 앞으로') + btn('adm', 'minv:off', '코어 정지 (저거넛 명중 처리)') + btn('adm', 'minv:top', '외피 위로') + btn('adm', 'minv:win', '마더쉽 격침 처리') + btn('adm', 'dd:', '클리어 + 다크 디멘션·타임머신·데스스팅거 해금') + btn('adm', 'spawn:dstinger', '🦂 데스스팅거 소환') + btn('adm', 'snap:', '⏳ 타임머신 기록 저장') + btn('adm', 'odm:', '🪝 입체기동장치·뇌창 해금') + btn('cineStart', '', '🎬 시네마틱: 고대병기의 각성') + btn('cine2Start', '', '⚡ 시네마틱 II: 뇌신의 부활') + btn('cine3Start', '', '☠ 시네마틱 III: 멸망의 쌍두') + btn('adm', 'dsi:', '🦂 데스스팅거 내부 진입') + '<h3>기타</h3>' + btn('adm', 'tech:fut_emergency', '🚨 비상 프로토콜·초공간 도약 해금') + btn('adm', 'spawn:gravint', '반중력 요격기') + btn('adm', 'spawn:gravtank', '반중력 강습전차') + btn('adm', 'spawn:gravdestroyer', '반중력 구축함') + btn('adm', 'fort:', '👽 궤도 요새 갑판으로 이동') + btn('adm', 'alien:', '외계 제국 몰락 (미래 과학 해금)') + '</div>';
    h += '<div class="card"><h3>시간</h3>' + btn('adm', 'days:1', '+1일') + btn('adm', 'days:10', '+10일') + btn('adm', 'days:100', '+100일') + '<br><label>하루 길이(초) <input id="adm-ds" type="number" value="' + S().daySec + '" style="width:80px"></label> ' + btn('admDs', '', '적용') + '</div></div>';
    return h;
  };
  UI.tabs.log = () => '<h2>기록</h2><div class="loglist">' + S().log.slice().reverse().map((x) => '<div class="l-' + x.type + '">D+' + x.day + ' ' + e(x.msg) + '</div>').join('') + '</div>';
  UI.tabs.settings = function () {
    const C = G.Client;
    return '<h2>설정</h2><div class="grid2"><div class="card"><h3>조작</h3><label>마우스 감도 <input type="range" min="0.0005" max="0.006" step="0.0005" value="' + C.sens + '" data-c="sens"></label><label class="chk"><input type="checkbox" data-c="invert"' + (C.invert ? ' checked' : '') + '> 마우스 상하 반전</label><label class="chk"><input type="checkbox" data-c="assist"' + (C.assist ? ' checked' : '') + '> 비행 보조 (전투기가 보는 방향으로 자동 선회, 모바일 권장)</label><p class="hint">서버 하루 = ' + S().daySec + '초 · 다음 날까지 ' + Math.round(S().dayLeft || 0) + '초</p></div>' +
      '<div class="card"><h3>조작법</h3><p><b>보병</b>: WASD 이동 · Shift 달리기 · 마우스 조준/좌클릭 사격 · R 재장전 · 1~8/Q 무기 · E 탑승 · F 상호작용 · V 1/3인칭<br><b>지상 차량</b>: W/S 가속·후진 · A/D 조향 · 마우스 포탑 · 좌/우클릭 무장 · E 하차<br><b>헬기</b>: WASD 수평 이동 · Space/Ctrl 상승/하강 · 마우스 기수 방향 · 좌/우클릭/X 무장<br><b>함선</b>: W/S 기관(전진·후진) · A/D 타 · 마우스 함포 조준 · 좌클릭/우클릭/X/R 무장 1~4 · 잠수함 Z 잠항 / Space 부상 · 해안 근처에서 E 하선 · 병기창에서 출항, 암시장에서 보트 구매<br><b>반중력 전투기</b>: Space 상승 · Z 하강 (실속 없음, 공중 정지 가능)<br><b>반중력 강화갑옷</b>: Space 점프(공중에서 3번 더) · Space 유지 활공 · X 대시 도약 · Z 공간 도약(조준점으로 순간이동) · 무제한<br><b>보병</b>: 우클릭 정조준(줌·탄퍼짐 감소)<br><b>호버탱크·반중력 전투기</b>: B 도약 부스트<br><b>전투기</b>: 마우스 또는 W/S 피치 · A/D 롤 · Q/E 러더 · Shift/Ctrl 추력 · 좌클릭 기관포 · 우클릭 미사일 · Space 폭탄/3번 무장 · G 비상 탈출 · V 조종석 시점<br>활주로에서 출고 → Shift로 추력 → 이륙 속도에서 S(또는 마우스 아래)로 기수 들기<br>Y 위성 태블릿 · H 위성 포격 · P 비상 프로토콜 · O 모선 승선 · U 분대원 아군 장비 탑승 · I 소나 핑 · B 방패(도보) · B 초공간 대시 · M 지도에서 초공간 도약 · Tab 국가 · K 작전 지휘 · T 테크 · C 내정보 · J 임무 · N 추적 임무 변경 · M 지도 · Enter 채팅(Tab 채널 전환) · ` 관리자(테스트) · 휠 카메라 거리</p></div></div>';
  };

  // ------------------------------------------------------------ 대화창
  UI.modal = function (html, kind) { UI.modalKind = kind || ''; $('modal-body').innerHTML = html + '<div class="mfoot"><button class="btn" data-a="closeModal">닫기 (Esc)</button></div>'; $('modal').classList.remove('hidden'); };
  UI.openHQ = function (cid, offers) {
    UI.ctxCity = cid; UI.offers = offers || [];
    const p = me(), pr = S().provinces[cid], o = Sim().N(pr.owner), my = myNation();
    let h = '<h2>' + e(pr.name) + ' ' + (o ? '정부 청사' : '시청') + '</h2>';
    if (!o) {
      h += '<p>이 지역은 <b>무주지</b>입니다. 무장 강도단이 활개칩니다.</p>';
      if (!isLeader()) h += '<div class="card"><h3>🏛 건국 ($20,000)</h3>국명: <input id="fname" value="' + e(pr.name) + ' 공화국"> 정체: <select id="fgov">' + selOpts(G.GOVS, 'democracy', 'name') + '</select> ' + btn('found', '', '건국 선포', p.money < 20000) + '</div>';
    } else {
      h += '<p><span style="color:' + o.color + '">■</span> <b>' + e(o.name) + '</b> · ' + G.GOVS[o.gov].name + ' · ' + Sim().title(o) + ' ' + e(o.leader) + ' · 안정도 ' + Math.round(o.stability) + '%</p>';
      if (my && my.id === o.id) h += btn('heal', '', '의무실 치료') + btn('openPanel', 'command', '작전 지휘') + btn('openPanel', 'nation', '국가 패널');
      else if (!my) h += '<div class="card"><h3>🎖 입대</h3>' + btn('join', o.id, o.name + ' 군 입대 (이병)') + '</div>';
    }
    if (o && o.capital === cid) {
      const lead = my && my.id === o.id && o.leaderPid === p.id, cd = (k, d) => { const t = (o.govCd || {})[k]; return t !== undefined && t + d > S().day ? ' (' + (t + d - S().day) + '일 후)' : ''; };
      h = h.replace('정부 청사', '정부 본부 (수도)');
      h += '<div class="card"><h3>🏛 정부 본부 — ' + e(o.name) + '의 수도</h3><p>국고 ' + G.money(o.treasury) + ' · 영토 ' + Sim().provsOf(o.id).length + '개 도시 · 안정도 ' + Math.round(o.stability) + '% · ' + (o.soe ? '<b class="bad">🚨 국가 비상사태</b>' : '평시') + '</p><p class="hint">수도 효과: GDP +25%, 도시 발전 가속, 방어 보너스, 근위대 경비. 수도가 함락되면 안정도 -15와 함께 정부가 다른 도시로 피난합니다.</p>';
      if (lead) {
        const own = Sim().provsOf(o.id).filter((q) => q.id !== cid);
        h += '<h3>원수 집무실</h3>' + btn('gov', 'speech', '🎤 대국민 연설 (안정도 +6)' + cd('speech', 10)) + btn('gov', 'parade', '🎖 열병식 ($8,000 · 안정도 +5)' + cd('parade', 30)) + btn('gov', 'soe', o.soe ? '✅ 비상사태 해제' : '🚨 국가 비상사태 선포', false, o.soe ? '' : 'danger');
        h += '<p class="hint">비상사태: 병력 동원 +35%·안정도 +4·전투력 +10%, 대신 GDP -12%.</p>';
        if (own.length) h += '<div>🏗 수도 이전: <select id="capsel">' + own.map((q) => '<option value="' + q.id + '">' + e(q.name) + '</option>').join('') + '</select> ' + btn('capMove', '', '이전 ($' + G.fmt(20000 + Sim().provsOf(o.id).length * 2000) + ')' + cd('capMove', 30)) + '</div>';
      } else h += '<p class="hint">' + Sim().title(o) + ' 집무실은 국가 원수만 사용할 수 있습니다.</p>';
      h += '</div>';
    }
    if (UI.offers.length) h += '<div class="card"><h3>📋 ' + (my && o && my.id === o.id ? '군 임무' : '용병 계약') + '</h3>' + UI.offers.map((m, i) => '<div>' + e(m.title) + ' — ' + G.money(m.reward) + (m.merit && my && o && my.id === o.id ? ' · 공훈 ' + m.merit : '') + ' ' + btn('acceptM', i, '수락') + '</div>').join('') + '</div>';
    UI.modal(h, 'hq');
  };
  UI.openWarMech = function () {
    const n = myNation(); if (!n) return;
    const h = '<h2>🦂 워 메카 격납고</h2><div class="card">' + ['dstinger', 'dsaurer', 'mthunder'].map((k) => { const d = G.VEHICLES[k], tk = k === 'dsaurer' ? 'wm_saurer' : k === 'mthunder' ? 'wm_mad' : 'wm_stinger', st = Math.floor(n.stock[d.units[0]] || 0); return '<div>' + (k === 'dsaurer' ? '🦖 ' : k === 'mthunder' ? '🦏 ' : '🦂 ') + e(d.name) + ' — ' + (!n.techs[tk] ? '🔒 미연구 (' + e(G.TECH[tk].name) + ')' : '재고 ' + st + ' ' + btn('roomLaunch', 'warmech:' + k, '출격', st < 1)) + '</div>'; }).join('') + '<p class="hint">재고는 군수·생산에서 생산합니다. 데스사우러·매드썬더는 반중력 장치를 달 수 없는 고대병기입니다.</p></div>';
    UI.modal(h, 'warmech');
  };
  UI.openArmory = function (cid) {
    UI.ctxCity = cid;
    const p = me(), pr = S().provinces[cid], n = myNation();
    let h = '<h2>' + e(pr.name) + ' 군 병기창 · 비행장</h2>';
    if (!n || pr.owner !== n.id) return UI.modal(h + '<p class="warn">소속 국가의 병기창이 아닙니다.</p>', 'armory');
    const rk = n.leaderPid === p.id ? 99 : p.rank;
    const wr = G.WEAPON_RANK;
    h += '<div class="card"><h3>개인 화기 지급</h3>' + G.PERSONAL_WEAPONS.map((w) => '<div>' + e(G.WEAPONS[w].name) + ' (' + G.RANKS[wr[w]].name + '+) ' + (p.weapons.includes(w) ? '✅ 보유' : !Sim().weaponAvail(n, w) ? '🔒 미개발' : btn('getW', w, '수령', rk < wr[w])) + '</div>').join('') + '</div>';
    { const t = n.techs, cur = G.Client.me && G.Client.me.odm ? G.Client.me.odm.t : '', TN = (id) => '🔒 미개발 <small>(테크트리 → 보병 → ' + G.TECH[id].name + ')</small>';
      h += '<div class="card"><h3>🪝 입체기동장치 · 뇌창</h3>' +
        '<div>입체기동장치 (쌍칼날·앵커 2개·가스) — ' + (!t.inf_odm ? TN('inf_odm') : cur === 'std' ? '✅ 장착 중 ' + btn('odmEquip', '', '해제') : btn('odmEquip', 'std', '장착')) + '</div>' +
        '<div>대인 입체기동장치 (산탄총 2정·와이어 175m) — ' + (!t.inf_odmap ? TN('inf_odmap') : cur === 'ap' ? '✅ 장착 중 ' + btn('odmEquip', '', '해제') : btn('odmEquip', 'ap', '장착')) + '</div>' +
        '<div>뇌창 (4발, 입체기동장치에 장착 · Q로 전환) — ' + (!t.inf_tspear ? TN('inf_tspear') : '✅ 입체기동장치와 함께 지급') + '</div>' +
        (t.inf_odm ? '<div>' + btn('odmSupply', '', '⛽ 가스·칼날·뇌창 보급 ($200)') + '</div>' : '') +
        '<p class="hint">장착 후: 우클릭 꾹 = 앵커 발사·감기, Space = 가스 분사, Shift = 고속, 좌클릭 = 공격, Q = 뇌창, R = 칼날 교체/재장전, G = 전환·해제. 가스는 어느 도시에서나 F로 보급.</p></div>'; }
    h += '<div class="card"><h3>장비 출고 (국가 재고 차감) — 전투기는 활주로에 배치됩니다</h3>' + G.MIL_VEHICLES.filter((k) => !G.VEHICLES[k].mother).map((k) => {
      const d = G.VEHICLES[k], st = d.units.reduce((s, u) => s + (n.stock[u] || 0), 0);
      const lo = d.loadouts ? ' <select id="lo_' + k + '">' + Object.keys(d.loadouts).map((x) => '<option value="' + x + '">' + G.LOADOUT_NAMES[x] + '</option>').join('') + '</select>' : '';
      const noPort = d.kind === 'ship' && !d.grav && !G.World.cities[cid].port;
      return '<div>' + (d.kind === 'ship' ? '⚓ ' : '') + e(d.name) + ' — 재고 ' + Math.floor(st) + ' · ' + G.RANKS[d.rank].name + '+' + lo + (noPort ? ' <small>(항구 없음)</small>' : '') + ' ' + btn('reqV', k, d.kind === 'ship' ? '출항' : '출고', st < 1 || rk < d.rank || noPort) + '</div>';
    }).join('') + '</div>' + btn('heal', '', '탄약 보급 및 치료');
    { const ms = n.mother, st = Math.floor(n.stock.u_mothership || 0);
      if (n.techs.fut_mothership || ms) h += '<div class="card"><h3>🛸 모선 (최종 병기)</h3>' + (ms ? '<p>출격 중 — 좌표 (' + Math.round(ms.x / 1000) + 'km, ' + Math.round(ms.y / 1000) + 'km) · 선체 ' + G.fmt(ms.hp || G.VEHICLES.mothership.hp) + '</p>' + btn('msBoard', '', '🛸 모선 승선 (전송 빔)') + btn('msPilot', '', '🎮 조종석으로 바로 승선', n.leaderPid !== p.id && p.rank < 12) : '<p>보유 ' + st + '척</p>' + btn('msDeploy', '', '🛸 모선 출격', st < 1 || (n.leaderPid !== p.id && p.rank < 15), 'danger')) + '<p class="hint">어디서든 O 키(모바일 🛸승선)로 전송 빔 승선. 대륙만 한 비행 모선. 내부 격납고에 전투기·전차·함선, 앞쪽 함교 콘솔(조종석·에너지 캐논·저거넛·핵·일반 탄두)에서 여러 명이 외부 스크린을 보며 조종합니다.</p></div>'; }
    if (n.techs.fut_emergency) h += '<div class="card"><h3>🚨 비상 프로토콜</h3>' + btn('emergency', '', '🚨 비상 프로토콜 발동 (P)', false, 'danger') + '<p class="hint">반중력 함대가 초공간 도약으로 날아와 90초간 호위·공격 (재사용 120초).</p></div>';
    { const A = S().alien, sf = Math.floor(n.stock.u_spacefighter || 0);
      if (A && !A.fallen) h += '<div class="card"><h3>🌌 궤도 발사 — ' + e(A.name) + ' 궤도 요새 (고도 15km)</h3>' + (A.fortress && A.fortress.down ? '<p class="warn">요새 파괴됨 — 재건 중</p>' : '<p class="hint">우주 전투기로 즉시 궤도에 올라 요새 근처에 도착합니다. 포탑 10기와 중앙 코어를 파괴하면 제국 전력 -35%. 감속해서 갑판에 착륙한 뒤 E로 내려 보병전도 가능 (반중력 갑옷 권장 — 낙하하면 지상까지 떨어집니다).</p>' + (n.techs.spc_xeno ? btn('orbit', '', '🚀 궤도 발사 (우주 전투기 재고 ' + sf + ')', sf < 1 || rk < G.VEHICLES.spacefighter.rank, 'danger') : '<p class="warn">우주 개발 → 외계 문명 접촉 기술 필요</p>')) + '</div>'; }
    const fl = S().orders.filter((o) => o.nid === n.id && o.status === 'active');
    if (fl.length) h += '<div class="card"><h3>작전 중인 편대 — 합류</h3>' + fl.map((o) => '#' + o.id + ' ' + G.VEHICLES[o.vt].name + ' ' + o.alive + '기 → ' + e(S().provinces[o.target].name) + ' ' + btn('joinFlight', o.id, '합류')).join('<br>') + '</div>';
    UI.modal(h, 'armory');
  };
  UI.openShop = function (cid) {
    UI.ctxCity = cid;
    const p = me(), known = (w) => !G.WEAPONS[w].tech || Sim().alive().some((n) => n.techs[G.WEAPONS[w].tech]);
    let h = '<h2>암시장</h2><p>국적 불문. 보유 ' + G.money(p.money) + '</p><div class="card">';
    h += G.PERSONAL_WEAPONS.filter((w) => w !== 'pistol').map((w) => { const pr = Math.round(G.WEAPONS[w].price * 1.5); return '<div>' + e(G.WEAPONS[w].name) + ' — ' + G.money(pr) + ' ' + (p.weapons.includes(w) ? '✅' : !known(w) ? '🔒' : btn('buyW', w, '구매', p.money < pr)) + '</div>'; }).join('');
    h += '<div>구급 상자 — $200 ' + btn('buyHeal', '', '구매', p.money < 200) + '</div><div>중고 승용차 — $800 ' + btn('buyCar', '', '구매', p.money < 800) + '</div>' + (G.World.cities[cid].port ? '<div>⚓ 민간 보트 (항구에서 출항) — $1,500 ' + btn('buyBoat', '', '구매', p.money < 1500) + '</div>' : '') + '</div>';
    UI.modal(h, 'shop');
  };

  // ------------------------------------------------------------ 이벤트
  UI.acts = {
    tab(v) { UI.tab = v; UI.renderPanel(); },
    close() { UI.closeAll(); },
    closeModal() { $('modal').classList.add('hidden'); },
    viewN(v) { UI.view = +v; UI.tab = 'nation'; UI.renderPanel(); },
    openPanel(v) { $('modal').classList.add('hidden'); UI.openPanel(v, -1); },
    tech(v) { if (UI.canEdit()) act('tech', { v }); },
    unq(v) { act('unq', { v }); },
    pw(v) { const [u, d] = v.split(':'); act('pw', { u, d: +d }); },
    changeGov() { act('changeGov', { v: $('govsel').value }); },
    withdraw() { act('withdraw', { v: +$('amt').value }); },
    deposit() { act('deposit', { v: +$('amt').value }); },
    war(v) { UI.ask(S().nations[v].name + '에 선전포고하시겠습니까?', () => act('war', { v: +v })); },
    peace(v) { act('peace', { v: +v }); },
    acceptPeace(v) { act('acceptPeace', { v: +v }); },
    gift(v) { act('gift', { v: +v }); },
    annex(v) { act('annex', { v: +v }); },
    strike(v) { act('strike', { v: +v, u: UI.strikeU }); },
    strikeU(v) { UI.strikeU = v; UI.renderPanel(true); },
    orbit() { const el = $('lo_spacefighter'); act('orbit', { lo: el ? el.value : undefined }); UI.closeAll(); },
    allyCreate() { act('allyCreate', { name: $('alname').value }); },
    allyInvite(v) { act('allyInvite', { v: +v }); },
    allyAccept(v) { act('allyAccept', { v: +v }); },
    allyLeave() { UI.ask('연합에서 탈퇴하시겠습니까?', () => act('allyLeave')); },
    allyCall(v) { act('allyCall', { v: +v }); },
    expedition() { act('expedition'); },
    jugg(v) { UI.ask('저거넛 캐논을 ' + S().provinces[v].name + '에 발사합니까? 도시가 증발합니다.', () => act('jugg', { v: +v })); },
    nuke(v) { UI.ask('정말로 ' + S().provinces[v].name + '에 핵공격을 하시겠습니까?', () => act('nuke', { v: +v })); },
    leave() { UI.ask('전역하시겠습니까?', () => act('leave')); },
    runElection() { act('runElection'); },
    coup() { UI.ask('쿠데타를 일으키시겠습니까? 실패하면 반역자가 됩니다.', () => act('coup', { v: 'junta' })); },
    rev(v) { act('rev', { v }); },
    revolution() { act('revolution', { name: $('revname').value, gov: $('revgov').value }); },
    dropM(v) { act('dropM', { v: +v }); },
    trackM(v) { UI.trackIdx = +v; UI.renderPanel(true); },
    satOp(v) { act('sat', { op: v, idx: UI.satIdx || 0 }); if (v === 'msTele') UI.closeAll(); },
    basePlace(v) { UI.basePlace = v; UI.baseSecret = !!($('basesecret') && $('basesecret').checked); UI.closeAll(); UI.openBigmap(); },
    baseSecret(v) { act('baseSecret', { v: +v }); },
    baseDemolish(v) { UI.ask('이 기지를 철거합니까?', () => act('baseDemolish', { v: +v })); },
    roomLaunch(v) { const [k, vt] = v.split(':'); act('roomUse', { v: k, vt }); UI.closeAll(); },
    satSel(v) { UI.satIdx = +v; UI.openSat(); },
    satLaunch() { UI.ask('국고 $30,000로 반중력 위성을 추가 발사합니까?', () => act('sat', { op: 'launch' })); },
    gov(v) { if (v === 'soe' && !(myNation() || {}).soe) UI.ask('국가 비상사태를 선포합니까?', () => act('gov', { op: v })); else act('gov', { op: v }); setTimeout(() => G.Net.act('hq'), 400); },
    capMove() { const v = $('capsel').value; UI.ask(S().provinces[v].name + '(으)로 수도를 이전합니까?', () => { act('gov', { op: 'capMove', v: +v }); setTimeout(() => G.Net.act('hq'), 400); }); },
    transit(v) { const [mode, to] = v.split(':'); act('transit', { mode, to: +to }); UI.closeAll(); },
    jumpMode() { UI.jumpMode = !UI.jumpMode; UI.drawBigmap(); },
    emergency() { act('emergency'); },
    msDeploy() { UI.ask('모선을 출격시킵니까? (국가 재고 1척 사용, 현재 위치 상공)', () => { act('msDeploy'); UI.closeAll(); }); },
    msBoard() { act('msBoard'); UI.closeAll(); },
    minvEnter() { UI.ask('외계 마더쉽으로 침투합니까? (탑승 중인 전투기·메카·소형 반중력 함선과 함께)', () => { act('minvEnter'); UI.closeAll(); }); },
    minvExit() { act('minvExit'); UI.closeAll(); },
    minvCall() { act('minvCall'); },
    podAct(v) { act('pod', { op: v }); },
    cineStart() { UI.closeAll(); G.Cine.start(); },
    cine2Start() { UI.closeAll(); G.CineM.start(); },
    cine3Start() { UI.closeAll(); G.CineD.start(); },
    odmSupply() { act('odm', { op: 'supply' }); },
    darkKeep() { UI.darkKeep = UI.darkKeep === false; UI.drawBigmap(); },
    warDarkMap() { UI.darkMode = true; UI.openBigmap(); },
    warDarkClose() { act('warDark', { op: 'close' }); },
    cpcMap() { UI.cpcMode = true; UI.openBigmap(); },
    ancSk(v) { act('anc', { sk: v }); },
    warGateMode() { act('warGate'); },
    odmEquip(v) { act('odm', { op: 'equip', v }); setTimeout(() => UI.ctxCity !== undefined && UI.openArmory(UI.ctxCity), 400); },
    darkMode() { UI.darkMode = true; UI.closeAll(); UI.openBigmap(); },
    tmTravel(v) { UI.ask('이 시점으로 시간 여행을 떠납니까? 세계 전체가 일시적으로 과거로 돌아갑니다.', () => { act('tmTravel', { i: +v }); UI.closeAll(); }); },
    tmReturn() { act('tmReturn'); UI.closeAll(); },
    tmSpeed(v) { act('tmSpeed', { k: +v }); setTimeout(() => UI.renderPanel(true), 300); },
    tmResearch() { act('tmResearch'); setTimeout(() => UI.renderPanel(true), 300); },
    msPilot() { act('msBoard', { seat: 'pilot' }); UI.closeAll(); },
    satDrop(v) { act('sat', { op: 'drop', v, idx: UI.satIdx || 0 }); },
    satDropCrew(v) { act('sat', { op: 'drop', v, crew: 1, idx: UI.satIdx || 0 }); },
    satGrant(v) { act('sat', { op: 'grant', pid: v }); },
    satRevoke(v) { act('sat', { op: 'revoke', pid: v }); },
    adm(v) { const [op, val] = v.split(':'); act('admin', { op, v: val }); },
    admSel(v) { const el = $(v); const op = el.dataset.op; act('admin', { op, v: el.value, u: el.value }); },
    admStock() { act('admin', { op: 'stock', u: $('adm-unit').value, v: +$('adm-cnt').value }); },
    admCity() { act('admin', { op: 'tp', city: +$('adm-city').value }); },
    admNat(v) { act('admin', { op: v, v: +$('adm-nat').value }); },
    admDs() { act('admin', { op: 'daySec', v: +$('adm-ds').value }); },
    admTp() { UI.adminTp = true; $('panel').classList.add('hidden'); UI.open = false; UI.openBigmap(); UI.toast('지도에서 이동할 곳을 누르세요', 'info'); },
    acceptM(v) { act('acceptM', { v: +v }); UI.offers.splice(+v, 1); UI.openHQ(UI.ctxCity, UI.offers); },
    join(v) { act('join', { v: +v }); $('modal').classList.add('hidden'); },
    found() { act('found', { name: $('fname').value, gov: $('fgov').value }); $('modal').classList.add('hidden'); },
    heal() { act('heal'); },
    getW(v) { act('getW', { v }); },
    reqV(v) { const lo = $('lo_' + v); act('reqV', { v, lo: lo ? lo.value : undefined }); UI.closeAll(); },
    buyW(v) { act('buyW', { v }); },
    buyHeal() { act('buyHeal'); },
    buyCar() { act('buyCar'); UI.closeAll(); },
    buyBoat() { act('buyBoat'); UI.closeAll(); },
    airOrder() { const f = UI.cmdForm; act('airOrder', { vt: f.vt, count: f.count, formation: f.formation, mission: f.mission, lo: f.lo, target: f.target, lead: f.lead }); if (f.lead) UI.closeAll(); },
    flightCmd(v) { const [oid, w] = v.split(':'); act('flightCmd', { oid: +oid, v: w }); },
    joinFlight(v) { act('joinFlight', { oid: +v }); UI.closeAll(); },
  };
  UI.changes = {
    view(el) { UI.view = +el.value; UI.renderPanel(); },
    duty(el) { act('duty', { v: el.value }); },
    tax(el) { act('tax', { v: +el.value / 100 }); },
    budget(el) { act('budget', { k: el.dataset.k, v: +el.value }); },
    pol(el) { act('pol', { k: el.dataset.k, v: el.value }); },
    auto(el) { act('auto', { k: el.dataset.k, v: el.checked }); },
    cf(el) { const f = UI.cmdForm, k = el.dataset.k; f[k] = k === 'lead' ? el.checked : k === 'count' || k === 'target' ? +el.value : el.value; if (k === 'mission') f.lo = G.MISSIONS[f.mission].lo; UI.renderPanel(true); },
    fcmd(el) { if (el.value) act('flightCmd', { oid: +el.dataset.oid, v: el.value }); },
    fpri(el) { act('frontPri', { prov: +el.dataset.k, v: +el.value }); },
    fpos(el) { act('posture', { prov: +el.dataset.k, v: el.value }); },
    appoint(el) { act('appoint', { post: el.dataset.k, v: el.value || null }); },
    sens(el) { G.Client.sens = +el.value; },
    invert(el) { G.Client.invert = el.checked; },
    assist(el) { G.Client.assist = el.checked; },
  };
  document.addEventListener('click', (ev) => { const t = ev.target.closest('[data-a]'); if (!t || t.disabled) return; const f = UI.acts[t.dataset.a]; if (f) { ev.preventDefault(); f(t.dataset.v); } });
  document.addEventListener('change', (ev) => { const t = ev.target.closest('[data-c]'); if (t && UI.changes[t.dataset.c]) UI.changes[t.dataset.c](t); });
  document.addEventListener('mouseover', (ev) => { const t = ev.target.closest('[data-h]'); if (t) UI.techDetail(t.dataset.h); });
  document.addEventListener('focusin', (ev) => { if (ev.target.closest && ev.target.closest('#panel')) UI.editing = true; });
  document.addEventListener('focusout', () => { UI.editing = false; });
  // 지도 클릭 (초공간 도약 · 관리자 순간이동) — 페이지 load 이후에 로드돼도 동작하도록 즉시 연결
  const bmInit = () => {
    const bm = $('bigmapc');
    if (!bm || bm._wired) return;
    bm._wired = true;
    const toWorld = (ev) => { const r = bm.getBoundingClientRect(), Wd = G.World; return { x: G.clamp((ev.clientX - r.left) / r.width, 0, 1) * Wd.PW, y: G.clamp((ev.clientY - r.top) / r.height, 0, 1) * Wd.PH }; };
    const bmPick = (ev) => {
      if (!G.World.prov) return;
      const w = toWorld(ev), tx = Math.floor(w.x / G.World.T), ty = Math.floor(w.y / G.World.T);
      if (tx < 0 || ty < 0 || tx >= G.World.W || ty >= G.World.H) return;
      const id = G.World.prov[ty * G.World.W + tx];
      if (id !== UI.bmHover) { UI.bmHover = id; UI.drawBigmap(); }
    };
    bm.addEventListener('mousemove', bmPick);
    bm.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      bmPick(ev);
      const w = toWorld(ev);
      if (UI.basePlace) { act('baseBuild', { type: UI.basePlace, x: Math.round(w.x), y: Math.round(w.y), secret: UI.baseSecret }); UI.basePlace = null; UI.closeAll(); UI.openPanel('bases'); return; }
      if (UI.cpcMode) { act('cpcRemote', { x: Math.round(w.x), y: Math.round(w.y) }); UI.cpcMode = false; UI.closeAll(); return; }
      if (UI.darkMode) { if (G.Client.me && G.Client.me.war) act('warDark', { x: Math.round(w.x), y: Math.round(w.y), keep: UI.darkKeep !== false }); else act('dark', { x: Math.round(w.x), y: Math.round(w.y) }); UI.darkMode = false; UI.closeAll(); return; }
      if (UI.jumpMode) {
        act('hjump', { x: Math.round(w.x), y: Math.round(w.y) });
        UI.toast('🌀 도약 좌표 지정: ' + (w.x / 1000).toFixed(1) + 'km, ' + (w.y / 1000).toFixed(1) + 'km' + (G.World.isWater(w.x, w.y) ? ' (바다)' : ' (육지)'), 'info');
        UI.jumpMode = false; UI.closeAll(); return;
      }
      if (!UI.adminTp) return;
      UI.adminTp = false;
      act('admin', { op: 'tp', x: w.x, y: w.y });
      UI.closeAll();
    });
  };
  bmInit();
  if (document.readyState !== 'complete') addEventListener('load', bmInit);
})();
