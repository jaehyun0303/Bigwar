'use strict';
// 입체기동장치(ODM) · 대인 입체기동장치 · 뇌창 · 데스스팅거 내부(동력로 구역)
const RT = G.RT;
const W = () => G.World;
const Sim = G.Sim;
const P = G.P;
const GRAV = 9.81;

// ============================================================ 공용: 고고도 바닥/벽 (외계 마더쉽 + 데스스팅거 내부)
const _plat = RT.amsPlat, _solid = RT.amsSolid, _wall = RT.amsWall;
RT.dsiAt = function (x, y, z) {
  const s = G.dsiSlotAt(x, y, z);
  if (s < 0 || !RT.dsiLive[s]) return -1;
  const D = G.dsiDim(s);
  if (z !== undefined && (z < D.z - 400 || z > D.z + D.H + 400)) return -1;
  return s;
};
RT.amsPlat = function (x, y, z) {
  if (z !== undefined && z > 50000) { const s = RT.dsiAt(x, y, z); return s >= 0 && z >= G.dsiDim(s).z - 300 ? G.dsiDim(s).z : -1e9; }
  return _plat(x, y, z);
};
RT.amsSolid = function (x, y, z, r) {
  if (z > 50000) { const s = RT.dsiAt(x, y, z); if (s < 0) return false; if (RT.dsiLive[s].d.mad) return G.madSolid(s, x, y, r || 0); const pl = G.dsiPillar(s, x, y); return !!pl && Math.hypot(x - pl.x, y - pl.y) < pl.r + (r || 0); }
  return _solid(x, y, z, r);
};
RT.amsWall = function (x, y, z) {
  if (z > 50000) {
    const s = RT.dsiAt(x, y, z); if (s < 0) return false;
    const D = G.dsiDim(s), R = G.dsiRect(s);
    if (z < D.z && z > D.z - 300) return true;
    if (z > D.z + D.H) return true;
    if (x < R.x0 + 2 || x > R.x1 - 2 || y < R.y0 + 2 || y > R.y1 - 2) return true;
    return RT.amsSolid(x, y, z, 0);
  }
  return _wall(x, y, z);
};
RT.dsiClamp = function () {
  const cl = (e, m) => {
    if (e.z < 50000) return;
    const s = G.dsiSlotAt(e.x, e.y, e.z); if (s < 0 || !RT.dsiLive[s]) return;
    const R = G.dsiRect(s), D = G.dsiDim(s);
    e.x = G.clamp(e.x, R.x0 + m, R.x1 - m); e.y = G.clamp(e.y, R.y0 + m, R.y1 - m);
    if (e.z > D.z + D.H - m - 2) { e.z = D.z + D.H - m - 2; if (e.vz > 0) e.vz = 0; if (e.odV) e.odV.z = 0; }
    if (e.z < D.z) e.z = D.z;
  };
  for (const h of RT.humans) if (!h.dead && !h.veh && h.z > 50000) cl(h, 1);
  for (const v of RT.vehicles) if (!v.dead && v.z > 50000) cl(v, Math.min(60, v.d.L * 0.5));
};

