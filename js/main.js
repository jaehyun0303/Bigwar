'use strict';
(function () {
  // ------------------------------------------------------------ 저장
  const Save = (G.Save = { KEY: 'bigwar_save_v1' });
  Save.serialize = function () {
    G.S.savedAt = Date.now();
    return JSON.stringify(G.S, (k, v) => (k[0] === '_' ? undefined : v));
  };
  Save.save = function () { try { localStorage.setItem(Save.KEY, Save.serialize()); } catch (e) { console.warn('save failed', e); } };
  Save.has = () => !!localStorage.getItem(Save.KEY);
  Save.wipe = () => localStorage.removeItem(Save.KEY);
  Save.load = function () {
    const raw = localStorage.getItem(Save.KEY);
    if (!raw) return false;
    G.S = JSON.parse(raw);
    G.World.gen(G.S.seed);
    G.World.ownerDirty = true;
    return true;
  };

  // ------------------------------------------------------------ 오디오 (간단한 합성음)
  const Audio = (G.Audio = { ctx: null, last: 0 });
  Audio.init = function () { try { Audio.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* 무음 */ } };
  Audio.noise = function (dur, vol, freq) {
    const c = Audio.ctx;
    if (!c || G.S.settings.mute) return;
    const n = c.createBufferSource(), buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    n.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = c.createGain(); g.gain.value = vol;
    n.connect(f); f.connect(g); g.connect(c.destination); n.start();
  };
  Audio.shot = function (kind) { const now = performance.now(); if (now - Audio.last < 45) return; Audio.last = now; Audio.noise(kind === 'bullet' ? 0.08 : 0.25, kind === 'bullet' ? 0.08 : 0.15, kind === 'bullet' ? 2500 : 900); };
  Audio.boom = function () { Audio.noise(0.7, 0.25, 300); };

  // ------------------------------------------------------------ 입력
  function initInput() {
    const Game = G.Game, cv = document.getElementById('game');
    addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') { if (e.code === 'Escape') e.target.blur(); return; }
      if (!G.S || !Game.pe) return;
      const UI = G.UI;
      if (e.code === 'Escape') { UI.closeAll(); return; }
      if (e.code === 'Tab') { e.preventDefault(); UI.open && UI.tab === 'nation' ? UI.closeAll() : UI.openPanel('nation'); return; }
      if (e.code === 'KeyT') { UI.open && UI.tab === 'tech' ? UI.closeAll() : UI.openPanel('tech'); return; }
      if (e.code === 'KeyC') { UI.open && UI.tab === 'career' ? UI.closeAll() : UI.openPanel('career'); return; }
      if (e.code === 'KeyJ') { UI.open && UI.tab === 'missions' ? UI.closeAll() : UI.openPanel('missions'); return; }
      if (e.code === 'KeyM') { const bm = document.getElementById('bigmap'); if (bm.classList.contains('hidden')) UI.openBigmap(); else bm.classList.add('hidden'); return; }
      if (UI.anyOpen()) return;
      if (e.code === 'KeyP') { Game.userPause = !Game.userPause; UI.hud(); return; }
      Game.keys[e.code] = true;
      if (e.code === 'Space') e.preventDefault();
      if (e.code === 'KeyE') Game.interactKey();
      if (e.code === 'KeyF') Game.useKey();
      if (e.code === 'KeyR' && !Game.pe.veh) { const W0 = G.WEAPONS[Game.pe.weapon]; if (Game.pe.mag < W0.mag && Game.pe.rl <= 0) Game.pe.rl = W0.reload; }
      if (/^Digit[1-8]$/.test(e.code)) { const i = +e.code.slice(5) - 1, p = G.S.player; if (p.weapons[i]) { p.cur = i; Game.pe.weapon = p.weapons[i]; Game.pe.mag = Math.min(Game.pe.mag, G.WEAPONS[p.weapons[i]].mag); Game.pe.rl = G.WEAPONS[p.weapons[i]].reload * 0.5; } }
      if (e.code === 'KeyQ') { const p = G.S.player; if (p.weapons.length > 1) { p.cur = (p.cur + 1) % p.weapons.length; Game.pe.weapon = p.weapons[p.cur]; Game.pe.rl = G.WEAPONS[Game.pe.weapon].reload * 0.5; } }
    });
    addEventListener('keyup', (e) => { G.Game.keys[e.code] = false; });
    addEventListener('blur', () => { G.Game.keys = {}; G.Game.mouse.l = G.Game.mouse.r = false; });
    cv.addEventListener('mousemove', (e) => { Game.mouse.x = e.clientX; Game.mouse.y = e.clientY; });
    cv.addEventListener('mousedown', (e) => { if (!Audio.ctx) Audio.init(); if (e.button === 0) { Game.mouse.l = true; Game.mouse.lUsed = false; } if (e.button === 2) Game.mouse.r = true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) Game.mouse.l = false; if (e.button === 2) Game.mouse.r = false; });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('wheel', (e) => { Game.cam.uz = G.clamp(Game.cam.uz * (e.deltaY > 0 ? 0.9 : 1.1), 0.45, 1.8); }, { passive: true });
  }

  // ------------------------------------------------------------ 루프
  let last = 0;
  function loop(ts) {
    const Game = G.Game;
    const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
    last = ts;
    if (G.S && Game.pe) try {
      const w = G.Render.toWorld(Game.mouse.x, Game.mouse.y);
      Game.mouse.wx = w.x; Game.mouse.wy = w.y;
      const paused = Game.userPause || G.UI.anyOpen();
      if (!paused) Game.update(dt);
      G.Render.draw();
      Game.hudT -= dt;
      if (Game.hudT <= 0) { Game.hudT = 0.2; G.UI.hud(); G.Render.minimap(); }
      Game.saveT += dt;
      if (Game.saveT > 20) { Game.saveT = 0; G.Save.save(); }
    } catch (err) { console.error(err); }
    requestAnimationFrame(loop);
  }

  // ------------------------------------------------------------ 시작
  function startWorld(isNew, opts) {
    const p = G.S.player;
    G.Game.humans = []; G.Game.vehicles = [];
    let x = p.x, y = p.y;
    if (isNew) {
      let c;
      if (opts.mode === 'join') {
        const n = G.pick(G.Sim.alive());
        c = G.World.cities[n.capital];
        G.P.join(n.id);
        p.weapons = ['pistol', 'rifle']; p.cur = 1;
      } else {
        const neutral = G.S.provinces.filter((q) => q.owner === -1);
        c = G.World.cities[(neutral.length ? G.pick(neutral) : G.pick(G.S.provinces)).id];
      }
      x = c.hq.x + 70; y = c.hq.y + 70;
    }
    G.Game.spawnPlayer(x, y);
    document.getElementById('title').classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    G.UI.toast('Tab: 국가 패널 · T: 테크트리 · M: 지도 · F: 청사/병기창/암시장', 'info');
    if (isNew) {
      if (opts.mode === 'join') G.UI.toast('당신은 ' + G.P.nation().name + '의 신병입니다. 정부 청사(F)에서 임무를 받으세요.', 'major');
      else G.UI.toast('당신은 무주지의 무국적 용병입니다. 근처 국가 청사에서 입대하거나, 돈을 모아 이곳에 건국하세요.', 'major');
    }
    G.Save.save();
  }

  function title() {
    const t = document.getElementById('title');
    const has = Save.has();
    t.innerHTML = '<div class="tbox"><h1>BIGWAR</h1><p class="sub">오픈월드 전쟁 · 국가 경영 시뮬레이터</p>' +
      (has ? '<button class="btn big" id="b-cont">이어하기</button>' : '') +
      '<div class="newg"><input id="pname" placeholder="이름" value="' + G.genName() + '"><input id="pseed" placeholder="월드 시드" value="' + Math.floor(Math.random() * 1e6) + '"><br>' +
      '<button class="btn big" id="b-merc">무국적 용병으로 시작</button><button class="btn big" id="b-join">임의 국가의 신병으로 시작</button></div>' +
      '<p class="hint">국가에 입대해 공을 세워 승진하고, 쿠데타나 선거로 정권을 잡거나, 혁명을 일으키거나, 무주지에 직접 건국하세요.<br>게임을 끈 동안에도 세계는 진행되며, 당신의 국가는 설정한 정책대로 운영됩니다.</p></div>';
    const newGame = (mode) => {
      if (has && !confirm('기존 세이브를 덮어씁니다. 계속할까요?')) return;
      const seed = (+document.getElementById('pseed').value || Math.floor(Math.random() * 1e6)) >>> 0;
      G.Sim.newWorld(seed);
      G.S.player = G.P.newPlayer(document.getElementById('pname').value.trim() || '무명 용병');
      // 개전 전 시뮬레이션 몇 일
      G.Sim.offline = true;
      for (let i = 0; i < 20; i++) G.Sim.day(true);
      G.Sim.offline = false; G.Sim.report = [];
      startWorld(true, { mode });
    };
    document.getElementById('b-merc').onclick = () => newGame('merc');
    document.getElementById('b-join').onclick = () => newGame('join');
    if (has) document.getElementById('b-cont').onclick = () => {
      Save.load();
      const S = G.S, el = Date.now() - (S.savedAt || Date.now());
      const days = Math.min(S.settings.offlineCap, Math.floor(el / (S.settings.offlineMinPerDay * 60000)));
      const p = S.player, n = G.P.nation();
      const before = { money: p.money, merit: p.merit, rank: G.P.rankName(), nation: p.nation, provs: n ? G.Sim.provsOf(n.id).length : 0, techs: n ? Object.keys(n.techs).length : 0, treasury: n ? n.treasury : 0 };
      G.Sim.offline = true; G.Sim.report = [];
      for (let i = 0; i < days; i++) G.Sim.day(true);
      G.Sim.offline = false;
      startWorld(false);
      if (days > 0) G.UI.offlineReport(days, before);
      G.Sim.report = [];
    };
  }

  addEventListener('load', () => {
    G.Render.init();
    G.UI.init();
    initInput();
    title();
    addEventListener('beforeunload', () => { if (G.S && G.Game.pe) Save.save(); });
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (!G.S || !G.Game.pe) return;
      if (document.hidden) { Save.save(); hiddenAt = Date.now(); return; }
      if (!hiddenAt) return;
      const S = G.S, days = Math.min(S.settings.offlineCap, Math.floor((Date.now() - hiddenAt) / (S.settings.offlineMinPerDay * 60000)));
      hiddenAt = 0;
      if (days <= 0) return;
      const p = S.player, n = G.P.nation();
      const before = { money: p.money, merit: p.merit, rank: G.P.rankName(), nation: p.nation, provs: n ? G.Sim.provsOf(n.id).length : 0, techs: n ? Object.keys(n.techs).length : 0, treasury: n ? n.treasury : 0 };
      G.Sim.offline = true; G.Sim.report = [];
      for (let i = 0; i < days; i++) G.Sim.day(true);
      G.Sim.offline = false;
      G.UI.offlineReport(days, before);
      G.Sim.report = [];
    });
    requestAnimationFrame(loop);
  });
})();
