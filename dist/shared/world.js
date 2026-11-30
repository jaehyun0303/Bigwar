'use strict';
// 월드 생성 (서버·클라이언트 공용, 시드 기반 결정적). 단위: m
// 2048 x 2048 타일 x 25m = 51.2km 정사각형 — 대륙·해양·산맥·기후대가 있는 독창적 세계
(function () {
  const G = (typeof window !== 'undefined' ? window : globalThis).G;
  const W = 2048, H = 2048, T = 25;
  const TT = { WATER: 0, SAND: 1, GRASS: 2, FOREST: 3, ROAD: 4, BUILD: 5, BRIDGE: 6, BASE: 7, PLAZA: 8, PARK: 9, RUNWAY: 10, DESERT: 11, SNOW: 12, ROCK: 13, JUNGLE: 14, TUNDRA: 15, RUBBLE: 16 };
  const World = (G.World = { W, H, T, TT, PW: W * T, PH: H * T, CS: 8 });
  World.BIOME_NAMES = { 0: '바다', 1: '해안', 2: '초원', 3: '온대림', 11: '사막', 12: '설원', 13: '산악', 14: '열대우림', 15: '툰드라' };

  // 지명 생성기
  const SYL = ['아', '카', '발', '로', '네', '세', '타', '리', '모', '베', '드', '라', '엘', '오', '키', '사', '노', '바', '헬', '마', '루', '토', '시', '안', '테', '나', '도', '레', '우', '이', '페', '코', '가', '하', '벨', '르', '스', '크', '린', '반'];
  const SUF = ['리아', '하임', '폴리스', '그라드', '포르트', '니아', '베르크', '마르', '톤', '헤이븐', '시아', '란트', '부르크', '돈', '피아', '카르', '레스', '빌', '노르', '테라'];
  World.placeName = function (r, used) {
    for (let k = 0; k < 50; k++) {
      let s = '';
      const n = 1 + Math.floor(r() * 2);
      for (let i = 0; i < n; i++) s += SYL[Math.floor(r() * SYL.length)];
      s += r() < 0.75 ? SUF[Math.floor(r() * SUF.length)] : SYL[Math.floor(r() * SYL.length)];
      if (!used.has(s)) { used.add(s); return s; }
    }
    return '도시' + used.size;
  };

  World.gen = function (seed) {
    const r = G.rng(seed);
    const N = W * H;
    const tiles = new Uint8Array(N), bh = new Uint8Array(N), prov = new Int16Array(N), el = new Float32Array(N), bht = new Uint8Array(N);
    const mk = (step) => { const gw = Math.ceil(W / step) + 2; const g = new Float32Array(gw * gw); for (let i = 0; i < g.length; i++) g[i] = r(); return { g, gw, step }; };
    const smp = (o, x, y) => {
      const fx = x / o.step, fy = y / o.step, ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), b = iy * o.gw + ix, g = o.g;
      const a0 = g[b] + (g[b + 1] - g[b]) * sx, a1 = g[b + o.gw] + (g[b + o.gw + 1] - g[b + o.gw]) * sx;
      return a0 + (a1 - a0) * sy;
    };
    const gc = mk(560), g1 = mk(190), g2 = mk(64), g3 = mk(20), g4 = mk(6), gm = mk(150), gm2 = mk(48), gmo = mk(260), gt = mk(300);
    // 1) 대륙 높이
    const hgt = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let h = 0.42 * smp(gc, x, y) + 0.27 * smp(g1, x, y) + 0.17 * smp(g2, x, y) + 0.09 * smp(g3, x, y) + 0.05 * smp(g4, x, y);
      const e = Math.min(x, y, W - 1 - x, H - 1 - y), f = G.clamp(e / 220, 0, 1);
      hgt[y * W + x] = h * (0.55 + 0.45 * f) - (1 - f) * 0.25;
    }
    // 해수면: 육지 42%가 되도록
    const hist = new Uint32Array(1000);
    for (let i = 0; i < N; i++) hist[G.clamp((hgt[i] * 1000) | 0, 0, 999)]++;
    let acc = 0, sea = 0.5;
    for (let k = 999; k >= 0; k--) { acc += hist[k]; if (acc >= N * 0.42) { sea = k / 1000; break; } }
    // 2) 고도·산맥·기후
    for (let y = 0; y < H; y++) {
      const lat = y / H;
      for (let x = 0; x < W; x++) {
        const i = y * W + x, h = hgt[i];
        bh[i] = (r() * 255) | 0;
        if (h < sea) { tiles[i] = TT.WATER; el[i] = -8 - (sea - h) * 300; continue; }
        const land = (h - sea) / (1 - sea);
        const rn = 1 - Math.abs(2 * smp(gm, x, y) - 1), rn2 = 1 - Math.abs(2 * smp(gm2, x, y) - 1);
        const mask = G.clamp((smp(gmo, x, y) - 0.45) * 4, 0, 1) * G.clamp(land * 6, 0, 1);
        const mount = Math.pow(rn, 3.2) * 0.75 + Math.pow(rn2, 3) * 0.25;
        const e = 2 + land * 380 + mount * mask * 2100;
        el[i] = e;
        const temp = 1 - Math.abs(lat - 0.58) * 2.1 - e / 2600 + (smp(gt, x, y) - 0.5) * 0.25;
        const moist = smp(gt, y + 37, x + 91) * 0.6 + smp(g2, y, x) * 0.4;
        let t;
        if (e > 1500 || temp < 0.06) t = TT.SNOW;
        else if (e > 900) t = TT.ROCK;
        else if (temp < 0.2) t = TT.TUNDRA;
        else if (land < 0.025 && temp > 0.25) t = TT.SAND;
        else if (temp > 0.68 && moist < 0.42) t = TT.DESERT;
        else if (temp > 0.62 && moist > 0.58) t = TT.JUNGLE;
        else if (moist > 0.56) t = TT.FOREST;
        else t = TT.GRASS;
        tiles[i] = t;
      }
    }
    // 3) 도시
    const cities = [], used = new Set();
    for (let tries = 0; cities.length < 76 && tries < 60000; tries++) {
      const x = 40 + Math.floor(r() * (W - 80)), y = 40 + Math.floor(r() * (H - 80)), i = y * W + x;
      const t = tiles[i];
      if (t === TT.WATER || t === TT.SNOW || t === TT.ROCK || el[i] > 500) continue;
      if (t === TT.DESERT && r() < 0.6) continue;
      let ok = true;
      for (let k = 0; k < 12 && ok; k++) { const a = (k / 12) * 6.283, xx = x + Math.round(Math.cos(a) * 16), yy = y + Math.round(Math.sin(a) * 16); if (tiles[yy * W + xx] === TT.WATER || Math.abs(el[yy * W + xx] - el[i]) > 120) ok = false; }
      if (!ok) continue;
      if (cities.some((c) => (c.x - x) ** 2 + (c.y - y) ** 2 < 115 * 115)) continue;
      cities.push({ x, y });
    }
    cities.forEach((c, i) => { c.id = i; c.name = World.placeName(r, used); c.rr = 13 + Math.floor(r() * 8); c.elev = Math.max(4, el[c.y * W + c.x]); c.biome = tiles[c.y * W + c.x]; });
    // 평탄화
    for (const c of cities) {
      const R0 = c.rr + 3, R1 = c.rr + 26 + 22;
      for (let dy = -R1; dy <= R1; dy++) for (let dx = -R1; dx <= R1; dx++) {
        const x = c.x + dx, y = c.y + dy;
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const d = Math.hypot(dx, dy), i = y * W + x;
        let w = d <= R0 ? 1 : d >= R1 ? 0 : 1 - (d - R0) / (R1 - R0);
        if (dx > 0 && Math.abs(dy) < 6 && dx < c.rr + 26) w = 1; // 활주로 구역
        if (w <= 0) continue;
        w = w * w * (3 - 2 * w);
        el[i] = G.lerp(el[i], c.elev, w);
        if (w > 0.9 && (tiles[i] === TT.WATER || tiles[i] === TT.ROCK || tiles[i] === TT.SNOW)) tiles[i] = c.biome === TT.SNOW ? TT.TUNDRA : TT.GRASS;
      }
    }
    // 4) 도로: 거친 격자 A* (경사·수면 비용)
    const CS = 8, GW = W / CS, GH = H / CS;
    const cElev = new Float32Array(GW * GH), cWater = new Uint8Array(GW * GH);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const i = (y * CS + 4) * W + x * CS + 4; cElev[y * GW + x] = el[i]; cWater[y * GW + x] = tiles[i] === TT.WATER ? 1 : 0; }
    const astar = (a, b) => {
      const sx = (a.x / CS) | 0, sy = (a.y / CS) | 0, ex = (b.x / CS) | 0, ey = (b.y / CS) | 0;
      const gS = new Float32Array(GW * GH).fill(1e9), from = new Int32Array(GW * GH).fill(-1), closed = new Uint8Array(GW * GH);
      const heap = [];
      const push = (n, f) => { heap.push([f, n]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
      const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, rr = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (rr < heap.length && heap[rr][0] < heap[m][0]) m = rr; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
      const s = sy * GW + sx, goal = ey * GW + ex;
      gS[s] = 0; push(s, 0);
      let it = 0;
      while (heap.length && it++ < 60000) {
        const [, n] = pop();
        if (n === goal) break;
        if (closed[n]) continue;
        closed[n] = 1;
        const nx = n % GW, ny = (n / GW) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const mx = nx + dx, my = ny + dy;
          if (mx < 0 || my < 0 || mx >= GW || my >= GH) continue;
          const m = my * GW + mx;
          const slope = Math.abs(cElev[m] - cElev[n]) / (CS * T);
          const c = 1 + slope * 40 + (slope > 0.25 ? 60 : 0) + (cWater[m] ? 14 : 0);
          const ng = gS[n] + c;
          if (ng < gS[m]) { gS[m] = ng; from[m] = n; push(m, ng + (Math.abs(mx - ex) + Math.abs(my - ey))); }
        }
      }
      const path = [];
      for (let n = goal; n !== -1 && path.length < 5000; n = from[n]) path.push(n);
      return path.reverse();
    };
    const setRoad = (x, y) => {
      if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return;
      const i = y * W + x;
      tiles[i] = tiles[i] === TT.WATER || tiles[i] === TT.BRIDGE ? TT.BRIDGE : TT.ROAD;
    };
    const line = (x0, y0, x1, y1) => { let x = x0, y = y0; while (x !== x1) { setRoad(x, y); x += Math.sign(x1 - x); } while (y !== y1) { setRoad(x, y); y += Math.sign(y1 - y); } setRoad(x, y); };
    const inTree = [0], edges = new Set();
    while (inTree.length < cities.length) {
      let best = null;
      for (const a of inTree) for (const c of cities) {
        if (inTree.includes(c.id)) continue;
        const d = Math.hypot(cities[a].x - c.x, cities[a].y - c.y);
        if (!best || d < best.d) best = { a, b: c.id, d };
      }
      inTree.push(best.b);
      if (best.d < 520) edges.add(best.a + '-' + best.b);
    }
    cities.forEach((c) => {
      const near = cities.filter((o) => o !== c).sort((p, q) => Math.hypot(p.x - c.x, p.y - c.y) - Math.hypot(q.x - c.x, q.y - c.y));
      for (const o of near.slice(0, 2)) if (Math.hypot(o.x - c.x, o.y - c.y) < 300) edges.add(Math.min(c.id, o.id) + '-' + Math.max(c.id, o.id));
    });
    edges.forEach((k) => {
      const [a, b] = k.split('-').map(Number), A = cities[a], B = cities[b];
      const path = astar(A, B);
      let px = A.x, py = A.y;
      for (let k2 = 1; k2 < path.length; k2++) {
        const n = path[k2], x = (n % GW) * CS + 4, y = ((n / GW) | 0) * CS + 4;
        line(px, py, x, y); px = x; py = y;
      }
      line(px, py, B.x, B.y);
    });
    // 5) 도시 구획
    const mod = (v, m) => ((v % m) + m) % m;
    for (const c of cities) {
      const rr = c.rr;
      for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > rr + 0.5) continue;
        const x = c.x + dx, y = c.y + dy, i = y * W + x;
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
          else { tiles[i] = TT.BUILD; bht[i] = Math.min(250, Math.round(7 + (bh[i] % 6) * 2.5 + Math.max(0, 1 - d / rr) * 95 * Math.pow(((hh >> 8) & 255) / 255, 1.5) + Math.max(0, 1 - d / rr) * 25 * (bh[i] / 255))); }
        }
      }
      // 교외 주택
      for (let k = 0; k < 140; k++) {
        const a = r() * 6.283, d = rr + 2 + r() * 14, x = Math.round(c.x + Math.cos(a) * d), y = Math.round(c.y + Math.sin(a) * d), i = y * W + x;
        if (x > c.x && Math.abs(y - c.y) < 5) continue;
        if (tiles[i] === TT.GRASS || tiles[i] === TT.FOREST || tiles[i] === TT.DESERT || tiles[i] === TT.TUNDRA || tiles[i] === TT.JUNGLE) { tiles[i] = TT.BUILD; bht[i] = 5 + (bh[i] % 5); }
      }
      // 활주로 (2 x 20 타일 = 50m x 500m)
      const x0 = c.x + rr + 4;
      for (let k = 0; k < 20; k++) for (let w = 0; w < 2; w++) { const i = (c.y + w) * W + x0 + k; tiles[i] = TT.RUNWAY; el[i] = c.elev; }
      for (let x = c.x + rr; x < x0; x++) setRoad(x, c.y);
      c.runway = { x: (x0 + 0.5) * T, y: (c.y + 1) * T, dir: 1 };
      c.hq = { x: (c.x - 3) * T, y: (c.y - 3) * T };
      c.armory = { x: (c.x + 4) * T, y: (c.y + 4) * T };
      c.shop = { x: (c.x - 3) * T, y: (c.y + 4) * T };
      c.stations = { bus: { x: c.x * T + 4, y: (c.y - 1.5) * T }, metro: { x: (c.x - 1.5) * T, y: (c.y + 1.5) * T }, rail: { x: (c.x - 4.5) * T, y: (c.y + 1.5) * T } };
      c.px = (c.x + 0.5) * T; c.py = (c.y + 0.5) * T;
    }
    // 5.2) 소도시·마을: 도시 사이의 빈 땅을 채움 (별도 난수 — 기존 도시·지역 배치는 그대로)
    const towns = [];
    {
      const r2 = G.rng(seed * 7 + 13), landOk = (t) => t === TT.GRASS || t === TT.FOREST || t === TT.DESERT || t === TT.TUNDRA || t === TT.JUNGLE;
      for (const c of cities) {
        const n0 = 5 + Math.floor(r2() * 4);
        for (let k = 0; k < n0; k++) {
          for (let tries = 0; tries < 12; tries++) {
            const a = r2() * 6.283, d = c.rr + 22 + r2() * 48, tx = Math.round(c.x + Math.cos(a) * d), ty = Math.round(c.y + Math.sin(a) * d);
            if (tx < 20 || ty < 20 || tx >= W - 20 || ty >= H - 20) continue;
            const i0 = ty * W + tx;
            if (!landOk(tiles[i0]) || el[i0] > 700) continue;
            if (cities.some((o) => Math.hypot(o.x - tx, o.y - ty) < o.rr + 14) || towns.some((o) => Math.hypot(o.x - tx, o.y - ty) < 18)) continue;
            const tr = 4 + Math.floor(r2() * 4), big = r2() < 0.35;
            towns.push({ x: tx, y: ty, r: tr, city: c.id });
            for (let dy = -tr; dy <= tr; dy++) for (let dx = -tr; dx <= tr; dx++) {
              const dd = Math.hypot(dx, dy); if (dd > tr + 0.4) continue;
              const x = tx + dx, y = ty + dy, i = y * W + x;
              if (!landOk(tiles[i]) && tiles[i] !== TT.ROAD) continue;
              if (mod(dx, 4) === 0 || mod(dy, 4) === 0) { setRoad(x, y); continue; }
              if (r2() < 0.82) { tiles[i] = TT.BUILD; bht[i] = Math.round(5 + r2() * (big ? 22 : 9) * (1 - dd / (tr + 1))); }
              else tiles[i] = TT.PARK;
            }
            // 주변 농경지(숲을 개간) + 도시로 가는 도로
            for (let dy = -tr - 5; dy <= tr + 5; dy++) for (let dx = -tr - 5; dx <= tr + 5; dx++) { const i = (ty + dy) * W + tx + dx; if (tiles[i] === TT.FOREST || tiles[i] === TT.JUNGLE) tiles[i] = TT.GRASS; }
            if (d < 75) line(tx, ty, c.x, c.y);
            break;
          }
        }
      }
    }
    for (let i = 0; i < N; i++) { if (tiles[i] === TT.BRIDGE) el[i] = 6; else if (tiles[i] !== TT.WATER) el[i] = Math.max(0.6, el[i]); }
    // 5.5) 해저 지형: 해안 거리 → 대륙붕(얕음) · 대륙사면 · 심해 평원 · 해구
    {
      const dist = new Int16Array(N).fill(-1), q = new Int32Array(N);
      let qh = 0, qt = 0;
      for (let i = 0; i < N; i++) if (tiles[i] !== TT.WATER) { dist[i] = 0; q[qt++] = i; }
      while (qh < qt) { const i = q[qh++], x = i % W, y = (i / W) | 0, d0 = dist[i] + 1; if (d0 > 400) continue; if (x > 0 && dist[i - 1] < 0) { dist[i - 1] = d0; q[qt++] = i - 1; } if (x < W - 1 && dist[i + 1] < 0) { dist[i + 1] = d0; q[qt++] = i + 1; } if (y > 0 && dist[i - W] < 0) { dist[i - W] = d0; q[qt++] = i - W; } if (y < H - 1 && dist[i + W] < 0) { dist[i + W] = d0; q[qt++] = i + W; } }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (tiles[i] !== TT.WATER) continue;
        const d0 = dist[i] < 0 ? 400 : dist[i];
        const shelf = -6 - Math.min(d0, 14) * 4.5;                                   // 대륙붕: ~350m 이내 수심 -70m
        const slope = G.clamp((d0 - 14) / 70, 0, 1);                                  // 대륙사면
        const abyss = -1700 - smp(g1, x, y) * 900 - smp(g3, x, y) * 120;            // 심해 평원 -1700 ~ -2700
        const rn = 1 - Math.abs(2 * smp(gm, W - 1 - x, H - 1 - y) - 1);
        const trench = Math.pow(rn, 9) * 2200 * G.clamp((d0 - 60) / 80, 0, 1);       // 해구 (최대 약 -4900m)
        el[i] = shelf + (abyss - shelf) * (slope * slope * (3 - 2 * slope)) - trench;
      }
    }
    // 6) 정점 높이
    const S1 = W + 1, vh = new Float32Array(S1 * (H + 1));
    for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) {
      let s = 0, n = 0, water = 0;
      for (let k = 0; k < 4; k++) {
        const ax = x - 1 + (k & 1), ay = y - 1 + (k >> 1);
        if (ax < 0 || ay < 0 || ax >= W || ay >= H) { s -= 40; n++; water++; continue; }
        const t = tiles[ay * W + ax];
        s += t === TT.BRIDGE ? -6 : el[ay * W + ax]; n++;
        if (t === TT.WATER || t === TT.BRIDGE) water++;
      }
      vh[y * S1 + x] = water && water < n ? Math.min(0.4, s / n) : s / n;
    }
    // 7) 지역 (거친 격자 + 노이즈 섭동 보로노이)
    const pg = mk(40);
    const cprov = new Int16Array(GW * GH);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const tx = x * CS + 4 + (smp(pg, x * CS, y * CS) - 0.5) * 70, ty = y * CS + 4 + (smp(pg, y * CS + 500, x * CS + 300) - 0.5) * 70;
      let bi = 0, bd = 1e12;
      for (const c of cities) { const d = (c.x - tx) ** 2 + (c.y - ty) ** 2; if (d < bd) { bd = d; bi = c.id; } }
      cprov[y * GW + x] = bi;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) prov[y * W + x] = cprov[((y / CS) | 0) * GW + ((x / CS) | 0)];
    for (const c of cities) for (let dy = -c.rr - 4; dy <= c.rr + 4; dy++) for (let dx = -c.rr - 4; dx <= c.rr + 26; dx++) { const x = c.x + dx, y = c.y + dy; if (x >= 0 && y >= 0 && x < W && y < H) prov[y * W + x] = c.id; }
    const adj = cities.map(() => new Set()), borders = {}, water = cities.map(() => 0);
    const walk = (i) => tiles[i] !== TT.WATER && tiles[i] !== TT.BUILD;
    for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
      const i = y * W + x, a = prov[i];
      if (tiles[i] === TT.WATER) water[a]++;
      for (let k = 0; k < 2; k++) {
        const j = k ? i + W : i + 1, b = prov[j];
        if (a === b) continue;
        adj[a].add(b); adj[b].add(a);
        if (walk(i)) (borders[a * 1000 + b] = borders[a * 1000 + b] || []).push(i);
        if (walk(j)) (borders[b * 1000 + a] = borders[b * 1000 + a] || []).push(j);
      }
    }
    // 8) 항구: 도시에서 가장 가까운 탁 트인 바다(9x9 전부 물)
    const openWater = (x, y) => { for (let dy = -7; dy <= 7; dy += 2) for (let dx = -7; dx <= 7; dx += 2) { const t = tiles[(y + dy) * W + x + dx]; if (t !== TT.WATER) return false; } return true; };
    for (const c of cities) {
      let best = null, bd = 1e9;
      for (let dy = -90; dy <= 90; dy += 2) for (let dx = -90; dx <= 90; dx += 2) {
        const x = c.x + dx, y = c.y + dy, d = dx * dx + dy * dy;
        if (d >= bd || x < 9 || y < 9 || x >= W - 9 || y >= H - 9) continue;
        if (openWater(x, y)) { bd = d; best = { x, y }; }
      }
      if (!best) continue;
      // 해안선(부두) 찾기: 항구에서 도시 쪽으로 진행하며 첫 육지
      let px = best.x, py = best.y, pier = null;
      for (let k = 0; k < 200; k++) {
        const d = Math.hypot(c.x - px, c.y - py) || 1;
        const nx = Math.round(best.x + ((c.x - best.x) / Math.hypot(c.x - best.x, c.y - best.y)) * k), ny = Math.round(best.y + ((c.y - best.y) / Math.hypot(c.x - best.x, c.y - best.y)) * k);
        if (tiles[ny * W + nx] !== TT.WATER && tiles[ny * W + nx] !== TT.BRIDGE) { pier = { x: nx, y: ny }; break; }
        px = nx; py = ny; void d;
      }
      c.port = { x: (best.x + 0.5) * T, y: (best.y + 0.5) * T, yaw: Math.atan2(best.y - c.y, best.x - c.x) };
      if (pier) c.pier = { x: (pier.x + 0.5) * T, y: (pier.y + 0.5) * T, wx: (px + 0.5) * T, wy: (py + 0.5) * T };
    }
    Object.assign(World, { seed, towns, tiles, bh, bht, el, vh, prov, cities, adj: adj.map((s) => [...s]), borders, coastal: water.map((w) => w > 3000), sea });
    World.ownerDirty = true;
    World.bht0 = bht.slice(); World.devApplied = {}; World._dev = null;
  };
  // 도시 발전 단계 (0~5): 건물 높이 배율 + 교외 확장
  World.DEV_MUL = [0.45, 0.7, 1, 1.35, 1.75, 2.2];
  World.devIndex = function () {
    if (World._dev) return World._dev;
    const { tiles, prov, cities } = World, D = { build: cities.map(() => []), exp: cities.map(() => []), orig: {} };
    for (const c of cities) {
      const rr = c.rr + 7, cand = [];
      for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
        const x = c.x + dx, y = c.y + dy; if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
        const i = y * W + x, d = Math.hypot(dx, dy);
        if (prov[i] !== c.id || d > rr) continue;
        if (tiles[i] === TT.BUILD) { D.build[c.id].push(i); continue; }
        if (d < c.rr || (dx > 0 && Math.abs(dy) < 5)) continue;
        const t = tiles[i];
        if (t !== TT.GRASS && t !== TT.DESERT && t !== TT.TUNDRA && t !== TT.FOREST) continue;
        const nb = [i - 1, i + 1, i - W, i + W].some((j) => tiles[j] === TT.ROAD || tiles[j] === TT.BUILD);
        if (nb) cand.push(i);
      }
      cand.sort((a, b) => G.hash(a, c.id, 77) - G.hash(b, c.id, 77));
      D.exp[c.id] = cand.slice(0, 70);
    }
    return (World._dev = D);
  };
  World.applyDev = function (pid, lvl) {
    lvl = G.clamp(lvl | 0, 0, 5);
    if (World.devApplied[pid] === lvl) return false;
    World.devApplied[pid] = lvl;
    const D = World.devIndex(), m = World.DEV_MUL[lvl], { tiles, bht, bht0 } = World;
    for (const i of D.build[pid]) if (tiles[i] === TT.BUILD) bht[i] = Math.min(250, Math.max(4, Math.round(bht0[i] * m)));
    const nExp = lvl * 14;
    D.exp[pid].forEach((i, k) => {
      if (k < nExp) { if (tiles[i] !== TT.BUILD && tiles[i] !== TT.RUBBLE) { D.orig[i] = tiles[i]; tiles[i] = TT.BUILD; bht0[i] = 6 + (G.hash(i, 5, 9) % 10); bht[i] = Math.round(bht0[i] * Math.max(1, m * 0.8)); } else if (tiles[i] === TT.BUILD && D.orig[i] !== undefined) bht[i] = Math.round(bht0[i] * Math.max(1, m * 0.8)); }
      else if (D.orig[i] !== undefined && tiles[i] === TT.BUILD) { tiles[i] = D.orig[i]; bht[i] = 0; delete D.orig[i]; }
    });
    return true;
  };
  World.restoreTile = function (i) {
    if (World.tiles[i] !== TT.RUBBLE) return false;
    World.tiles[i] = TT.BUILD;
    const pid = World.prov[i], lvl = World.devApplied ? World.devApplied[pid] : undefined;
    World.bht[i] = Math.min(250, Math.max(4, Math.round((World.bht0 ? World.bht0[i] : 10) * (lvl !== undefined ? World.DEV_MUL[lvl] : 1))));
    return true;
  };
  World.devTiles = (pid) => { const D = World.devIndex(); return D.build[pid].concat(D.exp[pid]); };

  World.GEN_VER = 2;
  World.tile = (tx, ty) => (tx < 0 || ty < 0 || tx >= W || ty >= H ? TT.WATER : World.tiles[ty * W + tx]);
  World.tileAt = (x, y) => World.tile(Math.floor(x / T), Math.floor(y / T));
  World.idx = (x, y) => G.clamp(Math.floor(y / T), 0, H - 1) * W + G.clamp(Math.floor(x / T), 0, W - 1);
  World.provAt = (x, y) => World.prov[World.idx(x, y)];
  World.ground = function (x, y) {
    const fx = G.clamp(x / T, 0, W - 0.001), fy = G.clamp(y / T, 0, H - 0.001);
    const ix = Math.floor(fx), iy = Math.floor(fy);
    const t = World.tiles[iy * W + ix];
    if (t === TT.BRIDGE || t === TT.RUNWAY) return World.el[iy * W + ix];
    const tx = fx - ix, ty = fy - iy, vh = World.vh, s = W + 1;
    const a = vh[iy * s + ix], b = vh[iy * s + ix + 1], c = vh[(iy + 1) * s + ix], d = vh[(iy + 1) * s + ix + 1];
    return G.lerp(G.lerp(a, b, tx), G.lerp(c, d, tx), ty);
  };
  World.surface = (x, y) => Math.max(0, World.ground(x, y));
  World.buildingH = (x, y) => { const i = World.idx(x, y); return World.tiles[i] === TT.BUILD ? World.bht[i] + World.el[i] : -1e9; };
  World.solid = (x, y) => { const t = World.tileAt(x, y); return t === TT.BUILD || t === TT.WATER; };
  World.solidHover = (x, y) => World.tileAt(x, y) === TT.BUILD;
  World.isWater = (x, y) => { const t = World.tileAt(x, y); return t === TT.WATER || t === TT.BRIDGE; };
  World.randomWater = function (cx, cy, rmin, rmax) {
    for (let k = 0; k < 40; k++) {
      const a = Math.random() * Math.PI * 2, d = G.rand(rmin, rmax), x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      if (x < 200 || y < 200 || x > World.PW - 200 || y > World.PH - 200) continue;
      if (World.isWater(x, y) && World.isWater(x + 60, y) && World.isWater(x - 60, y) && World.isWater(x, y + 60) && World.isWater(x, y - 60)) return { x, y };
    }
    return null;
  };
  World.nearWater = function (x, y, r) { for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283; if (World.isWater(x + Math.cos(a) * r, y + Math.sin(a) * r)) return true; } return false; };
  World.collides = (x, y, r) => World.solid(x - r, y - r) || World.solid(x + r, y - r) || World.solid(x - r, y + r) || World.solid(x + r, y + r);
  World.slow = (t) => (t === TT.FOREST || t === TT.JUNGLE ? 0.5 : t === TT.SNOW ? 0.65 : t === TT.ROCK ? 0.6 : t === TT.DESERT || t === TT.SAND ? 0.8 : 1);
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
  World.inCity = function (x, y, extra) { const c = World.cities[World.provAt(x, y)]; return Math.hypot(x - c.px, y - c.py) < (c.rr + (extra || 0)) * T; };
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
    const list = World.borders[a * 1000 + b];
    if (!list || !list.length) return null;
    for (let k = 0; k < 30; k++) {
      const i = list[Math.floor(Math.random() * list.length)];
      const x = (i % W) * T + T / 2, y = Math.floor(i / W) * T + T / 2;
      const d = Math.hypot(x - px, y - py);
      if (d >= rmin && d <= rmax && !World.collides(x, y, 1)) return { x, y };
    }
    return null;
  };
})();