// ============================================================ 입체기동장치
RT.ODM = {
  std: { name: '입체기동장치', reel: 4.5, burst: 6, steer: 1.8, range: 150, pull: 30, wpn: 'odm_blade' },
  ap: { name: '대인 입체기동장치', reel: 3.5, burst: 5, steer: 1.3, range: 175, pull: 28, wpn: 'odm_gun' },
};
RT.odmFull = (p, n) => ({ gas: 100, blade: 100, spare: 6, ammo: 24, mag: 2, spears: n && n.techs.inf_tspear ? 4 : 0 });
RT.odmAct = function (p, a) {
  const h = p._e, n = P.nation(p);
  if (!h || h.dead) return;
  if (a.op === 'equip') {
    const want = a.v === 'ap' ? 'ap' : a.v === 'std' ? 'std' : '';
    if (want && !(n && n.techs.inf_odm)) return '입체기동장치 기술이 필요합니다 (테크트리 → 보병 → 입체기동장치).';
    if (want === 'ap' && !n.techs.inf_odmap) return '대인 입체기동장치 기술이 필요합니다.';
    if (h.veh || h.aboard) return '차량·모선에서는 장착할 수 없습니다.';
    if (!p.odm) p.odm = Object.assign(RT.odmFull(p, n), { spearsMax: n && n.techs.inf_tspear ? 4 : 0 });
    h.odmOn = want || null; h.hook = null; h.odmFly = false; h.odV = { x: 0, y: 0 }; p.odmW = want === 'ap' ? 'gun' : 'blade';
    G.Net.notify(p.id, want ? '🪝 ' + RT.ODM[want].name + ' 장착 — 우클릭 꾹: 앵커 · Space: 가스 분사 · 좌클릭: ' + (want === 'ap' ? '산탄총' : '칼날') + (p.odm.spears ? ' · Q: 뇌창' : '') + ' · G: 전환/해제' : '입체기동장치 해제', 'good');
    return null;
  }
  if (a.op === 'toggle') {
    if (!(n && n.techs.inf_odm)) return '입체기동장치 기술이 필요합니다 (보병: 입체기동장치).';
    if (h.veh || h.aboard || h.room) return '차량·모선·실내에서는 장착할 수 없습니다.';
    const order = ['', 'std'].concat(n.techs.inf_odmap ? ['ap'] : []);
    const cur = h.odmOn || '', nx = order[(order.indexOf(cur) + 1) % order.length];
    if (!p.odm) p.odm = RT.odmFull(p, n);
    if (p.odm.spears === undefined || (n.techs.inf_tspear && p.odm.spearsMax !== 4)) { p.odm.spears = n.techs.inf_tspear ? 4 : 0; p.odm.spearsMax = n.techs.inf_tspear ? 4 : 0; }
    h.odmOn = nx || null; h.hook = null; h.odmFly = false; h.odV = { x: 0, y: 0 }; p.odmW = nx === 'ap' ? 'gun' : 'blade';
    G.Net.notify(p.id, nx ? '🪝 ' + RT.ODM[nx].name + ' 장착 — 우클릭(누르고 있기): 앵커 발사·감기 · Space: 가스 분사 · Shift: 고속 감기 · WASD: 공중 조향 · 좌클릭: ' + (nx === 'ap' ? '산탄총' : '칼날 베기(빠를수록 강함)') + ' · Q: ' + (p.odm.spears ? '뇌창 전환' : '—') + ' · R: ' + (nx === 'ap' ? '재장전' : '칼날 교체') + ' · 도시에서 F: 가스 보급' : '입체기동장치 해제', 'info');
    return null;
  }
  if (!h.odmOn) return '입체기동장치를 장착하지 않았습니다 (G).';
  const O = p.odm;
  if (a.op === 'weap') {
    const list = [h.odmOn === 'ap' ? 'gun' : 'blade'].concat(O.spears > 0 ? ['spear'] : []);
    p.odmW = list[(list.indexOf(p.odmW) + 1) % list.length];
    G.Net.notify(p.id, p.odmW === 'spear' ? '⚡ 뇌창 (' + O.spears + '발) — 좌클릭 발사, 박히면 1.2초 뒤 기폭' : p.odmW === 'gun' ? '🔫 산탄총' : '🗡 쌍칼날', 'info');
    return null;
  }
  if (a.op === 'reload') {
    if (h.odmOn === 'ap') { if (O.mag >= 2) return null; if (O.ammo <= 0) return '산탄이 없습니다 — 도시에서 보급하세요.'; const k = Math.min(2 - O.mag, O.ammo); O.ammo -= k; O.mag += k; p._odmRl = RT.t + 1.3; G.Net.notify(p.id, '🔫 재장전 (' + O.ammo + '발 남음)', 'info'); return null; }
    if (O.spare <= 0) return '예비 칼날이 없습니다 — 도시에서 보급하세요.';
    if (O.blade >= 100) return null;
    O.spare--; O.blade = 100; RT.fxAdd({ k: 'odmb', x: h.x, y: h.y, z: h.z + 1, r: 1, yaw: h.yaw });
    G.Net.notify(p.id, '🗡 칼날 교체 (예비 ' + O.spare + '쌍)', 'info');
    return null;
  }
  if (a.op === 'supply') {
    const pr = G.S.provinces[W().provAt(h.x, h.y)];
    if (!W().inCity(h.x, h.y, 2) || h.z > 3000) return '도시 안에서만 가스·칼날·뇌창을 보급할 수 있습니다.';
    if (pr && pr.owner >= 0 && RT.playerHostile(p, pr.owner)) return '적대 국가의 도시에서는 보급할 수 없습니다.';
    const cost = 200;
    if (p.money < cost) return '보급 비용 $' + cost + '이 부족합니다.';
    p.money -= cost; p.odm = Object.assign(RT.odmFull(p, n), { spearsMax: n && n.techs.inf_tspear ? 4 : 0 });
    RT.fxAdd({ k: 'odmg', x: h.x, y: h.y, z: h.z + 1, r: 3 });
    G.Net.notify(p.id, '⛽ 가스 교체 · 칼날 ' + 6 + '쌍 · ' + (p.odm.spears ? '뇌창 4발 · ' : '') + '산탄 보급 완료 (-$' + cost + ')', 'good');
    return null;
  }
};
// 앵커 탐색: 시선 방향으로 와이어 사거리까지 — 지형·건물·나무·거대 병기·외계 마더쉽/데스스팅거 내부 벽
RT.odmFindAnchor = function (h, aim, range) {
  const ex = h.x, ey = h.y, ez = h.z + 1.4;
  let dx, dy, dz;
  if (aim) { dx = aim[0] - ex; dy = aim[1] - ey; dz = aim[2] - ez; } else { dx = Math.cos(h.yaw); dy = Math.sin(h.yaw); dz = Math.sin(h.pitch || 0); }
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  const cands = RT.vehicles.filter((v) => !v.dead && !v.podAtt && v.sat === undefined && Math.max(v.d.L, v.d.W) >= 6 && Math.abs(v.x - ex) < range + v.d.L && Math.abs(v.y - ey) < range + v.d.L);
  const Wd = W();
  for (let t = 2; t <= range; t += 1.5) {
    const x = ex + dx * t, y = ey + dy * t, z = ez + dz * t;
    for (const v of cands) {
      const big = v.d.mother || v.d.giant || v.d.war, cz = v.z + (v.d.kind === 'ship' || v.d.kind === 'jet' || v.d.kind === 'heli' ? 0 : v.d.H * 0.5);
      const rr = big ? Math.max(v.d.W, v.d.H) * 0.5 : Math.max(v.d.L, v.d.W, v.d.H) * 0.5;
      const lx0 = x - v.x, ly0 = y - v.y, c = Math.cos(-v.yaw), sn = Math.sin(-v.yaw), lx = lx0 * c - ly0 * sn, ly = lx0 * sn + ly0 * c;
      const inside = big ? Math.abs(lx) < v.d.L * 0.5 && Math.abs(ly) < v.d.W * 0.5 && Math.abs(z - cz) < v.d.H * (v.d.war ? 1.1 : 0.5) : Math.hypot(lx, ly, z - cz) < rr;
      if (inside) return { v, lx, ly, lz: z - v.z, d: t };
    }
    if (z > 12000) { if (RT.amsWall(x, y, z) || z <= RT.floorAt(x, y, z) + 0.05) return RT.platformZ(x, y, z) > -1e8 || RT.amsWall(x, y, z) ? { x, y, z, d: t } : null; continue; }
    if (x < 0 || y < 0 || x > Wd.PW || y > Wd.PH) return null;
    const g = Wd.ground(x, y), tile = Wd.tileAt(x, y);
    if (z <= g + 0.2) { if (tile === Wd.TT.WATER && z < 0.6) return null; return { x, y, z: Math.max(z, g), d: t }; }
    if (Wd.blocked3(x, y, z)) return { x, y, z, d: t };
    if ((tile === Wd.TT.FOREST || tile === Wd.TT.JUNGLE) && z < g + 16) return { x, y, z, d: t };
  }
  return null;
};
RT.odmAnchorPos = function (a) {
  if (!a.v) return a;
  const v = a.v; if (v.dead) return null;
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  return { x: v.x + a.lx * c - a.ly * s, y: v.y + a.lx * s + a.ly * c, z: v.z + a.lz };
};
// 앵커 조준 보조: 정확히 맞지 않으면 시선 주변 원뿔(최대 ~28°)에서 가장 가까운 걸 곳을 찾는다 (폰 조작 배려)
RT.odmAssist = function (h, aim, range) {
  const ex = h.x, ey = h.y, ez = h.z + 1.4;
  let dx, dy, dz;
  if (aim) { dx = aim[0] - ex; dy = aim[1] - ey; dz = aim[2] - ez; } else { dx = Math.cos(h.yaw); dy = Math.sin(h.yaw); dz = Math.sin(h.pitch || 0); }
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  const tryDir = (x, y, z) => RT.odmFindAnchor(h, [ex + x * 500, ey + y * 500, ez + z * 500], range);
  let a = tryDir(dx, dy, dz);
  if (a) return a;
  // 수직 보조 벡터
  let ux = -dy, uy = dx, uz = 0; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
  for (const ang of [0.12, 0.24, 0.36, 0.48]) for (let k = 0; k < 8; k++) {
    const t = (k / 8) * 6.283 + ang * 3, c = Math.cos(t) * Math.tan(ang), s0 = Math.sin(t) * Math.tan(ang);
    let x = dx + ux * c + vx * s0, y = dy + uy * c + vy * s0, z = dz + uz * c + vz * s0 + (k === 2 ? 0.05 : 0);
    const n = Math.hypot(x, y, z); a = tryDir(x / n, y / n, z / n);
    if (a) return a;
  }
  return null;
};
// 입체기동 비행: 위치 기반 와이어(진자) · 자체 중력 · 가스 감기/분사 · 관성
RT.odmMove = function (p, h, inp, k, mf, ms, cy, dt) {
  const n = P.nation(p), O = p.odm || (p.odm = RT.odmFull(p, n)), C0 = RT.ODM[h.odmOn];
  h.yaw = cy; h.pitch = inp.cp || 0; h.ads = false; h.agv = false; h.glide = false;
  h.weapon = C0.wpn;
  const v = h.odV || (h.odV = { x: 0, y: 0 });
  let vz = h.vz || 0;
  const hk = !!(inp.hk || inp.ads);
  // 앵커 발사 (누르는 순간) / 해제 (뗄 때)
  if (hk && !h.hook && !p._hkHeld) {
    p._hkHeld = true;
    if (O.gas > 0.5) {
      const a = RT.odmAssist(h, inp.aim, C0.range);
      if (a) { h.hook = a; const A = RT.odmAnchorPos(a); h.hookL = Math.hypot(A.x - h.x, A.y - h.y, A.z - h.z - 1); h.air = true; RT.fxAdd({ k: 'hk', x: A.x, y: A.y, z: A.z, r: 1 }); }
      else G.Net.notify(p.id, '🪝 와이어가 닿는 곳이 없습니다 (' + C0.range + 'm 안의 건물·나무·지형을 향해 쏘세요)', 'bad');
    } else G.Net.notify(p.id, '⛽ 가스 없음 — 도시에서 보급 (F)', 'bad');
  }
  if (!hk) { p._hkHeld = false; if (h.hook) { h.hook = null; } }
  let A = h.hook ? RT.odmAnchorPos(h.hook) : null;
  if (h.hook && !A) h.hook = null;
  h.reeling = false;
  const flying = h.air || !!A;
  // 지붕·바닥 위에 서 있음 (와이어 없음): 걷기 속도로 마찰
  const surf = h.z > 3000 ? RT.floorAt(h.x, h.y, h.z) : Math.max(W().ground(h.x, h.y), W().tileAt(h.x, h.y) === W().TT.BUILD ? W().buildingH(h.x, h.y) : -1e9);
  const onSurf = !A && h.z <= surf + 0.15 && vz <= 0.5;
  if (flying && onSurf) {
    const l = Math.hypot(mf, ms), sp = h.speed * (k.shift ? 1.65 : 1);
    const wx = l ? ((Math.cos(cy) * mf - Math.sin(cy) * ms) / l) * sp : 0, wy = l ? ((Math.sin(cy) * mf + Math.cos(cy) * ms) / l) * sp : 0;
    const f = Math.min(1, dt * 8); v.x += (wx - v.x) * f; v.y += (wy - v.y) * f;
    mf = 0; ms = 0;
  }
  if (flying) {
    // 1) 힘: 중력 · 감기 견인 · 조향 · 분사
    vz -= GRAV * dt;
    if (A && h.z <= surf + 0.3) { h.z = surf + 0.35; vz = Math.max(vz, 4); } // 와이어가 걸리면 바닥에서 떠오름
    if (A && O.gas > 0) {
      const fast = k.shift ? 1.6 : 1, dx = A.x - h.x, dy = A.y - h.y, dz = A.z - (h.z + 1), d = Math.hypot(dx, dy, dz) || 1;
      h.hookL = Math.max(3, Math.min(h.hookL, d) - 16 * fast * dt);
      const acc = (d > 6 ? 26 : 8) * fast;
      v.x += (dx / d) * acc * dt; v.y += (dy / d) * acc * dt; vz += (dz / d) * acc * dt;
      O.gas = Math.max(0, O.gas - C0.reel * fast * dt);
      h.reeling = true;
    }
    if ((mf || ms) && O.gas > 0) {
      const l = Math.hypot(mf, ms), ax = (Math.cos(cy) * mf - Math.sin(cy) * ms) / l, ay = (Math.sin(cy) * mf + Math.cos(cy) * ms) / l;
      v.x += ax * 12 * dt; v.y += ay * 12 * dt; O.gas = Math.max(0, O.gas - C0.steer * dt);
    }
    // 공기 저항 · 최고 속도
    const drag = 1 - 0.06 * dt; v.x *= drag; v.y *= drag; vz *= drag;
    const sp0 = Math.hypot(v.x, v.y, vz), cap = 75; if (sp0 > cap) { v.x *= cap / sp0; v.y *= cap / sp0; vz *= cap / sp0; }
    // 2) 예상 위치 → 와이어 길이 제약 (팽팽하면 구면 위로 투영 = 진자 스윙)
    let nx = h.x + v.x * dt, ny = h.y + v.y * dt, nz = h.z + vz * dt;
    if (A) {
      const ddx = nx - A.x, ddy = ny - A.y, ddz = nz + 1 - A.z, dd = Math.hypot(ddx, ddy, ddz) || 1;
      if (dd > h.hookL) { const s0 = h.hookL / dd; nx = A.x + ddx * s0; ny = A.y + ddy * s0; nz = A.z + ddz * s0 - 1; v.x = (nx - h.x) / dt; v.y = (ny - h.y) / dt; vz = (nz - h.z) / dt; }
    }
    // 3) 충돌 (벽에 닿으면 그 축 속도를 줄여 미끄러짐)
    const bl = (x, y, z) => (z > 3000 ? RT.platformZ(x, y, z) < -1e8 || RT.amsSolid(x, y, z, 0.5) : W().blocked3(x, y, z + 0.6) || (W().tileAt(x, y) === W().TT.WATER && z < 0.5));
    if (!bl(nx, h.y, h.z)) h.x = nx; else v.x *= -0.15;
    if (!bl(h.x, ny, h.z)) h.y = ny; else v.y *= -0.15;
    h.x = G.clamp(h.x, 2, W().PW - 2); h.y = G.clamp(h.y, 2, W().PH - 2);
    h.air = true; h.odmFly = true; h.moving = 1;
  } else {
    h.odmFly = false; v.x = 0; v.y = 0;
    if (mf || ms) {
      const l = Math.hypot(mf, ms), sp = h.speed * (k.shift ? 1.65 : 1), ax = (Math.cos(cy) * mf - Math.sin(cy) * ms) / l, ay = (Math.sin(cy) * mf + Math.cos(cy) * ms) / l;
      const nx = h.x + ax * sp * dt, ny = h.y + ay * sp * dt;
      const bl = (x, y) => (h.z > 3000 ? RT.platformZ(x, y, h.z) < -1e8 || RT.amsSolid(x, y, h.z, 0.5) : W().collides(x, y, h.r));
      if (!bl(nx, h.y)) h.x = nx; if (!bl(h.x, ny)) h.y = ny;
    }
    h.moving = mf || ms ? 1 : 0;
  }
  // Space: 지상 = 점프 / 공중 = 가스 분사 (시선 방향, 이동키를 누르면 그 방향)
  if (k.space && !p._sp) {
    if (!flying) { h.air = true; h.odmFly = true; vz = 8; }
    else if (O.gas >= C0.burst * 0.5) {
      const cp = inp.cp || 0; let bx = Math.cos(cy) * Math.cos(cp), by = Math.sin(cy) * Math.cos(cp), bz = Math.sin(cp) + 0.25;
      if (mf || ms) { const l = Math.hypot(mf, ms); bx = (Math.cos(cy) * mf - Math.sin(cy) * ms) / l; by = (Math.sin(cy) * mf + Math.cos(cy) * ms) / l; bz = 0.25; }
      const bl2 = Math.hypot(bx, by, bz) || 1, imp = 18 * (k.shift ? 1.35 : 1);
      v.x += (bx / bl2) * imp; v.y += (by / bl2) * imp; vz += (bz / bl2) * imp;
      O.gas = Math.max(0, O.gas - C0.burst * (k.shift ? 1.35 : 1)); h.burstT = RT.t + 0.35;
      RT.fxAdd({ k: 'odmg', x: h.x, y: h.y, z: h.z + 1, r: 2 });
    }
  }
  p._sp = !!k.space;
  h.vz = vz; // z는 메인 루프가 vz로 적분하고 착지 처리 (odmFly 동안 중력은 여기서만)
  h.odSpd = Math.hypot(v.x, v.y, vz);
  // 공격
  if (h.rl > 0 || (p._odmRl || 0) > RT.t) { if (!inp.f1) p._fired = false; return; }
  if (inp.f1 && !p._fired) {
    p._fired = true;
    if (p.odmW === 'spear') RT.odmSpear(p, h, inp.aim);
    else if (h.odmOn === 'ap') RT.odmGun(p, h, inp.aim);
    else RT.odmSlash(p, h);
  }
  if (!inp.f1) p._fired = false;
};
// 쌍칼날: 속도가 빠를수록 강한 베기 (거대 병기의 '목덜미' = 데스스팅거 등 코어에 큰 피해)
RT.odmSlash = function (p, h) {
  if ((h.slashT || 0) > RT.t) return;
  h.slashT = RT.t + 0.32;
  const O = p.odm, spd = h.odSpd || 0;
  const v = h.odV || { x: 0, y: 0 }, face = spd > 6 ? Math.atan2(v.y, v.x) : h.yaw;
  RT.fxAdd({ k: 'odms', x: h.x, y: h.y, z: h.z + 1.2, r: Math.round(spd), yaw: face });
  if (O.blade <= 0) { G.Net.notify(p.id, '🗡 칼날이 부러졌습니다 — R: 교체 (예비 ' + O.spare + '쌍)', 'bad'); return; }
  const reach = 4 + spd * 0.09, base = 45 + spd * 9;
  let hitV = false, hitAny = false;
  const C0 = RT._dmgCtx; RT._dmgCtx = { x: h.x, y: h.y, z: h.z + 1 };
  try {
    for (const e of RT.humans) {
      if (e === h || e.dead || e.veh || Math.abs(e.x - h.x) > reach + 1 || Math.abs(e.y - h.y) > reach + 1 || Math.abs(e.z - h.z) > reach) continue;
      if (Math.hypot(e.x - h.x, e.y - h.y) > reach || Math.abs(G.angNorm(Math.atan2(e.y - h.y, e.x - h.x) - face)) > 1.2 || !RT.hostile(h, e)) continue;
      RT.damage(e, base, true, h); hitAny = true;
    }
    for (const t of RT.vehicles) {
      if (t.dead || t.podAtt || t.sat !== undefined) continue;
      const big = t.d.war ? G.warCore(t, t.d) : null;
      const cx = big ? big.x : t.x, cy2 = big ? big.y : t.y, cz = big ? big.z : t.z + (t.d.kind === 'ground' || t.d.kind === 'mech' || t.d.kind === 'static' ? t.d.H * 0.5 : 0);
      const rr = big ? big.r + reach : Math.max(t.d.L, t.d.W) * 0.5 + reach;
      if (Math.hypot(cx - h.x, cy2 - h.y) > rr || Math.abs(cz - h.z - 1) > (big ? big.r + reach : t.d.H * 0.6 + reach)) continue;
      if (!(RT.hostile(h, t) || (!t.driver && !t.ai && t.fac !== h.fac))) continue;
      RT.damage(t, base * (t.d.war ? 6 : 2.5), true, h); hitAny = true; hitV = true;
    }
  } finally { RT._dmgCtx = C0; }
  if (hitAny) { O.blade = Math.max(0, O.blade - (hitV ? 22 : 9)); if (O.blade <= 0) G.Net.notify(p.id, '🗡 칼날이 부러졌습니다 — R: 교체 (예비 ' + O.spare + '쌍)', 'bad'); }
};
// 대인 입체기동장치: 손잡이 산탄총 2정 (각 1발)
RT.odmGun = function (p, h, aim) {
  const O = p.odm;
  if (O.mag <= 0) { G.Net.notify(p.id, '🔫 산탄 없음 — R: 재장전 (예비 ' + O.ammo + '발)', 'bad'); return; }
  O.mag--;
  const ox = h.x + Math.cos(h.yaw) * 0.7, oy = h.y + Math.sin(h.yaw) * 0.7, oz = h.z + 1.2;
  const tx = aim ? aim[0] : ox + Math.cos(h.yaw) * 50, ty = aim ? aim[1] : oy + Math.sin(h.yaw) * 50, tz = aim ? aim[2] : oz;
  RT.shoot(h, 'odm_gun', ox, oy, oz, tx - ox, ty - oy, tz - oz);
  RT.fxAdd({ k: 'm', x: ox, y: oy, z: oz });
  if (O.mag <= 0 && O.ammo > 0) { const k = Math.min(2, O.ammo); O.ammo -= k; O.mag = k; p._odmRl = RT.t + 1.3; }
};
// 뇌창: 날아가 박힌 뒤 1.2초 후 기폭
RT.spearsStuck = [];
RT.odmSpear = function (p, h, aim) {
  const O = p.odm;
  if (O.spears <= 0) { G.Net.notify(p.id, '⚡ 뇌창 없음 — 도시에서 보급', 'bad'); p.odmW = h.odmOn === 'ap' ? 'gun' : 'blade'; return; }
  O.spears--;
  const side = O.spears % 2 ? 1 : -1, ox = h.x + Math.cos(h.yaw + side * 1.2) * 0.5, oy = h.y + Math.sin(h.yaw + side * 1.2) * 0.5, oz = h.z + 1.3;
  const tx = aim ? aim[0] : ox + Math.cos(h.yaw) * 100, ty = aim ? aim[1] : oy + Math.sin(h.yaw) * 100, tz = aim ? aim[2] : oz;
  RT.shoot(h, 'tspear', ox, oy, oz, tx - ox, ty - oy, tz - oz);
  const pr = RT.projs[RT.projs.length - 1]; pr.spear = true; pr.grav = 0.12;
  RT.fxAdd({ k: 'odmg', x: ox, y: oy, z: oz, r: 1 });
  if (!O.spears) p.odmW = h.odmOn === 'ap' ? 'gun' : 'blade';
  G.Net.notify(p.id, '⚡ 뇌창 발사! (남은 ' + O.spears + '발)', 'info');
};
const _imp3 = RT.impact0;
RT.impact0 = function (p, hit) {
  if (!p.spear) return _imp3(p, hit);
  p.dead = true;
  const s = { owner: p.owner, t: RT.t + 1.2, x: p.x, y: p.y, z: p.z };
  if (hit && !hit.dead) { s.e = hit; const c = Math.cos(-(hit.yaw || 0)), sn = Math.sin(-(hit.yaw || 0)), dx = p.x - hit.x, dy = p.y - hit.y; s.lx = dx * c - dy * sn; s.ly = dx * sn + dy * c; s.lz = p.z - hit.z; }
  RT.spearsStuck.push(s);
  RT.fxAdd({ k: 'spk', x: p.x, y: p.y, z: p.z, r: hit ? hit.id : 0, yaw: Math.atan2(p.vy, p.vx) });
};
RT.spearTick = function () {
  if (!RT.spearsStuck.length) return;
  for (const s of RT.spearsStuck) {
    if (s.e) { if (s.e.dead) s.e = null; else { const c = Math.cos(s.e.yaw || 0), sn = Math.sin(s.e.yaw || 0); s.x = s.e.x + s.lx * c - s.ly * sn; s.y = s.e.y + s.lx * sn + s.ly * c; s.z = s.e.z + s.lz; } }
    if (RT.t < s.t) continue;
    s.done = true;
    const C0 = RT._dmgCtx; RT._dmgCtx = { x: s.x, y: s.y, z: s.z + 2 };
    try {
      if (s.e && !s.e.dead) RT.damage(s.e, s.e.kind === 'v' ? 18000 : 500, true, s.owner);
      RT.explode(s.x, s.y, s.z, 2500, 9, s.owner, true);
    } finally { RT._dmgCtx = C0; }
    RT.fxAdd({ k: 'tsx', x: s.x, y: s.y, z: s.z, r: 12 });
  }
  RT.spearsStuck = RT.spearsStuck.filter((s) => !s.done);
};

