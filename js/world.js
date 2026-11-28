'use strict';
(function () {
  const W = 160, H = 160, T = 32;
  const TT = { WATER: 0, SAND: 1, GRASS: 2, FOREST: 3, ROAD: 4, BUILD: 5, BRIDGE: 6, BASE: 7, PLAZA: 8, PARK: 9 };
  const World = (G.World = { W, H, T, TT, PW: W * T, PH: H * T });

  World.gen = function (seed) {
    const r = G.rng(seed);
    const N = W * H;
    const tiles = new Uint8Array(N), height = new Float32Array(N), bh = new Uint8Array(N), prov = new Int16Array(N);
    const mk = (step) => { const gw = Math.ceil(W / step) + 2; const g = new Float32Array(gw * gw); for (let i = 0; i < g.length; i++) g[i] = r(); return { g, gw, step }; };
    const smp = (o, x, y) => {
      const fx = x / o.step, fy = y / o.step, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = o.g[iy * o.gw + ix], b = o.g[iy * o.gw + ix + 1], c = o.g[(iy + 1) * o.gw + ix], d = o.g[(iy + 1) * o.gw + ix + 1];
      return G.lerp(G.lerp(a, b, sx), G.lerp(c, d, sx), sy);
    };
    const g0 = mk(38), g1 = mk(15), g2 = mk(6);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      let h = 0.55 * smp(g0, x, y) + 0.3 * smp(g1, x, y) + 0.15 * smp(g2, x, y);
      const e = Math.min(x, y, W - 1 - x, H - 1 - y), f = G.clamp(e / 20, 0, 1);
      h = h * (0.65 + 0.35 * f) - (1 - f) * 0.45 + 0.06;
      height[i] = h;
      tiles[i] = h < 0.36 ? TT.WATER : h < 0.395 ? TT.SAND : h > 0.64 ? TT.FOREST : TT.GRASS;
      bh[i] = (r() * 255) | 0;
    }
    // 도시 배치
    const cities = [];
    for (let tries = 0; cities.length < 15 && tries < 8000; tries++) {
      const x = 16 + Math.floor(r() * (W - 32)), y = 16 + Math.floor(r() * (H - 32));
      if (height[y * W + x] < 0.43) continue;
      if (cities.some((c) => Math.hypot(c.x - x, c.y - y) < 27)) continue;
      cities.push({ x, y });
    }
    const names = G.CITY_NAMES.slice();
    cities.forEach((c, i) => { c.id = i; c.name = names.splice(Math.floor(r() * names.length), 1)[0]; c.rr = 10 + Math.floor(r() * 5); });

    // 도로 (최소신장트리 + 추가 간선)
    const setRoad = (x, y) => {
      if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return;
      const i = y * W + x;
      tiles[i] = tiles[i] === TT.WATER || tiles[i] === TT.BRIDGE ? TT.BRIDGE : TT.ROAD;
    };
    const carve = (a, b) => {
      const hf = r() < 0.5;
      let x = a.x, y = a.y;
      const stepX = () => { while (x !== b.x) { setRoad(x, y); setRoad(x, y + 1); x += Math.sign(b.x - x); } };
      const stepY = () => { while (y !== b.y) { setRoad(x, y); setRoad(x + 1, y); y += Math.sign(b.y - y); } };
      if (hf) { stepX(); stepY(); } else { stepY(); stepX(); }
      setRoad(x, y); setRoad(x + 1, y); setRoad(x, y + 1); setRoad(x + 1, y + 1);
    };
    const inTree = [0], edges = new Set();
    while (inTree.length < cities.length) {
      let best = null;
      for (const a of inTree) for (const c of cities) {
        if (inTree.includes(c.id)) continue;
        const d = Math.hypot(cities[a].x - c.x, cities[a].y - c.y);
        if (!best || d < best.d) best = { a, b: c.id, d };
      }
      inTree.push(best.b); edges.add(best.a + '-' + best.b);
    }
    cities.forEach((c) => {
      const near = cities.filter((o) => o !== c).sort((p, q) => Math.hypot(p.x - c.x, p.y - c.y) - Math.hypot(q.x - c.x, q.y - c.y));
      if (near[1] && r() < 0.6) { const k = Math.min(c.id, near[1].id) + '-' + Math.max(c.id, near[1].id); edges.add(k); }
    });
    edges.forEach((k) => { const [a, b] = k.split('-').map(Number); carve(cities[a], cities[b]); });

    // 도시 구획
    const mod = (v, m) => ((v % m) + m) % m;
    for (const c of cities) {
      const rr = c.rr;
      for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
        if (dx * dx + dy * dy > (rr + 1.5) * (rr + 1.5)) continue;
        const x = c.x + dx, y = c.y + dy;
        if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
        const i = y * W + x;
        const road = mod(dx, 8) < 2 || mod(dy, 8) < 2;
        const bx = Math.floor((dx - 2) / 8), by = Math.floor((dy - 2) / 8);
        if (road) tiles[i] = TT.ROAD;
        else if (bx === -1 && by === -1) tiles[i] = TT.PLAZA;
        else if (tiles[i] === TT.ROAD || tiles[i] === TT.BRIDGE) tiles[i] = TT.ROAD;
        else if (bx === 0 && by === 0) tiles[i] = TT.BASE;
        else if (bx === -1 && by === 0) tiles[i] = TT.PARK;
        else {
          const hh = G.hash(c.id * 31 + bx, by, seed);
          tiles[i] = hh % 6 === 0 ? TT.PARK : TT.BUILD;
          bh[i] = hh & 255;
        }
      }
      c.hq = { x: (c.x - 3.5) * T + T / 2, y: (c.y - 3.5) * T + T / 2 };
      c.armory = { x: (c.x + 4.5) * T + T / 2, y: (c.y + 4.5) * T + T / 2 };
      c.shop = { x: (c.x - 3.5) * T + T / 2, y: (c.y + 4.5) * T + T / 2 };
      c.px = c.x * T + T, c.py = c.y * T + T;
    }

    // 지역(보로노이)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let bi = 0, bd = 1e9;
      for (const c of cities) { const d = (c.x - x) ** 2 + (c.y - y) ** 2; if (d < bd) { bd = d; bi = c.id; } }
      prov[y * W + x] = bi;
    }
    // 인접 / 국경
    const adj = cities.map(() => new Set()), borders = {}, water = cities.map(() => 0);
    const walk = (i) => tiles[i] !== TT.WATER && tiles[i] !== TT.BUILD;
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
      const i = y * W + x, a = prov[i];
      if (tiles[i] === TT.WATER) water[a]++;
      for (const j of [i + 1, i + W]) {
        const b = prov[j];
        if (a === b) continue;
        adj[a].add(b); adj[b].add(a);
        if (walk(i)) (borders[a * 100 + b] = borders[a * 100 + b] || []).push(i);
        if (walk(j)) (borders[b * 100 + a] = borders[b * 100 + a] || []).push(j);
      }
    }
    Object.assign(World, { seed, tiles, height, bh, prov, cities, adj: adj.map((s) => [...s]), borders, coastal: water.map((w) => w > 40) });
    World.roads = [];
    for (let i = 0; i < N; i++) if (tiles[i] === TT.ROAD) World.roads.push(i);
    World.ownerDirty = true;
  };

  World.tile = (tx, ty) => (tx < 0 || ty < 0 || tx >= W || ty >= H ? TT.WATER : World.tiles[ty * W + tx]);
  World.tileAt = (px, py) => World.tile(Math.floor(px / T), Math.floor(py / T));
  World.provAt = (px, py) => {
    const tx = G.clamp(Math.floor(px / T), 0, W - 1), ty = G.clamp(Math.floor(py / T), 0, H - 1);
    return World.prov[ty * W + tx];
  };
  World.solid = (px, py) => { const t = World.tileAt(px, py); return t === TT.BUILD || t === TT.WATER; };
  World.bulletBlock = (px, py) => World.tileAt(px, py) === TT.BUILD;
  World.collides = function (x, y, rad) {
    return World.solid(x - rad, y - rad) || World.solid(x + rad, y - rad) || World.solid(x - rad, y + rad) || World.solid(x + rad, y + rad);
  };
  World.los = function (x1, y1, x2, y2) {
    const d = Math.hypot(x2 - x1, y2 - y1), n = Math.ceil(d / 14);
    for (let i = 1; i < n; i++) { if (World.bulletBlock(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n)) return false; }
    return true;
  };
  World.inCity = function (px, py, extra) {
    const c = World.cities[World.provAt(px, py)];
    return Math.hypot(px - c.px, py - c.py) < (c.rr + (extra || 0)) * T;
  };
  World.randomWalkable = function (cx, cy, rmin, rmax, pred) {
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * Math.PI * 2, d = G.rand(rmin, rmax);
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      if (x < T || y < T || x > World.PW - T || y > World.PH - T) continue;
      if (World.collides(x, y, 10)) continue;
      if (pred && !pred(x, y)) continue;
      return { x, y };
    }
    return null;
  };
  World.randomRoad = function (cx, cy, rmin, rmax) {
    for (let k = 0; k < 60; k++) {
      const a = Math.random() * Math.PI * 2, d = G.rand(rmin, rmax);
      const tx = Math.floor((cx + Math.cos(a) * d) / T), ty = Math.floor((cy + Math.sin(a) * d) / T);
      const t = World.tile(tx, ty);
      if (t === TT.ROAD) return { x: tx * T + T / 2, y: ty * T + T / 2, tx, ty };
    }
    return null;
  };
  World.borderPoint = function (a, b, px, py, rmin, rmax) {
    const list = World.borders[a * 100 + b];
    if (!list || !list.length) return null;
    for (let k = 0; k < 25; k++) {
      const i = list[Math.floor(Math.random() * list.length)];
      const x = (i % W) * T + T / 2, y = Math.floor(i / W) * T + T / 2;
      const d = Math.hypot(x - px, y - py);
      if (d >= rmin && d <= rmax && !World.collides(x, y, 10)) return { x, y };
    }
    return null;
  };

  // 소유권 지도 이미지 (미니맵/대형지도)
  World.ownerCanvas = null;
  World.renderOwnerMap = function () {
    if (!World.ownerCanvas) { World.ownerCanvas = document.createElement('canvas'); World.ownerCanvas.width = W; World.ownerCanvas.height = H; }
    const ctx = World.ownerCanvas.getContext('2d'), img = ctx.createImageData(W, H), S = G.S;
    const cols = S.nations.map((n) => G.hexRgb(n.color));
    for (let i = 0; i < W * H; i++) {
      const t = World.tiles[i];
      let c;
      if (t === TT.WATER) c = [22, 52, 85];
      else {
        const o = S.provinces[World.prov[i]].owner;
        const base = t === TT.FOREST ? [40, 75, 36] : t === TT.ROAD || t === TT.BUILD || t === TT.PLAZA || t === TT.BASE ? [90, 90, 90] : [70, 110, 60];
        if (o >= 0) { const nc = cols[o]; c = [base[0] * 0.35 + nc[0] * 0.65, base[1] * 0.35 + nc[1] * 0.65, base[2] * 0.35 + nc[2] * 0.65]; }
        else c = [base[0] * 0.8 + 40, base[1] * 0.8 + 40, base[2] * 0.8 + 40];
        const x = i % W, y = (i / W) | 0;
        if (x < W - 1 && y < H - 1) {
          const oo = (j) => S.provinces[World.prov[j]].owner;
          if (oo(i + 1) !== o || oo(i + W) !== o) c = [20, 20, 20];
        }
      }
      img.data[i * 4] = c[0]; img.data[i * 4 + 1] = c[1]; img.data[i * 4 + 2] = c[2]; img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    World.ownerDirty = false;
  };
})();
