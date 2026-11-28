'use strict';
(function () {
  const R = (G.Render = {});
  let cv, ctx, mm, mctx;
  R.init = function () {
    cv = document.getElementById('game'); ctx = cv.getContext('2d');
    mm = document.getElementById('minimap'); mctx = mm.getContext('2d');
    const rs = () => { cv.width = innerWidth; cv.height = innerHeight; };
    addEventListener('resize', rs); rs();
  };
  R.toWorld = function (sx, sy) {
    const c = G.Game.cam;
    return { x: (sx - cv.width / 2) / c.z + c.x, y: (sy - cv.height / 2) / c.z + c.y };
  };

  const TILE_COL = ['#1d4e7a', '#c8b47a', '#4b7a3a', '#2f5a2a', '#3b3b3e', '#6b6f78', '#6b5a45', '#5a5f4a', '#8a8578', '#5d8c44'];

  R.draw = function () {
    const Game = G.Game, W = G.World, T = W.T, cam = Game.cam, S = G.S;
    const w = cv.width, h = cv.height, z = cam.z;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#163d60'; ctx.fillRect(0, 0, w, h);
    const sh = Game.shake ? (Math.random() - 0.5) * Game.shake : 0, sh2 = Game.shake ? (Math.random() - 0.5) * Game.shake : 0;
    ctx.setTransform(z, 0, 0, z, w / 2 - cam.x * z + sh, h / 2 - cam.y * z + sh2);
    const x0 = Math.max(0, Math.floor((cam.x - w / 2 / z) / T) - 1), x1 = Math.min(W.W - 1, Math.ceil((cam.x + w / 2 / z) / T) + 1);
    const y0 = Math.max(0, Math.floor((cam.y - h / 2 / z) / T) - 1), y1 = Math.min(W.H - 1, Math.ceil((cam.y + h / 2 / z) / T) + 1);
    const TT = W.TT, tiles = W.tiles, bh = W.bh, t = Game.t;
    // 지형
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * W.W + x, tt = tiles[i], px = x * T, py = y * T;
      if (tt === TT.GRASS || tt === TT.PARK) { ctx.fillStyle = (bh[i] & 3) === 0 ? '#4f7f3d' : tt === TT.PARK ? '#5d8c44' : '#4b7a3a'; ctx.fillRect(px, py, T + 0.5, T + 0.5); }
      else if (tt === TT.WATER) { ctx.fillStyle = (x + y + Math.floor(t * 1.5)) % 7 === 0 ? '#22588a' : '#1d4e7a'; ctx.fillRect(px, py, T + 0.5, T + 0.5); }
      else if (tt === TT.BUILD) {
        const v = 70 + (bh[i] % 60);
        ctx.fillStyle = 'rgb(' + v + ',' + (v + 4) + ',' + (v + 12) + ')'; ctx.fillRect(px, py, T + 0.5, T + 0.5);
      } else { ctx.fillStyle = TILE_COL[tt]; ctx.fillRect(px, py, T + 0.5, T + 0.5); }
      if (tt === TT.FOREST) { ctx.fillStyle = '#244a20'; ctx.beginPath(); ctx.arc(px + 8 + (bh[i] % 8), py + 10, 9, 0, 7); ctx.arc(px + 22, py + 20 + (bh[i] % 6), 10, 0, 7); ctx.fill(); }
      if (tt === TT.ROAD && (x + y) % 2 === 0) {
        const lr = tiles[i + 1] === TT.ROAD && tiles[i - 1] === TT.ROAD, ud = tiles[i + W.W] === TT.ROAD && tiles[i - W.W] === TT.ROAD;
        ctx.fillStyle = '#5a5a5e';
        if (lr && !ud) ctx.fillRect(px + 6, py + (y % 2 ? 0 : T) - 1, 14, 2);
        else if (ud && !lr) ctx.fillRect(px + (x % 2 ? 0 : T) - 1, py + 6, 2, 14);
      }
      if (tt === TT.BRIDGE) { ctx.fillStyle = '#4a3c2c'; ctx.fillRect(px, py, T, 3); ctx.fillRect(px, py + T - 3, T, 3); }
      if (tt === TT.BASE && (x + y) % 3 === 0) { ctx.fillStyle = '#666b52'; ctx.fillRect(px + 4, py + 4, T - 8, T - 8); }
    }
    // 건물 입체감
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * W.W + x;
      if (tiles[i] !== TT.BUILD) continue;
      const px = x * T, py = y * T;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      if (tiles[i + 1] !== TT.BUILD) ctx.fillRect(px + T, py + 4, 6, T);
      if (tiles[i + W.W] !== TT.BUILD) ctx.fillRect(px + 4, py + T, T, 6);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      if (tiles[i - 1] !== TT.BUILD) ctx.fillRect(px, py, 3, T);
      if (tiles[i - W.W] !== TT.BUILD) ctx.fillRect(px, py, T, 3);
      if (bh[i] % 9 === 0) { ctx.fillStyle = 'rgba(30,30,40,0.5)'; ctx.fillRect(px + 9, py + 9, 12, 12); }
    }
    // 국경선
    ctx.lineWidth = 4;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = y * W.W + x, a = S.provinces[W.prov[i]].owner;
      const r = S.provinces[W.prov[i + 1]].owner, d = S.provinces[W.prov[i + W.W]].owner;
      if (a !== r) { ctx.strokeStyle = a >= 0 ? S.nations[a].color : '#ccc'; ctx.globalAlpha = 0.65; ctx.beginPath(); ctx.moveTo(x * T + T - 2, y * T); ctx.lineTo(x * T + T - 2, y * T + T); ctx.stroke(); ctx.strokeStyle = r >= 0 ? S.nations[r].color : '#ccc'; ctx.beginPath(); ctx.moveTo(x * T + T + 2, y * T); ctx.lineTo(x * T + T + 2, y * T + T); ctx.stroke(); }
      if (a !== d) { ctx.strokeStyle = a >= 0 ? S.nations[a].color : '#ccc'; ctx.globalAlpha = 0.65; ctx.beginPath(); ctx.moveTo(x * T, y * T + T - 2); ctx.lineTo(x * T + T, y * T + T - 2); ctx.stroke(); ctx.strokeStyle = d >= 0 ? S.nations[d].color : '#ccc'; ctx.beginPath(); ctx.moveTo(x * T, y * T + T + 2); ctx.lineTo(x * T + T, y * T + T + 2); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
    // 도시 시설
    for (const c of W.cities) {
      if (Math.abs(c.px - cam.x) > w / z + 600 || Math.abs(c.py - cam.y) > h / z + 600) continue;
      const o = S.provinces[c.id].owner, col = o >= 0 ? S.nations[o].color : '#999';
      // 본부
      ctx.fillStyle = '#3d3a35'; ctx.fillRect(c.hq.x - 60, c.hq.y - 60, 120, 120);
      ctx.fillStyle = '#6f6656'; ctx.fillRect(c.hq.x - 52, c.hq.y - 52, 104, 104);
      ctx.fillStyle = col; ctx.fillRect(c.hq.x - 20, c.hq.y - 50, 40, 24);
      ctx.strokeStyle = '#ddd'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(c.hq.x - 20, c.hq.y - 50); ctx.lineTo(c.hq.x - 20, c.hq.y - 10); ctx.stroke();
      ctx.fillStyle = '#ffffffcc'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(o >= 0 ? '정부 청사' : '시청 (무주지)', c.hq.x, c.hq.y + 10);
      ctx.font = 'bold 22px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText(c.name, c.hq.x, c.hq.y + 36);
      // 병기창
      ctx.fillStyle = '#4b5320'; ctx.fillRect(c.armory.x - 70, c.armory.y - 70, 140, 140);
      ctx.strokeStyle = '#e6d34a'; ctx.setLineDash([10, 8]); ctx.strokeRect(c.armory.x - 66, c.armory.y - 66, 132, 132); ctx.setLineDash([]);
      ctx.fillStyle = '#e6d34a'; ctx.font = 'bold 14px sans-serif'; ctx.fillText('군 병기창', c.armory.x, c.armory.y + 5);
      // 암시장
      ctx.fillStyle = '#5b3a29'; ctx.fillRect(c.shop.x - 22, c.shop.y - 22, 44, 44);
      ctx.fillStyle = '#ffd36b'; ctx.font = 'bold 20px sans-serif'; ctx.fillText('$', c.shop.x, c.shop.y + 7);
      ctx.font = '12px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('암시장', c.shop.x, c.shop.y + 36);
    }
    // 흔적/잔해
    for (const f of Game.fx) {
      if (f.type === 'blood') { ctx.fillStyle = 'rgba(120,10,10,' + (0.6 * (1 - f.t / f.life)) + ')'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 7); ctx.fill(); }
      else if (f.type === 'wreck') { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.ang); ctx.fillStyle = 'rgba(25,22,20,' + (1 - f.t / f.life) + ')'; ctx.fillRect(-f.w / 2, -f.h / 2, f.w, f.h); ctx.restore(); }
    }
    for (const k of Game.pickups) { ctx.fillStyle = '#3fbf3f'; ctx.fillRect(k.x - 6, k.y - 4, 12, 8); ctx.fillStyle = '#fff'; ctx.font = '8px sans-serif'; ctx.fillText('$', k.x, k.y + 3); }
    // 지상 차량
    for (const v of Game.vehicles) if (v.d.kind === 'ground') R.vehicle(v);
    // 사람
    for (const h of Game.humans) if (!h.dead && !h.veh) R.human(h);
    // 투사체
    for (const p of Game.projs) {
      if (p.kind === 'bullet') { ctx.strokeStyle = '#ffe680'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.012, p.y - p.vy * 0.012); ctx.stroke(); }
      else if (p.kind === 'bomb') { const s = 1 + (p.life / 0.8) * 1.5; ctx.fillStyle = '#222'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 5 * s, 3 * s, Math.atan2(p.vy, p.vx), 0, 7); ctx.fill(); }
      else { ctx.fillStyle = p.kind === 'shell' ? '#ffcc66' : '#ff7b29'; ctx.beginPath(); ctx.arc(p.x, p.y, p.kind === 'shell' ? 3.5 : 4, 0, 7); ctx.fill(); }
    }
    // 항공기
    for (const v of Game.vehicles) if (v.d.kind !== 'ground') R.vehicle(v);
    // 이펙트
    for (const f of Game.fx) {
      const k = f.t / f.life;
      if (f.type === 'boom') { ctx.fillStyle = 'rgba(255,' + (160 - k * 120) + ',40,' + (1 - k) + ')'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.4 + k * 0.8), 0, 7); ctx.fill(); }
      else if (f.type === 'smoke') { ctx.fillStyle = (f.dark ? 'rgba(30,30,30,' : 'rgba(170,170,170,') + 0.45 * (1 - k) + ')'; ctx.beginPath(); ctx.arc(f.x, f.y - k * 10, f.r * (1 + k), 0, 7); ctx.fill(); }
      else if (f.type === 'flash') { ctx.fillStyle = 'rgba(255,240,150,0.9)'; ctx.beginPath(); ctx.arc(f.x, f.y, 6, 0, 7); ctx.fill(); }
      else if (f.type === 'spark') { ctx.fillStyle = '#ffd'; ctx.fillRect(f.x - 2, f.y - 2, 4, 4); }
      else if (f.type === 'nuke') { ctx.fillStyle = 'rgba(255,' + (200 - k * 150) + ',80,' + (0.8 * (1 - k)) + ')'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.3 + k), 0, 7); ctx.fill(); }
    }
    // 조준선
    const pe = Game.pe, m = Game.mouse;
    if (pe && !pe.dead) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.5 / z;
      ctx.beginPath(); ctx.arc(m.wx, m.wy, 10 / z, 0, 7); ctx.moveTo(m.wx - 16 / z, m.wy); ctx.lineTo(m.wx - 5 / z, m.wy); ctx.moveTo(m.wx + 5 / z, m.wy); ctx.lineTo(m.wx + 16 / z, m.wy); ctx.stroke();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (Game.flash > 0) { ctx.fillStyle = 'rgba(255,255,240,' + Math.min(1, Game.flash / 1.5) + ')'; ctx.fillRect(0, 0, w, h); }
    if (Game.deadT > 0) { ctx.fillStyle = 'rgba(80,0,0,0.4)'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#fff'; ctx.font = 'bold 48px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('사망', w / 2, h / 2); }
    if (pe && pe.hp < pe.maxHp * 0.3 && !pe.dead) { ctx.fillStyle = 'rgba(160,0,0,' + (0.25 + Math.sin(Game.t * 6) * 0.1) + ')'; ctx.fillRect(0, 0, w, h); }
  };

  R.human = function (h) {
    const Game = G.Game;
    ctx.save(); ctx.translate(h.x, h.y);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(2, 3, h.r, 0, 7); ctx.fill();
    ctx.rotate(h.ang);
    if (h.role !== 'civ') { ctx.fillStyle = '#222'; ctx.fillRect(4, -2.5, h.weapon === 'pistol' ? 10 : h.weapon === 'sniper' ? 24 : h.weapon === 'rpg' ? 20 : 17, 5); }
    ctx.fillStyle = h.hitT > 0 ? '#fff' : h.color; ctx.beginPath(); ctx.arc(0, 0, h.r, 0, 7); ctx.fill();
    ctx.lineWidth = h.role === 'player' ? 3 : 1.5;
    ctx.strokeStyle = h.role === 'player' ? '#ffd700' : h.role === 'squad' ? '#7fd8ff' : h.role === 'soldier' ? '#111' : 'rgba(0,0,0,0.4)'; ctx.stroke();
    if (h.role === 'soldier' || h.role === 'squad') { ctx.fillStyle = '#3a4a2a'; ctx.beginPath(); ctx.arc(-1, 0, 5.5, 0, 7); ctx.fill(); }
    ctx.restore();
    if (h.hp < h.maxHp && h.role !== 'player') { ctx.fillStyle = '#300'; ctx.fillRect(h.x - 10, h.y - 18, 20, 3); ctx.fillStyle = '#e33'; ctx.fillRect(h.x - 10, h.y - 18, 20 * Math.max(0, h.hp / h.maxHp), 3); }
    if ((h.role === 'soldier') && Game.hostile(Game.pe, h)) { ctx.fillStyle = '#ff3b3b'; ctx.beginPath(); ctx.moveTo(h.x, h.y - 21); ctx.lineTo(h.x - 4, h.y - 27); ctx.lineTo(h.x + 4, h.y - 27); ctx.fill(); }
  };

  R.vehicle = function (v) {
    const d = v.d, Game = G.Game;
    const lift = d.kind === 'heli' ? v.alt * 26 : d.kind === 'jet' ? v.alt * 60 : 0;
    // 그림자
    if (lift) { ctx.save(); ctx.translate(v.x + lift * 0.5, v.y + lift); ctx.rotate(v.ang); ctx.fillStyle = 'rgba(0,0,0,0.3)'; R.shape(v, true); ctx.restore(); }
    ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(v.ang);
    if (v.hitT > 0) ctx.globalAlpha = 0.7;
    R.shape(v, false);
    ctx.restore();
    if (v.hp < v.maxHp && (v.ai || v.driver)) { ctx.fillStyle = '#300'; ctx.fillRect(v.x - 22, v.y - d.h - 8, 44, 4); ctx.fillStyle = v.pside ? '#4f4' : '#e83'; ctx.fillRect(v.x - 22, v.y - d.h - 8, 44 * Math.max(0, v.hp / v.maxHp), 4); }
    if (v.ai === 'mil' && Game.hostile(Game.pe, v)) { ctx.fillStyle = '#ff3b3b'; ctx.beginPath(); ctx.moveTo(v.x, v.y - d.h - 12); ctx.lineTo(v.x - 6, v.y - d.h - 20); ctx.lineTo(v.x + 6, v.y - d.h - 20); ctx.fill(); }
  };
  R.shape = function (v, shadow) {
    const d = v.d, w = d.w, h = d.h;
    const col = shadow ? null : v.vt === 'car' ? v.color : G.shade(v.color, -0.35);
    const fill = (c) => { if (!shadow) ctx.fillStyle = c; };
    if (d.kind === 'ground') {
      if (d.tank || v.vt === 'apc') { fill('#222'); ctx.fillRect(-w / 2, -h / 2, w, 7); ctx.fillRect(-w / 2, h / 2 - 7, w, 7); }
      fill(col); ctx.fillRect(-w / 2 + (d.tank ? 2 : 0), -h / 2 + (d.tank ? 5 : 0), w - (d.tank ? 4 : 0), h - (d.tank ? 10 : 0));
      if (v.vt === 'car') { fill('rgba(20,30,40,0.8)'); ctx.fillRect(w * 0.08, -h / 2 + 3, w * 0.22, h - 6); ctx.fillRect(-w * 0.35, -h / 2 + 3, w * 0.15, h - 6); }
      if (d.turret && !shadow) {
        ctx.rotate(v.turret - v.ang);
        ctx.fillStyle = G.shade(v.color, -0.15);
        if (d.tank) { ctx.beginPath(); ctx.arc(0, 0, h * 0.33, 0, 7); ctx.fill(); ctx.fillStyle = '#333'; ctx.fillRect(0, -3, w * 0.7, 6); }
        else { ctx.fillStyle = '#333'; ctx.fillRect(0, -2, w * 0.4, 4); ctx.beginPath(); ctx.arc(0, 0, 6, 0, 7); ctx.fill(); }
      }
    } else if (d.kind === 'heli') {
      fill(col); ctx.beginPath(); ctx.ellipse(4, 0, w * 0.32, h * 0.6, 0, 0, 7); ctx.fill();
      ctx.fillRect(-w / 2, -3, w * 0.5, 6); ctx.fillRect(-w / 2, -8, 5, 16);
      if (!shadow) { ctx.fillStyle = 'rgba(150,200,255,0.6)'; ctx.beginPath(); ctx.ellipse(w * 0.2, 0, 7, h * 0.4, 0, 0, 7); ctx.fill(); }
      if (!shadow) { ctx.strokeStyle = 'rgba(30,30,30,0.7)'; ctx.lineWidth = 3; const r = v.rotor || 0; ctx.beginPath(); for (let k = 0; k < 2; k++) { const a = r + (k * Math.PI) / 2; ctx.moveTo(4 - Math.cos(a) * 34, -Math.sin(a) * 34); ctx.lineTo(4 + Math.cos(a) * 34, Math.sin(a) * 34); } ctx.stroke(); }
    } else {
      fill(col);
      ctx.beginPath(); ctx.moveTo(w * 0.6, 0); ctx.lineTo(-w * 0.1, -h * 0.55); ctx.lineTo(-w * 0.3, -h * 0.55); ctx.lineTo(-w * 0.2, -4); ctx.lineTo(-w * 0.5, -h * 0.25); ctx.lineTo(-w * 0.55, h * 0.25); ctx.lineTo(-w * 0.2, 4); ctx.lineTo(-w * 0.3, h * 0.55); ctx.lineTo(-w * 0.1, h * 0.55); ctx.closePath(); ctx.fill();
      if (!shadow) { ctx.fillStyle = 'rgba(150,200,255,0.8)'; ctx.fillRect(w * 0.15, -2.5, 10, 5); if (v.spd > 100) { ctx.fillStyle = 'rgba(255,160,60,0.7)'; ctx.beginPath(); ctx.arc(-w * 0.55, 0, 4 + Math.random() * 3, 0, 7); ctx.fill(); } }
    }
  };

  R.minimap = function () {
    const W = G.World, Game = G.Game, S = G.S;
    if (W.ownerDirty) W.renderOwnerMap();
    const s = mm.width / W.W;
    mctx.imageSmoothingEnabled = false;
    mctx.drawImage(W.ownerCanvas, 0, 0, mm.width, mm.height);
    // 전선 표시
    const fr = G.Sim.fronts();
    mctx.fillStyle = 'rgba(255,40,40,' + (0.5 + Math.sin(Game.t * 5) * 0.3) + ')';
    for (const f of fr) { const a = W.cities[f.pa.id], b = W.cities[f.pb.id]; mctx.beginPath(); mctx.arc(((a.x + b.x) / 2) * s, ((a.y + b.y) / 2) * s, 3, 0, 7); mctx.fill(); }
    mctx.fillStyle = '#fff'; mctx.font = '8px sans-serif'; mctx.textAlign = 'center';
    for (const c of W.cities) { mctx.fillRect(c.x * s - 1, c.y * s - 1, 3, 3); }
    const pe = Game.pe;
    if (pe) {
      mctx.strokeStyle = 'rgba(255,255,255,0.7)'; mctx.lineWidth = 1;
      const vw = innerWidth / Game.cam.z / W.T * s, vh = innerHeight / Game.cam.z / W.T * s;
      mctx.strokeRect((Game.cam.x / W.T) * s - vw / 2, (Game.cam.y / W.T) * s - vh / 2, vw, vh);
      mctx.fillStyle = '#ffd700'; mctx.beginPath(); mctx.arc((pe.x / W.T) * s, (pe.y / W.T) * s, 3.5, 0, 7); mctx.fill();
      mctx.strokeStyle = '#000'; mctx.stroke();
    }
    for (const m of S.player.missions) {
      const pid = m.prov !== undefined ? m.prov : null;
      if (pid === null) continue;
      const c = W.cities[pid];
      mctx.strokeStyle = '#3ff'; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(c.x * s, c.y * s, 6, 0, 7); mctx.stroke();
    }
  };

  R.bigmap = function (canvas, hover) {
    const W = G.World, S = G.S, c2 = canvas.getContext('2d');
    if (W.ownerDirty) W.renderOwnerMap();
    const size = Math.min(innerWidth - 380, innerHeight - 80);
    canvas.width = canvas.height = size;
    const s = size / W.W;
    c2.imageSmoothingEnabled = false;
    c2.drawImage(W.ownerCanvas, 0, 0, size, size);
    const fr = G.Sim.fronts();
    c2.strokeStyle = 'rgba(255,50,50,0.9)'; c2.lineWidth = 3;
    for (const f of fr) { const a = W.cities[f.pa.id], b = W.cities[f.pb.id]; c2.setLineDash([6, 4]); c2.beginPath(); c2.moveTo(a.x * s, a.y * s); c2.lineTo(b.x * s, b.y * s); c2.stroke(); }
    c2.setLineDash([]);
    c2.textAlign = 'center';
    for (const c of W.cities) {
      const p = S.provinces[c.id], n = G.Sim.N(p.owner);
      const cap = n && n.capital === c.id;
      c2.fillStyle = '#fff'; c2.beginPath(); c2.arc(c.x * s, c.y * s, cap ? 6 : 4, 0, 7); c2.fill();
      if (cap) { c2.strokeStyle = '#ffd700'; c2.lineWidth = 2; c2.stroke(); }
      if (hover === c.id) { c2.strokeStyle = '#fff'; c2.lineWidth = 3; c2.beginPath(); c2.arc(c.x * s, c.y * s, 14, 0, 7); c2.stroke(); }
      c2.font = 'bold 13px sans-serif'; c2.fillStyle = '#000'; c2.fillText(c.name, c.x * s + 1, c.y * s - 9); c2.fillStyle = '#fff'; c2.fillText(c.name, c.x * s, c.y * s - 10);
      c2.font = '10px sans-serif'; c2.fillStyle = '#eee'; c2.fillText(n ? n.name : '무주지', c.x * s, c.y * s + 16);
      if (p.control < 99 && n) { c2.fillStyle = '#300'; c2.fillRect(c.x * s - 15, c.y * s + 20, 30, 4); c2.fillStyle = p.control < 40 ? '#f44' : '#fc4'; c2.fillRect(c.x * s - 15, c.y * s + 20, 30 * p.control / 100, 4); }
    }
    const pe = G.Game.pe;
    if (pe) { c2.fillStyle = '#ffd700'; c2.beginPath(); c2.arc((pe.x / W.T) * s, (pe.y / W.T) * s, 6, 0, 7); c2.fill(); c2.strokeStyle = '#000'; c2.lineWidth = 2; c2.stroke(); }
    return s;
  };
})();