// ============================================================ 데스스팅거 내부 (등 코어 → 동력로 구역)
RT.dsiLive = {};
RT.dsiSlot = function (v) {
  if (v.dsiSlot !== undefined && RT.dsiLive[v.dsiSlot] === v) return v.dsiSlot;
  const s0 = v.d.ancient ? 100 : 0;
  for (let s = s0; s < s0 + (v.d.ancient ? 48 : 64); s++) if (!RT.dsiLive[s] || RT.dsiLive[s].dead || !RT.vehicles.includes(RT.dsiLive[s])) { RT.dsiLive[s] = v; v.dsiSlot = s; return s; }
  return -1;
};
RT.dsiOf = (h) => { if (h.z < 50000) return null; const s = G.dsiSlotAt(h.x, h.y, h.z); const v = s >= 0 ? RT.dsiLive[s] : null; return v && !v.dead ? v : null; };
RT.dsiEnter = function (p, v) {
  const h = p._e, s = RT.dsiSlot(v); if (s < 0) return '내부 공간 부족';
  const R = G.dsiRect(s), enemy = !(v.fac === p.nation || (p.nation >= 0 && v.fac >= 0 && Sim.allied(v.fac, p.nation)));
  RT.fxAdd({ k: 'dk', x: h.x, y: h.y, z: h.z + 1, r: 4 });
  h.x = R.gate.x + 30; h.y = R.gate.y + G.rand(-20, 20); h.z = R.z; h.air = false; h.vz = 0; h.hook = null; if (h.odV) { h.odV.x = h.odV.y = 0; }
  h.protect = Math.max(h.protect || 0, RT.t + 3);
  G.Net.notify(p.id, enemy && v.d.mad ? '⚠ 매드썬더 내부 — 고대 최강국의 지하 기지에 침투! 미로 깊숙이 숨겨진 동력 코어를 찾아 파괴하라. 곳곳에 잠든 고대 병기가 다가가면 깨어난다 (입구에서 E: 탈출)' : enemy ? '⚠ ' + v.d.name + ' 코어 안으로 침투! 동쪽 끝의 동력로를 파괴하면 치명상 (입체기동장치 사용 가능 · 입구에서 E: 탈출)' + (v.d.mad ? ' — 매드썬더 내부 기지: 대규모 수비대·저거넛 메카·포탑이 지킵니다!' : v.d.ancient ? ' — 안에는 데스스팅거들이 돌아다닙니다!' : '') : v.d.name + ' 동력로 구역 진입 — 침입자를 막으세요 (입구에서 E: 나가기)', 'major');
  if (enemy) {
    const by = v.driver && v.driver.pid;
    for (const q of Object.values(G.S.players)) if (q.online && q.nation === v.fac) G.Net.notify(q.id, '⚠ ' + p.name + '이(가) ' + v.d.name + ' 코어 내부로 침투했습니다! 코어에서 E로 들어가 막으세요', 'war');
    if (by) RT.fxAdd({ k: 'wa', x: v.x, y: v.y, z: v.z, r: 1, yaw: 0 });
    v.dsiAlarm = RT.t + 60;
  }
  return null;
};
RT.dsiExit = function (p) {
  const h = p._e, v = RT.dsiOf(h);
  const back = v ? G.warCore(v, v.d) : { x: h.x, y: h.y, z: W().ground(h.x, h.y) };
  h.x = back.x + G.rand(-6, 6); h.y = back.y + G.rand(-6, 6); h.z = back.z + 4; h.air = true; h.vz = 2; h.hook = null;
  if (!v) h.z = W().ground(h.x, h.y);
  h.protect = Math.max(h.protect || 0, RT.t + 2);
  RT.fxAdd({ k: 'dk', x: h.x, y: h.y, z: h.z, r: 4 });
  G.Net.notify(p.id, '🦂 데스스팅거 등 위로 나왔습니다', 'info');
  return null;
};
RT.dsiTick = function (online) {
  for (const s in RT.dsiLive) {
    const v = RT.dsiLive[s];
    const R = G.dsiRect(+s);
    const inside = (e) => e.z > 50000 && e.x > R.x0 && e.x < R.x1 && e.y > R.y0 && e.y < R.y1;
    if (!v || v.dead || !RT.vehicles.includes(v)) {
      // 스팅거가 사라짐 → 안에 있던 사람은 밖으로, 방어 병력 정리
      for (const h of RT.humans) if (inside(h) && !h.veh) { if (h.pid) { const q = G.S.players[h.pid]; h.x = v ? v.x : h.x; h.y = v ? v.y : h.y; h.z = W().ground(h.x, h.y); h.air = false; if (q) G.Net.notify(q.id, '🦂 데스스팅거가 사라져 밖으로 튕겨 나왔습니다', 'bad'); } else h.dead = true; }
      for (const o of RT.vehicles) if (o.dsiOf === v) o.dead = true;
      delete RT.dsiLive[s]; continue;
    }
    const intr = online.filter((p) => p._e && !p._e.dead && inside(p._e) && RT.hostile(v.driver || v, p._e));
    const anyone = online.some((p) => p._e && inside(p._e));
    let reactor = RT.vehicles.find((o) => o.dsiReactor === v && !o.dead);
    if (v.d.mad) R.reactor = G.madMaze(+s).reactor;
    if (v.d.mad && anyone && !v.madArsenal) RT.madArsenal(v, +s);
    if (v.d.mad) RT.madWake(v, online.filter((p) => p._e && !p._e.dead && inside(p._e)));
    if (!reactor && anyone && !((v.dsiDownT || 0) > RT.t)) { reactor = RT.mkVehicle('dsreactor', R.reactor.x, R.reactor.y, 0, v.fac, 'aa', null); reactor.z = R.z; if (v.d.ancient) { reactor.hp = reactor.maxHp = v.d.mad ? 1500000 : 800000; } reactor.dsiReactor = v; reactor.dsiOf = v; reactor.ai = 'static'; reactor.keep = true; }
    if (!intr.length) continue;
    // 방어: 아군 병사 · 반중력 함대 함선 · 포탑
    const n = v.fac >= 0 ? G.S.nations[v.fac] : null;
    const cnt = (f) => RT.vehicles.filter((o) => o.dsiOf === v && !o.dead && f(o)).length;
    if (cnt((o) => o.d.kind === 'ship' && !o.sleep) < (v.d.mad ? 4 : 6) && Math.random() < 0.15) {
      const vt = G.pick(['gravcorvette', 'gravcorvette', 'gravfrigate']), x = G.rand(R.x0 + 500, R.x1 - 300), y = G.rand(R.y0 + 200, R.y1 - 200);
      if (!(v.d.mad && RT.amsSolid(x, y, R.z + 100, 30))) { const sh = RT.mkVehicle(vt, x, y, Math.PI, v.fac, 'aa', n); sh.dsiOf = v; sh.ai = 'mil'; sh.keep = true; sh.alt = 60 + Math.random() * 300; sh.z = R.z + 40 + sh.alt; sh.objective = { x: intr[0]._e.x, y: intr[0]._e.y }; sh.side = Math.random() < 0.5 ? 1 : -1;
      RT.fxAdd({ k: 'hj', x, y, z: sh.z, r: 40, yaw: 3 }); }
    }
    if (cnt((o) => o.vt === 'bturret' && !o.sleep) < 6 && Math.random() < 0.2) { const a = Math.random() * 6.283, rr = v.d.mad ? 110 : 160, t = RT.mkVehicle('bturret', R.reactor.x + Math.cos(a) * rr, R.reactor.y + Math.sin(a) * rr, 0, v.fac, 'aa', n); t.z = R.z; t.dsiOf = v; t.ai = 'static'; t.keep = true; t.weapons = ['bt_rail']; t.cd = [0]; t.mag = [G.WEAPONS.bt_rail.mag]; t.rl = [0]; t.hp = t.maxHp = 20000; }
    if (v.d.mad && cnt((o) => o.vt === 'juggmech' && !o.sleep) < 2 && Math.random() < 0.05) { const x = G.rand(R.x0 + 1200, R.x1 - 900), y = G.rand(R.y0 + 400, R.y1 - 400); if (!RT.amsSolid(x, y, R.z + 1, 20)) { const jm = RT.mkVehicle('juggmech', x, y, Math.PI, v.fac, 'aa', n); jm.dsiOf = v; jm.ai = 'mil'; jm.keep = true; jm.z = R.z; jm.objective = { x: intr[0]._e.x, y: intr[0]._e.y }; RT.fxAdd({ k: 'hj', x, y, z: R.z + 20, r: 60, yaw: 3 }); } }
    if (v.d.ancient && !v.d.mad && cnt((o) => o.vt === 'dstinger') < 3 && Math.random() < 0.06) {
      const x = G.rand(R.x0 + 1200, R.x1 - 900), y = G.rand(R.y0 + 400, R.y1 - 400);
      const ds = RT.mkVehicle('dstinger', x, y, Math.PI, v.fac, 'aa', n); ds.dsiOf = v; ds.ai = 'mil'; ds.keep = true; ds.z = R.z; ds.noBig = true; ds.objective = { x: intr[0]._e.x, y: intr[0]._e.y };
      RT.fxAdd({ k: 'dsm', x, y, z: R.z + 50, r: 200, yaw: 1 });
    }
    const guards = RT.humans.filter((h) => h.dsiOf === v && !h.dead && !h.sleep).length;
    if (guards < (v.d.mad ? 12 : 14) && Math.random() < 0.5) {
      const x = G.rand(R.x0 + 400, R.x1 - 200), y = G.rand(R.y0 + 100, R.y1 - 100);
      if (!RT.amsSolid(x, y, R.z + 1, 2) && !intr.some((p) => Math.hypot(p._e.x - x, p._e.y - y) < 60)) {
        const g = n ? RT.spawnSoldier(n, x, y, {}) : RT.mkHuman('soldier', x, y, v.fac, 'rifle');
        g.weapon = n && n.techs.fut_plasma ? 'plasma' : n && n.techs.fut_laser ? 'laser' : 'ar'; g.z = R.z; g.dsiOf = v; g.front = true; g.speed = 4.5; g.hp = g.maxHp = 250; g.objective = { x: intr[0]._e.x, y: intr[0]._e.y }; g.hunter = intr[0]._e;
      }
    }
    RT.vehicles.forEach((o) => { if (o.dsiOf === v && o.ai === 'mil' && !o.sleep) o.objective = { x: intr[0]._e.x, y: intr[0]._e.y }; });
  }
};
// 동력로 피해 → 데스스팅거에 치명상
const _dmg3 = RT.damage;
RT.damage = function (t, dmg, anti, att) {
  if (t.dsiReactor && !t.dead) {
    const v = t.dsiReactor, ap = att && RT.playerOf(att);
    if (ap && !RT.hostile(v.driver || v, ap._e || att)) return;
    const before = t.hp;
    _dmg3(t, dmg, true, att);
    const d0 = Math.max(0, before - Math.max(0, t.hp));
    if (!v.dead && d0 > 0) { v.hp -= d0 * 4; v.hitT = 0.2; if (v.hp <= 0) RT.kill(v, att); }
    if (t.dead && !v.dead) {
      v.hp -= v.maxHp * 0.35; v.stunT = RT.t + 25; v.dsiDownT = RT.t + 120;
      RT.fxAdd({ k: 'jx', x: t.x, y: t.y, z: t.z + 60, r: 200 });
      RT.fxAdd({ k: 'jx', x: v.x, y: v.y, z: v.z + v.d.H, r: 160 });
      if (v.driver && v.driver.pid) G.Net.notify(v.driver.pid, '💥 동력로 파괴! ' + v.d.name + ' 치명상 (최대 체력 -35%) · 25초간 마비', 'bad');
      if (ap) { G.Net.notify(ap.id, '💥 ' + v.d.name + ' 동력로 파괴! 치명상 · 마비 25초', 'major'); P.addMerit(ap, 1500, '데스스팅거 동력로 파괴'); ap.money += 50000; }
      Sim.log('💥 ' + (ap ? ap.name : '누군가') + '이(가) 데스스팅거 내부 동력로를 파괴했습니다!', 'war', [v.fac].filter((x) => x >= 0));
      if (v.hp <= 0) RT.kill(v, att);
    }
    return;
  }
  return _dmg3(t, dmg, anti, att);
};

