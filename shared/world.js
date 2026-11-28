'use strict';
// 월드 생성 (서버·클라이언트 공용, 시드 기반 결정적 생성). 단위: m
(function () {
  const G = (typeof window !== 'undefined' ? window : globalThis).G;
  const W = 256, H = 256, T = 20;
  const TT = { WATER: 0, SAND: 1, GRASS: 2, FOREST: 3, ROAD: 4, BUILD: 5, BRIDGE: 6, BASE: 7, PLAZA: 8, PARK: 9, RUNWAY: 10 };
  const World = (G.World = { W, H, T, TT, PW: W * T, PH: H * T });

  World.gen = function (seed) {
    const r = G.rng(seed);
    const N = W * H;
    const tiles = new Uint8Array(N), height = new Float32Array(N), bh = new Uint8Array(N), prov = new Int16Array(N), el = new Float32Array(N), bht = new Uint8Array(N);
    const mk = (step) => { const gw = Math.ceil(W / step) + 2; const g = new Float32Array(gw * gw); for (let i = 0; i < g.length; i++) g[i] = r(); return { g, gw, step }; };
    const smp = (o, x, y) => {
      const fx = x / o.step, fy = y / o.step, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = o.g[iy * o.gw + ix], b = o.g[iy * o.gw + ix + 1], c = o.g[(iy + 1) * o.gw + ix], d = o.g[(iy + 1) * o.gw + ix + 1];
      return G.lerp(G.lerp(a, b, sx), G.lerp(c, d, sx), sy);
    };
    const g0 = mk(60), g1 = mk(24), g2 = mk(9), g3 = mk(4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      let h = 0.5 * smp(g0, x, y) + 0.27 * smp(g1, x, y) + 0.15 * smp(g2, x, y) + 0.08 * smp(g3, x, y);
      const e = Math.min(x, y, W - 1 - x, H - 1 - y), f = G.clamp(e / 30, 0, 1);
      h = h * (0.65 + 0.35 * f) - (1 - f) * 0.45 + 0.06;
      height[i] = h;
      tiles[i] = h < 0.36 ? TT.WATER : h < 0.385 ? TT.SAND : h > 0.62 ? TT.FOREST : TT.GRASS;
      el[i] = h < 0.36 ? -6 : 1 + Math.pow(Math.max(0, h - 0.36), 1.4) * 420;
      bh[i] = (r() * 255) | 0;
    }
    // 도시
    const cities = [];
    for (let tries = 0; cities.length < 20 && tries < 12000; tries++) {
      const x = 24 + Math.floor(r() * (W - 48)), y = 24 + Math.floor(r() * (H - 48));
      if (height[y * W + x] < 0.43) continue;
      if (cities.some((c) => Math.hypot(c.x - x, c.y - y) < 36)) continue;
      cities.push({ x, y });
    }
    const names = G.CITY_NAMES.slice();
    cities.forEach((c, i) => {
      c.id = i; c.name = names.length ? names.splice(Math.floor(r() * names.length), 1)[0] : '도시' + i;
      c.rr = 12 + Math.floor(r() * 6);
      c.elev = Math.max(4, el[c.y * W + c.x]);
    });
    // 도시 부지 평탄화
    for (const c of cities) {
      const R0 = c.rr + 2, R1 = c.rr + 10;
      for (let dy = -R1; dy <= R1; dy++) for (let dx = -R1; dx <= R1; dx++) {
        const x = c.x + dx, y = c.y + dy;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const d = Math.hypot(dx, dy), i = y * W + x;
        const w = d <= R0 ? 1 : d >= R1 ? 0 : 1 - (d - R0) / (R1 - R0);
        if (w <= 0) continue;
        const base = tiles[i] === TT.WATER && w < 1 ? el[i] : el[i];
        el[i] = G.lerp(base, c.elev, w);
        if (w >= 1 && tiles[i] === TT.WATER) tiles[i] = TT.GRASS;
      }
    }
    // 도로
    const setRoad = (x, y) => {
      if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return;
      const i = y * W + x;
      tiles[i] = tiles[i] === TT.WATER || tiles[i] === TT.BRIDGE ? TT.BRIDGE : TT.ROAD;
    };
    const carve = (a, b) => {
      let x = a.x, y = a.y;
      const hf = r() < 0.5;
      const stepX = () => { while (x !== b.x) { setRoad(x, y); x += Math.sign(b.x - x); } };
      const stepY = () => { while (y !== b.y) { setRoad(x, y); y += Math.sign(b.y - y); } };
      if (hf) { stepX(); stepY(); } else { stepY(); stepX(); }
      setRoad(x, y);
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
      if (near[1] && r() < 0.6) edges.add(Math.min(c.id, near[1].id) + '-' + Math.max(c.id, near[1].id));
    });
    edges.forEach((k) => { const [a, b] = k.split('-').map(Number); carve(cities[a], cities[b]); });

    // 도시 구획 (블록 7타일 = 140m, 도로 1타일 = 20m)
    const mod = (v, m) => ((v % m) + m) % m;
    for (const c of cities) {
      const rr = c.rr;
      for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > rr + 0.5) continue;
        const x = c.x + dx, y = c.y + dy;
        if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
        const i = y * W + x;
        const road = mod(dx, 7) === 0 || mod(dy, 7) === 0;
        const bx = Math.floor((dx - 1) / 7), by = Math.floor((dy - 1) / 7);
        if (road) tiles[i] = TT.ROAD;
        else if (bx === -1 && by === -1) tiles[i] = TT.PLAZA;
        else if (bx === 0 && by === 0) tiles[i] = TT.BASE;
        else if (bx === -1 && by === 0) tiles[i] = TT.PARK;
        else if (tiles[i] === TT.ROAD || tiles[i] === TT.BRIDGE) tiles[i] = TT.ROAD;
        else {
          const hh = G.hash(c.id * 31 + bx, by, seed);
          if (hh % 7 === 0) tiles[i] = TT.PARK;
          else {
            tiles[i] = TT.BUILD;
            bht[i] = Math.min(250, Math.round(7 + (bh[i] % 6) * 2.5 + Math.max(0, 1 - d / rr) * 85 * Math.pow(((hh >> 8) & 255) / 255, 1.5) + Math.max(0, 1 - d / rr) * 20 * (bh[i] / 255)));
          }
        }
      }
      // 활주로 (2타일 x 18타일 = 40m x 360m)
      const dir = c.x + rr + 22 < W - 2 ? 1 : -1;
      const x0 = c.x + dir * (rr + 3);
      for (let k = 0; k < 18; k++) for (let w = 0; w < 2; w++) {
        const x = x0 + dir * k, y = c.y + w;
        if (x < 1 || x >= W - 1) continue;
        const i = y * W + x;
        tiles[i] = TT.RUNWAY; el[i] = c.elev;
      }
      c.runway = { x: (x0 + 0.5) * T, y: (c.y + 1) * T, dir };
      c.hq = { x: (c.x - 3) * T, y: (c.y - 3) * T };
      c.armory = { x: (c.x + 4) * T, y: (c.y + 4) * T };
      c.shop = { x: (c.x - 3) * T, y: (c.y + 4) * T };
      c.px = (c.x + 0.5) * T; c.py = (c.y + 0.5) * T;
    }
    // 다리 높이 & 지면 보정
    for (let i = 0; i < N; i++) {
      if (tiles[i] === TT.BRIDGE) el[i] = 6;
      else if (tiles[i] !== TT.WATER) el[i] = Math.max(0.6, el[i]);
    }
    // 정점 높이
    const vh = new Float32Array((W + 1) * (H + 1));
    for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) {
      let s = 0, n = 0, water = 0;
      for (const [ax, ay] of [[x - 1, y - 1], [x, y - 1], [x - 1, y], [x, y]]) {
        if (ax < 0 || ay < 0 || ax >= W || ay >= H) { s += -6; n++; water++; continue; }
        const t = tiles[ay * W + ax];
        s += t === TT.BRIDGE ? -6 : el[ay * W + ax]; n++;
        if (t === TT.WATER || t === TT.BRIDGE) water++;
      }
      vh[y * (W + 1) + x] = water && water < n ? Math.min(0.4, s / n) : s / n;
    }
    // 지역(보로노이)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let bi = 0, bd = 1e9;
      for (const c of cities) { const d = (c.x - x) ** 2 + (c.y - y) ** 2; if (d < bd) { bd = d; bi = c.id; } }
      prov[y * W + x] = bi;
    }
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
    Object.assign(World, { seed, tiles, height, bh, bht, el, vh, prov, cities, adj: adj.map((s) => [...s]), borders, coastal: water.map((w) => w > 60) });
    World.roads = [];
    for (let i = 0; i < N; i++) if (tiles[i] === TT.ROAD) World.roads.push(i);
  };

  World.tile = (tx, ty) => (tx < 0 || ty < 0 || tx >= W || ty >= H ? TT.WATER : World.tiles[ty * W + tx]);
  World.tileAt = (x, y) => World.tile(Math.floor(x / T), Math.floor(y / T));
  World.idx = (x, y) => G.clamp(Math.floor(y / T), 0, H - 1) * W + G.clamp(Math.floor(x / T), 0, W - 1);
  World.provAt = (x, y) => World.prov[World.idx(x, y)];
  // 지면 고도 (m)
  World.ground = function (x, y) {
    const fx = G.clamp(x / T, 0, W - 0.001), fy = G.clamp(y / T, 0, H - 0.001);
    const ix = Math.floor(fx), iy = Math.floor(fy);
    const t = World.tiles[iy * W + ix];
    if (t === TT.BRIDGE) return World.el[iy * W + ix];
    if (t === TT.RUNWAY) return World.el[iy * W + ix];
    const tx = fx - ix, ty = fy - iy, vh = World.vh, s = W + 1;
    const a = vh[iy * s + ix], b = vh[iy * s + ix + 1], c = vh[(iy + 1) * s + ix], d = vh[(iy + 1) * s + ix + 1];
    return G.lerp(G.lerp(a, b, tx), G.lerp(c, d, tx), ty);
  };
  World.surface = (x, y) => Math.max(0, World.ground(x, y)); // 수면 포함
  World.buildingH = (x, y) => { const i = World.idx(x, y); return World.tiles[i] === TT.BUILD ? World.bht[i] + World.el[i] : -1e9; };
  World.solid = (x, y) => { const t = World.tileAt(x, y); return t === TT.BUILD || t === TT.WATER; };
  World.collides = (x, y, r) => World.solid(x - r, y - r) || World.solid(x + r, y - r) || World.solid(x - r, y + r) || World.solid(x + r, y + r);
  // 3D 점이 지형/건물 내부인가
  World.blocked3 = function (x, y, z) {
    if (x < 0 || y < 0 || x > World.PW || y > World.PH) return false;
    if (z < World.ground(x, y) - 0.3) return true;
    const i = World.idx(x, y);
    return World.tiles[i] === TT.BUILD && z < World.bht[i] + World.el[i];
  };
  World.los3 = function (x1, y1, z1, x2, y2, z2) {
    const d = Math.hypot(x2 - x1, y2 - y1, z2 - z1), n = Math.ceil(d / 6);
    for (let i = 1; i < n; i++) { const k = i / n; if (World.blocked3(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, z1 + (z2 - z1) * k)) return false; }
    return true;
  };
  World.inCity = function (x, y, extra) {
    const c = World.cities[World.provAt(x, y)];
    return Math.hypot(x - c.px, y - c.py) < (c.rr + (extra || 0)) * T;
  };
  World.randomWalkable = function (cx, cy, rmin, rmax, pred) {
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * Math.PI * 2, d = G.rand(rmin, rmax);
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      if (x < T || y < T || x > World.PW - T || y > World.PH - T) continue;
      if (World.collides(x, y, 1)) continue;
      if (pred && !pred(x, y)) continue;
      return { x, y };
    }
    return null;
  };
  World.randomRoad = function (cx, cy, rmin, rmax) {
    for (let k = 0; k < 60; k++) {
      const a = Math.random() * Math.PI * 2, d = G.rand(rmin, rmax);
      const tx = Math.floor((cx + Math.cos(a) * d) / T), ty = Math.floor((cy + Math.sin(a) * d) / T);
      if (World.tile(tx, ty) === TT.ROAD) return { x: tx * T + T / 2, y: ty * T + T / 2, tx, ty };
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
      if (d >= rmin && d <= rmax && !World.collides(x, y, 1)) return { x, y };
    }
    return null;
  };
})();