// ============================================================ 워 메카 탑재: 다크 디멘션 순간이동 (반중력 장치 대신)
// 접촉한 아군 병사·차량·전차·함선을 검은 연기에 감싸 함께 이동. 포탈을 열어두면 아군이 계속 오갈 수 있다.
RT.darkPortals = [];
RT.darkPid = 1;
const isFriend = (fac, e) => { const f = e.kind === 'h' ? (e.pid ? (G.S.players[e.pid] || {}).nation : e.fac) : e.fac; return f !== null && f !== undefined && f >= 0 && RT.friendFac(fac, f); };
RT.warContacts = function (v) {
  const R = Math.max(v.d.L, v.d.W) * 0.65, out = [];
  for (const h of RT.humans) { if (h.dead || h.veh || h.aboard || h.room || h === v.driver) continue; if (Math.hypot(h.x - v.x, h.y - v.y) < R + 8 && Math.abs(h.z - v.z) < v.d.H * 2.5 && (isFriend(v.fac, h) || h.role === 'squad')) out.push(h); }
  for (const o of RT.vehicles) {
    if (o === v || o.dead || o.podAtt || o.d.mother || o.d.war || o.sat !== undefined || o.d.kind === 'static' || o.aboardMs) continue;
    if (Math.hypot(o.x - v.x, o.y - v.y) - Math.max(o.d.L, o.d.W) * 0.5 > R + 15 || Math.abs(o.z - v.z) > v.d.H * 3 + o.d.H) continue;
    if (isFriend(v.fac, o) || (o.driver && isFriend(v.fac, o.driver)) || (!o.driver && !o.ai && o.fac === v.fac)) out.push(o);
  }
  return out;
};
// 한 개체를 목적지로 옮김 (종류별 높이·바다 처리)
RT.darkMove = function (e, x, y, src) {
  x = G.clamp(x, 60, W().PW - 60); y = G.clamp(y, 60, W().PH - 60);
  if (e.kind === 'h') {
    let q = { x, y }; if (W().collides(x, y, 0.5)) q = W().randomWalkable(x, y, 1, 120) || q;
    e.x = q.x; e.y = q.y; e.z = W().ground(q.x, q.y); e.air = false; e.vz = 0; e.hook = null; e.chute = false; e.goal = null;
    e.protect = Math.max(e.protect || 0, RT.t + 2); e._dpT = RT.t + 6;
    return true;
  }
  const d = e.d, k = d.kind;
  if (k === 'ship' && !d.grav) { const w = W().isWater(x, y) ? { x, y } : W().randomWater(x, y, 1, 4000); if (!w) return false; e.x = w.x; e.y = w.y; e.z = d.sub ? e.z : 0; }
  else if (k === 'ship') { e.x = x; e.y = y; e.z = Math.max(W().surface(x, y), W().buildingH(x, y)) + 40 + (e.alt || 0); }
  else if (k === 'jet') { e.x = x; e.y = y; e.z = Math.max(W().surface(x, y) + 200, Math.min(e.z, 6000)); if (e.q) RT.setEuler(e); }
  else if (k === 'heli') { e.x = x; e.y = y; e.z = W().surface(x, y) + Math.max(20, Math.min(400, e.z - W().surface(src ? src.x : x, src ? src.y : y))); }
  else if (k === 'mech') { let q = { x, y }; if (!d.hover && W().isWater(x, y) && W().ground(x, y) < -d.H * 0.5) q = W().randomWalkable(x, y, 1, 4000) || q; e.x = q.x; e.y = q.y; e.z = d.hover ? Math.max(W().surface(q.x, q.y), W().buildingH(q.x, q.y) + 3) : W().ground(q.x, q.y); e.vx = e.vy = e.vz = 0; }
  else { let q = { x, y }; if (W().collides(x, y, Math.max(d.W, 2))) q = W().randomWalkable(x, y, 1, 400) || q; e.x = q.x; e.y = q.y; e.z = d.hover ? W().surface(q.x, q.y) + 1.6 : W().ground(q.x, q.y); e.spd = 0; }
  e._dpT = RT.t + 6;
  for (const h of RT.humans) if (h.veh === e) { h.x = e.x; h.y = e.y; h.z = e.z; }
  return true;
};
RT.warDark = function (p, a) {
  const h = p._e, v = h && h.veh;
  if (!v || !v.d.war) return '워 메카 조종석에서만 사용할 수 있습니다.';
  if (a.op === 'close') { const n0 = RT.darkPortals.length; RT.darkPortals = RT.darkPortals.filter((P0) => { if (P0.v !== v) return true; RT.fxAdd({ k: 'dsm', x: P0.ax, y: P0.ay, z: P0.az, r: P0.r, yaw: 2 }); RT.fxAdd({ k: 'dsm', x: P0.bx, y: P0.by, z: P0.bz, r: P0.r, yaw: 2 }); return false; }); return n0 !== RT.darkPortals.length ? (G.Net.notify(p.id, '🌑 다크 디멘션 포탈을 닫았습니다', 'info'), null) : '열린 포탈이 없습니다.'; }
  if (RT.jamLeft(p)) return '📡 통신 교란 중 — 다크 디멘션 불가';
  if (v.darkGo) return '이미 다크 디멘션으로 이동 중입니다.';
  if ((v.darkCd || 0) > RT.t) return '다크 디멘션 재충전 ' + Math.ceil(v.darkCd - RT.t) + '초';
  if (v.z > 20000) return '외계 마더쉽·고고도 공간에서는 사용할 수 없습니다.';
  const x = G.clamp(+a.x || v.x, 300, W().PW - 300), y = G.clamp(+a.y || v.y, 300, W().PH - 300);
  const group = RT.warContacts(v);
  v.darkGo = { x, y, t: RT.t + 1.6, group, keep: a.keep !== false && a.keep !== 'false', ox: v.x, oy: v.y, oz: v.z };
  v.stunT = Math.max(v.stunT || 0, RT.t + 1.6);
  RT.fxAdd({ k: 'dsm', x: v.x, y: v.y, z: v.z + v.d.H * 0.5, r: Math.round(Math.max(v.d.L, v.d.W) * 0.8), yaw: 0 });
  G.Net.notify(p.id, '🌑 다크 디멘션 개방 — 검은 연기가 ' + v.d.name + '와(과) 접촉한 아군 ' + group.length + '개를 감쌉니다...', 'major');
  return null;
};
RT.warDarkTick = function () {
  for (const v of RT.vehicles) {
    const D = v.darkGo; if (!D || v.dead) { if (v.darkGo && v.dead) v.darkGo = null; continue; }
    if (RT.t < D.t) continue;
    v.darkGo = null; v.darkCd = RT.t + 20;
    const ox = v.x, oy = v.y;
    let q = { x: D.x, y: D.y }; if (W().isWater(D.x, D.y) && W().ground(D.x, D.y) < -v.d.H * 0.5) q = W().randomWalkable(D.x, D.y, 1, 6000) || q;
    v.x = q.x; v.y = q.y; v.z = W().ground(q.x, q.y); v.vx = v.vy = v.vz = 0;
    for (const h of RT.humans) if (h.veh === v) { h.x = v.x; h.y = v.y; h.z = v.z; }
    if (v.pods) RT.podPlace(v);
    let moved = 0;
    for (const e of D.group) { if (e.dead) continue; if (RT.darkMove(e, v.x + (e.x - ox), v.y + (e.y - oy), { x: ox, y: oy })) moved++; }
    const R = Math.round(Math.max(v.d.L, v.d.W) * 0.8);
    RT.fxAdd({ k: 'dsm', x: v.x, y: v.y, z: v.z + v.d.H * 0.5, r: R, yaw: 1 });
    const by = v.driver && v.driver.pid;
    if (D.keep) {
      // 출발지(뒤쪽)와 도착지 뒤쪽에 검은 연기 포탈 쌍 — 양방향
      const back = Math.max(v.d.L, v.d.W) * 0.9 + 80, a = Math.atan2(v.y - oy, v.x - ox);
      RT.darkPortals = RT.darkPortals.filter((P0) => P0.v !== v);
      RT.darkPortals.push({ id: RT.darkPid++, v, fac: v.fac, r: 70, t0: RT.t, ax: ox, ay: oy, az: W().surface(ox, oy), bx: G.clamp(v.x - Math.cos(a) * back, 60, W().PW - 60), by: G.clamp(v.y - Math.sin(a) * back, 60, W().PH - 60), bz: 0, until: RT.t + 900, n: 0 });
      const P0 = RT.darkPortals[RT.darkPortals.length - 1]; P0.bz = W().surface(P0.bx, P0.by);
      if (by) G.Net.notify(by, '🌑 도착! 아군 ' + moved + '개 동반 이동 · 다크 디멘션 포탈 유지 중 — 누구든(아군·적·데스스팅거 자신) 출발지와 여기를 오갈 수 있습니다 (Shift+L 또는 [포탈 닫기])', 'good');
    } else if (by) G.Net.notify(by, '🌑 도착! 아군 ' + moved + '개 동반 이동 · 포탈 즉시 소멸', 'good');
  }
  // 열린 포탈: 아군만 통과 (양방향), 근처 AI 아군은 포탈로 모여 넘어옴
  if (!RT.darkPortals.length) return;
  RT.darkPortals = RT.darkPortals.filter((P0) => !P0.v.dead && RT.t < P0.until && RT.vehicles.includes(P0.v));
  for (const P0 of RT.darkPortals) {
    const ends = [[P0.ax, P0.ay, P0.az, P0.bx, P0.by], [P0.bx, P0.by, P0.bz, P0.ax, P0.ay]];
    for (const [x, y, z, tx, ty] of ends) {
      for (const h of RT.humans) {
        if (h.dead || h.veh || h.aboard || h.room || (h._dpT || 0) > RT.t || Math.abs(h.x - x) > P0.r || Math.abs(h.y - y) > P0.r || Math.abs(h.z - z) > 40) continue;
        if (Math.hypot(h.x - x, h.y - y) > P0.r) continue; // 아군·적 모두 통과 가능
        RT.fxAdd({ k: 'dk', x: h.x, y: h.y, z: h.z + 1, r: 4 });
        RT.darkMove(h, tx + G.rand(-25, 25), ty + G.rand(-25, 25)); P0.n++;
        RT.fxAdd({ k: 'dk', x: h.x, y: h.y, z: h.z + 1, r: 4, yaw: 1 });
        if (h.pid) G.Net.notify(h.pid, '🌑 다크 디멘션 포탈 통과', 'info');
      }
      for (const o of RT.vehicles) {
        if (o.dead || o.podAtt || o.d.mother || o.sat !== undefined || o.d.kind === 'static' || (o._dpT || 0) > RT.t || o.darkGo) continue;
        const rr = P0.r + Math.max(o.d.L, o.d.W) * 0.4;
        if (Math.abs(o.x - x) > rr || Math.abs(o.y - y) > rr || Math.hypot(o.x - x, o.y - y) > rr || Math.abs(o.z - z) > 80 + o.d.H) continue;
        if (o.d.war && o === P0.v && RT.t - (P0.t0 || 0) < 4) continue; // 막 도착한 자기 자신은 바로 되돌아가지 않게
        RT.fxAdd({ k: 'dk', x: o.x, y: o.y, z: o.z + o.d.H * 0.5, r: Math.max(6, o.d.L * 0.6) });
        if (RT.darkMove(o, tx + G.rand(-40, 40), ty + G.rand(-40, 40), { x, y })) { P0.n++; if (o.pods) RT.podPlace(o); RT.fxAdd({ k: 'dk', x: o.x, y: o.y, z: o.z + o.d.H * 0.5, r: Math.max(6, o.d.L * 0.6), yaw: 1 }); if (o.driver && o.driver.pid) G.Net.notify(o.driver.pid, '🌑 다크 디멘션 포탈 통과', 'info'); }
      }
    }
    // AI 아군 집결: 출발지 근처의 한가한 아군 병력이 포탈로 들어와 합류
    if ((P0._aiT || 0) < RT.t) {
      P0._aiT = RT.t + 2;
      for (const h of RT.humans) if (!h.dead && !h.pid && !h.veh && !h.aboard && h.role !== 'civ' && h.fac === P0.fac && !h.tgt && Math.hypot(h.x - P0.ax, h.y - P0.ay) < 700) { h.objective = { x: P0.ax, y: P0.ay }; h.goal = null; }
      for (const o of RT.vehicles) if (!o.dead && !o.driver && o.ai === 'mil' && o.fac === P0.fac && !o.tgt && o.d.kind !== 'jet' && !o.d.mother && !o.d.war && !o.podOf && Math.hypot(o.x - P0.ax, o.y - P0.ay) < 1500) o.objective = { x: P0.ax, y: P0.ay };
    }
  }
};
RT.darkPortalSnap = (cx, cy) => RT.darkPortals.filter((P0) => Math.min(Math.hypot(P0.ax - cx, P0.ay - cy), Math.hypot(P0.bx - cx, P0.by - cy)) < 20000).map((P0) => [P0.id, Math.round(P0.ax), Math.round(P0.ay), Math.round(P0.az), Math.round(P0.bx), Math.round(P0.by), Math.round(P0.bz), P0.r]);

// ============================================================ 연결
const _cp = RT.controlPlayer;
RT.controlPlayer = function (p, h, dt) {
  if (h.odmOn && !h.dead && !h.veh && !h.aboard && !h.room && !h.chute && !(h.stunT > RT.t) && !h.dark) {
    const inp = p.input || {}, k = inp.k || {};
    p.x = h.x; p.y = h.y; p.hp = h.hp; h.fac = p.nation;
    RT.hyperTick(p);
    if (RT.transitTick(p)) { h.moving = 0; return; }
    const cy = inp.cy || 0, mf = (k.w ? 1 : 0) - (k.s ? 1 : 0), ms = (k.d ? 1 : 0) - (k.a ? 1 : 0);
    const nat = P.nation(p);
    RT.odmMove(p, h, inp, k, mf, ms, cy, dt);
    if (h.hp < h.maxHp && RT.t - (h.lastHit || 0) > (nat && nat.techs.fut_nano ? 2 : 6)) h.hp = Math.min(h.maxHp, h.hp + dt * (nat && nat.techs.fut_nano ? 15 : 3));
    return;
  }
  if (h.odmOn && (h.veh || h.aboard || h.room)) { h.hook = null; }
  h.odmFly = false;
  return _cp(p, h, dt);
};
const _upd3 = RT.update;
RT.update = function (dt) {
  _upd3(dt);
  RT.dsiClamp();
  RT.spearTick();
  RT.warDarkTick();
};
const _sp3 = RT.spawner;
RT.spawner = function () { _sp3(); RT.dsiTick(Object.values(G.S.players).filter((p) => p.online && p._e)); };
module.exports = RT;
