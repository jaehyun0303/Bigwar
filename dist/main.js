// BIGWAR 3D 클라이언트 (Three.js). 게임 좌표 (x 동, y 남, z 고도) ↔ three (x, z, y)
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

const G = window.G, W = () => G.World;
const IS_TOUCH = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
const C = (G.Client = { touch: IS_TOUCH, assist: true, ads: false, fireT: 0, kick: 0, lastHits: -1, lastKills: -1, snaps: [], ents: new Map(), projs: new Map(), me: null, offset: null, keys: {}, mouse: { l: false, r: false, m: false }, yaw: 0, pitch: -0.12, camDist: 4.5, fp: false, stick: [0, 0], locked: false, built: false, pid: null, sens: 0.0022, invert: false, lastSnapAt: 0, quality: 1 });
const $ = (id) => document.getElementById(id);
const toThree = (x, y, z, v) => (v || new THREE.Vector3()).set(x, z, y);

// ============================================================ 렌더러
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_TOUCH ? 1 : 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.55;
$('view').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.3, 60000);
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

const sky = new Sky();
sky.scale.setScalar(50000);
scene.add(sky);
const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(55), THREE.MathUtils.degToRad(140));
Object.assign(sky.material.uniforms.sunPosition.value, sunDir);
sky.material.uniforms.turbidity.value = 5; sky.material.uniforms.rayleigh.value = 1.2;
sky.material.uniforms.mieCoefficient.value = 0.004; sky.material.uniforms.mieDirectionalG.value = 0.8;
scene.fog = new THREE.Fog(0xb4c4d4, 2500, 26000);
scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x4a4535, 1.1));
const sun = new THREE.DirectionalLight(0xfff1dc, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(IS_TOUCH ? 1024 : 2048, IS_TOUCH ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -140, right: 140, top: 140, bottom: -140, near: 1, far: 1200 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);

// ============================================================ 월드 (청크 스트리밍)
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const world = { flags: [], cityGroup: new THREE.Group(), chunks: new Map(), CH: 64, dirty: new Set() };
const TCOL = { 16: '#57524b', 0: '#3c4a3e', 1: '#c9b88a', 2: '#5d7a3c', 3: '#3f5a2b', 4: '#3a3b3e', 5: '#55565a', 6: '#3a3b3e', 7: '#7d7a6c', 8: '#9b958a', 9: '#5f8a42', 10: '#2f3033', 11: '#d6bd86', 12: '#eef2f6', 13: '#7a746c', 14: '#2c5a25', 15: '#8c977a' };
const FAR_COL = Object.assign({}, TCOL, { 0: '#1d4a68', 4: '#55565a', 5: '#6a6a70' });
// 절차적 창문 셰이더 (월드 좌표 기반 → 건물 크기와 무관하게 일정한 창문)
const buildingMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.1 });
buildingMat.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
    .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvec4 wp4 = modelMatrix * instanceMatrix * vec4(transformed, 1.0); vWP = wp4.xyz; vWN = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal);');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
    .replace('#include <color_fragment>', `#include <color_fragment>
      float roof = step(0.6, abs(vWN.y));
      vec2 f = vec2(abs(vWN.x) > 0.5 ? vWP.z : vWP.x, vWP.y);
      vec2 c = fract(f / vec2(4.2, 3.5));
      float win = step(0.16, c.x) * step(c.x, 0.84) * step(0.28, c.y) * step(c.y, 0.86) * step(2.0, fract(f.y) + f.y - floor(f.y / 1000.0));
      win *= (1.0 - roof);
      vec3 glass = mix(vec3(0.13, 0.19, 0.25), vec3(0.42, 0.55, 0.66), c.y * 0.8);
      diffuseColor.rgb = mix(diffuseColor.rgb, glass, win);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.38, 0.37, 0.35), roof);`);
};
const treeG = {
  trunk: (() => { const g = new THREE.CylinderGeometry(0.25, 0.4, 4, 5); g.translate(0, 2, 0); return g; })(),
  cone: (() => { const g = new THREE.ConeGeometry(3, 9, 7); g.translate(0, 8, 0); return g; })(),
  ball: (() => { const g = new THREE.IcosahedronGeometry(4, 0); g.translate(0, 7, 0); return g; })(),
};
const treeMat = { trunk: new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 }), leaf: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }) };
let noiseCanvas = null;

function terrainGeo(x0, y0, n, step) {
  const Wd = W(), T = Wd.T, NV = n + 1, S1 = Wd.W + 1;
  const pos = new Float32Array(NV * NV * 3), nor = new Float32Array(NV * NV * 3), uv = new Float32Array(NV * NV * 2);
  const vh = (i, j) => Wd.vh[G.clamp(j, 0, Wd.H) * S1 + G.clamp(i, 0, Wd.W)];
  for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) {
    const k = j * NV + i, gi = x0 + i * step, gj = y0 + j * step;
    pos[k * 3] = gi * T; pos[k * 3 + 1] = vh(gi, gj); pos[k * 3 + 2] = gj * T;
    const dx = (vh(gi + step, gj) - vh(gi - step, gj)) / (2 * step * T), dz = (vh(gi, gj + step) - vh(gi, gj - step)) / (2 * step * T);
    const l = Math.hypot(dx, 1, dz);
    nor[k * 3] = -dx / l; nor[k * 3 + 1] = 1 / l; nor[k * 3 + 2] = -dz / l;
    uv[k * 2] = i / n; uv[k * 2 + 1] = j / n;
  }
  const idx = new Uint32Array(n * n * 6);
  let q = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * NV + i, b = a + 1, c = a + NV, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

function buildWorld(seed) {
  $('loading').textContent = '월드 생성 중... (51km × 51km)';
  $('loading').classList.remove('hidden');
  setTimeout(() => {
    G.World.gen(seed);
    if (G.S && G.S.destroyed) for (const i of G.S.destroyed) { G.World.tiles[i] = G.World.TT.RUBBLE; G.World.bht[i] = 0; }
    if (G.S && G.S.provinces) for (const p of G.S.provinces) G.World.applyDev(p.id, p.dev || 0);
    const Wd = W(), T = Wd.T;
    // ---- 원거리 지형: 전 세계 저해상도 메시 + 개요 텍스처
    const ov = tex(Wd.W, Wd.H, (g) => {
      const img = g.createImageData(Wd.W, Wd.H), d = img.data;
      const cols = {};
      for (const k in FAR_COL) cols[k] = G.hexRgb(FAR_COL[k]);
      for (let i = 0; i < Wd.W * Wd.H; i++) {
        const c = cols[Wd.tiles[i]], e = Wd.el[i], v = (Wd.bh[i] % 9) - 4;
        const shade = Wd.tiles[i] === 0 ? Math.max(0.35, 1 + e / 400) : 1;
        d[i * 4] = c[0] * shade + v; d[i * 4 + 1] = c[1] * shade + v; d[i * 4 + 2] = c[2] * shade + v; d[i * 4 + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    });
    ov.flipY = false; ov.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const farMat = new THREE.MeshStandardMaterial({ map: ov, roughness: 0.97, polygonOffset: true, polygonOffsetFactor: 6, polygonOffsetUnits: 6 });
    const far = new THREE.Mesh(terrainGeo(0, 0, Wd.W / 8, 8), farMat);
    far.position.y = -0.8;
    far.receiveShadow = true;
    scene.add(far);
    // ---- 물
    const water = new THREE.Mesh(new THREE.PlaneGeometry(Wd.PW * 4, Wd.PH * 4), new THREE.MeshStandardMaterial({ color: 0x1b4866, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    water.rotation.x = -Math.PI / 2; water.position.set(Wd.PW / 2, 0, Wd.PH / 2);
    scene.add(water);
    // ---- 다리 (전역)
    const bridges = [];
    for (let i = 0; i < Wd.tiles.length; i++) if (Wd.tiles[i] === Wd.TT.BRIDGE) bridges.push(i);
    if (bridges.length) {
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(T, 1.2, T), new THREE.MeshStandardMaterial({ color: 0x505258, roughness: 0.8 }), bridges.length);
      const mt = new THREE.Matrix4();
      bridges.forEach((i, k) => { mt.makeTranslation((i % Wd.W) * T + T / 2, Wd.el[i] - 0.6, Math.floor(i / Wd.W) * T + T / 2); im.setMatrixAt(k, mt); });
      im.castShadow = im.receiveShadow = true;
      scene.add(im);
    }
    noiseCanvas = document.createElement('canvas'); noiseCanvas.width = noiseCanvas.height = 256;
    const ng = noiseCanvas.getContext('2d'), nimg = ng.createImageData(256, 256);
    for (let i = 0; i < nimg.data.length; i += 4) { const v = 110 + Math.random() * 40; nimg.data[i] = nimg.data[i + 1] = nimg.data[i + 2] = v; nimg.data[i + 3] = 255; }
    ng.putImageData(nimg, 0, 0);
    buildCities();
    C.built = true;
    if (C.autoCine) { const k = C.autoCine; C.autoCine = false; setTimeout(() => { const M = k === 3 ? G.CineD : k === 2 ? G.CineM : G.Cine; if (M) M.start(); }, 1500); }
    $('loading').classList.add('hidden');
    $('title').classList.add('hidden');
    $('hud').classList.remove('hidden');
    if (C.touch) { $('clickhint').style.display = 'none'; G.UI.toast('왼쪽 조이스틱: 이동 · 오른쪽 화면 드래그: 시점 · 오른쪽 버튼: 사격/탑승 · 위 메뉴: 국가/지휘/지도', 'info'); }
    else G.UI.toast('클릭해서 마우스를 잠그세요. Tab: 국가 · K: 작전 지휘 · M: 지도 · E: 탑승 · F: 청사/병기창/암시장', 'info');
  }, 30);
}

// ---- 근거리 청크
function chunkTexture(cx, cy) {
  const Wd = W(), CH = world.CH, PPT = 8, S = CH * PPT, TT = Wd.TT;
  return tex(S, S, (g) => {
    for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) {
      const tx = cx * CH + x, ty = cy * CH + y, i = ty * Wd.W + tx, t = Wd.tiles[i];
      let c = TCOL[t];
      if (t === TT.WATER) { const e0 = Wd.el[i]; c = e0 > -25 ? '#b9a97a' : e0 > -90 ? '#8d8f70' : e0 > -400 ? '#56685f' : e0 > -1800 ? '#3a4a52' : e0 > -2800 ? '#2a343c' : '#1a2027'; }
      if (t === TT.GRASS) c = ['#5d7a3c', '#61803f', '#587337'][Wd.bh[i] % 3];
      else if (t === TT.FOREST) c = ['#3f5a2b', '#435f2d'][Wd.bh[i] % 2];
      else if (t === TT.ROCK) c = ['#7a746c', '#6f6a63', '#837d74'][Wd.bh[i] % 3];
      g.fillStyle = c; g.fillRect(x * PPT, y * PPT, PPT, PPT);
    }
    const isR = (x, y) => { const t = Wd.tile(x, y); return t === TT.ROAD || t === TT.BRIDGE; };
    g.fillStyle = '#d9cf7a';
    for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) {
      const tx = cx * CH + x, ty = cy * CH + y;
      if (!isR(tx, ty)) continue;
      const lr = isR(tx - 1, ty) || isR(tx + 1, ty), ud = isR(tx, ty - 1) || isR(tx, ty + 1);
      if (lr && !ud) for (let k = 0; k < PPT; k += 4) g.fillRect(x * PPT + k, y * PPT + PPT / 2 - 0.3, 2, 0.6);
      else if (ud && !lr) for (let k = 0; k < PPT; k += 4) g.fillRect(x * PPT + PPT / 2 - 0.3, y * PPT + k, 0.6, 2);
    }
    g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.55;
    for (let y = 0; y < S; y += 256) for (let x = 0; x < S; x += 256) g.drawImage(noiseCanvas, x, y);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  });
}
const a0 = (list) => Math.max(4, list[0][3] * 0.35);
function buildChunk(cx, cy, detail) {
  const Wd = W(), CH = world.CH, T = Wd.T, TT = Wd.TT;
  const grp = new THREE.Group();
  const t = chunkTexture(cx, cy);
  t.flipY = false; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const m = new THREE.Mesh(terrainGeo(cx * CH, cy * CH, CH, 1), new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }));
  m.receiveShadow = true;
  grp.add(m);
  const mt = new THREE.Matrix4(), col = new THREE.Color();
  // 건물
  const blds = [];
  for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) { const i = (cy * CH + y) * Wd.W + cx * CH + x; if (Wd.tiles[i] === TT.BUILD) blds.push(i); }
  if (blds.length) {
    const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
    const im = new THREE.InstancedMesh(geo, buildingMat, blds.length);
    // 시대별 건축 양식: 근대(벽돌·석조) → 현대(콘크리트) → 첨단(유리·강철) → 미래(백색 합금 + 발광)
    const TINTS = [[0xa8644a, 0xc19a72, 0x9a5a42, 0xcdb894, 0x8f6a4e, 0xb88a66, 0xd2c2a0, 0x946048], [0xd8d4cc, 0xe0d0b8, 0xb8c6d4, 0xcab0a0, 0xaeb6ba, 0xe6ddcc, 0x9aa8b6, 0xc9c1b0], [0x8fa8c0, 0x7f98b0, 0xa8b8c8, 0x6f8aa6, 0xb8c8d8, 0x90a0b0, 0x5f7c9a, 0xc0ccd8], [0xeef3f8, 0xdbe7f1, 0xf6f8fb, 0xcfe2ef, 0xe4ecf4, 0xd6e4ee, 0xf0f6fa, 0xc6dcec]];
    const eraOf = (i) => { const pr = G.S && G.S.provinces && G.S.provinces[Wd.prov[i]], n = pr && pr.owner >= 0 ? G.S.nations[pr.owner] : null; return n ? G.era(n) : 0; };
    const acc = [];
    blds.forEach((i, k) => {
      const x = (i % Wd.W) * T + T / 2, y = Math.floor(i / Wd.W) * T + T / 2, inset = 1.5 + (Wd.bh[i] % 4) * 0.6, h = Math.max(2, Math.round(Wd.bht[i] / 3.5)) * 3.5;
      const era = eraOf(i), tints = TINTS[era];
      mt.makeScale(T - inset * 2, h, T - inset * 2).setPosition(x, Wd.el[i] - 0.5, y);
      im.setMatrixAt(k, mt);
      im.setColorAt(k, col.setHex(tints[Wd.bh[i] % tints.length]));
      if (era >= 2 && h > 45) acc.push([x, y, Wd.el[i] + h, T - inset * 2, era, h]);
    });
    im.castShadow = im.receiveShadow = true;
    im.computeBoundingSphere();
    grp.add(im);
    if (acc.length) {
      // 첨단: 옥상 항공 장애등 · 미래: 발광 띠 + 첨탑
      const bandM = new THREE.MeshBasicMaterial({ color: 0x5fe0ff }), redM = new THREE.MeshBasicMaterial({ color: 0xff3030 });
      const fut = acc.filter((a) => a[4] === 3), adv = acc.filter((a) => a[4] === 2);
      if (adv.length) { const lm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), redM, adv.length); adv.forEach((a, k) => { mt.makeTranslation(a[0], a[2] + 4, a[1]); lm.setMatrixAt(k, mt); }); lm.computeBoundingSphere(); grp.add(lm); const an = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.4, 8, 5), mat('#555'), adv.length); adv.forEach((a, k) => { mt.makeTranslation(a[0], a[2] + 0.5, a[1]); an.setMatrixAt(k, mt); }); an.computeBoundingSphere(); grp.add(an); }
      if (fut.length) {
        const bands = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bandM, fut.length * 2);
        fut.forEach((a, k) => { for (let j = 0; j < 2; j++) { const w = a[3] + 0.6; mt.makeScale(w, 0.8, w).setPosition(a[0], a[2] - a[5] * (0.25 + j * 0.4), a[1]); bands.setMatrixAt(k * 2 + j, mt); } });
        bands.computeBoundingSphere(); grp.add(bands);
        const sp = new THREE.InstancedMesh(new THREE.ConeGeometry(2, 18, 6), mat('#e8f0f8', { metalness: 0.6, roughness: 0.3 }), fut.length);
        fut.forEach((a, k) => { mt.makeTranslation(a[0], a[2] + 8.5, a[1]); sp.setMatrixAt(k, mt); }); sp.computeBoundingSphere(); grp.add(sp);
        const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(a0(fut), 0.5, 6, 24), bandM, fut.length);
        fut.forEach((a, k) => { mt.makeRotationX(Math.PI / 2).setPosition(a[0], a[2] + 14, a[1]); rings.setMatrixAt(k, mt); }); rings.computeBoundingSphere(); grp.add(rings);
      }
    }
  }
  // 잔해
  const rub = [];
  for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) { const i = (cy * CH + y) * Wd.W + cx * CH + x; if (Wd.tiles[i] === TT.RUBBLE) rub.push(i); }
  if (rub.length) {
    const im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x6a645b, roughness: 1, flatShading: true }), rub.length * 4);
    let k = 0;
    for (const i of rub) for (let j = 0; j < 4; j++) { const s = 2 + (G.hash(i, j, 7) % 40) / 10; mt.makeScale(s * 1.4, s * 0.6, s).setPosition((i % Wd.W) * T + (G.hash(i, j, 8) % 25), Wd.el[i] + s * 0.2, Math.floor(i / Wd.W) * T + (G.hash(i, j, 9) % 25)); im.setMatrixAt(k++, mt); }
    im.castShadow = im.receiveShadow = true; im.computeBoundingSphere();
    grp.add(im);
  }
  // 나무 (근거리만)
  if (detail) {
    const cones = [], balls = [];
    for (let y = 0; y < CH; y++) for (let x = 0; x < CH; x++) {
      const tx = cx * CH + x, ty = cy * CH + y, i = ty * Wd.W + tx, tt = Wd.tiles[i], h = Wd.bh[i];
      let n = 0, kind = 0;
      if (tt === TT.FOREST) { n = h % 3 === 0 ? 2 : 1; kind = h % 2; }
      else if (tt === TT.JUNGLE) { n = 2; kind = 1; }
      else if (tt === TT.TUNDRA) { n = h % 6 === 0 ? 1 : 0; kind = 0; }
      else if (tt === TT.PARK) { n = h % 3 === 0 ? 1 : 0; kind = 1; }
      else if (tt === TT.GRASS) { n = h % 45 === 0 ? 1 : 0; kind = 1; }
      else if (tt === TT.SNOW && Wd.el[i] < 1300) { n = h % 9 === 0 ? 1 : 0; kind = 0; }
      for (let k = 0; k < n; k++) {
        const px = tx * T + ((G.hash(i, k, 1) % 1000) / 1000) * T, py = ty * T + ((G.hash(i, k, 2) % 1000) / 1000) * T;
        const s = (tt === TT.JUNGLE ? 1.3 : 0.75) + (G.hash(i, k, 3) % 100) / 160;
        (kind ? balls : cones).push([px, py, Wd.ground(px, py), s, tt]);
      }
    }
    const mk = (list, geo) => {
      if (!list.length) return;
      const trunk = new THREE.InstancedMesh(treeG.trunk, treeMat.trunk, list.length), leaf = new THREE.InstancedMesh(geo, treeMat.leaf, list.length);
      list.forEach(([x, y, z, s, tt], k) => {
        mt.makeScale(s, s, s).setPosition(x, z, y);
        trunk.setMatrixAt(k, mt); leaf.setMatrixAt(k, mt);
        if (tt === TT.SNOW || tt === TT.TUNDRA) col.setHSL(0.33, 0.12, 0.35 + (k % 4) * 0.05);
        else if (tt === TT.JUNGLE) col.setHSL(0.3 + (k % 5) * 0.01, 0.6, 0.18 + (k % 4) * 0.03);
        else col.setHSL(0.24 + (k % 7) * 0.013, 0.45, 0.2 + (k % 5) * 0.025);
        leaf.setColorAt(k, col);
      });
      leaf.castShadow = true;
      trunk.computeBoundingSphere(); leaf.computeBoundingSphere();
      grp.add(trunk, leaf);
    };
    mk(cones, treeG.cone); mk(balls, treeG.ball);
  }
  grp.userData.detail = detail;
  return grp;
}
function disposeGroup(g) {
  g.traverse((o) => { if (o.geometry && !Object.values(treeG).includes(o.geometry)) o.geometry.dispose(); if (o.material && o.material.map && o.material !== buildingMat) { o.material.map.dispose(); o.material.dispose(); } });
}
// 매 프레임: 카메라 주변 청크 유지 (가까운 것부터 1개씩 생성)
function updateChunks(px, py) {
  const Wd = W(), CH = world.CH, NC = Wd.W / CH, cs = CH * Wd.T;
  const ccx = Math.floor(px / cs), ccy = Math.floor(py / cs);
  const R = C.touch ? 1 : 2, RD = 1;
  let best = null, bd = 1e9;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const x = ccx + dx, y = ccy + dy;
    if (x < 0 || y < 0 || x >= NC || y >= NC) continue;
    const key = x + y * NC, want = Math.max(Math.abs(dx), Math.abs(dy)) <= RD;
    const ch = world.chunks.get(key);
    if (ch && ch.userData.detail === want) continue;
    if (ch && ch.userData.detail && !want) continue; // 상세 → 축소는 생략
    const d = Math.hypot((x + 0.5) * cs - px, (y + 0.5) * cs - py) - (want ? 1e5 : 0);
    if (d < bd) { bd = d; best = { key, x, y, want }; }
  }
  if (!best && world.dirty.size) {
    for (const key of world.dirty) { world.dirty.delete(key); const g0 = world.chunks.get(key); if (g0) { best = { key, x: key % NC, y: Math.floor(key / NC), want: g0.userData.detail }; break; } }
  }
  if (best) {
    world.dirty.delete(best.key);
    const old = world.chunks.get(best.key);
    if (old) { scene.remove(old); disposeGroup(old); }
    const g = buildChunk(best.x, best.y, best.want);
    scene.add(g); world.chunks.set(best.key, g);
  }
  for (const [key, g] of world.chunks) {
    const x = key % NC, y = Math.floor(key / NC);
    if (Math.max(Math.abs(x - ccx), Math.abs(y - ccy)) > R + 1) { scene.remove(g); disposeGroup(g); world.chunks.delete(key); }
  }
}

function textSprite(text, color, size) {
  const t = tex(512, 96, (g, w, h) => { g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,0.8)'; g.strokeText(text, w / 2, h / 2); g.fillStyle = color || '#fff'; g.fillText(text, w / 2, h / 2); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, fog: false }));
  s.scale.set(size * 5.3, size, 1);
  return s;
}
function buildCities() {
  const Wd = W();
  const stone = new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3e3f42, roughness: 0.7 });
  const hangarMat = new THREE.MeshStandardMaterial({ color: 0x6b7356, roughness: 0.8, metalness: 0.2, side: THREE.DoubleSide });
  const runwayMat = new THREE.MeshStandardMaterial({ map: tex(1024, 64, (g, w, h) => { g.fillStyle = '#2e2f32'; g.fillRect(0, 0, w, h); g.fillStyle = '#ececec'; for (let x = 60; x < w - 60; x += 48) g.fillRect(x, h / 2 - 1.5, 26, 3); g.fillRect(0, 2, w, 2); g.fillRect(0, h - 4, w, 2); for (let k = 0; k < 8; k++) { g.fillRect(6, 6 + k * 7, 34, 4); g.fillRect(w - 40, 6 + k * 7, 34, 4); } }), roughness: 0.85 });
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x8a8a8a, roughness: 0.9 }), glassMat = new THREE.MeshStandardMaterial({ color: 0x223344, roughness: 0.2, metalness: 0.6 });
  for (const c of Wd.cities) {
    const T = Wd.T, L = 20 * T, cx = c.runway.x + L / 2 - T / 2;
    const m = new THREE.Mesh(new THREE.BoxGeometry(L, 0.3, 2 * T), runwayMat);
    m.position.set(cx, c.elev + 0.12, c.runway.y); m.receiveShadow = true;
    const tw = new THREE.Mesh(new THREE.BoxGeometry(6, 24, 6), towerMat); tw.position.set(cx, c.elev + 12, c.runway.y - 2.4 * T); tw.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 10), glassMat); cab.position.set(cx, c.elev + 26, c.runway.y - 2.4 * T);
    world.cityGroup.add(m, tw, cab);
    if (c.pier) {
      const dx = c.pier.wx - c.pier.x, dy = c.pier.wy - c.pier.y, len = Math.hypot(dx, dy) + 80, a = Math.atan2(dy, dx);
      const dock = new THREE.Mesh(new THREE.BoxGeometry(len, 2, 14), mat('#8a7f6e', { roughness: 0.95 }));
      dock.position.set(c.pier.x + Math.cos(a) * len / 2, 1.2, c.pier.y + Math.sin(a) * len / 2); dock.rotation.y = -a; dock.castShadow = dock.receiveShadow = true;
      const sign = textSprite('⚓ ' + c.name + ' 항', '#9fe0ff', 8); sign.position.set(c.port.x, 30, c.port.y);
      world.cityGroup.add(dock, sign);
    }
  }
  for (const c of Wd.cities) {
    const gz = c.elev;
    // 정부 청사
    const hq = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(46, 16, 34), stone); body.position.y = 8; body.castShadow = body.receiveShadow = true;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5c7f8a, metalness: 0.5, roughness: 0.4 })); dome.position.y = 16;
    hq.add(body, dome);
    for (let k = 0; k < 6; k++) { const col = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 12, 10), stone); col.position.set(-15 + k * 6, 6, 19); col.castShadow = true; hq.add(col); }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 18, 6), dark); pole.position.set(0, 9, 30); hq.add(pole);
    const flagMat = new THREE.MeshStandardMaterial({ color: 0x999999, side: THREE.DoubleSide });
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(6, 4, 8, 1), flagMat); flag.position.set(3, 16, 30); hq.add(flag);
    hq.position.set(c.hq.x, gz, c.hq.y - 8);
    (world.hqs = world.hqs || {})[c.id] = hq;
    world.flags.push({ c, mat: flagMat, flag, hqOf: c.id });
    const name = textSprite(c.name, '#ffffff', 10); name.position.set(c.hq.x, gz + 40, c.hq.y);
    // 병기창 (격납고)
    const hg = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 50, 20, 1, true, 0, Math.PI), hangarMat);
    hg.rotation.z = Math.PI / 2; hg.rotation.y = Math.PI / 2; hg.position.set(c.armory.x, gz, c.armory.y - 25); hg.castShadow = true;
    const sign1 = textSprite('군 병기창', '#ffe066', 5); sign1.position.set(c.armory.x, gz + 24, c.armory.y);
    // 암시장
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(8, 4, 8), new THREE.MeshStandardMaterial({ color: 0x6b3b22 })); kiosk.position.set(c.shop.x, gz + 2, c.shop.y); kiosk.castShadow = true;
    const sign2 = textSprite('$ 암시장', '#ffd36b', 3); sign2.position.set(c.shop.x, gz + 8, c.shop.y);
    world.cityGroup.add(hq, name, hg, sign1, kiosk, sign2);
  }
  scene.add(world.cityGroup);
}
// ============================================================ 기지 외관
world.bases = new Map();
function mkBase(n, b) {
  const g = new THREE.Group(), T0 = G.BASE_TYPES[b.type], nc = new THREE.Color(n.color);
  const conc = mat('#9a978e', { roughness: 0.9 }), dark = mat('#4a4d52', { metalness: 0.4, roughness: 0.6 }), white = mat('#eef1f4', { roughness: 0.5 }), glassM = mat('#2a4a66', { metalness: 0.7, roughness: 0.15 }), accent = mat(nc.getStyle(), { roughness: 0.6 });
  const glow = new THREE.MeshBasicMaterial({ color: 0x66ccff });
  const add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const R = T0.R;
  if (b.type === 'fort') {
    for (const [x, z, w, d] of [[0, -R - 20, R * 2 + 40, 6], [0, R + 20, R * 2 + 40, 6], [-R - 20, 0, 6, R * 2 + 40], [R + 20, 0, 6, R * 2 + 40]]) { const wall = add(box(w, 12, d, conc), x, 6, z); if (z === R + 20) { wall.scale.x = 0.42; wall.position.x = -R * 0.6; const w2 = wall.clone(); w2.position.x = R * 0.6; g.add(w2); const gate = add(box(R * 0.5, 4, 8, dark), 0, 12, R + 20); void gate; } }
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { add(cyl(9, 11, 22, conc, 10), x * (R + 20), 11, z * (R + 20)); add(cyl(10, 10, 3, dark, 10), x * (R + 20), 23, z * (R + 20)); }
    add(box(50, 16, 34, conc), 0, 8, -20); add(box(52, 2, 36, dark), 0, 17, -20); add(box(18, 10, 18, accent), 0, 23, -20);
    add(box(40, 7, 14, mat('#7a7462')), -50, 3.5, 40); add(box(40, 7, 14, mat('#7a7462')), 50, 3.5, 40);
    const pole = add(cyl(0.4, 0.4, 30, dark), 0, 33, -20); void pole; add(box(0.2, 6, 10, accent), 0, 44, -15);
    add(box(10, 0.4, 5, glow), 0, 1, R + 24);
  } else if (b.type === 'lab') {
    add(cyl(24, 26, 12, white, 24), 0, 6, 0);
    const dome = add(new THREE.Mesh(new THREE.SphereGeometry(22, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), glassM), 0, 12, 0); void dome;
    add(box(40, 10, 18, white), 34, 5, 0); add(box(41, 2, 19, glassM), 34, 8, 0);
    add(cyl(0.8, 1, 18, dark), -30, 9, 20); const dish = add(new THREE.Mesh(new THREE.SphereGeometry(8, 16, 8, 0, Math.PI * 2, 0, 1.0), white), -30, 20, 20); dish.rotation.x = -0.7;
    add(new THREE.Mesh(new THREE.TorusGeometry(26, 0.6, 6, 40), glow), 0, 12.3, 0).rotation.x = Math.PI / 2;
  } else if (b.type === 'bank') {
    add(box(30, 70, 30, glassM), 0, 35, 0); for (let k = 0; k < 7; k++) add(box(31, 0.8, 31, white), 0, 6 + k * 10, 0);
    add(new THREE.Mesh(new THREE.ConeGeometry(18, 16, 4), mat('#d8b04a', { metalness: 0.8, roughness: 0.25 })), 0, 78, 0).rotation.y = Math.PI / 4;
    add(box(44, 10, 40, white), 0, 5, 0); for (let k = 0; k < 6; k++) add(cyl(1, 1, 10, white, 10), -15 + k * 6, 5, 21);
  } else if (b.type === 'factory') {
    for (let k = 0; k < 3; k++) { add(box(70, 12, 20, mat('#8a8070')), 0, 6, -30 + k * 24); for (let j = 0; j < 6; j++) { const t = add(box(10, 5, 20, mat('#6a6458')), -30 + j * 12, 14, -30 + k * 24); t.rotation.z = 0.5; } }
    for (const x of [-38, 38]) add(cyl(3, 4, 40, mat('#7a4a3a'), 10), x, 20, 34);
    g.userData.smoke = [[-38, 42, 34], [38, 42, 34]];
  } else if (b.type === 'naval') {
    add(box(90, 18, 50, conc), 0, 7, 0);
    for (let k = 0; k < 3; k++) add(box(20, 14, 52, mat('#202326')), -28 + k * 28, 6, 1);
    add(box(140, 3, 10, conc), 0, 1.5, -40); add(box(140, 3, 10, conc), 0, 1.5, 40);
    const crane = add(box(2, 40, 2, mat('#d8b040')), 55, 20, -40); void crane; add(box(30, 2, 2, mat('#d8b040')), 45, 40, -40);
    for (let k = 0; k < 2; k++) { const s0 = mkVehicle('sub', b.fac, 0); s0.position.set(-20 + k * 40, 0, 60); g.add(s0); }
  } else if (b.type === 'fleet') {
    for (const [x, z] of [[-140, -90], [140, -90], [0, 120]]) { add(cyl(70, 74, 4, conc, 32), x, 2, z); add(new THREE.Mesh(new THREE.TorusGeometry(66, 1.5, 6, 48), glow), x, 4.2, z).rotation.x = Math.PI / 2; }
    add(box(30, 90, 30, dark), 0, 45, -40); add(box(40, 10, 40, glassM), 0, 92, -40);
    add(cyl(4, 8, 260, mat('#5d6676', { metalness: 0.6 }), 12), 220, 130, 180); add(new THREE.Mesh(new THREE.TorusGeometry(30, 3, 8, 32), glow), 220, 255, 180).rotation.x = Math.PI / 2;
    const c1 = mkVehicle('gravcruiser', b.fac, 0); c1.position.set(-140, 40, -90); g.add(c1);
    const c2 = mkVehicle('gravfrigate', b.fac, 0); c2.position.set(140, 30, -90); c2.rotation.y = 1; g.add(c2);
  }
  const lbl = textSprite((b.secret ? '🕵 ' : T0.icon + ' ') + b.name, b.secret ? '#c0a0ff' : '#ffe08a', 7); lbl.position.y = b.type === 'fleet' ? 120 : 60; g.add(lbl);
  return g;
}
function updateBases() {
  if (!G.S || !G.S.nations) return;
  const cam = camera.position, seen = new Set(), myN = G.S.player ? G.S.player.nation : -1;
  for (const n of G.S.nations) {
    if (n.dead || !n.bases) continue;
    for (const b of n.bases) {
      if (b.down || Math.abs(b.x - cam.x) > 6000 || Math.abs(b.y - cam.z) > 6000) continue;
      if (b.secret && n.id !== myN && !(myN >= 0 && G.Sim.allied(n.id, myN))) continue;
      const key = b.id + ':' + b.type + ':' + (b.secret ? 1 : 0) + ':' + n.id; seen.add(key);
      if (!world.bases.has(key)) { b.fac = n.id; const g = mkBase(n, b); const T0 = G.BASE_TYPES[b.type]; g.position.set(b.x, T0.water ? 0 : W().surface(b.x, b.y), b.y); scene.add(g); world.bases.set(key, g); }
      const g = world.bases.get(key);
      if (g.userData.smoke && Math.random() < 0.1) for (const [sx, sy, sz] of g.userData.smoke) puff(b.x + sx, b.y + sz, g.position.y + sy, { color: 0x6a6a6a, op: 0.5, size: 6, life: 6, grow: 2, vz: 4 });
    }
  }
  for (const [key, g] of world.bases) if (!seen.has(key)) { scene.remove(g); world.bases.delete(key); }
}
// ============================================================ 실내
const ROOM_PTS = {
  fort: (w, d) => [['warmech', -w / 2 + 8, -d / 2 + 5, '🦂 워 메카 격납고'], ['weapons', w / 2 - 6, -d / 2 + 5, '🔫 무기고'], ['heal', w / 2 - 6, d / 2 - 5, '🩺 의무실'], ['secret', -w / 2 + 8, d / 2 - 5, '🕵 비밀 기지 설정']],
  lab: (w, d) => [['ui:tech', 0, 0, '🔬 연구 콘솔 (테크트리)'], ['secret', -w / 2 + 8, d / 2 - 5, '🕵 비밀 기지 설정']],
  bank: (w, d) => [['ui:nation', w / 2 - 5, 0, '💰 국고 금고 (국가 현황)'], ['secret', -w / 2 + 8, d / 2 - 5, '🕵 비밀 기지 설정']],
  factory: (w, d) => [['warmech', w / 2 - 8, d / 2 - 5, '🦂 워 메카 격납고'], ['ui:military', 0, 0, '🏭 생산 라인 (군수·생산)'], ['secret', -w / 2 + 8, d / 2 - 5, '🕵 비밀 기지 설정']],
  naval: (w, d) => [['launch', 0, 0, '⚓ 잠수함·함선 출항'], ['heal', w / 2 - 6, d / 2 - 5, '🩺 의무실'], ['secret', -w / 2 + 8, d / 2 - 5, '🕵 비밀 기지 설정']],
  fleet: (w, d) => [['recall', w / 2 - 12, 0, '🛸 모선 귀환'], ['fleetship', 0, 0, '🚀 반중력 함대 출격'], ['heal', w / 2 - 12, d / 2 - 10, '🩺 의무실'], ['secret', -w / 2 + 10, d / 2 - 8, '🕵 비밀 기지 설정']],
  hq: (w, d) => [['hq', w / 2 - 6, 0, '🏛 집무실·임무'], ['heal', w / 2 - 6, d / 2 - 5, '🩺 의무실']],
  seabase: (w, d) => [['heal', w / 2 - 6, d / 2 - 5, '🩺 의무실'], ['launch', 0, 0, '⚓ 잠수함 출항']],
  bld: () => [],
};
const roomView = { key: null, g: null };
function buildRoom(R) {
  const g = new THREE.Group(); g.position.set(R.x, R.z, R.y);
  const k = R.k, w = R.w, d = R.d, h = R.h;
  const wallC = { fort: '#7a7466', lab: '#e6ecf2', bank: '#3a3028', factory: '#6a6660', naval: '#5a6066', fleet: '#4a5260', hq: '#d8cfb8', seabase: '#5a7a88', bld: ['#d8d0c0', '#c8d4dc', '#e0c8b0', '#b8c0b0', '#d0c0d0'][R.v || 0] }[k];
  const floorC = { fort: '#4a4a44', lab: '#c8d0d8', bank: '#6a5030', factory: '#3a3a3a', naval: '#3a4048', fleet: '#3a404a', hq: '#7a2020', seabase: '#3a4a50', bld: ['#8a6a4a', '#9a9a9a', '#6a4a3a', '#7a7a6a', '#8a7a8a'][R.v || 0] }[k];
  const room = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: wallC, roughness: 0.8, side: THREE.BackSide, emissive: new THREE.Color(wallC).multiplyScalar(0.25) })); room.position.y = h / 2; g.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: floorC, roughness: 0.85 })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.02; g.add(floor);
  const lightM = new THREE.MeshBasicMaterial({ color: k === 'seabase' ? 0x9ff4ff : 0xfff6e0 });
  for (let i = 0; i < Math.max(2, Math.round(w / 15)); i++) { const l = box(Math.min(6, w * 0.08), 0.2, Math.min(3, d * 0.2), lightM); l.position.set(-w / 2 + (i + 0.5) * (w / Math.max(2, Math.round(w / 15))), h - 0.15, 0); g.add(l); }
  const add = (m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; };
  const dk = mat('#2a2e34', { metalness: 0.5 }), wood = mat('#6a4a2a'), scr = (c) => new THREE.MeshBasicMaterial({ color: c });
  add(box(0.2, 3, 2.6, mat('#3a2a1a')), -w / 2 + 0.15, 1.5, 0); // 출입문
  const lbl = (t, x, z, y0) => { const sp = textSprite(t, '#ffe08a', 2.6); sp.scale.multiplyScalar(0.6); sp.position.set(x, y0 || 3.2, z); g.add(sp); };
  lbl('🚪 [F] 나가기', -w / 2 + 2, 0);
  if (k === 'fort') {
    for (let i = 0; i < 6; i++) { add(box(2, 0.6, 1, wood), -w / 2 + 12 + i * 7, 0.4, -d / 2 + 2); add(box(2, 0.6, 1, wood), -w / 2 + 12 + i * 7, 1.6, -d / 2 + 2); }
    for (let i = 0; i < 5; i++) { const r = add(box(0.3, 2.5, 3, dk), w / 2 - 3, 1.25, -d / 2 + 4 + i * 3.5); for (let j = 0; j < 3; j++) add(box(0.15, 1.2, 0.12, mat('#1a1a1a')), w / 2 - 3.3, 1.4, -d / 2 + 3 + i * 3.5 + j); void r; }
    add(box(8, 1, 5, wood), 0, 0.5, 0); add(box(7, 0.05, 4, mat('#6a8a5a')), 0, 1.05, 0);
    for (let i = 0; i < 3; i++) add(box(2, 0.8, 1, mat('#e8e8e8')), w / 2 - 8 - i * 3, 0.4, d / 2 - 3);
  } else if (k === 'lab' || k === 'hq' || k === 'bank') {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { add(box(3, 0.9, 1.4, k === 'lab' ? mat('#dfe6ec') : wood), -w / 2 + 12 + i * 7, 0.45, (j ? 1 : -1) * d * 0.25); add(box(0.08, 0.9, 1.2, scr(k === 'lab' ? 0x5fd0ff : 0x7fffb0)), -w / 2 + 12 + i * 7 + 0.6, 1.4, (j ? 1 : -1) * d * 0.25); }
    if (k === 'lab') { add(cyl(1.5, 1.5, 6, new THREE.MeshStandardMaterial({ color: 0x9fe0ff, transparent: true, opacity: 0.5 })), 0, 3, 0); add(new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.15, 8, 30), scr(0x5fd0ff)), 0, 3, 0); }
    if (k === 'hq') { add(box(6, 1, 3, wood), w / 2 - 6, 0.5, 0); const fl = add(box(0.1, 4, 2.4, mat(G.S.nations[G.S.player.nation] ? G.S.nations[G.S.player.nation].color : '#888')), w / 2 - 0.3, 4, 0); void fl; add(box(0.1, 3, 8, scr(0x2a4a6a)), w / 2 - 0.2, 4, -6); }
    if (k === 'bank') { const vault = add(cyl(3, 3, 0.8, mat('#8a8a8a', { metalness: 0.9, roughness: 0.2 }), 24), w / 2 - 0.5, 3, 0); vault.rotation.z = Math.PI / 2; for (let i = 0; i < 8; i++) add(box(1, 0.4, 0.5, mat('#d8b04a', { metalness: 0.8 })), w / 2 - 4, 0.2 + Math.floor(i / 4) * 0.4, -2 + (i % 4)); }
  } else if (k === 'factory') {
    for (let i = 0; i < 3; i++) { add(box(w * 0.7, 0.8, 2.5, dk), 0, 0.4, -d / 3 + i * (d / 3)); for (let j = 0; j < 6; j++) { const arm = add(box(0.4, 3, 0.4, mat('#e0a020')), -w * 0.3 + j * (w * 0.12), 1.8, -d / 3 + i * (d / 3) - 1.8); arm.rotation.z = 0.4; } for (let j = 0; j < 4; j++) add(box(4, 1.6, 2, mat('#5b6246')), -w * 0.25 + j * 10, 1.6, -d / 3 + i * (d / 3)); }
  } else if (k === 'naval' || k === 'seabase') {
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.6, d * 0.5), new THREE.MeshStandardMaterial({ color: 0x1b4866, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.9 })); pool.rotation.x = -Math.PI / 2; pool.position.y = 0.05; g.add(pool);
    const sub = mkVehicle(k === 'naval' ? 'ssn' : 'deepsub', G.S.player.nation, 0); sub.scale.setScalar(k === 'naval' ? 0.6 : 0.5); sub.position.set(0, 1, 0); g.add(sub);
    if (k === 'seabase') for (let i = 0; i < 4; i++) { const win = new THREE.Mesh(new THREE.CircleGeometry(3, 20), new THREE.MeshBasicMaterial({ color: 0x0a3a5a })); win.position.set(-w / 4 + i * (w / 6), h / 2, -d / 2 + 0.2); g.add(win); }
  } else if (k === 'fleet') {
    for (const [vt, x, z, y, s0] of [['gravcruiser', -40, -40, 20, 0.6], ['gravdestroyer', 60, -45, 15, 0.7], ['gravfrigate', -60, 45, 12, 0.8], ['gravcorvette', 40, 50, 9, 1], ['gravint', 0, 0, 2, 1]]) { const m0 = mkVehicle(vt, G.S.player.nation, 0); m0.scale.setScalar(s0); m0.position.set(x, y, z); g.add(m0); }
    for (let i = 0; i < 4; i++) { const ring = new THREE.Mesh(new THREE.RingGeometry(14, 16, 40), new THREE.MeshBasicMaterial({ color: 0x55ccff, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(-90 + i * 60, 0.1, 0); g.add(ring); }
    add(box(4, 3, 8, dk), w / 2 - 12, 1.5, 0); add(box(0.2, 8, 30, scr(0x2a6a9a)), w / 2 - 0.3, 12, 0);
  } else if (k === 'bld') {
    const v = R.v || 0;
    if (v === 0 || v === 3) { for (let i = 0; i < 4; i++) { add(box(2.4, 0.75, 1.2, wood), -8 + i * 5, 0.38, -4); add(box(0.06, 0.5, 0.8, scr(0x7fc0ff)), -8 + i * 5 + 0.5, 1.0, -4); } add(box(4, 1, 1, wood), 8, 0.5, 6); }
    else if (v === 1) { add(box(4, 0.6, 2, mat('#6a4a6a')), -6, 0.3, -6); add(box(2.2, 0.5, 1.4, wood), 0, 0.25, 0); add(box(3, 1.5, 0.3, scr(0x1a1a2a)), 10, 1.4, -10); add(box(3, 0.6, 2, mat('#d8d8e8')), 8, 0.3, 6); }
    else if (v === 2) { add(box(12, 1.1, 1.2, wood), 0, 0.55, -6); for (let i = 0; i < 6; i++) add(box(0.4, 0.9, 0.4, mat('#4a2a1a')), -5 + i * 2, 0.45, -4.5); for (let i = 0; i < 8; i++) add(box(0.15, 0.35, 0.15, mat(['#3a8a3a', '#8a3a3a', '#d8c060'][i % 3])), -5 + i * 1.3, 1.9, -7.5); }
    else { for (let i = 0; i < 3; i++) add(box(1.6, 1.8, 6, mat('#c0b090')), -8 + i * 6, 0.9, -5); add(box(1.4, 1, 1.4, mat('#e0e0e0')), 9, 0.5, 6); }
  }
  for (const [key, x, z, label] of (ROOM_PTS[k] || (() => []))(w, d)) { if (key === 'secret' && !R.own) continue; lbl('[F] ' + label, x, z); const pad = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.5, 24), new THREE.MeshBasicMaterial({ color: 0xffe08a, side: THREE.DoubleSide })); pad.rotation.x = -Math.PI / 2; pad.position.set(x, 0.06, z); g.add(pad); }
  const nm = textSprite(R.name, '#ffffff', 3.4); nm.scale.multiplyScalar(0.7); nm.position.set(0, h - 1.5, 0); g.add(nm);
  return g;
}
function roomTick() {
  const me = C.me, R = me && me.room;
  const key = R ? R.key : null;
  if (roomView.key !== key) {
    if (roomView.g) { scene.remove(roomView.g); disposeGroup(roomView.g); roomView.g = null; }
    roomView.key = key;
    if (R) { roomView.g = buildRoom(R); scene.add(roomView.g); }
  }
}
function roomPoint() {
  const me = C.me, R = me && me.room; if (!R) return null;
  const lx = me.x - R.x, ly = me.y - R.y;
  if (lx < -R.w / 2 + 5 && Math.abs(ly) < 4) return ['exit', '나가기'];
  let best = null, bd = 4;
  for (const [key, x, z, label] of (ROOM_PTS[R.k] || (() => []))(R.w, R.d)) { if (key === 'secret' && !R.own) continue; const dd = Math.hypot(lx - x, ly - z); if (dd < bd) { bd = dd; best = [key, label]; } }
  return best;
}
C.roomPoint = roomPoint;
// ============================================================ 도시 동적 시설: 교통(버스·지하철·철도) · 수도 정부 본부
world.dyn = {};
function mkBusStop() {
  const g = new THREE.Group(), post = mat('#3a3f45', { metalness: 0.6 }), glassM = new THREE.MeshStandardMaterial({ color: 0x9fc8e0, transparent: true, opacity: 0.35, roughness: 0.1 });
  const roof = box(8, 0.25, 2.4, mat('#2f7bd8')); roof.position.y = 2.7; g.add(roof);
  const back = new THREE.Mesh(new THREE.BoxGeometry(8, 2.2, 0.08), glassM); back.position.set(0, 1.4, -1.1); g.add(back);
  for (const x of [-3.9, 3.9]) { const p0 = box(0.15, 2.7, 0.15, post); p0.position.set(x, 1.35, -1.1); g.add(p0); }
  const bench = box(5, 0.15, 0.6, mat('#7a5a3a')); bench.position.set(0, 0.5, -0.7); g.add(bench);
  const sp = box(0.12, 3.5, 0.12, post); sp.position.set(4.6, 1.75, 0.8); g.add(sp);
  const sg = textSprite('🚌 버스 정류장', '#ffffff', 2.2); sg.position.set(0, 4.2, 0); g.add(sg);
  return g;
}
function mkMetro() {
  const g = new THREE.Group(), wall = mat('#c8ccd2', { roughness: 0.6 }), dark = mat('#1c2026');
  const pit = box(10, 0.1, 5, dark); pit.position.y = 0.06; g.add(pit);
  for (let k = 0; k < 6; k++) { const st = box(1.4, 0.12, 4.6, mat('#555b63')); st.position.set(-4 + k * 1.5, 0.08 - k * 0.0, 0); g.add(st); }
  for (const z of [-2.6, 2.6]) { const w0 = box(10.4, 1.1, 0.3, wall); w0.position.set(0, 0.55, z); g.add(w0); }
  const bw = box(0.3, 1.1, 5.5, wall); bw.position.set(-5.1, 0.55, 0); g.add(bw);
  const can = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.15, 5.8), new THREE.MeshStandardMaterial({ color: 0x88c0e8, transparent: true, opacity: 0.45 })); can.position.y = 3.2; g.add(can);
  for (const [x, z] of [[-5, -2.7], [-5, 2.7], [5, -2.7], [5, 2.7]]) { const p0 = box(0.18, 3.2, 0.18, mat('#3a3f45', { metalness: 0.6 })); p0.position.set(x, 1.6, z); g.add(p0); }
  const pole = box(0.2, 4.2, 0.2, dark); pole.position.set(5.8, 2.1, 3.2); g.add(pole);
  const sign = new THREE.Mesh(new THREE.CircleGeometry(0.9, 24), new THREE.MeshBasicMaterial({ color: 0x1f6fd0, side: THREE.DoubleSide })); sign.position.set(5.8, 4.6, 3.2); g.add(sign);
  const sg = textSprite('🚇 지하철역', '#9fd0ff', 2.4); sg.position.set(0, 5.4, 0); g.add(sg);
  return g;
}
function mkRailStation(c, tier) {
  const g = new THREE.Group(), stone2 = mat(tier >= 2 ? '#e6edf4' : '#c9b9a0', { roughness: 0.6, metalness: tier >= 2 ? 0.3 : 0 }), roofM = mat(tier >= 2 ? '#8fb8d8' : '#6a4a3a', { metalness: 0.3, roughness: 0.5 });
  const body = box(42, 10, 18, stone2); body.position.y = 5; g.add(body);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, 42, 20, 1, false, 0, Math.PI), roofM); roof.rotation.z = Math.PI / 2; roof.rotation.y = Math.PI / 2; roof.position.y = 10; g.add(roof);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: 0xfff8e0 })); clock.position.set(0, 14, 9.6); g.add(clock);
  for (let k = 0; k < 5; k++) { const d0 = box(3, 4.5, 0.2, mat('#2a3a4a', { metalness: 0.5 })); d0.position.set(-12 + k * 6, 2.25, 9.05); g.add(d0); }
  const plat = box(70, 1, 6, mat('#8a8a8a')); plat.position.set(0, 0.5, -13); g.add(plat);
  for (const z of [-18, -20]) { const rail = box(90, 0.25, 0.25, mat('#5a5a5a', { metalness: 0.8 })); rail.position.set(0, 0.2, z); g.add(rail); }
  const tc = tier >= 3 ? '#f0f4f8' : tier >= 2 ? '#dfe8f0' : tier >= 1 ? '#f2f2f2' : '#2f5f3f';
  for (let k = 0; k < 4; k++) { const car = box(16, 3.6, 3.2, mat(tc, { metalness: 0.4, roughness: 0.35 })); car.position.set(-26 + k * 17, 2.4, -19); g.add(car); const st = box(15.6, 0.5, 3.25, new THREE.MeshBasicMaterial({ color: tier >= 1 ? 0x2a7bd8 : 0xd8b040 })); st.position.set(-26 + k * 17, 2.6, -19); g.add(st); }
  if (tier >= 1) { const nose = new THREE.Mesh(new THREE.ConeGeometry(1.7, 6, 12), mat(tc, { metalness: 0.4 })); nose.rotation.z = -Math.PI / 2; nose.position.set(-26 + 3 * 17 + 11, 2.4, -19); g.add(nose); }
  const names = ['🚆 ' + c.name + '역', '🚄 ' + c.name + ' 고속철도역', '🚝 ' + c.name + ' 자기부상역', '🛸 ' + c.name + ' 튜브역'];
  const sg = textSprite(names[tier], '#ffffff', 4); sg.position.set(0, 22, 0); g.add(sg);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function mkGovHQ(c, n) {
  const g = new THREE.Group(), white = mat('#f1ece0', { roughness: 0.6 }), gold = mat('#d8b04a', { metalness: 0.7, roughness: 0.3 }), red = mat('#8a1a1a', { roughness: 0.9 });
  const steps = box(60, 2.4, 14, white); steps.position.set(0, 1.2, 26); g.add(steps);
  const body = box(66, 22, 46, white); body.position.y = 11; g.add(body);
  for (const x of [-44, 44]) { const wing = box(22, 16, 36, white); wing.position.set(x, 8, 4); g.add(wing); }
  const drum = cyl(16, 16, 10, white, 32); drum.position.y = 27; g.add(drum);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(16, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), gold); dome.position.y = 32; g.add(dome);
  const lantern = cyl(2, 2, 6, white); lantern.position.y = 50; g.add(lantern);
  const top = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8), gold); top.position.y = 54; g.add(top);
  for (let k = 0; k < 10; k++) { const col = cyl(1.2, 1.3, 18, white, 12); col.position.set(-27 + k * 6, 11.4, 24.5); g.add(col); }
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0, 1, 1, 3), white); ped.scale.set(34, 7, 3); ped.rotation.x = Math.PI / 2; ped.rotation.y = 0; ped.position.set(0, 24, 25); g.add(ped);
  const carpet = box(6, 0.06, 60, red); carpet.position.set(0, 0.05, 55); g.add(carpet);
  const ftn = cyl(9, 10, 1.2, white, 24); ftn.position.set(0, 0.6, 80); g.add(ftn);
  const water = new THREE.Mesh(new THREE.CircleGeometry(8.4, 24), new THREE.MeshStandardMaterial({ color: 0x4aa8d8, roughness: 0.1, metalness: 0.3 })); water.rotation.x = -Math.PI / 2; water.position.set(0, 1.21, 80); g.add(water);
  const jet = cyl(0.4, 0.8, 6, new THREE.MeshStandardMaterial({ color: 0xcfefff, transparent: true, opacity: 0.6 })); jet.position.set(0, 4, 80); g.add(jet);
  const flags = [];
  for (const x of [-30, 30]) {
    const pole = cyl(0.25, 0.25, 26, mat('#3e3f42')); pole.position.set(x, 13, 46); g.add(pole);
    const fm = new THREE.MeshStandardMaterial({ color: 0x999999, side: THREE.DoubleSide }), fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 5, 8, 1), fm); fl.position.set(x + 4, 23, 46); g.add(fl);
    flags.push({ c, mat: fm, flag: fl, dyn: c.id });
  }
  const sg = textSprite('🏛 ' + n.name + ' 정부 본부', '#ffe08a', 7); sg.position.set(0, 64, 0); g.add(sg);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, flags };
}
function updateCityDyn() {
  const Wd = W(), cam = camera.position;
  for (const c of Wd.cities) {
    if (Math.abs(c.px - cam.x) > 5000 || Math.abs(c.py - cam.z) > 5000) continue;
    const pr = G.S.provinces[c.id], n = pr.owner >= 0 ? G.S.nations[pr.owner] : null;
    const cap = !!(n && n.capital === c.id), tier = n ? (n.techs.trn_hyperloop ? 3 : n.techs.trn_maglev ? 2 : n.techs.trn_hsr ? 1 : 0) : 0;
    const sig = [n ? n.id : -1, cap, n && n.techs.trn_bus ? 1 : 0, n && n.techs.trn_subway ? 1 : 0, n && n.techs.trn_rail ? 1 + tier : 0].join(',');
    let D = world.dyn[c.id];
    if (D && D.sig === sig) continue;
    if (D) { world.cityGroup.remove(D.g); disposeGroup(D.g); world.flags = world.flags.filter((f) => f.dyn !== c.id); }
    D = world.dyn[c.id] = { sig, g: new THREE.Group() };
    const gz = c.elev;
    if (n && n.techs.trn_bus) { const b = mkBusStop(); b.position.set(c.stations.bus.x + 6, gz, c.stations.bus.y); b.rotation.y = -Math.PI / 2; D.g.add(b); }
    if (n && n.techs.trn_subway) { const m0 = mkMetro(); m0.position.set(c.stations.metro.x, gz, c.stations.metro.y); D.g.add(m0); }
    if (n && n.techs.trn_rail) { const r0 = mkRailStation(c, tier); r0.position.set(c.stations.rail.x, gz, c.stations.rail.y + 4); D.g.add(r0); }
    const hq0 = world.hqs && world.hqs[c.id];
    if (hq0) hq0.visible = !cap;
    if (cap) { const H0 = mkGovHQ(c, n); H0.g.position.set(c.hq.x, gz, c.hq.y - 30); D.g.add(H0.g); world.flags.push(...H0.flags); }
    world.cityGroup.add(D.g);
  }
}
// ============================================================ 기지 방어막 돔
const domeObjs = new Map();
function updateDomes() {
  if (!G.S || !G.S.nations) return;
  const Wd = W(), cam = camera.position, seen = new Set();
  for (const n of G.S.nations) {
    if (n.dead || !n.domes) continue;
    const tier0 = G.Sim.domeTier(n);
    for (const pid in n.domes) {
      let c, tier = tier0;
      if (pid[0] === 'b') { const b = (n.bases || []).find((q) => 'b' + q.id === pid); if (!b || b.down || !(n.domes[pid] > 0)) continue; if (b.secret && n.id !== (G.S.player ? G.S.player.nation : -1)) continue; tier = n.techs.bas_pro3 ? 7 : n.techs.bas_pro2 ? 5 : 3; c = { px: b.x, py: b.y, elev: G.BASE_TYPES[b.type].water ? 0 : Wd.surface(b.x, b.y), rr: (G.BASE_TYPES[b.type].R + 60) / Wd.T - 140 / Wd.T }; }
      else { if (tier < 3 || !(n.domes[pid] > 0) || !G.S.provinces[pid] || G.S.provinces[pid].owner !== n.id) continue; c = Wd.cities[pid]; }
      if (Math.abs(c.px - cam.x) > 9000 || Math.abs(c.py - cam.z) > 9000) continue;
      const key = pid + ':' + tier; seen.add(key);
      if (!domeObjs.has(key)) {
        const R = c.rr * Wd.T + 140, col = SHIELD_COL[tier];
        const g = new THREE.Group(); g.position.set(c.px, c.elev, c.py);
        const sh = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.08, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
        const wire = new THREE.Mesh(new THREE.SphereGeometry(R * 1.001, tier >= 6 ? 24 : 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, wireframe: true, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
        const base = new THREE.Mesh(new THREE.TorusGeometry(R, 4, 6, 64), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })); base.rotation.x = Math.PI / 2; base.position.y = 2;
        g.add(sh, wire, base); g.userData = { sh, wire };
        scene.add(g); domeObjs.set(key, g);
      }
      const g = domeObjs.get(key), hp = Math.min(1, n.domes[pid] / (pid[0] === 'b' ? (tier === 3 ? 8000 : tier === 5 ? 30000 : 60000) : 15000 * Math.max(1, tier - 2)));
      g.userData.sh.material.opacity = 0.05 + 0.05 * hp + Math.sin(performance.now() / 700) * 0.015; g.userData.wire.rotation.y += 0.0008;
    }
  }
  for (const [key, g] of domeObjs) if (!seen.has(key)) { scene.remove(g); g.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); }); domeObjs.delete(key); }
}
function updateFlags() {
  updateDomes();
  updateBases();
  if (G.S && G.S.provinces) updateCityDyn();
  for (const f of world.flags) {
    const o = G.S.provinces[f.c.id].owner;
    f.mat.color.set(o >= 0 ? G.S.nations[o].color : '#999999');
    const p = f.flag.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 3; p.setZ(i, Math.sin(x * 0.9 + performance.now() / 300) * 0.25 * (x / 6)); }
    p.needsUpdate = true;
  }
}

// ============================================================ 모델
const mats = {};
const mat = (c, o) => { const k = c + JSON.stringify(o || {}); return mats[k] || (mats[k] = new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7 }, o || {}))); };
const box = (w, h, d, m) => { const x = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); x.castShadow = true; return x; };
const cyl = (r1, r2, h, m, seg) => { const x = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg || 10), m); x.castShadow = true; return x; };
const natColor = (fac) => (fac >= 0 && G.S && G.S.nations[fac] ? G.S.nations[fac].color : '#7a7a7a');
const CIV = ['#d8c3a5', '#8e8d8a', '#e98074', '#e85a4f', '#7395ae', '#557a95', '#b1a296', '#c5cbe3'];
const CARS = ['#a31d1d', '#1f4e8c', '#d4b106', '#e6e6e6', '#22272e', '#0f7a6a', '#6a2f8a', '#c45a10'];
const WLEN = [0.35, 0.9, 1.1, 0.6, 0.85, 1.0, 1.3, 1.0, 0.9, 1.4, 1.1];

const humanEra = (role, fac) => (role === 1 || role === 3 || fac === -7 || !(fac >= 0) || !G.S || !G.S.nations[fac] ? -1 : G.era(G.S.nations[fac]));
function mkHuman(role, fac, colorIdx) {
  const g = new THREE.Group(), era = humanEra(role, fac), alien = fac === -7;
  const nc = new THREE.Color(natColor(fac));
  const uni = alien ? '#3a2f4a' : role === 1 ? CIV[colorIdx % 8] : role === 3 ? '#2b2b2b'
    : era <= 0 ? nc.clone().lerp(new THREE.Color('#5a5a3a'), 0.6).getStyle()
    : era === 1 ? nc.clone().lerp(new THREE.Color('#4a5a3a'), 0.55).getStyle()
    : era === 2 ? nc.clone().lerp(new THREE.Color('#2c3036'), 0.7).getStyle()
    : nc.clone().lerp(new THREE.Color('#dfe6ee'), 0.65).getStyle();
  const m = mat(uni, era === 3 ? { metalness: 0.5, roughness: 0.3 } : era === 2 ? { roughness: 0.5, metalness: 0.2 } : undefined);
  const bulk = era === 3 ? 1.22 : era === 2 ? 1.08 : 1;
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24 * bulk, 0.55, 4, 8), m); torso.position.y = 1.15; torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), mat(alien ? '#7fd8a0' : '#d9b38c')); head.position.y = 1.67; head.castShadow = true;
  g.add(torso, head);
  const glowC = era === 3 ? 0x55e6ff : 0x55ff99;
  if (alien || era === 3) {
    const hm = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 8), m); hm.position.y = 1.68; g.add(hm);
    const visor = box(0.06, 0.07, 0.26, new THREE.MeshBasicMaterial({ color: glowC })); visor.position.set(0.16, 1.69, 0); g.add(visor);
    const core = box(0.05, 0.12, 0.12, new THREE.MeshBasicMaterial({ color: glowC })); core.position.set(0.27, 1.25, 0); g.add(core);
    for (const z of [-0.3, 0.3]) { const sh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), m); sh.position.set(0, 1.42, z); sh.scale.set(1, 0.7, 1); g.add(sh); }
    if (!alien && G.S.nations[fac] && G.S.nations[fac].techs.fut_gravpack) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 20), new THREE.MeshBasicMaterial({ color: 0x66ccff })); ring.position.set(-0.3, 1.25, 0); ring.rotation.y = Math.PI / 2; g.add(ring); }
  } else if (role !== 1) {
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(role === 3 ? '#111' : era === 2 ? '#22262b' : era === 0 ? '#4a4a32' : '#3a4630')); helmet.position.y = 1.7; g.add(helmet);
    if (era >= 1) { const vest = box(0.36, 0.42, 0.5, mat(era === 2 ? '#1b1e22' : '#3d4532')); vest.position.y = 1.22; g.add(vest); }
    if (era === 2) { const vz = box(0.05, 0.06, 0.24, mat('#0b0d10', { metalness: 0.8, roughness: 0.1 })); vz.position.set(0.14, 1.69, 0); g.add(vz); for (const z of [-0.3, 0.3]) { const pad = box(0.2, 0.1, 0.16, mat('#1b1e22')); pad.position.set(0, 1.42, z); g.add(pad); } }
    if (era === 0) { const strap = box(0.42, 0.06, 0.06, mat('#5a4630')); strap.position.set(0, 1.2, 0); strap.rotation.x = 0.7; g.add(strap); }
  }
  const legM = mat(role === 1 ? '#2d3540' : alien ? '#2a2236' : era === 3 ? uni : era === 2 ? '#24282d' : era === 0 ? '#4a4632' : '#3b4230', era === 3 ? { metalness: 0.5, roughness: 0.3 } : undefined);
  const l1 = box(0.16, 0.8, 0.16, legM), l2 = box(0.16, 0.8, 0.16, legM);
  l1.geometry.translate(0, -0.4, 0); l1.position.set(0, 0.82, -0.12); l2.position.set(0, 0.82, 0.12);
  l2.geometry = l1.geometry;
  g.add(l1, l2);
  const arms = new THREE.Group(); arms.position.y = 1.35;
  const gun = box(1, 0.09, 0.08, mat('#1a1a1a', { metalness: 0.6 })); gun.position.x = 0.45;
  const arm = box(0.45, 0.1, 0.1, m); arm.position.set(0.2, -0.05, 0.12);
  arms.add(gun, arm);
  g.add(arms);
  const chute = new THREE.Mesh(new THREE.SphereGeometry(3.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2.4), mat('#d9d4c0', { side: THREE.DoubleSide }));
  chute.position.y = 6; chute.visible = false; g.add(chute);
  const shWrap = new THREE.Group(); shWrap.position.set(0.42, 1.15, -0.28); g.add(shWrap);
  g.userData = { legs: [l1, l2], arms, gun, chute, shWrap, shTier: -1 };
  return g;
}

// ============================================================ 모선 (외부 선체 + 내부 격납고·함교)
const MSI = { hall: [460, 220], stations: { pilot: [448, 0], beam: [436, -36], jugg: [436, 36], nuke: [420, -72], msl: [420, 72] }, pads: { fighter: [-240, -110], ship: [-240, 110], exit: [-440, 0], lift: [-410, 40], liftb: [390, 0] }, names: { pilot: '조종석', beam: '모선 에너지 캐논', jugg: '저거넛 캐논 발사기', nuke: '핵 발사기', msl: '일반 탄두 발사기', fighter: '전투기 발진 패드', ship: '함선 발진 패드', exit: '지상 강하 패드', lift: '함교 직행 리프트', liftb: '격납고 리프트' } };
const msScreen = { rt: null, cam: null, frame: 0 };
C.MSI = MSI;
function mkMothership(fac) {
  const d = G.VEHICLES.mothership, L = d.L, Wd = d.W, H = d.H, g = new THREE.Group(), u = { ship: true, grav: true, mother: true };
  const hullM = mat('#5d6676', { metalness: 0.55, roughness: 0.45, emissive: '#10151d' }), darkM = mat('#2d333d', { metalness: 0.6, roughness: 0.4, emissive: '#0a0d12' });
  const blue = new THREE.MeshBasicMaterial({ color: 0x5fc8ff }), white = new THREE.MeshBasicMaterial({ color: 0xdff4ff }), red = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
  // 선체: 거대한 화살촉형
  const sh = new THREE.Shape();
  sh.moveTo(L * 0.5, 0); sh.quadraticCurveTo(L * 0.2, Wd * 0.18, -L * 0.1, Wd * 0.5); sh.lineTo(-L * 0.5, Wd * 0.32); sh.quadraticCurveTo(-L * 0.36, 0, -L * 0.5, -Wd * 0.32); sh.lineTo(-L * 0.1, -Wd * 0.5); sh.quadraticCurveTo(L * 0.2, -Wd * 0.18, L * 0.5, 0);
  const hg = new THREE.ExtrudeGeometry(sh, { depth: 360, bevelEnabled: true, bevelSize: 140, bevelThickness: 120, bevelSegments: 2, curveSegments: 24 });
  hg.rotateX(-Math.PI / 2);
  const hull = new THREE.Mesh(hg, hullM); hull.position.y = -200; g.add(hull);
  // 상부 구조물
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), hullM); dome.scale.y = 0.35; dome.position.set(-L * 0.05, 260, 0); g.add(dome);
  const domeRing = new THREE.Mesh(new THREE.TorusGeometry(910, 14, 8, 96), blue); domeRing.rotation.x = Math.PI / 2; domeRing.position.set(-L * 0.05, 262, 0); g.add(domeRing);
  for (let k = 0; k < 9; k++) { const tw = box(140, 260 + (k % 3) * 140, 140, darkM); tw.castShadow = false; tw.position.set(L * 0.28 - k * L * 0.09, 280 + (k % 3) * 70, (k % 2 ? 1 : -1) * Wd * 0.12); g.add(tw); const tl = box(150, 10, 150, k % 2 ? blue : white); tl.position.set(tw.position.x, tw.position.y + tw.geometry.parameters.height / 2 + 6, tw.position.z); g.add(tl); }
  const spine = box(L * 0.75, 90, 260, darkM); spine.castShadow = false; spine.position.set(-L * 0.02, 300, 0); g.add(spine);
  // 가장자리 불빛 · 창문
  const pts = sh.getSpacedPoints(500), mt = new THREE.Matrix4();
  const wl = new THREE.InstancedMesh(new THREE.BoxGeometry(40, 12, 40), white, pts.length * 3);
  pts.forEach((pt, i) => { for (let j = 0; j < 3; j++) { mt.makeTranslation(pt.x * 1.012, -170 + j * 120 + (i % 2) * 30, -pt.y * 1.012); wl.setMatrixAt(i * 3 + j, mt); } });
  wl.computeBoundingSphere(); g.add(wl);
  const edge = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((pt) => new THREE.Vector3(pt.x * 1.03, -60, -pt.y * 1.03)), true), 400, 22, 6, true), blue); g.add(edge);
  // 하부: 모선 에너지 캐논 발사구
  const em = new THREE.Mesh(new THREE.TorusGeometry(700, 60, 12, 80), white); em.rotation.x = Math.PI / 2; em.position.y = -330; g.add(em);
  const emDisk = new THREE.Mesh(new THREE.CircleGeometry(640, 64), new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide })); emDisk.rotation.x = Math.PI / 2; emDisk.position.y = -332; g.add(emDisk);
  for (let k = 0; k < 14; k++) { const a = (k / 14) * 6.283, r = k < 8 ? 1100 : 1600; const port = new THREE.Mesh(new THREE.CylinderGeometry(70, 90, 40, 16), white); port.position.set(Math.cos(a) * r, -330, Math.sin(a) * r); g.add(port); }
  // 저거넛 캐논 발사기 ×2 (붉은색)
  for (const z of [-Wd * 0.18, Wd * 0.18]) { const jb = cyl(140, 180, 260, darkM, 20); jb.position.set(L * 0.25, -380, z); g.add(jb); const jt = new THREE.Mesh(new THREE.SphereGeometry(120, 20, 12), red); jt.position.set(L * 0.25, -520, z); g.add(jt); }
  // 핵 발사기 ×6 (상부 사일로)
  const silo = new THREE.MeshStandardMaterial({ map: tex(64, 64, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#e8c020' : '#1a1a1a'; c.beginPath(); c.moveTo(w / 2, h / 2); c.arc(w / 2, h / 2, w / 2, (i / 8) * 6.283, ((i + 1) / 8) * 6.283); c.fill(); } }), roughness: 0.6 });
  [[-L * 0.05, -Wd * 0.12], [-L * 0.05, 0], [-L * 0.05, Wd * 0.12], [-L * 0.15, -Wd * 0.12], [-L * 0.15, 0], [-L * 0.15, Wd * 0.12]].forEach(([x, z]) => { const s0 = new THREE.Mesh(new THREE.CylinderGeometry(150, 150, 20, 24), [darkM, silo, darkM]); s0.position.set(x, 345, z); g.add(s0); });
  // 일반 탄두 발사기 ×10
  for (let k = 0; k < 10; k++) { const pod = box(200, 60, 200, darkM); pod.castShadow = false; pod.position.set(-L * 0.3 + (k % 5) * L * 0.06, 330, (k < 5 ? -1 : 1) * Wd * 0.25); g.add(pod); for (let j = 0; j < 4; j++) { const t = box(40, 4, 40, red); t.position.set(pod.position.x - 50 + (j % 2) * 100, 362, pod.position.z - 50 + Math.floor(j / 2) * 100); g.add(t); } }
  // 추진기
  for (let k = 0; k < 11; k++) { const e = new THREE.Mesh(new THREE.CylinderGeometry(110, 140, 60, 16), blue); e.rotation.z = Math.PI / 2; const z = (k - 5) * Wd * 0.055; e.position.set(-L * 0.5 + Math.abs(z) * (0.32 / 0.5) * 0 - 20, -40, z); g.add(e); }
  // 하부 착함 유도빔 (전투기·함선이 이 빛 기둥으로 들어가면 격납고에 착함)
  const tb = new THREE.Mesh(new THREE.CylinderGeometry(60, 240, 520, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x55ccff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  tb.position.set(-300, -330 - 260, 0); g.add(tb);
  const tbRing = new THREE.Mesh(new THREE.TorusGeometry(70, 10, 8, 40), blue); tbRing.rotation.x = Math.PI / 2; tbRing.position.set(-300, -335, 0); g.add(tbRing);
  const tbl = textSprite('🛬 모선 착함 유도빔', '#9fe0ff', 60); tbl.position.set(-300, -620, 0); g.add(tbl);
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  // ---------------- 내부: 거대 격납고 (길이 920m · 폭 440m · 높이 120m) + 함교
  const inner = new THREE.Group(); g.add(inner);
  const [hx, hy] = MSI.hall, HH = 120;
  const wallM = new THREE.MeshStandardMaterial({ color: 0x8e98a8, roughness: 0.6, metalness: 0.3, side: THREE.BackSide, emissive: 0x1a2030 });
  const room = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, HH, hy * 2), wallM); room.position.y = HH / 2; inner.add(room);
  const floorTex = tex(1024, 512, (c, w, h) => { c.fillStyle = '#454c57'; c.fillRect(0, 0, w, h); c.strokeStyle = '#59626e'; c.lineWidth = 2; for (let x = 0; x < w; x += 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 16) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.fillStyle = '#d9c94a'; c.fillRect(0, h * 0.49, w, 4); c.fillStyle = 'rgba(120,200,255,0.5)'; for (let x = 40; x < w; x += 120) c.fillRect(x, h * 0.2, 60, 6); });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(3, 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(hx * 2, hy * 2), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.8 })); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.05; floor.receiveShadow = true; inner.add(floor);
  // 천장 조명 · 늑골 구조 · 벽면 발광 띠
  for (let k = 0; k < 9; k++) { const lt = box(hx * 1.9, 1, 4, white); lt.castShadow = false; lt.position.set(0, HH - 1, -hy + 20 + k * (hy * 2 - 40) / 8); inner.add(lt); }
  for (let k = 0; k < 12; k++) { const x = -hx + 40 + k * ((hx * 2 - 80) / 11); const rib = box(6, HH, 8, darkM); rib.position.set(x, HH / 2, -hy + 4); inner.add(rib); const rib2 = rib.clone(); rib2.position.z = hy - 4; inner.add(rib2); const beam = box(6, 6, hy * 2, darkM); beam.position.set(x, HH - 6, 0); inner.add(beam); }
  for (const z of [-hy + 0.6, hy - 0.6]) for (const y of [10, 40, 80]) { const st = box(hx * 1.9, 1.2, 0.6, blue); st.position.set(0, y, z); inner.add(st); }
  // 캣워크 (2층 통로)
  for (const z of [-hy + 14, hy - 14]) { const cw = box(hx * 1.9, 1, 20, mat('#3a414b', { metalness: 0.5 })); cw.position.set(0, 30, z); inner.add(cw); const rail = box(hx * 1.9, 1.2, 0.3, blue); rail.position.set(0, 31.6, z + (z < 0 ? 10 : -10)); inner.add(rail); }
  // 격납된 전투기·전차·함선 (대규모)
  const add = (vt, x, z, yaw) => { const m0 = mkVehicle(vt, fac, 0); const d0 = G.VEHICLES[vt]; m0.position.set(x, d0.kind === 'ship' ? d0.H * 0.3 + 2 : d0.kind === 'jet' ? 1.6 : 0, z); m0.rotation.y = yaw || 0; inner.add(m0); };
  for (let r = 0; r < 2; r++) for (let k = 0; k < 10; k++) { add(k % 2 ? 'gravint' : 'grav', -120 + k * 28, -60 - r * 30, 0); add(k % 3 ? 'grav' : 'gravint', -120 + k * 28, 60 + r * 30, 0); }
  for (let k = 0; k < 4; k++) { add('gravbomber', 210, -150 + k * 100, Math.PI / 2); }
  for (let k = 0; k < 8; k++) { add('gravtank', -100 + k * 18, -170, 0); add('gravlancer', -100 + k * 18, 170, 0); add('hover', -100 + k * 18, -190, 0); }
  add('gravcorvette', 40, 0, 0); add('gravcorvette', 120, 0, 0); add('gravdestroyer', -10, -5, Math.PI); add('gravfrigate', 290, 0, 0);
  // 착함 구역 표시 (격납된 개인 기체가 놓이는 곳)
  const dockZone = new THREE.Mesh(new THREE.PlaneGeometry(480, 70), new THREE.MeshBasicMaterial({ color: 0x55ccff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })); dockZone.rotation.x = -Math.PI / 2; dockZone.position.set(-160, 0.15, -130); inner.add(dockZone);
  // 착함 유도 해치 (바닥 뒤쪽 — 하부 유도빔과 연결)
  const hatch = new THREE.Mesh(new THREE.RingGeometry(40, 46, 48), new THREE.MeshBasicMaterial({ color: 0x55ccff, side: THREE.DoubleSide })); hatch.rotation.x = -Math.PI / 2; hatch.position.set(-300, 0.2, 0); inner.add(hatch);
  // 패드 · 함교 콘솔
  const labels = [];
  const label = (txt, x, z, col, y0) => { const sp = textSprite(txt, col || '#9fe0ff', 34); sp.position.set(x, y0 || 9, z); sp.scale.multiplyScalar(0.16); inner.add(sp); labels.push(sp); };
  for (const [k, [x, z]] of Object.entries(MSI.pads)) { const ring = new THREE.Mesh(new THREE.RingGeometry(8, 10, 40), new THREE.MeshBasicMaterial({ color: k === 'exit' ? 0xffc040 : k.startsWith('lift') ? 0x7fffd0 : 0x55ccff, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.2, z); inner.add(ring); label('[F] ' + MSI.names[k], x, z, k.startsWith('lift') ? '#7fffd0' : null); }
  label('🛬 착함 해치 — 전투기·함선은 모선 하부 유도빔으로 진입', -300, 0, '#9fe0ff', 14);
  const bridge = box(110, 6, 260, mat('#39414d', { metalness: 0.5 })); bridge.position.set(hx - 55, 3, 0); inner.add(bridge);
  const stair = box(20, 3, 40, mat('#4a525e')); stair.position.set(hx - 120, 1.5, 0); inner.add(stair);
  for (const [k, [x, z]] of Object.entries(MSI.stations)) {
    const cons = box(3, 1.6, 6, mat('#2a3038', { metalness: 0.6 })); cons.position.set(x, 6.8, z); inner.add(cons);
    const scr = box(0.2, 1.8, 5.4, new THREE.MeshBasicMaterial({ color: k === 'pilot' ? 0x7fffd0 : k === 'jugg' ? 0xff5040 : k === 'nuke' ? 0xffd040 : 0x6fc8ff })); scr.position.set(x + 1.5, 8.6, z); scr.rotation.z = 0.4; inner.add(scr);
    const seat = box(1.4, 1.2, 1.4, mat('#1a1d22')); seat.position.set(x - 4, 6.6, z); inner.add(seat);
    label('[F] ' + MSI.names[k], x, z, k === 'pilot' ? '#7fffd0' : '#ffd080', 14);
  }
  // 대형 외부 스크린 (함교 정면 벽)
  if (!msScreen.rt) { msScreen.rt = new THREE.WebGLRenderTarget(1024, 340); msScreen.cam = new THREE.PerspectiveCamera(60, 3, 5, 60000); }
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(330, 100), new THREE.MeshBasicMaterial({ map: msScreen.rt.texture, toneMapped: false })); screen.rotation.y = -Math.PI / 2; screen.position.set(hx - 1, 62, 0); inner.add(screen);
  const bez = new THREE.Mesh(new THREE.PlaneGeometry(340, 108), new THREE.MeshBasicMaterial({ color: 0x0a0e14 })); bez.rotation.y = -Math.PI / 2; bez.position.set(hx - 0.6, 62, 0); inner.add(bez);
  inner.visible = false;
  u.inner = inner;
  g.userData = u;
  return g;
}
// ============================================================ 함선 함교 내부 (탑승 시 내부에서 조종)
const bridgeScreen = { rt: null, frame: 0 };
function buildBridge(g, fac, o) {
  const { x, y, z, closed } = o, w = G.clamp(o.w, 2.2, 22), dp = G.clamp(o.dp, 2.4, 20), h = Math.max(2.6, o.h || 2.8);
  const B = new THREE.Group();
  const wallM = mat('#5c636d', { roughness: 0.7, side: THREE.DoubleSide }), floorM = mat('#2d3238', { roughness: 0.9 }), consM = mat('#262b31', { metalness: 0.5, roughness: 0.4 });
  const add = (m, px, py, pz) => { m.position.set(px, py, pz); m.castShadow = false; B.add(m); return m; };
  add(box(dp, 0.12, w, floorM), x, y, z);
  add(box(dp, 0.12, w, wallM), x, y + h, z);
  add(box(0.12, h, w, wallM), x - dp / 2, y + h / 2, z);
  const sill = closed ? h : 1.05;
  add(box(0.12, sill, w, wallM), x + dp / 2, y + sill / 2, z);
  for (const s of [-1, 1]) add(box(dp, sill, 0.12, wallM), x, y + sill / 2, z + (s * w) / 2);
  if (!closed) {
    const glass = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false });
    const gh = h - sill;
    add(new THREE.Mesh(new THREE.PlaneGeometry(w, gh), glass), x + dp / 2, y + sill + gh / 2, z).rotation.y = Math.PI / 2;
    for (const s of [-1, 1]) add(new THREE.Mesh(new THREE.PlaneGeometry(dp, gh), glass), x, y + sill + gh / 2, z + (s * w) / 2);
    const nP = Math.max(2, Math.round(w / 2.5));
    for (let k = 0; k <= nP; k++) add(box(0.14, gh, 0.14, consM), x + dp / 2, y + sill + gh / 2, z - w / 2 + (k * w) / nP);
    for (const s of [-1, 1]) for (let k = 0; k <= 2; k++) add(box(0.14, gh, 0.14, consM), x + dp / 2 - (k * dp) / 2, y + sill + gh / 2, z + (s * w) / 2);
  } else {
    // 잠수함: 창 없음 — 잠망경·소나 화면
    if (!bridgeScreen.rt) bridgeScreen.rt = new THREE.WebGLRenderTarget(512, 256);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w * 0.8, 4.4), 1.6), new THREE.MeshBasicMaterial({ map: bridgeScreen.rt.texture, toneMapped: false }));
    add(scr, x + dp / 2 - 0.08, y + 1.75, z).rotation.y = -Math.PI / 2;
    const sonar = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: 0x2aff88 }));
    add(sonar, x + dp / 2 - 0.3, y + 1.2, z + w * 0.35).rotation.y = -Math.PI / 2;
    const scope = cyl(0.12, 0.12, h, consM); add(scope, x - dp * 0.1, y + h / 2, z);
  }
  // 콘솔·키·좌석
  add(box(0.6, 0.9, w * 0.8, consM), x + dp / 2 - 0.45, y + 0.45, z);
  const scrM = new THREE.MeshBasicMaterial({ color: 0x5fd0ff }), scrM2 = new THREE.MeshBasicMaterial({ color: 0x7fffb0 }), scrM3 = new THREE.MeshBasicMaterial({ color: 0xffc060 });
  const ns = Math.max(2, Math.round(w / 1.4));
  for (let k = 0; k < ns; k++) { const s = add(box(0.05, 0.4, Math.min(0.9, (w * 0.7) / ns), [scrM, scrM2, scrM3][k % 3]), x + dp / 2 - 0.6, y + 1.05, z - w * 0.35 + ((k + 0.5) * w * 0.7) / ns); s.rotation.z = 0.5; }
  const ped = cyl(0.08, 0.12, 1.0, consM); add(ped, x + dp / 2 - 1.3, y + 0.5, z);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 8, 24), mat('#6a4a2a')); add(wheel, x + dp / 2 - 1.2, y + 1.1, z).rotation.y = Math.PI / 2;
  for (let k = 0; k < 6; k++) { const sp = box(0.03, 0.62, 0.03, mat('#6a4a2a')); sp.rotation.x = (k / 6) * Math.PI; add(sp, x + dp / 2 - 1.2, y + 1.1, z); }
  add(box(0.7, 0.5, 0.7, mat('#1a1d22')), x - dp * 0.2, y + 0.3, z);
  add(box(0.15, 0.8, 0.7, mat('#1a1d22')), x - dp * 0.2 - 0.35, y + 0.85, z);
  // 승무원
  if (w > 3.5 && dp > 3) for (const s of [-1, 1]) { const cr = mkHuman(2, fac, 0); cr.position.set(x + dp / 2 - 1.1, y, z + s * w * 0.3); B.add(cr); }
  B.visible = false;
  g.add(B);
  return { group: B, eye: new THREE.Vector3(x + dp * 0.05, y + 1.7, z), closed: !!closed };
}
// ============================================================ 방패 모델 (8단계)
const SHIELD_COL = [0x8a5a2b, 0x9aa3ad, 0x5a6270, 0x3aa8ff, 0x5ff0ff, 0xb050ff, 0xff8a20, 0xff5a1a];
function mkShield(tier, scale) {
  const g = new THREE.Group(), s = scale || 1, col = SHIELD_COL[tier];
  const glowM = (c, op) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  const face = (o) => { o.rotation.y = Math.PI / 2; return o; };
  if (tier === 0) { // 나무: 둥근 판자 방패 + 철 테두리
    const d = face(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 20), mat('#7a4f2a', { roughness: 1 }))); d.rotation.z = Math.PI / 2; d.rotation.y = 0; g.add(d);
    for (let k = -2; k <= 2; k++) { const pl = box(0.065, 0.86, 0.02, mat('#5a3818')); pl.position.set(0.03, 0, k * 0.17); g.add(pl); }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 6, 24), mat('#555', { metalness: 0.6 })); rim.rotation.y = Math.PI / 2; g.add(rim);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), mat('#777', { metalness: 0.7 })); boss.position.x = 0.05; g.add(boss);
  } else if (tier === 1) { // 철: 카이트 방패
    const sh = new THREE.Shape(); sh.moveTo(0, 0.55); sh.lineTo(0.38, 0.4); sh.lineTo(0.34, -0.15); sh.lineTo(0, -0.6); sh.lineTo(-0.34, -0.15); sh.lineTo(-0.38, 0.4); sh.lineTo(0, 0.55);
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), mat('#a8b0ba', { metalness: 0.85, roughness: 0.3 })); m.rotation.y = Math.PI / 2; g.add(m);
    const cr = box(0.03, 0.8, 0.07, mat('#c8a040', { metalness: 0.8 })); cr.position.x = 0.07; g.add(cr); const cr2 = box(0.03, 0.07, 0.5, mat('#c8a040', { metalness: 0.8 })); cr2.position.set(0.07, 0.15, 0); g.add(cr2);
  } else if (tier === 2) { // 메카: 팔의 작은 직육면체가 전개
    const core = box(0.14, 0.14, 0.3, mat('#3a4048', { metalness: 0.7 })); g.add(core);
    const panel = new THREE.Group(); g.add(panel); g.userData.panel = panel;
    const pm = mat('#4a525e', { metalness: 0.75, roughness: 0.35 });
    for (const [y, z, w, h] of [[0.32, 0, 0.6, 0.3], [-0.32, 0, 0.6, 0.3], [0, 0.32, 0.3, 0.3], [0, -0.32, 0.3, 0.3], [0, 0, 0.36, 0.36]]) { const p0 = box(0.04, h, w, pm); p0.position.set(0.06, y, z); panel.add(p0); }
    for (const z of [-0.2, 0.2]) { const st = box(0.045, 0.85, 0.04, new THREE.MeshBasicMaterial({ color: 0xff9a30 })); st.position.set(0.08, 0, z); panel.add(st); }
  } else {
    const R = 0.75 * s;
    if (tier === 3) { // 블루: 육각 에너지판
      const hx = face(new THREE.Mesh(new THREE.CircleGeometry(R, 6), glowM(col, 0.35))); g.add(hx);
      const rim = face(new THREE.Mesh(new THREE.RingGeometry(R * 0.92, R, 6), glowM(0xbfe8ff, 0.9))); g.add(rim);
    } else if (tier === 4) { // 빔: 원판 + 빔 격자
      const dk = face(new THREE.Mesh(new THREE.CircleGeometry(R, 32), glowM(col, 0.25))); g.add(dk);
      const lat = new THREE.Group(); g.add(lat); g.userData.spin = lat;
      for (let k = 0; k < 6; k++) { const ln = box(0.01, R * 2, 0.025, glowM(0xe0ffff, 0.95)); ln.rotation.x = (k / 6) * Math.PI; lat.add(ln); }
      const rim = face(new THREE.Mesh(new THREE.RingGeometry(R * 0.95, R * 1.02, 40), glowM(0xe0ffff, 0.95))); g.add(rim);
    } else if (tier === 5) { // 플라즈마: 보라 구면 + 소용돌이 고리
      const cap = new THREE.Mesh(new THREE.SphereGeometry(R * 1.1, 24, 12, 0, Math.PI * 2, 0, 0.75), glowM(col, 0.35)); cap.rotation.z = -Math.PI / 2; cap.position.x = -R * 0.8; g.add(cap);
      const sw = new THREE.Group(); g.add(sw); g.userData.spin = sw;
      for (let k = 0; k < 3; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(R * (0.4 + k * 0.25), 0.025, 6, 32, 4.2), glowM(0xe0a0ff, 0.9)); t.rotation.y = Math.PI / 2; t.rotation.x = k * 1.2; sw.add(t); }
    } else if (tier === 6) { // 둠: 복잡한 주황 — 겹친 고리·가시·회전 육각
      const dk = face(new THREE.Mesh(new THREE.CircleGeometry(R * 1.05, 32), glowM(col, 0.3))); g.add(dk);
      const sp = new THREE.Group(); g.add(sp); g.userData.spin = sp;
      for (const [r0, seg] of [[1.05, 40], [0.8, 8], [0.55, 6], [0.3, 3]]) { const rg = face(new THREE.Mesh(new THREE.RingGeometry(R * r0 - 0.03, R * r0, seg), glowM(0xffc060, 0.95))); sp.add(rg); }
      for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283, cn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.25, 4), glowM(0xff6a10, 1)); cn.position.set(0, Math.cos(a) * R * 1.15, Math.sin(a) * R * 1.15); cn.rotation.x = -a + Math.PI / 2; g.add(cn); }
      for (let k = 0; k < 6; k++) { const ln = box(0.01, R * 1.6, 0.02, glowM(0xffa040, 0.8)); ln.rotation.x = (k / 6) * Math.PI + 0.26; sp.add(ln); }
    } else { // 저거넛: 단정한 적주황 육각
      const hx = face(new THREE.Mesh(new THREE.CircleGeometry(R * 1.05, 6), glowM(col, 0.4))); g.add(hx);
      for (const r0 of [1.05, 0.7]) { const rim = face(new THREE.Mesh(new THREE.RingGeometry(R * r0 - 0.05, R * r0, 6), glowM(0xffb080, 1))); g.add(rim); }
      const core = face(new THREE.Mesh(new THREE.CircleGeometry(R * 0.18, 6), glowM(0xffffff, 1))); g.add(core);
    }
  }
  g.scale.setScalar(s);
  return g;
}
// ============================================================ 메카 모델
function mkMech(vt, fac) {
  const d = G.VEHICLES[vt], g = new THREE.Group(), u = { mech: true };
  const L = d.L, W0 = d.W, H = d.H, nc = new THREE.Color(natColor(fac));
  const jg = vt === 'juggmech';
  const hull = jg ? mat('#6e5a4a', { metalness: 0.55, roughness: 0.55 }) : mat(nc.clone().lerp(new THREE.Color('#7a828e'), 0.7).getStyle(), { metalness: 0.6, roughness: 0.38 }), dark = jg ? mat('#3c3632', { metalness: 0.6, roughness: 0.5 }) : mat('#3a3f47', { metalness: 0.65, roughness: 0.4 }), glowC = vt === 'juggmech' ? 0xff3010 : vt === 'gravmech' ? 0x55ccff : 0xffb040;
  const glow = new THREE.MeshBasicMaterial({ color: glowC }), eyeM = new THREE.MeshBasicMaterial({ color: vt === 'juggmech' ? 0xff2a10 : 0x7fe0ff });
  const body = new THREE.Group(); g.add(body); u.body = body;
  const legs = [];
  const mkLeg = (side, len, thick) => {
    const hip = new THREE.Group(); hip.position.set(0, len, side * W0 * 0.28); body.add(hip);
    const th = box(thick, len * 0.52, thick, hull); th.geometry.translate(0, -len * 0.26, 0); hip.add(th);
    const knee = new THREE.Group(); knee.position.y = -len * 0.5; hip.add(knee);
    const sh = box(thick * 0.85, len * 0.5, thick * 0.85, dark); sh.geometry.translate(0, -len * 0.25, 0); knee.add(sh);
    const ft = box(thick * 2, thick * 0.4, thick * 1.3, hull); ft.position.set(thick * 0.3, -len * 0.5, 0); knee.add(ft);
    const kp = new THREE.Mesh(new THREE.SphereGeometry(thick * 0.6, 10, 8), glow); knee.add(kp);
    legs.push({ hip, knee });
  };
  const arms = [];
  const mkArm = (side, len, thick, tool) => {
    const sh = new THREE.Group(); sh.position.set(0, 0, side * W0 * 0.55); u.torso.add(sh);
    const ua = box(thick, len * 0.5, thick, hull); ua.geometry.translate(0, -len * 0.25, 0); sh.add(ua);
    const el = new THREE.Group(); el.position.y = -len * 0.5; sh.add(el);
    const fa = box(thick * 0.9, len * 0.5, thick * 0.9, dark); fa.geometry.translate(0, -len * 0.25, 0); el.add(fa);
    const hand = new THREE.Group(); hand.position.y = -len * 0.5; el.add(hand);
    if (tool) tool(hand);
    arms.push({ sh, el, hand });
  };
  const gunTool = (r, l, c) => (hand) => { const b = cyl(r, r * 1.2, l, dark); b.rotation.z = -Math.PI / 2; b.position.x = l / 2; hand.add(b); const m = new THREE.Mesh(new THREE.SphereGeometry(r * 0.8, 8, 6), new THREE.MeshBasicMaterial({ color: c || 0xffb040 })); m.position.x = l; hand.add(m); };
  const swordTool = (len) => (hand) => { const bl = box(len, 0.5, 0.15, mat('#e8eef4', { metalness: 0.9, roughness: 0.15 })); bl.position.x = len / 2; hand.add(bl); const edge = box(len, 0.08, 0.2, new THREE.MeshBasicMaterial({ color: 0x8fe8ff })); edge.position.set(len / 2, 0.27, 0); hand.add(edge); };
  if (vt === 'juggmech') {
    // 저거넛 메카: 다리 없이 부유 · 거대한 흉갑 · 뿔 달린 머리 · 붉은 눈 · 오른팔 저거넛 캐논 · 왼팔 기계 주먹 + 저거넛 쉴드
    const torso = new THREE.Group(); torso.position.y = H * 0.45; body.add(torso); u.torso = torso;
    const chest = box(L * 0.55, H * 0.42, W0 * 0.75, hull); torso.add(chest);
    const plate = box(L * 0.1, H * 0.3, W0 * 0.62, dark); plate.position.x = L * 0.29; torso.add(plate);
    const belly = new THREE.Mesh(new THREE.CylinderGeometry(W0 * 0.3, W0 * 0.18, H * 0.25, 10), hull); belly.position.y = -H * 0.3; torso.add(belly);
    for (const [y, z] of [[0.1, 0.38], [0.1, -0.38], [-0.12, 0.3], [-0.12, -0.3], [0.18, 0]]) { const sl = box(L * 0.02, H * 0.08, W0 * 0.05, glow); sl.position.set(L * 0.345, H * y, W0 * z * 0.6); torso.add(sl); }
    for (const s of [-1, 1]) { const pad = box(L * 0.4, H * 0.14, W0 * 0.28, hull); pad.position.set(0, H * 0.24, s * W0 * 0.48); pad.rotation.x = s * 0.25; torso.add(pad); for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 6), dark); sp.position.set(-L * 0.1 + k * L * 0.1, H * 0.33, s * W0 * 0.55); sp.rotation.x = s * 0.5; torso.add(sp); } }
    const head = new THREE.Group(); head.position.set(L * 0.12, H * 0.32, 0); torso.add(head); u.head = head;
    const hd = box(L * 0.24, H * 0.15, W0 * 0.26, hull); head.add(hd);
    const jaw = box(L * 0.1, H * 0.07, W0 * 0.16, dark); jaw.position.set(L * 0.12, -H * 0.06, 0); head.add(jaw);
    for (const s of [-1, 1]) { const horn = new THREE.Mesh(new THREE.ConeGeometry(0.5, H * 0.18, 6), dark); horn.position.set(-L * 0.02, H * 0.15, s * W0 * 0.1); horn.rotation.x = s * 0.35; horn.rotation.z = -0.2; head.add(horn); }
    const topH = new THREE.Mesh(new THREE.ConeGeometry(0.35, H * 0.12, 5), dark); topH.position.set(L * 0.02, H * 0.13, 0); head.add(topH);
    u.eyes = [];
    for (const s of [-1, 1]) { const ey = box(0.2, H * 0.025, W0 * 0.06, eyeM); ey.position.set(L * 0.121, H * 0.02, s * W0 * 0.06); ey.rotation.x = s * 0.25; head.add(ey); u.eyes.push(ey); }
    const eg = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xff2010, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 })); eg.scale.setScalar(5); eg.position.set(L * 0.14, H * 0.02, 0); head.add(eg); u.eyeGlow = eg;
    // 오른팔(우측 = +z 아님: 기체 기준 오른쪽은 -z): 저거넛 캐논
    const rs = new THREE.Group(); rs.position.set(0, H * 0.12, W0 * 0.62); torso.add(rs);
    const rua = box(L * 0.3, H * 0.18, W0 * 0.24, hull); rs.add(rua);
    const can = new THREE.Group(); can.position.set(L * 0.1, -H * 0.08, 0); rs.add(can); u.cannon = can;
    const barrel = cyl(H * 0.1, H * 0.13, L * 0.75, dark, 14); barrel.rotation.z = -Math.PI / 2; barrel.position.x = L * 0.35; can.add(barrel);
    for (let k = 0; k < 4; k++) { const rg = new THREE.Mesh(new THREE.TorusGeometry(H * 0.13, 0.22, 6, 16), glow); rg.rotation.y = Math.PI / 2; rg.position.x = L * 0.12 + k * L * 0.16; can.add(rg); }
    const coreC = new THREE.Mesh(new THREE.SphereGeometry(H * 0.09, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffa080 })); coreC.position.x = L * 0.74; can.add(coreC); u.canCore = coreC;
    const cg = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xff2a10, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 })); cg.scale.setScalar(H * 0.55); cg.position.x = L * 0.74; can.add(cg); u.canGlow = cg;
    // 왼팔: 기계 주먹 + 저거넛 쉴드
    const ls = new THREE.Group(); ls.position.set(0, H * 0.12, -W0 * 0.62); torso.add(ls); u.fistArm = ls;
    const lua = box(L * 0.2, H * 0.25, W0 * 0.2, hull); lua.position.y = -H * 0.08; ls.add(lua);
    for (let k = 0; k < 3; k++) { const sl = box(L * 0.21, H * 0.02, W0 * 0.205, glow); sl.position.y = -H * 0.02 - k * H * 0.07; ls.add(sl); }
    const fore = new THREE.Group(); fore.position.set(L * 0.06, -H * 0.22, 0); ls.add(fore); u.fore = fore;
    const lfa = box(L * 0.4, H * 0.14, W0 * 0.17, dark); lfa.position.x = L * 0.18; fore.add(lfa);
    const fist = box(L * 0.14, H * 0.16, W0 * 0.2, hull); fist.position.x = L * 0.42; fore.add(fist);
    for (let k = 0; k < 4; k++) { const kn = box(L * 0.05, H * 0.035, W0 * 0.045, dark); kn.position.set(L * 0.5, H * (0.05 - k * 0.035), 0); fore.add(kn); }
    const shd = mkShield(7, 5.5); shd.position.set(L * 0.2, 0, -W0 * 0.16); fore.add(shd); shd.visible = false; u.mshield = shd;
    const armShield = box(L * 0.3, H * 0.2, 0.3, mat('#5a2a1a', { metalness: 0.6 })); armShield.position.set(L * 0.2, 0, -W0 * 0.12); fore.add(armShield);
    // 하부: 반중력 추진 (다리 없음)
    const thr = new THREE.Mesh(new THREE.ConeGeometry(W0 * 0.25, H * 0.3, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xff4020, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); thr.rotation.x = Math.PI; thr.position.y = H * 0.0; body.add(thr); u.thr = thr;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(W0 * 0.28, 0.35, 8, 28), glow); ring.rotation.x = Math.PI / 2; ring.position.y = H * 0.12; body.add(ring); u.ring = ring;
  } else {
    // 보행/부유 메카 공통 골격
    const legLen = vt === 'strider' ? H * 0.62 : vt === 'longarm' ? H * 0.3 : vt === 'exosuit' ? H * 0.45 : H * 0.38;
    const thick = vt === 'exosuit' ? 0.22 : vt === 'strider' ? W0 * 0.1 : W0 * 0.16;
    if (!d.hover) { mkLeg(1, legLen, thick); mkLeg(-1, legLen, thick); }
    const torso = new THREE.Group(); torso.position.y = d.hover ? H * 0.45 : legLen + (vt === 'exosuit' ? 0.5 : H * 0.12); body.add(torso); u.torso = torso;
    const tw = vt === 'exosuit' ? 0.7 : vt === 'strider' ? L * 0.45 : L * 0.5, th = vt === 'exosuit' ? 0.9 : vt === 'strider' ? H * 0.16 : H * 0.3;
    const ch = box(tw, th, W0 * (vt === 'exosuit' ? 0.5 : 0.7), hull); torso.add(ch);
    if (vt === 'exosuit') { const pilot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), mat('#d9b38c')); pilot.position.set(0.05, 0.65, 0); torso.add(pilot); const cage = box(0.5, 0.5, 0.5, new THREE.MeshStandardMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.25 })); cage.position.y = 0.65; torso.add(cage); }
    else { const cp = box(tw * 0.4, th * 0.35, W0 * 0.3, new THREE.MeshStandardMaterial({ color: 0x1c2a36, metalness: 0.8, roughness: 0.1 })); cp.position.set(tw * 0.32, th * 0.25, 0); torso.add(cp); }
    u.eyes = []; { const ey = box(0.1, th * 0.06, W0 * 0.3, eyeM); ey.position.set(tw * 0.51, th * 0.3, 0); torso.add(ey); u.eyes.push(ey); }
    const armLen = vt === 'longarm' ? H * 0.95 : vt === 'exosuit' ? 1.3 : H * 0.42, at = vt === 'exosuit' ? 0.18 : W0 * 0.13;
    const sh0 = th * 0.4;
    const tool0 = vt === 'longarm' ? swordTool(L * 1.1) : vt === 'strider' ? gunTool(at * 0.3, L * 0.5, 0x7fe0ff) : vt === 'gravmech' ? gunTool(at * 0.35, L * 0.55, 0x7fe0ff) : gunTool(at * 0.35, vt === 'exosuit' ? 0.9 : L * 0.5, vt === 'warmech' ? 0xb050ff : 0xffb040);
    const tool1 = vt === 'longarm' ? gunTool(at * 0.3, L * 0.6) : vt === 'strider' ? gunTool(at * 0.45, L * 0.55, 0xb050ff) : gunTool(at * 0.35, vt === 'exosuit' ? 0.6 : L * 0.45, 0xffb040);
    mkArm(1, armLen, at, tool0); mkArm(-1, armLen, at, tool1);
    arms.forEach((a) => (a.sh.position.y = sh0));
    if (vt === 'warmech' || vt === 'exosuit') for (const s of [-1, 1]) { const pod = box(tw * 0.4, th * 0.4, W0 * 0.22, dark); pod.position.set(-tw * 0.1, th * 0.6, s * W0 * 0.3); torso.add(pod); for (let k = 0; k < 4; k++) { const hl = box(0.05, th * 0.08, W0 * 0.04, new THREE.MeshBasicMaterial({ color: 0xff4040 })); hl.position.set(-tw * 0.1 + tw * 0.2 + 0.01, th * 0.6 + (k % 2 - 0.5) * th * 0.15, s * W0 * 0.3 + (Math.floor(k / 2) - 0.5) * W0 * 0.08); torso.add(hl); } }
    if (d.hover) { for (const y of [0.1, 0.25]) { const rg = new THREE.Mesh(new THREE.TorusGeometry(W0 * 0.35, 0.25, 8, 28), new THREE.MeshBasicMaterial({ color: 0x55ccff })); rg.rotation.x = Math.PI / 2; rg.position.y = H * y; body.add(rg); } const thr = new THREE.Mesh(new THREE.ConeGeometry(W0 * 0.3, H * 0.25, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x55ccff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); thr.rotation.x = Math.PI; body.add(thr); u.thr = thr; }
    if (vt === 'strider') { const rad = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, H * 0.2, 6), dark); rad.position.set(-tw * 0.2, th * 0.6, 0); torso.add(rad); }
  }
  u.legs = legs; u.arms = arms;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData = u;
  return g;
}
function animMech(o, u, b, now, id, a6) {
  const d = G.VEHICLES[b[2]], spd = b[14] || 0, flags = b[13];
  const ph = now * (2 + spd * 0.35) + id;
  if (u.legs.length) { const sw = Math.min(0.7, spd / d.speed) * 0.7; u.legs.forEach((L0, i) => { const s = Math.sin(ph + i * Math.PI) * sw; L0.hip.rotation.z = s; L0.knee.rotation.z = -Math.max(0, -s) * 1.2 - 0.05; }); u.body.position.y = Math.abs(Math.sin(ph)) * sw * d.H * 0.02; }
  else u.body.position.y = Math.sin(now * 1.6 + id) * 0.25;
  // 상체 조준 (포탑 = 조준 방향)
  const tw = G.angNorm(b[9] - a6);
  if (u.torso) u.torso.rotation.y = flags & 32 ? (now * 14) % 6.283 : -G.clamp(tw, -1.2, 1.2) * 0.6;
  const pitch = b[10] || 0;
  const melee = flags & 128, slot1 = flags & 256;
  u.arms.forEach((A, i) => { const swing = melee && ((i === 1) === !!slot1) ? -1.6 : 0; A.sh.rotation.z = Math.PI / 2 - 0.15 + pitch * 0.8 + swing; A.el.rotation.z = -0.2; });
  if (u.cannon) { u.cannon.rotation.z = pitch * 0.8; const ch = flags & 512; u.canGlow.scale.setScalar(G.VEHICLES.juggmech.H * (ch ? 0.9 + Math.sin(now * 30) * 0.2 : 0.5)); u.canGlow.material.opacity = ch ? 1 : 0.6; }
  if (u.fore) { u.fore.rotation.z = melee ? -0.2 + Math.sin(now * 30) * 0.1 : pitch * 0.5; u.fore.position.x = melee ? G.VEHICLES.juggmech.L * 0.25 : G.VEHICLES.juggmech.L * 0.06; }
  if (u.mshield) u.mshield.visible = !!(flags & 16);
  if (u.eyes) { const eye = flags & 64; u.eyes.forEach((e) => e.scale.set(eye ? 3 : 1, eye ? 2 : 1, 1)); if (u.eyeGlow) { u.eyeGlow.scale.setScalar(eye ? 16 : 5); u.eyeGlow.material.opacity = eye ? 1 : 0.5; } }
  if (u.thr) { u.thr.scale.y = 0.8 + Math.sin(now * 20 + id) * 0.15 + spd / 80; }
  if (u.ring) u.ring.rotation.z += 0.05;
}
// 거대 함선 디테일 (천공 모함 · 타이탄)
function giantDetail(g, vt, L, Wd, H, metal, glow) {
  const dark = mat(vt === 'titan' ? '#77818f' : '#4a525e', { metalness: 0.5, roughness: 0.4, emissive: '#1a2230' }), lightM = new THREE.MeshBasicMaterial({ color: 0xbfe8ff });
  const mt = new THREE.Matrix4();
  if (vt === 'skycarrier') {
    const deckTex = tex(1024, 256, (c, w, h) => { c.fillStyle = '#2f353d'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e8e8e8'; c.lineWidth = 4; c.setLineDash([40, 26]); for (const yy of [0.3, 0.7]) { c.beginPath(); c.moveTo(30, h * yy); c.lineTo(w - 30, h * yy); c.stroke(); } c.setLineDash([]); c.fillStyle = '#d9c94a'; c.fillRect(w - 160, h * 0.48, 140, 6); c.font = 'bold 120px sans-serif'; c.fillStyle = 'rgba(255,255,255,0.75)'; c.fillText('01', w * 0.1, h * 0.62); });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(L * 0.95, 4, Wd * 0.9), [dark, dark, new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.9 }), dark, dark, dark]); deck.position.y = H * 0.36; g.add(deck);
    const isl = box(L * 0.1, H * 0.6, Wd * 0.12, metal); isl.position.set(-L * 0.05, H * 0.66, -Wd * 0.36); g.add(isl);
    const mast = cyl(1.5, 2, H * 0.5, metal); mast.position.set(-L * 0.05, H * 1.2, -Wd * 0.36); g.add(mast);
    for (const [x, z] of [[L * 0.3, Wd * 0.42], [L * 0.3, -Wd * 0.42], [-L * 0.3, Wd * 0.42], [-L * 0.3, -Wd * 0.42]]) {
      const pod = cyl(Wd * 0.2, Wd * 0.22, H * 0.25, dark, 24); pod.position.set(x, -H * 0.05, z * 1.15); g.add(pod);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(Wd * 0.21, 2.2, 8, 40), glow); ring.rotation.x = Math.PI / 2; ring.position.set(x, -H * 0.2, z * 1.15); g.add(ring);
      const disk = new THREE.Mesh(new THREE.CircleGeometry(Wd * 0.19, 32), new THREE.MeshBasicMaterial({ color: 0x55ccff, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })); disk.rotation.x = Math.PI / 2; disk.position.set(x, -H * 0.21, z * 1.15); g.add(disk);
    }
    for (let k = 0; k < 6; k++) { const j = box(16, 2.5, 11, mat('#7f8890')); j.position.set(-L * 0.38 + k * 22, H * 0.36 + 3, Wd * 0.3); g.add(j); }
  } else {
    // 타이탄: 쐐기형 선체 + 척추 + 엔진 열 + 창문 불빛
    const sh = new THREE.Shape(); sh.moveTo(L * 0.5, 0); sh.lineTo(-L * 0.45, Wd * 0.5); sh.lineTo(-L * 0.5, Wd * 0.3); sh.lineTo(-L * 0.5, -Wd * 0.3); sh.lineTo(-L * 0.45, -Wd * 0.5); sh.lineTo(L * 0.5, 0);
    const wedge = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: H * 0.25, bevelEnabled: true, bevelSize: 6, bevelThickness: 6, bevelSegments: 1 }), dark); wedge.geometry.rotateX(-Math.PI / 2); wedge.position.y = H * 0.12; g.add(wedge);
    const spine = box(L * 0.7, H * 0.25, Wd * 0.18, metal); spine.position.set(-L * 0.08, H * 0.48, 0); g.add(spine);
    const tower = box(L * 0.08, H * 0.5, Wd * 0.12, metal); tower.position.set(-L * 0.28, H * 0.78, 0); g.add(tower);
    const bridge = box(L * 0.1, H * 0.06, Wd * 0.2, new THREE.MeshBasicMaterial({ color: 0x88ccff })); bridge.position.set(-L * 0.26, H * 1.02, 0); g.add(bridge);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) { const e = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.07, H * 0.09, 14, 16), glow); e.rotation.z = Math.PI / 2; e.position.set(-L * 0.5 - 4, H * 0.1 + r * H * 0.15, (c - 2) * Wd * 0.13); g.add(e); }
    const bow = new THREE.Mesh(new THREE.SphereGeometry(H * 0.12, 16, 10), new THREE.MeshBasicMaterial({ color: 0x66ccff })); bow.position.set(L * 0.42, H * 0.25, 0); g.add(bow);
    const n = 600, wl = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 1.4, 0.4), lightM, n);
    for (let k = 0; k < n; k++) { const x = -L * 0.45 + ((G.hash(k, 1, 3) % 1000) / 1000) * L * 0.85, side = k % 2 ? 1 : -1, half = Wd * 0.5 * (1 - (x + L * 0.45) / (L * 0.95)) + 2; mt.makeRotationY(side > 0 ? 0 : Math.PI).setPosition(x, H * 0.15 + ((G.hash(k, 2, 3) % 100) / 100) * H * 0.2, side * half); wl.setMatrixAt(k, mt); }
    g.add(wl);
    for (let k = 0; k < 8; k++) { const bt = box(14, 6, 10, metal); bt.position.set(L * 0.2 - k * L * 0.07, H * 0.42, (k % 2 ? 1 : -1) * Wd * 0.16); g.add(bt); }
  }
}
function mkVehicle(vt, fac, colorIdx) {
  const d = G.VEHICLES[vt], g = new THREE.Group(), u = {};
  if (d.mother) return mkMothership(fac);
  if (vt === 'dstinger') return mkStinger(fac);
  if (vt === 'dsaurer') return mkSaurer(fac);
  if (vt === 'mthunder') return mkMad(fac);
  if (d.pod) return mkPod(vt);
  if (vt === 'dsreactor') return mkReactor();
  if (vt === 'awalker' || vt === 'mscore' || vt === 'amheart' || vt === 'amnode' || vt === 'apylon') return mkAlienThing(vt);
  if (d.kind === 'mech') return mkMech(vt, fac);
  const mil = new THREE.Color(natColor(fac)).lerp(new THREE.Color('#5b6246'), 0.6).getStyle();
  const camo = mat(vt === 'car' ? CARS[colorIdx % 8] : mil, { roughness: vt === 'car' ? 0.3 : 0.8, metalness: vt === 'car' ? 0.5 : 0.1 });
  const darkM = mat('#1d1d1d'), glass = mat('#1c2a36', { roughness: 0.1, metalness: 0.8 });
  const L = d.L, Wd = d.W, H = d.H;
  if (d.kind === 'sat') {
    const hull = mat('#e8eef6', { metalness: 0.6, roughness: 0.25 }), blue = new THREE.MeshBasicMaterial({ color: 0x3aa8ff, fog: false }), cyan = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, fog: false });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(7, 0), hull); core.scale.y = 1.4; g.add(core);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(3.5, 16, 10), cyan); orb.position.y = -8; g.add(orb);
    const spin = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(20, 1.4, 8, 48), blue); ring.rotation.x = Math.PI / 2; spin.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(14, 0.8, 6, 40), cyan); ring2.rotation.x = Math.PI / 2; ring2.position.y = -3; spin.add(ring2);
    for (let k = 0; k < 4; k++) { const a = (k / 4) * 6.283; const arm = box(14, 0.8, 1.2, hull); arm.position.set(Math.cos(a) * 13, 0, Math.sin(a) * 13); arm.rotation.y = -a; spin.add(arm); const pan = box(7, 0.3, 10, mat('#1a3a6a', { metalness: 0.8, roughness: 0.2 })); pan.position.set(Math.cos(a) * 24, 0, Math.sin(a) * 24); pan.rotation.y = -a; spin.add(pan); }
    g.add(spin);
    const body = new THREE.Group(); [core, orb, spin].forEach((o) => body.add(o)); body.scale.setScalar(2.2); g.add(body);
    const beamGeo = new THREE.CylinderGeometry(3, 26, 1, 24, 1, true); beamGeo.translate(0, -0.5, 0);
    const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0x3aa8ff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); g.add(beam);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x55aaff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    g.add(dome);
    g.userData = { sat: true, spin, beam, dome };
    return g;
  }
  if (vt === 'seabase') {
    const shell = mat('#6c7a86', { metalness: 0.6, roughness: 0.4 }), glassM = new THREE.MeshStandardMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.45, emissive: 0x1a6a80, roughness: 0.1 }), lightM = new THREE.MeshBasicMaterial({ color: 0x9ff4ff });
    const pad = cyl(80, 86, 6, shell, 32); pad.position.y = 3; g.add(pad);
    const main = new THREE.Mesh(new THREE.SphereGeometry(34, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), glassM); main.position.y = 6; g.add(main);
    const core = cyl(10, 12, 30, shell, 16); core.position.y = 18; g.add(core);
    for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; const dm = new THREE.Mesh(new THREE.SphereGeometry(16, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), glassM); dm.position.set(Math.cos(a) * 62, 6, Math.sin(a) * 62); g.add(dm); const tube = cyl(3, 3, 30, shell, 10); tube.rotation.z = Math.PI / 2; tube.rotation.y = -a; tube.position.set(Math.cos(a) * 44, 8, Math.sin(a) * 44); g.add(tube); const lt = new THREE.Mesh(new THREE.SphereGeometry(2, 8, 6), lightM); lt.position.set(Math.cos(a) * 62, 22, Math.sin(a) * 62); g.add(lt); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(84, 1.5, 6, 64), lightM); ring.rotation.x = Math.PI / 2; ring.position.y = 6.5; g.add(ring);
    const t = new THREE.Group(); t.position.y = 34; const tur = cyl(5, 6, 6, shell, 12); t.add(tur); const piv = new THREE.Group(); for (const z of [-2, 2]) { const tb = cyl(0.9, 0.9, 12, mat('#2a2f36')); tb.rotation.z = -Math.PI / 2; tb.position.set(6, 0, z); piv.add(tb); } t.add(piv); g.add(t); u.turret = t; u.barrel = piv;
    const sg = textSprite('🌊 해저 기지', '#9ff4ff', 14); sg.position.y = 70; g.add(sg);
    g.userData = u;
    return g;
  }
  if (d.kind === 'static') {
    const am = mat('#3a2f4a', { metalness: 0.7, roughness: 0.3 }), gl = new THREE.MeshBasicMaterial({ color: 0x55ff99 });
    if (vt === 'acore') {
      const base = cyl(26, 34, 18, am, 20); base.position.y = 9; g.add(base);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(18, 24, 16), new THREE.MeshBasicMaterial({ color: 0x66ffcc, fog: false })); orb.position.y = 40; g.add(orb); u.ufo = orb;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(28, 1.6, 8, 40), new THREE.MeshBasicMaterial({ color: 0xff3a6a, fog: false })); ring.rotation.x = Math.PI / 2; ring.position.y = 40; g.add(ring); u.ring = ring;
      for (let k = 0; k < 4; k++) { const pil = box(3, 46, 3, am); const a = (k / 4) * 6.283 + 0.78; pil.position.set(Math.cos(a) * 24, 23, Math.sin(a) * 24); g.add(pil); }
    } else if (vt === 'bcore') { g.userData = u; return g; }
    else if (vt === 'bturret') {
      const gm = mat(new THREE.Color(natColor(fac)).lerp(new THREE.Color('#6a7078'), 0.7).getStyle(), { metalness: 0.6, roughness: 0.4 });
      const base = cyl(3.5, 4.5, 4, mat('#8a877e'), 10); base.position.y = 2; g.add(base);
      const t = new THREE.Group(); t.position.y = 5; const head = box(5, 2.6, 4, gm); t.add(head);
      const piv = new THREE.Group(); piv.position.set(1.5, 0.3, 0); for (const z of [-0.8, 0.8]) { const b0 = cyl(0.3, 0.4, 6, mat('#2a2d33')); b0.rotation.z = -Math.PI / 2; b0.position.set(3, 0, z); piv.add(b0); }
      t.add(piv); g.add(t); u.turret = t; u.barrel = piv;
    } else {
      const base = cyl(4.5, 6, 4, am, 12); base.position.y = 2; g.add(base);
      const t = new THREE.Group(); t.position.y = 5;
      const head = new THREE.Mesh(new THREE.SphereGeometry(3.4, 14, 10), am); head.scale.y = 0.7; t.add(head);
      const piv = new THREE.Group(); piv.position.set(1.5, 0.5, 0);
      for (const z of [-1.2, 1.2]) { const b = cyl(0.45, 0.6, 8, mat('#20202a', { metalness: 0.8 })); b.rotation.z = -Math.PI / 2; b.position.set(4, 0, z); piv.add(b); const tip = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), gl); tip.position.set(8, 0, z); piv.add(tip); }
      t.add(piv); g.add(t); u.turret = t; u.barrel = piv;
    }
    g.userData = u;
    return g;
  }
  if (d.kind === 'ship') {
    const navy = mat(new THREE.Color('#9aa3ad').lerp(new THREE.Color(natColor(fac)), vt === 'boat' ? 0 : 0.12).getStyle(), { roughness: 0.6, metalness: 0.3 });
    const white = mat('#e8e8e8', { roughness: 0.5 }), deckM = mat('#4a4f55', { roughness: 0.9 }), black = mat('#1b1d20', { roughness: 0.5 });
    const hullH = vt === 'carrier' ? 14 : Math.max(1.4, H * 0.4);
    const hullShape = (len, wid) => { const sh = new THREE.Shape(); sh.moveTo(len / 2, 0); sh.quadraticCurveTo(len * 0.32, wid / 2, len * 0.15, wid / 2); sh.lineTo(-len / 2, wid * 0.45); sh.lineTo(-len / 2, -wid * 0.45); sh.lineTo(len * 0.15, -wid / 2); sh.quadraticCurveTo(len * 0.32, -wid / 2, len / 2, 0); return sh; };
    const mkHull = (len, wid, hh, m) => { const geo = new THREE.ExtrudeGeometry(hullShape(len, wid), { depth: hh, bevelEnabled: false }); geo.rotateX(-Math.PI / 2); const x = new THREE.Mesh(geo, m); x.castShadow = x.receiveShadow = true; return x; };
    if (d.grav) {
      const metal = mat('#8a95a8', { roughness: 0.35, metalness: 0.45 }), glow = new THREE.MeshBasicMaterial({ color: 0x55ccff, transparent: true, opacity: 0.75 });
      const hull = mkHull(L, Wd, H * 0.35, metal); hull.position.y = -H * 0.2; g.add(hull);
      const keel = mkHull(L * 0.8, Wd * 0.6, H * 0.2, mat('#566070', { metalness: 0.5, roughness: 0.4 })); keel.position.y = -H * 0.38; g.add(keel);
      const deck = box(L * 0.5, H * 0.22, Wd * 0.55, metal); deck.position.set(-L * 0.08, H * 0.25, 0); g.add(deck);
      const bridge = box(L * 0.14, H * 0.2, Wd * 0.35, metal); bridge.position.set(-L * 0.05, H * 0.45, 0); g.add(bridge);
      const strip = box(L * 0.85, 0.6, 0.3, glow); strip.position.set(0, 0, Wd * 0.48); g.add(strip); const strip2 = strip.clone(); strip2.position.z = -Wd * 0.48; g.add(strip2);
      const under = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.7, Wd * 0.5), new THREE.MeshBasicMaterial({ color: 0x55ccff, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })); under.rotation.x = Math.PI / 2; under.position.y = -H * 0.5; g.add(under);
      for (const z of [-Wd * 0.25, Wd * 0.25]) { const eng = new THREE.Mesh(new THREE.CylinderGeometry(Wd * 0.12, Wd * 0.12, 2, 12), glow); eng.rotation.z = Math.PI / 2; eng.position.set(-L * 0.5, 0, z); g.add(eng); }
      const t = new THREE.Group(); t.position.set(L * 0.25, H * 0.14, 0);
      const tur = box(L * 0.08, H * 0.12, Wd * 0.3, metal); tur.position.y = H * 0.06; t.add(tur);
      const piv = new THREE.Group(); piv.position.set(L * 0.03, H * 0.08, 0);
      const jc = vt === 'dreadnought', bl = jc ? L * 0.22 : L * 0.12;
      const barrel = cyl(jc ? 2.2 : 0.6, jc ? 3 : 0.8, bl, jc ? mat('#5a1010', { metalness: 0.6 }) : mat('#2a2d33')); barrel.rotation.z = -Math.PI / 2; barrel.position.x = bl / 2; piv.add(barrel);
      if (jc) { const tip = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff2020 })); tip.position.x = bl; piv.add(tip); }
      t.add(piv); g.add(t); u.turret = t; u.barrel = piv;
      u.ship = true; u.grav = true;
      if (d.giant) giantDetail(g, vt, L, Wd, H, metal, glow);
      u.bridgeAt = vt === 'skycarrier' ? { x: -L * 0.05, y: H * 0.88, z: -Wd * 0.36, w: Wd * 0.11, dp: L * 0.09, h: 4 } : vt === 'titan' ? { x: -L * 0.26, y: H * 0.96, z: 0, w: Wd * 0.18, dp: L * 0.09, h: 5 } : { x: -L * 0.05, y: H * 0.36, z: 0, w: Wd * 0.32, dp: L * 0.12, h: Math.min(H * 0.17, 4) };
    } else if (d.sub) {
      const hm = vt === 'deepsub' ? mat('#b8c0c8', { metalness: 0.7, roughness: 0.3 }) : mat('#30363e', { metalness: 0.5, roughness: 0.35, emissive: '#0a1218' });
      const hull = new THREE.Mesh(new THREE.CapsuleGeometry(Wd / 2, L * 0.8, 8, 20), hm); hull.rotation.z = Math.PI / 2; hull.position.y = 0; g.add(hull);
      if (vt === 'deepsub') {
        hull.scale.set(1, 1.15, 1.25);
        for (let k = 0; k < 6; k++) { const win = new THREE.Mesh(new THREE.CircleGeometry(0.9, 12), new THREE.MeshBasicMaterial({ color: 0xffe9a0 })); win.position.set(L * 0.25 - k * 6, 1.5, Wd * 0.62); g.add(win); const w2 = win.clone(); w2.position.z = -Wd * 0.62; w2.rotation.y = Math.PI; g.add(w2); }
        for (const z of [-3, 3]) { const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); lamp.position.set(L * 0.46, -1.5, z); g.add(lamp); const cone = new THREE.Mesh(new THREE.ConeGeometry(12, 60, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff4c0, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); cone.rotation.z = Math.PI / 2; cone.position.set(L * 0.46 + 30, -1.5, z); g.add(cone); }
        const sail = box(L * 0.18, H * 0.4, 3, hm); sail.position.set(L * 0.05, Wd * 0.62, 0); g.add(sail);
        for (const z of [-Wd * 0.7, Wd * 0.7]) { const th = cyl(1.2, 1.2, 4, mat('#556070'), 12); th.rotation.z = Math.PI / 2; th.position.set(-L * 0.35, 0, z); g.add(th); }
      } else {
        const sail = box(L * 0.12, H * 0.55, 1.6, black); sail.position.set(L * (vt === 'ssn' ? 0.22 : 0.15), Wd / 2 + H * 0.2, 0); g.add(sail);
        const pl = box(4, 0.3, 9, black); pl.position.set(L * (vt === 'ssn' ? 0.22 : 0.15), Wd / 2 + H * 0.3, 0); g.add(pl);
        if (vt === 'ssbn') { const hump = box(L * 0.32, 2.4, Wd * 0.7, black); hump.position.set(-L * 0.08, Wd / 2 + 0.6, 0); g.add(hump); for (let k = 0; k < 8; k++) for (const z of [-1.6, 1.6]) { const hc = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.2, 14), mat('#30343a')); hc.position.set(-L * 0.2 + k * L * 0.035, Wd / 2 + 1.85, z); g.add(hc); } }
        for (const r of vt === 'ssn' ? [0.785, -0.785, 2.356, -2.356] : [0, Math.PI / 2]) { const fin = box(3, 4.5, 0.4, black); fin.position.set(-L * 0.45, Math.cos(r) * 2, Math.sin(r) * 2); fin.rotation.x = r; g.add(fin); }
        const prop = new THREE.Mesh(new THREE.CylinderGeometry(Wd * 0.28, Wd * 0.28, 0.6, 7), mat('#8a7a50', { metalness: 0.8 })); prop.rotation.z = Math.PI / 2; prop.position.x = -L * 0.5; g.add(prop); u.prop = prop;
      }
      u.bridgeAt = { x: L * 0.12, y: -Wd * 0.28, z: 0, w: Wd * 0.62, dp: 9, h: 2.6, closed: true };
    } else if (vt === 'carrier') {
      const hull = mkHull(L, Wd * 0.55, hullH, navy); hull.position.y = -hullH * 0.45; g.add(hull);
      const deckTex = tex(1024, 256, (c, w, h) => { c.fillStyle = '#3d4247'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e8e8e8'; c.lineWidth = 3; c.setLineDash([30, 20]); c.beginPath(); c.moveTo(40, h * 0.55); c.lineTo(w - 20, h * 0.55); c.stroke(); c.beginPath(); c.moveTo(60, h * 0.85); c.lineTo(w * 0.55, h * 0.25); c.stroke(); c.setLineDash([]); c.fillStyle = '#d9c94a'; c.fillRect(w - 120, h * 0.3, 100, 4); c.font = 'bold 90px sans-serif'; c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillText(String(70 + (colorIdx % 20)), w * 0.12, h * 0.42); });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(L, 2.5, Wd), [deckM, deckM, new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.9 }), deckM, deckM, deckM]); deck.position.y = hullH * 0.55 + 1.2; deck.castShadow = deck.receiveShadow = true; g.add(deck);
      const isl = box(L * 0.1, 18, 9, navy); isl.position.set(-L * 0.05, hullH * 0.55 + 11, -Wd * 0.38); g.add(isl);
      const mast = cyl(0.5, 0.5, 14, white); mast.position.set(-L * 0.05, hullH * 0.55 + 27, -Wd * 0.38); g.add(mast);
      u.bridgeAt = { x: -L * 0.05, y: hullH * 0.55 + 15, z: -Wd * 0.38, w: 8, dp: Math.min(L * 0.09, 18), h: 3 };
      for (let k = 0; k < 6; k++) { const jet = box(15, 2.5, 10, mat('#7f8890')); jet.position.set(-L * 0.35 + k * 18, hullH * 0.55 + 3.6, Wd * 0.3); g.add(jet); }
    } else {
      const hull = mkHull(L, Wd, hullH, vt === 'boat' ? white : navy); hull.position.y = -hullH * 0.45; g.add(hull);
      const top = hullH * 0.55;
      if (vt === 'boat') { const cab = box(L * 0.35, 1.4, Wd * 0.7, mat('#26323e', { roughness: 0.2, metalness: 0.6 })); cab.position.set(-L * 0.05, top + 0.7, 0); g.add(cab); u.bridgeAt = { x: -L * 0.05, y: top + 0.05, z: 0, w: Wd * 0.7, dp: L * 0.35, h: 2.2 }; u.hideIn = [cab]; }
      else {
        const sup = box(L * 0.24, H * 0.32, Wd * 0.62, navy); sup.position.set(-L * 0.02, top + H * 0.16, 0); g.add(sup);
        const br = box(L * 0.1, H * 0.16, Wd * 0.5, navy); br.position.set(L * 0.05, top + H * 0.4, 0); g.add(br);
        const win = box(0.2, H * 0.05, Wd * 0.46, black); win.position.set(L * 0.1 + 0.1, top + H * 0.44, 0); g.add(win);
        u.bridgeAt = { x: L * 0.05, y: top + H * 0.32, z: 0, w: Wd * 0.46, dp: L * 0.09, h: Math.max(2.8, H * 0.16) }; u.hideIn = [win];
        const mast = cyl(0.35, 0.6, H * 0.45, white); mast.position.set(-L * 0.02, top + H * 0.6, 0); g.add(mast);
        const yard = box(0.4, 0.4, Wd * 0.5, white); yard.position.set(-L * 0.02, top + H * 0.72, 0); g.add(yard);
        if (vt !== 'patrol') { const fun = box(L * 0.06, H * 0.22, Wd * 0.3, navy); fun.position.set(-L * 0.15, top + H * 0.18, 0); g.add(fun); const vls = box(L * 0.08, 0.3, Wd * 0.4, black); vls.position.set(L * 0.2, top + 0.2, 0); g.add(vls); const vls2 = vls.clone(); vls2.position.x = -L * 0.3; g.add(vls2); }
        if (vt === 'aegis') for (const z of [1, -1]) { const spy = box(L * 0.05, H * 0.14, 0.4, mat('#2b3a55')); spy.position.set(L * 0.06, top + H * 0.3, z * Wd * 0.31); spy.rotation.y = z * 0.4; g.add(spy); }
        const t = new THREE.Group(); t.position.set(L * 0.3, top, 0);
        const tur = vt === 'patrol' ? box(2.5, 1.4, 2.2, navy) : box(6, 2.6, 5, navy); tur.position.y = vt === 'patrol' ? 0.7 : 1.3; t.add(tur);
        const piv = new THREE.Group(); piv.position.set(vt === 'patrol' ? 1 : 2.5, vt === 'patrol' ? 0.8 : 1.5, 0);
        const bl = vt === 'patrol' ? 3 : 8; const barrel = cyl(vt === 'patrol' ? 0.1 : 0.22, vt === 'patrol' ? 0.12 : 0.28, bl, mat('#3a3d40')); barrel.rotation.z = -Math.PI / 2; barrel.position.x = bl / 2; piv.add(barrel);
        t.add(piv); g.add(t); u.turret = t; u.barrel = piv;
        if (vt !== 'patrol') { const ciws = cyl(1.2, 1.2, 2.5, white, 10); ciws.position.set(-L * 0.33, top + 1.3, 0); g.add(ciws); }
      }
    }
    u.ship = true;
    if (u.bridgeAt) u.bridge = buildBridge(g, fac, u.bridgeAt);
  } else if (d.kind === 'ground') {
    if (vt === 'bus') {
      const bm = mat(['#e8b400', '#2f7bd8', '#2fa05a', '#d84a2f'][colorIdx % 4], { roughness: 0.4, metalness: 0.3 });
      const b = box(L, H * 0.8, Wd, bm); b.position.y = H * 0.5; g.add(b);
      for (const z of [Wd / 2 + 0.01, -Wd / 2 - 0.01]) { const wst = box(L * 0.85, H * 0.3, 0.05, glass); wst.position.set(-L * 0.02, H * 0.62, z); g.add(wst); }
      const ws = box(0.05, H * 0.4, Wd * 0.9, glass); ws.position.set(L / 2 + 0.01, H * 0.6, 0); g.add(ws);
      const sign = box(0.06, 0.35, Wd * 0.7, new THREE.MeshBasicMaterial({ color: 0xffa020 })); sign.position.set(L / 2 + 0.03, H * 0.86, 0); g.add(sign);
      for (const [x, z] of [[L * 0.35, Wd / 2], [L * 0.35, -Wd / 2], [-L * 0.3, Wd / 2], [-L * 0.3, -Wd / 2]]) { const w = cyl(0.5, 0.5, 0.35, darkM, 12); w.rotation.x = Math.PI / 2; w.position.set(x, 0.5, z); g.add(w); }
    } else if (vt === 'car' || vt === 'jeep') {
      const b = box(L, H * 0.45, Wd, camo); b.position.y = H * 0.4; g.add(b);
      const cab = box(L * 0.5, H * 0.38, Wd * 0.92, vt === 'car' ? glass : camo); cab.position.set(-L * 0.05, H * 0.8, 0); g.add(cab);
      for (const [x, z] of [[L * 0.32, Wd / 2], [L * 0.32, -Wd / 2], [-L * 0.32, Wd / 2], [-L * 0.32, -Wd / 2]]) { const w = cyl(0.36, 0.36, 0.25, darkM, 12); w.rotation.x = Math.PI / 2; w.position.set(x, 0.36, z); g.add(w); }
      if (vt === 'jeep') { const t = new THREE.Group(); t.position.set(-L * 0.1, H * 1.05, 0); const mg = cyl(0.06, 0.06, 1.4, darkM); mg.rotation.z = Math.PI / 2; mg.position.x = 0.6; const piv = new THREE.Group(); piv.add(mg); t.add(piv); g.add(t); u.turret = t; u.barrel = piv; }
    } else {
      if (d.hover) { const pad = new THREE.Mesh(new THREE.BoxGeometry(L * 0.9, 0.2, Wd * 0.9), new THREE.MeshBasicMaterial({ color: 0x66ccff })); pad.position.y = 0.05; g.add(pad); u.ab = null; if (vt !== 'hover') for (const z of [-Wd * 0.47, Wd * 0.47]) { const st = box(L * 0.8, 0.25, 0.15, new THREE.MeshBasicMaterial({ color: 0x66ccff })); st.position.set(0, H * 0.5, z); g.add(st); } }
      else if (d.tank || vt === 'apc') { for (const z of [Wd / 2 - 0.35, -Wd / 2 + 0.35]) { const tr = box(L, H * 0.38, 0.7, darkM); tr.position.set(0, H * 0.19, z); g.add(tr); } }
      const hull = box(L * 0.96, H * 0.42, Wd * 0.82, camo); hull.position.y = H * 0.48; g.add(hull);
      const glacis = box(L * 0.25, H * 0.3, Wd * 0.8, camo); glacis.position.set(L * 0.42, H * 0.5, 0); glacis.rotation.z = -0.5; g.add(glacis);
      const t = new THREE.Group(); t.position.set(-L * 0.05, H * 0.69, 0);
      const tur = vt === 'apc' ? box(L * 0.25, H * 0.25, Wd * 0.4, camo) : box(L * 0.42, H * 0.3, Wd * 0.62, camo);
      tur.position.y = H * 0.15; t.add(tur);
      const piv = new THREE.Group(); piv.position.set(L * 0.18, H * 0.15, 0);
      if (vt === 'tel' || vt === 'mlrs') {
        const lm = mat('#3b4033', { roughness: 0.7 });
        const pod = vt === 'tel' ? cyl(0.55, 0.55, L * 0.8, lm, 12) : box(L * 0.45, H * 0.35, Wd * 0.7, lm);
        if (vt === 'tel') { pod.rotation.z = -Math.PI / 2; pod.position.x = L * 0.1; const pod2 = pod.clone(); pod.position.z = 0.65; pod2.position.z = -0.65; piv.add(pod2); }
        else { pod.position.x = L * 0.05; for (let i = 0; i < 12; i++) { const hole = box(0.05, 0.28, 0.28, darkM); hole.position.set(L * 0.28, (Math.floor(i / 4) - 1) * 0.35, ((i % 4) - 1.5) * 0.4); piv.add(hole); } }
        piv.add(pod); t.add(piv); g.add(t); u.turret = t; u.barrel = piv; u.launcher = true;
        g.userData = u;
        return g;
      }
      const bl = d.tank ? L * (vt === 'railtank' || vt === 'hover' ? 0.7 : 0.55) : L * 0.3, br = d.tank ? 0.1 + (vt === 'mbt' || vt === 'mbt3' || vt === 'railtank' ? 0.05 : 0) : 0.05;
      const barrel = cyl(br, br * 1.2, bl, mat('#2a2d25')); barrel.rotation.z = -Math.PI / 2; barrel.position.x = bl / 2; piv.add(barrel);
      t.add(piv); g.add(t); u.turret = t; u.barrel = piv;
    }
  } else if (d.kind === 'heli') {
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(H * 0.32, L * 0.3, 6, 12), camo); body.rotation.z = Math.PI / 2; body.position.set(L * 0.12, H * 0.45, 0); body.castShadow = true; g.add(body);
    const can = new THREE.Mesh(new THREE.SphereGeometry(H * 0.3, 12, 8), glass); can.position.set(L * 0.33, H * 0.5, 0); can.scale.set(1.2, 0.8, 0.9); g.add(can);
    const tail = cyl(0.25, 0.45, L * 0.55, camo); tail.rotation.z = Math.PI / 2; tail.position.set(-L * 0.3, H * 0.55, 0); g.add(tail);
    const fin = box(1.2, 2, 0.15, camo); fin.position.set(-L * 0.55, H * 0.75, 0); g.add(fin);
    for (const z of [0.9, -0.9]) { const sk = box(L * 0.4, 0.08, 0.1, darkM); sk.position.set(L * 0.12, 0, z); g.add(sk); }
    const rotor = new THREE.Group(); rotor.position.set(L * 0.1, H * 0.95, 0);
    for (let k = 0; k < 4; k++) { const bl = box(L * 0.45, 0.06, 0.35, darkM); bl.position.x = L * 0.22; const arm = new THREE.Group(); arm.rotation.y = (k * Math.PI) / 2; arm.add(bl); rotor.add(arm); }
    g.add(rotor); u.rotor = rotor;
    const tr = new THREE.Group(); tr.position.set(-L * 0.57, H * 0.75, 0.2);
    const tb = box(0.1, 2.2, 0.15, darkM); tr.add(tb); g.add(tr); u.trotor = tr;
  } else {
    if (vt === 'ufo') {
      const sm = mat('#9aa6b2', { metalness: 0.9, roughness: 0.2 });
      const disc = new THREE.Mesh(new THREE.SphereGeometry(L / 2, 24, 10), sm); disc.scale.y = 0.18; g.add(disc);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(L * 0.18, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x55ff99, transparent: true, opacity: 0.7, emissive: 0x115533 })); dome.position.y = L * 0.06; g.add(dome);
      for (let k = 0; k < 10; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.7, 6, 4), new THREE.MeshBasicMaterial({ color: k % 2 ? 0x55ff99 : 0xff4466 })); const a = (k / 10) * 6.283; l.position.set(Math.cos(a) * L * 0.46, -0.3, Math.sin(a) * L * 0.46); g.add(l); }
      g.userData = { rotor: null, ufo: disc };
      return g;
    }
    // 고정익
    const gray = vt === 'spacefighter' ? mat('#d8dde6', { roughness: 0.25, metalness: 0.7 }) : vt === 'grav' || vt === 'gravint' || vt === 'gravbomber' ? mat(vt === 'gravbomber' ? '#23262e' : '#2a2d36', { roughness: 0.25, metalness: 0.8 }) : mat(new THREE.Color(natColor(fac)).lerp(new THREE.Color('#8a9099'), 0.75).getStyle(), { roughness: 0.45, metalness: 0.35 });
    const big = vt === 'bomber';
    const fus = cyl(H * (big ? 0.28 : 0.2), H * 0.16, L * 0.75, gray, 14); fus.rotation.z = -Math.PI / 2; fus.position.x = -L * 0.05; g.add(fus);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(H * (big ? 0.28 : 0.2), L * 0.22, 14), gray); nose.rotation.z = -Math.PI / 2; nose.position.x = L * 0.43; nose.castShadow = true; g.add(nose);
    const can = new THREE.Mesh(new THREE.SphereGeometry(H * 0.15, 12, 8), glass); can.scale.set(2.6, 1, 1); can.position.set(L * 0.22, H * 0.18, 0); g.add(can);
    const wingShape = new THREE.Shape();
    const gfj = vt === 'grav' || vt === 'gravint' || vt === 'gravbomber';
    const span = d.W / 2, root = big ? L * 0.18 : gfj ? L * 0.7 : L * 0.42, tip = big ? L * 0.08 : gfj ? 0.5 : L * 0.08, sweep = big ? L * 0.05 : vt === 'prop' ? 0 : gfj ? L * (vt === 'gravbomber' ? 0.45 : 0.65) : L * 0.3;
    wingShape.moveTo(0, 0); wingShape.lineTo(-sweep, span); wingShape.lineTo(-sweep - tip, span); wingShape.lineTo(-root, 0); wingShape.lineTo(0, 0);
    const wg = new THREE.ExtrudeGeometry(wingShape, { depth: 0.12, bevelEnabled: false });
    wg.rotateX(Math.PI / 2);
    const w1 = new THREE.Mesh(wg, gray); w1.position.set(L * (big ? 0.05 : 0.12), 0, 0); w1.castShadow = true;
    const w2 = w1.clone(); w2.scale.z = -1;
    g.add(w1, w2);
    const tailShape = new THREE.Shape(); tailShape.moveTo(0, 0); tailShape.lineTo(-L * 0.12, H * 0.9); tailShape.lineTo(-L * 0.2, H * 0.9); tailShape.lineTo(-L * 0.22, 0);
    const finG = new THREE.ExtrudeGeometry(tailShape, { depth: 0.1, bevelEnabled: false });
    const fin = new THREE.Mesh(finG, gray); fin.position.set(-L * 0.25, H * 0.1, vt === 'jet4' || vt === 'stealth' ? 0.9 : -0.05); fin.castShadow = true; g.add(fin);
    if (vt === 'spacefighter') { for (const z of [-0.9, 0.9]) { const e = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.2, 12), new THREE.MeshBasicMaterial({ color: 0x66aaff })); e.rotation.z = Math.PI / 2; e.position.set(-L * 0.44, 0, z); g.add(e); } }
    if (gfj) { const ring = new THREE.Mesh(new THREE.TorusGeometry(vt === 'gravbomber' ? 6 : 2.2, vt === 'gravbomber' ? 0.6 : 0.25, 8, 24), new THREE.MeshBasicMaterial({ color: 0x66ccff })); ring.rotation.x = Math.PI / 2; ring.position.y = -0.6; g.add(ring); }
    if (vt === 'jet4' || vt === 'stealth') { const f2 = fin.clone(); f2.position.z = -0.9; g.add(f2); fin.rotation.x = -0.25; f2.rotation.x = 0.25; }
    const hs = w1.clone(); hs.scale.set(0.35, 1, 0.35); hs.position.x = -L * 0.32; g.add(hs);
    const hs2 = hs.clone(); hs2.scale.z = -0.35; g.add(hs2);
    if (vt === 'prop') { const pr = box(0.1, 2.6, 0.2, darkM); pr.position.x = L * 0.54; g.add(pr); u.prop = pr; }
    else if (!big) { const ab = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3, 10), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.85 })); ab.rotation.z = Math.PI / 2; ab.position.x = -L * 0.5; g.add(ab); u.ab = ab; }
    if (big) for (const z of [-span * 0.3, -span * 0.6, span * 0.3, span * 0.6]) { const e = cyl(0.6, 0.6, 3, darkM); e.rotation.z = Math.PI / 2; e.position.set(L * 0.02, -0.4, z); g.add(e); }
  }
  g.userData = u;
  return g;
}
function mkProj(kind) {
  if (kind === 13) {
    const g = new THREE.Group(), shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 6), mat('#8a8f96', { metalness: 0.8 })); shaft.rotation.x = Math.PI / 2; g.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 6), mat('#c03020', { metalness: 0.6 })); tip.rotation.x = Math.PI / 2; tip.position.z = 1; g.add(tip);
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xffb060, blending: THREE.AdditiveBlending, depthWrite: false })); fl.scale.setScalar(1.6); fl.position.z = -0.9; g.add(fl);
    return g;
  }
  if (kind === 12) {
    const g = new THREE.Group(), m = new THREE.Mesh(new THREE.ConeGeometry(6, 48, 6), new THREE.MeshStandardMaterial({ color: 0xf2f0f6, metalness: 0.6, roughness: 0.2, emissive: 0x6a2050 })); m.rotation.x = Math.PI / 2; g.add(m);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(7, 12, 8), new THREE.MeshStandardMaterial({ color: 0x5a2a78, metalness: 0.5, roughness: 0.3, emissive: 0x30104a })); bulb.scale.set(1, 1, 1.5); bulb.position.z = -26; g.add(bulb);
    const g1 = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xff30c0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); g1.scale.setScalar(40); g1.position.z = -20; g.add(g1);
    const g2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0x8a30ff, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); g2.scale.setScalar(70); g2.position.z = -30; g.add(g2);
    return g;
  }
  if (kind === 11) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 26, 10), new THREE.MeshBasicMaterial({ color: 0xaee8ff })); m.rotation.x = Math.PI / 2;
    const g = new THREE.Group(); g.add(m);
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0x2a8cff, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); gl.scale.setScalar(16); g.add(gl);
    return g;
  }
  if (kind === 10) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(4, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff2a1a }));
    const g1 = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xff3020, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); g1.scale.setScalar(40); m.add(g1);
    const g2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xffb0a0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); g2.scale.setScalar(14); m.add(g2);
    return m;
  }
  if (kind === 8) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.25, 7), new THREE.MeshBasicMaterial({ color: 0x66ffee })); const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0x33ffdd, blending: THREE.AdditiveBlending, depthWrite: false })); gl.scale.setScalar(3); m.add(gl); return m; }
  if (kind === 9) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.8, 12, 8), new THREE.MeshBasicMaterial({ color: 0xc27bff })); const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xa040ff, blending: THREE.AdditiveBlending, depthWrite: false })); gl.scale.setScalar(7); m.add(gl); return m; }
  if (kind === 7) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 6, 8), mat('#202428')); m.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.add(m); return g; }
  if (kind === 5) return new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 30), new THREE.MeshBasicMaterial({ color: 0xff3355 }));
  if (kind === 6) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), new THREE.MeshBasicMaterial({ color: 0x77ddff })); const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0x55bbff, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(6); m.add(glow); return m; }
  if (kind === 0 || kind === 2) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, kind === 2 ? 3 : 5), new THREE.MeshBasicMaterial({ color: kind === 2 ? 0xffaa55 : 0xffe680 }));
    return m;
  }
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, kind === 4 ? 2.2 : 1.6, 8), mat(kind === 4 ? '#3a3f33' : '#d8d8d8'));
  body.rotation.x = Math.PI / 2; g.add(body);
  if (kind !== 4) { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb050 })); fl.position.z = -0.9; g.add(fl); }
  return g;
}

// ============================================================ 파티클 / 이펙트
var puffTex = tex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
const parts = [];
function puff(x, y, z, o) {
  if (parts.length > 700) return;
  { const cx = camera.position.x - x, cy = camera.position.y - z, cz = camera.position.z - y, sz = (o.size || 2) * (1 + (o.grow || 1)); if (cx * cx + cy * cy + cz * cz < sz * sz * 1.2) return; } // 카메라를 덮는 입자는 생략 (화면이 하얘지는 현상 방지)
  const m = new THREE.SpriteMaterial({ map: puffTex, color: o.color || 0x888888, transparent: true, opacity: o.op || 0.6, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending });
  const s = new THREE.Sprite(m);
  toThree(x, y, z, s.position);
  s.scale.setScalar(o.size || 2);
  scene.add(s);
  parts.push({ s, life: o.life || 2, t: 0, grow: o.grow || 1, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0.6, op: o.op || 0.6, size: o.size || 2 });
}
const lights = [];
// 섬광: 조명 개수를 고정한 풀 사용 (조명 수가 바뀌면 모든 셰이더가 재컴파일되어 화면이 멈춤)
const lightPool = Array.from({ length: 6 }, () => { const l = new THREE.PointLight(0xffaa55, 0, 1, 2); scene.add(l); return { l, t: 9 }; });
let lightIdx = 0;
function flash(x, y, z, int, dist) {
  const e = lightPool[lightIdx++ % lightPool.length];
  e.l.intensity = Math.min(int, 200000); e.l.distance = dist; e.t = 0;
  toThree(x, y, z + 2, e.l.position);
}
const wrecks = [];
// ============================================================ 대형 폭발 이펙트 (핵 버섯구름 · 저거넛 · 모선 캐논)
const bigFx = [];
const ease = (t) => 1 - Math.pow(1 - G.clamp(t, 0, 1), 3);
const spr = (color, op, add) => new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color, transparent: true, opacity: op, depthWrite: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
const disposeObj = (o) => o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.material) { if (m.material.map && m.material.map !== puffTex) m.material.map.dispose(); m.material.dispose(); } });
function shakeCam(x, y, z, power) { const d = camera.position.distanceTo(toThree(x, y, z)); C.shake = Math.max(C.shake || 0, power / (1 + d / 3000)); }
// 번개(에너지 방전) 선분
function lightning(R, n, color) {
  const pts = [];
  for (let k = 0; k < n; k++) { let p = new THREE.Vector3(); const dir = new THREE.Vector3().randomDirection(); dir.y = Math.abs(dir.y) * 0.8; for (let s = 0; s < 7; s++) { const q = p.clone().addScaledVector(dir, R / 7).add(new THREE.Vector3().randomDirection().multiplyScalar(R * 0.06)); pts.push(p, q); p = q; } }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
}
// theme: 'nuke' (주황→회갈색), 'jugg' (적색 에너지), 'mother' (청백 에너지)
function mushroom(x, y, z, R, theme) {
  const g = new THREE.Group(); toThree(x, y, z, g.position); scene.add(g);
  const T = { nuke: { core: 0xfff3d0, glow: 0xff8a2a, glow2: 0xffd060, smoke: 0x6b5a4c, ring: 0xffe0b0, bolt: 0 }, jugg: { core: 0xffe0e0, glow: 0xff1a10, glow2: 0xff6040, smoke: 0x4a2222, ring: 0xff4020, bolt: 0xff6050 }, mother: { core: 0xffffff, glow: 0x3aa8ff, glow2: 0xbfeaff, smoke: 0x3a4a5a, ring: 0x9fe0ff, bolt: 0xbfeaff } }[theme];
  const o = { g, t: 0, life: theme === 'nuke' ? 55 : 40, R, parts: {} };
  // 화구
  const fb = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshBasicMaterial({ color: T.glow2, transparent: true, opacity: 1, depthWrite: false, fog: false }));
  const fbIn = new THREE.Mesh(new THREE.SphereGeometry(0.75, 24, 16), new THREE.MeshBasicMaterial({ color: T.core, transparent: true, opacity: 1, depthWrite: false, fog: false })); fb.add(fbIn);
  g.add(fb); o.parts.fb = fb;
  const fbg = spr(T.glow, 1, true); g.add(fbg); o.parts.fbg = fbg;
  // 충격파 링 (지면) + 충격파 돔
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 96), new THREE.MeshBasicMaterial({ color: T.ring, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 3; g.add(ring); o.parts.ring = ring;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: T.ring, transparent: true, opacity: 0.35, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  g.add(dome); o.parts.dome = dome;
  // 버섯 갓 (발광층 + 연기층), 기둥, 기저 확산 구름, 응결 고리
  const cap = new THREE.Group(); g.add(cap); o.parts.cap = cap; o.capG = []; o.capS = [];
  for (let k = 0; k < 44; k++) {
    const a = (k / 44) * 6.283 + Math.random() * 0.2, rr = (k % 4 === 0 ? 0.15 : 0.45 + Math.random() * 0.25), hy = (Math.random() - 0.3) * 0.35;
    const s1 = spr(k % 2 ? T.glow : T.glow2, 0.9, false); s1.userData = { a, rr, hy, sz: 0.55 + Math.random() * 0.3 }; cap.add(s1); o.capG.push(s1);
    const s2 = spr(T.smoke, 0, false); s2.userData = { a, rr: rr * 1.08, hy: hy + 0.05, sz: 0.65 + Math.random() * 0.35 }; cap.add(s2); o.capS.push(s2);
  }
  o.stem = [];
  for (let k = 0; k < 22; k++) { const s3 = spr(k % 3 ? T.smoke : T.glow, k % 3 ? 0 : 0.7, false); s3.userData = { k: k / 21, off: (Math.random() - 0.5) * 0.12, sz: 0.28 + Math.random() * 0.12, glowL: !(k % 3) }; g.add(s3); o.stem.push(s3); }
  o.base = [];
  for (let k = 0; k < 30; k++) { const s4 = spr(theme === 'nuke' ? 0x9a8c80 : T.smoke, 0.75, false); s4.userData = { a: (k / 30) * 6.283, sz: 0.3 + Math.random() * 0.2 }; g.add(s4); o.base.push(s4); }
  const cond = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false })); cond.rotation.x = Math.PI / 2; g.add(cond); o.parts.cond = cond;
  if (T.bolt) { o.bolt = lightning(R * 0.9, 14, T.bolt); g.add(o.bolt); o.boltColor = T.bolt; }
  if (theme !== 'nuke') { const col = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.12, R * 0.35, R * 4, 32, 1, true), new THREE.MeshBasicMaterial({ color: T.glow2, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); col.position.y = R * 2; g.add(col); o.parts.col = col; }
  o.update = (dt) => {
    o.t += dt; const t = o.t, P = o.parts;
    // 화구: 1.2초 팽창 후 식으며 상승
    const fr = R * 0.45 * ease(t / 1.2); P.fb.scale.setScalar(Math.max(1, fr)); P.fb.position.y = R * 0.3 + Math.max(0, t - 1) * R * 0.08; P.fb.material.opacity = P.fb.children[0].material.opacity = G.clamp(1 - (t - 1.5) / 4, 0, 1);
    P.fbg.scale.setScalar(R * 2.4 * ease(t / 0.6)); P.fbg.position.y = P.fb.position.y; P.fbg.material.opacity = G.clamp(1 - t / 3, 0, 1);
    // 충격파
    const rs = R * 3.6 * ease(t / 5); P.ring.scale.setScalar(Math.max(1, rs)); P.ring.material.opacity = G.clamp(0.9 - t / 5.5, 0, 1);
    P.dome.scale.setScalar(Math.max(1, R * 1.6 * ease(t / 1.6))); P.dome.material.opacity = G.clamp(0.4 - t / 4, 0, 1);
    // 갓 상승
    const capH = R * (0.4 + 2.1 * ease(t / 14)), capW = R * (0.5 + 0.9 * ease(t / 18));
    P.cap.position.y = capH;
    for (const s1 of o.capG) { const u = s1.userData; s1.position.set(Math.cos(u.a + t * 0.05) * capW * u.rr, u.hy * capW, Math.sin(u.a + t * 0.05) * capW * u.rr); s1.scale.setScalar(capW * u.sz); s1.material.opacity = G.clamp(0.95 - t / 9, 0, 1); }
    for (const s2 of o.capS) { const u = s2.userData; s2.position.set(Math.cos(u.a + t * 0.04) * capW * u.rr, u.hy * capW + capW * 0.05, Math.sin(u.a + t * 0.04) * capW * u.rr); s2.scale.setScalar(capW * u.sz * 1.1); s2.material.opacity = G.clamp((t - 2) / 6, 0, 0.85) * G.clamp((o.life - t) / 10, 0, 1); }
    for (const s3 of o.stem) { const u = s3.userData; s3.position.set(u.off * R, capH * u.k * 0.95, u.off * R * 0.7); s3.scale.setScalar(R * u.sz * (0.7 + u.k * 0.5)); s3.material.opacity = (u.glowL ? G.clamp(0.8 - t / 9, 0, 1) : G.clamp((t - 1.5) / 5, 0, 0.8)) * G.clamp((o.life - t) / 10, 0, 1); }
    const br = R * (0.3 + 1.5 * ease(t / 9));
    for (const s4 of o.base) { const u = s4.userData; s4.position.set(Math.cos(u.a) * br, R * 0.08, Math.sin(u.a) * br); s4.scale.setScalar(R * u.sz * (1 + t * 0.05)); s4.material.opacity = G.clamp(t / 2, 0, 0.7) * G.clamp((o.life - t) / 12, 0, 1); }
    // 응결 고리 (윌슨 구름)
    if (theme === 'nuke') { P.cond.position.y = capH * 0.55; P.cond.scale.setScalar(R * (0.6 + t * 0.12)); P.cond.material.opacity = t > 2 && t < 9 ? Math.sin(((t - 2) / 7) * Math.PI) * 0.55 : 0; }
    // 에너지 방전 · 기둥
    if (o.bolt) { if (t < 3.5 && Math.random() < 0.5) { g.remove(o.bolt); o.bolt.geometry.dispose(); o.bolt = lightning(R * (0.6 + t * 0.25), 14, o.boltColor); g.add(o.bolt); } o.bolt.material.opacity = G.clamp(1 - t / 3.5, 0, 1); }
    if (P.col) { P.col.material.opacity = G.clamp(0.85 - t / 3, 0, 1); P.col.scale.x = P.col.scale.z = 1 + t * 0.6; }
    return t < o.life;
  };
  bigFx.push(o);
  return o;
}
// 저거넛 탄 폭발 (중형 적색 에너지 폭발)
function juggBurst(x, y, z, r, blue) {
  const g = new THREE.Group(); toThree(x, y, z, g.position); scene.add(g);
  const c1 = blue ? 0xbfeaff : 0xffd0c0, c2 = blue ? 0x3aa8ff : 0xff2010, c3 = blue ? 0x2a4a6a : 0x3a1a18;
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: blue ? 0x8fd8ff : 0xff3a1a, transparent: true, depthWrite: false, fog: false })); g.add(core);
  const coreIn = new THREE.Mesh(new THREE.SphereGeometry(0.7, 20, 12), new THREE.MeshBasicMaterial({ color: c1, transparent: true, depthWrite: false, fog: false })); core.add(coreIn);
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: c2, wireframe: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); g.add(shell);
  const glow = spr(c2, 1, true); g.add(glow);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 72), new THREE.MeshBasicMaterial({ color: c2, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 2; g.add(ring);
  const smoke = []; for (let k = 0; k < 18; k++) { const s = spr(c3, 0, false); s.userData = { a: Math.random() * 6.283, rr: Math.random(), h: Math.random() }; g.add(s); smoke.push(s); }
  let bolt = lightning(r * 0.8, 10, c1); g.add(bolt);
  const o = { g, t: 0, life: 16, update: (dt) => {
    o.t += dt; const t = o.t;
    core.scale.setScalar(Math.max(1, r * 0.55 * ease(t / 0.5))); core.material.opacity = coreIn.material.opacity = G.clamp(1 - (t - 0.6) / 1.8, 0, 1);
    shell.scale.setScalar(Math.max(1, r * 1.3 * ease(t / 1.2))); shell.rotation.y += dt * 1.5; shell.material.opacity = G.clamp(0.9 - t / 1.8, 0, 1);
    glow.scale.setScalar(r * 3 * ease(t / 0.4)); glow.material.opacity = G.clamp(1 - t / 1.5, 0, 1);
    ring.scale.setScalar(Math.max(1, r * 2.6 * ease(t / 2.5))); ring.material.opacity = G.clamp(0.9 - t / 3, 0, 1);
    for (const s of smoke) { const u = s.userData; s.position.set(Math.cos(u.a) * r * u.rr * 0.8, r * (0.2 + u.h * 0.6) + t * r * 0.04, Math.sin(u.a) * r * u.rr * 0.8); s.scale.setScalar(r * (0.5 + t * 0.04)); s.material.opacity = G.clamp((t - 0.8) / 2, 0, 0.7) * G.clamp((o.life - t) / 6, 0, 1); }
    if (t < 1.8 && Math.random() < 0.6) { g.remove(bolt); bolt.geometry.dispose(); bolt = lightning(r * (0.6 + t * 0.4), 10, c1); g.add(bolt); }
    bolt.material.opacity = G.clamp(1 - t / 1.8, 0, 1);
    return t < o.life;
  } };
  bigFx.push(o);
}
G.Client.fxTest = (f) => onFx(f); G.Client.bigFx = bigFx;
let bigFxLast = performance.now();
function updateBigFx() {
  const nowMs = performance.now(), dt = Math.min(0.5, (nowMs - bigFxLast) / 1000); bigFxLast = nowMs;
  for (let i = bigFx.length - 1; i >= 0; i--) { const o = bigFx[i]; if (!o.update(dt)) { scene.remove(o.g); disposeObj(o.g); bigFx.splice(i, 1); } }
}

function onFx(f) {
  if (onFxFinal(f)) return;
  const [k, x, y, z, r] = f;
  const d = camera.position.distanceTo(toThree(x, y, z));
  if (k === 'x') {
    const n = Math.min(14, 4 + r);
    for (let i = 0; i < n; i++) puff(x + G.rand(-r, r) * 0.3, y + G.rand(-r, r) * 0.3, z + G.rand(0, r * 0.3), { color: 0xffa040, add: true, op: 1, size: r * 0.8 + 2, life: 0.5, grow: 2.5, vz: 3 });
    for (let i = 0; i < n; i++) puff(x + G.rand(-r, r) * 0.4, y + G.rand(-r, r) * 0.4, z + G.rand(0, r * 0.4), { color: 0x3b3835, op: 0.7, size: r * 0.7 + 2, life: 3 + Math.random() * 3, grow: 1.6, vz: 2 + Math.random() * 2 });
    flash(x, y, z, 30 * r, r * 12);
    Audio.boom(d, r);
  } else if (k === 'f') { puff(x, y, z, { color: 0x222222, op: 0.85, size: 7, life: 3, grow: 1.5, vz: 0.3 }); Audio.boom(d * 2, 2); }
  else if (k === 's') puff(x, y, z, { color: 0x555555, op: 0.5, size: 3, life: 2, grow: 2, vz: 1 });
  else if (k === 'ch') {
    // 저거넛 캐논 충전: 붉은 에너지가 모임
    const n0 = Math.round(r * 10);
    for (let i = 0; i < n0; i++) setTimeout(() => puff(x + G.rand(-3, 3), y + G.rand(-3, 3), z + G.rand(-1, 2), { color: 0xff2a1a, add: true, op: 0.9, size: 1 + i * 0.15, life: 0.4, grow: -0.5, vz: 0 }), i * 100);
    Audio.charge(d, r);
  }
  else if (k === 'jx' || k === 'mbx') {
    juggBurst(x, y, z, r, k === 'mbx');
    flash(x, y, z + 20, 60000, r * 20);
    shakeCam(x, y, z, k === 'mbx' ? 3 : 4);
    if (d < r * 6 && !(C.me && C.me.ms) && !C.cine) G.UI.redFlash();
    Audio.boom(d * 0.3, 120);
  }
  else if (k === 'wa') {
    const me = C.me;
    if (me && Math.hypot(me.x - x, me.y - y) < 3000) { G.UI.toast(f[5] === 1 ? '⚠ 저거넛 캐논이 날아옵니다! ' + r + '초 — 대피하세요!' : '⚠ 미사일 접근! ' + r + '초 후 탄착', 'bad'); Audio.siren(); }
  }
  else if (k === 'hd') {
    const len = Math.max(20, r), yaw = f[5], m = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, len, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0x88d8ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.z = Math.PI / 2; const grp = new THREE.Group(); grp.add(m); m.position.x = len / 2; grp.rotation.y = -yaw; toThree(x, y, z, grp.position); scene.add(grp);
    for (let i = 0; i < 10; i++) { const t = i / 9; puff(x + Math.cos(yaw) * len * t, y + Math.sin(yaw) * len * t, z, { color: 0x9fe0ff, add: true, op: 0.8, size: 4, life: 0.5, grow: 1.5, vz: 0 }); }
    let o = 0.8; const iv = setInterval(() => { o -= 0.08; m.material.opacity = o; m.scale.x = m.scale.z = 1 + (0.8 - o) * 4; if (o <= 0) { clearInterval(iv); scene.remove(grp); m.geometry.dispose(); } }, 40);
    Audio.zap(d, 900, 160);
  }
  else if (k === 'hj') {
    const ph = f[5], rr = Math.max(4, r);
    if (ph === 1) { for (let i = 0; i < 30; i++) setTimeout(() => { const a = Math.random() * 6.283; puff(x + Math.cos(a) * rr * 1.5, y + Math.sin(a) * rr * 1.5, z + G.rand(-rr, rr) * 0.5, { color: 0x6fc8ff, add: true, op: 0.9, size: rr * 0.25 + 1, life: 0.5, grow: -0.6, vz: 0 }); }, i * 35); Audio.charge(d, 1.2); }
    else {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, rr * 0.06 + 0.3, 8, 40), new THREE.MeshBasicMaterial({ color: ph === 3 ? 0xbfeaff : 0x3a9cff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
      toThree(x, y, z, ring.position); ring.lookAt(camera.position); scene.add(ring);
      let s0 = ph === 3 ? 2 : 0.3, o = 1; const iv = setInterval(() => { s0 += ph === 3 ? -0.08 : 0.15; o -= 0.06; ring.scale.setScalar(Math.max(0.05, s0)); ring.material.opacity = o; if (o <= 0) { clearInterval(iv); scene.remove(ring); ring.geometry.dispose(); } }, 30);
      for (let i = 0; i < 14; i++) puff(x + G.rand(-rr, rr) * 0.4, y + G.rand(-rr, rr) * 0.4, z + G.rand(-rr, rr) * 0.3, { color: i % 2 ? 0xffffff : 0x55aaff, add: true, op: 1, size: rr * 0.3 + 1, life: 0.6, grow: 2.5, vz: 0 });
      flash(x, y, z, 120, rr * 8); Audio.zap(d, ph === 3 ? 400 : 1200, 300);
    }
  }
  else if (k === 'mb') {
    if (C.me && C.me.ms && f[5] === 1) C.fireCam = { pt: [x, y, z], until: performance.now() / 1000 + 9, label: '⚡ 모선 에너지 캐논 착탄', far: 5000 };
    const hgt = Math.max(100, r), main = f[5] === 1, rad = main ? 260 : 150;
    const g = new THREE.Group(); g.position.set(x, z, y); scene.add(g);
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.6, rad, hgt, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x3aa8ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); outer.position.y = hgt / 2; g.add(outer);
    const mid = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.7, rad * 0.55, hgt, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); mid.position.y = hgt / 2; g.add(mid);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.22, rad * 0.22, hgt, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); core.position.y = hgt / 2; g.add(core);
    const rings = []; for (let k2 = 0; k2 < 6; k2++) { const rg = new THREE.Mesh(new THREE.TorusGeometry(rad * 1.3, rad * 0.08, 8, 40), new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); rg.rotation.x = Math.PI / 2; rg.position.y = hgt * (k2 / 6); g.add(rg); rings.push(rg); }
    const splash = spr(0x9fe0ff, 1, true); splash.position.y = 20; g.add(splash);
    const o = { g, t: 0, update: (dt) => {
      o.t += dt; const t = o.t, a = G.clamp(1 - (t - 3) / 2, 0, 1);
      outer.material.opacity = 0.55 * a; mid.material.opacity = 0.9 * a; core.scale.x = core.scale.z = Math.max(0.01, a) * (1 + Math.sin(t * 40) * 0.15);
      outer.scale.x = outer.scale.z = 1 + t * 0.4;
      for (const rg of rings) { rg.position.y -= dt * hgt * 0.9; if (rg.position.y < 0) rg.position.y += hgt; rg.material.opacity = 0.8 * a; }
      splash.scale.setScalar(rad * 8 * ease(t / 0.5)); splash.material.opacity = G.clamp(1 - t / 2, 0, 1);
      return t < 5.2;
    } };
    bigFx.push(o);
    flash(x, y, z + 50, main ? 15000 : 4000, 3000);
    if (!C.cine && !(C.me && C.me.ms) && Math.hypot(C.me ? C.me.x - x : 1e9, C.me ? C.me.y - y : 0) < 2500) G.UI.redFlash();
    Audio.boom(d * 0.2, 150);
  }
  else if (k === 'shb' || k === 'shx' || k === 'dome') {
    const col = SHIELD_COL[G.clamp(f[5] | 0, 0, 7)], big = k === 'shx';
    for (let i = 0; i < (big ? 18 : 6); i++) puff(x + G.rand(-r, r) * 0.3, y + G.rand(-r, r) * 0.3, z + G.rand(-r, r) * 0.3, { color: i % 2 ? col : 0xffffff, add: true, op: 1, size: (big ? 1.4 : 0.6) + r * 0.25, life: big ? 0.7 : 0.35, grow: 2, vz: big ? 3 : 0 });
    if (k === 'dome') { const rg = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); rg.position.set(x, z, y); rg.lookAt(camera.position); scene.add(rg); let s0 = 1, o = 0.9; const iv = setInterval(() => { s0 += r * 0.15; o -= 0.07; rg.scale.setScalar(s0); rg.material.opacity = o; if (o <= 0) { clearInterval(iv); scene.remove(rg); rg.geometry.dispose(); } }, 30); }
    Audio.zap(d, big ? 300 : 700, big ? 400 : 120);
  }
  else if (k === 'domex') { for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, b0 = Math.random() * 1.4; puff(x + Math.cos(a) * Math.cos(b0) * r, y + Math.sin(a) * Math.cos(b0) * r, z + Math.sin(b0) * r, { color: SHIELD_COL[G.clamp(f[5] | 0, 0, 7)], add: true, op: 1, size: 20, life: 1.5, grow: 1.5, vz: -10 }); } Audio.boom(d * 0.5, 40); }
  else if (k === 'spin' || k === 'stomp') {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 64), new THREE.MeshBasicMaterial({ color: k === 'spin' ? 0xff6a30 : 0xd8c8a8, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: k === 'spin' ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, z + (k === 'spin' ? 0 : 0.3), y); scene.add(ring);
    let s0 = r * 0.2, o = 0.9; const iv = setInterval(() => { s0 += r * 0.07; o -= 0.05; ring.scale.setScalar(s0); ring.material.opacity = Math.max(0, o); if (o <= 0) { clearInterval(iv); scene.remove(ring); ring.geometry.dispose(); } }, 30);
    if (k === 'stomp') for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283; puff(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4, z + 1, { color: 0x8a7a60, op: 0.8, size: r * 0.18, life: 2.5, grow: 2, vz: 3 }); }
    shakeCam(x, y, z, k === 'stomp' ? 2 : 1); Audio.boom(d, k === 'stomp' ? 30 : 10);
  }
  else if (k === 'pn') { for (let i = 0; i < 12; i++) puff(x + G.rand(-r, r) * 0.3, y + G.rand(-r, r) * 0.3, z + G.rand(-r, r) * 0.3, { color: i % 2 ? 0xffd080 : 0xff5020, add: true, op: 1, size: r * 0.5, life: 0.4, grow: 2.5, vz: 1 }); flash(x, y, z, 80, r * 10); shakeCam(x, y, z, 1.5); Audio.boom(d, 15); }
  else if (k === 'msw') { const yaw = f[5]; for (let i = -6; i <= 6; i++) { const a = yaw + i * 0.15; puff(x + Math.cos(a) * r * 0.5 - Math.cos(yaw) * r * 0.4, y + Math.sin(a) * r * 0.5 - Math.sin(yaw) * r * 0.4, z, { color: 0x9fefff, add: true, op: 1, size: 1.6, life: 0.3, grow: 1, vz: 0 }); } Audio.zap(d, 1400, 400); }
  else if (k === 'rb') { applyRestored(f[5]); for (let i = 0; i < 6; i++) puff(x + G.rand(-10, 10), y + G.rand(-10, 10), z + G.rand(0, Math.max(5, r)), { color: 0xd8d0c0, op: 0.6, size: 6, life: 2.5, grow: 1.5, vz: 1 }); }
  else if (k === 'ab') { for (let i = 0; i < 8; i++) puff(x + G.rand(-r, r) * 0.3, y + G.rand(-r, r) * 0.3, z + G.rand(-r, r) * 0.3, { color: i % 2 ? 0xaee8ff : 0x3a8cff, add: true, op: 0.9, size: r * 0.6 + 2, life: 0.4, grow: 2, vz: 0 }); flash(x, y, z, 40, 60); Audio.zap(d, 300, 80); }
  else if (k === 'tb') {
    const hgt = Math.max(40, r || 650), bm = new THREE.Mesh(new THREE.CylinderGeometry(4, 6, hgt, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x66c8ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    bm.position.set(x, z + hgt / 2, y); scene.add(bm);
    for (let i = 0; i < 16; i++) puff(x + G.rand(-4, 4), y + G.rand(-4, 4), z + G.rand(0, 4), { color: 0x9fe0ff, add: true, op: 1, size: 3, life: 0.8, grow: 2, vz: G.rand(2, 12) });
    let o = 0.85; const iv = setInterval(() => { o -= 0.05; bm.material.opacity = o; bm.scale.x = bm.scale.z = 1 + (0.85 - o) * 2; if (o <= 0) { clearInterval(iv); scene.remove(bm); bm.geometry.dispose(); } }, 40);
    flash(x, y, z + 5, 80, 80); Audio.zap(d, 600, 200);
  }
  else if (k === 'tr') puff(x, y, z, { color: 0x55ccff, add: true, op: 0.8, size: 1.4, life: 0.35, grow: 1.5, vz: 0 });
  else if (k === 'wp') { for (let i = 0; i < 14; i++) puff(x + G.rand(-3, 3), y + G.rand(-3, 3), z + G.rand(-1, 2), { color: i % 2 ? 0xffffff : 0x55aaff, add: true, op: 1, size: 2 + Math.random() * 3, life: 0.6, grow: 3, vz: G.rand(-1, 3) }); flash(x, y, z, 60, 40); Audio.zap(d, 900, 120); }
  else if (k === 'gv') { for (let i = 0; i < 12; i++) puff(x + G.rand(-r, r) * 0.5, y + G.rand(-r, r) * 0.5, z + G.rand(0, r * 0.5), { color: 0xa040ff, add: true, op: 0.9, size: r * 0.5, life: 0.7, grow: 2.5, vz: 6 }); flash(x, y, z, 30, 50); Audio.zap(d, 200, 60); }
  else if (k === 'sw') { const yaw = f[5]; for (let i = -3; i <= 3; i++) { const a = yaw + i * 0.22; puff(x + Math.cos(a) * 2.5, y + Math.sin(a) * 2.5, z, { color: 0xff4fd8, add: true, op: 1, size: 0.9, life: 0.22, grow: 1, vz: 0 }); } Audio.zap(d, 1600, 300); }
  else if (k === 'bd') {
    applyDestroyed(f[5]);
    for (let i = 0; i < 18; i++) puff(x + G.rand(-12, 12), y + G.rand(-12, 12), z + G.rand(0, Math.max(5, r)), { color: i % 3 ? 0x8a8378 : 0x5a554e, op: 0.85, size: 8 + Math.random() * 8, life: 5 + Math.random() * 3, grow: 2, vz: 2 + Math.random() * 3 });
    Audio.boom(d, 25);
  }
  else if (k === 'bda') {
    // 대규모 붕괴: 반경 내 건물을 한 번에 잔해로 (개별 이펙트 대신)
    const Wd = W(), T = Wd.T, rt = Math.ceil(r / T), cx = Math.floor(x / T), cy = Math.floor(y / T);
    for (let dy = -rt; dy <= rt; dy++) for (let dx = -rt; dx <= rt; dx++) { if (dx * dx + dy * dy > rt * rt) continue; const tx = cx + dx, ty = cy + dy; if (tx >= 0 && ty >= 0 && tx < Wd.W && ty < Wd.H) applyDestroyed(ty * Wd.W + tx); }
    for (let i = 0; i < 16; i++) puff(x + G.rand(-r, r) * 0.6, y + G.rand(-r, r) * 0.6, z + G.rand(0, r * 0.15), { color: i % 3 ? 0x8a8378 : 0x5a554e, op: 0.8, size: r * 0.25 + 10, life: 7, grow: 1.8, vz: 4 });
  }
  else if (k === 'bl') { for (let i = 0; i < 6; i++) puff(x + G.rand(-r, r) * 0.4, y + G.rand(-r, r) * 0.4, z + G.rand(-1, 1), { color: 0x66ccff, add: true, op: 0.9, size: 1.2 + r * 0.6, life: 0.5, grow: 2.5, vz: 1 }); flash(x, y, z, 8, 25); Audio.noise(0.15, 0.08 / (1 + d / 60), 4000); }
  else if (k === 'i') puff(x, y, z, { color: 0x9a8f7a, op: 0.5, size: 0.6, life: 0.6, grow: 2, vz: 0.5 });
  else if (k === 'm') puff(x, y, z, { color: 0xffd080, add: true, op: 1, size: 0.6, life: 0.15 });
  else if (k === 'b') puff(x, y, z + 1, { color: 0x8a1010, op: 0.8, size: 0.5, life: 0.5, grow: 2 });
  else if (k === 'w') {
    const d0 = G.VEHICLES[r];
    if (!d0) return;
    const m = box(d0.L * 0.9, Math.min(2, d0.H * 0.5), Math.min(d0.W, 6), mat('#1a1715', { roughness: 1 }));
    toThree(x, y, z + 0.5, m.position); m.rotation.y = -(f[5] || 0);
    scene.add(m); wrecks.push({ m, t: 0, x, y, z });
  } else if (k === 'n') {
    const th = f[5] === 1 ? 'jugg' : f[5] === 2 ? 'mother' : 'nuke';
    if (C.me && C.me.ms && (r === 1000 || th === 'mother') && !C.fireCam) C.fireCam = { pt: [x, y, z], until: performance.now() / 1000 + 9, label: th === 'mother' ? '⚡ 모선 에너지 캐논 착탄' : '☢ 핵탄두 착탄', far: r * 3.2 };
    mushroom(x, y, z, r * (th === 'mother' ? 0.8 : th === 'jugg' ? 0.9 : 1.1), th);
    if (th === 'jugg') { const beam = new THREE.Mesh(new THREE.CylinderGeometry(60, 160, 8000, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); beam.position.set(x, z + 4000, y); scene.add(beam); let o = 0.85; const iv = setInterval(() => { o -= 0.03; beam.material.opacity = o; beam.scale.x = beam.scale.z = 1 + (0.85 - o) * 4; if (o <= 0) { clearInterval(iv); scene.remove(beam); beam.geometry.dispose(); } }, 60); }
    flash(x, y, z + 300, 150000, 12000);
    shakeCam(x, y, z, th === 'nuke' ? 6 : 9);
    if (!(C.me && C.me.ms) && d < 25000) G.UI.nukeFlash();
    Audio.boom(0, 120);
  }
}

// ============================================================ 스냅샷 / 보간
function onSnap(m) {
  const now = performance.now() / 1000;
  const est = m.tm - now;
  C.offset = C.offset === null ? est : C.offset + (est - C.offset) * 0.1;
  if (est > C.offset) C.offset = est;
  const map = new Map();
  for (const e of m.e) map.set(e[1], e);
  C.snaps.push({ tm: m.tm, map, recv: now });
  if (C.snaps.length > 8) C.snaps.shift();
  if (C.me && m.me) {
    if (C.lastHits >= 0 && m.me.hits > C.lastHits) hitMarker(m.me.kills > C.lastKills);
    C.lastHits = m.me.hits; C.lastKills = m.me.kills;
  }
  C.me = m.me;
  C.projSnap = { list: m.p, recv: now };
  darkPortals(m.dp || []);
  C.pickups = m.k;
  for (const f of m.fx) onFx(f);
}
const lerpA = (a, b, k) => a + G.angNorm(b - a) * k;
const _q0 = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _v = new THREE.Vector3();
function updateEntities(now) {
  if (C.snaps.length < 1) return;
  const rt = now + C.offset - 0.11;
  let s0 = C.snaps[0], s1 = C.snaps[C.snaps.length - 1];
  for (let i = 0; i < C.snaps.length - 1; i++) if (C.snaps[i].tm <= rt && C.snaps[i + 1].tm >= rt) { s0 = C.snaps[i]; s1 = C.snaps[i + 1]; break; }
  const k = s1.tm > s0.tm ? G.clamp((rt - s0.tm) / (s1.tm - s0.tm), 0, 1.2) : 1;
  const seen = new Set();
  for (const [id, b] of s1.map) {
    seen.add(id);
    const a = s0.map.get(id) || b;
    let r = C.ents.get(id);
    const sig = b[0] === 'v' ? 'v' + b[2] : 'h' + b[9] + ':' + humanEra(b[9], b[8]);
    if (!r || r.sig !== sig) {
      if (r) { scene.remove(r.obj); if (r.onRemove) r.onRemove(); }
      const obj = b[0] === 'h' ? mkHuman(b[9], b[8], typeof b[12] === 'number' ? b[12] : 0) : mkVehicle(b[2], b[12], b[15]);
      r = { obj, sig, type: b[0], fac: b[0] === 'h' ? b[8] : b[12] };
      scene.add(obj);
      C.ents.set(id, r);
    }
    r.data = b;
    const o = r.obj, u = o.userData;
    if (b[0] === 'h') {
      const x = G.lerp(a[2], b[2], k), y = G.lerp(a[3], b[3], k), z = G.lerp(a[4], b[4], k);
      o.position.set(x, z, y);
      o.rotation.set(0, -lerpA(a[5], b[5], k), 0);
      const flags = b[11], moving = flags & 1, dead = flags & 4;
      const sw = moving ? Math.sin(now * 9 + id) * 0.6 : 0;
      u.legs[0].rotation.z = sw; u.legs[1].rotation.z = -sw;
      u.arms.rotation.z = b[6];
      u.gun.scale.x = b[10] >= 0 ? WLEN[b[10]] : 0.01;
      u.chute.visible = !!(flags & 2);
      if ((flags & 512) || u.odm) odmVisual(o, u, b, flags, now, id);
      { const st = b[13] === undefined ? -1 : b[13];
        if (st !== u.shTier) { u.shWrap.clear(); u.shTier = st; if (st >= 0) { u.shObj = mkShield(st, 1); u.shWrap.add(u.shObj); } }
        const up = !!(flags & 16);
        if (u.shObj) {
          u.shObj.visible = up || st === 2;
          if (st === 2 && u.shObj.userData.panel) { const pn = u.shObj.userData.panel; const tgt = up ? 1 : 0.01; pn.scale.y = pn.scale.z = G.lerp(pn.scale.y || 0.01, tgt, 0.25); pn.visible = pn.scale.y > 0.05; u.shWrap.position.set(up ? 0.42 : 0.2, up ? 1.15 : 1.05, up ? -0.28 : -0.32); }
          if (u.shObj.userData.spin) u.shObj.userData.spin.rotation.x += 0.08;
          if (st >= 3) u.shObj.children.forEach((c) => { if (c.material && c.material.opacity !== undefined && c.material.blending === THREE.AdditiveBlending) c.material.opacity = Math.min(1, c.material.opacity * 0 + 0.3 + Math.sin(now * 6) * 0.05 + (c.geometry.type === 'RingGeometry' ? 0.6 : 0)); });
        }
        if (flags & 32) o.rotation.z = Math.sin(now * 20) * 0.1;
        // 반중력 기동: 고속 비행 자세 + 네온 궤적
        const fast = flags & 64, dashing = flags & 128;
        const lean = dashing ? -1.25 : fast && z - W().ground(x, y) > 1.5 ? -0.7 : 0;
        r.lean = G.lerp(r.lean || 0, lean, 0.2); o.rotation.z = r.lean;
        if (fast || dashing || (r.trail && r.trail.n > 0)) {
          if (!r.trail) { const N = 40, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 2 * 3), 3)); const idx = []; for (let i = 0; i < N - 1; i++) { const a0 = i * 2; idx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2); } geo.setIndex(idx); const line = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); line.frustumCulled = false; scene.add(line); const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xff3aa0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); head.scale.setScalar(1.6); scene.add(head); r.trail = { pts: [], n: 0, line, head, N }; r.onRemove = () => { scene.remove(line, head); geo.dispose(); }; }
          const T = r.trail;
          if (fast || dashing) T.pts.unshift(new THREE.Vector3(x, z + 1.1, y)); else { T.pts.pop(); T.pts.pop(); }
          if (T.pts.length > T.N) T.pts.length = T.N;
          T.n = T.pts.length;
          const pa = T.line.geometry.attributes.position, ca = T.line.geometry.attributes.color, base = new THREE.Color(0xff2a90), hot = new THREE.Color(0xffd8f0), side = new THREE.Vector3(), dirv = new THREE.Vector3(), tc = new THREE.Vector3();
          for (let i = 0; i < T.N; i++) {
            const q = T.pts[Math.min(i, Math.max(0, T.n - 1))] || new THREE.Vector3(x, z + 1.1, y), q2 = T.pts[Math.min(i + 1, Math.max(0, T.n - 1))] || q;
            dirv.subVectors(q, q2); if (dirv.lengthSq() < 1e-6) dirv.set(1, 0, 0); tc.subVectors(camera.position, q);
            side.crossVectors(dirv, tc).normalize();
            const camD = tc.length(), f = (T.n ? Math.max(0, 1 - i / Math.max(1, T.n)) : 0) * G.clamp((camD - 4) / 10, 0, 1), wdt = Math.min((dashing ? 0.4 : 0.24) * (0.25 + 0.75 * f), camD * 0.004);
            pa.setXYZ(i * 2, q.x + side.x * wdt, q.y + side.y * wdt, q.z + side.z * wdt); pa.setXYZ(i * 2 + 1, q.x - side.x * wdt, q.y - side.y * wdt, q.z - side.z * wdt);
            const c = base.clone().lerp(hot, i < 2 ? 0.4 : 0).multiplyScalar(f * 0.85);
            ca.setXYZ(i * 2, c.r, c.g, c.b); ca.setXYZ(i * 2 + 1, c.r, c.g, c.b);
          }
          pa.needsUpdate = ca.needsUpdate = true; T.line.geometry.setDrawRange(0, Math.max(0, (T.n - 1) * 6));
          T.head.position.set(x, z + 1.1, y); T.head.visible = !!(fast || dashing); T.head.scale.setScalar(dashing ? 3 : 1.6);
        }
      }
      o.rotation.z = dead ? Math.PI / 2 : 0;
      if (dead) o.position.y += 0.25;
      r.pos = { x, y, z }; r.name = typeof b[12] === 'string' ? b[12] : null;
      o.visible = !(C.fp && C.me && id === C.me.e);
    } else {
      const x = G.lerp(a[3], b[3], k), y = G.lerp(a[4], b[4], k), z = G.lerp(a[5], b[5], k);
      o.position.set(x, z, y);
      const d = G.VEHICLES[b[2]];
      if (b[16]) {
        _q0.set(...(a[16] || b[16])); _q1.set(...b[16]);
        o.quaternion.slerpQuaternions(_q0, _q1, Math.min(1, k));
      } else if (d.kind === 'ground') {
        const yaw = lerpA(a[6], b[6], k), cy = Math.cos(yaw), sy = Math.sin(yaw);
        const gf = W().ground(x + cy * d.L * 0.4, y + sy * d.L * 0.4), gb = W().ground(x - cy * d.L * 0.4, y - sy * d.L * 0.4);
        const gl = W().ground(x + sy * d.W * 0.4, y - cy * d.W * 0.4), gr = W().ground(x - sy * d.W * 0.4, y + cy * d.W * 0.4);
        o.rotation.set(Math.atan2(gl - gr, d.W * 0.8), -yaw, Math.atan2(gf - gb, d.L * 0.8), 'YZX');
        o.position.y = (gf + gb) / 2;
      } else o.rotation.set(lerpA(a[8], b[8], k), -lerpA(a[6], b[6], k), lerpA(a[7], b[7], k), 'YZX');
      if (u.turret) u.turret.rotation.y = -G.angNorm(lerpA(a[9], b[9], k) - lerpA(a[6], b[6], k));
      if (u.barrel) u.barrel.rotation.z = u.launcher ? 0.6 : b[10];
      if (u.ring) u.ring.rotation.z += 0.02;
      if (u.bridge) { const inB = !!(C.me && C.me.v === id && !C.shipOut); if (u.bridge.group.visible !== inB) { u.bridge.group.visible = inB; (u.hideIn || []).forEach((m) => (m.visible = !inB)); } }
      if (u.sat) {
        u.spin.rotation.y += 0.03;
        const gz = Math.max(W().surface(x, y), W().buildingH(x, y)), hgt = Math.max(1, z - gz);
        u.beam.scale.y = hgt; u.dome.position.y = -hgt; u.dome.visible = !!(b[13] & 16);
        u.dome.material.opacity = 0.05 + Math.sin(now * 3) * 0.02;
      }
      if (u.rotor) { u.rotor.rotation.y += 0.6; u.trotor.rotation.z += 0.8; }
      if (u.ship) {
        o.rotation.z += Math.sin(now * 0.5 + id) * 0.012 * Math.min(1, 40 / d.L);
        const yaw = b[6], spd = b[14];
        if (Math.abs(spd) > 2 && z > -5 && z < 5 && Math.random() < 0.5) { const sx = x - Math.cos(yaw) * d.L * 0.5, sy = y - Math.sin(yaw) * d.L * 0.5; puff(sx + G.rand(-2, 2), sy + G.rand(-2, 2), 0.3, { color: 0xffffff, op: 0.55, size: d.W * 0.5, life: 5, grow: 2.5, vz: 0 }); }
        if (Math.abs(spd) > 6 && z > -5 && Math.random() < 0.3) puff(x + Math.cos(yaw) * d.L * 0.47, y + Math.sin(yaw) * d.L * 0.47, 0.8, { color: 0xffffff, op: 0.5, size: d.W * 0.4, life: 1.2, grow: 1.5, vz: 1 });
      }
      if (u.prop) u.prop.rotation.x += 0.9;
      if (u.mech) animMech(o, u, b, now, id, lerpA(a[6], b[6], k));
      else if (u.stinger) animStinger(o, u, b, now, id);
      else if (u.saurer) animSaurer(o, u, b, now, id);
      else if (u.mad) animMad(o, u, b, now, id);
      else if (u.alien) animAlien(o, u, b, now, id);
      if (u.pod) { o.visible = !((b[18] || 0) & 1); if (o.visible && u.pod === 'h') o.position.y += Math.sin(now * 2 + id) * 0.6; }
      if (u.ufo) u.ufo.rotation.y += 0.05;
      if (u.ab) { const s = G.clamp(b[14] / d.speed, 0.2, 1.2); u.ab.scale.set(1, s * 1.5, 1); u.ab.material.opacity = 0.4 + s * 0.4; }
      if (b[11] < 0.3 && Math.random() < 0.15) puff(x, y, z + 1, { color: 0x222222, op: 0.6, size: 3, life: 2.5, grow: 2, vz: 2 });
      r.pos = { x, y, z }; r.name = b[17]; r.vt = b[2];
    }
  }
  for (const [id, r] of C.ents) if (!seen.has(id)) { scene.remove(r.obj); if (r.onRemove) r.onRemove(); C.ents.delete(id); }
  // 투사체
  if (C.projSnap) {
    const dt = now - C.projSnap.recv, seenP = new Set();
    for (const p of C.projSnap.list) {
      if (C.me && p[8] === C.me.e && !C.me.v && (p[1] === 0 || p[1] === 5 || p[1] === 8)) continue;
      seenP.add(p[0]);
      let r = C.projs.get(p[0]);
      if (!r) { r = { obj: mkProj(p[1]), kind: p[1] }; scene.add(r.obj); C.projs.set(p[0], r); if (p[1] === 0 && Math.random() < 0.3) Audio.shot(camera.position.distanceTo(toThree(p[2], p[3], p[4])), 0); else if (p[1] !== 0) Audio.shot(camera.position.distanceTo(toThree(p[2], p[3], p[4])), 1); }
      const x = p[2] + p[5] * dt, y = p[3] + p[6] * dt, z = p[4] + p[7] * dt - (p[1] === 4 || p[1] === 2 ? 4.9 * dt * dt : 0);
      r.obj.position.set(x, z, y);
      if (p[1] === 10) r.obj.visible = camera.position.distanceTo(r.obj.position) > 160; // 카메라 바로 앞 거대 포탄은 숨김 (화면이 붉게 덮이지 않게)
      _v.set(x + p[5], z + p[7], y + p[6]);
      r.obj.lookAt(_v);
      if (p[1] === 10 && r.obj.visible) puff(x, y, z, { color: 0xff3020, add: true, op: 0.8, size: 10, life: 1.5, grow: 2, vz: 0 });
      if (p[1] === 13 && Math.random() < 0.8) puff(x, y, z, { color: 0xdddddd, op: 0.6, size: 0.7, life: 1.2, grow: 2.5, vz: 0.2 });
      if (p[1] === 12) puff(x, y, z, { color: Math.random() < 0.5 ? 0xff30c0 : 0x8a30ff, add: true, op: 0.9, size: 18, life: 1.2, grow: 2, vz: 0 });
      if (C.me && C.me.ms && p[8] === C.me.ms && p[1] === 10 && !C.fireCam && !(C.fcSeen = C.fcSeen || new Set()).has(p[0]) && (C.me.st || C.me.vt === 'mothership')) { C.fcSeen.add(p[0]); C.fireCam = { pid: p[0], until: now + 40, label: '⚡ 저거넛 캐논 추적' }; }
      if (p[1] === 3 && Math.random() < 0.9) puff(x, y, z, { color: 0xdddddd, op: 0.6, size: 3, life: 4, grow: 2.5, vz: 0.3 });
      if (p[1] === 7 && Math.random() < 0.6) puff(x, y, z > -4 ? 0.2 : z, { color: 0xffffff, op: 0.5, size: z > -4 ? 1.5 : 0.8, life: 3, grow: 2, vz: z > -4 ? 0 : 2 });
      if ((p[1] === 1 || p[1] === 3 || p[1] === 6) && Math.random() < 0.7) puff(x, y, z, { color: 0xcccccc, op: 0.5, size: 1.2, life: 1.5, grow: 2, vz: 0.2 });
    }
    for (const [id, r] of C.projs) if (!seenP.has(id)) { scene.remove(r.obj); C.projs.delete(id); }
  }
}

// ============================================================ 입력
const view = renderer.domElement;
view.addEventListener('click', () => { if (!C.touch && !G.UI.anyOpen() && C.built) view.requestPointerLock(); });
document.addEventListener('pointerlockchange', () => { if (C.touch) return; C.locked = document.pointerLockElement === view; $('clickhint').style.display = C.locked || !C.built ? 'none' : 'block'; });
document.addEventListener('mousemove', (e) => {
  if (!C.locked) return;
  const inJet = C.me && C.me.vt && G.VEHICLES[C.me.vt].kind === 'jet' && !C.assist;
  if (inJet) {
    C.stick[0] = G.clamp(C.stick[0] + e.movementY * 0.004 * (C.invert ? 1 : -1) * -1, -1, 1);
    C.stick[1] = G.clamp(C.stick[1] + e.movementX * 0.004, -1, 1);
  } else {
    C.yaw += e.movementX * C.sens;
    C.pitch = G.clamp(C.pitch - e.movementY * C.sens * (C.invert ? -1 : 1), -1.35, 1.2);
  }
});
document.addEventListener('mousedown', (e) => { if (!C.locked) return; if (e.button === 0) C.mouse.l = true; if (e.button === 2) { C.mouse.r = true; if (C.me && !C.me.v) C.ads = true; } if (e.button === 1) C.mouse.m = true; Audio.init(); });
document.addEventListener('mouseup', (e) => { if (e.button === 0) C.mouse.l = false; if (e.button === 2) { C.mouse.r = false; if (!C.touch) C.ads = false; } if (e.button === 1) C.mouse.m = false; });
document.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('wheel', (e) => { if (!C.locked) return; C.camDist = G.clamp(C.camDist * (e.deltaY > 0 ? 1.12 : 0.9), 2.5, 60); });
addEventListener('keydown', (e) => {
  const tag = e.target.tagName;
  const chatIn = $('chatin');
  if (e.target === chatIn) {
    if (e.key === 'Enter') { const v = chatIn.value.trim(); if (v) G.Net.send({ t: 'chat', msg: v, ch: C.chatCh }); chatIn.value = ''; chatIn.blur(); chatIn.classList.add('hidden'); if (!C.touch) view.requestPointerLock(); }
    else if (e.key === 'Escape') { chatIn.blur(); chatIn.classList.add('hidden'); }
    else if (e.key === 'Tab') { e.preventDefault(); C.chatCh = C.chatCh === 'nation' ? 'all' : 'nation'; chatIn.placeholder = C.chatCh === 'nation' ? '[국가 채널]' : '[전체 채널]'; }
    return;
  }
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') { if (e.key === 'Escape') e.target.blur(); return; }
  if (!C.built || !G.S) return;
  const UI = G.UI;
  if (e.code === 'Escape' && C.cine) { (C.cineMod || Cine).stop(); return; }
  if (e.code === 'Escape') { UI.closeAll(); return; }
  if (e.code === 'Enter') { C.keys = {}; chatIn.classList.remove('hidden'); document.exitPointerLock(); setTimeout(() => chatIn.focus(), 0); return; }
  const panelKey = { Tab: 'nation', KeyT: 'tech', KeyC: 'career', KeyJ: 'missions', KeyK: 'command' }[e.code];
  if (panelKey && !(e.code === 'KeyC' && C.me && C.me.vt)) { e.preventDefault(); if (UI.open && UI.tab === panelKey) UI.closeAll(); else { document.exitPointerLock(); UI.openPanel(panelKey); } return; }
  if (e.code === 'Backquote' && G.S.player && G.S.player.admin) { e.preventDefault(); if (UI.open && UI.tab === 'admin') UI.closeAll(); else { document.exitPointerLock(); UI.openPanel('admin'); } return; }
  if (e.code === 'KeyY') { e.preventDefault(); if (!$('modal').classList.contains('hidden') && UI.modalKind === 'sat') UI.closeAll(); else { document.exitPointerLock(); UI.openSat(); } return; }
  if (e.code === 'KeyH') { satFire(); return; }
  if (e.code === 'KeyP') { G.Net.act('emergency'); return; }
  if (e.code === 'KeyB' && C.me && C.me.anc && !C.me.anc.mad) { document.exitPointerLock(); UI.cpcMode = true; UI.openBigmap(); return; }
  if (e.code === 'KeyL' && e.shiftKey && C.me && C.me.war) { if (C.me.wdark && C.me.wdark.open) G.Net.act('warDark', { op: 'close' }); else { document.exitPointerLock(); UI.darkMode = true; UI.openBigmap(); } return; }
  if (e.code === 'KeyL') { if (e.shiftKey || (C.me && C.me.dark)) { if (C.me && C.me.dark) G.Net.act('dark'); else { document.exitPointerLock(); UI.darkMode = true; UI.openBigmap(); } } else G.Net.act('darkGate'); return; }
  if (e.code === 'KeyU') { G.Net.act('crewUp'); return; }
  if (e.code === 'KeyI') { G.Net.act('sonar'); return; }
  if (e.code === 'KeyO') { const n = G.S.nations[G.S.player.nation]; if (n && n.mother && !(C.me && (C.me.ab || C.me.st))) G.Net.act('msBoard'); else if (n && n.mother) G.UI.toast('이미 모선에 타고 있습니다.', 'info'); else G.UI.toast('출격한 모선이 없습니다. (병기창 → 모선 출격)', 'bad'); return; }
  if (e.code === 'KeyN' && C.me && C.me.pod) { G.Net.act('pod', { op: e.shiftKey ? 'dock' : 'mode' }); return; }
  if (e.code === 'KeyN' && C.me && C.me.pods) { G.Net.act('pod', { op: e.shiftKey ? 'recall' : 'launch' }); return; }
  if (e.code === 'KeyN' && G.S.player && G.S.player.missions.length > 1) { UI.trackIdx = (UI.trackIdx + 1) % G.S.player.missions.length; return; }
  if (e.code === 'KeyM') { const bm = $('bigmap'); if (bm.classList.contains('hidden')) { document.exitPointerLock(); UI.openBigmap(); } else bm.classList.add('hidden'); return; }
  if (UI.anyOpen()) return;
  C.keys[e.code] = true;
  if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
  const inJet = C.me && C.me.vt && G.VEHICLES[C.me.vt].kind === 'jet';
  if (e.code === 'KeyE' && !inJet) G.Net.act('enter');
  if (e.code === 'KeyG') { if (C.me && !C.me.v && G.S.player && G.S.nations[G.S.player.nation] && G.S.nations[G.S.player.nation].techs.inf_odm) G.Net.act('odm', { op: 'toggle' }); else G.Net.act('enter'); }
  if (e.code === 'KeyF' && !(C.me && C.me.mech)) useKey();
  if (e.code === 'KeyV' && C.fireCam) { C.fireCam = null; return; }
  if (e.code === 'KeyV') { if (C.me && C.me.vt && G.VEHICLES[C.me.vt].kind === 'ship' && !G.VEHICLES[C.me.vt].mother) { C.shipOut = !C.shipOut; G.UI.toast(C.shipOut ? '외부 시점' : '🚢 함교 내부 시점', 'info'); } else C.fp = !C.fp; }
  if (e.code === 'KeyR' && !(C.me && C.me.v)) G.Net.act('reload');
  if (C.me && C.me.anc) { const kk = e.code.startsWith('Digit') ? e.code.slice(5) : e.code === 'Minus' ? '-' : e.code === 'Equal' ? '=' : null; const S0 = kk && (C.me.anc.mad ? G.MAD_SKILLS : G.ANC_SKILLS).find((q) => q[1] === kk); if (S0) { G.Net.act('anc', { sk: S0[0] }); return; } }
  if (/^Digit[1-8]$/.test(e.code) && !(C.me && C.me.v)) G.Net.act('weapon', { v: +e.code.slice(5) - 1 });
  if (e.code === 'KeyQ' && C.me && C.me.odm && !C.me.v) { G.Net.act('odm', { op: 'weap' }); return; }
  if (e.code === 'KeyQ' && !(C.me && C.me.v)) { const p = G.S.player; G.Net.act('weapon', { v: (p.cur + 1) % p.weapons.length }); }
});
addEventListener('keyup', (e) => { C.keys[e.code] = false; });
addEventListener('blur', () => { C.keys = {}; C.mouse.l = C.mouse.r = C.mouse.m = false; });

function nearPoints() {
  const me = C.me;
  if (!me) return {};
  const c = W().cities[W().provAt(me.x, me.y)], out = {};
  if (Math.hypot(me.x - c.hq.x, me.y - c.hq.y) < 45) out.hq = c;
  if (Math.hypot(me.x - c.armory.x, me.y - c.armory.y) < 60) out.armory = c;
  if (Math.hypot(me.x - c.shop.x, me.y - c.shop.y) < 40) out.shop = c;
  const on = G.S.provinces[c.id].owner >= 0 ? G.S.nations[G.S.provinces[c.id].owner] : null;
  if (on) for (const [m, tch] of [['bus', 'trn_bus'], ['metro', 'trn_subway'], ['rail', 'trn_rail']]) if (on.techs[tch] && Math.hypot(me.x - c.stations[m].x, me.y - c.stations[m].y) < 28) out.station = { c, mode: m };
  return out;
}
G.Client.nearPoints = nearPoints;
function useKey() {
  if (C.me && C.me.room) {
    const pt = roomPoint(); if (!pt) return;
    const [key] = pt;
    if (key === 'warmech') { document.exitPointerLock(); G.UI.openWarMech(); return; }
    if (key.startsWith('ui:')) { document.exitPointerLock(); G.UI.openPanel(key.slice(3)); return; }
    if (key === 'hq') { G.Net.act('hq'); document.exitPointerLock(); return; }
    if (key === 'launch' || key === 'fleetship') { document.exitPointerLock(); G.UI.openLaunch(key); return; }
    G.Net.act('roomUse', { v: key }); return;
  }
  if (C.me && C.me.v && C.me.vt && G.VEHICLES[C.me.vt].sub) return G.Net.act('enterRoom');
  if (C.me && C.me.ms && (C.me.ab || C.me.st)) return G.Net.act('msUse');
  if (!C.me || C.me.v) return;
  const np = nearPoints();
  if (C.me.odm && C.me.odm.city && !np.station && !np.hq && !np.armory && !np.shop) return G.Net.act('odm', { op: 'supply' });
  document.exitPointerLock();
  if (np.station) G.Net.act('transitList', { mode: np.station.mode });
  else if (np.hq) G.Net.act('hq');
  else if (np.armory) G.UI.openArmory(np.armory.id);
  else if (np.shop) G.UI.openShop(np.shop.id);
}

// 조준점: 카메라 중심 광선 → 지형/건물/엔티티
const camDir = new THREE.Vector3();
function satFire() {
  if (!G.UI.canSat()) return G.UI.toast('반중력 위성 조종 권한이 없습니다.', 'bad');
  if (performance.now() - (C.satT || 0) < 400) return;
  C.satT = performance.now(); C.satAim = true; const a = aimPoint(); C.satAim = false;
  G.Net.act('sat', { op: 'fire', x: a[0], y: a[1], z: a[2] });
}
function aimPoint() {
  camera.getWorldDirection(camDir);
  const o = camera.position;
  const ox = o.x, oy = o.z, oz = o.y, dx = camDir.x, dy = camDir.z, dz = camDir.y;
  const mv = C.me && C.me.v && C.ents.get(C.me.v);
  const warM = mv && G.VEHICLES[mv.vt] && G.VEHICLES[mv.vt].war;
  let best = warM ? 30000 : C.me && C.me.ms && C.me.st ? 30000 : C.satAim ? 5000 : mv && (mv.vt === 'tel' || mv.vt === 'mlrs') ? 20000 : C.me && C.me.w === 'jcannon' ? 5000 : 1500;
  // 워 메카: 카메라와 기체 사이(자기 몸)는 건너뛰고, 그 너머의 지형·적을 조준 → 위아래 자유롭게 내려다보면 땅을 쏨
  const tMin = warM && mv.pos ? Math.max(0, Math.hypot(mv.pos.x - ox, mv.pos.y - oy, mv.pos.z + G.VEHICLES[mv.vt].H * 0.5 - oz) - G.VEHICLES[mv.vt].L * 0.3) : 0;
  for (const [id, r] of C.ents) {
    if (!r.pos || id === (C.me && C.me.e) || id === (C.me && C.me.v) || (r.vt && (G.VEHICLES[r.vt].fixed || G.VEHICLES[r.vt].pod) && warM)) continue;
    const cz = r.type === 'h' ? r.pos.z + 0.9 : r.pos.z + 1, rad = r.type === 'h' ? 0.5 : Math.max(G.VEHICLES[r.vt].L, 4) * 0.4;
    const fx = r.pos.x - ox, fy = r.pos.y - oy, fz = cz - oz, t = fx * dx + fy * dy + fz * dz;
    if (t < tMin || t > best) continue;
    const d2 = fx * fx + fy * fy + fz * fz - t * t;
    if (d2 < rad * rad) best = t;
  }
  let t = Math.max(0.5, tMin);
  while (t < best) {
    if (W().blocked3(ox + dx * t, oy + dy * t, oz + dz * t) || oz + dz * t < 0) { best = t; break; }
    t += t < 60 ? 0.5 : t < 300 ? 2 : t < 2000 ? 5 : t < 8000 ? 25 : 60;
  }
  return [ox + dx * best, oy + dy * best, oz + dz * best];
}

let inT = 0;
function sendInput(dt) {
  inT -= dt;
  if (inT > 0 || !C.me) return;
  inT = 1 / 30;
  const k = C.keys;
  const inJet = C.me.vt && G.VEHICLES[C.me.vt].kind === 'jet';
  if (inJet) { C.stick[0] *= 1 - dt * 1.5; C.stick[1] *= 1 - dt * 1.5; }
  const ts = C.touch && C.tstick ? C.tstick : null;
  let sp = G.clamp(C.stick[0] + (ts ? ts[0] : (k.KeyS ? 1 : 0) - (k.KeyW ? 1 : 0)), -1, 1);
  let sr = G.clamp(C.stick[1] + (ts ? ts[1] : (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0)), -1, 1);
  let sy = (k.KeyE ? 1 : 0) - (k.KeyQ ? 1 : 0);
  if (inJet && C.assist) {
    if (ts) { C.yaw += ts[1] * 1.3 * dt; C.pitch = G.clamp(C.pitch - ts[0] * 0.9 * dt, -1.3, 1.3); }
    const r = C.ents.get(C.me.v);
    if (r) {
      const q = r.obj.quaternion, qi = q.clone().invert();
      const dd = new THREE.Vector3(Math.cos(C.pitch) * Math.cos(C.yaw), Math.sin(C.pitch), Math.cos(C.pitch) * Math.sin(C.yaw)).applyQuaternion(qi);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(qi);
      const off = Math.acos(G.clamp(dd.x, -1, 1)), w = G.clamp((off - 0.06) / 0.35, 0, 1);
      const manual = !ts && (k.KeyW || k.KeyS || k.KeyA || k.KeyD);
      if (!manual) {
        sr = G.clamp(w * Math.atan2(dd.z, Math.max(dd.y, -0.2)) * 2.2 + (1 - w) * up.z * 3, -1, 1);
        sp = G.clamp(Math.atan2(dd.y, dd.x) * 3.5, -1, 1);
        sy = G.clamp(Math.atan2(dd.z, dd.x) * 3 * (1 - w), -1, 1) + sy;
      }
    }
  }
  G.Net.send({
    t: 'in', k: { w: !!k.KeyW, a: !!k.KeyA, s: !!k.KeyS, d: !!k.KeyD, shift: !!(k.ShiftLeft || k.ShiftRight), ctrl: !!(k.ControlLeft || k.ControlRight || (k.KeyC && !C.me.mech)), space: !!k.Space, z: !!k.KeyZ, x: !!(k.KeyX && !C.me.v), b: !!k.KeyB },
    mk: C.me.mech ? { q: !!k.KeyQ, f: !!k.KeyF, c: !!k.KeyC, x: !!k.KeyX } : undefined,
    f1: C.mouse.l && C.locked, f2: C.mouse.r && C.locked && !!C.me.v, f3: (C.mouse.m || (k.KeyX && !C.me.mech) || (inJet && !G.VEHICLES[C.me.vt].vtol && k.Space)) && C.locked,
    f4: !!(C.me.v && k.KeyR && C.locked), ads: !C.me.v && C.ads && !C.me.odm, hk: !C.me.v && !!(k.Hook || (C.me.odm && (C.mouse.r || C.ads) && C.locked)),
    aim: C.aim, cy: C.yaw, cp: C.pitch, st: [sp, sr, sy],
  });
}

// ============================================================ 카메라
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function updateCamera(dt) {
  const me = C.me;
  if (!me) return;
  if (C._portCam) { const P0 = C._portCam; camera.up.set(0, 1, 0); camera.position.set(P0.x, P0.z, P0.y); camera.lookAt(P0.tx, P0.tz, P0.ty); return; }
  // 발사 추적 카메라 (모선 무장 발사 시 자동) — V로 복귀
  const nowS = performance.now() / 1000;
  if (C.fireCam && (nowS > C.fireCam.until || !me.ms)) C.fireCam = null;
  if (C.fireCam) {
    const F = C.fireCam;
    if (F.pid !== undefined) {
      const pr = C.projs.get(F.pid);
      if (pr) { F.last = pr.obj.position.clone(); const dir0 = new THREE.Vector3(0, 0, 1).applyQuaternion(pr.obj.quaternion); camera.position.copy(F.last).addScaledVector(dir0, -260).add(new THREE.Vector3(0, 90, 0)); camera.lookAt(F.last.clone().addScaledVector(dir0, 400)); }
      else if (F.last) { F.pt = [F.last.x, F.last.z, F.last.y]; F.pid = undefined; F.until = Math.min(F.until, nowS + 6); }
    }
    if (F.pt) { const t0 = toThree(F.pt[0], F.pt[1], F.pt[2]), fd = F.far || 3200; camera.position.set(t0.x + fd * 0.8, t0.y + fd * 0.3, t0.z + fd * 0.55); camera.lookAt(t0.x, t0.y + fd * 0.25, t0.z); }
    $('firecam').style.display = 'block'; $('firecam').textContent = '🎥 ' + F.label + ' — V: 시점 복귀';
    camera.up.set(0, 1, 0);
    return;
  }
  $('firecam').style.display = 'none';
  const stV = me.ms && me.st && me.st !== 'pilot' ? C.ents.get(me.ms) : null;
  const myV = stV || (me.v ? C.ents.get(me.v) : null), myH = C.ents.get(me.e);
  const fo = myV || myH;
  if (!fo || !fo.pos) return;
  const p = fo.pos;
  const d = stV ? G.VEHICLES.mothership : myV ? G.VEHICLES[me.vt] : null;
  const msE = me.ab && !me.st ? C.ents.get(me.ms) : null;
  const RM = me.room;
  if (d && d.kind === 'jet') {
    const q = myV.obj.quaternion;
    const f = new THREE.Vector3(1, 0, 0).applyQuaternion(q), up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    const base = toThree(p.x, p.y, p.z);
    if (C.fp) { camPos.copy(base).addScaledVector(f, d.L * 0.25).addScaledVector(up, 1.2); camera.position.copy(camPos); camera.up.copy(up); camera.lookAt(camPos.clone().add(f)); }
    else {
      const want = base.clone().addScaledVector(f, -d.L * 2 - C.camDist * 0.5).addScaledVector(up, d.H * 1.2);
      camPos.lerp(want, Math.min(1, dt * 8)); camera.position.copy(camPos);
      camera.up.lerp(up, Math.min(1, dt * 4)); camera.lookAt(base.clone().addScaledVector(f, 60));
    }
    if (C.assist && !C.fp) {
      // 비행 보조: 카메라는 원하는 방향을 바라보고 기체가 그 방향으로 선회
      const dd = new THREE.Vector3(Math.cos(C.pitch) * Math.cos(C.yaw), Math.sin(C.pitch), Math.cos(C.pitch) * Math.sin(C.yaw));
      const want2 = base.clone().addScaledVector(dd, -d.L * 2.4 - C.camDist * 0.5).add(new THREE.Vector3(0, d.H * 1.6, 0));
      camPos.lerp(want2, Math.min(1, dt * 10)); camera.position.copy(camPos); camera.up.set(0, 1, 0);
      camera.lookAt(base.clone().addScaledVector(dd, 120));
    } else { C.yaw = Math.atan2(f.z, f.x); C.pitch = Math.asin(G.clamp(f.y, -1, 1)); }
    C.aim = [p.x + f.x * 800, p.y + f.z * 800, p.z + f.y * 800];
    return;
  }
  camera.up.set(0, 1, 0);
  const cy = C.yaw, cp = C.pitch;
  const dir = new THREE.Vector3(Math.cos(cp) * Math.cos(cy), Math.sin(cp), Math.cos(cp) * Math.sin(cy));
  const right = new THREE.Vector3(-Math.sin(cy), 0, Math.cos(cy));
  let target, dist;
  if (d && d.kind === 'ship' && !d.mother && !stV && myV.obj.userData.bridge && !C.shipOut) {
    // 함교 내부 시점: 창(또는 잠망경 화면) 너머로 바다를 보며 조종
    const B = myV.obj.userData.bridge;
    myV.obj.updateMatrixWorld();
    camera.position.copy(myV.obj.localToWorld(B.eye.clone()));
    camera.lookAt(camera.position.clone().add(dir));
    if (B.closed && bridgeScreen.rt && (bridgeScreen.frame++ % 3 === 0)) {
      const sc = bridgeScreen.cam || (bridgeScreen.cam = new THREE.PerspectiveCamera(55, 2, 0.5, 30000));
      const yaw = myV.data[6]; sc.position.copy(toThree(p.x - Math.cos(yaw) * 10, p.y - Math.sin(yaw) * 10, Math.max(p.z, 0) + 9));
      sc.lookAt(toThree(p.x + Math.cos(yaw) * 400, p.y + Math.sin(yaw) * 400, 0));
      B.group.visible = false; renderer.setRenderTarget(bridgeScreen.rt); renderer.render(scene, sc); renderer.setRenderTarget(null); B.group.visible = true;
    }
    C.aim = aimPoint();
    return;
  }
  if (d && d.mother) { target = toThree(p.x, p.y, p.z + d.H * 0.8); dist = d.L * 0.55 + C.camDist * 40; }
  else if (d && d.kind === 'ship') { target = toThree(p.x, p.y, (d.sub ? p.z : Math.max(p.z, 0)) + d.H * 0.7); dist = (d.sub ? d.L * 0.55 + 10 + C.camDist * 1.5 : d.L * 0.9 + 20 + C.camDist * 3); }
  else if (d && d.kind === 'mech') { target = toThree(p.x, p.y, p.z + d.H * 0.85); dist = Math.max(d.L * 2.3, d.H * 1.3, 6) + C.camDist * 2; }
  else if (d) { target = toThree(p.x, p.y, p.z + d.H + 1.5); dist = Math.max(d.L * 1.4, 8) + C.camDist * 1.5; }
  else { target = toThree(p.x, p.y, p.z + 1.6); dist = C.ads ? Math.min(C.camDist, 2.2) : C.camDist; }
  if (C.fp && !d) { camera.position.copy(target).addScaledVector(dir, 0.3); camera.lookAt(target.clone().addScaledVector(dir, 10)); }
  else {
    const off = d ? (d.war ? d.W * 0.9 : 0) : 0.7;
    let want = target.clone().addScaledVector(dir, -dist).addScaledVector(right, off);
    // 카메라 충돌
    const steps = msE || RM || (d && d.mother) ? 0 : 20;
    if (RM) { want.x = G.clamp(want.x, RM.x - RM.w / 2 + 0.6, RM.x + RM.w / 2 - 0.6); want.z = G.clamp(want.z, RM.y - RM.d / 2 + 0.6, RM.y + RM.d / 2 - 0.6); want.y = G.clamp(want.y, RM.z + 0.5, RM.z + RM.h - 0.4); }
    if (msE && msE.obj) { const lo = msE.obj.worldToLocal(want.clone()); lo.x = G.clamp(lo.x, -MSI.hall[0] + 1, MSI.hall[0] - 1.5); lo.y = G.clamp(lo.y, 0.6, 118); lo.z = G.clamp(lo.z, -MSI.hall[1] + 1, MSI.hall[1] - 1); want = msE.obj.localToWorld(lo); }
    for (let i = 1; i <= steps; i++) {
      const q = target.clone().lerp(want, i / steps);
      if (W().blocked3(q.x, q.z, q.y - 0.3)) { want = target.clone().lerp(want, (i - 1) / steps); break; }
    }
    camera.position.copy(want);
    camera.lookAt(want.clone().add(dir));
  }
  C.aim = aimPoint();
}

// ============================================================ HUD (프레임 단위)
const labelPool = [];
function labels() {
  const box = $('labels');
  let n = 0;
  const get = () => { let el = labelPool[n]; if (!el) { el = document.createElement('div'); box.appendChild(el); labelPool.push(el); } n++; el.style.display = 'block'; return el; };
  const me = C.me, myNat = G.S && G.S.player ? G.S.player.nation : -1;
  const inJet = me && me.vt && G.VEHICLES[me.vt].kind === 'jet';
  for (const [id, r] of C.ents) {
    if (!r.pos || id === (me && me.e) || id === (me && me.v) || n > 40 || (r.obj && !r.obj.visible) || (r.vt && G.VEHICLES[r.vt].fixed)) continue;
    const air = r.type === 'v' && G.VEHICLES[r.vt].kind !== 'ground';
    const dist = camera.position.distanceTo(toThree(r.pos.x, r.pos.y, r.pos.z));
    const named = r.name && typeof r.name === 'string';
    if (!(named && dist < 400) && !(air && dist < 6000)) continue;
    _v.set(r.pos.x, r.pos.z + (r.type === 'h' ? 2.2 : 3), r.pos.y).project(camera);
    if (_v.z > 1 || Math.abs(_v.x) > 1 || Math.abs(_v.y) > 1) continue;
    const el = get();
    const fac = r.type === 'h' ? r.data[8] : r.data[12];
    const enemy = fac >= 0 && myNat >= 0 && G.Sim.atWar(myNat, fac);
    el.className = 'lbl' + (enemy ? ' enemy' : fac === myNat ? ' ally' : '') + (inJet && air && enemy ? ' box' : '');
    el.textContent = inJet && air && enemy ? '' : (named ? r.name : '') + (air ? ' ' + G.VEHICLES[r.vt].name + ' ' + Math.round(dist) + 'm' : '');
    el.style.left = ((_v.x + 1) / 2) * innerWidth + 'px'; el.style.top = ((1 - _v.y) / 2) * innerHeight + 'px';
  }
  for (let i = n; i < labelPool.length; i++) labelPool[i].style.display = 'none';
}
// ============================================================ 사격감: 로컬 예측 탄 · 총구 화염 · 반동 · 히트마커
const tracerMat = new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
const tracerGeo = new THREE.BoxGeometry(0.05, 0.05, 1); tracerGeo.translate(0, 0, 0.5);
const localTracers = [];
const muzzleLight = new THREE.PointLight(0xffc066, 0, 12, 2); scene.add(muzzleLight);
const muzzleSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xffd080, blending: THREE.AdditiveBlending, depthWrite: false })); muzzleSpr.visible = false; scene.add(muzzleSpr);
const WSND = { pistol: [0.09, 3000, 0.11], shotgun: [0.22, 1400, 0.2], rifle: [0.2, 1800, 0.18], smg: [0.06, 3200, 0.08], ar: [0.08, 2400, 0.11], lmg: [0.09, 2000, 0.13], sniper: [0.35, 1300, 0.22], rpg: [0.4, 600, 0.18], rail: [0.3, 5000, 0.16] };
const KICK = { pistol: 0.012, shotgun: 0.05, rifle: 0.035, smg: 0.008, ar: 0.011, lmg: 0.012, sniper: 0.06, rpg: 0.05, laser: 0.002, rail: 0.05, plasma: 0.03, energy: 0.004, gravgun: 0.03, blade: 0 };
function localFire(dt) {
  C.fireT -= dt;
  for (let i = localTracers.length - 1; i >= 0; i--) {
    const t = localTracers[i];
    t.d += t.sp * dt;
    if (t.d >= t.len) { scene.remove(t.m); localTracers.splice(i, 1); continue; }
    t.m.position.copy(t.o).addScaledVector(t.dir, t.d);
    t.m.scale.z = Math.min(t.len - t.d, t.sp * 0.02);
  }
  if (muzzleLight.intensity > 0) { muzzleLight.intensity *= 0.6; if (muzzleLight.intensity < 0.2) { muzzleLight.intensity = 0; muzzleSpr.visible = false; } }
  C.kick *= Math.max(0, 1 - dt * 10);
  if (!C.mouse.l) C.firedOnce = false;
  $('crosshair').style.transform = 'scale(' + (1 + Math.min(1.2, C.kick * 12)) + ')';
  const me = C.me;
  if (!me || me.v || me.dead || !C.locked || !C.mouse.l || me.rl || G.UI.anyOpen()) return;
  const W0 = G.WEAPONS[me.w];
  if (!W0 || C.fireT > 0 || (!W0.auto && C.firedOnce)) return;
  C.fireT = 1 / W0.rate; C.firedOnce = true;
  const r = C.ents.get(me.e);
  if (!r || !r.obj.userData.gun) return;
  const gun = r.obj.userData.gun, o = new THREE.Vector3();
  gun.getWorldPosition(o);
  const fwd3 = new THREE.Vector3(1, 0, 0).applyQuaternion(r.obj.quaternion);
  o.addScaledVector(fwd3, 0.5 * gun.scale.x);
  if (!W0.melee) {
    const a = toThree(C.aim[0], C.aim[1], C.aim[2]), n = W0.pellets || 1;
    for (let k = 0; k < n; k++) {
      const dir = a.clone().sub(o); const len = dir.length(); dir.normalize();
      const sp = W0.spread * (C.ads ? 0.35 : 1);
      dir.x += G.rand(-sp, sp); dir.y += G.rand(-sp, sp); dir.z += G.rand(-sp, sp); dir.normalize();
      const col = me.w === 'laser' ? 0xff3355 : me.w === 'energy' ? 0x55ffee : me.w === 'rail' ? 0x99ddff : 0xffe9a0;
      const m = new THREE.Mesh(tracerGeo, me.w === 'laser' || me.w === 'energy' || me.w === 'rail' ? new THREE.MeshBasicMaterial({ color: col, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }) : tracerMat);
      m.position.copy(o); m.lookAt(o.clone().add(dir)); scene.add(m);
      localTracers.push({ m, o: o.clone(), dir, d: 0, len: Math.min(len + 2, W0.range), sp: Math.min(W0.speed, 1500) });
    }
    muzzleSpr.position.copy(o); muzzleSpr.scale.setScalar(0.6 + Math.random() * 0.5); muzzleSpr.visible = true;
    muzzleLight.position.copy(o); muzzleLight.intensity = 4;
  }
  C.kick += KICK[me.w] || 0.01;
  C.pitch = G.clamp(C.pitch + (KICK[me.w] || 0.01) * (C.ads ? 0.5 : 1), -1.35, 1.2);
  C.yaw += G.rand(-1, 1) * (KICK[me.w] || 0.01) * 0.25;
  const snd = WSND[me.w];
  if (snd) Audio.noise(snd[0], snd[2], snd[1]);
  else Audio.zap(0, me.w === 'blade' ? 1500 : 1100, me.w === 'blade' ? 300 : 500);
}
document.addEventListener('mouseup', (e) => { if (e.button === 0) C.firedOnce = false; });
function hitMarker(kill) {
  const el = $('hitm');
  el.className = kill ? 'kill' : 'hit';
  el.style.opacity = 1;
  clearTimeout(el._t); el._t = setTimeout(() => (el.style.opacity = 0), kill ? 500 : 180);
  Audio.zap(0, kill ? 500 : 2200, kill ? 120 : 1800, 0.06);
  if (kill) G.UI.float('처치');
}
// 도시 발전 단계/시대 변화 → 해당 도시 청크 재생성
function devSync(m) {
  const Wd = W(), CH = world.CH, NC = Wd.W / CH;
  C.eraSig = C.eraSig || {};
  for (const p of m.provinces) {
    const n = p.owner >= 0 ? m.nations[p.owner] : null, es = (n ? G.era(n) : 0) + ':' + p.owner;
    const changed = Wd.applyDev(p.id, p.dev || 0);
    if (changed || (C.eraSig[p.id] !== undefined && C.eraSig[p.id] !== es)) {
      const keys = new Set(); for (const i of Wd.devTiles(p.id)) keys.add(Math.floor((i % Wd.W) / CH) + Math.floor(Math.floor(i / Wd.W) / CH) * NC);
      keys.forEach((k) => world.dirty.add(k));
    }
    C.eraSig[p.id] = es;
  }
}
function applyRestored(i) {
  const Wd = W();
  if (!Wd.restoreTile(i)) return;
  const CH = world.CH, NC = Wd.W / CH; world.dirty.add(Math.floor((i % Wd.W) / CH) + Math.floor(Math.floor(i / Wd.W) / CH) * NC);
}
// 파괴된 건물 → 해당 청크 재생성
function applyDestroyed(i) {
  const Wd = W();
  if (i === undefined || Wd.tiles[i] !== Wd.TT.BUILD) return;
  Wd.tiles[i] = Wd.TT.RUBBLE; Wd.bht[i] = 0;
  const CH = world.CH, NC = Wd.W / CH, key = Math.floor((i % Wd.W) / CH) + Math.floor(Math.floor(i / Wd.W) / CH) * NC;
  world.dirty.add(key);
}
G.Client.applyDestroyed = applyDestroyed;

// 목표 지점: 3D 빛기둥 + 화면 마커 (화면 밖이면 가장자리 화살표)
const beacon = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 1600, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, fog: false }));
beacon.visible = false;
scene.add(beacon);
function waypoint() {
  const ob = G.UI.objective && C.me ? G.UI.objective() : null, wp = $('wp');
  if (!ob || !ob.target) { beacon.visible = false; wp.style.display = 'none'; return; }
  const gz = ob.target.z !== undefined ? ob.target.z - 12 : W().surface(ob.target.x, ob.target.y);
  beacon.visible = ob.dist > 40 && ob.target.z === undefined;
  beacon.position.set(ob.target.x, gz + 800, ob.target.y);
  beacon.scale.setScalar(G.clamp(ob.dist / 1500, 0.4, 6));
  _v.set(ob.target.x, gz + 12, ob.target.y).project(camera);
  let x = (_v.x + 1) / 2, y = (1 - _v.y) / 2;
  const behind = _v.z > 1;
  if (behind) { x = 1 - x; y = 1 - y; }
  const off = behind || x < 0.04 || x > 0.96 || y < 0.08 || y > 0.92;
  if (off) {
    const dx = x - 0.5, dy = y - 0.5, k = 0.42 / Math.max(Math.abs(dx), Math.abs(dy) * 1.1, 0.0001);
    x = 0.5 + dx * k; y = 0.5 + dy * k;
  }
  wp.style.display = 'block';
  wp.style.left = x * innerWidth + 'px'; wp.style.top = y * innerHeight + 'px';
  $('wp-mark').textContent = off ? '➤' : '◆';
  $('wp-mark').style.transform = off ? 'rotate(' + Math.atan2(y - 0.5, x - 0.5) + 'rad)' : '';
  $('wp-txt').textContent = ob.dist >= 1000 ? (ob.dist / 1000).toFixed(1) + 'km' : Math.round(ob.dist) + 'm';
}
function flightHud() {
  const me = C.me, fh = $('flighthud');
  const inJet = me && me.vt && G.VEHICLES[me.vt].kind === 'jet';
  fh.classList.toggle('hidden', !inJet);
  $('crosshair').style.display = (inJet && !C.assist) || !me || me.dead ? 'none' : 'block';
  if (!inJet) return;
  const r = C.ents.get(me.v);
  if (!r) return;
  const q = r.obj.quaternion, f = new THREE.Vector3(1, 0, 0).applyQuaternion(q), rr = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  $('fh-spd').textContent = 'SPD ' + Math.round(me.spd * 3.6) + ' km/h';
  $('fh-alt').textContent = 'ALT ' + Math.round(r.pos.z) + ' m  (AGL ' + Math.round(me.agl) + ')';
  $('fh-hdg').textContent = 'HDG ' + String(Math.round(((Math.atan2(f.z, f.x) * 180) / Math.PI + 90 + 360) % 360)).padStart(3, '0') + '°';
  $('fh-thr').textContent = 'THR ' + Math.round(me.thr * 100) + '%' + (me.spd < G.VEHICLES[me.vt].stall && me.agl > 5 ? '  ⚠ STALL' : '') + (me.agl < 150 && f.y < -0.2 ? '  ⚠ PULL UP' : '');
  $('fh-wpn').innerHTML = me.ws.map((w, i) => ['LMB', 'RMB', 'SPC'][i] + ' ' + G.WEAPONS[w].name + ' ' + me.vmag[i]).join(' &nbsp; ');
  _v.set(r.pos.x + f.x * 600, r.pos.z + f.y * 600, r.pos.y + f.z * 600).project(camera);
  const pip = $('fh-pipper');
  pip.style.left = ((_v.x + 1) / 2) * innerWidth + 'px'; pip.style.top = ((1 - _v.y) / 2) * innerHeight + 'px';
  const roll = Math.asin(G.clamp(-rr.y, -1, 1)), pitch = Math.asin(G.clamp(f.y, -1, 1));
  $('fh-horizon').style.transform = 'translateY(' + pitch * 400 + 'px) rotate(' + -roll + 'rad)';
}

// ============================================================ 오디오
const Audio = { ctx: null };
Audio.init = () => { if (!Audio.ctx) try { Audio.ctx = new AudioContext(); } catch (e) { /* */ } };
Audio.noise = (dur, vol, freq) => {
  const c = Audio.ctx;
  if (!c || vol < 0.003) return;
  const n = c.createBufferSource(), buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
  n.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.value = Math.min(0.4, vol);
  n.connect(f); f.connect(g); g.connect(c.destination); n.start();
};
Audio.siren = () => { const c = Audio.ctx; if (!c) return; const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; for (let i = 0; i < 6; i++) o.frequency.setValueAtTime(i % 2 ? 600 : 900, c.currentTime + i * 0.35); g.gain.value = 0.04; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 2.1); };
Audio.charge = (dist, sec) => { const c = Audio.ctx; if (!c) return; const v = 0.07 / (1 + dist / 80); if (v < 0.003) return; const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(80, c.currentTime); o.frequency.exponentialRampToValueAtTime(1400, c.currentTime + sec); g.gain.value = v; o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + sec); };
Audio.zap = (dist, f0, f1, vol) => {
  const c = Audio.ctx;
  if (!c) return;
  const v = (vol || 0.08) / (1 + (dist || 0) / 60);
  if (v < 0.003) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, c.currentTime); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), c.currentTime + 0.15);
  g.gain.setValueAtTime(v, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.18);
  o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.2);
};
let lastShot = 0;
Audio.shot = (dist, heavy) => { const t = performance.now(); if (t - lastShot < 40) return; lastShot = t; Audio.noise(heavy ? 0.3 : 0.09, (heavy ? 0.2 : 0.12) / (1 + dist / 60), heavy ? 900 : 2600); };
Audio.boom = (dist, r) => Audio.noise(0.4 + r * 0.05, 0.35 / (1 + dist / (80 + r * 20)), 300);

// ============================================================ 워 메카: 데스스팅거 (전갈형)
function mkStinger(fac) {
  const d = G.VEHICLES.dstinger, L = d.L, W0 = d.W, H = d.H, g = new THREE.Group(), u = { stinger: true, legs: [] };
  const purple = mat('#5a2a78', { metalness: 0.55, roughness: 0.35, emissive: '#1a0826' }), pink = mat('#d8346a', { metalness: 0.4, roughness: 0.35, emissive: '#3a0818' });
  const black = mat('#1a1620', { metalness: 0.7, roughness: 0.4 }), white = mat('#f2f0f6', { metalness: 0.5, roughness: 0.2 });
  const glowP = new THREE.MeshBasicMaterial({ color: 0xff3aa0 }), glowW = new THREE.MeshBasicMaterial({ color: 0xffe0ff });
  const body = new THREE.Group(); body.position.y = H * 0.5; g.add(body); u.body = body;
  // 몸통: 겹친 장갑판 (앞 → 뒤) — 넓고 납작한 전갈 갑각
  const segs = 6;
  for (let i = 0; i < segs; i++) {
    const x = L * 0.2 - i * L * 0.085, w = W0 * (0.62 - Math.abs(i - 1.5) * 0.05), h = H * (0.34 - i * 0.02);
    const pl = box(L * 0.1, h, w, i % 2 ? purple : pink); pl.position.set(x, 0, 0); pl.rotation.z = 0.08; body.add(pl);
    const cap = box(L * 0.09, h * 0.25, w * 0.7, i % 2 ? pink : purple); cap.position.set(x - L * 0.005, h * 0.58, 0); cap.rotation.z = 0.08; body.add(cap);
    const ridge = box(L * 0.085, h * 0.2, w * 0.18, black); ridge.position.set(x, h * 0.78, 0); body.add(ridge);
    // 등 쪽 미사일 핀 열 (흰/검정)
    if (i !== 2 && i !== 3) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const fin = box(L * 0.06, h * 0.5, W0 * 0.03, k === 1 ? white : black); fin.position.set(x - L * 0.01, h * 0.85, s * w * (0.14 + k * 0.08)); fin.rotation.x = s * 0.45; body.add(fin); }
    for (const s of [-1, 1]) { const sl = box(L * 0.07, H * 0.03, 0.8, glowP); sl.position.set(x, -h * 0.05, s * w * 0.505); body.add(sl); const sk = box(L * 0.08, h * 0.5, W0 * 0.04, black); sk.position.set(x, -h * 0.25, s * w * 0.48); body.add(sk); }
  }
  const belly = box(L * 0.5, H * 0.12, W0 * 0.4, black); belly.position.set(0, -H * 0.2, 0); body.add(belly);
  // 머리 + 턱 (집게 사이 뾰족한 턱)
  const head = new THREE.Group(); head.position.set(L * 0.31, -H * 0.02, 0); body.add(head); u.head = head;
  const hd = box(L * 0.12, H * 0.28, W0 * 0.42, purple); head.add(hd);
  const brow = box(L * 0.1, H * 0.08, W0 * 0.44, pink); brow.position.set(L * 0.01, H * 0.16, 0); brow.rotation.z = -0.2; head.add(brow);
  const visor = box(L * 0.02, H * 0.06, W0 * 0.3, glowP); visor.position.set(L * 0.062, H * 0.05, 0); head.add(visor);
  for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const ey = new THREE.Mesh(new THREE.SphereGeometry(H * 0.035, 8, 6), glowW); ey.position.set(L * 0.064, H * (0.1 - k * 0.045), s * W0 * (0.06 + k * 0.06)); head.add(ey); }
  u.mand = [];
  for (const s of [-1, 1]) { const mg = new THREE.Group(); mg.position.set(L * 0.06, -H * 0.08, s * W0 * 0.1); head.add(mg); const m0 = box(L * 0.06, H * 0.1, W0 * 0.07, black); m0.position.x = L * 0.02; mg.add(m0); const m1 = new THREE.Mesh(new THREE.ConeGeometry(H * 0.07, L * 0.14, 5), white); m1.rotation.z = -Math.PI / 2; m1.rotation.x = s * 0.2; m1.position.x = L * 0.11; mg.add(m1); const m2 = m1.clone(); m2.scale.setScalar(0.55); m2.position.set(L * 0.07, -H * 0.06, -s * W0 * 0.02); mg.add(m2); u.mand.push({ g: mg, s }); }
  // 다리 8개 (굵은 장갑 · 흰 끝)
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const hip = new THREE.Group(); hip.position.set(L * 0.1 - i * L * 0.085, -H * 0.06, s * W0 * 0.28); body.add(hip);
    const hp0 = new THREE.Mesh(new THREE.SphereGeometry(H * 0.1, 10, 8), black); hip.add(hp0);
    const up = box(W0 * 0.26, H * 0.13, H * 0.13, i % 2 ? purple : pink); up.geometry.translate(W0 * 0.13, 0, 0); hip.add(up);
    const arm0 = box(W0 * 0.2, H * 0.05, H * 0.15, black); arm0.geometry.translate(W0 * 0.13, H * 0.08, 0); hip.add(arm0);
    const knee = new THREE.Group(); knee.position.x = W0 * 0.26; hip.add(knee);
    const kj = new THREE.Mesh(new THREE.SphereGeometry(H * 0.09, 10, 8), pink); knee.add(kj);
    const lo = box(W0 * 0.28, H * 0.1, H * 0.1, black); lo.geometry.translate(W0 * 0.14, 0, 0); knee.add(lo);
    const sp0 = box(W0 * 0.12, H * 0.05, H * 0.11, purple); sp0.geometry.translate(W0 * 0.1, H * 0.07, 0); knee.add(sp0);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(H * 0.08, W0 * 0.2, 5), white); tip.rotation.z = -Math.PI / 2; tip.position.x = W0 * 0.37; knee.add(tip);
    hip.rotation.y = -s * (Math.PI / 2 + (i - 1.5) * 0.3); hip.rotation.z = 0.45; knee.rotation.z = -1.35;
    u.legs.push({ hip, knee, s, i, y0: hip.rotation.y });
  }
  // 집게 2개 (흰 에너지 블레이드)
  u.claws = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(L * 0.27, 0, s * W0 * 0.3); body.add(sh);
    const a1 = box(L * 0.18, H * 0.2, H * 0.2, purple); a1.geometry.translate(L * 0.09, 0, 0); sh.add(a1); sh.rotation.y = -s * 0.55;
    const el = new THREE.Group(); el.position.x = L * 0.18; sh.add(el); el.rotation.y = s * 1.0;
    const ej = new THREE.Mesh(new THREE.SphereGeometry(H * 0.13, 10, 8), black); el.add(ej);
    const a2 = box(L * 0.16, H * 0.22, H * 0.22, pink); a2.geometry.translate(L * 0.08, 0, 0); el.add(a2);
    const hand = new THREE.Group(); hand.position.x = L * 0.16; el.add(hand);
    const palm = box(L * 0.13, H * 0.32, H * 0.26, purple); palm.geometry.translate(L * 0.05, 0, 0); hand.add(palm);
    const pst = box(L * 0.1, H * 0.06, H * 0.27, black); pst.position.set(L * 0.05, H * 0.1, 0); hand.add(pst);
    const up = new THREE.Group(); up.position.set(L * 0.1, H * 0.08, 0); hand.add(up);
    const bl1 = new THREE.Mesh(new THREE.ConeGeometry(H * 0.13, L * 0.26, 4), white); bl1.rotation.z = -Math.PI / 2; bl1.position.x = L * 0.12; bl1.scale.z = 0.4; up.add(bl1);
    const lo = new THREE.Group(); lo.position.set(L * 0.1, -H * 0.08, 0); hand.add(lo);
    const bl2 = bl1.clone(); bl2.scale.set(0.75, 0.75, 0.4); bl2.position.x = L * 0.09; lo.add(bl2);
    const edge = box(L * 0.22, H * 0.02, H * 0.03, glowW); edge.position.set(L * 0.11, -H * 0.03, 0); up.add(edge);
    const bg = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xff70e0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.0 })); bg.scale.setScalar(L * 0.35); bg.position.x = L * 0.18; hand.add(bg);
    u.claws.push({ sh, el, up, lo, s, bg });
  }
  // 꼬리: 마디가 몸 위로 말려 올라감 + 흰 칼날 독침 + 포
  const tail = new THREE.Group(); tail.position.set(-L * 0.26, H * 0.1, 0); body.add(tail); u.tail = [];
  let par = tail;
  const nT = 7;
  for (let i = 0; i < nT; i++) {
    const sg = new THREE.Group(); if (i) sg.position.x = -L * 0.075; par.add(sg);
    const r = H * (0.2 - i * 0.015);
    const seg = box(L * 0.08, r * 1.6, r * 1.7, i % 2 ? pink : purple); seg.geometry.translate(-L * 0.04, 0, 0); sg.add(seg);
    const sp = box(L * 0.03, r * 0.6, r * 0.3, black); sp.position.set(-L * 0.04, r * 0.95, 0); sg.add(sp);
    const ring = box(L * 0.01, r * 1.7, r * 1.8, glowP); ring.position.x = -L * 0.075; sg.add(ring);
    sg.rotation.z = -(i === 0 ? 0.9 : 0.42);
    u.tail.push(sg); (u.tailM = u.tailM || []).push([seg, sp, ring]); par = sg;
  }
  const sting = new THREE.Group(); sting.position.x = -L * 0.08; par.add(sting); sting.rotation.z = -0.5; u.sting = sting;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(H * 0.13, 14, 10), purple); bulb.scale.set(1.3, 1, 1); sting.add(bulb);
  const needle = new THREE.Mesh(new THREE.ConeGeometry(H * 0.06, L * 0.16, 6), white); needle.rotation.z = Math.PI / 2; needle.position.x = -L * 0.1; sting.add(needle); u.needle = needle;
  const can = cyl(H * 0.035, H * 0.045, L * 0.12, black, 10); can.rotation.z = Math.PI / 2; can.position.set(-L * 0.04, -H * 0.12, 0); sting.add(can);
  const core = new THREE.Mesh(new THREE.SphereGeometry(H * 0.05, 10, 8), glowP); core.position.set(-L * 0.02, 0, 0); sting.add(core); u.stCore = core;
  const sg2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xff40c0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6, fog: false })); sg2.scale.setScalar(H * 0.4); sting.add(sg2); u.stGlow = sg2;
  // 등의 코어 (약점): 장갑 고리 안에서 빛나는 에너지 구체
  const cr = new THREE.Group(); cr.position.set(-L * 0.05, H * 0.5, 0); body.add(cr);
  const crb = cyl(H * 0.26, H * 0.3, H * 0.1, black, 16); cr.add(crb);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283, cl = box(H * 0.08, H * 0.14, H * 0.05, white); cl.position.set(Math.cos(a) * H * 0.26, H * 0.1, Math.sin(a) * H * 0.26); cl.rotation.y = -a; cr.add(cl); }
  const orb = new THREE.Mesh(new THREE.SphereGeometry(H * 0.2, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff60d0 })); orb.position.y = H * 0.14; cr.add(orb); u.coreOrb = orb;
  const cg = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xff40c0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 })); cg.scale.setScalar(H * 1.1); cg.position.y = H * 0.14; cr.add(cg); u.coreGlow = cg;
  // 머리 조종석 (탑승 위치)
  const cpit = box(L * 0.05, H * 0.08, W0 * 0.16, new THREE.MeshStandardMaterial({ color: 0x1c2a36, metalness: 0.8, roughness: 0.1, emissive: 0x2a0a30 })); cpit.position.set(L * 0.03, H * 0.19, 0); head.add(cpit);
  const shd = mkShield(7, 30); shd.position.set(L * 0.45, 0, 0); shd.rotation.y = Math.PI / 2; body.add(shd); shd.visible = false; u.mshield = shd;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData = u;
  return g;
}
function animStinger(o, u, b, now, id) {
  const d = G.VEHICLES.dstinger, spd = b[14] || 0, flags = b[13];
  const stun = flags & 32768;
  const ph = now * (1.2 + spd * 0.04) + id;
  const sw = stun ? 0 : Math.min(1, spd / d.speed);
  u.legs.forEach((Lg) => { const s = Math.sin(ph + Lg.i * 1.4 + (Lg.s > 0 ? 0 : Math.PI)); Lg.hip.rotation.y = Lg.y0 + s * 0.28 * sw * Lg.s; Lg.hip.rotation.z = 0.45 + Math.max(0, s) * 0.3 * sw; });
  u.body.position.y = G.VEHICLES.dstinger.H * 0.5 + Math.sin(ph * 2) * 1.2 * sw - (stun ? 12 : 0);
  // 독침 충전: 꼬리가 더 말리고 독침이 빛남
  const ch = flags & 1024, lv = flags & 4096 ? 3 : flags & 2048 ? 2 : ch ? 1 : 0, fire = flags & 16384;
  u.tail.forEach((sg, i) => { sg.rotation.z = -((i === 0 ? 0.9 : 0.42) + (ch ? 0.05 + Math.sin(now * 20) * 0.01 : 0) - (fire ? 0.18 : 0) + Math.sin(now * 1.3 + i * 0.5) * 0.02); });
  const col = lv === 3 ? 0xff2010 : lv === 2 ? 0xffa020 : 0xff40c0;
  u.stGlow.material.color.setHex(col); u.stCore.material.color.setHex(col);
  u.stGlow.scale.setScalar(d.H * (lv ? 0.5 + lv * 0.45 + Math.sin(now * 25) * 0.1 : 0.4));
  u.stGlow.material.opacity = lv ? 1 : 0.55;
  // 근접: 1 = 턱, 2 = 집게
  const melee = flags & 128, jaw = melee && (flags & 256), claw = melee && (flags & 8192);
  u.mand.forEach((m) => { m.g.rotation.y = m.s * (jaw ? 0.6 + Math.sin(now * 30) * 0.4 : 0.15); });
  u.claws.forEach((c, i) => { const sw2 = claw ? Math.sin(now * 18 + i) : 0; c.sh.rotation.y = -c.s * (0.5 - sw2 * 0.4); c.up.rotation.y = claw ? -0.4 : -0.12; c.lo.rotation.y = claw ? 0.4 : 0.12; c.bg.material.opacity = claw ? 1 : 0.15 + Math.sin(now * 3 + i) * 0.05; });
  if (u.mshield) u.mshield.visible = !!(flags & 16);
  if (u.tailM) { const mask = b[18] || 0; u.tailM.forEach((ms, i) => { const on = !(mask & (1 << i)); ms.forEach((m) => (m.visible = on)); }); }
  if (u.needle) u.needle.visible = !(flags & 131072);
  if (u.coreOrb) { const hit = flags & 8; u.coreOrb.scale.setScalar(hit ? 1.3 : 1 + Math.sin(now * 4) * 0.06); u.coreOrb.material.color.setHex(hit ? 0xffffff : 0xff60d0); u.coreGlow.material.opacity = hit ? 1 : 0.6 + Math.sin(now * 4) * 0.15; }
}
// ============================================================ 고대병기: 데스사우러 (공룡형, 검정·빨강·회색)
function mkSaurer(fac) {
  const d = G.VEHICLES.dsaurer, L = d.L, Wd = d.W, H = d.H, g = new THREE.Group(), u = { saurer: true };
  const black = mat('#26272e', { metalness: 0.55, roughness: 0.4, emissive: '#08080a' }), black2 = mat('#3a3c44', { metalness: 0.5, roughness: 0.42 }), red = mat('#d0141e', { metalness: 0.35, roughness: 0.35, emissive: '#3a0006' }), grey = mat('#a2a5ac', { metalness: 0.8, roughness: 0.25 }), gold = mat('#b89a4a', { metalness: 0.85, roughness: 0.3 });
  const glowR = new THREE.MeshBasicMaterial({ color: 0xff2020 });
  const P = (x, y, z) => [L * x, H * y, Wd * z];
  const add = (m, x, y, z, par) => { m.position.set(...P(x, y, z)); (par || g).add(m); return m; };
  // 다리 (굵은 허벅지 · 회색 발톱 발)
  u.legs = [];
  for (const sd of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(...P(-0.04, 0.42, sd * 0.26)); g.add(hip);
    const th = box(L * 0.13, H * 0.26, Wd * 0.2, black); th.geometry.translate(0, -H * 0.1, 0); hip.add(th);
    const thR = box(L * 0.1, H * 0.12, Wd * 0.205, red); thR.position.set(L * 0.01, -H * 0.06, 0); hip.add(thR);
    const knee = new THREE.Group(); knee.position.set(L * 0.03, -H * 0.24, 0); hip.add(knee);
    const sh = box(L * 0.09, H * 0.18, Wd * 0.16, black2); sh.geometry.translate(0, -H * 0.08, 0); knee.add(sh);
    const foot = box(L * 0.16, H * 0.05, Wd * 0.24, black); foot.position.set(L * 0.04, -H * 0.17, 0); knee.add(foot);
    for (let k = -1; k <= 1; k++) { const cl = new THREE.Mesh(new THREE.ConeGeometry(H * 0.03, L * 0.07, 5), grey); cl.rotation.z = -Math.PI / 2; cl.position.set(L * 0.14, -H * 0.18, k * Wd * 0.08); knee.add(cl); }
    u.legs.push({ hip, knee, sd });
  }
  // 몸통: 앞으로 기운 상체
  const body = new THREE.Group(); g.add(body); u.body = body;
  add(box(L * 0.3, H * 0.3, Wd * 0.55, black), 0.02, 0.55, 0, body).rotation.z = 0.35;
  add(box(L * 0.2, H * 0.2, Wd * 0.5, red), 0.08, 0.62, 0, body).rotation.z = 0.5;
  add(box(L * 0.12, H * 0.22, Wd * 0.45, black2), 0.16, 0.7, 0, body).rotation.z = 0.7;
  for (const sd of [-1, 1]) { const pl = add(box(L * 0.18, H * 0.08, Wd * 0.05, red), 0.05, 0.52, sd * 0.28, body); pl.rotation.z = 0.3; const pipe = add(cyl(H * 0.015, H * 0.015, L * 0.2, gold, 8), 0.0, 0.47, sd * 0.29, body); pipe.rotation.z = Math.PI / 2 + 0.3; }
  // 가슴 코어 (멸망의 빛) — 덮개가 열리면 노출
  const core = new THREE.Group(); core.position.set(...P(0.13, 0.52, 0)); body.add(core); u.core = core;
  const corb = new THREE.Mesh(new THREE.SphereGeometry(H * 0.07, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff1010 })); core.add(corb); u.corb = corb;
  const cg = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xff2010, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); cg.scale.setScalar(H * 0.4); core.add(cg); u.coreGlow = cg;
  u.hatch = [];
  for (const sd of [-1, 1]) { const ht = box(L * 0.03, H * 0.18, Wd * 0.16, black); ht.position.set(L * 0.06, 0, sd * Wd * 0.08); core.add(ht); u.hatch.push({ m: ht, sd }); }
  // 팔 · 거대 회색 갈퀴 손톱 (3개)
  u.arms = [];
  for (const sd of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(...P(0.18, 0.62, sd * 0.24)); g.add(sh);
    const ua = box(L * 0.12, H * 0.08, Wd * 0.1, black2); ua.geometry.translate(L * 0.05, -H * 0.03, 0); sh.add(ua);
    const el = new THREE.Group(); el.position.set(L * 0.1, -H * 0.06, 0); sh.add(el);
    const fa = box(L * 0.1, H * 0.07, Wd * 0.12, red); fa.geometry.translate(L * 0.05, 0, 0); el.add(fa);
    const hand = new THREE.Group(); hand.position.x = L * 0.1; el.add(hand);
    for (let k = 0; k < 3; k++) { const cl = box(L * 0.12, H * 0.025, Wd * 0.03, grey); cl.geometry.translate(L * 0.06, 0, 0); cl.position.set(0, (k - 1) * H * 0.04, 0); cl.rotation.z = -0.25 - k * 0.12; hand.add(cl); const tip = new THREE.Mesh(new THREE.ConeGeometry(H * 0.012, L * 0.03, 4), grey); tip.rotation.z = -Math.PI / 2 - 0.6; tip.position.set(L * 0.12, (k - 1) * H * 0.04 - H * 0.03, 0); hand.add(tip); }
    u.arms.push({ sh, el, sd });
  }
  // 목 · 머리 (긴 주둥이 · 붉은 바이저 · 흰 이빨)
  const neck = new THREE.Group(); neck.position.set(...P(0.2, 0.78, 0)); g.add(neck); u.neck = neck;
  const nk = box(L * 0.1, H * 0.12, Wd * 0.25, black); nk.geometry.translate(L * 0.04, 0, 0); nk.rotation.z = 0.35; neck.add(nk);
  const head = new THREE.Group(); head.position.set(L * 0.1, H * 0.1, 0); neck.add(head); u.head = head;
  const skull = box(L * 0.16, H * 0.07, Wd * 0.2, black); skull.geometry.translate(L * 0.06, H * 0.02, 0); head.add(skull);
  const visor = box(L * 0.1, H * 0.015, Wd * 0.21, glowR); visor.position.set(L * 0.05, H * 0.05, 0); head.add(visor); u.visor = visor;
  const crest = box(L * 0.12, H * 0.02, Wd * 0.05, red); crest.position.set(L * 0.02, H * 0.065, 0); head.add(crest);
  for (const sd of [-1, 1]) { const hn = new THREE.Mesh(new THREE.ConeGeometry(H * 0.01, L * 0.05, 4), grey); hn.rotation.z = Math.PI / 2 + 0.4; hn.position.set(-L * 0.03, H * 0.06, sd * Wd * 0.06); head.add(hn); }
  const jaw = new THREE.Group(); jaw.position.set(0, -H * 0.015, 0); head.add(jaw); u.jaw = jaw;
  const jw = box(L * 0.15, H * 0.025, Wd * 0.17, black2); jw.geometry.translate(L * 0.065, -H * 0.01, 0); jaw.add(jw);
  for (let k = 0; k < 6; k++) for (const sd of [-1, 1]) { const tooth = new THREE.Mesh(new THREE.ConeGeometry(H * 0.004, H * 0.015, 4), grey); tooth.position.set(L * (0.02 + k * 0.022), 0, sd * Wd * 0.07); jaw.add(tooth); const t2 = tooth.clone(); t2.rotation.z = Math.PI; t2.position.y = H * 0.006; head.add(t2); }
  const mg = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xb060ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); mg.scale.setScalar(H * 0.15); mg.position.set(L * 0.14, 0, 0); head.add(mg); u.mouthGlow = mg;
  // 등 · 하전입자팬
  const fanG = new THREE.Group(); fanG.position.set(...P(-0.06, 0.78, 0)); g.add(fanG);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(H * 0.13, H * 0.02, 8, 32), black); frame.rotation.y = Math.PI / 2; fanG.add(frame);
  const fan = new THREE.Group(); fanG.add(fan); u.fan = fan; fan.rotation.y = Math.PI / 2;
  for (let k = 0; k < 8; k++) { const bl = box(H * 0.11, H * 0.03, H * 0.01, grey); bl.geometry.translate(H * 0.06, 0, 0); bl.rotation.z = (k / 8) * 6.283; bl.rotation.y = 0.4; fan.add(bl); }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(H * 0.03, H * 0.03, H * 0.04, 12), red); hub.rotation.x = Math.PI / 2; fan.add(hub);
  const fg = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0x9a50ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); fg.scale.setScalar(H * 0.45); fanG.add(fg); u.fanGlow = fg;
  for (let k = 0; k < 5; k++) { const sp = box(L * 0.03, H * 0.08, Wd * 0.02, k % 2 ? red : black); sp.position.set(...P(0.05 - k * 0.05, 0.86 - k * 0.04, 0)); sp.rotation.z = 0.4; g.add(sp); }
  // 꼬리: 마디 (검정 · 붉은 줄)
  const tail = new THREE.Group(); tail.position.set(...P(-0.16, 0.44, 0)); g.add(tail); u.tail = [];
  let par = tail;
  for (let i = 0; i < 8; i++) { const sg = new THREE.Group(); if (i) sg.position.x = -L * 0.06; par.add(sg); const r0 = H * (0.09 - i * 0.008); const seg = box(L * 0.065, r0 * 1.6, r0 * 1.8, black); seg.geometry.translate(-L * 0.03, 0, 0); sg.add(seg); const st = box(L * 0.06, r0 * 0.3, r0 * 1.85, red); st.position.set(-L * 0.03, -r0 * 0.2, 0); sg.add(st); sg.rotation.z = i === 0 ? 0.25 : 0.04; u.tail.push(sg); par = sg; }
  const tip = box(L * 0.04, H * 0.03, Wd * 0.05, grey); tip.position.x = -L * 0.07; par.add(tip);
  const shd = mkShield(7, 60); shd.position.set(L * 0.45, H * 0.5, 0); shd.rotation.y = Math.PI / 2; g.add(shd); shd.visible = false; u.mshield = shd;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData = u;
  return g;
}
// ================================================================ 매드썬더 (방어·근접 특화 고대병기): 넓은 저자세 사족 · 거대 방패 프릴 · 회전 드릴 뿔 2 · 등 썬더 캐논
function mkMad(fac) {
  const d = G.VEHICLES.mthunder, L = d.L, Wd = d.W, H = d.H, g = new THREE.Group(), u = { mad: true };
  const grey = mat('#b2b7bb', { metalness: 0.35, roughness: 0.45, emissive: '#22252a' }), grey2 = mat('#d4d8db', { metalness: 0.4, roughness: 0.35, emissive: '#2a2d30' }), green = mat('#66796c', { metalness: 0.3, roughness: 0.55, emissive: '#141c18' }), dark = mat('#464b4e', { metalness: 0.35, roughness: 0.5, emissive: '#101214' }), steel = mat('#c8ccd0', { metalness: 0.95, roughness: 0.18 }), orange = mat('#c8641e', { metalness: 0.4, roughness: 0.4, emissive: '#301000' });
  const P = (x, y, z) => [L * x, H * y, Wd * z];
  const add = (m, x, y, z, par) => { m.position.set(...P(x, y, z)); (par || g).add(m); return m; };
  const rod = (a, b, r, m, par) => { const A = new THREE.Vector3(...P(...a)), B = new THREE.Vector3(...P(...b)), len = A.distanceTo(B); const c = cyl(r, r, len, m, 10); c.position.copy(A).add(B).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); (par || g).add(c); return c; };
  // 다리 4개 (짧고 굵음)
  u.legs = [];
  for (const fr of [1, -1]) for (const sd of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(...P(fr * 0.24, 0.36, sd * 0.36)); g.add(hip);
    const th = box(L * 0.13, H * 0.26, Wd * 0.17, green); th.geometry.translate(0, -H * 0.1, 0); hip.add(th);
    const pad = box(L * 0.15, H * 0.12, Wd * 0.19, grey); pad.position.set(0, -H * 0.02, sd * Wd * 0.01); hip.add(pad);
    const knee = new THREE.Group(); knee.position.set(0, -H * 0.22, 0); hip.add(knee);
    const sh = box(L * 0.1, H * 0.12, Wd * 0.14, dark); sh.geometry.translate(0, -H * 0.04, 0); knee.add(sh);
    const foot = box(L * 0.17, H * 0.06, Wd * 0.2, green); foot.position.set(L * 0.02, -H * 0.11, 0); knee.add(foot);
    for (let k = -1; k <= 1; k++) { const cl = new THREE.Mesh(new THREE.ConeGeometry(H * 0.022, L * 0.05, 5), steel); cl.rotation.z = -Math.PI / 2; cl.position.set(L * 0.11, -H * 0.12, k * Wd * 0.06); knee.add(cl); }
    u.legs.push({ hip, knee, sd, fr });
  }
  const body = new THREE.Group(); g.add(body); u.body = body;
  // 몸통 (회색 장갑 · 녹색 기계부)
  add(box(L * 0.62, H * 0.34, Wd * 0.74, green), -0.06, 0.52, 0, body);
  add(box(L * 0.5, H * 0.12, Wd * 0.6, grey), -0.1, 0.72, 0, body);
  for (const sd of [-1, 1]) { add(box(L * 0.64, H * 0.2, Wd * 0.06, grey), -0.06, 0.44, sd * 0.4, body); add(box(L * 0.5, H * 0.03, Wd * 0.065, orange), -0.08, 0.55, sd * 0.405, body); for (let k = 0; k < 4; k++) add(box(L * 0.05, H * 0.1, Wd * 0.03, dark), -0.3 + k * 0.14, 0.62, sd * 0.38, body); }
  add(box(L * 0.18, H * 0.3, Wd * 0.5, grey), -0.38, 0.5, 0, body);
  const hatch = add(box(L * 0.02, H * 0.18, Wd * 0.3, dark), -0.475, 0.45, 0, body); u.hatch = hatch;
  // 등 코어 (약점 · 내부 기지 입구) — 푸른 빛
  const core = new THREE.Group(); core.position.set(...P(-0.26, 0.8, 0)); body.add(core);
  const cr = new THREE.Mesh(new THREE.TorusGeometry(H * 0.1, H * 0.018, 8, 24), grey2); cr.rotation.x = Math.PI / 2; core.add(cr);
  const corb = new THREE.Mesh(new THREE.SphereGeometry(H * 0.075, 18, 12), new THREE.MeshBasicMaterial({ color: 0x40c0ff })); core.add(corb); u.corb = corb;
  const cg = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0x40b0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.7 })); cg.scale.setScalar(H * 0.45); core.add(cg); u.coreGlow = cg;
  // 거대 방패 프릴 (머리 뒤로 솟은 회색 곡면 장갑)
  const frill = new THREE.Group(); frill.position.set(...P(0.2, 0.6, 0)); body.add(frill); u.frill = frill;
  const fp = new THREE.Mesh(new THREE.CylinderGeometry(Wd * 0.62, Wd * 0.62, L * 0.05, 40, 1, false, -Math.PI * 0.62, Math.PI * 1.24), grey); fp.rotation.z = Math.PI / 2 - 0.55; fp.rotation.y = Math.PI / 2; fp.position.set(-L * 0.02, H * 0.18, 0); fp.scale.set(1, 1, 0.75); frill.add(fp);
  const fr2 = new THREE.Mesh(new THREE.TorusGeometry(Wd * 0.62, H * 0.022, 6, 40, Math.PI * 1.24), orange); fr2.rotation.set(0, Math.PI / 2, -Math.PI * 0.12); fr2.position.set(-L * 0.0, H * 0.18, 0); fr2.rotation.x = 0; frill.add(fr2); fr2.visible = false;
  for (const sd of [-1, 1]) { const wing = box(L * 0.22, H * 0.06, Wd * 0.04, grey2); wing.position.set(L * 0.02, H * 0.3, sd * Wd * 0.47); wing.rotation.x = sd * 0.6; wing.rotation.z = -0.3; frill.add(wing); }
  // 머리 (프릴 아래, 낮게) · 눈
  const head = new THREE.Group(); head.position.set(...P(0.37, 0.45, 0)); body.add(head); u.head = head;
  const sk = box(L * 0.16, H * 0.2, Wd * 0.34, grey); head.add(sk);
  const snout = box(L * 0.1, H * 0.12, Wd * 0.22, dark); snout.position.set(L * 0.1, -H * 0.04, 0); head.add(snout);
  const visor = box(L * 0.05, H * 0.04, Wd * 0.3, new THREE.MeshBasicMaterial({ color: 0x80ffd0 })); visor.position.set(L * 0.07, H * 0.06, 0); head.add(visor); u.visor = visor;
  u.eyes = [];
  for (const sd of [-1, 1]) { const ey = new THREE.Mesh(new THREE.SphereGeometry(H * 0.022, 10, 8), new THREE.MeshBasicMaterial({ color: 0x40e0ff })); ey.position.set(L * 0.075, H * 0.07, sd * Wd * 0.11); head.add(ey); const es = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0x60e8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 })); es.scale.setScalar(H * 0.09); ey.add(es); u.eyes.push({ m: ey, s: es }); }
  // 회전 드릴 뿔 2개
  u.horns = []; u.hornRoot = [];
  for (const sd of [-1, 1]) {
    const root = new THREE.Group(); root.position.set(...P(0.44, 0.36, sd * 0.15)); body.add(root); u.hornRoot.push(root);
    const housing = cyl(H * 0.075, H * 0.085, L * 0.1, grey2, 14); housing.rotation.z = -Math.PI / 2; housing.position.x = L * 0.02; root.add(housing);
    const ringO = new THREE.Mesh(new THREE.TorusGeometry(H * 0.08, H * 0.012, 6, 18), orange); ringO.rotation.y = Math.PI / 2; ringO.position.x = L * 0.07; root.add(ringO);
    const spin = new THREE.Group(); spin.position.x = L * 0.07; root.add(spin); u.horns.push(spin);
    const drill = new THREE.Mesh(new THREE.ConeGeometry(H * 0.062, L * 0.42, 12, 6), steel); drill.rotation.z = -Math.PI / 2; drill.position.x = L * 0.21; spin.add(drill);
    for (let k = 0; k < 7; k++) { const rr = H * 0.062 * (1 - (k + 0.5) / 7.5); const rib = new THREE.Mesh(new THREE.TorusGeometry(rr, H * 0.008, 4, 10), dark); rib.rotation.y = Math.PI / 2 + 0.35; rib.position.x = L * (0.03 + k * 0.055); spin.add(rib); }
    for (let k = 0; k < 3; k++) { const fl = box(L * 0.36, H * 0.012, H * 0.03, orange); fl.position.set(L * 0.19, 0, 0); const holder = new THREE.Group(); holder.rotation.x = (k / 3) * 6.283; holder.add(fl); fl.position.y = H * 0.035; fl.rotation.z = -0.15; spin.add(holder); }
    const tipG = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0x9fe8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); tipG.scale.setScalar(H * 0.3); tipG.position.x = L * 0.44; root.add(tipG); root.userData.tip = tipG;
  }
  // 등 썬더 캐논: 위로 솟은 긴 쌍포 2문 + 측면 포
  const tur = new THREE.Group(); body.add(tur); u.turret = tur;
  add(box(L * 0.2, H * 0.14, Wd * 0.34, grey2), -0.02, 0.84, 0, tur);
  add(box(L * 0.12, H * 0.1, Wd * 0.24, dark), 0.02, 0.94, 0, tur);
  u.barrels = [];
  for (const sd of [-1, 1]) {
    const bg = new THREE.Group(); tur.add(bg); u.barrels.push(bg);
    rod([-0.02, 0.88, sd * 0.1], [0.12, 1.32, sd * 0.1], H * 0.03, dark, bg);
    rod([-0.03, 0.88, sd * 0.13], [0.1, 1.26, sd * 0.13], H * 0.02, green, bg);
    const mz = box(L * 0.03, H * 0.03, Wd * 0.05, grey2); mz.position.set(...P(0.12, 1.32, sd * 0.1)); bg.add(mz);
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xff5020, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); fl.scale.setScalar(H * 0.35); fl.position.set(...P(0.12, 1.34, sd * 0.1)); bg.add(fl); bg.userData.flash = fl;
    const side = rod([-0.15, 0.78, sd * 0.3], [0.1, 0.86, sd * 0.34], H * 0.025, grey2); side.userData.k = 1;
    for (let k = 0; k < 3; k++) rod([-0.12, 0.74, sd * (0.2 + k * 0.03)], [-0.12, 0.9, sd * (0.2 + k * 0.03)], H * 0.008, dark);
  }
  // 리볼빙 실드 (정면 회전 방패) · 썬더 필드 · 돌진 광채
  const rs = new THREE.Group(); rs.position.set(...P(0.62, 0.5, 0)); g.add(rs); rs.visible = false; u.rshield = rs;
  const rsd = new THREE.Mesh(new THREE.SphereGeometry(Wd * 0.75, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.32), new THREE.MeshBasicMaterial({ color: 0x60e0ff, transparent: true, opacity: 0.28, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); rsd.rotation.z = -Math.PI / 2; rsd.position.x = -Wd * 0.75; rs.add(rsd);
  const rsr = new THREE.Mesh(new THREE.TorusGeometry(Wd * 0.4, H * 0.015, 6, 48), new THREE.MeshBasicMaterial({ color: 0xbff4ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); rsr.rotation.y = Math.PI / 2; rsr.position.x = Wd * 0.0; rs.add(rsr);
  for (let k = 0; k < 6; k++) { const sp = box(H * 0.01, Wd * 0.4, H * 0.03, new THREE.MeshBasicMaterial({ color: 0xbff4ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false })); sp.geometry.translate(0, Wd * 0.2, 0); const hh = new THREE.Group(); hh.rotation.x = (k / 6) * 6.283; hh.add(sp); rsr.add(hh); }
  u.rsr = rsr;
  const fg = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: 0x80dcff, wireframe: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); fg.scale.setScalar(1000); fg.position.set(0, H * 0.5, 0); g.add(fg); fg.visible = false; u.fieldG = fg;
  const shd = mkShield(7, 60); shd.position.set(L * 0.55, H * 0.5, 0); shd.rotation.y = Math.PI / 2; g.add(shd); shd.visible = false; u.mshield = shd;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData = u;
  return g;
}
function animMad(o, u, b, now, id) {
  const d = G.VEHICLES.mthunder, spd = b[14] || 0, flags = b[13], ms = Array.isArray(b[18]) ? b[18] : [0, 0, 0, 0, 0, 0, 0, 0];
  const [rpm, rush, rev, fort, field, horn, can, bolt] = ms;
  const w = Math.min(1, spd / d.speed), t = now * (1.2 + spd * 0.02) + id;
  u.legs.forEach((Lg) => { const ph = Lg.fr * Lg.sd > 0 ? 0 : Math.PI, s0 = Math.sin(t + ph); Lg.hip.rotation.z = fort ? 0 : s0 * 0.35 * w; Lg.knee.rotation.z = fort ? 0 : -Math.max(0, s0) * 0.4 * w; Lg.hip.rotation.x = fort ? -Lg.sd * 0.35 : 0; });
  u.body.position.y = fort ? -d.H * 0.06 : Math.abs(Math.sin(t)) * d.H * 0.015 * w;
  // 드릴 뿔 회전 (단계별 속도) · 공격 시 앞으로 찌름
  const rate = rush ? 45 : [0, 7, 16, 32][rpm] || 0;
  u.horns.forEach((s0, i) => { s0.rotation.x = now * rate * (i ? -1 : 1); });
  u.hornRoot.forEach((r0, i) => { r0.position.x = d.L * 0.44 + (horn ? Math.sin(now * 30) * d.L * 0.03 + d.L * 0.04 : 0); const tg = r0.userData.tip; tg.material.opacity = bolt ? 0.8 + Math.random() * 0.2 : rush || rpm >= 3 ? 0.5 + Math.random() * 0.3 : rpm ? 0.15 : 0; tg.material.color.setHex(bolt ? 0xe0f8ff : 0x9fe8ff); });
  if ((rush || (horn && rpm)) && Math.random() < 0.6) { const tip = new THREE.Vector3(d.L * 0.88, d.H * 0.36, (Math.random() < 0.5 ? -1 : 1) * d.W * 0.15); o.localToWorld(tip); for (let k = 0; k < 3; k++) puff(tip.x, tip.z, tip.y, { color: k % 2 ? 0xffe080 : 0xffffff, add: true, op: 1, size: 8 + rpm * 3, life: 0.35, grow: 1, vx: G.rand(-60, 60), vy: G.rand(-60, 60), vz: G.rand(-10, 60) }); }
  if (rush && Math.random() < 0.5) { const f0 = new THREE.Vector3(G.rand(-d.L * 0.3, d.L * 0.3), 0, G.rand(-d.W * 0.4, d.W * 0.4)); o.localToWorld(f0); puff(f0.x, f0.z, f0.y + 10, { color: 0x9a8a70, op: 0.75, size: 120, life: 2.5, grow: 1.5, vz: 15 }); }
  // 캐논 반동 · 포구 화염
  u.barrels.forEach((bg, i) => { const fire = can && ((Math.floor(now * 8) + i) % 2 === 0); bg.position.x = fire ? -d.L * 0.02 : 0; bg.userData.flash.material.opacity = fire ? 1 : 0; });
  // 눈 (레이저 발사 중 하얗게)
  const eyeOn = !!(flags & 64);
  u.eyes.forEach((E) => { E.m.material.color.setHex(eyeOn ? 0xffffff : 0x40e0ff); E.s.scale.setScalar(d.H * (eyeOn ? 0.2 : 0.09)); });
  u.coreGlow.material.opacity = 0.55 + Math.sin(now * 4) * 0.2; u.corb.material.color.setHex(flags & 8 ? 0xffffff : 0x40c0ff);
  u.rshield.visible = !!rev; if (rev) { u.rsr.rotation.x += 0.25; u.rshield.children[0].material.opacity = 0.22 + Math.sin(now * 10) * 0.06; }
  u.fieldG.visible = !!field; if (field) { u.fieldG.rotation.y = now * 0.7; u.fieldG.material.opacity = 0.25 + Math.random() * 0.35; u.fieldG.scale.setScalar(1000 * (0.97 + Math.random() * 0.06)); }
  if (u.mshield) u.mshield.visible = !!(flags & 16);
}
// 굵은 광선 (눈 레이저·번개 줄기): 공용 지오메트리
const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
function beamMesh(a, b, r, color, op) { const m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); const A = toThree(a[0], a[1], a[2]), B = toThree(b[0], b[1], b[2]), len = A.distanceTo(B) || 1; m.position.copy(A).add(B).multiplyScalar(0.5); m.scale.set(r, len, r); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); scene.add(m); return m; }
function fadeOut(objs, ms, f) { const t0 = performance.now(), o0 = objs.map((m) => m.material.opacity); const iv = setInterval(() => { const k = (performance.now() - t0) / ms; objs.forEach((m, i) => (m.material.opacity = o0[i] * Math.max(0, 1 - k))); if (f) f(k); if (k >= 1) { clearInterval(iv); objs.forEach((m) => { scene.remove(m); m.material.dispose(); }); } }, 30); }
function madFx(f) {
  const [k, x, y, z, r] = f, d = camera.position.distanceTo(toThree(x, y, z));
  if (k === 'eyeb') {
    // 눈 레이저: 굵은 광선 + 흰 심 + 끝 섬광 (데스사우러 빨강 · 매드썬더 청록)
    const e = String(r).split(',').map(Number), blue = f[5] === 1, col = blue ? 0x40e0ff : 0xff2a20;
    const near = d < 2500 ? 1 : 1 + (d - 2500) / 2500;
    const g0 = beamMesh([x, y, z], e, 7 * near, col, 0.75), c0 = beamMesh([x, y, z], e, 2.4 * near, 0xffffff, 1);
    fadeOut([g0, c0], 140);
    puff(e[0], e[1], e[2], { color: col, add: true, op: 1, size: 30, life: 0.3, grow: 1.4 });
    if (Math.random() < 0.5) puff(e[0], e[1], e[2], { color: 0xffffff, add: true, op: 1, size: 12, life: 0.2, grow: 1 });
    puff(x, y, z, { color: col, add: true, op: 0.9, size: 22, life: 0.15, grow: 0.5 });
    if (Math.random() < 0.15) Audio.zap(d, blue ? 1500 : 900, 40);
    return true;
  }
  if (k === 'mbolt') {
    // 뿔 번개: 지그재그 줄기 (굵은 선분) — 깜빡이며 다시 그려짐
    const e = String(r).split(',').map(Number), n = 9, segs = [];
    const draw = () => { segs.forEach((m) => { scene.remove(m); m.material.dispose(); }); segs.length = 0; let prev = [x, y, z]; const L0 = Math.hypot(e[0] - x, e[1] - y, e[2] - z); for (let i = 1; i <= n; i++) { const t0 = i / n, j = i === n ? 0 : L0 * 0.05; const q = [x + (e[0] - x) * t0 + G.rand(-j, j), y + (e[1] - y) * t0 + G.rand(-j, j), z + (e[2] - z) * t0 + G.rand(-j, j)]; segs.push(beamMesh(prev, q, 9, 0x80d8ff, 0.7), beamMesh(prev, q, 3, 0xffffff, 1)); prev = q; } };
    draw(); let c0 = 0; const iv = setInterval(() => { c0++; if (c0 < 5) draw(); else { clearInterval(iv); fadeOut(segs.slice(), 200); } }, 60);
    for (let i = 0; i < 6; i++) puff(e[0], e[1], e[2], { color: i % 2 ? 0x80d8ff : 0xffffff, add: true, op: 1, size: 40, life: 0.5, grow: 1.5, vx: G.rand(-30, 30), vy: G.rand(-30, 30), vz: G.rand(0, 40) });
    flash(e[0], e[1], e[2] + 20, 40000, 1500); Audio.zap(d, 300, 400);
    return true;
  }
  if (k === 'mhorn') {
    // 드릴 뿔 타격: 사방으로 튀는 불꽃 + 충격 고리
    for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283; puff(x, y, z, { color: i % 3 ? 0xffd060 : 0xffffff, add: true, op: 1, size: 6 + r * 0.04, life: 0.5, grow: 1, vx: Math.cos(a) * r * 0.9, vy: Math.sin(a) * r * 0.9, vz: G.rand(-20, r * 0.5) }); }
    for (let i = 0; i < 6; i++) puff(x + G.rand(-r, r) * 0.3, y + G.rand(-r, r) * 0.3, z, { color: 0x8a7a68, op: 0.7, size: r * 0.4, life: 2, grow: 1.6, vz: 15 });
    const rg = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 40), new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); rg.position.copy(toThree(x, y, z)); rg.rotation.y = -(f[5] || 0) + Math.PI / 2; scene.add(rg);
    fadeOut([rg], 450, (t0) => rg.scale.setScalar(r * (0.2 + t0)));
    shakeCam(x, y, z, 3); Audio.boom(d * 0.5, 70); Audio.zap(d, 200, 300);
    return true;
  }
  if (k === 'mhornx') {
    // 다크 혼: 포탈에서 회전 드릴 뿔 두 개가 튀어나옴
    const yaw = f[5] || 0, g0 = new THREE.Group(); g0.position.copy(toThree(x - Math.cos(yaw) * r * 0.8, y - Math.sin(yaw) * r * 0.8, z)); g0.rotation.y = -yaw; scene.add(g0);
    const dm = mat('#c8ccd0', { metalness: 0.95, roughness: 0.18 }), om = mat('#c8641e', { metalness: 0.4 });
    const sp = [];
    for (const sd of [-1, 1]) { const s0 = new THREE.Group(); s0.position.z = sd * r * 0.22; g0.add(s0); const c0 = new THREE.Mesh(new THREE.ConeGeometry(r * 0.12, r * 1.1, 12), dm); c0.rotation.z = -Math.PI / 2; c0.position.x = r * 0.55; s0.add(c0); for (let i = 0; i < 3; i++) { const fl = box(r, r * 0.02, r * 0.05, om); fl.position.set(r * 0.5, r * 0.06, 0); const hh = new THREE.Group(); hh.rotation.x = (i / 3) * 6.283; hh.add(fl); s0.add(hh); } sp.push(s0); }
    const t0 = performance.now(); const iv = setInterval(() => { const t1 = (performance.now() - t0) / 1300; sp.forEach((s0, i) => (s0.rotation.x += i ? -0.7 : 0.7)); g0.position.copy(toThree(x - Math.cos(yaw) * r * (0.8 - Math.min(1, t1 * 3) * 0.9), y - Math.sin(yaw) * r * (0.8 - Math.min(1, t1 * 3) * 0.9), z)); if (t1 > 0.75) g0.scale.setScalar(Math.max(0.01, (1 - t1) * 4)); if (t1 >= 1) { clearInterval(iv); scene.remove(g0); disposeObj(g0); } }, 30);
    for (let i = 0; i < 30; i++) { const a = Math.random() * 6.283; puff(x, y, z - r * 0.2, { color: i % 3 ? 0xffd060 : 0xffffff, add: true, op: 1, size: 14, life: 0.7, grow: 1, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, vz: G.rand(0, 200) }); }
    shakeCam(x, y, z, 5); Audio.boom(d * 0.4, 90);
    return true;
  }
  if (k === 'mfield') { for (let i = 0; i < 3; i++) { const L0 = lightning(r * 0.9, 6, i % 2 ? 0x80d8ff : 0xffffff); L0.position.copy(toThree(x, y, z)); scene.add(L0); fadeOut([L0], 350); } if (Math.random() < 0.3) Audio.zap(d, 250, 200); return true; }
  if (k === 'mupper') { const yaw = f[5] || 0; for (let i = 0; i < 40; i++) { const a = yaw + G.rand(-0.8, 0.8), rr = Math.random() * r; puff(x + Math.cos(a) * rr * 0.6, y + Math.sin(a) * rr * 0.6, z + 5, { color: i % 4 ? 0x8a7a60 : 0xffd060, add: i % 4 === 0, op: 0.85, size: 50, life: 2.2, grow: 1.5, vz: 120 + Math.random() * 120 }); } shakeCam(x, y, z, 5); Audio.boom(d * 0.4, 100); return true; }
  if (k === 'mfort') { const rg = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 72), new THREE.MeshBasicMaterial({ color: 0x60ff90, transparent: true, opacity: 0.7, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); rg.rotation.x = -Math.PI / 2; rg.position.copy(toThree(x, y, z + 3)); scene.add(rg); fadeOut([rg], 1000, (t0) => rg.scale.setScalar(r * (0.6 + t0 * 0.4))); return true; }
  return false;
}
const saurerBeams = new Map();
function animSaurer(o, u, b, now, id) {
  const d = G.VEHICLES.dsaurer, spd = b[14] || 0, flags = b[13], bs = Array.isArray(b[18]) ? b[18] : null, ph = bs ? bs[0] : 0;
  const w = Math.min(1, spd / d.speed), t = now * (0.6 + spd * 0.02) + id;
  u.legs.forEach((Lg) => { const s0 = Math.sin(t + (Lg.sd > 0 ? 0 : Math.PI)); Lg.hip.rotation.z = s0 * 0.3 * w; Lg.knee.rotation.z = -Math.max(0, s0) * 0.35 * w; });
  u.tail.forEach((sg, i) => { sg.rotation.y = Math.sin(now * 0.8 + i * 0.5) * 0.04 * (i ? 1 : 0.5); });
  u.fan.rotation.x += ph === 1 ? 0.6 : ph === 2 || ph === 4 ? 0.3 : 0.02;
  u.fanGlow.material.opacity = ph === 1 ? 0.9 + Math.sin(now * 30) * 0.1 : ph === 2 || ph === 4 ? 0.5 : 0;
  u.jaw.rotation.z = ph === 2 || ph === 4 ? -0.5 : ph === 1 ? -0.2 : 0;
  u.mouthGlow.material.opacity = ph === 1 || ph === 2 || ph === 4 ? 1 : 0; u.mouthGlow.scale.setScalar(d.H * (ph === 1 ? 0.15 + Math.sin(now * 20) * 0.03 : 0.25));
  const open = !!(flags & 262144) || ph === 3 || ph === 5;
  u.hatch.forEach((h0) => { h0.m.position.z = h0.sd * d.W * (open ? 0.17 : 0.08); });
  u.corb.material.color.setHex(open ? 0xff2010 : 0x400000); u.coreGlow.material.opacity = open ? 0.9 + Math.sin(now * 25) * 0.1 : 0; u.coreGlow.scale.setScalar(d.H * (ph === 3 ? 0.6 : ph === 5 ? 0.3 + Math.sin(now * 30) * 0.08 : 0.35));
  u.visor.material.color.setHex(flags & 64 ? 0xffffff : 0xff2020);
  u.arms.forEach((A, i) => { A.sh.rotation.z = (flags & 128) && (flags & 8192) ? -0.6 + Math.sin(now * 12 + i) * 0.4 : -0.3; });
  if (u.mshield) u.mshield.visible = !!(flags & 16);
  // 빔 (월드 공간)
  let B = saurerBeams.get(id);
  const beamOn = bs && (ph === 2 || ph === 3 || ph === 4);
  if (beamOn) {
    if (!B) {
      const core = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x9a40ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      B = { core, glow }; scene.add(core); scene.add(glow); saurerBeams.set(id, B);
    }
    const red = ph === 3, sx = bs[1], sy = bs[2], sz = bs[3], ex = bs[4], ey = bs[5], ez = bs[6];
    const a = new THREE.Vector3(sx, sz, sy), e2 = new THREE.Vector3(ex, ez, ey), mid = a.clone().add(e2).multiplyScalar(0.5), len = a.distanceTo(e2) || 1;
    for (const [m, r0] of [[B.core, red ? 45 : 28], [B.glow, (red ? 130 : 85) * (1 + Math.sin(now * 40) * 0.12)]]) { m.position.copy(mid); m.scale.set(r0, len, r0); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), e2.clone().sub(a).normalize()); }
    B.glow.material.color.setHex(red ? 0xff1010 : 0x9a40ff); B.core.material.color.setHex(red ? 0xffd0c0 : 0xf4e8ff);
    // 원거리 포격 중엔 빔이 나오는 다크 디멘션 포탈이 빔이 끝날 때까지 열려 있음 (입구: 입 앞 · 출구: 빔 시작점)
    if (ph === 4) {
      if (!B.port) { B.port = []; for (let i = 0; i < 2; i++) { const g0 = new THREE.Group(); g0.add(new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.MeshBasicMaterial({ color: 0x050008, transparent: true, opacity: 0.88, depthWrite: false, side: THREE.DoubleSide }))); const rm = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.06, 8, 48), new THREE.MeshBasicMaterial({ color: 0x9a50ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); rm.rotation.x = Math.PI / 2; g0.add(rm); g0.userData.rim = rm; scene.add(g0); B.port.push(g0); } }
      const mp = new THREE.Vector3(); u.mouthGlow.getWorldPosition(mp); const fwd = new THREE.Vector3(1, 0, 0).applyQuaternion(o.quaternion);
      const pts = [[sx, sz, sy, 300], [mp.x + fwd.x * 160, mp.y, mp.z + fwd.z * 160, 220]];
      B.port.forEach((g0, i) => { const [px, py, pz, pr] = pts[i]; g0.position.set(px, py, pz); g0.scale.setScalar(pr * (1 + Math.sin(now * 6 + i) * 0.05)); g0.userData.rim.rotation.z += 0.12; if (Math.random() < 0.5) { const an = Math.random() * 6.283; puff(px + Math.cos(an) * pr * 1.3, pz + Math.sin(an) * pr * 1.3, py + G.rand(-pr * 0.3, pr * 0.3), { color: Math.random() < 0.2 ? 0x6a2aa0 : 0x0a0410, op: 0.85, size: pr * 0.25, life: 1, grow: -0.4, vx: -Math.cos(an) * pr * 0.9, vy: -Math.sin(an) * pr * 0.9, vz: 0 }); } });
    } else if (B.port) { B.port.forEach((g0) => { scene.remove(g0); disposeObj(g0); }); B.port = null; }
    if (Math.random() < 0.7) puff(ex + G.rand(-100, 100), ey + G.rand(-100, 100), ez + G.rand(0, 150), { color: red ? 0xff3010 : 0xb070ff, add: true, op: 1, size: 120, life: 0.6, grow: 2, vz: 30 });
  } else if (B) { if (B.port) B.port.forEach((g0) => { scene.remove(g0); disposeObj(g0); }); scene.remove(B.core); scene.remove(B.glow); B.core.geometry.dispose(); B.glow.geometry.dispose(); B.core.material.dispose(); B.glow.material.dispose(); saurerBeams.delete(id); }
}
// 다크 디멘션 포탈: 검은 연기 소용돌이 (양 끝)
const dpObjs = new Map();
function mkSmoke(r) {
  const g = new THREE.Group(), parts0 = [];
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.6, 32), new THREE.MeshBasicMaterial({ color: 0x050008, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = 1; g.add(disc);
  for (let i = 0; i < 26; i++) { const s0 = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: i % 5 === 0 ? 0x5a1a8a : 0x0a0410, transparent: true, opacity: 0.75, depthWrite: false })); s0.scale.setScalar(r * 0.5); g.add(s0); parts0.push({ s: s0, a: Math.random() * 6.28, h: Math.random(), sp: 0.6 + Math.random() }); }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.62, 1.2, 6, 40), new THREE.MeshBasicMaterial({ color: 0x8a40ff, transparent: true, opacity: 0.7 })); rim.rotation.x = Math.PI / 2; rim.position.y = 1.5; g.add(rim);
  g.userData = { parts0, r };
  return g;
}
function darkPortals(list) {
  const seen = new Set();
  for (const [id, ax, ay, az, bx, by, bz, r] of list) {
    seen.add(id);
    let o = dpObjs.get(id);
    if (!o) { o = [mkSmoke(r), mkSmoke(r)]; o.forEach((q) => scene.add(q)); dpObjs.set(id, o); }
    o[0].position.set(ax, az, ay); o[1].position.set(bx, bz, by);
  }
  for (const [id, o] of dpObjs) if (!seen.has(id)) { o.forEach((q) => { scene.remove(q); disposeObj(q); }); dpObjs.delete(id); }
}
function darkPortalAnim(now) {
  for (const o of dpObjs.values()) for (const g of o) { const U = g.userData; for (const P0 of U.parts0) { P0.a += 0.02 * P0.sp; const hh = (P0.h + now * 0.15 * P0.sp) % 1; const rr = U.r * (0.7 - hh * 0.5); P0.s.position.set(Math.cos(P0.a) * rr, hh * U.r * 1.6, Math.sin(P0.a) * rr); P0.s.material.opacity = 0.8 * (1 - hh); P0.s.scale.setScalar(U.r * (0.4 + hh * 0.5)); } }
}
// 데스스팅거 꼬리 마디: 분리 모드별 (전투탱크 · 강습 비행정 · 제트기 · 함선)
function mkPod(vt) {
  const d = G.VEHICLES[vt], m = d.pod, g = new THREE.Group(), u = { pod: m };
  const purple = mat('#5a2a78', { metalness: 0.55, roughness: 0.35, emissive: '#1a0826' }), pink = mat('#d8346a', { metalness: 0.4, roughness: 0.35, emissive: '#3a0818' }), black = mat('#1a1620', { metalness: 0.7, roughness: 0.4 }), white = mat('#f2f0f6', { metalness: 0.5, roughness: 0.2 });
  const glowP = new THREE.MeshBasicMaterial({ color: 0xff3aa0 });
  const body = new THREE.Group(); g.add(body); body.position.y = m === 's' ? 4 : m === 't' ? 7 : 0;
  const seg = box(24, 13, 16, purple); body.add(seg);
  const top = box(20, 3, 12, pink); top.position.y = 7.5; body.add(top);
  for (const x of [-11.5, 11.5]) { const rg = box(1, 14, 17, glowP); rg.position.x = x; body.add(rg); }
  const sp = box(8, 5, 3, black); sp.position.set(0, 10, 0); body.add(sp);
  const t = new THREE.Group(); t.position.set(4, 9, 0); body.add(t); u.turret = t;
  const tb = box(6, 3, 6, black); t.add(tb);
  const piv = new THREE.Group(); t.add(piv); u.barrel = piv;
  const bar = cyl(0.9, 1.2, 14, white, 8); bar.rotation.z = -Math.PI / 2; bar.position.x = 8; piv.add(bar);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 6), glowP); tip.position.x = 15; piv.add(tip);
  if (m === 't') { for (const z of [-9.5, 9.5]) { const tr = box(26, 6, 5, black); tr.position.set(0, -6, z); body.add(tr); for (let k = 0; k < 5; k++) { const wh = cyl(2.6, 2.6, 5.4, purple, 10); wh.rotation.x = Math.PI / 2; wh.position.set(-10 + k * 5, -6, z); body.add(wh); } } }
  else if (m === 'h') { for (const [x, z] of [[8, 11], [8, -11], [-8, 11], [-8, -11]]) { const rg = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.7, 6, 20), glowP); rg.rotation.x = Math.PI / 2; rg.position.set(x, -6, z); body.add(rg); const pd = cyl(4, 4, 2, black, 14); pd.position.set(x, -6, z); body.add(pd); } }
  else if (m === 'j') { const wing = box(14, 1.2, 30, purple); wing.position.set(-2, 0, 0); body.add(wing); for (const z of [-15, 15]) { const tipw = new THREE.Mesh(new THREE.ConeGeometry(1.5, 8, 5), white); tipw.rotation.z = -Math.PI / 2; tipw.position.set(-2, 0, z); body.add(tipw); } const nose = new THREE.Mesh(new THREE.ConeGeometry(6, 12, 6), white); nose.rotation.z = -Math.PI / 2; nose.position.x = 18; body.add(nose); for (const z of [-4, 4]) { const en = cyl(2.2, 2.6, 5, black, 10); en.rotation.z = Math.PI / 2; en.position.set(-14, 0, z); body.add(en); const fl = new THREE.Mesh(new THREE.ConeGeometry(2, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff60d0, transparent: true, opacity: 0.8 })); fl.rotation.z = Math.PI / 2; fl.position.set(-20, 0, z); body.add(fl); } }
  else if (m === 's') { const sh = new THREE.Shape(); sh.moveTo(17, 0); sh.quadraticCurveTo(8, 10, -2, 10); sh.lineTo(-15, 9); sh.lineTo(-15, -9); sh.lineTo(-2, -10); sh.quadraticCurveTo(8, -10, 17, 0); const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 6, bevelEnabled: false }), black); hull.geometry.rotateX(-Math.PI / 2); hull.position.y = -9; body.add(hull); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData = u;
  return g;
}
function mkReactor() {
  const g = new THREE.Group(), d = G.VEHICLES.dsreactor, u = { alien: 'dsreactor', rings: [] };
  const base = cyl(d.L * 0.6, d.L * 0.75, 20, mat('#2a1030', { metalness: 0.7 }), 20); base.position.y = 10; g.add(base);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(d.L * 0.4, 28, 18), new THREE.MeshBasicMaterial({ color: 0xff3aa0 })); orb.position.y = d.H * 0.55; g.add(orb); u.orb = orb;
  const og = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xff40c0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 })); og.scale.setScalar(d.L * 2); og.position.y = d.H * 0.55; g.add(og); u.og = og;
  for (let k = 0; k < 3; k++) { const rg = new THREE.Mesh(new THREE.TorusGeometry(d.L * (0.55 + k * 0.1), 1.5, 8, 48), new THREE.MeshBasicMaterial({ color: k === 1 ? 0xffffff : 0xff3aa0 })); rg.position.y = d.H * 0.55; rg.rotation.x = k * 1.1; g.add(rg); u.rings.push(rg); }
  for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283, t = cyl(4, 6, d.H * 1.4, mat('#4a2060', { metalness: 0.6 }), 8); t.position.set(Math.cos(a) * d.L * 0.7, d.H * 0.7, Math.sin(a) * d.L * 0.7); t.rotation.z = Math.cos(a) * 0.2; t.rotation.x = -Math.sin(a) * 0.2; g.add(t); }
  g.userData = u;
  return g;
}
// 입체기동장치: 허리 장치·가스통·칼집 + 와이어
function odmVisual(o, u, b, flags, now, id) {
  const on = !!(flags & 512), type = b[15] || 1;
  if (!u.odm) {
    const g = new THREE.Group(); o.add(g); u.odm = g;
    const metal = mat('#9aa2ab', { metalness: 0.85, roughness: 0.3 }), dark = mat('#3a3d42', { metalness: 0.6 }), leather = mat('#5a3a22', { roughness: 0.9 });
    const belt = box(0.36, 0.06, 0.42, leather); belt.position.y = 1.0; g.add(belt);
    for (const s of [-1, 1]) {
      const dev = box(0.16, 0.14, 0.12, metal); dev.position.set(-0.02, 0.98, s * 0.24); g.add(dev);
      const reel = cyl(0.06, 0.06, 0.05, dark, 10); reel.rotation.x = Math.PI / 2; reel.position.set(-0.02, 0.98, s * 0.31); g.add(reel);
      const sheath = box(0.1, 0.46, 0.12, metal); sheath.position.set(-0.04, 0.68, s * 0.22); sheath.rotation.z = 0.25; g.add(sheath); sheath.userData.std = true;
      const tank = cyl(0.06, 0.06, 0.4, metal, 10); tank.rotation.z = Math.PI / 2 + 0.3; tank.position.set(-0.2, 0.72, s * 0.22); g.add(tank);
    }
    const fan = cyl(0.09, 0.09, 0.08, dark, 12); fan.rotation.z = Math.PI / 2; fan.position.set(-0.2, 1.0, 0); g.add(fan);
    const blades = new THREE.Group(); g.add(blades); u.odmBlades = blades;
    for (const s of [-1, 1]) { const bl = box(0.7, 0.04, 0.012, mat('#e8eef4', { metalness: 0.95, roughness: 0.1 })); bl.position.set(0.5, 0.95, s * 0.32); blades.add(bl); }
    const guns = new THREE.Group(); g.add(guns); u.odmGuns = guns;
    for (const s of [-1, 1]) { const gb = cyl(0.04, 0.05, 0.5, dark, 8); gb.rotation.z = -Math.PI / 2; gb.position.set(0.45, 0.95, s * 0.3); guns.add(gb); }
    const wire = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0x2a2a2a })); wire.frustumCulled = false; g.add(wire); u.odmWire = wire;
    const wire2 = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0x2a2a2a })); wire2.frustumCulled = false; g.add(wire2); u.odmWire2 = wire2;
  }
  u.odm.visible = on;
  if (!on) return;
  u.odmBlades.visible = type === 1; u.odmGuns.visible = type === 2;
  const A = b[14];
  for (const [w, s] of [[u.odmWire, 1], [u.odmWire2, -1]]) {
    w.visible = !!A;
    if (A) { const loc = o.worldToLocal(new THREE.Vector3(A[0] + s * 0.25 * Math.sin(b[5]), A[2], A[1] - s * 0.25 * Math.cos(b[5]))); const pa = w.geometry.attributes.position; pa.setXYZ(0, -0.02, 0.98, s * 0.31); pa.setXYZ(1, loc.x, loc.y, loc.z); pa.needsUpdate = true; w.geometry.computeBoundingSphere(); }
  }
  const wx = o.position.x, wy = o.position.z, wz = o.position.y;
  const mine = C.me && id === C.me.e;
  if ((flags & 1024) && Math.random() < (mine ? 0.12 : 0.5)) puff(wx - Math.cos(b[5]) * 0.3, wy - Math.sin(b[5]) * 0.3, wz + 0.9, { color: 0xf0f0f0, op: 0.5, size: 0.45, life: 0.7, grow: 2.5, vz: 0.3 });
  if ((flags & 2048) && Math.random() < (mine ? 0.3 : 0.9)) puff(wx - Math.cos(b[5]) * 0.4, wy - Math.sin(b[5]) * 0.4, wz + 0.9, { color: 0xffffff, op: 0.8, size: 0.8, life: 0.8, grow: 3, vz: 0 });
}
// 데스스팅거 내부 (동력로 구역)
const dsiView = (() => {
  let g = null, slot = -1, portal = null;
  let mad = 0, coreLb = null;
  // 매드썬더 내부: 고대 최강국의 지하 기지 (석조·청동 미로, 푸른 룬 등)
  function buildMad(s) {
    const R = G.dsiRect(s), D = Object.assign({}, G.dsiDim(s), { z: R.z }), M = G.madMaze(s), c0 = M.c, T0 = G.MADM.T;
    const stoneT = tex(256, 256, (c, w, h) => { c.fillStyle = '#4a4436'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < w; x += 64) { c.fillStyle = ['#575040', '#4e473a', '#5e5646', '#443e32'][(x + y * 3) & 3]; c.fillRect(x + 2, y + 2, 60, 28); } c.strokeStyle = '#2a2620'; c.lineWidth = 2; for (let i = 0; i < 14; i++) { c.beginPath(); let x = Math.random() * w, y = Math.random() * h; c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += G.rand(-20, 20); y += G.rand(-20, 20); c.lineTo(x, y); } c.stroke(); } });
    stoneT.wrapS = stoneT.wrapT = THREE.RepeatWrapping;
    const runeT = tex(256, 512, (c, w, h) => { c.fillStyle = '#3c3628'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 40) { c.fillStyle = '#4c4534'; c.fillRect(0, y, w, 36); } c.strokeStyle = '#40d8ff'; c.lineWidth = 3; c.shadowColor = '#40d8ff'; c.shadowBlur = 8; for (let i = 0; i < 9; i++) { const y = 60 + i * 50; c.beginPath(); c.moveTo(20, y); for (let x = 20; x < w - 20; x += 18) c.lineTo(x + 9, y + (((x / 18) | 0) % 2 ? -8 : 8)); c.stroke(); } c.fillStyle = '#80ecff'; for (let i = 0; i < 18; i++) c.fillRect(30 + (i % 6) * 36, 470 - Math.floor(i / 6) * 14, 10, 6); });
    const fm = new THREE.MeshStandardMaterial({ map: stoneT, roughness: 0.9, metalness: 0.1, emissive: 0x0e0c08 }); stoneT.repeat.set(D.w / 120, D.d / 120);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(D.w, D.d), fm); floor.rotation.x = -Math.PI / 2; floor.position.set(R.cx, D.z, R.cy); g.add(floor);
    const wT = stoneT.clone(); wT.needsUpdate = true; wT.repeat.set(D.w / 200, D.H / 200);
    const wm = new THREE.MeshStandardMaterial({ map: wT, roughness: 0.9, metalness: 0.1, emissive: 0x0c0a06, side: THREE.BackSide });
    const room = new THREE.Mesh(new THREE.BoxGeometry(D.w, D.H, D.d), [wm, wm, wm, new THREE.MeshBasicMaterial({ visible: false }), wm, wm]); room.position.set(R.cx, D.z + D.H / 2, R.cy); g.add(room);
    const rm = new THREE.MeshStandardMaterial({ map: runeT, roughness: 0.8, metalness: 0.3, emissive: 0x1a6080, emissiveMap: runeT, emissiveIntensity: 0.6 });
    const bz = new THREE.MeshStandardMaterial({ color: 0x8a6a30, metalness: 0.85, roughness: 0.35 }), cry = new THREE.MeshBasicMaterial({ color: 0x60e0ff });
    const wallG = new THREE.BoxGeometry(1, 1, 1);
    const wall = (x, y, lx, ly) => { const m = new THREE.Mesh(wallG, rm); m.scale.set(lx, D.H, ly); m.position.set(x, D.z + D.H / 2, y); g.add(m); };
    for (let i = 0; i < M.nx; i++) for (let j = 0; j < M.ny; j++) {
      const x0 = R.x0 + i * c0, y0 = R.y0 + j * c0;
      if (i < M.nx - 1 && M.E[i][j]) wall(x0 + c0, y0 + c0 / 2, T0, c0 + T0);
      if (j < M.ny - 1 && M.S[i][j]) wall(x0 + c0 / 2, y0 + c0, c0 + T0, T0);
      if (i > 0 && j > 0) { const col = cyl(T0 * 0.9, T0 * 1.1, D.H, bz, 8); col.position.set(x0, D.z + D.H / 2, y0); g.add(col); }
      if ((i * 7 + j * 3) % 5 === 0) { const cr = new THREE.Mesh(new THREE.OctahedronGeometry(14, 0), cry); cr.position.set(x0 + c0 / 2, D.z + D.H - 60, y0 + c0 / 2); g.add(cr); }
    }
    // 바닥 가이드 문양 (입구 근처만 — 깊은 곳은 어둠)
    const lt = new THREE.PointLight(0x60d0ff, 2, 900, 1.4); lt.position.set(R.gate.x + 200, D.z + 300, R.gate.y); g.add(lt);
    const rl = new THREE.PointLight(0x40c0ff, 3, 700, 1.2); rl.position.set(M.reactor.x, D.z + 200, M.reactor.y); g.add(rl);
    coreLb = textSprite('⚡ 매드썬더 동력 코어', '#80e0ff', 20); coreLb.position.set(M.reactor.x, D.z + 260, M.reactor.y); g.add(coreLb); coreLb.visible = false;
    const lb0 = textSprite('🏛 고대 최강국의 지하 기지 — 동력 코어는 가장 깊은 곳에', '#ffe0a0', 16); lb0.position.set(R.gate.x + 160, D.z + 140, R.gate.y); g.add(lb0);
  }
  function build(s, isMad) {
    if (g) { scene.remove(g); disposeObj(g); }
    const R = G.dsiRect(s), D = Object.assign({}, G.dsiDim(s), { z: R.z }); g = new THREE.Group(); scene.add(g); slot = s; mad = isMad ? 1 : 0; coreLb = null;
    if (isMad) { buildMad(s); portal = new THREE.Group(); portal.position.set(R.gate.x, D.z + 40, R.gate.y); g.add(portal); const ring = new THREE.Mesh(new THREE.TorusGeometry(36, 4, 10, 40), new THREE.MeshBasicMaterial({ color: 0x80e0ff })); ring.rotation.y = Math.PI / 2; portal.add(ring); const disc = new THREE.Mesh(new THREE.CircleGeometry(33, 32), new THREE.MeshBasicMaterial({ color: 0x2080a0, transparent: true, opacity: 0.6, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); disc.rotation.y = Math.PI / 2; portal.add(disc); portal.userData.disc = disc; const lb = textSprite('🌀 입구 — E: 등 위로 나가기', '#b0f0ff', 14); lb.position.y = 60; portal.add(lb); return; }
    const fleshT = tex(256, 256, (c, w, h) => { c.fillStyle = '#2a1030'; c.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { c.strokeStyle = ['#5a2050', '#3a1238', '#7a2a5a'][i % 3]; c.lineWidth = 2 + Math.random() * 5; c.beginPath(); c.moveTo(Math.random() * w, Math.random() * h); c.bezierCurveTo(Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h); c.stroke(); } c.fillStyle = '#ff3aa0'; for (let i = 0; i < 18; i++) c.fillRect(Math.random() * w, Math.random() * h, 3, 3); });
    fleshT.wrapS = fleshT.wrapT = THREE.RepeatWrapping; fleshT.repeat.set(D.w / 200, D.d / 200);
    const fm = new THREE.MeshStandardMaterial({ map: fleshT, roughness: 0.6, metalness: 0.4, emissive: 0x12040e });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(D.w, D.d), fm); floor.rotation.x = -Math.PI / 2; floor.position.set(R.cx, D.z, R.cy); g.add(floor);
    const wm = new THREE.MeshStandardMaterial({ map: fleshT, roughness: 0.6, metalness: 0.4, emissive: 0x1a0614, side: THREE.BackSide });
    const room = new THREE.Mesh(new THREE.BoxGeometry(D.w, D.H, D.d), [wm, wm, wm, new THREE.MeshBasicMaterial({ visible: false }), wm, wm]); room.position.set(R.cx, D.z + D.H / 2, R.cy); g.add(room);
    // 기둥 (와이어 앵커용): 서버와 같은 격자
    const pm = new THREE.MeshStandardMaterial({ color: 0x4a2060, metalness: 0.7, roughness: 0.35, emissive: 0x14041a }), gl = new THREE.MeshBasicMaterial({ color: 0xff3aa0 });
    const c0 = D.cell;
    for (let x = R.x0 + c0 / 2; x < R.x1; x += c0) for (let y = R.y0 + c0 / 2; y < R.y1; y += c0) { const pl = G.dsiPillar(s, x, y); if (!pl) continue; const col = cyl(pl.r, pl.r * 1.3, D.H, pm, 8); col.position.set(pl.x, D.z + D.H / 2, pl.y); g.add(col); for (const hh of [90, 220, 350]) { const rg = new THREE.Mesh(new THREE.TorusGeometry(pl.r * 1.1, 1.5, 6, 16), gl); rg.rotation.x = Math.PI / 2; rg.position.set(pl.x, D.z + hh, pl.y); g.add(rg); } }
    // 갈비뼈 아치 (천장)
    for (let x = R.x0 + 150; x < R.x1; x += 200) { const arch = new THREE.Mesh(new THREE.TorusGeometry(D.d * 0.5, 10, 6, 24, Math.PI), pm); arch.rotation.y = Math.PI / 2; arch.position.set(x, D.z + D.H - D.d * 0.5 - 20, R.cy); arch.scale.set(1, 0.4, 1); g.add(arch); }
    // 동력로로 향하는 에너지 도관
    for (const dy of [-120, 120]) { const pipe = box(D.w - 600, 8, 14, gl); pipe.position.set(R.cx + 100, D.z + 4, R.cy + dy); g.add(pipe); }
    // 입구 포탈
    portal = new THREE.Group(); portal.position.set(R.gate.x, D.z + 40, R.gate.y); g.add(portal);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(36, 4, 10, 40), new THREE.MeshBasicMaterial({ color: 0xff7fd0 })); ring.rotation.y = Math.PI / 2; portal.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(33, 32), new THREE.MeshBasicMaterial({ color: 0x8a20a0, transparent: true, opacity: 0.6, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); disc.rotation.y = Math.PI / 2; portal.add(disc); portal.userData.disc = disc;
    const lb = textSprite('🌀 입구 — E: 등 위로 나가기', '#ffb0e0', 14); lb.position.y = 60; portal.add(lb);
    const rl = textSprite('⚡ 동력로', '#ff7fa0', 20); rl.position.set(R.reactor.x, D.z + 200, R.reactor.y); g.add(rl);
  }
  return {
    tick() {
      const m = C.me && C.me.dsi;
      if (!m) { if (g) g.visible = false; return false; }
      if (!g || slot !== m.s || mad !== (m.mad ? 1 : 0)) build(m.s, m.mad);
      if (coreLb) coreLb.visible = !!m.rd;
      g.visible = true;
      const R = G.dsiRect(m.s), D = G.dsiDim(m.s), cam = camera.position;
      cam.x = G.clamp(cam.x, R.x0 + 3, R.x1 - 3); cam.z = G.clamp(cam.z, R.y0 + 3, R.y1 - 3); cam.y = G.clamp(cam.y, D.z + 2, D.z + D.H - 4);
      if (mad) { scene.fog.color.setHex(0x0a0c10); scene.fog.near = 120; scene.fog.far = 1500; } else { scene.fog.color.setHex(0x14060f); scene.fog.near = 200; scene.fog.far = 2600; } scene.background = scene.fog.color; sky.visible = false; stars.visible = false;
      if (portal) portal.userData.disc.rotation.x += 0.03;
      return true;
    },
  };
})();
// 외계 전쟁 보행기 · 마더쉽 장치
function mkAlienThing(vt) {
  const d = G.VEHICLES[vt], g = new THREE.Group(), u = { alien: vt };
  const am = mat('#2a1838', { metalness: 0.8, roughness: 0.25, emissive: '#120818' }), am2 = mat('#4a2a5e', { metalness: 0.7, roughness: 0.3 });
  const gl = new THREE.MeshBasicMaterial({ color: 0xff3a8a, fog: false }), gl2 = new THREE.MeshBasicMaterial({ color: 0x9f6aff, fog: false });
  if (vt === 'awalker') {
    const body = new THREE.Group(); body.position.y = d.H * 0.7; g.add(body); u.body = body; u.legs = [];
    const hull = new THREE.Mesh(new THREE.SphereGeometry(d.L * 0.38, 16, 10), am); hull.scale.set(1.2, 0.55, 1); body.add(hull);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(d.L * 0.08, 12, 8), gl); eye.position.set(d.L * 0.42, 0, 0); body.add(eye);
    for (const s of [-1, 1]) { const gun = cyl(0.9, 1.2, d.L * 0.5, am2, 8); gun.rotation.z = Math.PI / 2; gun.position.set(d.L * 0.3, -d.H * 0.06, s * d.W * 0.3); body.add(gun); }
    for (let k = 0; k < 3; k++) { const a = (k / 3) * 6.283 + 0.5, hip = new THREE.Group(); hip.position.set(Math.cos(a) * d.L * 0.25, 0, Math.sin(a) * d.L * 0.25); hip.rotation.y = -a; body.add(hip); const up = box(d.L * 0.5, 1.6, 1.6, am2); up.geometry.translate(d.L * 0.25, 0, 0); hip.add(up); hip.rotation.z = 0.5; const kn = new THREE.Group(); kn.position.x = d.L * 0.5; hip.add(kn); const lo = box(d.H * 0.85, 1.3, 1.3, am); lo.geometry.translate(d.H * 0.42, 0, 0); kn.add(lo); kn.rotation.z = -1.9; u.legs.push({ hip, kn, k }); }
    const rg = new THREE.Mesh(new THREE.TorusGeometry(d.L * 0.4, 0.5, 6, 24), gl2); rg.rotation.x = Math.PI / 2; body.add(rg);
  } else if (vt === 'mscore') {
    // 모선 코어: 거대 에너지 구체 + 회전 고리 + 기둥
    const base = cyl(d.L * 0.6, d.L * 0.75, 30, am, 24); base.position.y = 15; g.add(base);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283, pil = box(14, d.H, 14, am2); pil.position.set(Math.cos(a) * d.L * 0.55, d.H / 2, Math.sin(a) * d.L * 0.55); g.add(pil); const tip = new THREE.Mesh(new THREE.SphereGeometry(10, 8, 6), gl); tip.position.set(pil.position.x, d.H + 8, pil.position.z); g.add(tip); }
    const orb = new THREE.Mesh(new THREE.SphereGeometry(d.L * 0.32, 32, 20), new THREE.MeshBasicMaterial({ color: 0xff5ab0, fog: false })); orb.position.y = d.H * 0.5; g.add(orb); u.orb = orb;
    const og = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xff3aa0, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9, fog: false })); og.scale.setScalar(d.L * 1.6); og.position.y = d.H * 0.5; g.add(og); u.og = og;
    u.rings = [];
    for (let k = 0; k < 3; k++) { const rg = new THREE.Mesh(new THREE.TorusGeometry(d.L * (0.45 + k * 0.1), 3, 8, 64), k === 1 ? gl2 : gl); rg.position.y = d.H * 0.5; rg.rotation.x = k * 0.9; g.add(rg); u.rings.push(rg); }
  } else if (vt === 'amheart') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(d.L * 0.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), am); g.add(dome);
    const core = new THREE.Mesh(new THREE.SphereGeometry(d.L * 0.2, 24, 16), new THREE.MeshBasicMaterial({ color: 0xff2050, fog: false })); core.position.y = d.L * 0.32; g.add(core); u.orb = core;
    const og = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xff2050, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8, fog: false })); og.scale.setScalar(d.L * 1.2); og.position.y = d.L * 0.32; g.add(og); u.og = og;
    for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283, sp = new THREE.Mesh(new THREE.ConeGeometry(16, d.H * 1.4, 6), am2); sp.position.set(Math.cos(a) * d.L * 0.48, d.H * 0.5, Math.sin(a) * d.L * 0.48); sp.rotation.z = -Math.cos(a) * 0.3; sp.rotation.x = Math.sin(a) * 0.3; g.add(sp); }
    u.rings = []; const rg = new THREE.Mesh(new THREE.TorusGeometry(d.L * 0.62, 6, 8, 64), gl); rg.rotation.x = Math.PI / 2; rg.position.y = 20; g.add(rg); u.rings.push(rg);
  } else if (vt === 'amnode') {
    const ob = new THREE.Mesh(new THREE.CylinderGeometry(10, 40, d.H, 6), am); ob.position.y = d.H / 2; g.add(ob);
    const cr = new THREE.Mesh(new THREE.OctahedronGeometry(26, 0), gl2); cr.position.y = d.H + 30; g.add(cr); u.orb = cr;
    u.rings = []; const rg = new THREE.Mesh(new THREE.TorusGeometry(d.L * 0.6, 2.5, 6, 40), gl2); rg.position.y = d.H + 30; g.add(rg); u.rings.push(rg);
  } else if (vt === 'apylon') {
    const p = cyl(1.5, 4, d.H, am, 8); p.position.y = d.H / 2; g.add(p);
    for (let k = 0; k < 4; k++) { const rg = new THREE.Mesh(new THREE.TorusGeometry(5 - k * 0.8, 0.5, 6, 20), gl2); rg.rotation.x = Math.PI / 2; rg.position.y = d.H * (0.35 + k * 0.15); g.add(rg); }
    const ball = new THREE.Mesh(new THREE.SphereGeometry(3.5, 12, 8), gl2); ball.position.y = d.H + 2; g.add(ball); u.orb = ball;
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData = u;
  return g;
}
function animAlien(o, u, b, now, id) {
  const off = C.me && C.me.minv && C.me.minv.off, flags = b[13], stun = off || flags & 32768;
  if (u.rings) u.rings.forEach((r, i) => { r.rotation.z += stun ? 0.002 : 0.01 + i * 0.006; r.rotation.y += stun ? 0 : 0.004; });
  if (u.orb) { const s = stun ? 0.7 + Math.random() * 0.15 : 1 + Math.sin(now * 3 + id) * 0.06; u.orb.scale.setScalar(s); if (u.alien === 'mscore' || u.alien === 'amheart') u.orb.material.color.setHex(stun ? (Math.random() < 0.3 ? 0xffd040 : 0x4a2040) : u.alien === 'mscore' ? 0xff5ab0 : 0xff2050); }
  if (u.og) u.og.material.opacity = stun ? 0.25 + Math.random() * 0.3 : 0.85;
  if (u.legs && u.alien === 'awalker') { const sp = b[14] || 0, ph = now * 3 + id; u.legs.forEach((Lg) => { Lg.hip.rotation.z = 0.5 + Math.max(0, Math.sin(ph + Lg.k * 2.1)) * 0.3 * Math.min(1, sp / 10); }); }
}
// ============================================================ 외계 마더쉽 (내부 · 외피)
const ams = (() => {
  const A = G.AMS, g = new THREE.Group(); g.visible = false; scene.add(g);
  const R = () => G.amsRect();
  const floorTex = tex(512, 512, (c, w, h) => { c.fillStyle = '#16101e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2e2240'; c.lineWidth = 6; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * w / 4, 0); c.lineTo(i * w / 4, h); c.stroke(); c.beginPath(); c.moveTo(0, i * h / 4); c.lineTo(w, i * h / 4); c.stroke(); } c.strokeStyle = '#b0306a'; c.lineWidth = 2; c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke(); c.fillStyle = '#ff4aa0'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) c.fillRect(i * w / 4 + 6, j * h / 4 + 6, 10, 10); });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  const ceilTex = tex(256, 256, (c, w, h) => { c.fillStyle = '#0e0a14'; c.fillRect(0, 0, w, h); c.fillStyle = '#5a3aa0'; for (let i = 0; i < 4; i++) c.fillRect(20 + i * 60, 30, 30, 196); c.fillStyle = '#ff5ab0'; c.fillRect(0, 124, w, 8); });
  ceilTex.wrapS = ceilTex.wrapT = THREE.RepeatWrapping;
  const deckTex = tex(512, 512, (c, w, h) => { c.fillStyle = '#2a2030'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = ['#3a2c46', '#221a2a', '#4a3456'][i % 3]; c.fillRect(Math.random() * w, Math.random() * h, 40 + Math.random() * 120, 20 + Math.random() * 80); } c.strokeStyle = '#ff2a6a'; c.lineWidth = 3; c.strokeRect(4, 4, w - 8, h - 8); });
  deckTex.wrapS = deckTex.wrapT = THREE.RepeatWrapping;
  let built = false, inner, outer, pillars, bands, ships, lights, nave, cham, portals = [];
  function build() {
    built = true;
    const r = R(), w = r.x1 - r.x0, d = r.y1 - r.y0, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
    inner = new THREE.Group(); outer = new THREE.Group(); g.add(inner); g.add(outer);
    // 내부: 바닥 · 천장 · 벽
    const fm = new THREE.MeshStandardMaterial({ map: floorTex, color: 0xffffff, roughness: 0.55, metalness: 0.5, emissive: 0x0c0610 }); floorTex.repeat.set(w / 800, d / 800);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, d), fm); floor.rotation.x = -Math.PI / 2; floor.position.set(cx, A.z, cy); floor.receiveShadow = true; inner.add(floor);
    const cm = new THREE.MeshBasicMaterial({ map: ceilTex, color: 0x9080a0 }); ceilTex.repeat.set(w / 600, d / 600);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), cm); ceil.rotation.x = Math.PI / 2; ceil.position.set(cx, A.z + A.H - 100, cy); inner.add(ceil);
    const wm = new THREE.MeshStandardMaterial({ color: 0x2a1c36, roughness: 0.6, metalness: 0.6, emissive: 0x140a1c, side: THREE.BackSide });
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, A.H - 100, d), [wm, wm, new THREE.MeshBasicMaterial({ visible: false }), new THREE.MeshBasicMaterial({ visible: false }), wm, wm]); walls.position.set(cx, A.z + (A.H - 100) / 2, cy); inner.add(walls);
    // 중앙 회랑 유도등 (격납고 → 코어)
    const K = G.amsKeys();
    const nm = new THREE.MeshBasicMaterial({ color: 0xff3a8a });
    for (const s of [-1, 1]) { const strip = box(K.core.x - K.gate.x, 4, 14, nm); strip.position.set((K.core.x + K.gate.x) / 2, A.z + 2, K.core.y + s * 700); inner.add(strip); }
    nave = new THREE.InstancedMesh(new THREE.BoxGeometry(60, 8, 60), new THREE.MeshBasicMaterial({ color: 0xffffff }), 120); { const m4 = new THREE.Matrix4(); for (let i = 0; i < 120; i++) { m4.makeTranslation(K.gate.x + 400 + i * ((K.core.x - K.gate.x - 800) / 119), A.z + 6, K.core.y); nave.setMatrixAt(i, m4); } } nave.userData.base = K; inner.add(nave);
    // 격납고 표지
    const gs = textSprite('격납고 → 코어 ' + Math.round((K.core.x - K.gate.x) / 1000) + 'km', '#ff9fd0', 40); gs.position.set(K.gate.x + 200, A.z + 220, K.gate.y); inner.add(gs);
    // 기둥 · 띠 · 정박 함선 (인스턴스, 카메라 주변 재배치)
    pillars = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1.25, 1, 6), new THREE.MeshStandardMaterial({ color: 0x3a2850, metalness: 0.7, roughness: 0.35, emissive: 0x100818 }), 500); pillars.count = 0; inner.add(pillars);
    bands = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.06, 1.06, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xff3a8a }), 1500); bands.count = 0; inner.add(bands);
    ships = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 5), new THREE.MeshStandardMaterial({ color: 0x5a3a70, metalness: 0.8, roughness: 0.3, emissive: 0x1a0a20 }), 300); ships.count = 0; inner.add(ships);
    lights = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xb080ff }), 300); lights.count = 0; inner.add(lights);
    // 코어 방: 바닥 방사형 도관 + 포탈 고리
    cham = new THREE.Group(); cham.position.set(K.core.x, A.z, K.core.y); inner.add(cham);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283, c0 = box(2400, 6, 30, new THREE.MeshBasicMaterial({ color: k % 2 ? 0xff3a8a : 0x9f6aff })); c0.position.set(Math.cos(a) * 1300, 3, Math.sin(a) * 1300); c0.rotation.y = -a; cham.add(c0); }
    const ringF = new THREE.Mesh(new THREE.RingGeometry(1900, 2000, 96), new THREE.MeshBasicMaterial({ color: 0xff3a8a, side: THREE.DoubleSide })); ringF.rotation.x = -Math.PI / 2; ringF.position.y = 4; cham.add(ringF);
    for (const q of G.amsPortals()) {
      const pg = new THREE.Group(); pg.position.set(q.x - K.core.x, 90, q.y - K.core.y); cham.add(pg); pg.visible = false;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(70, 8, 10, 48), new THREE.MeshBasicMaterial({ color: 0x7fe8ff })); pg.add(ring);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(66, 40), new THREE.MeshBasicMaterial({ color: 0x3a6aff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); pg.add(disc);
      const lb = textSprite('🌀 포탈 → 외피 위', '#9fe8ff', 26); lb.position.y = 120; pg.add(lb);
      pg.lookAt(K.core.x, A.z + 90, K.core.y); pg.rotation.y += 0; portals.push({ pg, disc, ring });
    }
    // 외피: 상판 · 하부 · 측면 + 상부 구조물
    const hm = new THREE.MeshStandardMaterial({ color: 0x3a2a48, metalness: 0.7, roughness: 0.4, emissive: 0x0a0610 });
    const dm = new THREE.MeshStandardMaterial({ map: deckTex, color: 0xffffff, metalness: 0.6, roughness: 0.5, emissive: 0x0a0610 }); deckTex.repeat.set(w / 1500, d / 1500);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(w, d), dm); top.rotation.x = -Math.PI / 2; top.position.set(cx, A.z + A.H, cy); top.receiveShadow = true; outer.add(top);
    const bot = new THREE.Mesh(new THREE.PlaneGeometry(w, d), hm); bot.rotation.x = Math.PI / 2; bot.position.set(cx, A.z - 300, cy); outer.add(bot);
    const side = new THREE.Mesh(new THREE.BoxGeometry(w, A.H + 300, d), [hm, hm, new THREE.MeshBasicMaterial({ visible: false }), new THREE.MeshBasicMaterial({ visible: false }), hm, hm]); side.position.set(cx, A.z - 300 + (A.H + 300) / 2, cy); outer.add(side);
    const rimM = new THREE.MeshBasicMaterial({ color: 0xff2a6a, fog: false });
    for (const [x, z, ww, dd] of [[cx, r.y0, w, 40], [cx, r.y1, w, 40], [r.x0, cy, 40, d], [r.x1, cy, 40, d]]) { const rim = box(ww, 30, dd, rimM); rim.position.set(x, A.z + A.H + 15, z); outer.add(rim); }
    const tw = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), hm, 260), tl = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff3a8a, fog: false }), 260), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s4 = new THREE.Vector3(), p4 = new THREE.Vector3();
    for (let i = 0; i < 260; i++) { const hx = G.amsHash(i, 91), hy = G.amsHash(37, i), x = r.x0 + 600 + hx * (w - 1200), y = r.y0 + 600 + hy * (d - 1200); if (Math.hypot(x - K.core.x, y - K.core.y) < 2400) { tw.setMatrixAt(i, m4.makeScale(0, 0, 0)); tl.setMatrixAt(i, m4.makeScale(0, 0, 0)); continue; } const hh = 80 + G.amsHash(i, i) * 700, ww = 120 + G.amsHash(i, 3) * 500; tw.setMatrixAt(i, m4.compose(p4.set(x, A.z + A.H + hh / 2, y), q4, s4.set(ww, hh, ww * (0.4 + G.amsHash(5, i))))); tl.setMatrixAt(i, m4.compose(p4.set(x, A.z + A.H + hh + 10, y), q4, s4.set(20, 20, 20))); }
    outer.add(tw); outer.add(tl);
    const ht = textSprite('🎯 마더쉽 심장부', '#ff7fa0', 60); ht.position.set(K.core.x, A.z + A.H + 900, K.core.y); outer.add(ht); outer.userData.label = ht;
  }
  let lastCell = '';
  function relayout(cx, cz) {
    const r = R(), c = A.cell, i0 = Math.floor((cx - r.x0) / c), j0 = Math.floor((cz - r.y0) / c), key = i0 + ',' + j0;
    if (key === lastCell) return; lastCell = key;
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s4 = new THREE.Vector3(), p4 = new THREE.Vector3(), e4 = new THREE.Euler();
    let np = 0, nb = 0, ns = 0, nl = 0;
    const RR = 6;
    for (let i = i0 - RR; i <= i0 + RR; i++) for (let j = j0 - RR; j <= j0 + RR; j++) {
      const pl = G.amsPillarAt(i, j);
      if (pl) {
        if (np < 500) { pillars.setMatrixAt(np++, m4.compose(p4.set(pl.x, A.z + (A.H - 100) / 2, pl.y), q4.identity(), s4.set(pl.r, A.H - 100, pl.r))); }
        for (let k = 0; k < 3 && nb < 1500; k++) bands.setMatrixAt(nb++, m4.compose(p4.set(pl.x, A.z + 120 + k * 450, pl.y), q4.identity(), s4.set(pl.r, 14, pl.r)));
        continue;
      }
      const cxw = r.x0 + (i + 0.5) * c, cyw = r.y0 + (j + 0.5) * c, h = G.amsHash(i + 11, j + 5);
      if (cxw < r.x0 || cyw < r.y0 || cxw > r.x1 || cyw > r.y1) continue;
      const K = G.amsKeys(); if (Math.abs(cyw - K.core.y) < c * 0.9 || Math.hypot(cxw - K.core.x, cyw - K.core.y) < 2600) continue;
      // 정박한 외계 함대 (원뿔형 선체 열)
      if (h < 0.6) for (let k = 0; k < 3 && ns < 300; k++) { const L0 = 160 + G.amsHash(i, j + k) * 300; e4.set(0, 0, -Math.PI / 2); q4.setFromEuler(e4); ships.setMatrixAt(ns++, m4.compose(p4.set(cxw - 300 + k * 300, A.z + 60 + G.amsHash(k, i) * 300, cyw + (k - 1) * 260), q4, s4.set(L0 * 0.18, L0, L0 * 0.12))); }
      for (let k = 0; k < 2 && nl < 300; k++) lights.setMatrixAt(nl++, m4.compose(p4.set(cxw + (k ? 500 : -500), A.z + A.H - 140, cyw), q4.identity(), s4.set(26, 10, 26)));
    }
    pillars.count = np; bands.count = nb; ships.count = ns; lights.count = nl;
    [pillars, bands, ships, lights].forEach((m) => (m.instanceMatrix.needsUpdate = true));
  }
  return {
    tick() {
      const M = G.S && G.S.minv, on = M && !M.down;
      const cam = camera.position, hi = cam.y > 12000;
      if (!on || (!hi && !(C.me && C.me.minv))) { g.visible = false; return false; }
      if (!built) build();
      g.visible = true;
      const r = R(), mv = C.me && C.me.minv;
      if (mv && !mv.top) { cam.y = G.clamp(cam.y, A.z + 3, A.z + A.H - 140); cam.x = G.clamp(cam.x, r.x0 + 5, r.x1 - 5); cam.z = G.clamp(cam.z, r.y0 + 5, r.y1 - 5); }
      else if (mv && mv.top && cam.y < A.z + A.H + 3) cam.y = A.z + A.H + 3;
      const inRect = cam.x > r.x0 && cam.x < r.x1 && cam.z > r.y0 && cam.z < r.y1;
      const interior = inRect && cam.y > A.z - 300 && cam.y < A.z + A.H - 100;
      inner.visible = interior; outer.visible = !interior;
      if (interior) {
        relayout(cam.x, cam.z);
        scene.fog.color.setHex(0x120a1a); scene.fog.near = 800; scene.fog.far = 14000; scene.background = scene.fog.color; sky.visible = false; stars.visible = false;
        const off = C.me && C.me.minv && C.me.minv.off;
        portals.forEach((P0, k) => { P0.pg.visible = !!off; if (off) { P0.disc.rotation.z += 0.05; P0.disc.material.opacity = 0.45 + Math.sin(performance.now() / 200 + k) * 0.15; } });
        nave.material.color.setHex(off ? 0x553344 : (Math.floor(performance.now() / 300) % 2 ? 0xff5ab0 : 0xffffff));
        return true;
      }
      outer.userData.label.visible = !!(C.me && C.me.minv && C.me.minv.top) || (C.me && C.me.ms && cam.y > 20000);
      return false;
    },
  };
})();
// ============================================================ 최종 시스템 이펙트
function onFxFinal(f) {
  if (madFx(f)) return true;
  const [k, x, y, z, r] = f;
  const d = camera.position.distanceTo(toThree(x, y, z));
  if (k === 'mcas') {
    // 저거넛 에너지가 코어를 타고 퍼짐: 방사형 붉은 번개 + 바닥을 타고 흐르는 띠
    juggBurst(x, y, z, 500, false); flash(x, y, z + 50, 80000, 9000); shakeCam(x, y, z, 6);
    for (let k2 = 0; k2 < 3; k2++) { const L = lightning(2400 + k2 * 1200, 24, k2 === 1 ? 0xffc040 : 0xff3020); L.position.set(x, z, y); scene.add(L); let o = 1; const iv = setInterval(() => { o -= 0.04; L.material.opacity = o; L.scale.setScalar(1 + (1 - o) * 2.5); if (o <= 0) { clearInterval(iv); scene.remove(L); L.geometry.dispose(); L.material.dispose(); } }, 60); }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 96), new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); ring.rotation.x = -Math.PI / 2; ring.position.set(x, z - 150, y); scene.add(ring);
    let s0 = 100, o = 1; const iv = setInterval(() => { s0 += 420; o -= 0.012; ring.scale.setScalar(s0); ring.material.opacity = Math.max(0, o); if (o <= 0) { clearInterval(iv); scene.remove(ring); ring.geometry.dispose(); ring.material.dispose(); } }, 50);
    if (C.me && C.me.minv) { G.UI.redFlash(); G.UI.toast('⚡ 코어 과부하 — 외계 마더쉽 먹통!', 'major'); } Audio.boom(d * 0.2, 150);
  } else if (k === 'amx') {
    for (let i = 0; i < 14; i++) setTimeout(() => { const a = Math.random() * 6.283, rr = Math.random() * 9000; juggBurst(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z + G.rand(-200, 800), 600 + Math.random() * 600, i % 2 === 0); flash(x, y, z, 120000, 20000); }, i * 220);
    shakeCam(x, y, z, 10); G.UI.nukeFlash(); Audio.boom(0, 200);
  } else if (k === 'emp') {
    const sph = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color: 0xc050ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); sph.position.set(x, z, y); scene.add(sph);
    const L = lightning(r * 0.6, 18, 0xe0a0ff); L.position.set(x, z, y); scene.add(L);
    let s0 = r * 0.1, o = 0.6; const iv = setInterval(() => { s0 += r * 0.06; o -= 0.03; sph.scale.setScalar(s0); sph.material.opacity = Math.max(0, o); L.material.opacity = Math.max(0, o * 1.5); if (o <= 0) { clearInterval(iv); scene.remove(sph); scene.remove(L); sph.geometry.dispose(); sph.material.dispose(); L.geometry.dispose(); L.material.dispose(); } }, 40);
    flash(x, y, z, 30000, r * 3); Audio.zap(d * 0.5, 120, 600);
    if (C.me && C.me.jam) G.UI.toast('📡 통신 교란! 레이더·미니맵 마비', 'bad');
  } else if (k === 'stf') {
    for (let i = 0; i < 10 + r * 6; i++) puff(x + G.rand(-4, 4) * r, y + G.rand(-4, 4) * r, z + G.rand(-4, 4) * r, { color: r === 3 ? 0xff3020 : r === 2 ? 0xffa030 : 0xff40c0, add: true, op: 1, size: 8 + r * 8, life: 0.6, grow: 2.5, vz: 0 });
    flash(x, y, z, 20000 * r, 800 * r); Audio.zap(d, 200 - r * 40, 300); shakeCam(x, y, z, r);
  } else if (k === 'jaw' || k === 'claw') {
    const yaw = f[5], col = k === 'jaw' ? 0xff3a6a : 0xffe0ff;
    for (let i = -8; i <= 8; i++) { const a = yaw + i * (k === 'jaw' ? 0.06 : 0.12); puff(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4, z + G.rand(-10, 10), { color: i % 2 ? col : 0xff40c0, add: true, op: 1, size: k === 'jaw' ? 30 : 40, life: 0.4, grow: 2, vz: 0 }); }
    if (k === 'claw') { const arc = new THREE.Mesh(new THREE.RingGeometry(r * 0.7, r * 0.78, 48, 1, -1.4, 2.8), new THREE.MeshBasicMaterial({ color: 0xffe0ff, transparent: true, opacity: 1, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); arc.rotation.x = -Math.PI / 2; arc.rotation.z = yaw; arc.position.set(x - Math.cos(yaw) * r * 0.5, z, y - Math.sin(yaw) * r * 0.5); scene.add(arc); let o = 1; const iv = setInterval(() => { o -= 0.1; arc.material.opacity = Math.max(0, o); arc.scale.setScalar(1 + (1 - o) * 0.3); if (o <= 0) { clearInterval(iv); scene.remove(arc); arc.geometry.dispose(); arc.material.dispose(); } }, 40); }
    shakeCam(x, y, z, k === 'jaw' ? 3 : 2); Audio.boom(d, 40);
  } else if (k === 'arc') {
    const tx = f[4], ty = f[5], tz = f[6] !== undefined ? f[6] : z;
    const pts = []; let px = x, py = z, pz = y; for (let s = 1; s <= 8; s++) { const k2 = s / 8; const nx = x + (tx - x) * k2 + (s < 8 ? G.rand(-6, 6) : 0), ny = z + (tz - z) * k2 + (s < 8 ? G.rand(-6, 6) : 0), nz = y + (ty - y) * k2 + (s < 8 ? G.rand(-6, 6) : 0); pts.push(new THREE.Vector3(px, py, pz), new THREE.Vector3(nx, ny, nz)); px = nx; py = ny; pz = nz; }
    const L = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xc0a0ff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending })); scene.add(L);
    setTimeout(() => { scene.remove(L); L.geometry.dispose(); L.material.dispose(); }, 180); Audio.zap(d, 900, 80);
  } else if (k === 'dg' || k === 'dk') {
    const big = k === 'dg', R0 = big ? r : Math.max(2, r);
    const sph = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.MeshBasicMaterial({ color: 0x05000a, transparent: true, opacity: big ? 0.55 : 0.85, depthWrite: false, side: THREE.DoubleSide })); sph.position.set(x, z, y); sph.scale.setScalar(R0 * 0.2); scene.add(sph);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 40), new THREE.MeshBasicMaterial({ color: 0x8a5cff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })); rim.position.copy(sph.position); rim.rotation.x = Math.PI / 2; scene.add(rim);
    const life = big ? 2500 : 600, t0 = performance.now(); const iv = setInterval(() => { const t = (performance.now() - t0) / life; const s = R0 * (t < 0.15 ? t / 0.15 : t > 0.8 ? (1 - t) / 0.2 : 1); sph.scale.setScalar(Math.max(0.01, s)); rim.scale.setScalar(Math.max(0.01, s * 1.05)); rim.rotation.z += 0.2; if (t >= 1) { clearInterval(iv); [sph, rim].forEach((o) => { scene.remove(o); o.geometry.dispose(); o.material.dispose(); }); } }, 30);
    for (let i = 0; i < (big ? 20 : 8); i++) puff(x + G.rand(-R0, R0) * 0.6, y + G.rand(-R0, R0) * 0.6, z + G.rand(-R0, R0) * 0.6, { color: i % 2 ? 0x8a5cff : 0x1a0030, add: i % 2 === 0, op: 0.9, size: R0 * 0.2 + 1, life: 0.8, grow: -0.6, vz: 0 });
    Audio.zap(d, 80, 500);
  } else if (k === 'rfl') { for (let i = 0; i < 6; i++) puff(x, y, z, { color: i % 2 ? 0xffffff : 0xff70e0, add: true, op: 1, size: 3 + r * 0.5, life: 0.3, grow: 2, vx: G.rand(-10, 10), vy: G.rand(-10, 10), vz: G.rand(-10, 10) }); Audio.zap(d, 1400, 60); }
  else if (k === 'tmw') { G.UI.timeWarp(); }
  else if (k === 'dsm') {
    // 검은 연기 포탈: 개방(0) · 도착(1) · 소멸(2) · 10+초 = 공격이 끝날 때까지 열려 있는 포탈
    const mode = f[5] >= 10 ? 0 : f[5], hold = f[5] >= 10 ? f[5] - 10 : mode === 0 ? 1.4 : 0;
    for (let i = 0; i < 40; i++) { const a = Math.random() * 6.283, rr = Math.random() * r; puff(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z + G.rand(-r * 0.3, r * 0.6), { color: i % 6 === 0 ? 0x5a1a8a : 0x07030c, op: 0.9, size: r * 0.25 + 4, life: mode === 2 ? 1.2 : 2.5, grow: mode === 1 ? 1.2 : 2, vx: -Math.cos(a) * (mode === 0 ? 8 : -6), vy: -Math.sin(a) * (mode === 0 ? 8 : -6), vz: G.rand(-2, 4) }); }
    if (mode !== 2) {
      const sph = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.MeshBasicMaterial({ color: 0x050008, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })); sph.position.set(x, z, y); scene.add(sph);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 8, 48), new THREE.MeshBasicMaterial({ color: 0x9a50ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); rim.position.copy(sph.position); rim.rotation.x = Math.PI / 2; scene.add(rim);
      const grow = mode === 0 ? 0.4 : 0, shrink = mode === 0 ? 0.8 : 1.6, tot = grow + hold + shrink, t0 = performance.now();
      const iv = setInterval(() => {
        const t = (performance.now() - t0) / 1000;
        const k0 = t < grow ? t / grow : t < grow + hold ? 1 : Math.max(0, 1 - (t - grow - hold) / shrink), s0 = Math.max(0.01, r * k0);
        sph.scale.setScalar(s0); rim.scale.setScalar(s0 * 1.08); rim.rotation.z += 0.15; sph.material.opacity = 0.85 * Math.min(1, k0 * 1.5); rim.material.opacity = 0.95 * k0;
        if (k0 > 0.6 && Math.random() < 0.5) { const a = Math.random() * 6.283; puff(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3, z + G.rand(-r * 0.3, r * 0.3), { color: Math.random() < 0.2 ? 0x6a2aa0 : 0x0a0410, op: 0.85, size: r * 0.2 + 4, life: 1, grow: -0.4, vx: -Math.cos(a) * r * 0.9, vy: -Math.sin(a) * r * 0.9, vz: 0 }); }
        if (t >= tot) { clearInterval(iv); [sph, rim].forEach((o) => { scene.remove(o); o.geometry.dispose(); o.material.dispose(); }); }
      }, 40);
    }
    Audio.boom(d, 25); Audio.zap(d, 60, 900);
  }
  else if (k === 'dhand') {
    // 다크 디멘션에서 거대한 손(갈퀴 3개)만 튀어나와 할큄
    const g0 = new THREE.Group(); g0.position.set(x, z, y); scene.add(g0); const gm = mat('#a2a5ac', { metalness: 0.8, roughness: 0.25 }), rm = mat('#d0141e', { metalness: 0.4 });
    const arm = new THREE.Group(); arm.position.y = r * 0.8; g0.add(arm); const fa = box(r * 0.5, r * 0.18, r * 0.2, rm); fa.position.x = -r * 0.25; arm.add(fa);
    for (let i = 0; i < 3; i++) { const cl = box(r * 0.6, r * 0.05, r * 0.06, gm); cl.geometry.translate(r * 0.3, 0, 0); cl.position.set(0, 0, (i - 1) * r * 0.12); cl.rotation.z = -0.4 - i * 0.1; arm.add(cl); }
    const yaw = f[5] || 0, t0 = performance.now(); arm.rotation.y = -yaw;
    const iv = setInterval(() => { const t = (performance.now() - t0) / 700; arm.rotation.z = -t * 1.6; arm.position.y = r * 0.8 - t * r * 0.6; if (t >= 1) { clearInterval(iv); scene.remove(g0); disposeObj(g0); } }, 30);
    for (let i = 0; i < 18; i++) puff(x + G.rand(-r, r) * 0.5, y + G.rand(-r, r) * 0.5, z + 10, { color: i % 3 ? 0x8a7a60 : 0xffffff, op: 0.8, size: r * 0.15, life: 1.6, grow: 2, vz: 10 });
    shakeCam(x, y, z, 3); Audio.boom(d * 0.4, 60);
  }
  else if (k === 'rainb') { const bm = new THREE.Mesh(new THREE.CylinderGeometry(25, 25, r, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xc080ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); bm.position.set(x, z + r / 2, y); scene.add(bm); let o = 0.85; const iv = setInterval(() => { o -= 0.08; bm.material.opacity = Math.max(0, o); bm.scale.x = bm.scale.z = 1 + (0.85 - o) * 2; if (o <= 0) { clearInterval(iv); scene.remove(bm); bm.geometry.dispose(); bm.material.dispose(); } }, 40); }
  else if (k === 'dbh' || k === 'ddome') {
    const dome = k === 'ddome', life = (f[5] || 4) * 1000, sph = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), new THREE.MeshBasicMaterial({ color: dome ? 0x1a0030 : 0x020004, transparent: true, opacity: dome ? 0.35 : 0.9, depthWrite: false, side: THREE.DoubleSide })); sph.position.set(x, z, y); scene.add(sph);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 8, 64), new THREE.MeshBasicMaterial({ color: 0x9a50ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })); rim.position.copy(sph.position); rim.rotation.x = Math.PI / 2; scene.add(rim);
    const t0 = performance.now(), R0 = dome ? r : r * 0.25; const iv = setInterval(() => { const t = (performance.now() - t0) / life; const s0 = R0 * (t < 0.1 ? t / 0.1 : t > 0.9 ? (1 - t) / 0.1 : 1); sph.scale.setScalar(Math.max(0.01, s0)); rim.scale.setScalar(Math.max(0.01, dome ? s0 : r * (1 - t * 0.6))); rim.rotation.z += 0.08; if (!dome && Math.random() < 0.6) { const a = Math.random() * 6.283; puff(x + Math.cos(a) * r, y + Math.sin(a) * r, z + G.rand(-50, 150), { color: 0x2a1040, op: 0.8, size: 60, life: 1, grow: -0.5, vx: -Math.cos(a) * r, vy: -Math.sin(a) * r, vz: 0 }); } if (t >= 1) { clearInterval(iv); [sph, rim].forEach((q) => { scene.remove(q); q.geometry.dispose(); q.material.dispose(); }); } }, 40);
    Audio.zap(d, 50, 1500);
  }
  else if (k === 'dbind') { for (let i = 0; i < 30; i++) { const a = Math.random() * 6.283, rr = Math.random() * r; puff(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z + 2, { color: i % 4 ? 0x07030c : 0x6a2aa0, op: 0.9, size: 40, life: 3, grow: 0.5, vz: 2 }); } Audio.zap(d, 70, 700); }
  else if (k === 'quake' || k === 'ring' || k === 'roar') {
    const col = k === 'ring' ? 0xff2010 : k === 'roar' ? 0xffd0a0 : 0xa08a60, n0 = k === 'roar' ? 3 : 1;
    for (let j = 0; j < n0; j++) setTimeout(() => { const rg = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 96), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: k === 'quake' ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false, fog: false })); if (k !== 'roar') rg.rotation.x = -Math.PI / 2; else rg.lookAt(camera.position); rg.position.set(x, z + 5, y); scene.add(rg); let s0 = r * 0.05, o = 0.9; const iv = setInterval(() => { s0 += r * 0.045; o -= 0.04; rg.scale.setScalar(s0); rg.material.opacity = Math.max(0, o); if (o <= 0) { clearInterval(iv); scene.remove(rg); rg.geometry.dispose(); rg.material.dispose(); } }, 40); }, j * 250);
    if (k === 'quake') for (let i = 0; i < 30; i++) { const a = Math.random() * 6.283, rr = Math.random() * r * 0.8; puff(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z + 5, { color: 0x8a7a60, op: 0.8, size: 80, life: 3, grow: 2, vz: 12 }); }
    shakeCam(x, y, z, k === 'roar' ? 4 : 7); Audio.boom(d * 0.3, 120);
  }
  else if (k === 'cpcc') {
    // 하전입자팬 흡수: 주변 입자가 팬으로 빨려 들어감
    const r0 = r || 2000;
    for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, rr = r0 * (0.4 + Math.random() * 0.6), px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr, pz = z + G.rand(-300, 500); puff(px, py, pz, { color: i % 3 ? 0x9a50ff : 0x50a0ff, add: true, op: 0.9, size: 60, life: 1.2, grow: -0.6, vx: (x - px) / 1.2, vy: (y - py) / 1.2, vz: (z - pz) / 1.2 }); }
    Audio.zap(d * 0.3, 90, 500);
  }
  else if (k === 'abs') { const tx = f[4], ty = f[5]; puff(x, y, z, { color: 0xc080ff, add: true, op: 1, size: 12, life: 0.7, grow: -0.5, vx: (tx - x) / 0.7, vy: (ty - y) / 0.7, vz: 0 }); }
  else if (k === 'cpch' || k === 'doomx') { const red = k === 'doomx'; for (let i = 0; i < 6; i++) puff(x + G.rand(-r, r) * 0.4, y + G.rand(-r, r) * 0.4, z + G.rand(0, r * 0.4), { color: red ? (i % 2 ? 0xff2010 : 0xffa080) : (i % 2 ? 0xa050ff : 0xffffff), add: true, op: 1, size: r * 0.5, life: 0.9, grow: 1.6, vz: 40 }); for (let i = 0; i < 3; i++) puff(x + G.rand(-r, r) * 0.5, y + G.rand(-r, r) * 0.5, z + r * 0.2, { color: 0x2a2228, op: 0.6, size: r * 0.6, life: 5, grow: 1.5, vz: 25 }); if (Math.random() < 0.3) flash(x, y, z + 50, 60000, r * 10); shakeCam(x, y, z, 2.5); if (Math.random() < 0.4) Audio.boom(d * 0.3, 80); }
  else if (k === 'doomc') { for (let i = 0; i < 20; i++) { const a = Math.random() * 6.283, rr = r * 3; puff(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z, { color: 0xff2010, add: true, op: 1, size: 25, life: 1.4, grow: -0.6, vx: -Math.cos(a) * rr / 1.4, vy: -Math.sin(a) * rr / 1.4, vz: 0 }); } Audio.charge(d, 1.5); }
  else if (k === 'dtail') {
    // 다크 디멘션에서 꼬리만 튀어나와 휩쓸기
    const g0 = new THREE.Group(); g0.position.set(x, z, y); scene.add(g0); const m = mat('#1c1d22', { metalness: 0.6 }), rm = mat('#b8121c', { metalness: 0.4 });
    const arm = new THREE.Group(); g0.add(arm);
    for (let i = 0; i < 7; i++) { const sg = box(80, 70 - i * 6, 80 - i * 6, i % 2 ? rm : m); sg.position.set(i * 70, 260 - i * 30, 0); arm.add(sg); }
    const yaw = f[5] || 0, t0 = performance.now(); arm.rotation.y = -yaw + 1.6;
    const iv = setInterval(() => { const t = (performance.now() - t0) / 1600; arm.rotation.y = -yaw + 1.6 - t * 3.2; g0.position.y = z - Math.max(0, t - 0.7) * 600; if (t >= 1) { clearInterval(iv); scene.remove(g0); disposeObj(g0); } }, 30);
    for (let i = 0; i < 24; i++) { const a = Math.random() * 6.283; puff(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, z + 20, { color: 0x8a7a60, op: 0.85, size: 60, life: 2.5, grow: 2, vz: 15 }); }
    shakeCam(x, y, z, 5); Audio.boom(d * 0.4, 90);
  }
  else if (k === 'hk') { for (let i = 0; i < 6; i++) puff(x, y, z, { color: 0xffe0a0, add: true, op: 1, size: 0.3, life: 0.25, grow: 1.5, vx: G.rand(-3, 3), vy: G.rand(-3, 3), vz: G.rand(-1, 3) }); Audio.zap(d, 1800, 40); }
  else if (k === 'odmg') { for (let i = 0; i < 4 + r * 4; i++) puff(x + G.rand(-0.5, 0.5), y + G.rand(-0.5, 0.5), z + G.rand(-0.3, 0.3), { color: 0xf4f4f4, op: 0.75, size: 0.6 + r * 0.3, life: 0.9, grow: 3, vx: G.rand(-2, 2), vy: G.rand(-2, 2), vz: G.rand(-1, 1) }); Audio.zap(d, 400, 120); }
  else if (k === 'odms') { const yaw = f[5], sp = r || 0, R0 = 2.5 + sp * 0.06; for (let i = -5; i <= 5; i++) { const a = yaw + i * 0.2; puff(x + Math.cos(a) * R0, y + Math.sin(a) * R0, z + i * 0.08, { color: i % 2 ? 0xffffff : 0xcfe8ff, add: true, op: 1, size: 0.35 + sp * 0.01, life: 0.18, grow: 1.3, vz: 0 }); } Audio.zap(d, 2400 - Math.min(1500, sp * 25), 70); }
  else if (k === 'odmb') { for (let i = 0; i < 4; i++) puff(x, y, z, { color: 0xc0c8d0, op: 0.9, size: 0.25, life: 0.6, grow: 1, vx: G.rand(-2, 2), vy: G.rand(-2, 2), vz: 2 }); }
  else if (k === 'spk') {
    const tgt = r ? C.ents.get(r) : null, sp = new THREE.Group(), sh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.4, 6), mat('#8a8f96', { metalness: 0.8 })); sh.rotation.z = Math.PI / 2; sp.add(sh);
    const blink = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2010 })); blink.position.x = -0.7; sp.add(blink);
    const wp = toThree(x, y, z); sp.rotation.y = -(f[5] || 0);
    if (tgt && tgt.obj) { tgt.obj.worldToLocal(wp); sp.position.copy(wp); sp.rotation.y -= tgt.obj.rotation.y; tgt.obj.add(sp); } else { sp.position.copy(wp); scene.add(sp); }
    const t0 = performance.now(); const iv = setInterval(() => { blink.visible = Math.floor((performance.now() - t0) / 120) % 2 === 0; if (performance.now() - t0 > 1250) { clearInterval(iv); sp.parent && sp.parent.remove(sp); } }, 60);
    Audio.zap(d, 900, 60);
  }
  else if (k === 'tsx') { onFx(['x', x, y, z, 14]); for (let i = 0; i < 16; i++) puff(x, y, z, { color: i % 2 ? 0xffd060 : 0xff5020, add: true, op: 1, size: 4, life: 0.6, grow: 3, vx: G.rand(-25, 25), vy: G.rand(-25, 25), vz: G.rand(-10, 25) }); flash(x, y, z, 3000, 160); shakeCam(x, y, z, 2); }
  else if (k === 'pod') { for (let i = 0; i < 14; i++) puff(x + G.rand(-r, r) * 0.5, y + G.rand(-r, r) * 0.5, z + G.rand(-r, r) * 0.5, { color: i % 2 ? 0xff40c0 : 0xffffff, add: true, op: 1, size: 6, life: 0.6, grow: 2, vz: 0 }); Audio.zap(d, 300, 200); }
  else return false;
  return true;
}

// ============================================================ 🎬 시네마틱: 고대병기의 각성 — 세계 연합군 vs 데스사우러
const Cine = (() => {
  const sm = (t) => { t = G.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const add3 = (a, b, k) => [a[0] + b[0] * (k === undefined ? 1 : k), a[1] + b[1] * (k === undefined ? 1 : k), a[2] + b[2] * (k === undefined ? 1 : k)];
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len3 = (a) => Math.hypot(a[0], a[1], a[2]) || 1;
  const nrm3 = (a) => { const l = len3(a); return [a[0] / l, a[1] / l, a[2] / l]; };
  const fx = (k, x, y, z, r, yaw) => { try { onFx([k, x, y, z, r || 0, yaw || 0]); } catch (e) { /* */ } };
  let S = null;
  const ground = (x, y) => Math.max(W().surface(x, y), 0);
  function place(o, x, y, z, yaw) { o.position.set(x, z, y); if (yaw !== undefined) o.rotation.y = -yaw; }
  function addObj(o) { scene.add(o); S.objs.push(o); return o; }
  function cap(txt, sub) { const el = document.getElementById('cine-cap'); if (!el) return; el.innerHTML = txt ? '<b>' + txt + '</b>' + (sub ? '<br><small>' + sub + '</small>' : '') : ''; el.style.opacity = txt ? 1 : 0; }
  function title(txt, sub) { const el = document.getElementById('cine-title'); if (!el) return; el.innerHTML = txt ? txt + (sub ? '<br><small>' + sub + '</small>' : '') : ''; el.style.opacity = txt ? 1 : 0; }
  function black(on) { const el = document.getElementById('cine-black'); if (el) el.style.opacity = on ? 1 : 0; }
  function flashW(o) { const el = document.getElementById('cine-black'); if (!el) return; el.style.background = '#fff'; el.style.opacity = o; setTimeout(() => { el.style.opacity = 0; setTimeout(() => (el.style.background = '#000'), 700); }, 120); }
  function pickSite() {
    const Wd = W(); let best = null, bestScore = 1e9;
    for (let tries = 0; tries < 6; tries++) for (const c of Wd.cities) {
      const yaw = Math.random() * 6.283; let ok = 0, lo = 1e9, hi = -1e9;
      for (let k = 0; k < 30; k++) { const d = 300 + k * 330, x = c.px + Math.cos(yaw) * d, y = c.py + Math.sin(yaw) * d; if (x > 3000 && y > 3000 && x < Wd.PW - 3000 && y < Wd.PH - 3000 && !Wd.isWater(x, y)) ok++; const h = Wd.surface(x, y); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      const sx = c.px + Math.cos(yaw) * 7000, sy = c.py + Math.sin(yaw) * 7000;
      for (let k = 0; k < 12; k++) { const a0 = k * 0.5236, h = Wd.surface(sx + Math.cos(a0) * 1200, sy + Math.sin(a0) * 1200); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      const score = (30 - ok) * 400 + (hi - lo);
      if (ok >= 26 && score < bestScore) { bestScore = score; best = { c, yaw }; }
    }
    if (!best) best = { c: Wd.cities[0], yaw: 0 };
    const { c, yaw } = best;
    return { cx: c.px, cy: c.py, sx: c.px + Math.cos(yaw) * 7000, sy: c.py + Math.sin(yaw) * 7000, yaw: yaw + Math.PI };
  }
  const SD = () => G.VEHICLES.dsaurer;
  // 데스사우러 부위 (월드)
  function spt(fx0, fz, side) { const d = SD(), sa = S.sa, c = Math.cos(sa.yaw), s0 = Math.sin(sa.yaw), ax = d.L * fx0, ay = d.W * (side || 0); return [sa.x + c * ax - s0 * ay, sa.y + s0 * ax + c * ay, sa.z - (sa.sink || 0) + d.H * fz]; }
  // 데스사우러 기준 좌표 (앞 거리 f, 옆 s, 높이 h)
  function rel(f, s, h) { const sa = S.sa, c = Math.cos(sa.yaw), s0 = Math.sin(sa.yaw), x = sa.x + c * f - s0 * s, y = sa.y + s0 * f + c * s; return [x, y, ground(x, y) + h]; }
  // ---------------------------------------------------------------- 잘 보이는 공격 (굵은 탄 · 궤적 · 큰 폭발)
  const sprite = (color, size, op) => { const s0 = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op || 1, fog: false })); s0.scale.setScalar(size); return s0; };
  function mkBolt(kind) {
    const g = new THREE.Group();
    if (kind === 'energy') { g.add(sprite(0x9ff0ff, 26)); g.add(sprite(0xffffff, 9)); const tr = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 0.3, 90, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0x60d0ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); tr.rotation.x = Math.PI / 2; tr.position.z = -45; g.add(tr); }
    else if (kind === 'jugg') { g.add(new THREE.Mesh(new THREE.SphereGeometry(14, 16, 10), new THREE.MeshBasicMaterial({ color: 0xff4020, fog: false }))); g.add(sprite(0xff2010, 110)); g.add(sprite(0xffc0a0, 40)); }
    else if (kind === 'missile') { const m = mkProj(3); m.scale.setScalar(8); g.add(m); g.add(sprite(0xffb050, 14)); }
    else if (kind === 'eye') { const tr = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 220, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); tr.rotation.x = Math.PI / 2; g.add(tr); g.add(sprite(0xff4040, 40)); }
    else if (kind === 'sting') { const m = mkProj(12); m.scale.setScalar(0.6); g.add(m); }
    else if (kind === 'spear') { const m = mkProj(13); m.scale.setScalar(4); g.add(m); g.add(sprite(0xffc070, 8)); }
    return g;
  }
  function shoot(kind, a, b, dur, hit) { const o = mkBolt(kind); scene.add(o); S.prj.push({ o, kind, a, b, t: 0, dur, hit }); }
  function updPrj(dt) {
    for (let i = S.prj.length - 1; i >= 0; i--) {
      const p = S.prj[i]; p.t += dt; const k = Math.min(1, p.t / p.dur), q = lerp3(p.a, p.b, k);
      p.o.position.set(q[0], q[2], q[1]); p.o.lookAt(p.b[0], p.b[2], p.b[1]);
      if (p.kind === 'missile' && Math.random() < 0.9) puff(q[0], q[1], q[2], { color: 0xdddddd, op: 0.7, size: 14, life: 2.5, grow: 2, vz: 2 });
      if (p.kind === 'jugg' && Math.random() < 0.8) puff(q[0], q[1], q[2], { color: 0xff3010, add: true, op: 0.9, size: 40, life: 0.8, grow: 1.5, vz: 0 });
      if (p.kind === 'spear' && Math.random() < 0.8) puff(q[0], q[1], q[2], { color: 0xeeeeee, op: 0.6, size: 4, life: 1, grow: 2, vz: 0 });
      if (k >= 1) { scene.remove(p.o); S.prj.splice(i, 1); if (p.hit) p.hit(p.b); }
    }
  }
  const hitFx = (q, big) => { fx('x', q[0], q[1], q[2], big ? 60 : 30); fx('shb', q[0], q[1], q[2], big ? 40 : 20, 7); };
  function boom(u, big) { if (!u || u.dead) return; u.dead = true; const p = u.o.position; fx(big ? 'jx' : 'x', p.x, p.z, p.y, big ? 200 : 70); for (let i = 0; i < 8; i++) setTimeout(() => { if (S) fx('x', p.x + G.rand(-90, 90), p.z + G.rand(-90, 90), p.y + G.rand(-40, 40), 40); }, i * 110); u.fall = 0.01; }
  // ---------------------------------------------------------------- 입체기동 병사 (동작 목록으로 움직임)
  function mkSoldier(i) {
    const o = mkHuman(2, 0, i); o.scale.setScalar(6); const gl0 = sprite(0xbfefff, 3, 0.9); gl0.position.y = 1; o.add(gl0); addObj(o);
    return { o, u: o.userData, b: new Array(19).fill(0), pos: [0, 0, 0], prev: [0, 0, 0], anchor: null, yaw: 0, id: -9100 - i, moves: [], alive: true, side: i % 2 ? 1 : -1 };
  }
  // 동작: swing(a→b, 앵커, 처짐) · spiral(중심, 반지름, 높이) · dash(a→b 가스 분사) · fall(사망 추락) · hang(고정)
  function evalMove(m, u) {
    if (m.type === 'swing') { const a = m.a, b = m.b, mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.min(a[2], b[2]) - (m.dip || 60)], v = 1 - u; return { p: [v * v * a[0] + 2 * v * u * mid[0] + u * u * b[0], v * v * a[1] + 2 * v * u * mid[1] + u * u * b[1], v * v * a[2] + 2 * v * u * mid[2] + u * u * b[2]], anc: m.anc || b, reel: true };
    }
    if (m.type === 'spiral') { const ang = m.a0 + u * m.turns * 6.283, r = m.r * (1 - u * 0.25); return { p: [m.c[0] + Math.cos(ang) * r, m.c[1] + Math.sin(ang) * r, m.c[2] + m.h0 + (m.h1 - m.h0) * u], anc: [m.c[0], m.c[1], m.c[2] + m.h1 + 60], reel: true };
    }
    if (m.type === 'dash') { const e = sm(u); return { p: lerp3(m.a, m.b, e), anc: null, burst: u < 0.3, reel: false }; }
    if (m.type === 'fall') { const g0 = ground(m.a[0], m.a[1]); return { p: [m.a[0] + m.v[0] * u, m.a[1] + m.v[1] * u, Math.max(m.floor !== undefined ? m.floor : g0, m.a[2] - 300 * u * u)], anc: null, dead: true };
    }
    return { p: m.a, anc: m.anc || null, reel: false };
  }
  function soldierTick(s0, t, now) {
    let cur = null;
    for (const m of s0.moves) if (t >= m.t0) cur = m;
    if (!cur) { s0.o.visible = false; return; }
    s0.o.visible = true;
    const u = G.clamp((t - cur.t0) / cur.dur, 0, 1), r = evalMove(cur, sm(u));
    s0.prev = s0.pos; s0.pos = r.p; s0.anchor = cur.type === 'swing' || cur.type === 'spiral' ? (u < 0.97 ? r.anc : null) : r.anc;
    const vx = s0.pos[0] - s0.prev[0], vy = s0.pos[1] - s0.prev[1]; if (Math.hypot(vx, vy) > 0.01) s0.yaw = Math.atan2(vy, vx);
    place(s0.o, s0.pos[0], s0.pos[1], s0.pos[2], s0.yaw);
    s0.o.rotation.z = r.dead ? Math.min(1.5, u * 4) : cur.type === 'dash' ? -0.6 : cur.type === 'spiral' ? 0.5 : 0;
    s0.b[5] = s0.yaw; s0.b[14] = s0.anchor ? [s0.anchor[0], s0.anchor[1], s0.anchor[2]] : 0; s0.b[15] = 1;
    try { odmVisual(s0.o, s0.u, s0.b, 512 | (r.reel ? 1024 : 0) | (r.burst ? 2048 : 0), now, s0.id); } catch (e) { /* */ }
    if (s0.u.legs) { const sw = Math.sin(now * 7 + s0.id) * 0.6; s0.u.legs[0].rotation.z = sw; s0.u.legs[1].rotation.z = -sw; }
    if (!r.dead && Math.random() < 0.5) puff(s0.pos[0], s0.pos[1], s0.pos[2] + 5, { color: 0xffffff, op: 0.75, size: r.burst ? 22 : 10, life: 1.8, grow: 2.5, vz: 0 });
    if (cur.slash && u > 0.4 && u < 0.6 && !cur._sl) { cur._sl = 1; fx('odms', s0.pos[0], s0.pos[1], s0.pos[2] + 3, 60, s0.yaw); for (let k = 0; k < 10; k++) puff(s0.pos[0], s0.pos[1], s0.pos[2] + 2, { color: k % 2 ? 0xffe080 : 0xffffff, add: true, op: 1, size: 3, life: 0.5, grow: 1.5, vx: G.rand(-25, 25), vy: G.rand(-25, 25), vz: G.rand(-10, 25) }); }
  }
  // 코어 통로 (고도 90km)
  function buildTunnel() {
    const g = new THREE.Group(), Z = 90000, X = S.ix, Y = S.iy, Lz = 2600, Wt = 560, Ht = 360;
    const fleshT = tex(256, 256, (c, w, h) => { c.fillStyle = '#2a0c18'; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { c.strokeStyle = ['#5a1830', '#3a0c20', '#8a2040'][i % 3]; c.lineWidth = 2 + Math.random() * 6; c.beginPath(); c.moveTo(Math.random() * w, Math.random() * h); c.bezierCurveTo(Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h, Math.random() * w, Math.random() * h); c.stroke(); } c.fillStyle = '#ff3030'; for (let i = 0; i < 20; i++) c.fillRect(Math.random() * w, Math.random() * h, 3, 3); });
    fleshT.wrapS = fleshT.wrapT = THREE.RepeatWrapping; fleshT.repeat.set(Lz / 120, Wt / 120);
    const fm = new THREE.MeshStandardMaterial({ map: fleshT, roughness: 0.6, metalness: 0.4, emissive: 0x16040a });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(Lz, Wt), fm); floor.rotation.x = -Math.PI / 2; floor.position.set(X + Lz / 2, Z, Y); g.add(floor);
    const wm = new THREE.MeshStandardMaterial({ map: fleshT, roughness: 0.6, metalness: 0.4, emissive: 0x20060e, side: THREE.BackSide });
    const room = new THREE.Mesh(new THREE.BoxGeometry(Lz, Ht, Wt), wm); room.position.set(X + Lz / 2, Z + Ht / 2, Y); g.add(room);
    const pm = new THREE.MeshStandardMaterial({ color: 0x3a1020, metalness: 0.7, roughness: 0.35, emissive: 0x18040a }), gl = new THREE.MeshBasicMaterial({ color: 0xff3040 });
    S.pillars = [];
    for (let i = 0; i < 11; i++) { const px = X + 180 + i * 200, py = Y + (i % 2 ? 120 : -120); const col = cyl(14, 18, Ht, pm, 8); col.position.set(px, Z + Ht / 2, py); g.add(col); for (const hh of [70, 170, 270]) { const rg = new THREE.Mesh(new THREE.TorusGeometry(16, 1.2, 6, 16), gl); rg.rotation.x = Math.PI / 2; rg.position.set(px, Z + hh, py); g.add(rg); } S.pillars.push([px, py, Z + 250]); }
    for (let i = 0; i < 14; i++) { const arch = new THREE.Mesh(new THREE.TorusGeometry(Wt * 0.5, 7, 6, 24, Math.PI), pm); arch.rotation.y = Math.PI / 2; arch.position.set(X + 100 + i * 180, Z + Ht - Wt * 0.5 - 10, Y); arch.scale.set(1, 0.5, 1); g.add(arch); }
    for (const dy of [-220, 220]) { const pipe = box(Lz, 6, 10, gl); pipe.position.set(X + Lz / 2, Z + 3, Y + dy); g.add(pipe); }
    const re = mkReactor(); re.scale.setScalar(1.6); place(re, X + Lz - 220, Y, Z); g.add(re); S.reactor = re;
    const lt = new THREE.PointLight(0xff3040, 2, 1200, 1.2); lt.position.set(X + Lz - 220, Z + 150, Y); g.add(lt); S.rLight = lt;
    addObj(g); S.tunnel = g;
  }
  // ---------------------------------------------------------------- 시간표
  const T = { awaken: 6, troops: 13, fleet: 24, barrage: 38, jugg: 46, gate: 52, cpc: 60, dark: 82, remote: 100, odm: 112, tunnel: 142, core: 168, fall: 184, end: 202, done: 214 };
  const steps = [];
  const at = (t, f) => steps.push({ t, f, done: false });
  function script() {
    const d = SD();
    at(0, () => { black(true); title('고대병기의 각성', '수천 년 전 세상을 멸망시킨 고대병기가 깨어났다'); });
    at(4.5, () => title(''));
    at(T.awaken, () => { black(false); cap('세계 연합군 지상군', '도시를 지키는 병사들 — 지평선 너머에서 무언가가 다가온다'); S.sa.walk = 10; });
    at(T.troops, () => { S.sa.eye = 1; fx('roar', S.sa.x, S.sa.y, S.sa.z + d.H * 0.9, 3500); cap('데스사우러', '고대병기의 포효에 대지가 흔들린다'); shakeCam(S.sa.x, S.sa.y, S.sa.z, 6); });
    at(T.troops + 5, () => { cap('연합군 저거넛 메카 출격'); S.jm.forEach((m) => (m.go = 1)); });
    // 함대 도착: 카메라 주변에 차례로 출현
    at(T.fleet, () => { S.sa.walk = 4; cap('세계 연합군 반중력 함대 — 40척', '모든 국가가 하나로, 초공간 도약으로 집결'); });
    S.fleet.forEach((sh, i) => at(T.fleet + 0.3 + (i % 20) * 0.22 + Math.floor(i / 20) * 0.3, () => { sh.o.visible = true; const p = sh.o.position; fx('hj', p.x, p.z, p.y, sh.big ? 380 : 140, 3); }));
    S.jets.forEach((j, i) => at(T.fleet + 4 + i * 0.12, () => { j.o.visible = true; }));
    // 일제 포격
    at(T.barrage, () => { S.sa.walk = 0; cap('일제 포격 개시', '에너지포 · 미사일 · 레일건이 데스사우러에 쏟아진다'); });
    for (let k = 0; k < 70; k++) at(T.barrage + 0.2 + k * 0.11, () => { const sh = S.fleet[(k * 7) % S.fleet.length]; if (sh.dead) return; const p = sh.o.position, tg = spt(G.rand(-0.25, 0.35), G.rand(0.35, 0.9), G.rand(-0.35, 0.35)); shoot(k % 3 ? 'energy' : 'missile', [p.x, p.z, p.y], tg, 1.3 + Math.random() * 0.4, (q) => hitFx(q, k % 3 === 0)); });
    // 저거넛 메카 돌격
    at(T.jugg, () => { cap('저거넛 메카 돌격', '저거넛 캐논 — 붉은 에너지 포탄'); });
    for (let k = 0; k < 12; k++) at(T.jugg + 0.3 + k * 0.4, () => { const m = S.jm[k % S.jm.length]; const p = m.pos, tg = spt(G.rand(-0.1, 0.3), G.rand(0.3, 0.7), G.rand(-0.3, 0.3)); shoot('jugg', [p[0], p[1], p[2] + 20], tg, 1.4, (q) => { fx('jx', q[0], q[1], q[2], 120); shakeCam(q[0], q[1], q[2], 3); }); });
    // 다크 게이트 반사
    at(T.gate, () => { const f = spt(0.55, 0.6, 0); fx('dsm', f[0], f[1], f[2], 450, 15); cap('다크 게이트', '공격이 암흑 차원으로 빨려 들어가 — 쏜 쪽으로 되돌아온다'); });
    for (let k = 0; k < 14; k++) at(T.gate + 0.8 + k * 0.3, () => { const sh = S.fleet[(k * 5 + 2) % S.fleet.length]; if (sh.dead) return; const p = sh.o.position, f = spt(0.55, 0.6, G.rand(-0.4, 0.4)); fx('dk', f[0], f[1], f[2], 60); shoot(k % 2 ? 'energy' : 'missile', f, [p.x, p.z, p.y], 1.0, () => { fx('dk', p.x, p.z, p.y, 50, 1); if (k % 3 === 0) boom(sh, false); else hitFx([p.x, p.z, p.y], true); }); });
    // 하전입자포
    at(T.cpc, () => { cap('하전입자팬 가동', '모든 공격과 에너지를 흡수한다 — 연합군의 포탄마저'); S.sa.cpc = 1; });
    for (let k = 0; k < 7; k++) at(T.cpc + k * 0.6, () => fx('cpcc', S.sa.x, S.sa.y, S.sa.z + d.H * 0.6, 3200));
    for (let k = 0; k < 24; k++) at(T.cpc + 0.3 + k * 0.15, () => { const sh = S.fleet[(k * 3) % S.fleet.length]; if (sh.dead) return; const p = sh.o.position, fan = spt(-0.06, 0.78, 0); shoot('energy', [p.x, p.z, p.y], fan, 0.9, (q) => fx('abs', q[0], q[1], q[2], fan[0], fan[1])); });
    at(T.cpc + 4.5, () => { S.sa.cpc = 2; S.beamT0 = S.t; cap('하전입자포', '세계 최강의 빔이 함대를 가른다'); flashW(0.6); });
    at(T.cpc + 13, () => { S.sa.cpc = 0; });
    // 다크 디멘션 스킬
    at(T.dark, () => { cap('다크 핸드', '바로 옆 함선 위로 — 암흑 차원에서 거대한 손이 튀어나온다'); const sh = S.hero.ship; const p = sh.o.position; fx('dsm', p.x, p.z, p.y + 120, 280, 14.5); fx('dhand', p.x, p.z, p.y - 120, 320, 0); S.grab = { sh, t0: S.t }; });
    at(T.dark + 5, () => { cap('다크 레인', '하늘에서 하전입자포가 12갈래로 쏟아진다'); const c = S.fleetC; fx('dsm', c[0], c[1], c[2] + 1700, 600, 13.4); for (let k = 0; k < 16; k++) setTimeout(() => { if (!S) return; const sh = S.fleet.filter((q) => !q.dead)[(k * 3) % 20], a = Math.random() * 6.283, r = Math.random() * 1400; const x = sh && k % 2 ? sh.o.position.x : c[0] + Math.cos(a) * r, y = sh && k % 2 ? sh.o.position.z : c[1] + Math.sin(a) * r, z = ground(x, y); fx('rainb', x, y, z, c[2] + 1700 - z); fx('cpch', x, y, z, 260); if (sh && k % 2 && k % 3 === 1) boom(sh, true); }, 400 + k * 160); });
    at(T.dark + 10.5, () => { cap('다크 이터', '전투기 편대가 암흑 차원의 구멍으로 빨려 들어간다'); const c = S.jetC; fx('dbh', c[0], c[1], c[2], 1000, 5); S.eater = { c, t0: S.t }; });
    at(T.dark + 14.5, () => { cap('다크 꼬리치기', '꼬리만 암흑 차원을 지나 — 저거넛 메카를 후려친다'); const m = S.jm[2]; S.tailCam = [over(m.pos, 900, 250, 650, spt(-0.3, 0.4, 0)), [m.pos[0], m.pos[1], m.pos[2] + 120]]; fx('dsm', m.pos[0], m.pos[1], m.pos[2] + 200, 300, 12.6); const tp0 = spt(-0.5, 0.25, 0); fx('dsm', tp0[0], tp0[1], tp0[2], 260, 12.6); setTimeout(() => { if (!S) return; fx('dtail', m.pos[0], m.pos[1], m.pos[2] - 100, 500, S.sa.yaw); m.hitT = S.t; fx('jx', m.pos[0], m.pos[1], m.pos[2] + 30, 120); }, 800); });
    // 원거리 포격
    at(T.remote, () => { cap('원거리 하전입자포', '암흑 차원으로 쏜 빔이 수십 km 밖 연합군 기지 하늘에서 내리꽂힌다'); const b0 = S.base; fx('dsm', b0[0] - 1500, b0[1], b0[2] + 1700, 450, 12.7); S.sa.cpc = 1; });
    at(T.remote + 2.5, () => { S.sa.cpc = 4; });
    at(T.remote + 7.5, () => { S.sa.cpc = 0; const b0 = S.base; fx('n', b0[0], b0[1], b0[2], 1400, 1); flashW(0.8); });
    // 입체기동
    at(T.odm, () => { cap('입체기동 특공대', '하전입자포가 식는 틈 — 모함에서 뛰어내린다'); });
    at(T.odm + 6, () => cap('다리 밑을 스치는 와이어 스윙'));
    at(T.odm + 11, () => cap('허벅지를 감아 올라가는 나선 기동'));
    at(T.odm + 17, () => { cap('눈 레이저 — 한 명이 쓰러진다', '남은 대원들은 가스 분사로 회피'); });
    at(T.odm + 23, () => cap('가슴 장갑을 베며 질주 — 코어의 틈으로'));
    for (let k = 0; k < 22; k++) at(T.odm + 14 + k * 0.45, () => { const e1 = spt(0.37, 0.93, k % 2 ? 0.04 : -0.04), s0 = S.sold[k % S.sold.length]; if (!s0.o.visible) return; const tg = [s0.pos[0] + G.rand(-60, 60), s0.pos[1] + G.rand(-60, 60), s0.pos[2] + G.rand(-40, 40)]; shoot('eye', e1, tg, 0.3, (q) => fx('x', q[0], q[1], q[2], 25)); });
    // 코어 통로
    at(T.tunnel, () => black(true));
    at(T.tunnel + 0.7, () => { black(false); S.inside = 1; cap('코어 통로', '데스사우러의 하수인, 데스스팅거들이 서식하는 공간'); });
    at(T.tunnel + 8, () => cap('독침 — 대원 한 명이 휩쓸린다'));
    at(T.tunnel + 15, () => cap('집게에 붙잡힌 대원 — 나머지는 기둥을 감아 돌며 돌파'));
    for (let k = 0; k < 14; k++) at(T.tunnel + 3 + k * 1.5, () => { const st = S.stingers[k % S.stingers.length], s0 = S.sold.filter((q) => q.alive)[k % 4]; if (!st || !s0) return; const tip = [st.x - 60, st.y, 90000 + 130], tg = [s0.pos[0] + G.rand(-50, 30), s0.pos[1] + G.rand(-40, 40), s0.pos[2] + G.rand(-25, 25)]; st.fire = S.t; fx('stf', tip[0], tip[1], tip[2], 1); shoot('sting', tip, tg, 0.6, (q) => fx('emp', q[0], q[1], q[2], 90)); });
    at(T.tunnel + 8.4, () => { const s0 = S.victim1; if (s0) { fx('emp', s0.pos[0], s0.pos[1], s0.pos[2], 120); s0.alive = false; } });
    at(T.tunnel + 15.5, () => { const s0 = S.victim2; if (s0) { fx('claw', s0.pos[0], s0.pos[1], s0.pos[2], 80, 0); s0.alive = false; } });
    // 코어 파괴
    at(T.core, () => cap('동력 코어', '데스사우러의 심장'));
    for (let k = 0; k < 8; k++) at(T.core + 2.5 + k * 0.45, () => { const s0 = S.sold.filter((q) => q.alive)[k % 4], rp = S.reactor.position; if (!s0) return; const tg = [rp.x + G.rand(-25, 25), rp.z + G.rand(-25, 25), rp.y + 130 + G.rand(-30, 30)]; shoot('spear', s0.pos.slice(), tg, 0.5, (q) => fx('spk', q[0], q[1], q[2], 0, 0)); if (k === 0) cap('뇌창 — 일제 발사'); });
    for (let k = 0; k < 8; k++) at(T.core + 4.4 + k * 0.45, () => { const rp = S.reactor.position; fx('tsx', rp.x + G.rand(-30, 30), rp.z + G.rand(-30, 30), rp.y + 130 + G.rand(-30, 30), 14); });
    at(T.core + 9, () => { const rp = S.reactor.position; fx('jx', rp.x, rp.z, rp.y + 130, 500); cap('코어 붕괴 — 탈출하라!'); shakeCam(rp.x, rp.z, rp.y, 10); S.coreBoom = S.t; flashW(0.9); });
    at(T.core + 13, () => black(true));
    // 최후
    at(T.fall, () => { black(false); S.inside = 0; cap('고대병기, 침묵하다', '연합군의 함대 앞에서 거대한 몸이 무너져 내린다'); S.fallT = S.t; S.sa.eye = 0; });
    for (let k = 0; k < 18; k++) at(T.fall + 0.5 + k * 0.5, () => { const p = spt(G.rand(-0.4, 0.4), G.rand(0.2, 0.9), G.rand(-0.4, 0.4)); fx('jx', p[0], p[1], p[2], 140 + Math.random() * 140); });
    at(T.fall + 10, () => { fx('n', S.sa.x, S.sa.y, ground(S.sa.x, S.sa.y), 2400, 1); flashW(0.9); });
    at(T.end, () => { cap(''); title('세계 연합군의 승리', '그러나 또 하나의 고대병기, 매드썬더가 잠들어 있다...'); });
    at(T.done - 3, () => black(true));
    at(T.done, () => stop());
  }
  // ---------------------------------------------------------------- 배치
  function start() {
    if (S) return;
    if (G.CineM && G.CineM.active()) G.CineM.stop();
    if (G.CineD && G.CineD.active()) G.CineD.stop();
    C.cineMod = null;
    const site = pickSite();
    S = { t: 0, objs: [], prj: [], fleet: [], jets: [], sold: [], stingers: [], jm: [], troops: [], camCur: null };
    const so = mkSaurer(0); addObj(so);
    S.sa = { o: so, u: so.userData, x: site.sx, y: site.sy, z: ground(site.sx, site.sy), yaw: site.yaw, walk: 0, eye: 0, cpc: 0, b: new Array(19).fill(0) };
    S.sa.b[2] = 'dsaurer';
    S.site = site;
    // 함대 40척: 데스사우러 정면 3겹 호
    const types = ['titan', 'titan', 'titan', 'skycarrier', 'skycarrier', 'skycarrier'].concat(Array(8).fill('gravcruiser'), Array(10).fill('gravdestroyer'), Array(8).fill('gravfrigate'), Array(6).fill('gravcorvette'));
    types.forEach((vt, i) => { const row = i % 3, idx = Math.floor(i / 3), n = Math.ceil(types.length / 3), side = (idx - n / 2) * 600 + (row % 2) * 300, f = 1900 + row * 650 + Math.abs(side) * 0.12; const p = rel(f, side, 380 + row * 220 + (i % 4) * 80); const o = mkVehicle(vt, i % 6, 0); addObj(o); place(o, p[0], p[1], p[2], site.yaw + Math.PI); o.visible = false; S.fleet.push({ o, vt, big: vt === 'titan' || vt === 'skycarrier', x: p[0], y: p[1], z: p[2] }); });
    S.fleetC = rel(2500, 0, 650);
    S.hero = { ship: S.fleet.find((q) => q.vt === 'gravdestroyer' && Math.abs(q.y - S.fleetC[1]) + Math.abs(q.x - S.fleetC[0]) < 99999) || S.fleet[10] };
    S.carrier = S.fleet.find((q) => q.vt === 'skycarrier');
    // 전투기 30기
    S.jetC = rel(1800, -1300, 900);
    for (let i = 0; i < 30; i++) { const o = mkVehicle('gravint', i % 6, 0); addObj(o); o.visible = false; S.jets.push({ o, ph: i * 0.42, r: 250 + (i % 4) * 110 }); }
    // 저거넛 메카 6기 (연합군)
    for (let i = 0; i < 6; i++) { const o = mkVehicle('juggmech', i % 6, 0); o.scale.setScalar(2.2); addObj(o); const p0 = rel(1900, (i - 2.5) * 220, 40); S.jm.push({ o, u: o.userData, p0, pos: p0.slice(), go: 0, b: Object.assign(new Array(19).fill(0), { 2: 'juggmech' }) }); }
    // 지상군 40명
    for (let i = 0; i < 40; i++) { const o = mkHuman(2, i % 6, i); o.scale.setScalar(2); addObj(o); const p = rel(1700 + (i % 8) * 25, (Math.floor(i / 8) - 2.5) * 30 + G.rand(-8, 8), 0); place(o, p[0], p[1], p[2], site.yaw + Math.PI); S.troops.push({ o, p }); }
    // 원거리 포격 대상 기지
    const bx = G.clamp(site.cx - Math.cos(site.yaw) * 9000, 2000, W().PW - 2000), by = G.clamp(site.cy - Math.sin(site.yaw) * 9000, 2000, W().PH - 2000); S.base = [bx, by, ground(bx, by)];
    // 입체기동 특공대 8명 · 동작 계획
    for (let i = 0; i < 8; i++) S.sold.push(mkSoldier(i));
    planOdm();
    // 코어 통로 · 데스스팅거
    S.ix = site.sx - 1300; S.iy = site.sy; buildTunnel(); planTunnel();
    for (let i = 0; i < 3; i++) { const o = mkStinger(1); addObj(o); o.scale.setScalar(0.6); S.stingers.push({ o, u: o.userData, x: S.ix - 400 - i * 260, y: S.iy + (i - 1) * 150, b: Object.assign(new Array(19).fill(0), { 2: 'dstinger' }) }); }
    steps.length = 0; script();
    C.cine = true; document.body.classList.add('cine');
    const ov = document.getElementById('cine'); if (ov) ov.style.display = 'block';
    for (const r of C.ents.values()) if (r.obj) r.obj.visible = false;
  }
  // 바깥 입체기동 경로: 모함 → 다이브 → 다리 밑 스윙 → 허벅지 나선 → 몸통 대시(베기) → 가슴 코어
  function planOdm() {
    const t0 = T.odm, cp = S.carrier.o.position, deck = [cp.x, cp.z, cp.y + 40];
    S.sold.forEach((s0, i) => {
      const o = (i - 3.5) * 14, dl = i * 0.25, side = i % 2 ? 1 : -1, legP = spt(0.05, 0.16, 0.62 * side), leg2 = spt(-0.12, 0.12, 0.7 * side), thigh = spt(-0.02, 0.38, 0), chest = spt(0.2, 0.62, 0.62 * side), core = spt(0.19, 0.52, 0.05 * side);
      const dive = [deck[0] + o, deck[1] + o, deck[2] - 260];
      s0.moves = [
        { type: 'hang', t0: t0 + dl, dur: 1, a: [deck[0] + o, deck[1] - o, deck[2]] },
        { type: 'dash', t0: t0 + 1 + dl, dur: 2.5, a: [deck[0] + o, deck[1] - o, deck[2]], b: dive },
        { type: 'swing', t0: t0 + 3.5 + dl, dur: 3, a: dive, b: [legP[0] + o, legP[1], legP[2] + 40], dip: 120, anc: [legP[0], legP[1], legP[2] + 300] },
        { type: 'swing', t0: t0 + 6.5 + dl, dur: 3, a: [legP[0] + o, legP[1], legP[2] + 40], b: [leg2[0] + o, leg2[1], leg2[2] + 60], dip: 70, anc: spt(-0.02, 0.4, 0) },
        { type: 'spiral', t0: t0 + 9.5 + dl, dur: 5, c: [thigh[0], thigh[1], S.sa.z], r: SD().W * 0.85 + i * 10, h0: 120, h1: SD().H * 0.5, a0: S.sa.yaw + side * Math.PI / 2 - Math.PI * 0.4, turns: 0.4 },
        { type: 'dash', t0: t0 + 14.5 + dl, dur: 3.5, a: spt(-0.02, 0.5, 0.85 * side), b: [chest[0] + o, chest[1], chest[2]], slash: true },
        { type: 'swing', t0: t0 + 18 + dl, dur: 3, a: [chest[0] + o, chest[1], chest[2]], b: spt(0.32, 0.7, 0.45 * side), dip: 50, anc: spt(0.2, 0.8, 0), slash: true },
        { type: 'swing', t0: t0 + 21 + dl, dur: 3.5, a: spt(0.32, 0.7, 0.45 * side), b: core, dip: 40, anc: [core[0], core[1], core[2] + 80] },
        { type: 'hang', t0: t0 + 24.5 + dl, dur: 10, a: core },
      ];
      if (i === 5) { const hitAt = t0 + 17.5; s0.moves = s0.moves.filter((m) => m.t0 < hitAt); s0.moves.push({ type: 'fall', t0: hitAt, dur: 4, a: null, v: [60, -40, 0] }); s0.fallAt = hitAt; }
    });
  }
  // 통로 경로: 기둥 사이 스윙 · 기둥 감아 돌기 · 희생자
  function planTunnel() {
    const t0 = T.tunnel + 0.7, P0 = S.pillars, Z = 90000;
    const alive = S.sold.filter((s0, i) => i !== 5).slice(0, 6);
    S.victim1 = alive[4]; S.victim2 = alive[5];
    alive.forEach((s0, i) => {
      const dl = i * 0.35, mv = [{ type: 'hang', t0: 0, dur: 1, a: [S.ix + 30, S.iy + (i - 2.5) * 18, Z + 5] }];
      let prev = [S.ix + 30, S.iy + (i - 2.5) * 18, Z + 5];
      for (let k = 0; k < P0.length; k++) {
        const p = P0[k], tk = t0 + 1 + dl + k * 2.2;
        if (k % 4 === 2) { mv.push({ type: 'spiral', t0: tk, dur: 2.2, c: [p[0], p[1], Z], r: 60, h0: 60, h1: 200, a0: i, turns: 1 }); prev = [p[0] + 60, p[1], Z + 200]; continue; }
        const nxt = [p[0] + 20, p[1] + (i - 2.5) * 10, Z + 140 + (i % 3) * 30];
        mv.push({ type: k % 3 === 1 ? 'dash' : 'swing', t0: tk, dur: 2.2, a: prev, b: nxt, dip: 70, anc: [p[0], p[1], Z + 330] });
        prev = nxt;
      }
      const rp = [S.ix + 2600 - 220, S.iy, Z];
      mv.push({ type: 'swing', t0: T.core, dur: 2.5, a: prev, b: [rp[0] - 200 + i * 10, rp[1] + (i - 2.5) * 50, Z + 170], dip: 40, anc: [rp[0] - 120, rp[1], Z + 340] });
      mv.push({ type: 'hang', t0: T.core + 2.5, dur: 20, a: [rp[0] - 200 + i * 10, rp[1] + (i - 2.5) * 50, Z + 170], anc: [rp[0] - 120, rp[1], Z + 340] });
      s0.tmoves = mv.map((m) => (m.t0 === 0 ? Object.assign({}, m, { t0: T.tunnel }) : m));
    });
    // 희생자: 독침 · 집게
    const cut = (s0, tt, v) => { s0.tmoves = s0.tmoves.filter((m) => m.t0 < tt); s0.tmoves.push({ type: 'fall', t0: tt, dur: 3, a: null, v, floor: Z }); };
    cut(S.victim1, T.tunnel + 8.4, [-40, 30, 0]); cut(S.victim2, T.tunnel + 15.5, [-80, 0, 0]);
  }
  function stop() {
    if (!S) return;
    for (const o of S.objs) { scene.remove(o); try { disposeObj(o); } catch (e) { /* */ } }
    for (const p of S.prj) scene.remove(p.o);
    const B = saurerBeams.get(-9001); if (B) { scene.remove(B.core); scene.remove(B.glow); saurerBeams.delete(-9001); }
    S = null; C.cine = false; document.body.classList.remove('cine');
    const ov = document.getElementById('cine'); if (ov) ov.style.display = 'none';
    for (const r of C.ents.values()) if (r.obj) r.obj.visible = true;
    scene.fog.near = 2500; scene.fog.far = 26000;
  }
  // ---------------------------------------------------------------- 매 프레임
  function tick(dt, now) {
    if (!S) return;
    S.t += dt;
    for (const st of steps) if (!st.done && S.t >= st.t) { st.done = true; try { st.f(); } catch (e) { console.error(e); } }
    if (!S) return;
    const d = SD(), sa = S.sa, t = S.t;
    if (sa.walk) { sa.x += Math.cos(sa.yaw) * sa.walk * dt; sa.y += Math.sin(sa.yaw) * sa.walk * dt; sa.z = ground(sa.x, sa.y); if ((sa.stepT = (sa.stepT || 0) - dt) <= 0) { sa.stepT = 1.6; const f = spt(0, 0, Math.random() < 0.5 ? 0.26 : -0.26); fx('stomp', f[0], f[1], sa.z + 1, 300); shakeCam(f[0], f[1], sa.z, 2); } }
    if (S.fallT) { const k = G.clamp((t - S.fallT) / 10, 0, 1); sa.tilt = sm(k) * 0.6; sa.sink = sm(k) * 280; }
    place(sa.o, sa.x, sa.y, sa.z - (sa.sink || 0), sa.yaw); sa.o.rotation.z = -(sa.tilt || 0);
    const b = sa.b; b[13] = (sa.eye ? 64 : 0) | (S.fallT ? 262144 : 0); b[14] = sa.walk;
    if (sa.cpc === 1) { const fan = spt(-0.06, 0.78, 0); b[18] = [1, fan[0], fan[1], fan[2], 0, 0, 0]; }
    else if (sa.cpc === 2) {
      const m = spt(0.42, 0.86, 0), k = (t - S.beamT0) / 8.5, off = (k - 0.5) * 7000, cs = Math.cos(sa.yaw + Math.PI / 2), ss = Math.sin(sa.yaw + Math.PI / 2);
      const tx = S.fleetC[0] + cs * off, ty = S.fleetC[1] + ss * off, e = [tx, ty, ground(tx, ty)];
      b[18] = [2, m[0], m[1], m[2], e[0], e[1], e[2]];
      if ((S.bt = (S.bt || 0) - dt) <= 0) { S.bt = 0.18; fx('cpch', e[0], e[1], e[2], 450); }
      for (const sh of S.fleet) { if (sh.dead || !sh.o.visible) continue; const p = sh.o.position, dx = e[0] - m[0], dy = e[1] - m[1], L2 = dx * dx + dy * dy, u = G.clamp(((p.x - m[0]) * dx + (p.z - m[1]) * dy) / L2, 0, 1); if (Math.hypot(p.x - (m[0] + dx * u), p.z - (m[1] + dy * u)) < 300) boom(sh, true); }
    } else if (sa.cpc === 4) { const b0 = S.base; b[18] = [4, b0[0] - 1500, b0[1], b0[2] + 1700, b0[0] + Math.sin(t * 2) * 250, b0[1] + Math.cos(t * 1.7) * 250, b0[2]]; if ((S.bt = (S.bt || 0) - dt) <= 0) { S.bt = 0.22; fx('cpch', b[18][4], b[18][5], b[18][6], 450); } }
    else if (S.fallT && t - S.fallT < 8) { const c = spt(0.13, 0.52, 0); b[18] = [3, c[0], c[1], c[2], c[0] + Math.cos(t * 3) * 3000, c[1] + Math.sin(t * 2.3) * 3000, c[2] + 4000]; }
    else b[18] = 0;
    try { animSaurer(sa.o, sa.u, b, now, -9001); } catch (e) { /* */ }
    // 함대
    for (const sh of S.fleet) { if (sh.fall) { sh.fall += dt; sh.o.position.y -= dt * 120 * (1 + sh.fall); sh.o.rotation.z += dt * 0.35; if (Math.random() < 0.4) puff(sh.o.position.x, sh.o.position.z, sh.o.position.y, { color: 0x222222, op: 0.75, size: 50, life: 4, grow: 2, vz: 5 }); if (sh.o.position.y < ground(sh.o.position.x, sh.o.position.z) - 80) sh.o.visible = false; } else if (sh.o.visible) { sh.o.position.y = sh.z + Math.sin(t * 0.6 + sh.x) * 5; if (t > T.barrage && t < T.cpc && Math.random() < 0.05) { const p = sh.o.position; puff(p.x, p.z, p.y, { color: 0x9ff0ff, add: true, op: 1, size: 30, life: 0.3, grow: 1 }); } } }
    if (S.grab) { const k = G.clamp((t - S.grab.t0 - 1) / 3, 0, 1), sh = S.grab.sh, m = spt(0.55, 0.65, 0); if (k > 0 && !sh.dead) { sh.o.position.set(G.lerp(sh.x, m[0], sm(k)), G.lerp(sh.z, m[2], sm(k)), G.lerp(sh.y, m[1], sm(k))); sh.o.rotation.z = k * 0.8; if (k >= 1) { boom(sh, true); S.grab = null; } } }
    // 전투기
    S.jets.forEach((j, i) => { if (!j.o.visible) return; const c = S.jetC; let x = c[0] + Math.cos(t * 0.55 + j.ph) * j.r * 3, y = c[1] + Math.sin(t * 0.55 + j.ph) * j.r * 3, z = c[2] + Math.sin(t + i) * 90; if (S.eater) { const k = G.clamp((t - S.eater.t0) / 3.5, 0, 1); x = G.lerp(x, S.eater.c[0], sm(k)); y = G.lerp(y, S.eater.c[1], sm(k)); z = G.lerp(z, S.eater.c[2], sm(k)); j.o.scale.setScalar(Math.max(0.01, 1 - k)); if (k >= 1) j.o.visible = false; } place(j.o, x, y, z, t * 0.55 + j.ph + Math.PI / 2); j.o.rotation.z = 0.5; if (!S.eater && t > T.barrage && Math.random() < 0.03) { const tg = spt(G.rand(0, 0.3), G.rand(0.5, 0.9), G.rand(-0.2, 0.2)); shoot('energy', [x, y, z], tg, 1, (q) => hitFx(q)); } });
    // 저거넛 메카: 날아올라 접근
    S.jm.forEach((m, i) => { const k = m.go ? G.clamp((t - T.troops - 5) / 10, 0, 1) : 0; const tgt = rel(1000 + (i % 3) * 150, (i - 2.5) * 300, 250 + (i % 2) * 120); m.pos = lerp3(m.p0, tgt, sm(k)); m.pos[2] += Math.sin(t * 1.5 + i) * 6; if (m.hitT) { const kk = t - m.hitT; m.pos = [m.pos[0] + kk * 80, m.pos[1], m.pos[2] - Math.min(300, kk * kk * 60)]; m.o.rotation.z = kk; } place(m.o, m.pos[0], m.pos[1], m.pos[2], sa.yaw + Math.PI); m.b[13] = (m.go ? 512 : 0); m.b[14] = 40; try { animMech(m.o, m.u, m.b, now, -9300 - i, sa.yaw + Math.PI); } catch (e) { /* */ } if (m.go && k < 1 && Math.random() < 0.4) puff(m.pos[0], m.pos[1], m.pos[2], { color: 0xff6030, add: true, op: 0.8, size: 25, life: 0.6, grow: 1.5, vz: -10 }); });
    // 지상군 (각성 장면)
    S.troops.forEach((tr) => (tr.o.visible = t < T.fleet + 2));
    // 입체기동 병사
    S.sold.forEach((s0) => { const mv = S.inside ? s0.tmoves : s0.moves; if (!mv) { s0.o.visible = false; return; } const saved = s0.moves; s0.moves = mv; for (const m of mv) if (m.type === 'fall' && !m.a && t >= m.t0) m.a = s0.pos.slice(); soldierTick(s0, t, now); s0.moves = saved; if (!S.inside && (t < T.odm || t > T.tunnel)) s0.o.visible = false; });
    if (S.inside) {
      S.stingers.forEach((st, i) => { const live = S.sold.filter((q) => q.alive && q.o.visible), last = live[live.length - 1] || S.sold[0]; const tx = Math.min(last.pos[0] - 220 - i * 120, S.ix + 2050); st.x = G.lerp(st.x, tx, Math.min(1, dt * 0.6)); st.y = G.lerp(st.y, S.iy + (i - 1) * 150 + Math.sin(t + i) * 50, dt); place(st.o, st.x, st.y, 90000, 0); st.b[13] = (st.fire && t - st.fire < 0.4 ? 16384 : 0) | (Math.sin(t * 2 + i) > 0.5 ? 128 | 8192 : 0) | 1024; st.b[14] = 40; try { animStinger(st.o, st.u, st.b, now, -9200 - i); } catch (e) { /* */ } });
      if (S.coreBoom) { const k2 = t - S.coreBoom; S.reactor.scale.setScalar(Math.max(0.01, 1.6 * (1 - k2 / 2))); if (S.rLight) S.rLight.intensity = 20 * Math.max(0, 1 - k2 / 3); }
      else if (S.reactor) { S.reactor.rotation.y += dt * 0.5; (S.reactor.userData.rings || []).forEach((r0, i) => (r0.rotation.z += dt * (1 + i))); }
    }
    S.stingers.forEach((st) => (st.o.visible = !!S.inside)); if (S.tunnel) S.tunnel.visible = !!S.inside;
    updPrj(dt);
    camScript(t);
    const p = S.camP, l = S.camL;
    if (!S.camCur || S.cut) { S.camCur = { p: p.slice(), l: l.slice() }; S.cut = false; }
    const kk = Math.min(1, dt * (S.inside || (t > T.odm && t < T.tunnel) ? 5 : 2.4)); S.camCur.p = lerp3(S.camCur.p, p, kk); S.camCur.l = lerp3(S.camCur.l, l, kk * 1.2);
    camera.position.set(S.camCur.p[0], S.camCur.p[2], S.camCur.p[1]); camera.up.set(0, 1, 0); camera.lookAt(S.camCur.l[0], S.camCur.l[2], S.camCur.l[1]);
    toThree(sa.x, sa.y, sa.z, sun.target.position); sun.position.copy(sun.target.position).addScaledVector(sunDir, 3000);
  }
  // ---------------------------------------------------------------- 카메라: 연합군 중심 (데스사우러는 배경에서 거대하게)
  let lastShot = '';
  function shot(id, p, l) { S.camP = p; S.camL = l; if (id !== lastShot) { lastShot = id; S.cut = true; } }
  // 대상 뒤 어깨 너머로 데스사우러를 바라봄
  function over(pos, back, up, side, lookAt) { const dir = nrm3(sub3(lookAt, pos)), sx = -dir[1], sy = dir[0]; return [pos[0] - dir[0] * back + sx * side, pos[1] - dir[1] * back + sy * side, pos[2] + up]; }
  function camScript(t) {
    const d = SD(), sa = S.sa, head = spt(0.35, 0.9, 0), chest = spt(0.1, 0.6, 0);
    if (t < T.awaken) { const tr = S.troops[20].p; shot('a', over(tr, 14, 4, 4, head), [head[0], head[1], tr[2] + (head[2] - tr[2]) * 0.4]); return; }
    if (t < T.troops) { const tr = S.troops[12].p; shot('b', over(tr, 9, 3, 3, head), [head[0], head[1], tr[2] + (head[2] - tr[2]) * 0.55]); return; }
    if (t < T.fleet) { const m = S.jm[2], p0 = m.pos; shot('c', over(p0, 190, 50, 90, head), lerp3(p0, head, 0.35)); return; }
    if (t < T.fleet + 7) { const sh = S.fleet[1].o.position, sp = [sh.x, sh.z, sh.y]; shot('d', over(sp, 600, 140, 200, chest), chest); return; }
    if (t < T.barrage) { const sh = S.hero.ship.o.position, sp = [sh.x, sh.z, sh.y]; shot('e', over(sp, 280, 60, 120, chest), chest); return; }
    if (t < T.jugg) { const sh = S.fleet[13].o.position, sp = [sh.x, sh.z, sh.y]; shot('f', over(sp, 230, 40, -150, chest), chest); return; }
    if (t < T.gate) { const m = S.jm[1].pos; shot('g', over(m, 200, 70, 110, chest), chest); return; }
    if (t < T.cpc) { const sh = S.hero.ship.o.position, sp = [sh.x, sh.z, sh.y]; shot('h', over(sp, 220, 50, -100, spt(0.55, 0.6, 0)), spt(0.55, 0.6, 0)); return; }
    if (t < T.cpc + 4.5) { const sh = S.fleet[7].o.position, sp = [sh.x, sh.z, sh.y], fan = spt(-0.06, 0.78, 0); shot('i', over(sp, 250, 80, 160, fan), fan); return; }
    if (t < T.dark) { const sh = S.hero.ship, sp = sh.dead ? S.fleetC : [sh.o.position.x, sh.o.position.z, sh.o.position.y]; const m = spt(0.42, 0.86, 0); shot('j', over(sp, 1100, 350, 700, m), lerp3(sp, m, 0.5)); return; }
    if (t < T.dark + 5) { const sh = S.hero.ship, sp = [sh.x, sh.y, sh.z]; shot('k', over(sp, 1300, 300, 900, spt(0.5, 0.6, 0)), lerp3(sp, spt(0.5, 0.6, 0), 0.4)); return; }
    if (t < T.dark + 10.5) { const c = S.fleetC; shot('l', [c[0] + 700, c[1] + 900, c[2] + 120], [c[0], c[1], c[2] + 600]); return; }
    if (t < T.dark + 14.5) { const c = S.jetC; shot('m', [c[0] + 800, c[1] + 600, c[2] + 150], c); return; }
    if (t < T.remote) { if (S.tailCam) { shot('n', S.tailCam[0], S.tailCam[1]); return; } const m = S.jm[2].pos; shot('n', over(m, 260, 90, 200, spt(0.2, 0.6, 0)), spt(0.2, 0.6, 0)); return; }
    if (t < T.odm) { const b0 = S.base; const tr = [b0[0] + 600, b0[1] + 300, ground(b0[0] + 600, b0[1] + 300) + 25]; shot('o', tr, [b0[0] - 1500, b0[1], b0[2] + 1500]); if (t > T.remote + 5) shot('o2', [b0[0] + 3500, b0[1] + 2500, b0[2] + 1200], [b0[0], b0[1], b0[2] + 600]); return; }
    if (t < T.tunnel) {
      // 특공대 추적 카메라 — 병사 바깥쪽 가까이, 데스사우러가 화면을 가득 채움
      const k = t - T.odm, pick = Math.floor(k / 6) % 3, s0 = S.sold[pick === 0 ? 0 : pick === 1 ? 3 : 6], p0 = s0.pos;
      const fw = [Math.cos(sa.yaw), Math.sin(sa.yaw)], lt = [-fw[1], fw[0]], rx = p0[0] - sa.x, ry = p0[1] - sa.y, ls = rx * lt[0] + ry * lt[1], fs = rx * fw[0] + ry * fw[1], sg = s0.side || 1;
      const camL = sg * Math.max(Math.abs(ls) + 75, 360), camF = Math.max(fs, 0) + 60, fz = Math.max(ground(sa.x + fw[0] * camF + lt[0] * camL, sa.y + fw[1] * camF + lt[1] * camL) + 15, p0[2] + 35);
      const cam = [sa.x + fw[0] * camF + lt[0] * camL, sa.y + fw[1] * camF + lt[1] * camL, fz];
      if (k < 3.5) { const cp = S.carrier.o.position; shot('p0', [cp.x - fw[0] * 300, cp.z - fw[1] * 300, cp.y + 90], chest); }
      else if (S.sold[5].fallAt && t > S.sold[5].fallAt - 0.3 && t < S.sold[5].fallAt + 2.2) { const v = S.sold[5].pos, l5 = (v[0] - sa.x) * lt[0] + (v[1] - sa.y) * lt[1], s5 = Math.sign(l5) || 1; shot('pv', [v[0] + lt[0] * s5 * 220, v[1] + lt[1] * s5 * 220, v[2] + 60], v); }
      else if (k > 20.5) { const cc = spt(0.15, 0.52, 0), fr = [cc[0] + fw[0] * 420 + lt[0] * sg * 160, cc[1] + fw[1] * 420 + lt[1] * sg * 160, cc[2] + 60]; shot('pc', fr, [p0[0], p0[1], p0[2]]); }
      else shot('p' + pick, cam, [p0[0] - lt[0] * sg * 150, p0[1] - lt[1] * sg * 150, p0[2] + 20]);
      return;
    }
    if (t < T.core) {
      const live = S.sold.filter((q) => q.alive), s0 = live[0] || S.sold[0], p0 = s0.pos;
      const k = t - T.tunnel;
      if (Math.abs(k - 8.6) < 1.2 && S.victim1) { const v = S.victim1.pos; shot('qv1', [v[0] - 120, S.iy, 90000 + 220], v); return; }
      if (Math.abs(k - 15.8) < 1.2 && S.victim2) { const v = S.victim2.pos, st = S.stingers[1]; shot('qv2', [v[0] + 100, S.iy, 90000 + 230], [st.x, st.y, 90000 + 60]); return; }
      if (Math.floor(k / 5) % 2 === 1) { const st = S.stingers[0]; shot('qs', [p0[0] + 70, S.iy, 90000 + 230], [st.x, st.y, 90000 + 80]); return; }
      shot('q', [p0[0] - 110, S.iy + (p0[1] - S.iy) * 0.4, 90000 + 210], [p0[0] + 150, S.iy + (p0[1] - S.iy) * 0.6, p0[2]]); return;
    }
    if (t < T.fall) { const rp = S.reactor.position, s0 = S.sold.filter((q) => q.alive)[1] || S.sold[0]; shot('r', [s0.pos[0] - 650, S.iy + 90, 90000 + 300], [rp.x, rp.z, rp.y + 130]); return; }
    if (t < T.end) { const sh = S.fleet.filter((q) => !q.dead)[3] || S.fleet[0], sp = [sh.o.position.x, sh.o.position.z, sh.o.position.y]; shot('s', over(sp, 300, 80, 180, spt(0, 0.5, 0)), spt(0, 0.4, 0)); return; }
    const tr = S.troops[10].p; shot('t', [tr[0] + 20, tr[1] + 10, tr[2] + 40], [sa.x, sa.y, sa.z + 500]);
  }
  function after() {
    if (!S) return;
    if (S.inside) { scene.fog.color.setHex(0x1a0610); scene.fog.near = 150; scene.fog.far = 2200; scene.background = scene.fog.color; sky.visible = false; stars.visible = false; }
    else if (S.t > T.fall + 3) { scene.fog.color.lerp(new THREE.Color(0xd8a070), 0.02); }
  }
  let speed = 1;
  return { start, stop, tick: (dt, now) => tick(dt * speed, now), after, active: () => !!S, _t: () => (S ? S.t : -1), _speed: (k) => (speed = k) };
})();
G.Cine = Cine;
document.addEventListener('click', (e) => { if (e.target && e.target.id === 'cine-skip') (C.cineMod || Cine).stop(); });
// ================================================================ 시네마틱 2: 뇌신의 부활 — 매드썬더(빌런) vs 세계 연합군(주인공) · 전투기 액션
const CineM = (() => {
  const sm = (t) => { t = G.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const add3 = (a, b, k) => [a[0] + b[0] * (k === undefined ? 1 : k), a[1] + b[1] * (k === undefined ? 1 : k), a[2] + b[2] * (k === undefined ? 1 : k)];
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len3 = (a) => Math.hypot(a[0], a[1], a[2]) || 1;
  const nrm3 = (a) => { const l = len3(a); return [a[0] / l, a[1] / l, a[2] / l]; };
  const dist3 = (a, b) => len3(sub3(a, b));
  const herm = (p0, v0, p1, v1, u, T) => { const u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2; return [0, 1, 2].map((i) => h00 * p0[i] + h10 * v0[i] * T + h01 * p1[i] + h11 * v1[i] * T); };
  const fx = (k, x, y, z, r, yaw) => { try { onFx([k, x, y, z, r || 0, yaw || 0]); } catch (e) { /* */ } };
  const bstr = (e) => e[0].toFixed(1) + ',' + e[1].toFixed(1) + ',' + e[2].toFixed(1);
  let S = null;
  const ground = (x, y) => Math.max(W().surface(x, y), 0);
  function place(o, x, y, z, yaw) { o.position.set(x, z, y); if (yaw !== undefined) o.rotation.y = -yaw; }
  function addObj(o) { scene.add(o); S.objs.push(o); return o; }
  function cap(txt, sub) { const el = document.getElementById('cine-cap'); if (!el) return; el.innerHTML = txt ? '<b>' + txt + '</b>' + (sub ? '<br><small>' + sub + '</small>' : '') : ''; el.style.opacity = txt ? 1 : 0; }
  function title(txt, sub) { const el = document.getElementById('cine-title'); if (!el) return; el.innerHTML = txt ? txt + (sub ? '<br><small>' + sub + '</small>' : '') : ''; el.style.opacity = txt ? 1 : 0; }
  function black(on) { const el = document.getElementById('cine-black'); if (el) el.style.opacity = on ? 1 : 0; }
  function flashW(o) { const el = document.getElementById('cine-black'); if (!el) return; el.style.background = '#fff'; el.style.opacity = o; setTimeout(() => { el.style.opacity = 0; setTimeout(() => (el.style.background = '#000'), 700); }, 120); }
  function pickSite() {
    const Wd = W(); let best = null, bestScore = 1e9;
    for (let tries = 0; tries < 6; tries++) for (const c of Wd.cities) {
      const yaw = Math.random() * 6.283; let ok = 0, lo = 1e9, hi = -1e9;
      for (let k = 0; k < 30; k++) { const d = 300 + k * 330, x = c.px + Math.cos(yaw) * d, y = c.py + Math.sin(yaw) * d; if (x > 3000 && y > 3000 && x < Wd.PW - 3000 && y < Wd.PH - 3000 && !Wd.isWater(x, y)) ok++; const h = Wd.surface(x, y); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      const sx = c.px + Math.cos(yaw) * 8500, sy = c.py + Math.sin(yaw) * 8500;
      if (sx < 4000 || sy < 4000 || sx > Wd.PW - 4000 || sy > Wd.PH - 4000) continue;
      for (let k = 0; k < 16; k++) { const a0 = k * 0.39, h = Wd.surface(sx + Math.cos(a0) * 1800, sy + Math.sin(a0) * 1800); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      const score = (30 - ok) * 400 + (hi - lo);
      if (ok >= 26 && score < bestScore) { bestScore = score; best = { c, yaw }; }
    }
    if (!best) best = { c: Wd.cities[0], yaw: 0 };
    const { c, yaw } = best;
    return { cx: c.px, cy: c.py, sx: c.px + Math.cos(yaw) * 8500, sy: c.py + Math.sin(yaw) * 8500, yaw: yaw + Math.PI };
  }
  const MD = () => G.VEHICLES.mthunder, SD = () => G.VEHICLES.dsaurer;
  // 기준 좌표: 데스사우러 잔해 O, 도시 방향 yaw (앞 f · 옆 s · 지면 위 h)
  function rel(f, s, h) { const O = S.O, c = Math.cos(O.yaw), s0 = Math.sin(O.yaw), x = O.x + c * f - s0 * s, y = O.y + s0 * f + c * s; return [x, y, ground(x, y) + h]; }
  // 매드썬더 부위 (몸길이 비율 f · 높이 비율 h · 폭 비율 s)
  function mpt(f, h, s) { const d = MD(), m = S.m, c = Math.cos(m.yaw), s0 = Math.sin(m.yaw), ax = d.L * f, ay = d.W * (s || 0); return [m.x + c * ax - s0 * ay, m.y + s0 * ax + c * ay, m.z + d.H * h]; }
  const MP = (part) => { const p = G.madPt(S.m, MD(), part); return [p.x, p.y, p.z]; };
  const madC = () => mpt(0, 0.55, 0);
  const coreP = () => mpt(-0.26, 0.8, 0.13);
  function spt(f, h, s) { const d = SD(), sa = S.sa, c = Math.cos(sa.yaw), s0 = Math.sin(sa.yaw), ax = d.L * f, ay = d.W * (s || 0); return [sa.x + c * ax - s0 * ay, sa.y + s0 * ax + c * ay, sa.z - (sa.sink || 0) + d.H * h]; }
  // ---------------------------------------------------------------- 탄 (굵고 잘 보이게)
  const sprite = (color, size, op) => { const s0 = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op || 1, fog: false })); s0.scale.setScalar(size); return s0; };
  const tube = (r0, r1, L, color, op) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, L, 6, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.rotation.x = Math.PI / 2; m.position.z = -L / 2; return m; };
  function mkBolt(kind) {
    const g = new THREE.Group();
    if (kind === 'energy') { g.add(sprite(0x9ff0ff, 30)); g.add(sprite(0xffffff, 10)); g.add(tube(3, 0.3, 110, 0x60d0ff, 0.8)); }
    else if (kind === 'big') { g.add(sprite(0x9ff0ff, 140)); g.add(sprite(0xffffff, 50)); g.add(tube(16, 2, 500, 0x60d0ff, 0.9)); }
    else if (kind === 'jugg') { g.add(new THREE.Mesh(new THREE.SphereGeometry(14, 16, 10), new THREE.MeshBasicMaterial({ color: 0xff4020, fog: false }))); g.add(sprite(0xff2010, 110)); g.add(sprite(0xffc0a0, 40)); }
    else if (kind === 'missile' || kind === 'heavy') { const m = mkProj(3); m.scale.setScalar(kind === 'heavy' ? 22 : 9); g.add(m); g.add(sprite(0xffb050, kind === 'heavy' ? 60 : 18)); }
    else if (kind === 'flak') { g.add(sprite(0xff9a30, 26)); g.add(sprite(0xffffff, 8)); g.add(tube(2.2, 0.2, 140, 0xffa040, 0.85)); }
    else if (kind === 'tracer') { g.add(tube(0.8, 0.8, 60, 0xfff0a0, 0.95)); g.add(sprite(0xffe080, 6)); }
    else if (kind === 'spear') { const m = mkProj(13); m.scale.setScalar(4); g.add(m); g.add(sprite(0xffc070, 8)); }
    return g;
  }
  function shoot(kind, a, b, dur, hit, bend) { const o = mkBolt(kind); scene.add(o); S.prj.push({ o, kind, a, b, t: 0, dur, hit, bend, last: a.slice() }); }
  function updPrj(dt) {
    for (let i = S.prj.length - 1; i >= 0; i--) {
      const p = S.prj[i]; p.t += dt; const k = Math.min(1, p.t / p.dur), tgt = typeof p.b === 'function' ? p.b() : p.b;
      let q = lerp3(p.a, tgt, k); if (p.bend) q = add3(q, p.bend, Math.sin(Math.PI * k));
      p.o.position.set(q[0], q[2], q[1]); const dv = sub3(q, p.last); if (len3(dv) > 0.01) p.o.lookAt(q[0] + dv[0], q[2] + dv[2], q[1] + dv[1]); p.last = q;
      if ((p.kind === 'missile' || p.kind === 'heavy') && Math.random() < 0.95) puff(q[0], q[1], q[2], { color: 0xe8e8e8, op: 0.75, size: p.kind === 'heavy' ? 40 : 16, life: 2.2, grow: 2, vz: 2 });
      if (p.kind === 'jugg' && Math.random() < 0.8) puff(q[0], q[1], q[2], { color: 0xff3010, add: true, op: 0.9, size: 40, life: 0.8, grow: 1.5, vz: 0 });
      if (p.kind === 'spear' && Math.random() < 0.8) puff(q[0], q[1], q[2], { color: 0xeeeeee, op: 0.6, size: 4, life: 1, grow: 2, vz: 0 });
      if (k >= 1) { scene.remove(p.o); S.prj.splice(i, 1); if (p.hit) p.hit(q); }
    }
  }
  const hitFx = (q, big) => { fx('x', q[0], q[1], q[2], big ? 70 : 35); };
  const flakFx = (q) => { fx('x', q[0], q[1], q[2], 28); for (let i = 0; i < 3; i++) puff(q[0] + G.rand(-15, 15), q[1] + G.rand(-15, 15), q[2], { color: 0x1a1a1a, op: 0.85, size: 40, life: 3, grow: 1.6, vz: 2 }); };
  // ---------------------------------------------------------------- 함선
  function shipBoom(sh, big) { if (!sh || sh.dead) return; sh.dead = true; const p = sh.o.position; fx(big ? 'jx' : 'x', p.x, p.z, p.y, big ? 260 : 90); for (let i = 0; i < 10; i++) setTimeout(() => { if (S) fx('x', p.x + G.rand(-150, 150), p.z + G.rand(-150, 150), p.y + G.rand(-60, 60), 60); }, i * 110); sh.fall = 0.01; }
  // ---------------------------------------------------------------- 매드썬더 궤적 (미리 적분: 첫 러쉬 · 최후 돌진)
  const T = { saurer: 4.5, blast: 11, vault: 19, wake: 25, roar: 30, surface: 33, burst: 38, laser: 42, rush: 45, launch: 58, dog: 70, fleet: 92, dhorn: 104, field: 114, plan: 122, run: 124, broke: 137.8, odm: 146, hatch: 156.5, base: 160, bwake: 166, maze: 175, shaft: 189.5, coreRoom: 199.5, coreX: 216, escape: 217.5, out: 221.6, final: 224, hero: 229.5, fire: 235.5, fall: 241, end: 245.5, done: 259 };
  function rushSpeed(t) {
    if (t >= T.rush && t < T.launch) { const el = t - T.rush; let v = 180 + 300 * sm(el / 2.5); if (t > 55.5) v *= G.clamp((T.launch - t) / 2.5, 0, 1); return v; }
    if (t >= T.final && t < T.fall + 2) { const el = t - T.final; let v = 150 + 330 * sm(el / 2.2); if (t > T.fire + 0.4) v *= G.clamp((T.fall + 2 - t) / (T.fall + 1.6 - T.fire), 0, 1); return v; }
    return 0;
  }
  function buildTrack() { const tab = []; let f = 1650; for (let i = 0; i <= 280 * 30; i++) { const t = i / 30; tab.push(f); for (let k = 0; k < 2; k++) f += rushSpeed(t + k / 60) / 60; } S.ftab = tab; }
  const madF = (t) => { const i = G.clamp(t * 30, 0, S.ftab.length - 1.001), i0 = Math.floor(i); return G.lerp(S.ftab[i0], S.ftab[i0 + 1], i - i0); };
  const madPos = (t) => rel(madF(t), 0, 0);
  // ---------------------------------------------------------------- 전투기 (블루 팰컨 비행단)
  const FW = () => [Math.cos(S.O.yaw), Math.sin(S.O.yaw), 0];
  function loopPos(j, t) {
    const a = j.w * (t - T.dog) + j.ph, C = S.C, lx = Math.sin(a) * j.R, ly = Math.sin(a) * Math.cos(a) * j.R * 1.25, c = Math.cos(j.th), s0 = Math.sin(j.th);
    const x = C[0] + c * lx - s0 * ly, y = C[1] + s0 * lx + c * ly;
    return [x, y, Math.max(ground(x, y) + 160, C[2] + 700 + 330 * Math.cos(2 * a) + j.dz)];
  }
  function vel(f, t) { const a = f(t - 0.03), b = f(t + 0.03); return [(b[0] - a[0]) / 0.06, (b[1] - a[1]) / 0.06, (b[2] - a[2]) / 0.06]; }
  function jetPos0(j, t) { for (const sg of j.segs) if (t >= sg.t0 && t < sg.t1) return sg.f(t); return loopPos(j, t); }
  // 매드썬더 몸통 위로는 최소 고도 유지 (관통 방지)
  function jetPos(j, t) { const p = jetPos0(j, t), m = S.m, dd = Math.hypot(p[0] - m.x, p[1] - m.y); if (dd < 1300 && !S.inside) { const k = 1 - (dd / 1300) ** 2; p[2] = Math.max(p[2], m.gz + 980 * k); } return p; }
  function mkJet(vt, i) {
    const o = mkVehicle(vt, i % 6, 0); o.rotation.order = 'YZX'; o.scale.setScalar(2.6); addObj(o);
    const L = G.VEHICLES[vt].L || 15;
    for (const sd of vt === 'jet4' || vt === 'stealth' ? [-0.7, 0.7] : [0]) { const ab = sprite(0xffa040, 5); ab.position.set(-L * 0.52, 0.2, sd); o.add(ab); const ab2 = sprite(0x80c0ff, 2.4); ab2.position.set(-L * 0.5, 0.2, sd); o.add(ab2); }
    return { o, vt, i, segs: [], p: [0, 0, 0], v: [1, 0, 0], yaw: 0, roll: 0, dead: false, vis: false, cd: Math.random() * 2 };
  }
  // ---------------------------------------------------------------- 입체기동 병사
  function mkSoldier(i) {
    const o = mkHuman(2, 0, i); o.scale.setScalar(6); const gl0 = sprite(0xbfefff, 3, 0.9); gl0.position.y = 1; o.add(gl0); addObj(o);
    return { o, u: o.userData, b: new Array(19).fill(0), pos: [0, 0, 0], prev: [0, 0, 0], anchor: null, yaw: 0, id: -9600 - i, moves: [], alive: true, side: i % 2 ? 1 : -1 };
  }
  function evalMove(m, u) {
    if (m.type === 'swing') { const a = m.a, b = m.b, mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.min(a[2], b[2]) - (m.dip || 60)], v = 1 - u; return { p: [v * v * a[0] + 2 * v * u * mid[0] + u * u * b[0], v * v * a[1] + 2 * v * u * mid[1] + u * u * b[1], v * v * a[2] + 2 * v * u * mid[2] + u * u * b[2]], anc: m.anc || b, reel: true }; }
    if (m.type === 'dash') { const e = sm(u); return { p: lerp3(m.a, m.b, e), anc: m.anc || null, burst: u < 0.3, reel: !!m.anc }; }
    if (m.type === 'spiral') { const ang = m.a0 + u * m.turns * 6.283, r = m.r * (1 - u * 0.25); return { p: [m.c[0] + Math.cos(ang) * r, m.c[1] + Math.sin(ang) * r, m.c[2] + m.h0 + (m.h1 - m.h0) * u], anc: [m.c[0], m.c[1], m.c[2] + Math.max(m.h0, m.h1) + 60], reel: true }; }
    if (m.type === 'fall') { const g0 = m.floor !== undefined ? m.floor : ground(m.a[0], m.a[1]); return { p: [m.a[0] + m.v[0] * u, m.a[1] + m.v[1] * u, Math.max(g0, m.a[2] - 300 * u * u)], anc: null, dead: true }; }
    return { p: m.a, anc: m.anc || null, reel: false };
  }
  function soldierTick(s0, t, now) {
    let cur = null;
    for (const m of s0.moves) if (t >= m.t0) cur = m;
    if (!cur || t > T.final) { s0.o.visible = false; return; }
    if (cur.type === 'fall' && !cur.a) cur.a = s0.pos.slice();
    s0.o.visible = true;
    const u = G.clamp((t - cur.t0) / cur.dur, 0, 1), r = evalMove(cur, sm(u));
    s0.prev = s0.pos; s0.pos = r.p; s0.anchor = cur.type === 'swing' ? (u < 0.97 ? r.anc : null) : r.anc;
    const vx = s0.pos[0] - s0.prev[0], vy = s0.pos[1] - s0.prev[1]; if (Math.hypot(vx, vy) > 0.01) s0.yaw = Math.atan2(vy, vx);
    place(s0.o, s0.pos[0], s0.pos[1], s0.pos[2], s0.yaw);
    s0.o.rotation.z = r.dead ? Math.min(1.5, u * 4) : cur.type === 'dash' ? -0.6 : 0;
    s0.b[5] = s0.yaw; s0.b[14] = s0.anchor ? [s0.anchor[0], s0.anchor[1], s0.anchor[2]] : 0; s0.b[15] = 1;
    try { odmVisual(s0.o, s0.u, s0.b, 512 | (r.reel ? 1024 : 0) | (r.burst ? 2048 : 0), now, s0.id); } catch (e) { /* */ }
    if (s0.u.legs) { const sw = Math.sin(now * 7 + s0.id) * 0.6; s0.u.legs[0].rotation.z = sw; s0.u.legs[1].rotation.z = -sw; }
    if (!r.dead && Math.random() < 0.5) puff(s0.pos[0], s0.pos[1], s0.pos[2] + 5, { color: 0xffffff, op: 0.75, size: r.burst ? 22 : 10, life: 1.6, grow: 2.5, vz: 0 });
    if (cur.slash && u > 0.4 && u < 0.6 && !cur._sl) { cur._sl = 1; fx('odms', s0.pos[0], s0.pos[1], s0.pos[2] + 3, 60, s0.yaw); }
  }
  // ---------------------------------------------------------------- 지하 봉인실 (고도 90km 포켓)
  const VZ = 90000;
  function buildVault() {
    const g = new THREE.Group(), X = S.m.x, Y = S.m.y, Lv = 3600, Wv = 2600, Hv = 1300;
    const rockT = tex(256, 256, (c, w, h) => { c.fillStyle = '#2b2420'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.fillStyle = ['#3a302a', '#1e1814', '#4a3e34', '#262019'][i % 4]; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 3 + Math.random() * 16, 0, 6.283); c.fill(); } c.strokeStyle = '#120e0b'; c.lineWidth = 2; for (let i = 0; i < 30; i++) { c.beginPath(); let x = Math.random() * w, y = Math.random() * h; c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += G.rand(-30, 30); y += G.rand(-30, 30); c.lineTo(x, y); } c.stroke(); } });
    rockT.wrapS = rockT.wrapT = THREE.RepeatWrapping; rockT.repeat.set(10, 6);
    const rm = new THREE.MeshStandardMaterial({ map: rockT, roughness: 0.95, metalness: 0.05, emissive: 0x0c0806, side: THREE.BackSide });
    const room = new THREE.Mesh(new THREE.BoxGeometry(Lv, Hv, Wv), rm); room.position.set(X, VZ + Hv / 2 - 40, Y); room.rotation.y = -S.m.yaw; g.add(room);
    const fm = new THREE.MeshStandardMaterial({ map: rockT, roughness: 1, emissive: 0x0a0604 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(Lv, Wv), fm); floor.rotation.x = -Math.PI / 2; floor.rotation.z = -S.m.yaw; floor.position.set(X, VZ - 2, Y); g.add(floor);
    // 봉인 문양 (바닥) · 봉인 고리 3개 · 쇠사슬 8줄 · 바위 기둥
    const red = new THREE.MeshBasicMaterial({ color: 0xff2a20, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    S.seals = [];
    for (const rr of [700, 820, 940]) { const rg = new THREE.Mesh(new THREE.RingGeometry(rr - 12, rr, 96), red.clone()); rg.rotation.x = -Math.PI / 2; rg.position.set(X, VZ + 3, Y); g.add(rg); S.seals.push(rg); }
    for (let i = 0; i < 12; i++) { const a = i * 0.5236, rn = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), red.clone()); rn.rotation.x = -Math.PI / 2; rn.position.set(X + Math.cos(a) * 880, VZ + 4, Y + Math.sin(a) * 880); g.add(rn); S.seals.push(rn); }
    for (let i = 0; i < 3; i++) { const rg = new THREE.Mesh(new THREE.TorusGeometry(720 + i * 60, 7, 8, 96), red.clone()); rg.position.set(X, VZ + 300 + i * 90, Y); rg.rotation.x = Math.PI / 2 + (i - 1) * 0.35; rg.rotation.y = i * 0.6; g.add(rg); S.seals.push(rg); }
    const chm = new THREE.MeshStandardMaterial({ color: 0x5a5048, metalness: 0.9, roughness: 0.4 });
    S.chains = [];
    for (let i = 0; i < 8; i++) {
      const a = S.m.yaw + (i + 0.5) * 0.785, a0 = [X + Math.cos(a) * 1400, Y + Math.sin(a) * 1100, VZ + 700 + (i % 2) * 250], b0 = mpt(Math.cos(a - S.m.yaw) * 0.3, 0.6 + (i % 2) * 0.25, Math.sin(a - S.m.yaw) * 0.35);
      const ch = new THREE.Group(), n = 26;
      for (let k = 0; k < n; k++) { const q = lerp3(a0, b0, k / (n - 1)); q[2] -= Math.sin((k / (n - 1)) * Math.PI) * 90; const lk = new THREE.Mesh(new THREE.TorusGeometry(16, 5, 6, 10), chm); lk.position.set(q[0], q[2], q[1]); lk.rotation.y = -a; lk.rotation.x = k % 2 ? Math.PI / 2 : 0; ch.add(lk); }
      g.add(ch); S.chains.push({ g: ch, a: a0, b: b0, snap: 0 });
    }
    const pm = new THREE.MeshStandardMaterial({ color: 0x3a3028, roughness: 1 });
    for (let i = 0; i < 16; i++) { const a = i * 0.39, r0 = 1250 + (i % 3) * 120, col = cyl(40 + (i % 3) * 25, 80, Hv, pm, 7); col.position.set(X + Math.cos(a) * r0 * 1.25, VZ + Hv / 2, Y + Math.sin(a) * r0 * 0.95); g.add(col); }
    for (let i = 0; i < 40; i++) { const st = new THREE.Mesh(new THREE.ConeGeometry(20 + Math.random() * 40, 120 + Math.random() * 260, 6), pm); st.rotation.x = Math.PI; st.position.set(X + G.rand(-1600, 1600), VZ + Hv - 100, Y + G.rand(-1200, 1200)); g.add(st); }
    const l1 = new THREE.PointLight(0xff3020, 3, 3000, 1.1); l1.position.set(X, VZ + 120, Y); g.add(l1); S.vLight = l1;
    const l2 = new THREE.PointLight(0x40c0ff, 0, 2600, 1.1); l2.position.set(X, VZ + 600, Y); g.add(l2); S.vBlue = l2;
    addObj(g); S.vault = g;
  }
  // ---------------------------------------------------------------- 매드썬더 내부: 고대 최강국의 지하 기지 (고도 95km 포켓)
  const BZ = 95000;
  function ancientTint(o) { const bz = new THREE.Color(0x6a5a40); o.traverse((q) => { if (q.isMesh && q.material && !q.material.map && q.material.color) { q.material = q.material.clone(); q.material.color.lerp(bz, 0.65); if (q.material.emissive) q.material.emissive.setHex(0x0a0804); } }); }
  function buildBase() {
    const g = new THREE.Group(), X0 = S.C[0], Y0 = S.C[1], EX = X0 + 3500, EY = Y0 - 400; S.B = { X0, Y0, EX, EY };
    const runeT = tex(256, 256, (c, w, h) => { c.fillStyle = '#3a3428'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < w; x += 64) { c.fillStyle = ['#4a4334', '#433d30', '#51493a', '#3d372b'][((x + y * 3) >> 5) & 3]; c.fillRect(x + 2, y + 2, 60, 28); } c.strokeStyle = '#40d8ff'; c.lineWidth = 3; c.shadowColor = '#40d8ff'; c.shadowBlur = 8; for (const y of [70, 190]) { c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += 16) c.lineTo(x, y + ((x / 16) % 2 ? -7 : 7)); c.stroke(); } c.fillStyle = '#80ecff'; for (let i = 0; i < 8; i++) c.fillRect(20 + i * 30, 126, 12, 6); });
    runeT.wrapS = runeT.wrapT = THREE.RepeatWrapping;
    const room = (cx, cy, cz, lx, ly, lz) => { const t0 = runeT.clone(); t0.needsUpdate = true; t0.repeat.set(Math.max(1, Math.max(lx, ly) / 160), Math.max(1, lz / 160)); const m = new THREE.MeshStandardMaterial({ map: t0, emissive: 0x2aa0c0, emissiveMap: t0, emissiveIntensity: 0.45, roughness: 0.85, metalness: 0.2, side: THREE.BackSide }); const b = new THREE.Mesh(new THREE.BoxGeometry(lx, lz, ly), m); b.position.set(cx, cz, cy); g.add(b); return b; };
    const bz = new THREE.MeshStandardMaterial({ color: 0x8a6a30, metalness: 0.85, roughness: 0.35 }), cyan = new THREE.MeshBasicMaterial({ color: 0x60e0ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    // 대전당: 잠든 고대 군대
    room(X0 + 800, Y0, BZ + 265, 1700, 1100, 540);
    for (let x = X0 + 100; x < X0 + 1600; x += 200) for (const sd of [-1, 1]) { const col = cyl(26, 34, 540, bz, 8); col.position.set(x, BZ + 270, Y0 + sd * 500); g.add(col); }
    S.army = []; const types = ['warmech', 'gravmech', 'juggmech', 'warmech', 'gravmech', 'warmech', 'juggmech'];
    for (let k = 0; k < 7; k++) for (const sd of [-1, 1]) {
      const vt = types[(k + (sd > 0 ? 3 : 0)) % 7], o = mkVehicle(vt, 6, 0), d = G.VEHICLES[vt], sc = vt === 'juggmech' ? 2.4 : 3; o.scale.setScalar(sc); ancientTint(o); g.add(o);
      const x = X0 + 250 + k * 200, y = Y0 + sd * 330, yaw = sd > 0 ? -Math.PI / 2 : Math.PI / 2; place(o, x, y, BZ, yaw);
      const eye = sprite(0x40e0ff, 7); eye.position.set(d.L * 0.42, d.H * 0.86, 0); eye.visible = false; o.add(eye);
      S.army.push({ o, u: o.userData, vt, d, sc, x, y, y0: y, yaw, eye, b: Object.assign(new Array(19).fill(0), { 2: vt }), idx: S.army.length, cd: Math.random() });
    }
    S.statues = [];
    for (let k = 0; k < 12; k++) for (const sd of [-1, 1]) { const o = mkHuman(2, 6, k); o.scale.setScalar(3); ancientTint(o); g.add(o); const x = X0 + 260 + k * 110, y = Y0 + sd * 190; place(o, x, y, BZ, sd > 0 ? -Math.PI / 2 : Math.PI / 2); S.statues.push({ o, x, y, cd: Math.random() * 2 }); }
    const hl = new THREE.PointLight(0x60d0ff, 3, 2200, 1); hl.position.set(X0 + 800, BZ + 420, Y0); g.add(hl); S.hallL = hl; g.add(new THREE.HemisphereLight(0x9fd8ff, 0x403020, 1.1));
    for (const xx of [X0 + 300, X0 + 1300]) { const l2 = new THREE.PointLight(0xffd090, 1.6, 1200, 1.2); l2.position.set(xx, BZ + 300, Y0); g.add(l2); }
    // 미로 통로 (막다른 길 포함)
    const P = [[X0 + 1600, Y0], [X0 + 2200, Y0], [X0 + 2200, Y0 + 500], [X0 + 2900, Y0 + 500], [X0 + 2900, Y0 - 400], [EX, EY]]; S.path = P;
    const seg = (a, b) => room((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, BZ + 160, Math.abs(b[0] - a[0]) + 190, Math.abs(b[1] - a[1]) + 190, 320);
    for (let i = 1; i < P.length; i++) seg(P[i - 1], P[i]);
    seg([X0 + 2200, Y0], [X0 + 2200, Y0 - 520]); seg([X0 + 2900, Y0 + 500], [X0 + 3350, Y0 + 500]); seg([X0 + 2550, Y0 + 500], [X0 + 2550, Y0 + 900]); seg([X0 + 2900, Y0 - 400], [X0 + 2900, Y0 - 800]);
    S.turrets = [[X0 + 2200, Y0 + 520], [X0 + 2910, Y0 + 520], [X0 + 2900, Y0 - 420]].map((p, i) => { const o = mkVehicle('bturret', 6, 0); o.scale.setScalar(2.2); ancientTint(o); g.add(o); place(o, p[0] + 60, p[1] + 60, BZ, 0); return { o, p: [p[0] + 60, p[1] + 60, BZ + 20], cd: i * 0.3 }; });
    for (let i = 1; i < P.length; i++) { const lt = new THREE.PointLight(0x40c0ff, 1.6, 700, 1.3); lt.position.set(P[i][0], BZ + 280, P[i][1]); g.add(lt); }
    // 심연의 수직갱
    const sT = runeT.clone(); sT.needsUpdate = true; sT.repeat.set(6, 14);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(250, 250, 2140, 28, 1, true), new THREE.MeshStandardMaterial({ map: sT, emissive: 0x2aa0c0, emissiveMap: sT, emissiveIntensity: 0.5, roughness: 0.85, side: THREE.BackSide })); shaft.position.set(EX, BZ - 740, EY); g.add(shaft);
    for (let z = BZ + 200; z > BZ - 1800; z -= 140) { const rg = new THREE.Mesh(new THREE.TorusGeometry(244, 5, 6, 40), cyan); rg.rotation.x = Math.PI / 2; rg.position.set(EX, z, EY); g.add(rg); }
    S.flyers = [0, 1, 2].map((i) => { const o = mkVehicle('gravcorvette', 6, 0); o.scale.setScalar(0.45); ancientTint(o); g.add(o); return { o, i, cd: i * 0.4 }; });
    // 동력 코어 실 (가장 깊은 곳)
    const CZ = BZ - 2350; S.coreC = [EX, EY, CZ];
    const cT = runeT.clone(); cT.needsUpdate = true; cT.repeat.set(10, 6);
    const sph = new THREE.Mesh(new THREE.SphereGeometry(680, 40, 24), new THREE.MeshStandardMaterial({ map: cT, emissive: 0x2aa0c0, emissiveMap: cT, emissiveIntensity: 0.45, roughness: 0.85, side: THREE.BackSide })); sph.position.set(EX, CZ, EY); g.add(sph);
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(520, 560, 40, 40), bz); plat.position.set(EX, CZ - 380, EY); g.add(plat);
    const core = new THREE.Mesh(new THREE.SphereGeometry(110, 32, 20), new THREE.MeshBasicMaterial({ color: 0x9ff4ff, fog: false })); core.position.set(EX, CZ, EY); g.add(core); S.core = core;
    const cg = sprite(0x40d0ff, 700, 0.8); cg.position.copy(core.position); g.add(cg); S.coreGlow = cg;
    S.rings3 = [200, 270, 340].map((r0, i) => { const rg = new THREE.Mesh(new THREE.TorusGeometry(r0, 9, 8, 64), new THREE.MeshBasicMaterial({ color: 0x80e8ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); rg.position.copy(core.position); rg.rotation.set(i * 0.9, i * 0.5, 0); g.add(rg); return rg; });
    for (let i = 0; i < 8; i++) { const a = i * 0.785, e = [EX + Math.cos(a) * 640, EY + Math.sin(a) * 640, CZ + (i % 2 ? 220 : -200)], cb = beamMesh([EX, EY, CZ], e, 7, 0x2a90b0, 0.6); g.add(cb); }
    const cl = new THREE.PointLight(0x60e0ff, 4, 1800, 1.1); cl.position.set(EX, CZ, EY); g.add(cl); S.coreL = cl;
    const go = mkVehicle('juggmech', 6, 0); go.scale.setScalar(7); ancientTint(go); g.add(go); const geye = sprite(0xff5040, 5); geye.position.set(16 * 0.42, 22 * 0.86, 0); geye.visible = false; go.add(geye);
    S.guard = { o: go, u: go.userData, eye: geye, x: EX + 380, y: EY, z: CZ - 360, yaw: Math.PI, b: Object.assign(new Array(19).fill(0), { 2: 'juggmech' }), cd: 0 };
    place(go, S.guard.x, S.guard.y, S.guard.z, S.guard.yaw);
    g.visible = false; addObj(g); S.base = g;
  }
  // 특공대 내부 경로: 대전당 → 미로 → 수직갱 → 코어 실 → 탈출
  function planBase() {
    const { X0, Y0, EX, EY } = S.B, P = S.path, CZ = S.coreC[2];
    const alive = S.sold.filter((s0, i) => i !== 3 && i !== 6); S.bAlive = alive;
    alive.forEach((s0, k) => {
      const ly = (k - 2.5) * 40, mv = [{ type: 'hang', t0: T.base, dur: 0.8, a: [X0 + 60, Y0 + ly, BZ + 5] }];
      let prev = [X0 + 60, Y0 + ly, BZ + 5], t0 = T.base + 0.8 + k * 0.12;
      for (let q = 0; q < 4; q++) { const b = [X0 + 400 * (q + 1), Y0 + ly * 0.6 + (q % 2 ? 50 : -50), BZ + 110 + (q % 2) * 90]; mv.push({ type: 'swing', t0, dur: 3.5, a: prev, b, dip: 80, anc: [(prev[0] + b[0]) / 2 + 120, Y0 + ly * 0.5, BZ + 535], slash: q === 2 }); prev = b; t0 += 3.5; }
      t0 = T.maze + k * 0.15;
      for (let c = 1; c < P.length; c++) { const b = [P[c][0] + (k - 2.5) * 10, P[c][1] + (k - 2.5) * 10, BZ + 120 + (k % 2) * 30], L0 = Math.hypot(b[0] - prev[0], b[1] - prev[1]), dur = Math.max(1.6, L0 / 235); mv.push({ type: c % 2 ? 'swing' : 'dash', t0, dur, a: prev, b, dip: 50, anc: [(prev[0] + b[0]) / 2, (prev[1] + b[1]) / 2, BZ + 315] }); prev = b; t0 += dur; }
      mv.push({ type: 'spiral', t0: T.shaft + k * 0.1, dur: 9.5, c: [EX, EY, BZ - 1800], r: 150, h0: 1920, h1: -380, a0: k * 1.05, turns: 3.5 });
      const a = k * 1.05 + 3.5 * 6.283, endP = [EX + Math.cos(a) * 112, EY + Math.sin(a) * 112, BZ - 2180], ringP = [EX + Math.cos(k * 1.2) * 430, EY + Math.sin(k * 1.2) * 430, CZ - 60 + (k % 2) * 80];
      mv.push({ type: 'swing', t0: T.coreRoom + 0.4, dur: 3, a: endP, b: ringP, dip: 120, anc: [EX + Math.cos(k * 1.2) * 300, EY + Math.sin(k * 1.2) * 300, CZ + 600] });
      mv.push({ type: 'spiral', t0: T.coreRoom + 3.4, dur: 5, c: [EX, EY, CZ], r: 430, h0: -60 + (k % 2) * 80, h1: 80 + (k % 2) * 60, a0: k * 1.2, turns: 0.6 });
      const a2 = k * 1.2 + 0.6 * 6.283, hold = [EX + Math.cos(a2) * 320, EY + Math.sin(a2) * 320, CZ + 80 + (k % 2) * 60];
      mv.push({ type: 'swing', t0: T.coreRoom + 8.4, dur: 2, a: [EX + Math.cos(a2) * 322, EY + Math.sin(a2) * 322, CZ + 80 + (k % 2) * 60], b: hold, dip: 20, anc: [EX + Math.cos(a2) * 400, EY + Math.sin(a2) * 400, CZ + 640] });
      mv.push({ type: 'hang', t0: T.coreRoom + 10.4, dur: 10, a: hold, anc: [EX + Math.cos(a2) * 400, EY + Math.sin(a2) * 400, CZ + 640] });
      mv.push({ type: 'spiral', t0: T.escape + k * 0.1, dur: 4, c: [EX, EY, BZ - 1800], r: 150, h0: -300, h1: 1900, a0: a2, turns: -2.5 });
      s0.bmoves = mv;
    });
    const cut = (s0, tt, floor) => { s0.bmoves = s0.bmoves.filter((m) => m.t0 < tt); s0.bmoves.push({ type: 'fall', t0: tt, dur: 3, a: null, v: [30, 20, 0], floor }); s0.dieAt = tt; };
    cut(alive[5], T.bwake + 3.2, BZ); cut(alive[4], T.maze + 7, BZ); cut(alive[3], T.coreRoom + 7, CZ - 360);
  }
  const lead = () => { const l = (S.bAlive || []).filter((q) => q.alive && q.o.visible); return l.length ? l : [S.sold[0]]; };
  function baseTick(dt, t, now) {
    const L = lead(), CZ = S.coreC[2];
    // 대전당의 고대 군대: 각성 → 조준 · 사격
    S.army.forEach((a, i) => {
      const awake = t > T.bwake + i * 0.13; a.eye.visible = awake && !a.dead; if (awake) a.eye.scale.setScalar(7 * (1 + Math.sin(now * 8 + i) * 0.2));
      if (a.dead) { a.fall = Math.min(1.4, (a.fall || 0) + dt * 1.2); a.o.rotation.z = a.fall; return; }
      if (awake && t < T.maze + 4) {
        const tg = L.reduce((b, q) => (Math.abs(q.pos[0] - a.x) < Math.abs(b.pos[0] - a.x) ? q : b), L[0]);
        const want = Math.atan2(tg.pos[1] - a.y, tg.pos[0] - a.x); a.yaw += G.clamp(G.angNorm(want - a.yaw), -dt * 1.5, dt * 1.5);
        a.y = G.lerp(a.y, a.y0 * 0.75 + S.B.Y0 * 0.25, Math.min(1, dt * 0.3)); place(a.o, a.x, a.y, BZ, a.yaw);
        if ((a.cd -= dt) <= 0) { a.cd = 0.8 + Math.random() * 0.9; const h = [a.x + Math.cos(a.yaw) * a.d.L * a.sc * 0.4, a.y + Math.sin(a.yaw) * a.d.L * a.sc * 0.4, BZ + a.d.H * a.sc * 0.8], q = [tg.pos[0] + G.rand(-40, 40), tg.pos[1] + G.rand(-40, 40), tg.pos[2] + G.rand(-25, 25)]; shoot(a.vt === 'juggmech' ? 'jugg' : i % 2 ? 'energy' : 'flak', h, q, dist3(h, q) / 900, (p) => fx('x', p[0], p[1], p[2], 22)); }
      }
      a.b[14] = awake && t < T.maze ? 14 : 0; try { animMech(a.o, a.u, a.b, now, -9700 - i, a.yaw); } catch (e) { /* */ }
    });
    S.statues.forEach((s0, i) => { if (t > T.bwake + 0.5 && t < T.maze + 2 && (s0.cd -= dt) <= 0) { s0.cd = 0.6 + Math.random() * 1.5; const tg = L[i % L.length].pos, h = [s0.x, s0.y, BZ + 5]; shoot('tracer', h, [tg[0] + G.rand(-30, 30), tg[1] + G.rand(-30, 30), tg[2]], dist3(h, tg) / 1400); } });
    if (S.hallL) S.hallL.intensity = t > T.bwake ? 2.5 + Math.sin(now * 12) * 0.6 : 1.2;
    // 미로 매복 포탑
    S.turrets.forEach((tu) => { const tg = L[0].pos; if (t > T.maze && t < T.shaft && dist3(tu.p, tg) < 800 && (tu.cd -= dt) <= 0) { tu.cd = 0.18; shoot('flak', tu.p, [tg[0] + G.rand(-25, 25), tg[1] + G.rand(-25, 25), tg[2] + G.rand(-15, 15)], dist3(tu.p, tg) / 1500, (p) => fx('x', p[0], p[1], p[2], 18)); } });
    // 수직갱 추격 비행정
    const low = L.reduce((b, q) => (q.pos[2] < b.pos[2] ? q : b), L[0]);
    S.flyers.forEach((f) => { const on = t > T.shaft + 0.5 && t < T.coreRoom + 1; f.o.visible = on && !(f.dead && t - f.dead > 3); if (!on) return; if (f.dead) { f.p[2] -= dt * 250; place(f.o, f.p[0], f.p[1], f.p[2]); f.o.rotation.z += dt * 2; return; } const a = t * 0.9 + f.i * 2.1; f.p = [S.B.EX + Math.cos(a) * 130, S.B.EY + Math.sin(a) * 130, low.pos[2] + 260 + f.i * 90]; place(f.o, f.p[0], f.p[1], f.p[2], a + Math.PI / 2); if ((f.cd -= dt) <= 0) { f.cd = 0.5; const tg = L[f.i % L.length].pos; shoot('energy', f.p, [tg[0] + G.rand(-25, 25), tg[1] + G.rand(-25, 25), tg[2]], dist3(f.p, tg) / 1100, (p) => fx('x', p[0], p[1], p[2], 18)); } });
    // 코어 · 방어막 · 수호자
    S.rings3.forEach((rg, i) => { if (rg.broke) { rg.scale.setScalar(rg.scale.x * (1 + dt * 2)); rg.material.opacity = Math.max(0, rg.material.opacity - dt); } else { rg.rotation.x += dt * (0.6 + i * 0.4); rg.rotation.y += dt * (0.4 + i * 0.3); } });
    if (S.coreBoom) { const k = t - S.coreBoom; S.core.scale.setScalar(1 + k * 3); S.core.material.color.setHex(0xffffff); S.coreGlow.scale.setScalar(700 + k * 1200); if (S.coreL) S.coreL.intensity = 30 * Math.max(0, 1 - k / 3); if (Math.random() < 0.6) fx('jx', S.B.EX + G.rand(-500, 500), S.B.EY + G.rand(-500, 500), CZ + G.rand(-300, 500), 120 + Math.random() * 120); }
    else { const pul = 1 + Math.sin(now * 6) * 0.06; S.core.scale.setScalar(pul); S.coreGlow.scale.setScalar(700 * pul); }
    const gu = S.guard; gu.eye.visible = t > T.coreRoom + 2 && !gu.dead;
    if (gu.dead) { gu.fall = Math.min(1.5, (gu.fall || 0) + dt * 0.8); gu.o.rotation.z = gu.fall; }
    else if (t > T.coreRoom + 2) { const tg = L[0].pos, want = Math.atan2(tg[1] - gu.y, tg[0] - gu.x); gu.yaw += G.clamp(G.angNorm(want - gu.yaw), -dt, dt); place(gu.o, gu.x, gu.y, gu.z, gu.yaw); if ((gu.cd -= dt) <= 0) { gu.cd = 1.1; const h = [gu.x + Math.cos(gu.yaw) * 60, gu.y + Math.sin(gu.yaw) * 60, gu.z + 130]; shoot('jugg', h, [tg[0] + G.rand(-50, 50), tg[1] + G.rand(-50, 50), tg[2] + G.rand(-30, 30)], dist3(h, tg) / 700, (p) => fx('jx', p[0], p[1], p[2], 60)); } }
    gu.b[14] = t > T.coreRoom + 2 && !gu.dead ? 10 : 0; gu.b[13] = 512; try { animMech(gu.o, gu.u, gu.b, now, -9800, gu.yaw); } catch (e) { /* */ }
  }
  const spearsAt = (pt, n, cb) => { const L = lead(); for (let k = 0; k < n; k++) setTimeout(() => { if (!S) return; const s0 = L[k % L.length]; shoot('spear', s0.pos.slice(), [pt[0] + G.rand(-25, 25), pt[1] + G.rand(-25, 25), pt[2] + G.rand(-25, 25)], 0.45, (q) => { fx('spk', q[0], q[1], q[2], 0, 0); setTimeout(() => S && fx('tsx', q[0], q[1], q[2], 14), 500); }); }, k * 90); if (cb) setTimeout(() => S && cb(), n * 90 + 1000); };
  function baseScript() {
    at(T.base - 0.6, () => black(true));
    at(T.base, () => { black(false); S.inside = 2; S.sold.forEach((s0) => { s0.moves = s0.bmoves || []; }); cap('매드썬더 내부 — 고대 최강국의 지하 기지', '수천 년 전 세계를 지배한 고대 최강국의 군대가 잠들어 있다'); });
    at(T.base + 3.5, () => cap('잠든 고대 병기들', '중장 메카 · 반중력 메카 · 저거넛 — 그리고 수백의 고대 병사'));
    at(T.bwake - 0.5, () => { cap('고대 병기가 깨어난다', '침입자를 감지한 고대 군대의 눈에 불이 켜진다'); shakeCam(S.B.X0 + 800, S.B.Y0, BZ, 4); });
    at(T.bwake + 3.2, () => cap('"한 명 당했다! 멈추지 마!"'));
    at(T.bwake + 5, () => { cap('뇌창 — 고대 메카 격파'); const a = S.army[7]; spearsAt([a.x, a.y, BZ + a.d.H * a.sc * 0.6], 5, () => { a.dead = 1; fx('jx', a.x, a.y, BZ + 60, 160); }); });
    at(T.maze, () => cap('끝없는 미로', '코어는 어디에 — 막다른 길, 그리고 매복'));
    at(T.maze + 7, () => cap('매복 포탑 — 또 한 명이 쓰러진다'));
    at(T.maze + 10.5, () => cap('"아래다! 코어는 이 아래 — 가장 깊은 곳에 있다!"'));
    at(T.shaft, () => cap('심연의 수직갱', '매드썬더의 가장 깊은 곳으로 — 고대 비행정의 추격'));
    at(T.shaft + 4.5, () => { const f = S.flyers[1]; spearsAt(f.p, 3, () => { f.dead = S.t; fx('jx', f.p[0], f.p[1], f.p[2], 90); }); });
    at(T.coreRoom, () => cap('매드썬더 동력 코어', '세 겹의 회전 방어막 — 그리고 코어의 수호자'));
    at(T.coreRoom + 2, () => { cap('고대 수호 거신 각성'); const g0 = S.guard; fx('roar', g0.x, g0.y, g0.z + 120, 1500); shakeCam(g0.x, g0.y, g0.z, 6); });
    at(T.coreRoom + 6, () => { cap('뇌창 — 방어막을 하나씩'); spearsAt(S.coreC.map((v, i) => v + (i === 2 ? 200 : 0)), 4, () => { const r = S.rings3[0]; r.broke = 1; fx('mbolt', S.coreC[0], S.coreC[1], S.coreC[2], bstr(add3(S.coreC, [200, 0, 0])), 0); }); });
    at(T.coreRoom + 7, () => { const v = S.bAlive[3]; if (v) fx('mhorn', v.pos[0], v.pos[1], v.pos[2], 120); cap('"수호자에게 당했다…!"'); });
    at(T.coreRoom + 9, () => { const g0 = S.guard; spearsAt([g0.x, g0.y, g0.z + 130], 6, () => { g0.dead = 1; fx('jx', g0.x, g0.y, g0.z + 120, 260); cap('수호 거신 격파'); }); });
    at(T.coreRoom + 11.5, () => spearsAt(S.coreC.map((v, i) => v + (i === 0 ? 270 : 0)), 4, () => { S.rings3[1].broke = 1; }));
    at(T.coreRoom + 13.5, () => spearsAt(S.coreC.map((v, i) => v + (i === 1 ? 340 : 0)), 4, () => { S.rings3[2].broke = 1; cap('마지막 방어막 붕괴 — 코어가 드러났다'); }));
    at(T.coreX - 1.3, () => { cap('뇌창 일제 발사'); spearsAt(S.coreC, 9); });
    at(T.coreX, () => { S.coreBoom = S.t; S.coreHit = S.t; flashW(0.8); shakeCam(S.coreC[0], S.coreC[1], S.coreC[2], 12); fx('jx', S.coreC[0], S.coreC[1], S.coreC[2], 500); cap('코어 붕괴 — 탈출하라!'); });
    at(T.escape, () => cap('수직갱을 거슬러 — 폭발보다 빠르게'));
    at(T.out - 0.5, () => black(true));
    at(T.out, () => { black(false); S.inside = 0; cap('내부 코어 붕괴 — 그러나 뇌신은 아직 쓰러지지 않았다', '방어막을 모두 잃은 매드썬더가 분노한다'); const h = MP('hatch'); fx('jx', h[0], h[1], h[2], 300); });
    for (let k = 0; k < 8; k++) at(T.out + 0.3 + k * 0.3, () => { const h = MP('hatch'); fx('x', h[0] + G.rand(-60, 60), h[1] + G.rand(-60, 60), h[2] + G.rand(0, 120), 90); });
  }
  function baseCam(t) {
    const { X0, Y0, EX, EY } = S.B, CZ = S.coreC[2], L = lead(), l0 = L.reduce((b, q) => (q.pos[0] > b.pos[0] ? q : b), L[0]), p0 = l0.pos;
    if (t < T.base + 5.5) { shot('B0', [X0 + 90, Y0 - 380, BZ + 420], [X0 + 1100, Y0 + 60, BZ + 60]); return; }
    if (t < T.bwake + 2) { const a = S.army[4], h = [a.x + Math.cos(a.yaw) * a.d.L * a.sc * 0.4, a.y + Math.sin(a.yaw) * a.d.L * a.sc * 0.4, BZ + a.d.H * a.sc * 0.86]; shot('B1', [h[0] - 40, S.B.Y0 + (h[1] - S.B.Y0) * 0.25, h[2] + 10], h); return; }
    if (t < T.bwake + 4.2 && S.bAlive[5]) { const v = S.bAlive[5].pos; shot('B2', [v[0] - 150, v[1] - 160, v[2] + 90], v); return; }
    if (t < T.maze) { shot('B3', [p0[0] - 170, p0[1] + 70, p0[2] + 70], [p0[0] + 260, p0[1], p0[2] - 10], true); return; }
    if (t < T.shaft) {
      if (Math.abs(t - T.maze - 7.2) < 1.2 && S.bAlive[4]) { const v = S.bAlive[4].pos; shot('B4', [v[0] + 60, v[1] - 60, v[2] + 80], v); return; }
      const dy = Math.atan2(p0[1] - l0.prev[1], p0[0] - l0.prev[0]); shot('B5', [p0[0] - Math.cos(dy) * 110, p0[1] - Math.sin(dy) * 110, p0[2] + 45], [p0[0] + Math.cos(dy) * 220, p0[1] + Math.sin(dy) * 220, p0[2]], true); return;
    }
    if (t < T.coreRoom) { const lo = L.reduce((b, q) => (q.pos[2] < b.pos[2] ? q : b), L[0]).pos; shot('B6', [EX + 70, EY + 70, lo[2] + 280], [EX, EY, lo[2] - 500], true); return; }
    if (t < T.coreX) {
      const k = t - T.coreRoom, cc = S.coreC;
      if (k < 2) { shot('C0', [EX - 600, EY - 160, CZ + 260], cc); return; }
      if (k < 5) { const g0 = S.guard; shot('C1', [g0.x - 330, g0.y + 160, g0.z + 160], [g0.x, g0.y, g0.z + 130]); return; }
      if (k < 8.5) { const s0 = L[0].pos, dv = sub3(s0, cc); shot('C2', add3(add3(cc, dv, 1.45), [0, 0, 60]), cc, true); return; }
      if (k < 11.5) { const g0 = S.guard; shot('C3', [g0.x - 520, g0.y - 300, g0.z + 300], [g0.x, g0.y, g0.z + 100]); return; }
      shot('C4', [EX - 560, EY + 250, CZ + 120], cc); return;
    }
    if (t < T.escape) { shot('C5', [EX - 600, EY - 200, CZ + 300], S.coreC); return; }
    const hi = L.reduce((b, q) => (q.pos[2] > b.pos[2] ? q : b), L[0]).pos; shot('C6', [EX + 60, EY + 60, hi[2] + 300], [EX, EY, hi[2] - 600], true);
  }
  // ---------------------------------------------------------------- 시간표
  const steps = [];
  const at = (t, f) => steps.push({ t, f, done: false });
  function script() {
    const d = MD();
    at(0, () => { black(true); title('고대병기 II — 뇌신의 부활', '데스사우러가 쓰러진 그날, 대지 깊은 곳에서...'); });
    at(4, () => title(''));
    at(T.saurer, () => { black(false); cap('데스사우러 격침', '세계 연합군 함대가 무너지는 고대병기를 지켜본다'); });
    for (let k = 0; k < 14; k++) at(T.saurer + 0.4 + k * 0.42, () => { const p = spt(G.rand(-0.4, 0.4), G.rand(0.2, 0.9), G.rand(-0.4, 0.4)); fx('jx', p[0], p[1], p[2], 160 + Math.random() * 160); });
    at(T.blast, () => { fx('n', S.sa.x, S.sa.y, ground(S.sa.x, S.sa.y), 2600, 1); flashW(0.95); shakeCam(S.sa.x, S.sa.y, S.sa.z, 14); cap('최후의 대폭발', '폭발의 충격이 대지 깊숙이 — 수천 년 묵은 봉인까지 닿는다'); S.sa.dead = 1; });
    at(T.vault - 0.6, () => black(true));
    at(T.vault, () => { black(false); S.inside = 1; cap('지하 300m — 고대 봉인실', '데스사우러와 함께 잠들었던 또 하나의 고대병기'); });
    for (let k = 0; k < 24; k++) at(T.vault + 0.5 + k * 0.45, () => { const p = [S.m.x + G.rand(-1400, 1400), S.m.y + G.rand(-1000, 1000), VZ + 1200]; for (let i = 0; i < 4; i++) puff(p[0] + G.rand(-40, 40), p[1] + G.rand(-40, 40), p[2], { color: 0x8a7a66, op: 0.7, size: 50, life: 3, grow: 2, vz: -120 }); if (k % 4 === 0) shakeCam(S.m.x, S.m.y, VZ, 4); });
    at(T.wake - 1, () => cap('봉인이 깨진다'));
    S.chains.forEach((ch, i) => at(T.wake + i * 0.45, () => { ch.snap = S.t; const q = lerp3(ch.a, ch.b, 0.5); fx('x', q[0], q[1], q[2], 60); fx('mbolt', ch.b[0], ch.b[1], ch.b[2], bstr(q), 0); }));
    at(T.wake + 3.4, () => { S.sealBreak = S.t; flashW(0.4); });
    at(T.wake + 4, () => { S.m.awake = 1; S.m.eye = 1; cap('매드썬더', '방어와 근접의 고대병기 — 데스사우러의 숙적이 눈을 뜬다'); if (S.vBlue) S.vBlue.intensity = 3; });
    at(T.wake + 4.6, () => { S.m.rpm = 1; });
    at(T.roar - 0.6, () => { S.m.rpm = 3; });
    at(T.roar, () => { const h = MP('head'); fx('roar', h[0], h[1], h[2], 3000); shakeCam(h[0], h[1], h[2], 10); S.m.bolt = 1; for (let k = 0; k < 8; k++) setTimeout(() => { if (!S) return; const tip = MP(k % 2 ? 'hornL' : 'hornR'), e = [tip[0] + G.rand(-900, 900), tip[1] + G.rand(-700, 700), VZ + 1250]; fx('mbolt', tip[0], tip[1], tip[2], bstr(e), 0); }, k * 220); });
    at(T.surface - 0.5, () => { black(true); S.m.bolt = 0; });
    at(T.surface, () => { black(false); S.inside = 0; S.m.rpm = 0; S.m.eye = 0; cap('지상 — 승리의 환호', '연합군 병사들은 아직 아무것도 모른다'); });
    for (let k = 0; k < 10; k++) at(T.surface + 1.5 + k * 0.4, () => { shakeCam(S.m.x, S.m.y, S.O.z, 2 + k * 0.4); const p = rel(madF(0) + G.rand(-500, 500), G.rand(-400, 400), 0); for (let i = 0; i < 3; i++) puff(p[0], p[1], p[2] + 5, { color: 0x8a7a66, op: 0.7, size: 70, life: 3, grow: 2, vz: 30 }); });
    at(T.surface + 3, () => cap('땅이 울린다...'));
    at(T.burst, () => { S.risen = S.t; const p = [S.m.x, S.m.y, S.m.gz]; fx('jx', p[0], p[1], p[2], 600); fx('n', p[0], p[1], p[2], 900, 0); flashW(0.5); shakeCam(p[0], p[1], p[2], 14); S.m.rpm = 3; S.m.eye = 1; cap('매드썬더 출현', '대지를 뚫고 — 뇌신이 지상으로'); S.rocks.forEach((r) => (r.go = 1)); S.hole.visible = true; });
    at(T.burst + 2.6, () => { const h = MP('head'); fx('roar', h[0], h[1], h[2], 3500); shakeCam(h[0], h[1], h[2], 9); });
    at(T.laser, () => { cap('아이 레이저', '청록빛 광선이 연합군 진지를 가른다'); S.laserT = S.t; });
    at(T.laser + 2.5, () => cap('저거넛 메카 방어선 — 사격 개시!'));
    at(T.rush, () => { S.m.rush = 1; cap('썬더 러쉬', '뿔을 고속 회전시키며 — 멈추지 않는 돌진'); });
    for (let k = 0; k < 20; k++) at(T.rush - 2 + k * 0.42, () => { const live = S.jm.filter((m) => !m.hitT); const m = live[k % Math.max(1, live.length)]; if (!m) return; const rs = G.rand(-0.3, 0.3); shoot('jugg', [m.pos[0], m.pos[1], m.pos[2] + 40], () => mpt(0.45, 0.5, rs), 0.9, (q) => { fx('jx', q[0], q[1], q[2], 120); fx('shb', q[0], q[1], q[2], 50, 7); }); });
    at(T.rush + 5, () => cap('러쉬 중 받는 피해 10%', '저거넛 캐논조차 장갑을 뚫지 못한다'));
    at(T.launch - 1, () => { S.m.rush = 0; S.m.rpm = 2; });
    at(T.launch, () => { cap('천공 모함 "아틀라스" — 블루 팰컨 비행단 출격', '하늘은 아직 우리의 것이다'); });
    at(T.launch + 5.5, () => cap('편대장 블루 원', '"전 기, 무기 안전장치 해제. 뇌신을 사냥한다"'));
    at(T.dog, () => { cap('공중전 개시', '미사일 · 기관포 — 고대병기 주위를 휘감는 전투기 편대'); S.dogOn = 1; S.m.can = 1; });
    at(T.dog + 5, () => cap('대공 캐논 탄막', '등 뒤 캐논이 하늘을 화염으로 뒤덮는다'));
    at(T.dog + 7.5, () => { const j = S.jets[5]; if (j) killJet(j, 'flak'); });
    at(T.dog + 11, () => cap('블루 원 — 배럴 롤', '눈 레이저를 종이 한 장 차이로 회피'));
    at(T.dog + 11, () => { S.sweep = { t0: S.t, dur: 3.2, a: 0, b: 7 }; });
    at(T.dog + 13.6, () => { const j = S.jets[7]; if (j) killJet(j, 'laser'); });
    at(T.dog + 16.5, () => { cap('뿔 번개', '편대를 꿰뚫는 연쇄 번개'); S.m.bolt = 1; [9, 11, 13].forEach((n, k) => setTimeout(() => { if (!S) return; const j = S.jets[n]; if (!j || j.dead) return; const tip = MP(k % 2 ? 'hornL' : 'hornR'); fx('mbolt', tip[0], tip[1], tip[2], bstr(j.p), 0); killJet(j, 'bolt'); }, 200 + k * 350)); });
    at(T.dog + 19, () => { S.m.bolt = 0; cap('"블루 7, 블루 9 격추! 대열 유지!"'); });
    // 함대 도착 · 리볼빙 실드
    at(T.fleet, () => { cap('세계 연합군 함대 — 초공간 도약', '타이탄 전함 2척 · 순양함 · 구축함'); S.fleet.forEach((sh, i) => setTimeout(() => { if (!S) return; sh.o.visible = true; const p = sh.o.position; fx('hj', p.x, p.z, p.y, sh.big ? 420 : 160, 3); }, i * 180)); });
    at(T.fleet + 3, () => { S.m.rev = 1; cap('리볼빙 실드', '정면의 모든 포격을 막아내는 회전 방패'); });
    for (let k = 0; k < 60; k++) at(T.fleet + 3.2 + k * 0.13, () => { const sh = S.fleet[(k * 7) % S.fleet.length]; if (sh.dead) return; const p = sh.o.position, f0 = mpt(0.62, 0.45 + G.rand(-0.2, 0.25), G.rand(-0.45, 0.45)); shoot(k % 3 ? 'energy' : 'missile', [p.x, p.z, p.y], f0, 1.1 + Math.random() * 0.4, (q) => { fx('shb', q[0], q[1], q[2], 70, 7); hitFx(q); }); });
    at(T.fleet + 7.5, () => cap('반사', '실드에 맞은 포격이 함대로 되돌아간다'));
    for (let k = 0; k < 10; k++) at(T.fleet + 7.8 + k * 0.3, () => { const sh = S.fleet[(k * 3 + 4) % S.fleet.length]; if (sh.dead) return; const p = sh.o.position, f0 = mpt(0.62, 0.5, G.rand(-0.3, 0.3)); shoot('energy', f0, [p.x, p.z, p.y], 0.9, (q) => { if (k === 4 || k === 8) shipBoom(sh, true); else hitFx(q, true); }); });
    // 다크 혼
    at(T.dhorn, () => { S.m.rev = 0; S.m.horn = 1; const ti = S.titan, p = ti.o.position, hp = MP('horn'); fx('dsm', hp[0], hp[1], hp[2], 380, 14.6); fx('dsm', p.x - 380, p.z, p.y, 420, 14.2); cap('다크 혼', '뿔만 암흑 차원을 건너 — 타이탄 전함을 꿰뚫는다'); });
    at(T.dhorn + 1.5, () => { const ti = S.titan, p = ti.o.position; fx('mhornx', p.x, p.z, p.y, 360, 0); });
    at(T.dhorn + 2.4, () => { const ti = S.titan, p = ti.o.position; fx('mhorn', p.x, p.z, p.y, 300); });
    at(T.dhorn + 3.4, () => { shipBoom(S.titan, true); flashW(0.4); cap('타이탄 전함 "헤라클레스" 격침'); });
    at(T.dhorn + 6, () => { S.m.horn = 0; });
    // 썬더 필드
    at(T.field, () => { S.m.field = 1; cap('썬더 필드', '반경 1km — 다가오는 미사일을 모두 번개로 요격'); });
    at(T.field + 6.5, () => { S.m.field = 0; });
    // 작전 브리핑 · 저공 침투
    at(T.plan - 0.4, () => { black(true); S.dogOn = 0; cap(''); });
    at(T.plan, () => title('작전명: 뇌신 사냥', '"정면 포격은 실드에, 미사일은 번개에 막힌다. 남은 건 저공 침투 — 뿔을 꺾는다"'));
    at(T.run - 0.3, () => title(''));
    at(T.run, () => { black(false); S.dogOn = 1; cap('저공 침투', '블루 원 편대 — 지면 위 80m, 마하 1.3'); });
    at(T.run + 6, () => cap('"레이더에 걸렸다 — 회피 기동!"'));
    at(T.run + 10, () => cap('"블루 원, 중미사일 발사!"'));
    for (let k = 0; k < 4; k++) at(T.broke - 1.4 + k * 0.08, () => { const j = S.jets[k]; if (!j || j.dead) return; shoot('heavy', add3(add3(j.p, j.v, 70), [0, 0, -12]), () => MP('hornL'), 1.3 - k * 0.08, (q) => { fx('jx', q[0], q[1], q[2], 220); }, [0, 0, 60 + k * 30]); });
    at(T.broke, () => { const h = MP('hornL'); fx('jx', h[0], h[1], h[2], 260); fx('mhorn', h[0], h[1], h[2], 400); flashW(0.5); shakeCam(h[0], h[1], h[2], 12); S.hornBroke = S.t; S.m.rpm = 1; cap('왼쪽 뿔 파괴!', '"명중! 명중!"'); });
    at(T.broke + 2.5, () => { const h = MP('head'); fx('roar', h[0], h[1], h[2], 3800); shakeCam(h[0], h[1], h[2], 9); cap('분노의 포효'); });
    // 입체기동 강하 · 코어
    at(T.odm, () => { cap('입체기동 특공대 — 강하', '반중력 폭격기에서 매드썬더의 등으로'); S.bomber.vis = 1; });
    at(T.odm + 5, () => cap('캐논 포신을 앵커 삼아 스윙'));
    at(T.odm + 5.6, () => { const s0 = S.sold[3]; if (!s0) return; const tip = MP('hornR'); fx('mbolt', tip[0], tip[1], tip[2], bstr(s0.pos), 0); fx('x', s0.pos[0], s0.pos[1], s0.pos[2], 30); });
    at(T.odm + 7, () => cap('뇌창 — 코어 장갑에 일제 발사'));
    for (let k = 0; k < 10; k++) at(T.odm + 7.2 + k * 0.25, () => { const live = S.sold.filter((q) => q.alive), s0 = live[k % live.length]; if (!s0) return; const c = coreP(); shoot('spear', s0.pos.slice(), [c[0] + G.rand(-20, 20), c[1] + G.rand(-20, 20), c[2] + G.rand(-20, 20)], 0.45, (q) => { fx('shb', q[0], q[1], q[2], 40, 7); fx('spk', q[0], q[1], q[2], 0, 0); }); });
    for (let k = 0; k < 6; k++) at(T.odm + 8.2 + k * 0.3, () => { const c = coreP(); fx('tsx', c[0] + G.rand(-30, 30), c[1] + G.rand(-30, 30), c[2] + 30, 10); });
    at(T.odm + 9, () => cap('흠집 하나 없다', '"외부 장갑은 뇌창으로도 뚫을 수 없다!"'));
    at(T.odm + 9.6, () => { S.m.field = 1; cap('썬더 필드 — 등 위의 대원들을 떨쳐낸다'); const s0 = S.sold[6]; if (s0) { fx('mbolt', s0.pos[0], s0.pos[1], s0.pos[2] + 200, bstr(s0.pos), 0); fx('x', s0.pos[0], s0.pos[1], s0.pos[2], 30); } });
    at(T.odm + 10.4, () => { S.m.field = 0; });
    at(T.hatch, () => cap('후방 정비 해치가 열렸다', '"안으로 들어간다 — 코어는 내부에서 부순다!"'));
    baseScript();
    // 최후 돌진
    at(T.final, () => { S.m.rush = 1; S.m.rpm = 3; cap('최후의 돌진', '남은 뿔 하나로 — 함대와 도시를 향해'); });
    for (const [dt0, n] of [[2.5, 3], [5.5, 7]]) at(T.final + dt0, () => { const sh = S.fleet[n]; if (!sh || sh.dead) return; const tip = MP('hornR'), p = sh.o.position; fx('mbolt', tip[0], tip[1], tip[2], bstr([p.x, p.z, p.y]), 0); shipBoom(sh, true); cap(n === 3 ? '뿔 번개 — 순양함 격침' : '구축함 격침 — 그래도 함대는 물러서지 않는다'); });
    for (let k = 0; k < 40; k++) at(T.final + 1 + k * 0.2, () => { const sh = S.fleet[(k * 5) % S.fleet.length]; if (sh.dead) return; const p = sh.o.position, r1 = G.rand(-0.3, 0.4), r2 = G.rand(0.4, 1), r3 = G.rand(-0.4, 0.4); shoot(k % 4 ? 'energy' : 'missile', [p.x, p.z, p.y], () => mpt(r1, r2, r3), 1.2, (q) => hitFx(q, true)); });
    at(T.final + 4, () => { const sh = S.fleet.find((q) => q.vt === 'titan' && !q.dead); if (!sh) return; const p = sh.o.position; shoot('big', [p.x, p.z, p.y], () => mpt(0.2, 0.7, 0), 1.2, (q) => { fx('jx', q[0], q[1], q[2], 500); shakeCam(q[0], q[1], q[2], 8); }); cap('타이탄 "아틀라스" 주포 발사'); });
    at(T.hero, () => cap('블루 원 — 마지막 공격', '"코어까지 900m... 조금만 더"'));
    at(T.fire, () => { const j = S.jets[0]; shoot('heavy', add3(add3(j.p, j.v, 90), [0, 0, -14]), () => coreP(), 0.9, (q) => { fx('jx', q[0], q[1], q[2], 300); flashW(0.7); }); cap('"폭스 쓰리!"'); });
    for (let k = 0; k < 16; k++) at(T.fire + 1.2 + k * 0.32, () => { const p = mpt(G.rand(-0.45, 0.45), G.rand(0.2, 1.1), G.rand(-0.45, 0.45)); fx('jx', p[0], p[1], p[2], 120 + Math.random() * 100); });
    at(T.fire + 1, () => { cap('코어 명중 — 연쇄 폭발'); S.m.awake = 0; S.m.rpm = 0; S.m.rush = 0; });
    at(T.fall, () => { const m = S.m; fx('n', m.x, m.y, m.gz, 1300, 1); flashW(0.95); shakeCam(m.x, m.y, m.gz, 14); S.fallT = S.t; cap('뇌신, 쓰러지다'); });
    at(T.end - 0.7, () => black(true));
    at(T.end, () => { black(false); cap(''); title('세계 연합군의 승리', '두 고대병기는 다시 잠들었다 — 블루 팰컨 편대, 귀환'); });
    at(T.done - 2.5, () => black(true));
    at(T.done, () => stop());
  }
  function killJet(j, how) { if (j.dead) return; j.dead = S.t; j.fv = j.v.slice(); j.fp = j.p.slice(); fx('x', j.p[0], j.p[1], j.p[2], 45); if (how === 'laser') fx('x', j.p[0], j.p[1], j.p[2], 70); }
  // ---------------------------------------------------------------- 배치
  function start() {
    if (S) return;
    if (G.Cine && G.Cine.active()) G.Cine.stop();
    if (G.CineD && G.CineD.active()) G.CineD.stop();
    const site = pickSite();
    S = { t: 0, objs: [], prj: [], fleet: [], jets: [], sold: [], jm: [], troops: [], rocks: [], camCur: null };
    S.O = { x: site.sx, y: site.sy, z: ground(site.sx, site.sy), yaw: site.yaw };
    buildTrack();
    // 데스사우러 잔해
    const so = mkSaurer(0); addObj(so);
    S.sa = { o: so, u: so.userData, x: site.sx, y: site.sy, z: ground(site.sx, site.sy), yaw: site.yaw, b: new Array(19).fill(0) }; S.sa.b[2] = 'dsaurer';
    // 매드썬더
    const mo = mkMad(1); addObj(mo); const p0 = madPos(0);
    S.m = { o: mo, u: mo.userData, x: p0[0], y: p0[1], z: VZ, gz: p0[2], yaw: site.yaw, b: new Array(19).fill(0), rpm: 0, rush: 0, rev: 0, fort: 0, field: 0, horn: 0, can: 0, bolt: 0, eye: 0, awake: 0 }; S.m.b[2] = 'mthunder';
    buildVault();
    S.m.z = p0[2];
    const fC = madF(T.launch + 1); S.fC = fC; S.C = rel(fC, 0, 0);
    buildBase();
    // 구멍 · 파편
    const hole = new THREE.Mesh(new THREE.CircleGeometry(780, 40), new THREE.MeshBasicMaterial({ color: 0x0a0806 })); hole.rotation.x = -Math.PI / 2; hole.position.set(p0[0], p0[2] + 4, p0[1]); hole.visible = false; addObj(hole); S.hole = hole;
    const rkm = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 1 });
    for (let i = 0; i < 40; i++) { const r0 = new THREE.Mesh(new THREE.DodecahedronGeometry(20 + Math.random() * 50, 0), rkm); addObj(r0); r0.visible = false; const a = Math.random() * 6.283, rr = Math.random() * 600; S.rocks.push({ o: r0, p: [p0[0] + Math.cos(a) * rr, p0[1] + Math.sin(a) * rr, p0[2]], v: [Math.cos(a) * G.rand(40, 200), Math.sin(a) * G.rand(40, 200), G.rand(200, 520)], go: 0 }); }
    // 지상군 (환호 → 아이 레이저)
    for (let i = 0; i < 36; i++) { const o = mkHuman(2, i % 6, i); o.scale.setScalar(2); addObj(o); const p = rel(3150 + (i % 6) * 30 + G.rand(-8, 8), (Math.floor(i / 6) - 2.5) * 70 + G.rand(-15, 15), 0); place(o, p[0], p[1], p[2], site.yaw + Math.PI); S.troops.push({ o, p, ph: Math.random() * 6, s: (Math.floor(i / 6) - 2.5) * 70 }); }
    // 저거넛 메카 방어선 8기
    const jmS = [-820, -420, -150, 260, 520, 880, -560, 380], jmF = [3500, 3800, 4200, 4000, 4500, 3600, 4900, 5000];
    for (let i = 0; i < 8; i++) { const o = mkVehicle('juggmech', i % 6, 0); o.scale.setScalar(2.4); addObj(o); const p = rel(jmF[i], jmS[i], 0); S.jm.push({ o, u: o.userData, f: jmF[i], s: jmS[i], pos: p, p0: p.slice(), b: Object.assign(new Array(19).fill(0), { 2: 'juggmech' }) }); }
    // 함대 (도시 쪽 상공)
    const types = ['titan', 'titan', 'gravcruiser', 'gravcruiser', 'gravcruiser', 'gravdestroyer', 'gravdestroyer', 'gravdestroyer', 'gravdestroyer', 'gravfrigate', 'gravfrigate', 'gravfrigate'];
    types.forEach((vt, i) => { const row = i % 2, side = (Math.floor(i / 2) - 2.5) * 700 + row * 300, p = rel(fC + 3600 + row * 700 + Math.abs(side) * 0.15, side, 750 + row * 300 + (i % 3) * 80); const o = mkVehicle(vt, i % 6, 0); addObj(o); place(o, p[0], p[1], p[2], site.yaw + Math.PI); o.visible = false; S.fleet.push({ o, vt, big: vt === 'titan', x: p[0], y: p[1], z: p[2] }); });
    S.titan = S.fleet[0];
    // 데스사우러 전투의 생존 함선 (오프닝)
    S.old = [];
    ['gravcruiser', 'gravdestroyer', 'gravdestroyer', 'skycarrier', 'gravfrigate'].forEach((vt, i) => { const p = rel(2300 + i * 260, (i - 2) * 650, 520 + (i % 2) * 200); const o = mkVehicle(vt, i, 0); addObj(o); place(o, p[0], p[1], p[2], site.yaw + Math.PI); S.old.push({ o, x: p[0], y: p[1], z: p[2] }); });
    // 천공 모함 + 전투기 16기
    const cp = rel(fC + 5200, -1700, 950); const co = mkVehicle('skycarrier', 0, 0); addObj(co); const cyaw = site.yaw + Math.PI; place(co, cp[0], cp[1], cp[2], cyaw); S.carrier = { o: co, p: cp, yaw: cyaw };
    const cfw = [Math.cos(cyaw), Math.sin(cyaw), 0], crt = [-Math.sin(cyaw), Math.cos(cyaw), 0], cd = G.VEHICLES.skycarrier;
    for (let i = 0; i < 16; i++) {
      const j = mkJet(i % 3 === 2 ? 'stealth' : 'jet4', i), pair = i >> 1, wing = i & 1;
      j.R = 2600 + pair * 90 + wing * 70; j.th = S.O.yaw + pair * 0.77; j.ph = pair * 0.62 - wing * 0.045; j.w = 6.283 / 46; j.dz = wing * 40 + (pair % 3) * 60;
      const deck = add3(add3(cp, cfw, -cd.L * 0.3 + (i % 4) * 30), crt, (Math.floor(i / 4) - 1.5) * 50); deck[2] = cp[2] + cd.H * 0.5 + 6;
      const tL = T.launch + 0.8 + i * 0.42, tJ = T.dog + 0.3;
      j.segs.push({ t0: 0, t1: tL, f: () => deck.slice() });
      j.segs.push({ t0: tL, t1: tJ, f: (t) => { const u = (t - tL) / (tJ - tL), p1 = loopPos(j, tJ), v1 = vel((q) => loopPos(j, q), tJ); return herm(deck, [cfw[0] * 150, cfw[1] * 150, 20], p1, v1, u, tJ - tL); } });
      j.yaw = cyaw; S.jets.push(j);
    }
    planLowRun(); planFinal();
    // 반중력 폭격기 (특공대 수송)
    const bo = mkVehicle('gravbomber', 0, 0); bo.scale.setScalar(2.4); addObj(bo); bo.visible = false; S.bomber = { o: bo, vis: 0 };
    const crt2 = [-Math.sin(S.O.yaw), Math.cos(S.O.yaw)];
    S.bomber.path = (t) => { const u = (t - T.odm) / 9, mc = madPos(T.odm); return [mc[0] + crt2[0] * (-3200 + 6400 * u) - FW()[0] * 120, mc[1] + crt2[1] * (-3200 + 6400 * u) - FW()[1] * 120, mc[2] + 1150]; };
    for (let i = 0; i < 8; i++) S.sold.push(mkSoldier(i));
    planBase();
    steps.length = 0; script();
    C.cine = true; C.cineMod = CineM; document.body.classList.add('cine');
    const ov = document.getElementById('cine'); if (ov) ov.style.display = 'block';
    for (const r of C.ents.values()) if (r.obj) r.obj.visible = false;
  }
  // 저공 침투: 블루 원 편대 4기 — 지형을 따라 낮게 → 중미사일 → 상승 이탈
  function planLowRun() {
    const C0 = S.C, a = S.O.yaw + 0.55, dir = [-Math.cos(a), -Math.sin(a), 0];
    let D = 8000; const Wd = W(); while (D > 3000) { const x = C0[0] - dir[0] * D, y = C0[1] - dir[1] * D; if (x > 1500 && y > 1500 && x < Wd.PW - 1500 && y < Wd.PH - 1500) break; D -= 250; }
    const rt = [-dir[1], dir[0], 0], tR = T.broke - 1.25;
    const terr = (x, y) => Math.max(ground(x, y), ground(x + dir[0] * 160, y + dir[1] * 160), ground(x + dir[0] * 320, y + dir[1] * 320));
    for (let k = 0; k < 4; k++) {
      const j = S.jets[k], off = (k - 1.5) * 70, back = Math.abs(k - 1.5) * 90;
      const A = [C0[0] - dir[0] * (D + back) + rt[0] * off, C0[1] - dir[1] * (D + back) + rt[1] * off], B = [C0[0] - dir[0] * (1700 + back) + rt[0] * off, C0[1] - dir[1] * (1700 + back) + rt[1] * off];
      const low = (t) => { const u = (t - T.run) / (tR - T.run), x = G.lerp(A[0], B[0], u), y = G.lerp(A[1], B[1], u); return [x, y, terr(x, y) + 80 + Math.sin(t * 3 + k) * 6]; };
      const sp = (D - 1700) / (tR - T.run), pEnd = low(tR), vEnd = [dir[0] * sp, dir[1] * sp, 0];
      const Q = [C0[0] + dir[0] * 1600 + rt[0] * off * 3, C0[1] + dir[1] * 1600 + rt[1] * off * 3, C0[2] + 1500 + k * 40], vQ = [dir[0] * 420, dir[1] * 420, 260];
      j.segs.push({ t0: T.run, t1: tR, f: low });
      j.segs.push({ t0: tR, t1: tR + 3.6, f: (t) => herm(pEnd, vEnd, Q, vQ, (t - tR) / 3.6, 3.6) });
      j.segs.push({ t0: tR + 3.6, t1: T.odm, f: (t) => add3(Q, vQ, t - tR - 3.6) });
    }
  }
  // 블루 원 최후의 공격: 돌진하는 매드썬더 뒤에서 코어로
  function planFinal() {
    const j = S.jets[0], fw = FW();
    j.segs.unshift({ t0: T.hero, t1: T.fire, f: (t) => { const u = sm((t - T.hero) / (T.fire - T.hero)), m = madPos(t), back = 4200 - 3300 * u, h = MD().H * 0.8 + 650 - 450 * u; return [m[0] - fw[0] * back + 60, m[1] - fw[1] * back, m[2] + h]; } });
    j.segs.unshift({ t0: T.fire, t1: T.end, f: (t) => { const v = (t - T.fire) / 3.5, m = madPos(t), back = 900 - 1700 * v, h = MD().H * 0.8 + 200 + 1100 * v * v; return [m[0] - fw[0] * back + 60, m[1] - fw[1] * back, m[2] + h]; } });
    // 엔딩: 귀환 편대 (V자)
    S.jets.forEach((jj, i) => { const fwE = [-fw[1], fw[0], 0], E0 = rel(S.fC + 2600, -6000, 700); const row = Math.ceil(i / 2), sd = i % 2 ? 1 : -1; jj.segs.unshift({ t0: T.end, t1: 999, f: (t) => { const u = t - T.end; return [E0[0] + fwE[0] * (u * 420 - row * 70) + fw[0] * sd * row * 60, E0[1] + fwE[1] * (u * 420 - row * 70) + fw[1] * sd * row * 60, E0[2] + row * 8 + Math.sin(t + i) * 3]; } }); });
  }
  // 입체기동 경로 (매드썬더 정지 중: 강하 → 등 착지 → 캐논 스윙 → 코어 옆 고정)
  function planOdm() {
    S.sold.forEach((s0, i) => {
      const sd = i % 2 ? 1 : -1, td = T.odm + 3.4 + i * 0.18, bp = S.bomber.path(td);
      const land = mpt(-0.05 - (i >> 1) * 0.06, 1.12, sd * 0.32), can = mpt(0.12, 1.32, sd * 0.1), hold = mpt(-0.28 + (i >> 1) * 0.03, 1.02, sd * 0.3 + 0.13);
      s0.moves = [
        { type: 'dash', t0: td, dur: 1.8, a: bp, b: [land[0], land[1], land[2] + 30] },
        { type: 'swing', t0: td + 1.8, dur: 2.2, a: [land[0], land[1], land[2] + 30], b: [can[0] - 40 * sd, can[1], can[2] + 40], dip: 50, anc: [can[0], can[1], can[2] + 120], slash: true },
        { type: 'swing', t0: td + 4, dur: 2.2, a: [can[0] - 40 * sd, can[1], can[2] + 40], b: hold, dip: 60, anc: [can[0], can[1], can[2] + 120] },
        { type: 'hang', t0: td + 6.2, dur: 20, a: hold, anc: [can[0], can[1], can[2] + 120] },
      ];
      const hp = mpt(-0.47, 0.42, (i - 3.5) * 0.03); s0.moves.push({ type: 'swing', t0: T.hatch + 0.4 + i * 0.15, dur: 2.4, a: hold, b: hp, dip: 40, anc: mpt(-0.42, 0.95, 0) }, { type: 'hang', t0: T.hatch + 2.8 + i * 0.15, dur: 10, a: hp });
      if (i === 6) { const tk = T.odm + 9.6; s0.moves = s0.moves.filter((m) => m.t0 < tk); s0.moves.push({ type: 'fall', t0: tk, dur: 4, a: null, v: [-60, 50, 0] }); s0.dieAt = tk; }
      if (i === 3) { const tk = T.odm + 5.6; s0.moves = s0.moves.filter((m) => m.t0 < tk); s0.moves.push({ type: 'fall', t0: tk, dur: 4, a: null, v: [80, 40, 0] }); s0.dieAt = tk; }
    });
  }
  function stop() {
    if (!S) return;
    for (const o of S.objs) { scene.remove(o); try { disposeObj(o); } catch (e) { /* */ } }
    for (const p of S.prj) scene.remove(p.o);
    const B = saurerBeams.get(-9501); if (B) { scene.remove(B.core); scene.remove(B.glow); saurerBeams.delete(-9501); }
    S = null; C.cine = false; C.cineMod = null; document.body.classList.remove('cine');
    cap(''); title(''); black(false);
    const ov = document.getElementById('cine'); if (ov) ov.style.display = 'none';
    for (const r of C.ents.values()) if (r.obj) r.obj.visible = true;
    scene.fog.near = 2500; scene.fog.far = 26000;
  }
  // ---------------------------------------------------------------- 매 프레임
  function tick(dt, now) {
    if (!S) return;
    S.t += dt;
    for (const st of steps) if (!st.done && S.t >= st.t) { st.done = true; try { st.f(); } catch (e) { console.error(e); } }
    if (!S) return;
    const t = S.t, d = MD(), m = S.m;
    if (!S.odmPlanned && t > T.odm - 1) { S.odmPlanned = 1; planOdm(); }
    // 데스사우러 잔해
    const sa = S.sa, kf = sm((t - T.saurer) / 12); sa.tilt = 0.12 + kf * 0.5; sa.sink = kf * 320;
    place(sa.o, sa.x, sa.y, sa.z - sa.sink, sa.yaw); sa.o.rotation.z = -sa.tilt; sa.o.visible = !S.inside;
    sa.b[13] = t < T.blast ? 262144 : 0; sa.b[18] = 0; try { animSaurer(sa.o, sa.u, sa.b, now, -9501); } catch (e) { /* */ }
    if (!S.inside && Math.random() < 0.25) { const p = spt(G.rand(-0.4, 0.4), G.rand(0.1, 0.6), G.rand(-0.4, 0.4)); puff(p[0], p[1], p[2], { color: Math.random() < 0.3 ? 0xff6020 : 0x1a1a1a, add: false, op: 0.7, size: 120, life: 5, grow: 2, vz: 25 }); }
    S.old.forEach((sh) => { sh.o.visible = !S.inside && t < T.burst + 4; sh.o.position.y = sh.z + Math.sin(t * 0.6 + sh.x) * 5; });
    // 매드썬더 위치 · 자세
    const mp = madPos(t); m.x = mp[0]; m.y = mp[1]; m.gz = mp[2];
    if (S.inside === 1) m.z = VZ;
    else if (!S.risen) m.z = mp[2] - d.H * 1.4;
    else m.z = mp[2] - d.H * 1.25 * (1 - sm((t - S.risen) / 4.5)) + (S.fallT ? -sm((t - S.fallT) / 6) * 160 : 0);
    let yaw = S.O.yaw;
    if (S.dogOn && t < T.odm - 2) yaw += Math.sin(t * 0.35) * 0.22;
    if (S.hornBroke && t - S.hornBroke < 1.5) yaw += Math.sin((t - S.hornBroke) * 9) * 0.12 * (1 - (t - S.hornBroke) / 1.5);
    m.yaw = yaw;
    place(m.o, m.x, m.y, m.z, m.yaw); m.o.rotation.z = S.fallT ? sm((t - S.fallT) / 6) * 0.25 : 0; m.o.rotation.x = S.fallT ? sm((t - S.fallT) / 6) * -0.12 : 0;
    m.o.visible = S.inside === 1 || (!S.inside && t >= T.burst);
    const spd = rushSpeed(t) > 1 ? rushSpeed(t) * 0.12 : (S.dogOn && t < T.odm ? 18 : S.risen && t < T.rush ? 20 : 0);
    const coreOpen = S.coreHit && t - S.coreHit > 0;
    m.b[18] = [m.rpm, m.rush, m.rev, m.fort, m.field, m.horn, m.can && S.dogOn && t < T.odm ? 1 : 0, m.bolt]; const firing = (S.laserT && t - S.laserT < 3) || !!S.sweep || (t > T.run + 5 && t < T.broke - 1.6); m.b[13] = (firing ? 64 : 0) | (coreOpen && Math.sin(now * 20) > 0 ? 8 : 0); m.b[14] = S.fallT ? 0 : spd;
    try { animMad(m.o, m.u, m.b, now, -9500); } catch (e) { /* */ }
    if (!m.awake) m.u.eyes.forEach((E) => { E.m.material.color.setHex(0x0a1418); E.s.scale.setScalar(0.01); });
    if (S.hornBroke && m.u.hornRoot) { if (!S.brokenRoot) { const h = MP('hornL'), hv = new THREE.Vector3(h[0], h[2], h[1]); let best = null, bd = 1e9; m.u.hornRoot.forEach((r0) => { const w0 = new THREE.Vector3(); r0.getWorldPosition(w0); const dd = w0.distanceTo(hv); if (dd < bd) { bd = dd; best = r0; } }); S.brokenRoot = best; } if (S.brokenRoot) S.brokenRoot.visible = false; }
    if (S.hornBroke && !S.inside && Math.random() < 0.5) { const h = MP('hornL'); puff(h[0], h[1], h[2], { color: Math.random() < 0.4 ? 0xffa040 : 0x222222, add: false, op: 0.7, size: 60, life: 2.5, grow: 2, vz: 30 }); if (Math.random() < 0.2) fx('mfield', h[0], h[1], h[2], 120); }
    if (coreOpen && !S.fallT && Math.random() < 0.5) { const c = coreP(); puff(c[0], c[1], c[2], { color: 0x40c0ff, add: true, op: 0.9, size: 50, life: 0.6, grow: 1.5, vz: 20 }); }
    if (m.field && Math.random() < 0.5) { const c = madC(); fx('mfield', c[0], c[1], c[2], 1000); }
    if (S.fallT) { const k = (t - S.fallT); if (k < 6 && Math.random() < 0.6) { const p = mpt(G.rand(-0.5, 0.5), G.rand(0.1, 1), G.rand(-0.5, 0.5)); puff(p[0], p[1], p[2], { color: 0x1a1a1a, op: 0.8, size: 160, life: 6, grow: 2, vz: 30 }); } }
    // 봉인실
    if (S.base) { S.base.visible = S.inside === 2; if (S.inside === 2) baseTick(dt, t, now); }
    if (S.vault) { S.vault.visible = S.inside === 1; if (S.inside === 1) {
      S.chains.forEach((ch) => { if (ch.snap) { const k = t - ch.snap; ch.g.position.y = -k * k * 160; ch.g.visible = k < 4; } });
      S.seals.forEach((sl, i) => { if (S.sealBreak) { const k = t - S.sealBreak; sl.material.opacity = Math.max(0, 0.9 - k * 0.6) * (Math.random() < 0.6 ? 1 : 0.2); sl.scale.setScalar(1 + k * 0.2); } else { sl.material.opacity = 0.55 + Math.sin(t * 3 + i) * 0.3; if (sl.geometry.type === 'TorusGeometry') sl.rotation.z += dt * 0.2; } });
      if (S.vLight) S.vLight.intensity = S.sealBreak ? Math.max(0.2, 3 - (t - S.sealBreak)) : 2.5 + Math.sin(t * 5) * 0.5;
    } }
    // 파편 · 구멍
    S.rocks.forEach((r) => { if (!r.go) return; r.go += dt; r.o.visible = r.go < 7; r.v[2] -= 220 * dt; r.p = add3(r.p, r.v, dt); const g0 = ground(r.p[0], r.p[1]); if (r.p[2] < g0) { r.p[2] = g0; r.v = [0, 0, 0]; } r.o.position.set(r.p[0], r.p[2], r.p[1]); r.o.rotation.x += dt * 2; if (Math.random() < 0.15 && r.v[2] !== 0) puff(r.p[0], r.p[1], r.p[2], { color: 0x6a5a48, op: 0.6, size: 40, life: 2, grow: 2 }); });
    if (S.risen && t - S.risen < 6 && Math.random() < 0.9) { const a = Math.random() * 6.283, r0 = 400 + Math.random() * 400; puff(S.O.x + (mp[0] - S.O.x) + Math.cos(a) * r0, mp[1] + Math.sin(a) * r0, mp[2] + 10, { color: 0x7a6a56, op: 0.8, size: 200, life: 5, grow: 2, vz: 60 }); }
    // 지상군
    S.troops.forEach((tr, i) => {
      tr.o.visible = !S.inside && t > T.surface - 1 && t < T.rush + 4;
      if (S.laserT && !tr.dead) { const k = (t - S.laserT) / 3, sw = G.lerp(-260, 260, k); if (k > 0 && k < 1 && Math.abs(tr.s - sw) < 40) { tr.dead = t; fx('x', tr.p[0], tr.p[1], tr.p[2] + 3, 25); } }
      if (tr.dead) { tr.o.rotation.z = Math.min(1.5, (t - tr.dead) * 5); place(tr.o, tr.p[0], tr.p[1], tr.p[2]); return; }
      const cheer = t < T.surface + 3 ? Math.abs(Math.sin(t * 6 + tr.ph)) * 1.4 : 0, run = S.risen ? (t - S.risen) * 6 : 0;
      const fw = FW(); place(tr.o, tr.p[0] + fw[0] * run, tr.p[1] + fw[1] * run, tr.p[2] + cheer, S.risen ? S.O.yaw : S.O.yaw + Math.PI);
    });
    // 아이 레이저 쓸기 (지상군)
    if (S.laserT && t - S.laserT < 3) { const k = (t - S.laserT) / 3, sw = G.lerp(-260, 260, k), tg = rel(3180, sw, 2); for (const e of ['eyeL', 'eyeR']) { const ep = MP(e); fx('eyeb', ep[0], ep[1], ep[2], bstr([tg[0] + (e === 'eyeL' ? -20 : 20), tg[1], tg[2]]), 1); } if (Math.random() < 0.6) fx('x', tg[0], tg[1], tg[2], 30); }
    // 저거넛 메카: 사격 · 러쉬에 튕겨 나감
    S.jm.forEach((jm, i) => {
      jm.o.visible = !S.inside && t > T.burst && t < T.dog + 6;
      const front = madF(t) + d.L * 0.5;
      if (!jm.hitT && Math.abs(jm.s) < 640 && front > jm.f - 40 && t > T.rush) { jm.hitT = t; jm.vk = [Math.cos(S.O.yaw) * 260 - Math.sin(S.O.yaw) * Math.sign(jm.s || 1) * 380, Math.sin(S.O.yaw) * 260 + Math.cos(S.O.yaw) * Math.sign(jm.s || 1) * 380, 420]; fx('mhorn', jm.pos[0], jm.pos[1], jm.pos[2] + 40, 220); fx('jx', jm.pos[0], jm.pos[1], jm.pos[2] + 40, 140); }
      if (jm.hitT) { const k = t - jm.hitT; jm.pos = [jm.p0[0] + jm.vk[0] * k, jm.p0[1] + jm.vk[1] * k, Math.max(ground(jm.p0[0] + jm.vk[0] * k, jm.p0[1] + jm.vk[1] * k), jm.p0[2] + jm.vk[2] * k - 160 * k * k)]; jm.o.rotation.z = k * 3; jm.o.rotation.x = k * 2; if (!jm.boom && k > 1.2 && jm.pos[2] <= ground(jm.pos[0], jm.pos[1]) + 1) { jm.boom = 1; fx('jx', jm.pos[0], jm.pos[1], jm.pos[2], 160); } if (jm.boom) jm.o.visible = false; if (Math.random() < 0.5) puff(jm.pos[0], jm.pos[1], jm.pos[2] + 20, { color: 0x222222, op: 0.7, size: 40, life: 3, grow: 2, vz: 10 }); }
      place(jm.o, jm.pos[0], jm.pos[1], jm.pos[2] + (jm.hitT ? 0 : Math.max(0, Math.sin(t * 2 + i)) * 4), S.O.yaw + Math.PI);
      jm.b[13] = 512; jm.b[14] = 0; try { animMech(jm.o, jm.u, jm.b, now, -9550 - i, S.O.yaw + Math.PI); } catch (e) { /* */ }
    });
    // 함대
    for (const sh of S.fleet) { if (sh.fall) { sh.fall += dt; sh.o.position.y -= dt * 120 * (1 + sh.fall); sh.o.rotation.z += dt * 0.35; if (Math.random() < 0.4) puff(sh.o.position.x, sh.o.position.z, sh.o.position.y, { color: 0x222222, op: 0.75, size: 70, life: 4, grow: 2, vz: 5 }); if (sh.o.position.y < ground(sh.o.position.x, sh.o.position.z) - 80) sh.o.visible = false; } else if (sh.o.visible) sh.o.position.y = sh.z + Math.sin(t * 0.6 + sh.x) * 6; }
    S.carrier.o.visible = !S.inside && t > T.rush; S.carrier.o.position.y = S.carrier.p[2] + Math.sin(t * 0.5) * 4;
    // 전투기
    jetTick(dt, t, now);
    // 폭격기 · 특공대
    if (S.bomber.vis && t < T.odm + 10) { const p = S.bomber.path(t), p2 = S.bomber.path(t + 0.05); S.bomber.o.visible = true; place(S.bomber.o, p[0], p[1], p[2], Math.atan2(p2[1] - p[1], p2[0] - p[0])); } else S.bomber.o.visible = false;
    S.sold.forEach((s0) => { if (s0.dieAt && t > s0.dieAt) s0.alive = false; soldierTick(s0, t, now); });
    updPrj(dt);
    camScript(t);
    const p = S.camP, l = S.camL;
    // 언덕이 시야를 가리면 카메라를 올림
    if (!S.inside) for (let k = 0.08; k <= 0.8; k += 0.08) { const q = lerp3(p, l, k), need = (ground(q[0], q[1]) + 18 - l[2] * k) / (1 - k); if (p[2] < need) p[2] = need; }
    if (!S.camCur || S.cut || S.hard) { S.camCur = { p: p.slice(), l: l.slice() }; S.cut = false; }
    const kk = Math.min(1, dt * (S.inside ? 2 : 3)); S.camCur.p = lerp3(S.camCur.p, p, kk); S.camCur.l = lerp3(S.camCur.l, l, kk * 1.3);
    const cg = ground(S.camCur.p[0], S.camCur.p[1]) + 4; if (!S.inside && S.camCur.p[2] < cg) S.camCur.p[2] = cg;
    camera.position.set(S.camCur.p[0], S.camCur.p[2], S.camCur.p[1]); camera.up.set(0, 1, 0); camera.lookAt(S.camCur.l[0], S.camCur.l[2], S.camCur.l[1]);
    if (S.roll) { camera.rotateZ(S.roll); S.roll = 0; }
    toThree(m.x, m.y, m.gz, sun.target.position); sun.position.copy(sun.target.position).addScaledVector(sunDir, 3000);
  }
  function jetTick(dt, t, now) {
    const air = !S.inside && t > T.launch - 1;
    S.jets.forEach((j, i) => {
      j.o.visible = air && !(j.dead && t - j.dead > 6);
      if (!j.o.visible) return;
      if (j.dead) {
        const k = t - j.dead; j.fv[2] -= 200 * dt; j.fp = add3(j.fp, j.fv, dt); const g0 = ground(j.fp[0], j.fp[1]);
        if (j.fp[2] <= g0 + 2) { if (!j.crash) { j.crash = 1; fx('jx', j.fp[0], j.fp[1], g0, 90); } j.o.visible = false; return; }
        j.p = j.fp; place(j.o, j.fp[0], j.fp[1], j.fp[2]); j.o.rotation.set(k * 6, -j.yaw - k * 0.8, -0.6);
        puff(j.fp[0], j.fp[1], j.fp[2], { color: Math.random() < 0.3 ? 0xff8030 : 0x1a1a1a, add: false, op: 0.85, size: 26, life: 3, grow: 2, vz: 3 });
        return;
      }
      const p = jetPos(j, t), p2 = jetPos(j, t + 0.05), v = [(p2[0] - p[0]) / 0.05, (p2[1] - p[1]) / 0.05, (p2[2] - p[2]) / 0.05], sp = len3(v);
      const prevYaw = j.yaw; j.p = p; if (sp > 1) { j.v = nrm3(v); j.yaw = Math.atan2(v[1], v[0]); }
      const pitch = sp > 1 ? Math.atan2(v[2], Math.hypot(v[0], v[1])) : 0, yr = G.angNorm(j.yaw - prevYaw) / Math.max(dt, 1e-3);
      j.roll = G.lerp(j.roll, G.clamp(yr * 0.9, -1.3, 1.3), Math.min(1, dt * 4));
      let roll = j.roll;
      if (i === 0 && t > T.dog + 11.3 && t < T.dog + 13) roll += 6.283 * sm((t - T.dog - 11.3) / 1.7);
      if (i === 1 && t > T.run + 6 && t < T.run + 7.5) roll += 6.283 * sm((t - T.run - 6) / 1.5);
      place(j.o, p[0], p[1], p[2]); j.o.rotation.set(-roll, -j.yaw, pitch);
      j.spd = sp;
      if (sp > 60 && Math.random() < 0.45) { const tl = add3(p, j.v, -18); puff(tl[0], tl[1], tl[2], { color: 0xffffff, op: 0.55, size: 9, life: 1.4, grow: 2.2, vz: 0 }); }
      // 공격: 매드썬더를 향해 날 때 미사일 · 기관포
      if (S.dogOn && t < T.odm) {
        const c = madC(), toM = sub3(c, p), dM = len3(toM), dot = (toM[0] * j.v[0] + toM[1] * j.v[1] + toM[2] * j.v[2]) / dM;
        if (dot > 0.8 && dM < 3200 && dM > 700) {
          if ((j.gun = (j.gun || 0) - dt) <= 0) { j.gun = 0.07; const tg = mpt(G.rand(-0.3, 0.4), G.rand(0.4, 1), G.rand(-0.4, 0.4)); shoot('tracer', add3(p, j.v, 12), tg, dM / 1600, (q) => { if (Math.random() < 0.3) fx('x', q[0], q[1], q[2], 14); }); }
          if ((j.cd -= dt) <= 0) { j.cd = 1.6 + Math.random(); const field = !!S.m.field, tg = field ? lerp3(c, p, 1000 / dM) : mpt(G.rand(-0.3, 0.4), G.rand(0.4, 1.1), G.rand(-0.4, 0.4)); const bend = [G.rand(-80, 80), G.rand(-80, 80), G.rand(20, 120)];
            for (const sd of [-1, 1]) shoot('missile', add3(p, [-j.v[1] * sd * 6, j.v[0] * sd * 6, -3]), field ? tg : tg.map((q, n) => q + (n < 2 ? sd * 20 : 0)), dM / 900, (q) => { if (field) { const h = MP(Math.random() < 0.5 ? 'hornL' : 'hornR'); fx('mbolt', h[0], h[1], h[2], bstr(q), 0); fx('x', q[0], q[1], q[2], 45); } else hitFx(q, true); }, bend); }
        }
      }
    });
    // 대공 캐논 탄막
    if (S.dogOn && S.m.can && t < T.odm && !S.inside) {
      if ((S.flak = (S.flak || 0) - dt) <= 0) {
        S.flak = 0.09; const live = S.jets.filter((q) => !q.dead && q.o.visible); const j = live[Math.floor(Math.random() * live.length)];
        if (j) { const mz = MP(Math.random() < 0.5 ? 'canL' : 'canR'), lead = add3(j.p, j.v, (j.spd || 300) * 0.6), tg = [lead[0] + G.rand(-160, 160), lead[1] + G.rand(-160, 160), lead[2] + G.rand(-90, 90)]; shoot('flak', mz, tg, dist3(mz, tg) / 1700, flakFx); puff(mz[0], mz[1], mz[2], { color: 0xffc060, add: true, op: 1, size: 70, life: 0.25, grow: 1 }); }
      }
    }
    // 눈 레이저: 편대 쓸기
    if (S.sweep) { const k = (t - S.sweep.t0) / S.sweep.dur; if (k >= 1) S.sweep = null; else { const a = S.jets[S.sweep.a].p, b = S.jets[S.sweep.b].p, tg = lerp3(add3(a, [0, 0, -70]), add3(b, [0, 0, 30]), sm(k)); for (const e of ['eyeL', 'eyeR']) { const ep = MP(e); fx('eyeb', ep[0], ep[1], ep[2], bstr(add3(tg, [0, 0, e === 'eyeL' ? -8 : 8])), 1); } } }
    // 저공 침투 중 레이저 추적 (빗나감)
    if (t > T.run + 5 && t < T.broke - 1.6) { const j = S.jets[Math.floor(t * 0.7) % 4]; if (j && !j.dead) { const tg = add3(j.p, j.v, -60 - 90 * Math.abs(Math.sin(t * 1.3))); tg[2] = Math.max(ground(tg[0], tg[1]), tg[2] - 30); for (const e of ['eyeL', 'eyeR']) { const ep = MP(e); fx('eyeb', ep[0], ep[1], ep[2], bstr(tg), 1); } if (Math.random() < 0.5) fx('x', tg[0], tg[1], tg[2], 30); } }
    if (t > T.run + 3 && t < T.broke && (S.flak2 = (S.flak2 || 0) - dt) <= 0) { S.flak2 = 0.12; const j = S.jets[Math.floor(Math.random() * 4)], mz = MP(Math.random() < 0.5 ? 'canL' : 'canR'), tg = add3(add3(j.p, j.v, 200 + Math.random() * 300), [G.rand(-150, 150), G.rand(-150, 150), G.rand(30, 200)]); shoot('flak', mz, tg, dist3(mz, tg) / 1700, flakFx); }
  }
  // ---------------------------------------------------------------- 카메라
  let lastShot = '';
  function shot(id, p, l, hard) { S.camP = p; S.camL = l; S.hard = !!hard; if (id !== lastShot) { lastShot = id; S.cut = true; } }
  function over(pos, back, up, side, lookAt) { const dir = nrm3(sub3(lookAt, pos)), sx = -dir[1], sy = dir[0]; return [pos[0] - dir[0] * back + sx * side, pos[1] - dir[1] * back + sy * side, pos[2] + up]; }
  // 전투기 추적: 뒤 back · 위 up · 옆 side
  function chase(j, back, up, side, look) { const v = j.v, rt = nrm3([-v[1], v[0], 0]), p = j.p; return { p: [p[0] - v[0] * back + rt[0] * side, p[1] - v[1] * back + rt[1] * side, p[2] - v[2] * back + up], l: look || add3(p, v, 400) }; }
  // 조종석 시점: 기수 쪽 캐노피 위
  function cockpit(j) { return [j.p[0] + j.v[0] * 16, j.p[1] + j.v[1] * 16, j.p[2] + j.v[2] * 16 + 5.5]; }
  function camScript(t) {
    if (S.inside === 2) { baseCam(t); return; }
    const d = MD(), m = S.m, head = MP('head'), fw = FW(), rt = [-fw[1], fw[0], 0];
    if (t < T.saurer) { shot('0', rel(2400, 900, 300), [S.sa.x, S.sa.y, S.sa.z + 400]); return; }
    if (t < T.blast) { const sh = S.old[1], sp = [sh.o.position.x, sh.o.position.z, sh.o.position.y], tg = spt(0, 0.5, 0); const k = (t - T.saurer) / 6.5; shot('a', over(sp, 220 - 60 * k, 50, 140, tg), tg); return; }
    if (t < T.vault) { const tr = rel(3200, -300, 6); shot('b', [tr[0], tr[1], tr[2] + 30 + (t - T.blast) * 6], [S.sa.x, S.sa.y, S.sa.z + 500]); return; }
    if (t < T.surface) {
      const k = t - T.vault, hd = MP('head');
      if (k < 6) { const a = S.O.yaw + 0.9 - k * 0.06; shot('v0', [m.x + Math.cos(a) * 1500, m.y + Math.sin(a) * 1500, VZ + 420 - k * 25], [m.x, m.y, VZ + 250]); return; }
      if (k < 10) { const c = S.chains[2 + (Math.floor(t * 0.5)) % 4], q = lerp3(c.a, c.b, 0.15), ou = nrm3([c.a[0] - m.x, c.a[1] - m.y, 0]); shot('v1', [q[0] + ou[0] * 250 - ou[1] * 200, q[1] + ou[1] * 250 + ou[0] * 200, q[2] + 60], lerp3(c.a, c.b, 0.75)); return; }
      if (k < 12.5) { const e = MP('eyeL'); shot('v2', [e[0] + fw[0] * 380 - rt[0] * 520, e[1] + fw[1] * 380 - rt[1] * 520, e[2] + 170], e); return; }
      shot('v3', [hd[0] + fw[0] * 1500 + rt[0] * 500, hd[1] + fw[1] * 1500 + rt[1] * 500, VZ + 140], [m.x, m.y, VZ + 300]); return;
    }
    if (t < T.burst) { const tr = S.troops[14].p; shot('c', [tr[0] + fw[0] * 18 + rt[0] * 6, tr[1] + fw[1] * 18 + rt[1] * 6, tr[2] + 5], [S.sa.x, S.sa.y, tr[2] + 30]); return; }
    if (t < T.laser) { const tr = S.troops[20].p, k = t - T.burst; shot('d', [tr[0] + fw[0] * 260 + rt[0] * 200, tr[1] + fw[1] * 260 + rt[1] * 200, tr[2] + 130 + k * 12], [m.x, m.y, m.gz + d.H * 0.5]); return; }
    if (t < T.rush) { const tr = S.troops[3].p; shot('e', [tr[0] + fw[0] * 60 - rt[0] * 220, tr[1] + fw[1] * 60 - rt[1] * 220, tr[2] + 14], lerp3([tr[0], tr[1], tr[2] + 10], head, 0.5)); return; }
    if (t < T.launch) {
      const k = t - T.rush;
      if (k < 3) { const jm = S.jm[3]; shot('f0', over(jm.pos, 90, 50, -70, head), lerp3(jm.pos, head, 0.6)); return; }
      if (k < 9) { const h = MP('horn'), c = [h[0] + fw[0] * 700 - rt[0] * 750, h[1] + fw[1] * 700 - rt[1] * 750, m.gz + 120]; shot('f1', c, lerp3(h, [m.x, m.y, m.gz + 200], 0.35), true); return; }
      const c = [m.x + rt[0] * 1700 - fw[0] * 200, m.y + rt[1] * 1700 - fw[1] * 200, m.gz + 160]; shot('f2', c, [m.x + fw[0] * 300, m.y + fw[1] * 300, m.gz + d.H * 0.5], true); return;
    }
    if (t < T.dog) {
      const k = t - T.launch, cp = S.carrier.p, cyaw = S.carrier.yaw, cf = [Math.cos(cyaw), Math.sin(cyaw)];
      if (k < 5.5) { shot('g0', [cp[0] - cf[0] * 420 + cf[1] * 160, cp[1] - cf[1] * 420 - cf[0] * 160, cp[2] + 160], [cp[0] + cf[0] * 300, cp[1] + cf[1] * 300, cp[2] + 40]); return; }
      const j0 = S.jets[0], c = chase(j0, 110, 24, 40), lk = lerp3(add3(j0.p, j0.v, 300), madC(), 0.25); shot('g1', c.p, lk, true); return;
    }
    if (t < T.fleet) {
      const k = t - T.dog, j0 = S.jets[0];
      if (k < 4) { shot('h0', over(j0.p, 65, 14, 20, madC()), madC(), true); return; }
      if (k < 7.5) { const c0 = madC(); shot('h1', [c0[0] - fw[0] * 1400 + rt[0] * 900, c0[1] - fw[1] * 1400 + rt[1] * 900, m.gz + 140], [c0[0], c0[1], c0[2] + 500]); return; }
      if (k < 9.5) { const j = S.jets[5], c = chase(j, 90, 30, -40); shot('h2', c.p, j.p, true); return; }
      if (k < 11) { const c0 = MP('canL'); shot('h3', [c0[0] - fw[0] * 240 + rt[0] * 160, c0[1] - fw[1] * 240 + rt[1] * 160, c0[2] + 120], add3(c0, [fw[0] * 400, fw[1] * 400, 900])); return; }
      if (k < 14.5) { const hd = MP('head'); shot('h4', over(j0.p, 55, 8, 30, hd), hd, true); return; }
      if (k < 16.5) { const j = S.jets[7]; const c = chase(j, 120, 40, 60); shot('h5', c.p, j.p, true); return; }
      if (k < 19.5) { const j = S.jets[11], hd = MP('head'); shot('h6', [hd[0] + fw[0] * 1000 - rt[0] * 800, hd[1] + fw[1] * 1000 - rt[1] * 800, hd[2] + 320], lerp3(hd, j.p, 0.4)); return; }
      shot('h7', cockpit(j0), add3(j0.p, j0.v, 900), true); return;
    }
    if (t < T.dhorn) { const k = t - T.fleet, sh = S.fleet[4].o.position, sp = [sh.x, sh.z, sh.y], f0 = mpt(0.6, 0.5, 0); if (k < 4) { shot('i0', over(sp, 300, 60, 150, f0), f0); return; } const c0 = mpt(0.4, 0.5, 0); shot('i1', [c0[0] + rt[0] * 1500 + fw[0] * 700, c0[1] + rt[1] * 1500 + fw[1] * 700, m.gz + 250], c0); return; }
    if (t < T.field) { const tp = [S.titan.x, S.titan.y, S.titan.z]; if (t < T.dhorn + 1.2) { const hp = MP('horn'); shot('j0', [hp[0] + fw[0] * 600 + rt[0] * 500, hp[1] + fw[1] * 600 + rt[1] * 500, hp[2] + 120], hp); return; } shot('j1', [tp[0] - fw[0] * 1400 + rt[0] * 1700, tp[1] - fw[1] * 1400 + rt[1] * 1700, tp[2] + 250], [tp[0], tp[1], tp[2] - 150]); return; }
    if (t < T.plan) { const j = S.jets.find((q, n) => n > 1 && !q.dead) || S.jets[0]; const k = t - T.field; if (k < 4) { shot('k0', over(j.p, 80, 20, 30, madC()), madC(), true); return; } const c0 = madC(); shot('k1', [c0[0] + rt[0] * 1700 - fw[0] * 600, c0[1] + rt[1] * 1700 - fw[1] * 600, m.gz + 300], [c0[0], c0[1], c0[2] + 100]); return; }
    if (t < T.run) { shot('l', [S.C[0], S.C[1], S.C[2] + 2000], S.C); return; }
    if (t < T.broke + 3) {
      const k = t - T.run, j0 = S.jets[0], j1 = S.jets[1];
      if (k < 4) { const c = chase(j0, 55, 10, -26); shot('m0', c.p, add3(j0.p, j0.v, 500), true); return; }
      if (k < 6) { const p = j0.p, rtj = [-j0.v[1], j0.v[0], 0]; shot('m1', add3(add3(p, j0.v, 600), rtj, 90), p, false); S.hard = false; return; }
      if (k < 8) { const c = chase(j1, 50, 12, 30); shot('m2', c.p, add3(j1.p, j1.v, 400), true); return; }
      if (k < 10.5) { shot('m3', cockpit(j0), madC(), true); return; }
      if (k < 12.5) { const c = chase(j0, 45, 12, 20, MP('hornL')); shot('m4', c.p, c.l, true); return; }
      const h = MP('hornL'); shot('m5', [h[0] + fw[0] * 1900 - rt[0] * 1500, h[1] + fw[1] * 1900 - rt[1] * 1500, h[2] + 350], [m.x, m.y, m.gz + d.H * 0.5]); return;
    }
    if (t < T.odm) { const hd = MP('head'); shot('n', [hd[0] + fw[0] * 900 + rt[0] * 300, hd[1] + fw[1] * 900 + rt[1] * 300, m.gz + 60], [hd[0], hd[1], hd[2] + 80]); return; }
    if (t < T.final) {
      const k = t - T.odm, s0 = S.sold[0], c0 = coreP();
      if (k < 3.4) { const bp = S.bomber.path(t); shot('o0', [bp[0] - fw[0] * 260 + rt[0] * 120, bp[1] - fw[1] * 260 + rt[1] * 120, bp[2] + 70], [m.x, m.y, m.gz + d.H]); return; }
      if (k < 5.4) { const p = s0.pos; shot('o1', [p[0] + rt[0] * 160 - fw[0] * 60, p[1] + rt[1] * 160 - fw[1] * 60, p[2] + 70], p, true); return; }
      if (k < 8) { const p = S.sold[2].pos; shot('o2', [p[0] - rt[0] * 220 + fw[0] * 120, p[1] - rt[1] * 220 + fw[1] * 120, p[2] + 90], lerp3(p, c0, 0.4)); return; }
      if (k < 9.4) { shot('o3', [c0[0] - fw[0] * 260 + rt[0] * 300, c0[1] - fw[1] * 260 + rt[1] * 300, c0[2] + 200], c0); return; }
      if (t < T.hatch) { shot('o4', [c0[0] - fw[0] * 900 + rt[0] * 900, c0[1] - fw[1] * 900 + rt[1] * 900, c0[2] + 300], c0); return; }
      if (t < T.base) { const hp = MP('hatch'); shot('o5', [hp[0] - fw[0] * 520 + rt[0] * 380, hp[1] - fw[1] * 520 + rt[1] * 380, hp[2] + 160], hp); return; }
      const hp = MP('hatch'), c1 = mpt(0, 0.5, 0); shot('o6', [c1[0] - fw[0] * 2000 + rt[0] * 1800, c1[1] - fw[1] * 2000 + rt[1] * 1800, m.gz + 600], lerp3(c1, hp, 0.5)); return;
    }
    if (t < T.hero) { const h = MP('horn'); shot('p0', [h[0] + fw[0] * 1100 + rt[0] * 160, h[1] + fw[1] * 1100 + rt[1] * 160, m.gz + 50], [m.x, m.y, m.gz + d.H * 0.45], true); return; }
    if (t < T.fire + 0.9) { const j0 = S.jets[0]; if (t < T.hero + 3) { shot('q0', over(j0.p, 120, 30, 40, coreP()), coreP(), true); return; } shot('q1', cockpit(j0), coreP(), true); return; }
    if (t < T.end) { const c0 = mpt(0, 0.5, 0); if (t < T.fall) { shot('r0', [c0[0] + rt[0] * 2600 - fw[0] * 900, c0[1] + rt[1] * 2600 - fw[1] * 900, m.gz + 420], c0, true); return; } shot('r1', [c0[0] + rt[0] * 4200 + fw[0] * 2200, c0[1] + rt[1] * 4200 + fw[1] * 2200, m.gz + 1100], [c0[0], c0[1], c0[2] + 300]); return; }
    const E = rel(S.fC + 2600, 0, 0), j0 = S.jets[0]; shot('s', [E[0] - fw[0] * 600, E[1] - fw[1] * 600, E[2] + 640], j0.p);
  }
  function after() {
    if (!S) return;
    if (S.inside === 2) { scene.fog.color.setHex(0x050d14); scene.fog.near = 300; scene.fog.far = 2600; scene.background = scene.fog.color; sky.visible = false; stars.visible = false; }
    else if (S.inside) { scene.fog.color.setHex(0x140d09); scene.fog.near = 400; scene.fog.far = 4200; scene.background = scene.fog.color; sky.visible = false; stars.visible = false; }
    else if (S.t > T.end - 1) { scene.fog.color.lerp(new THREE.Color(0xe0a070), 0.03); }
  }
  let speed = 1;
  return { start, stop, tick: (dt, now) => tick(dt * speed, now), after, active: () => !!S, _t: () => (S ? S.t : -1), _speed: (k) => (speed = k), _S: () => S, _site: pickSite };
})();
G.CineM = CineM;
// ============================================================ 시네마틱 III: 멸망의 쌍두 — 두 고대병기 vs 연합군 모선
const CineD = (() => {
  const sm = (t) => { t = G.clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const add3 = (a, b, k) => [a[0] + b[0] * (k === undefined ? 1 : k), a[1] + b[1] * (k === undefined ? 1 : k), a[2] + b[2] * (k === undefined ? 1 : k)];
  const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len3 = (a) => Math.hypot(a[0], a[1], a[2]) || 1;
  const nrm3 = (a) => { const l = len3(a); return [a[0] / l, a[1] / l, a[2] / l]; };
  const dist3 = (a, b) => len3(sub3(a, b));
  const fx = (k, x, y, z, r, yaw) => { try { onFx([k, x, y, z, r || 0, yaw || 0]); } catch (e) { /* */ } };
  const bstr = (e) => e[0].toFixed(1) + ',' + e[1].toFixed(1) + ',' + e[2].toFixed(1);
  let S = null;
  const ground = (x, y) => Math.max(W().surface(x, y), 0);
  function place(o, x, y, z, yaw) { o.position.set(x, z, y); if (yaw !== undefined) o.rotation.y = -yaw; }
  function addObj(o) { scene.add(o); S.objs.push(o); return o; }
  function cap(txt, sub) { const el = document.getElementById('cine-cap'); if (!el) return; el.innerHTML = txt ? '<b>' + txt + '</b>' + (sub ? '<br><small>' + sub + '</small>' : '') : ''; el.style.opacity = txt ? 1 : 0; }
  function title(txt, sub) { const el = document.getElementById('cine-title'); if (!el) return; el.innerHTML = txt ? txt + (sub ? '<br><small>' + sub + '</small>' : '') : ''; el.style.opacity = txt ? 1 : 0; }
  function black(on) { const el = document.getElementById('cine-black'); if (el) el.style.opacity = on ? 1 : 0; }
  function flashW(o) { const el = document.getElementById('cine-black'); if (!el) return; el.style.background = '#fff'; el.style.opacity = o; setTimeout(() => { el.style.opacity = 0; setTimeout(() => (el.style.background = '#000'), 700); }, 120); }
  const MD = () => G.VEHICLES.mthunder, SD = () => G.VEHICLES.dsaurer, ND = () => G.VEHICLES.dstinger, OD = () => G.VEHICLES.mothership;
  // 기준 좌표: 두 고대병기 사이 O, 도시(연합군) 방향 yaw (앞 f · 옆 s · 지면 위 h)
  function rel(f, s, h) { const O = S.O, c = Math.cos(O.yaw), s0 = Math.sin(O.yaw), x = O.x + c * f - s0 * s, y = O.y + s0 * f + c * s; return [x, y, ground(x, y) + h]; }
  const FW = () => [Math.cos(S.O.yaw), Math.sin(S.O.yaw), 0], RT = () => [-Math.sin(S.O.yaw), Math.cos(S.O.yaw), 0];
  // 데스사우러 · 매드썬더 부위
  function spt(f, h, s) { const d = SD(), sa = S.sa, c = Math.cos(sa.yaw), s0 = Math.sin(sa.yaw), ax = d.L * f, ay = d.W * (s || 0); return [sa.x + c * ax - s0 * ay, sa.y + s0 * ax + c * ay, sa.z - (sa.sink || 0) + d.H * h]; }
  const SP = (part) => { const sa = S.sa, p = G.saurerPt({ x: sa.x, y: sa.y, z: sa.z - (sa.sink || 0), yaw: sa.yaw }, SD(), part); return [p.x, p.y, p.z]; };
  function mpt(f, h, s) { const d = MD(), m = S.m, c = Math.cos(m.yaw), s0 = Math.sin(m.yaw), ax = d.L * f, ay = d.W * (s || 0); return [m.x + c * ax - s0 * ay, m.y + s0 * ax + c * ay, m.z + d.H * h]; }
  const MP = (part) => { const p = G.madPt(S.m, MD(), part); return [p.x, p.y, p.z]; };
  const madC = () => mpt(0, 0.55, 0);
  // 매드썬더 모델 로컬 → 게임 좌표 (점프 중 기울기 포함)
  function mloc(f, h, s) { const d = MD(), v = new THREE.Vector3(d.L * f, d.H * h, d.W * (s || 0)); S.m.o.updateMatrixWorld(true); S.m.o.localToWorld(v); return [v.x, v.z, v.y]; }
  // ---------------------------------------------------------------- 탄
  const sprite = (color, size, op) => { const s0 = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op || 1, fog: false })); s0.scale.setScalar(size); return s0; };
  const tube = (r0, r1, L, color, op) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, L, 6, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.rotation.x = Math.PI / 2; m.position.z = -L / 2; return m; };
  function mkBolt(kind) {
    const g = new THREE.Group();
    if (kind === 'energy') { g.add(sprite(0x9ff0ff, 30)); g.add(sprite(0xffffff, 10)); g.add(tube(3, 0.3, 110, 0x60d0ff, 0.8)); }
    else if (kind === 'big') { g.add(sprite(0x9ff0ff, 140)); g.add(sprite(0xffffff, 50)); g.add(tube(16, 2, 500, 0x60d0ff, 0.9)); }
    else if (kind === 'jugg') { g.add(new THREE.Mesh(new THREE.SphereGeometry(14, 16, 10), new THREE.MeshBasicMaterial({ color: 0xff4020, fog: false }))); g.add(sprite(0xff2010, 110)); g.add(sprite(0xffc0a0, 40)); }
    else if (kind === 'mjugg') { g.add(new THREE.Mesh(new THREE.SphereGeometry(40, 16, 10), new THREE.MeshBasicMaterial({ color: 0xff4020, fog: false }))); g.add(sprite(0xff2010, 320)); g.add(sprite(0xffc0a0, 120)); }
    else if (kind === 'missile') { const m = mkProj(3); m.scale.setScalar(9); g.add(m); g.add(sprite(0xffb050, 18)); }
    else if (kind === 'tracer') { g.add(tube(0.8, 0.8, 60, 0xfff0a0, 0.95)); g.add(sprite(0xffe080, 6)); }
    else if (kind === 'sting') { const m = mkProj(12); m.scale.setScalar(3); g.add(m); g.add(sprite(0xff40c0, 60)); g.add(sprite(0xffffff, 18)); g.add(tube(6, 0.5, 220, 0xff40c0, 0.8)); }
    return g;
  }
  function shoot(kind, a, b, dur, hit, bend) { const o = mkBolt(kind); scene.add(o); S.prj.push({ o, kind, a, b, t: 0, dur, hit, bend, last: a.slice() }); }
  function updPrj(dt) {
    for (let i = S.prj.length - 1; i >= 0; i--) {
      const p = S.prj[i]; p.t += dt; const k = Math.min(1, p.t / p.dur), tgt = typeof p.b === 'function' ? p.b() : p.b;
      let q = lerp3(p.a, tgt, k); if (p.bend) q = add3(q, p.bend, Math.sin(Math.PI * k));
      p.o.position.set(q[0], q[2], q[1]); const dv = sub3(q, p.last); if (len3(dv) > 0.01) p.o.lookAt(q[0] + dv[0], q[2] + dv[2], q[1] + dv[1]); p.last = q;
      if (p.kind === 'missile' && Math.random() < 0.9) puff(q[0], q[1], q[2], { color: 0xe8e8e8, op: 0.75, size: 16, life: 2.2, grow: 2, vz: 2 });
      if ((p.kind === 'jugg' || p.kind === 'mjugg') && Math.random() < 0.8) puff(q[0], q[1], q[2], { color: 0xff3010, add: true, op: 0.9, size: p.kind === 'mjugg' ? 120 : 40, life: 0.8, grow: 1.5, vz: 0 });
      if (p.kind === 'sting' && Math.random() < 0.8) puff(q[0], q[1], q[2], { color: 0xff40c0, add: true, op: 0.8, size: 30, life: 0.6, grow: 1.5, vz: 0 });
      if (k >= 1) { scene.remove(p.o); S.prj.splice(i, 1); if (p.hit) p.hit(q); }
    }
  }
  // 고정 광선 (모선 주포)
  function setBeam(m, a, b, r) { const A = toThree(a[0], a[1], a[2]), B = toThree(b[0], b[1], b[2]), len = A.distanceTo(B) || 1; m.position.copy(A).add(B).multiplyScalar(0.5); m.scale.set(r, len, r); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); }
  const beamMat = (color, op) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  // ---------------------------------------------------------------- 시간표
  const JD = 8; // 점프 체공 시간
  const T = { rise: 4, roar: 15, allies: 21, fleet: 25, mother: 32, battle: 45, cannon: 50, summon: 58, sting: 65, counter: 76, rush: 84, jump: 92, land: 100, charge: 105, fire: 112, fireB: 118.5, dust: 125, end: 134, done: 148 };
  // ---------------------------------------------------------------- 모선 (반으로 잘리는 두 조각: 클리핑 평면)
  function mkHalf(sign) {
    const o = mkMothership(0), u0 = o.userData;
    if (u0 && u0.inner) { o.remove(u0.inner); try { disposeObj(u0.inner); } catch (e) { /* */ } }
    const plane = new THREE.Plane(new THREE.Vector3(sign, 0, 0), 0);
    const cl = (mt) => { const c = mt.clone(); c.clippingPlanes = [plane]; c.side = THREE.DoubleSide; return c; };
    o.traverse((q) => { if (q.isSprite) q.visible = false; else if (q.isMesh && q.material) q.material = Array.isArray(q.material) ? q.material.map(cl) : cl(q.material); });
    const piv = new THREE.Group(); piv.add(o); addObj(piv); piv.visible = false;
    return { piv, o, plane, sign, c: 0, ang: 0, roll: 0, gap: 0, dz: 0 };
  }
  const _v = new THREE.Vector3(), _n = new THREE.Vector3();
  function updHalf(h) {
    const ms = S.ms; place(h.piv, ms.x, ms.y, ms.z + h.dz, ms.yaw);
    h.o.position.set(h.sign * h.gap, 0, 0); h.o.rotation.set(h.roll, 0, h.sign * h.ang);
    h.piv.updateMatrixWorld(true);
    _n.set(h.sign, 0, 0).transformDirection(h.o.matrixWorld); _v.set(h.sign * h.c, 0, 0).applyMatrix4(h.o.matrixWorld);
    h.plane.setFromNormalAndCoplanarPoint(_n, _v);
  }
  function hw(h, lx, ly, lz) { const v = new THREE.Vector3(lx, ly, lz); h.o.localToWorld(v); return [v.x, v.z, v.y]; }
  // 선체 폭 (로컬 x 위치에서 대략)
  const hullW = (x) => OD().W * 0.45 * Math.max(0.15, 1 - Math.max(0, x / (OD().L * 0.5)) * 0.85);
  // ---------------------------------------------------------------- 매드썬더 경로
  function madPose(t) {
    const A = S.mA, B = S.mB;
    if (t < T.rush) return { p: A.slice(), yaw: S.O.yaw, pitch: 0, spd: 0 };
    if (t < T.jump) { const u = (t - T.rush) / (T.jump - T.rush), e = u * u; return { p: lerp3(A, B, e), yaw: Math.atan2(B[1] - A[1], B[0] - A[0]), pitch: 0, spd: 2 * u * dist3(A, B) / (T.jump - T.rush) }; }
    if (t < T.land) {
      const u = (t - T.jump) / JD, h = lerp3(B, S.mL, u), g0 = ground(h[0], h[1]);
      const z = G.lerp(B[2], S.mL[2], u) + S.jH * 4 * u * (1 - u);
      const vz = S.jH * 4 * (1 - 2 * u) / JD, vh = dist3([B[0], B[1], 0], [S.mL[0], S.mL[1], 0]) / JD;
      return { p: [h[0], h[1], Math.max(g0, z)], yaw: S.O.yaw, pitch: G.clamp(Math.atan2(vz, vh), -0.75, 0.95), spd: 0, air: 1 };
    }
    return { p: S.mL.slice(), yaw: S.O.yaw + Math.PI * sm((t - T.land - 3) / 6), pitch: 0, spd: t > T.land + 3 && t < T.land + 9 ? 15 : 0 };
  }
  // ---------------------------------------------------------------- 전투기
  function mkJet(vt, i) {
    const o = mkVehicle(vt, i % 6, 0); o.rotation.order = 'YZX'; o.scale.setScalar(2.6); addObj(o); o.visible = false;
    const L = G.VEHICLES[vt].L || 15;
    for (const sd of [-0.7, 0.7]) { const ab = sprite(0xffa040, 5); ab.position.set(-L * 0.52, 0.2, sd); o.add(ab); const ab2 = sprite(0x80c0ff, 2.4); ab2.position.set(-L * 0.5, 0.2, sd); o.add(ab2); }
    return { o, vt, i, p: [0, 0, 0], v: [1, 0, 0], yaw: 0, roll: 0, dead: 0, cd: Math.random() * 2, R: 2300 + (i % 4) * 260, w: 6.283 / (34 + (i % 3) * 4), ph: i * 0.45, dz: (i % 5) * 90 };
  }
  function jetPos(j, t) { const th = t * j.w + j.ph, C0 = S.JC, fw = FW(), rt = RT(), x = Math.cos(th) * j.R, y = Math.sin(th) * Math.cos(th) * j.R * 1.3; return [C0[0] + fw[0] * x + rt[0] * y, C0[1] + fw[1] * x + rt[1] * y, C0[2] + j.dz + Math.sin(th * 2) * 140]; }
  function killJet(j) { if (j.dead) return; j.dead = S.t; j.fv = j.v.map((q) => q * (j.spd || 300)); j.fp = j.p.slice(); fx('x', j.p[0], j.p[1], j.p[2], 55); }
  // ---------------------------------------------------------------- 지상군 · 함대
  function boomShip(sh, big) { if (!sh || sh.dead) return; sh.dead = true; const p = sh.o.position; fx(big ? 'jx' : 'x', p.x, p.z, p.y, big ? 260 : 90); for (let i = 0; i < 10; i++) setTimeout(() => { if (S) fx('x', p.x + G.rand(-150, 150), p.z + G.rand(-150, 150), p.y + G.rand(-60, 60), 60); }, i * 110); sh.fall = 0.01; }
  function killUnit(g, push) {
    if (g.dead) return; g.dead = S.t;
    if (push) { g.kT = S.t; g.p0 = g.pos.slice(); g.vk = push; fx('mhorn', g.pos[0], g.pos[1], g.pos[2] + 40, 220); }
    else { fx('jx', g.pos[0], g.pos[1], g.pos[2] + 30, g.mech ? 140 : 80); S.burn.push({ p: g.pos.slice(), until: S.t + 12 }); }
  }
  // ---------------------------------------------------------------- 시작
  function start() {
    if (S) return;
    if (G.Cine && G.Cine.active()) G.Cine.stop();
    if (G.CineM && G.CineM.active()) G.CineM.stop();
    const site = G.CineM._site();
    S = { t: 0, objs: [], prj: [], fleet: [], jets: [], gu: [], st: [], burn: [], rocks: [], camCur: null };
    S.O = { x: site.sx, y: site.sy, yaw: site.yaw };
    renderer.localClippingEnabled = true;
    const fw = FW();
    // 데스사우러 · 매드썬더 (반쯤 묻힌 채로 시작)
    const so = mkSaurer(0); addObj(so); const sp = rel(-150, -1000, 0);
    S.sa = { o: so, u: so.userData, x: sp[0], y: sp[1], z: sp[2], yaw: site.yaw, b: new Array(19).fill(0), sink: SD().H * 0.9, tilt: 0.25, cpc: 0, eye: 0 }; S.sa.b[2] = 'dsaurer';
    const mo = mkMad(1); addObj(mo);
    S.mA = rel(150, 1000, 0); S.mB = rel(3000, 120, 0); S.mL = rel(6000, 0, 0); S.jH = 2500;
    S.m = { o: mo, u: mo.userData, x: S.mA[0], y: S.mA[1], z: S.mA[2] - MD().H * 1.2, gz: S.mA[2], yaw: site.yaw, b: new Array(19).fill(0), rpm: 0, rush: 0, horn: 0, field: 0, bolt: 0, awake: 0 }; S.m.b[2] = 'mthunder';
    // 모선 (세로로 가로질러 하늘을 덮는다)
    const mc = rel(4000, 0, 1500); S.ms = { x: mc[0], y: mc[1], z: mc[2] + 5200, z0: mc[2], yaw: site.yaw + Math.PI / 2 };
    S.hA = mkHalf(1); S.hB = mkHalf(-1);
    const cm = beamMat(0x7fd8ff, 0.75), cw = beamMat(0xffffff, 1);
    S.cg = addObj(new THREE.Mesh(beamGeo, cm)); S.cc = addObj(new THREE.Mesh(beamGeo, cw)); S.cg.visible = S.cc.visible = false;
    // 지상군: 저거넛 메카 8 · 반중력 전차 14
    for (let i = 0; i < 8; i++) { const o = mkVehicle('juggmech', i % 6, 0); o.scale.setScalar(2.4); addObj(o); const f = 3300 + (i % 2) * 420, s = (i - 3.5) * 560; const p = rel(f, s, 0); S.gu.push({ o, u: o.userData, mech: true, pos: p, f, s, b: Object.assign(new Array(19).fill(0), { 2: 'juggmech' }), cd: Math.random() * 3 }); }
    for (let i = 0; i < 14; i++) { const o = mkVehicle('gravtank', i % 6, 0); o.scale.setScalar(2.2); addObj(o); const f = 2500 + (i % 2) * 260 + G.rand(-40, 40), s = (i - 6.5) * 330; const p = rel(f, s, 12); S.gu.push({ o, u: o.userData, mech: false, pos: p, f, s, cd: Math.random() * 3 }); }
    S.gu.forEach((g) => { g.o.visible = false; place(g.o, g.pos[0], g.pos[1], g.pos[2], site.yaw + Math.PI); });
    // 함대
    const types = ['titan', 'titan', 'gravcruiser', 'gravcruiser', 'gravcruiser', 'gravcruiser', 'gravdestroyer', 'gravdestroyer', 'gravdestroyer', 'gravdestroyer', 'gravdestroyer', 'gravdestroyer', 'gravfrigate', 'gravfrigate'];
    types.forEach((vt, i) => { const row = i % 2, side = (Math.floor(i / 2) - 3) * 900 + row * 350, p = rel(7600 + row * 800 + Math.abs(side) * 0.12, side, 1000 + row * 300 + (i % 3) * 90); const o = mkVehicle(vt, i % 6, 0); addObj(o); place(o, p[0], p[1], p[2], site.yaw + Math.PI); o.visible = false; S.fleet.push({ o, vt, big: vt === 'titan', x: p[0], y: p[1], z: p[2], cd: 1 + Math.random() * 2 }); });
    // 전투기 14
    S.JC = rel(2600, 0, 650);
    for (let i = 0; i < 14; i++) S.jets.push(mkJet(i % 3 === 2 ? 'stealth' : 'jet4', i));
    // 데스스팅거 18 (암흑 포탈에서)
    for (let i = 0; i < 18; i++) {
      const o = mkStinger(1); addObj(o); o.visible = false;
      const row = i % 3, col = Math.floor(i / 3), f = 900 + row * 420 + G.rand(-60, 60), s = -2700 + col * 1000 + (row % 2) * 300 + G.rand(-80, 80), p = rel(f, s, 0);
      S.st.push({ o, u: o.userData, x: p[0], y: p[1], gz: p[2], yaw: site.yaw, t0: T.summon + 1 + i * 0.32, b: Object.assign(new Array(19).fill(0), { 2: 'dstinger' }), cd: 1 + Math.random() * 3, tg: null, spd: 0 });
    }
    const rkm = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 1 });
    for (let i = 0; i < 50; i++) { const r0 = new THREE.Mesh(new THREE.DodecahedronGeometry(20 + Math.random() * 50, 0), rkm); addObj(r0); r0.visible = false; const c0 = i % 2 ? S.mA : [S.sa.x, S.sa.y, S.sa.z], a = Math.random() * 6.283, rr = Math.random() * 600; S.rocks.push({ o: r0, p: [c0[0] + Math.cos(a) * rr, c0[1] + Math.sin(a) * rr, c0[2]], v: [Math.cos(a) * G.rand(40, 200), Math.sin(a) * G.rand(40, 200), G.rand(200, 520)], go: 0 }); }
    // 점프: 뿔이 선체 하부에 닿는 순간 · 상부로 빠져나오는 순간
    const bel = S.ms.z0 - 330, top = S.ms.z0 + 320;
    for (let u = 0; u < 0.5; u += 0.002) { const z = G.lerp(S.mB[2], S.mL[2], u) + S.jH * 4 * u * (1 - u), vz = S.jH * 4 * (1 - 2 * u) / JD, pit = G.clamp(Math.atan2(vz, 3000 / JD), -0.75, 0.95), tip = z + MD().L * 0.88 * Math.sin(pit) + MD().H * 0.36 * Math.cos(pit); if (!S.uP && tip >= bel) S.uP = u; if (!S.uX && z - MD().L * 0.5 * Math.sin(pit) > top) { S.uX = u; break; } }
    S.uP = S.uP || 0.06; S.uX = S.uX || 0.3; S.tP = T.jump + S.uP * JD; S.tX = T.jump + S.uX * JD;
    steps.length = 0; script();
    C.cine = true; C.cineMod = CineD; document.body.classList.add('cine');
    const ov = document.getElementById('cine'); if (ov) ov.style.display = 'block';
    for (const r of C.ents.values()) if (r.obj) r.obj.visible = false;
  }
  const steps = [];
  const at = (t, f) => steps.push({ t, f, done: false });
  // ---------------------------------------------------------------- 각본
  function script() {
    at(0, () => { black(true); title('고대병기 III — 멸망의 쌍두', '쓰러졌던 두 고대병기가, 다시 일어선다'); });
    at(3.6, () => title(''));
    at(T.rise, () => { black(false); cap('고대의 폐허', '데스사우러와 매드썬더 — 연합군이 쓰러뜨린 두 고대병기의 잔해'); });
    for (let k = 0; k < 10; k++) at(T.rise + 1.5 + k * 0.5, () => { const p = k % 2 ? spt(G.rand(-0.3, 0.4), 0.9, G.rand(-0.3, 0.3)) : mpt(G.rand(-0.4, 0.4), 1.2, G.rand(-0.3, 0.3)); fx('mbolt', p[0], p[1], p[2] + 1400, bstr(p), 0); });
    at(T.rise + 3, () => { S.sa.eye = 1; S.m.awake = 1; S.m.rpm = 1; cap('붉은 눈과 푸른 눈', '두 고대병기의 심장이 다시 뛰기 시작한다'); });
    at(T.rise + 4.5, () => { S.rising = S.t; S.rocks.forEach((r) => (r.go = 0.001)); shakeCam(S.O.x, S.O.y, ground(S.O.x, S.O.y), 10); for (const c of [[S.sa.x, S.sa.y, S.sa.z], S.mA]) fx('quake', c[0], c[1], c[2] + 5, 1600); });
    at(T.roar, () => { const h = SP('mouth'), h2 = MP('head'); fx('roar', h[0], h[1], h[2], 3200); fx('roar', h2[0], h2[1], h2[2], 3000); shakeCam(S.O.x, S.O.y, h[2], 12); S.m.rpm = 3; S.m.bolt = 1; cap('부활', '데스사우러 · 매드썬더 — 고대 최강의 두 병기가 나란히 선다'); });
    at(T.roar + 3, () => { S.m.bolt = 0; S.m.rpm = 1; });
    at(T.allies, () => { cap('세계 연합군 — 총동원', '저거넛 메카 8기 · 반중력 전차대 · 전투기 편대'); S.gu.forEach((g, i) => setTimeout(() => { if (!S) return; g.o.visible = true; fx('hj', g.pos[0], g.pos[1], g.pos[2] + 40, g.mech ? 120 : 60, 3); }, i * 90)); });
    at(T.fleet, () => { cap('연합 함대 — 초공간 도약', '타이탄 전함 2척 · 순양함 · 구축함 14척'); S.fleet.forEach((sh, i) => setTimeout(() => { if (!S) return; sh.o.visible = true; const p = sh.o.position; fx('hj', p.x, p.z, p.y, sh.big ? 420 : 160, 3); }, i * 170)); S.jets.forEach((j, i) => setTimeout(() => { if (S) j.on = 1; }, 1200 + i * 120)); });
    at(T.mother - 0.5, () => { const p = [S.ms.x, S.ms.y, S.ms.z0 + 5200]; fx('hj', p[0], p[1], p[2], 4200, 3); flashW(0.5); });
    at(T.mother, () => { S.hA.piv.visible = S.hB.piv.visible = true; S.mArr = S.t; cap('연합군 모선', '길이 9km — 인류 최후이자 최강의 함선이 전장으로 내려온다'); });
    at(T.mother + 7, () => cap('모선 — 전장 상공 고도 1500m', '하늘 전체를 덮는 그림자'));
    at(T.battle, () => { S.war = 1; cap('총공격', '함대 일제사격 · 전투기 편대 돌입 · 저거넛 캐논'); });
    at(T.battle + 2, () => { S.m.field = 1; S.m.rpm = 2; });
    at(T.cannon, () => { S.mcan = S.t; cap('모선 주포', '매드썬더의 썬더 필드가 주포를 정면으로 받아낸다'); });
    at(T.cannon + 4.5, () => { S.m.field = 0; });
    at(T.cannon + 5, () => { S.sweepT = S.t; cap('데스사우러 — 눈 레이저', '하늘의 전투기 편대를 쓸어버린다'); });
    at(T.summon, () => { const h = SP('mouth'); fx('roar', h[0], h[1], h[2], 3400); shakeCam(h[0], h[1], h[2], 8); cap('데스사우러의 포효', '암흑 차원의 문이 열린다'); });
    S.st.forEach((st, i) => at(st.t0 - 0.8, () => { fx('dsm', st.x, st.y, st.gz + 120, 260, 13.5); }));
    at(T.summon + 2.5, () => cap('데스스팅거 군단', '암흑 포탈에서 18기의 데스스팅거가 기어 나온다'));
    at(T.sting, () => { S.stingGo = 1; cap('데스스팅거 참전', '저거넛 메카를 집게로 찢고 — 독침이 전투기를 떨어뜨린다'); });
    at(T.counter, () => { S.counter = 1; cap('반격', '매드썬더의 뿔 번개 · 데스사우러의 레이저 — 함대가 하나씩 떨어진다'); });
    [0, 1.6, 3.4, 5.2].forEach((dt0, k) => at(T.counter + dt0, () => { const sh = S.fleet.filter((q) => !q.dead && !q.big)[k]; if (!sh) return; const p = sh.o.position; if (k % 2) { const h = MP(k % 4 === 1 ? 'hornL' : 'hornR'); fx('mbolt', h[0], h[1], h[2], bstr([p.x, p.z, p.y]), 0); } else { S.eyeT = { t0: S.t, p: [p.x, p.z, p.y] }; } setTimeout(() => { if (S) boomShip(sh, true); }, 600); }));
    at(T.rush - 1, () => { S.m.rpm = 3; S.m.bolt = 1; cap('매드썬더 — 돌진', '목표는 하늘의 모선'); });
    at(T.rush, () => { S.m.bolt = 0; S.m.rush = 1; });
    at(T.jump - 0.3, () => { const p = S.mB; fx('stomp', p[0], p[1], p[2] + 2, 1400); fx('quake', p[0], p[1], p[2] + 2, 1400); shakeCam(p[0], p[1], p[2], 10); });
    at(T.jump, () => { S.m.rush = 0; S.m.horn = 1; S.m.rpm = 3; S.m.bolt = 1; cap('도약', '1100m의 거체가 하늘로 — 드릴 뿔이 모선을 겨눈다'); });
    at(S.tP, () => { const h = mloc(0.88, 0.36, 0); fx('mhorn', h[0], h[1], h[2], 900); fx('jx', h[0], h[1], h[2], 320); flashW(0.6); shakeCam(h[0], h[1], h[2], 14); S.pierce = 1; cap('뿔 관통', '모선의 선체를 정면으로 꿰뚫는다'); });
    at(S.tX, () => { const h = mloc(0, 0.5, 0); fx('jx', h[0], h[1], h[2], 360); fx('mhorn', h[0], h[1], h[2] + 200, 700); S.pierce = 2; });
    at(S.tX + 0.4, () => { S.split = S.t; flashW(0.85); const C0 = [S.ms.x, S.ms.y, S.ms.z0]; fx('n', C0[0], C0[1], C0[2], 1400, 1); shakeCam(C0[0], C0[1], C0[2], 16); cap('두 동강', '9km의 모선이 한가운데서 갈라진다'); });
    for (let k = 0; k < 16; k++) at(S.tX + 0.6 + k * 0.35, () => { const h = k % 2 ? S.hA : S.hB, z = G.rand(-0.9, 0.9) * hullW(0), p = hw(h, h.sign * G.rand(20, 200), G.rand(-250, 250), z); fx('jx', p[0], p[1], p[2], 200 + Math.random() * 160); });
    at(T.land, () => { const p = S.mL; fx('stomp', p[0], p[1], p[2] + 2, 1800); fx('quake', p[0], p[1], p[2] + 2, 1800); fx('jx', p[0], p[1], p[2] + 20, 260); shakeCam(p[0], p[1], p[2], 14); S.m.horn = 0; S.m.bolt = 0; S.m.rpm = 1; cap('착지', '무너지는 연합군 한가운데로'); S.gu.forEach((g) => { if (!g.dead && dist3(g.pos, p) < 1500) { const d0 = nrm3(sub3(g.pos, p)); killUnit(g, [d0[0] * 380, d0[1] * 380, 460]); } }); });
    at(T.charge, () => { S.sa.cpc = 1; cap('하전입자포 충전', '데스사우러의 등 지느러미가 펼쳐지고 — 대기 중의 에너지를 빨아들인다'); });
    at(T.fire, () => { S.sa.cpc = 2; S.fireT = S.t; flashW(0.5); cap('하전입자포 발사', '두 동강 난 모선을 — 가루로'); });
    at(T.fireB - 0.3, () => cap('하전입자포 — 두 번째 조각', '빔이 선체를 따라 미끄러지며 모든 것을 분해한다'));
    at(T.dust - 0.3, () => { S.sa.cpc = 0; });
    at(T.dust, () => { cap('연합군 모선 — 소멸', '하늘에서 잿빛 가루만이 내린다'); S.fleet.forEach((sh, i) => { if (sh.dead) return; setTimeout(() => { if (!S) return; const p = sh.o.position; fx('hj', p.x, p.z, p.y, sh.big ? 420 : 160, 1); sh.o.visible = false; sh.gone = 1; }, 2500 + i * 200); }); });
    at(T.dust + 5, () => cap('연합군 퇴각'));
    at(T.end - 2, () => { const h = SP('mouth'), h2 = MP('head'); fx('roar', h[0], h[1], h[2], 3400); fx('roar', h2[0], h2[1], h2[2], 3000); shakeCam(h[0], h[1], h[2], 10); S.m.bolt = 1; setTimeout(() => { if (S) S.m.bolt = 0; }, 3000); });
    at(T.end, () => { cap(''); title('고대병기 III — 멸망의 쌍두', '모선은 사라지고 — 세계는 다시 멸망의 기로에 선다'); });
    at(T.done - 2.5, () => { title(''); black(true); });
    at(T.done, () => stop());
  }
  function stop() {
    if (!S) return;
    for (const o of S.objs) { scene.remove(o); try { disposeObj(o); } catch (e) { /* */ } }
    for (const p of S.prj) scene.remove(p.o);
    const B = saurerBeams.get(-9601); if (B) { scene.remove(B.core); scene.remove(B.glow); saurerBeams.delete(-9601); }
    S = null; C.cine = false; C.cineMod = null; document.body.classList.remove('cine');
    cap(''); title(''); black(false);
    const ov = document.getElementById('cine'); if (ov) ov.style.display = 'none';
    for (const r of C.ents.values()) if (r.obj) r.obj.visible = true;
    scene.fog.near = 2500; scene.fog.far = 26000;
  }
  // ---------------------------------------------------------------- 매 프레임
  function tick(dt, now) {
    if (!S) return;
    // 관통 순간 슬로모션
    if (S.t > S.tP - 0.6 && S.t < S.tX + 0.6) dt *= 0.3;
    S.t += dt;
    for (const st of steps) if (!st.done && S.t >= st.t) { st.done = true; try { st.f(); } catch (e) { console.error(e); } }
    if (!S) return;
    const t = S.t, fw = FW();
    // 데스사우러
    const sa = S.sa, kr = S.rising ? sm((t - S.rising) / 7) : 0;
    sa.sink = SD().H * 0.9 * (1 - kr); sa.tilt = 0.25 * (1 - kr);
    if (sa.cpc === 2 && S.beamE) { const want = Math.atan2(S.beamE[1] - sa.y, S.beamE[0] - sa.x); sa.yaw += G.clamp(G.angNorm(want - sa.yaw), -dt * 0.3, dt * 0.3); }
    place(sa.o, sa.x, sa.y, sa.z - sa.sink, sa.yaw); sa.o.rotation.z = -sa.tilt;
    const b = sa.b; b[13] = (sa.eye && (Math.sin(now * 2) > -0.6 || kr > 0) ? 64 : 0) | (!sa.eye ? 262144 : 0); b[14] = 0;
    if (sa.cpc === 1) { const fan = SP('fan'); b[18] = [1, fan[0], fan[1], fan[2], 0, 0, 0]; }
    else if (sa.cpc === 2 && S.beamE) { const m = SP('mouth'), e = S.beamE; b[18] = [2, m[0], m[1], m[2], e[0], e[1], e[2]]; }
    else b[18] = 0;
    try { animSaurer(sa.o, sa.u, b, now, -9601); } catch (e) { /* */ }
    if (S.rising && t - S.rising < 8 && Math.random() < 0.9) { const c0 = Math.random() < 0.5 ? [sa.x, sa.y, sa.z] : S.mA, a = Math.random() * 6.283, r0 = 400 + Math.random() * 500; puff(c0[0] + Math.cos(a) * r0, c0[1] + Math.sin(a) * r0, c0[2] + 10, { color: 0x7a6a56, op: 0.8, size: 220, life: 5, grow: 2, vz: 60 }); }
    // 매드썬더
    const m = S.m, ps = madPose(t), d = MD();
    m.x = ps.p[0]; m.y = ps.p[1]; m.gz = ground(m.x, m.y); m.yaw = ps.yaw;
    m.z = t < T.rush ? ps.p[2] - d.H * 1.2 * (1 - kr) : ps.p[2];
    if (t > T.jump - 0.6 && t < T.jump) m.z -= d.H * 0.08 * Math.sin(Math.PI * (t - T.jump + 0.6) / 0.6);
    place(m.o, m.x, m.y, m.z, m.yaw); m.o.rotation.z = ps.pitch; m.o.rotation.x = t < T.rush ? 0.2 * (1 - kr) : 0;
    m.b[18] = [m.rpm, m.rush, 0, 0, m.field, m.horn, S.war && !S.split && t < T.rush ? 1 : 0, m.bolt];
    m.b[13] = (S.madEye ? 64 : 0); m.b[14] = ps.spd ? Math.min(ps.spd * 0.12, 400) : 0;
    try { animMad(m.o, m.u, m.b, now, -9600); } catch (e) { /* */ }
    if (!m.awake) m.u.eyes.forEach((E) => { E.m.material.color.setHex(0x0a1418); E.s.scale.setScalar(0.01); });
    if (m.field && Math.random() < 0.5) { const c = madC(); fx('mfield', c[0], c[1], c[2], 1000); }
    if (ps.air && Math.random() < 0.8) { const c = mloc(G.rand(-0.5, 0.5), G.rand(0, 1), G.rand(-0.4, 0.4)); puff(c[0], c[1], c[2], { color: S.pierce ? 0xff9a40 : 0x8a7a66, add: !!S.pierce, op: 0.7, size: 90, life: 2, grow: 2, vz: 0 }); }
    // 돌진 경로의 지상군 튕겨내기
    if (t > T.rush && t < T.jump) S.gu.forEach((g) => { if (g.dead) return; const dd = Math.hypot(g.pos[0] - m.x, g.pos[1] - m.y); if (dd < 620) { const d0 = nrm3([g.pos[0] - m.x, g.pos[1] - m.y, 0]); killUnit(g, [fw[0] * 260 + d0[0] * 380, fw[1] * 260 + d0[1] * 380, 440]); } });
    // 파편
    S.rocks.forEach((r) => { if (!r.go) return; r.go += dt; r.o.visible = r.go < 7; r.v[2] -= 220 * dt; r.p = add3(r.p, r.v, dt); const g0 = ground(r.p[0], r.p[1]); if (r.p[2] < g0) { r.p[2] = g0; r.v = [0, 0, 0]; } r.o.position.set(r.p[0], r.p[2], r.p[1]); r.o.rotation.x += dt * 2; });
    // 모선
    const ms = S.ms;
    if (S.mArr) { const k = sm((t - S.mArr) / 11); ms.z = ms.z0 + 5200 * (1 - k) + Math.sin(t * 0.4) * 8; }
    for (const h of [S.hA, S.hB]) {
      if (S.split) { const k = t - S.split; h.gap = 30 * k + 3 * k * k; h.ang = Math.min(0.32, 0.012 * k * k + 0.02 * k); h.roll = h.sign * Math.min(0.1, 0.006 * k * k); h.dz = -Math.min(S.ms.z0 - ground(S.ms.x, S.ms.y) - 550, 22 * k + 1.9 * k * k); }
      updHalf(h);
    }
    if (S.split && Math.random() < 0.9) for (const h of [S.hA, S.hB]) { if (h.c > OD().L * 0.5) continue; const lx = h.sign * (h.c + 20), p = hw(h, lx, G.rand(-200, 260), G.rand(-1, 1) * hullW(Math.abs(lx))); puff(p[0], p[1], p[2], { color: Math.random() < 0.45 ? 0xff7a20 : 0x1a1a1a, add: false, op: 0.85, size: 160 + Math.random() * 160, life: 5, grow: 2, vz: 40 }); }
    // 하전입자포: 조각을 끝까지 분해
    if (S.fireT) {
      const L2 = OD().L * 0.5 + 250, kA = sm((t - T.fire) / (T.fireB - 0.6 - T.fire)), kB = sm((t - T.fireB) / (T.dust - 0.6 - T.fireB));
      S.hA.c = kA * L2; S.hB.c = kB * L2;
      const h = t < T.fireB - 0.5 ? S.hA : S.hB, sw = t >= T.fireB - 0.5 && t < T.fireB ? (t - T.fireB + 0.5) / 0.5 : -1;
      const tgtOf = (hh) => { const lx = hh.sign * Math.min(hh.c + 40, OD().L * 0.5), wz = hullW(Math.abs(lx)); return hw(hh, lx, 0, Math.sin(t * 2.2) * wz * 0.7); };
      S.beamE = sw >= 0 ? lerp3(tgtOf(S.hA), tgtOf(S.hB), sm(sw)) : tgtOf(h);
      if (t < T.dust - 0.3) {
        const e = S.beamE; if ((S.bt = (S.bt || 0) - dt) <= 0) { S.bt = 0.12; fx('cpch', e[0], e[1], e[2], 520); }
        for (const hh of [S.hA, S.hB]) { if (hh.c <= 0 || hh.c > OD().L * 0.5 + 200) continue; for (let i = 0; i < 6; i++) { const lx = hh.sign * (hh.c + G.rand(-30, 60)), p = hw(hh, lx, G.rand(-320, 320), G.rand(-1, 1) * hullW(Math.abs(lx))); const hot = Math.random() < 0.5; puff(p[0], p[1], p[2], { color: hot ? (Math.random() < 0.5 ? 0xffd080 : 0xa060ff) : 0x9a948c, add: hot, op: hot ? 1 : 0.8, size: hot ? 90 + Math.random() * 120 : 120 + Math.random() * 130, life: hot ? 1.2 : 6, grow: hot ? 1.4 : 2.4, vx: G.rand(-40, 40), vy: G.rand(-40, 40), vz: G.rand(20, 90) }); } }
      }
    }
    // 잿빛 가루 비
    if (t > T.dust - 2 && Math.random() < 0.9) for (let i = 0; i < 3; i++) { const c0 = rel(G.rand(-500, 7500), G.rand(-5000, 5000), 0); puff(c0[0], c0[1], c0[2] + G.rand(400, 2200), { color: Math.random() < 0.15 ? 0xffa060 : 0xb8b0a6, add: false, op: 0.7, size: 40 + Math.random() * 80, life: 6, grow: 1.2, vz: -50 }); }
    // 모선 주포 (썬더 필드에 막힘)
    const canOn = S.mcan && t - S.mcan < 4.5;
    S.cg.visible = S.cc.visible = !!canOn;
    if (canOn) { const a = hw(S.hA, 0, -360, 0), c = madC(), e = lerp3(c, a, 1000 / dist3(c, a)), k = t - S.mcan, r = k < 0.4 ? k / 0.4 : 1; setBeam(S.cg, a, e, 90 * r); setBeam(S.cc, a, e, 32 * r); S.cg.material.opacity = 0.55 + Math.random() * 0.3; if ((S.ct = (S.ct || 0) - dt) <= 0) { S.ct = 0.08; fx('mfield', e[0], e[1], e[2], 600); fx('x', e[0], e[1], e[2], 120); } if (Math.random() < 0.3) shakeCam(e[0], e[1], e[2], 2); }
    // 함대
    for (const sh of S.fleet) {
      if (sh.fall) { sh.fall += dt; sh.o.position.y -= dt * 120 * (1 + sh.fall); sh.o.rotation.z += dt * 0.35; if (Math.random() < 0.4) puff(sh.o.position.x, sh.o.position.z, sh.o.position.y, { color: 0x222222, op: 0.75, size: 70, life: 4, grow: 2, vz: 5 }); if (sh.o.position.y < ground(sh.o.position.x, sh.o.position.z) - 80) sh.o.visible = false; continue; }
      if (!sh.o.visible) continue;
      sh.o.position.y = sh.z + Math.sin(t * 0.6 + sh.x) * 6;
      if (S.war && t < T.jump && (sh.cd -= dt) <= 0) { sh.cd = (sh.big ? 1.2 : 2) + Math.random() * 1.5; const p = sh.o.position, from = [p.x, p.z, p.y], toMad = Math.random() < 0.5; const tg = toMad ? madC() : spt(G.rand(-0.2, 0.4), G.rand(0.4, 0.9), G.rand(-0.3, 0.3)); const field = toMad && m.field, e = field ? lerp3(tg, from, 1000 / dist3(tg, from)) : tg; shoot(sh.big ? 'mjugg' : 'big', from, e, dist3(from, e) / 2600, (q) => { if (field) fx('mfield', q[0], q[1], q[2], 400); fx('x', q[0], q[1], q[2], sh.big ? 140 : 70); }); }
    }
    // 지상군
    S.gu.forEach((g, i) => {
      if (g.kT) { const k = t - g.kT; g.pos = [g.p0[0] + g.vk[0] * k, g.p0[1] + g.vk[1] * k, Math.max(ground(g.p0[0] + g.vk[0] * k, g.p0[1] + g.vk[1] * k), g.p0[2] + g.vk[2] * k - 160 * k * k)]; g.o.rotation.z = k * 3; g.o.rotation.x = k * 2; if (!g.boom && k > 1 && g.pos[2] <= ground(g.pos[0], g.pos[1]) + 1) { g.boom = 1; fx('jx', g.pos[0], g.pos[1], g.pos[2], 140); S.burn.push({ p: g.pos.slice(), until: t + 10 }); } if (g.boom) g.o.visible = false; else place(g.o, g.pos[0], g.pos[1], g.pos[2]); return; }
      if (g.dead) { if (t - g.dead > 0.25) g.o.visible = false; return; }
      if (!g.o.visible) return;
      place(g.o, g.pos[0], g.pos[1], g.pos[2] + (g.mech ? 0 : Math.sin(t * 2 + i) * 2), Math.atan2(S.O.y - g.pos[1], S.O.x - g.pos[0]));
      if (g.mech) { g.b[13] = 512; g.b[14] = 0; try { animMech(g.o, g.u, g.b, now, -9650 - i, Math.atan2(S.O.y - g.pos[1], S.O.x - g.pos[0])); } catch (e) { /* */ } }
      if (S.war && (g.cd -= dt) <= 0) { g.cd = (g.mech ? 2.4 : 1.4) + Math.random() * 1.5; const from = [g.pos[0], g.pos[1], g.pos[2] + (g.mech ? 120 : 20)], tg = Math.random() < 0.5 ? spt(G.rand(-0.2, 0.4), G.rand(0.3, 0.8), G.rand(-0.3, 0.3)) : madC(); const field = dist3(tg, madC()) < 10 && m.field, e = field ? lerp3(tg, from, 1000 / dist3(tg, from)) : tg; shoot(g.mech ? 'jugg' : 'energy', from, e, dist3(from, e) / 1800, (q) => { if (field) fx('mfield', q[0], q[1], q[2], 300); fx('x', q[0], q[1], q[2], g.mech ? 70 : 35); }); }
    });
    S.burn = S.burn.filter((bn) => { if (Math.random() < 0.5) puff(bn.p[0] + G.rand(-30, 30), bn.p[1] + G.rand(-30, 30), bn.p[2] + 10, { color: Math.random() < 0.3 ? 0xff7020 : 0x1a1a1a, op: 0.8, size: 70, life: 4, grow: 2, vz: 30 }); return t < bn.until; });
    // 데스스팅거
    const live = S.gu.filter((g) => !g.dead && g.o.visible), liveJ = S.jets.filter((j) => j.on && !j.dead);
    S.st.forEach((st, i) => {
      st.o.visible = t >= st.t0 - 0.2;
      if (!st.o.visible) return;
      const e = sm((t - st.t0) / 1.8), nd = ND();
      let attack = false; st.spd = 0;
      if (S.stingGo && t < T.end + 4) {
        if (!st.tg || st.tg.dead) { let best = null, bd = 1e9; live.forEach((g) => { const dd = Math.hypot(g.pos[0] - st.x, g.pos[1] - st.y) + (S.st.some((o) => o !== st && o.tg === g) ? 900 : 0); if (dd < bd) { bd = dd; best = g; } }); st.tg = best; st.atk = 0; }
        if (st.tg) { const g = st.tg, dx = g.pos[0] - st.x, dy = g.pos[1] - st.y, dd = Math.hypot(dx, dy); st.yaw = Math.atan2(dy, dx); if (dd > 300) { const v = Math.min(dd - 280, 150 * dt); st.x += dx / dd * v; st.y += dy / dd * v; st.spd = 150; } else { attack = true; if (!st.atk) st.atk = t; if (t - st.atk > 1.4) { killUnit(g); fx('claw', g.pos[0], g.pos[1], g.pos[2] + 60, 200, st.yaw); st.tg = null; } } }
        if ((st.cd -= dt) <= 0) {
          st.cd = 2.2 + Math.random() * 2.5; const tip = [st.x - Math.cos(st.yaw) * nd.L * 0.25, st.y - Math.sin(st.yaw) * nd.L * 0.25, st.gz + nd.H * 2.2];
          const j = liveJ.length && Math.random() < 0.6 ? liveJ[Math.floor(Math.random() * liveJ.length)] : null, g = j ? null : live[Math.floor(Math.random() * live.length)];
          if (j || g) { st.fire = t; fx('stf', tip[0], tip[1], tip[2], 2); const tg = j ? add3(j.p, j.v, (j.spd || 300) * 0.5) : [g.pos[0], g.pos[1], g.pos[2] + 40]; shoot('sting', tip, tg, dist3(tip, tg) / 1600, (q) => { fx('emp', q[0], q[1], q[2], 140); fx('x', q[0], q[1], q[2], 60); if (j && Math.random() < 0.6) killJet(j); else if (g && Math.random() < 0.3) killUnit(g); }); }
        }
      } else if (t > T.end + 4) { st.yaw = Math.atan2(S.O.y - st.y, S.O.x - st.x); }
      const z = st.gz - nd.H * 1.6 * (1 - e); st.gz = ground(st.x, st.y);
      place(st.o, st.x, st.y, z, st.yaw); st.o.scale.setScalar(0.5 + 0.5 * e);
      st.b[13] = (st.fire && t - st.fire < 0.4 ? 16384 : 0) | (attack ? 128 | 8192 : 0) | 1024 | (attack && Math.sin(t * 3 + i) > 0 ? 256 : 0); st.b[14] = st.spd;
      try { animStinger(st.o, st.u, st.b, now, -9700 - i); } catch (e2) { /* */ }
      if (t < st.t0 + 1.8 && Math.random() < 0.5) puff(st.x + G.rand(-120, 120), st.y + G.rand(-120, 120), st.gz + 20, { color: 0x07030c, op: 0.85, size: 120, life: 2.5, grow: 2, vz: 30 });
    });
    // 전투기
    jetTick(dt, t);
    // 데스사우러 눈 레이저: 편대 쓸기 · 함선 저격
    if (S.sweepT && t - S.sweepT < 3.5) { const k = (t - S.sweepT) / 3.5, js = S.jets.filter((j) => j.on), a = js[1] || js[0], c = js[6] || js[0]; if (a && c) { const tg = lerp3(a.p, c.p, sm(k)); for (const e of ['eyeL', 'eyeR']) { const ep = SP(e); fx('eyeb', ep[0], ep[1], ep[2], bstr(tg), 0); } S.jets.forEach((j) => { if (j.on && !j.dead && dist3(j.p, tg) < 160 && j.i % 2 === 1) killJet(j); }); } }
    if (S.eyeT && t - S.eyeT.t0 < 0.8) for (const e of ['eyeL', 'eyeR']) { const ep = SP(e); fx('eyeb', ep[0], ep[1], ep[2], bstr(S.eyeT.p), 0); }
    S.madEye = S.counter && t < T.rush && Math.sin(t * 1.7) > 0.4;
    if (S.madEye) { const j = liveJ[Math.floor(t * 0.5) % Math.max(1, liveJ.length)]; if (j) { for (const e of ['eyeL', 'eyeR']) { const ep = MP(e); fx('eyeb', ep[0], ep[1], ep[2], bstr(add3(j.p, j.v, -40)), 1); } if (Math.random() < 0.02) killJet(j); } }
    updPrj(dt);
    camScript(t);
    const p = S.camP, l = S.camL;
    for (let k = 0.08; k <= 0.8; k += 0.08) { const q = lerp3(p, l, k), need = (ground(q[0], q[1]) + 18 - l[2] * k) / (1 - k); if (p[2] < need) p[2] = need; }
    if (!S.camCur || S.cut || S.hard) { S.camCur = { p: p.slice(), l: l.slice() }; S.cut = false; }
    const kk = Math.min(1, dt * 3 / (S.t > S.tP - 0.6 && S.t < S.tX + 0.6 ? 0.3 : 1)); S.camCur.p = lerp3(S.camCur.p, p, kk); S.camCur.l = lerp3(S.camCur.l, l, kk * 1.3);
    const cg = ground(S.camCur.p[0], S.camCur.p[1]) + 4; if (S.camCur.p[2] < cg) S.camCur.p[2] = cg;
    camera.position.set(S.camCur.p[0], S.camCur.p[2], S.camCur.p[1]); camera.up.set(0, 1, 0); camera.lookAt(S.camCur.l[0], S.camCur.l[2], S.camCur.l[1]);
    const sc = rel(2500, 0, 0); toThree(sc[0], sc[1], sc[2], sun.target.position); sun.position.copy(sun.target.position).addScaledVector(sunDir, 3000);
  }
  function jetTick(dt, t) {
    S.jets.forEach((j) => {
      j.o.visible = !!j.on && !(j.dead && t - j.dead > 6);
      if (!j.o.visible) return;
      if (j.dead) {
        const k = t - j.dead; j.fv[2] -= 200 * dt; j.fp = add3(j.fp, j.fv, dt); const g0 = ground(j.fp[0], j.fp[1]);
        if (j.fp[2] <= g0 + 2) { if (!j.crash) { j.crash = 1; fx('jx', j.fp[0], j.fp[1], g0, 90); } j.o.visible = false; return; }
        j.p = j.fp; place(j.o, j.fp[0], j.fp[1], j.fp[2]); j.o.rotation.set(k * 6, -j.yaw - k * 0.8, -0.6);
        puff(j.fp[0], j.fp[1], j.fp[2], { color: Math.random() < 0.3 ? 0xff8030 : 0x1a1a1a, add: false, op: 0.85, size: 26, life: 3, grow: 2, vz: 3 });
        return;
      }
      if (!j.arr) j.arr = t;
      let p = jetPos(j, t); const p2 = jetPos(j, t + 0.05);
      const ka = sm((t - j.arr) / 2.5); if (ka < 1) p = add3(p, [0, 0, 1], 2500 * (1 - ka));
      const v = [(p2[0] - p[0]) / 0.05, (p2[1] - p[1]) / 0.05, (p2[2] - p[2]) / 0.05], sp = len3(v);
      const prevYaw = j.yaw; j.p = p; j.v = nrm3(v); j.yaw = Math.atan2(v[1], v[0]); j.spd = sp;
      const pitch = Math.atan2(v[2], Math.hypot(v[0], v[1])) * 0.3, yr = G.angNorm(j.yaw - prevYaw) / Math.max(dt, 1e-3);
      j.roll = G.lerp(j.roll, G.clamp(yr * 0.9, -1.3, 1.3), Math.min(1, dt * 4));
      place(j.o, p[0], p[1], p[2]); j.o.rotation.set(-j.roll, -j.yaw, pitch);
      if (Math.random() < 0.45) { const tl = add3(p, j.v, -18); puff(tl[0], tl[1], tl[2], { color: 0xffffff, op: 0.55, size: 9, life: 1.4, grow: 2.2, vz: 0 }); }
      if (S.war && t < T.jump) {
        const toMad = j.i % 2 === 0, c = toMad ? madC() : spt(0.1, 0.6, 0), toM = sub3(c, p), dM = len3(toM), dot = (toM[0] * j.v[0] + toM[1] * j.v[1] + toM[2] * j.v[2]) / dM;
        if (dot > 0.75 && dM < 3600 && dM > 600) {
          if ((j.gun = (j.gun || 0) - dt) <= 0) { j.gun = 0.08; const tg = toMad ? mpt(G.rand(-0.3, 0.4), G.rand(0.4, 1), G.rand(-0.4, 0.4)) : spt(G.rand(-0.3, 0.4), G.rand(0.3, 0.9), G.rand(-0.3, 0.3)); shoot('tracer', add3(p, j.v, 12), tg, dM / 1600, (q) => { if (Math.random() < 0.3) fx('x', q[0], q[1], q[2], 14); }); }
          if ((j.cd -= dt) <= 0) { j.cd = 1.6 + Math.random(); const field = toMad && !!S.m.field, tg = field ? lerp3(c, p, 1000 / dM) : c.map((q, n) => q + G.rand(-150, 150) * (n < 2 ? 1 : 0.5)), bend = [G.rand(-80, 80), G.rand(-80, 80), G.rand(20, 120)];
            for (const sd of [-1, 1]) shoot('missile', add3(p, [-j.v[1] * sd * 6, j.v[0] * sd * 6, -3]), tg, dM / 900, (q) => { if (field) { const h = MP(Math.random() < 0.5 ? 'hornL' : 'hornR'); fx('mbolt', h[0], h[1], h[2], bstr(q), 0); } fx('x', q[0], q[1], q[2], 45); }, bend); }
        }
      }
    });
  }
  // ---------------------------------------------------------------- 카메라
  let lastShot = '';
  function shot(id, p, l, hard) { S.camP = p; S.camL = l; S.hard = !!hard; if (id !== lastShot) { lastShot = id; S.cut = true; } }
  function over(pos, back, up, side, lookAt) { const dir = nrm3(sub3(lookAt, pos)), sx = -dir[1], sy = dir[0]; return [pos[0] - dir[0] * back + sx * side, pos[1] - dir[1] * back + sy * side, pos[2] + up]; }
  function chase(j, back, up, side, look) { const v = j.v, rt = nrm3([-v[1], v[0], 0]), p = j.p; return { p: [p[0] - v[0] * back + rt[0] * side, p[1] - v[1] * back + rt[1] * side, p[2] - v[2] * back + up], l: look || add3(p, v, 400) }; }
  function camScript(t) {
    const fw = FW(), rt = RT(), m = S.m, msC = [S.ms.x, S.ms.y, S.ms.z];
    const mid = rel(0, 0, 500);
    if (t < T.rise + 6) { const k = (t - T.rise) / 6; shot('a0', rel(3200 - k * 600, 400 + k * 200, 140 + k * 60), rel(0, 0, 250)); return; }
    if (t < T.roar) { if (t < T.rise + 10.5) { const e = SP('eyeR'); shot('a1', [e[0] + fw[0] * 700 + rt[0] * 500, e[1] + fw[1] * 700 + rt[1] * 500, e[2] + 40], SP('mouth')); return; } const h = MP('head'); shot('a2', [h[0] + fw[0] * 800 - rt[0] * 400, h[1] + fw[1] * 800 - rt[1] * 400, h[2] + 60], h); return; }
    if (t < T.allies) { const k = (t - T.roar) / 6; shot('b0', rel(1700 + k * 300, -200, 40), rel(0, 0, 650)); return; }
    if (t < T.fleet) { const g = S.gu[3]; shot('c0', [g.pos[0] + fw[0] * 400 + rt[0] * 300, g.pos[1] + fw[1] * 400 + rt[1] * 300, g.pos[2] + 220], rel(0, 0, 400)); return; }
    if (t < T.mother - 0.5) { shot('c1', rel(5200, -2600, 700), rel(7800, 0, 1100)); return; }
    if (t < T.mother + 7) { const k = (t - T.mother + 0.5) / 7.5; shot('d0', rel(-2600, -1900, 40), lerp3([msC[0], msC[1], msC[2] + 600], msC, k)); return; }
    if (t < T.battle) { const k = (t - T.mother - 7) / 6; shot('d1', rel(1500 - k * 400, -9800, 600 + k * 300), rel(2800, 0, 700)); return; }
    if (t < T.cannon) { const j = S.jets[0]; if (j.dead) { shot('e1', rel(-2200, -1800, 500), rel(1500, 0, 600)); return; } const c = chase(j, 70, 16, 18, madC()); shot('e0', c.p, c.l, true); return; }
    if (t < T.cannon + 5) { const c = madC(); shot('f0', [c[0] - fw[0] * 2400 + rt[0] * 2200, c[1] - fw[1] * 2400 + rt[1] * 2200, c[2] + 300], [c[0] + fw[0] * 300, c[1] + fw[1] * 300, c[2] + 600]); return; }
    if (t < T.summon) { const e = SP('eyeL'); shot('f1', [e[0] - fw[0] * 900 - rt[0] * 500, e[1] - fw[1] * 900 - rt[1] * 500, e[2] + 200], S.jets.filter((j) => j.on)[3] ? S.jets.filter((j) => j.on)[3].p : rel(2600, 0, 700)); return; }
    if (t < T.summon + 3) { shot('g0', rel(-900, -4300, 650), rel(1300, -900, 150)); return; }
    if (t < T.sting) { const st = S.st[7]; shot('g1', [st.x + fw[0] * 900 + rt[0] * 500, st.y + fw[1] * 900 + rt[1] * 500, st.gz + 160], [st.x, st.y, st.gz + 120]); return; }
    if (t < T.counter) {
      const k = t - T.sting, st = S.st[(Math.floor(k / 3.5) * 5) % 18];
      if (Math.floor(k / 3.5) % 3 === 2) { const j = S.jets.find((q) => q.on && !q.dead); if (j) { const c = chase(j, 80, 20, -20); shot('h2' + Math.floor(k / 3.5), c.p, c.l, true); return; } }
      const r = st.yaw + Math.PI / 2; shot('h' + Math.floor(k / 3.5), [st.x + Math.cos(r) * 700 - Math.cos(st.yaw) * 400, st.y + Math.sin(r) * 700 - Math.sin(st.yaw) * 400, st.gz + 220], [st.x + Math.cos(st.yaw) * 300, st.y + Math.sin(st.yaw) * 300, st.gz + 80]); return;
    }
    if (t < T.rush - 1) { const k = (t - T.counter) / 7; shot('i0', rel(-1800, -2600 + k * 400, 300), rel(4000, 0, 1000)); return; }
    if (t < T.jump - 0.5) { const h = MP('horn'); if (t < T.rush + 3.5) { shot('j0', [S.mB[0] + fw[0] * 700, S.mB[1] + fw[1] * 700, S.mB[2] + 40], [m.x, m.y, m.z + 300]); return; } shot('j1', [m.x + rt[0] * 1800 + fw[0] * 300, m.y + rt[1] * 1800 + fw[1] * 300, m.gz + 150], h); return; }
    if (t < S.tP - 0.15) { shot('k0', rel(2400, -1300, 30), lerp3(mloc(0.4, 0.5, 0), [S.ms.x, S.ms.y, S.ms.z - 330], 0.35)); return; }
    if (t < S.tX + 0.5) { const h = mloc(0.3, 0.5, 0); shot('k1', [h[0] - fw[0] * 1700 - rt[0] * 1300, h[1] - fw[1] * 1700 - rt[1] * 1300, S.ms.z - 1000], [h[0], h[1], S.ms.z - 100]); return; }
    if (t < T.land - 1.5) { const k = (t - S.tX) / (T.land - S.tX); shot('l0', rel(-1500, -9500, 600 + k * 200), rel(4000, 0, 1100 - k * 300)); return; }
    if (t < T.charge) { const p = S.mL; shot('l1', [p[0] - fw[0] * 2200 - rt[0] * 1800, p[1] - fw[1] * 2200 - rt[1] * 1800, p[2] + 220], [p[0], p[1], p[2] + 300]); return; }
    if (t < T.fire) { if (t < T.charge + 4) { const f0 = SP('fan'); shot('m0', [f0[0] - fw[0] * 900 - rt[0] * 700, f0[1] - fw[1] * 900 - rt[1] * 700, f0[2] + 350], f0); return; } const mo = SP('mouth'); shot('m1', [mo[0] + fw[0] * 700 + rt[0] * 600, mo[1] + fw[1] * 700 + rt[1] * 600, mo[2] + 60], mo); return; }
    if (t < T.dust) {
      const k = t - T.fire, mo = SP('mouth'), e = S.beamE || msC;
      if (k < 2.5) { shot('n0', over(mo, 700, 220, -350, e), e); return; }
      if (t < T.fireB - 0.5) { const a = hw(S.hA, OD().L * 0.25, 0, 0); shot('n1', [a[0] - fw[0] * 6500 + rt[0] * 1500, a[1] - fw[1] * 6500 + rt[1] * 1500, a[2] + 300], a); return; }
      if (t < T.fireB + 2) { shot('n2', over(mo, 900, 300, 400, e), e); return; }
      const b0 = hw(S.hB, -OD().L * 0.25, 0, 0); shot('n3', [b0[0] - fw[0] * 6500 - rt[0] * 1500, b0[1] - fw[1] * 6500 - rt[1] * 1500, b0[2] + 300], b0); return;
    }
    if (t < T.end) { const k = (t - T.dust) / (T.end - T.dust); if (k < 0.45) { shot('o0', rel(-2600, -3200, 160), rel(3500, 0, 1300)); return; } shot('o1', rel(3000, -6800 + k * 800, 120), rel(3000, 0, 500)); return; }
    const k = (t - T.end) / (T.done - T.end); shot('p0', rel(-3500 - k * 1500, -2400, 250 + k * 900), [mid[0] + fw[0] * 2500, mid[1] + fw[1] * 2500, mid[2] + 300]);
  }
  function after() {
    if (!S) return;
    const t = S.t, k = t > T.fire ? sm((t - T.fire) / 10) : 0;
    scene.fog.color.lerp(new THREE.Color(k ? 0x8a6a58 : 0xa07a5a), 0.04);
    if (k) { scene.fog.near = 1500; scene.fog.far = G.lerp(26000, 15000, k); }
  }
  let speed = 1;
  return { start, stop, tick: (dt, now) => tick(dt * speed, now), after, active: () => !!S, _t: () => (S ? S.t : -1), _speed: (k) => (speed = k), _S: () => S };
})();
G.CineD = CineD;


// ============================================================ 메인 루프
let last = performance.now();
// ============================================================ 외계 궤도 요새 / 우주
const fortress = (() => {
  const g = new THREE.Group(), R = G.FORTRESS.r;
  const hullM = new THREE.MeshStandardMaterial({ color: 0x5a5075, emissive: 0x1c1630, metalness: 0.6, roughness: 0.4, fog: false });
  const deckM = new THREE.MeshStandardMaterial({ color: 0x6d6880, metalness: 0.4, roughness: 0.6, fog: false });
  const glowG = new THREE.MeshBasicMaterial({ color: 0x55ff99, fog: false }), glowR = new THREE.MeshBasicMaterial({ color: 0xff3a6a, fog: false });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.92, 60, 64), [hullM, deckM, hullM]); disc.receiveShadow = true; g.add(disc);
  const under = new THREE.Mesh(new THREE.ConeGeometry(R * 0.85, 260, 48), hullM); under.rotation.x = Math.PI; under.position.y = -160; g.add(under);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 1.02, 6, 8, 96), glowG); ring.rotation.x = Math.PI / 2; g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(R * 1.35, 3, 6, 96), glowR); ring2.rotation.x = Math.PI / 2; ring2.position.y = -40; g.add(ring2);
  const core = new THREE.Mesh(new THREE.SphereGeometry(40, 20, 12), glowG); core.position.y = -300; g.add(core);
  for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.283, l = new THREE.Mesh(new THREE.BoxGeometry(14, 3, 14), k % 2 ? glowG : glowR); l.position.set(Math.cos(a) * R * 0.96, 31, Math.sin(a) * R * 0.96); g.add(l); }
  for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + 0.3, sp = new THREE.Mesh(new THREE.CylinderGeometry(4, 14, 140, 8), hullM); sp.position.set(Math.cos(a) * R * 0.55, 100, Math.sin(a) * R * 0.55); g.add(sp); const t = new THREE.Mesh(new THREE.SphereGeometry(6, 8, 6), glowR); t.position.set(sp.position.x, 172, sp.position.z); g.add(t); }
  const deckLines = new THREE.Mesh(new THREE.RingGeometry(R * 0.3, R * 0.31, 64), new THREE.MeshBasicMaterial({ color: 0x55ff99, side: THREE.DoubleSide, fog: false })); deckLines.rotation.x = -Math.PI / 2; deckLines.position.y = 30.3; g.add(deckLines);
  g.visible = false; scene.add(g);
  g.userData = { ring2 };
  return g;
})();
const stars = (() => {
  const n = 2500, pos = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) { v.randomDirection().multiplyScalar(45000); if (v.y < -8000) v.y = -v.y; pos.set([v.x, v.y, v.z], i * 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0 }));
  p.visible = false; scene.add(p); return p;
})();
const fogBase = new THREE.Color(0xb4c4d4), fogSpace = new THREE.Color(0x05070d);
// ============================================================ 수중 시야
const marineSnow = (() => {
  const n = 1500, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) pos.set([G.rand(-60, 60), G.rand(-40, 40), G.rand(-60, 60)], i * 3);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xcfe8ff, size: 0.18, transparent: true, opacity: 0.6, depthWrite: false }));
  p.visible = false; scene.add(p); return p;
})();
const uwCol = new THREE.Color(), uwShallow = new THREE.Color(0x1d6a86), uwDeep = new THREE.Color(0x02070c);
function underwaterView() {
  const y = camera.position.y;
  if (y > -0.4 || (C.me && C.me.room)) { marineSnow.visible = false; if (C.uw) { C.uw = false; $('uwtint').style.display = 'none'; } return false; }
  const depth = -y, k = G.clamp(Math.log10(1 + depth) / 3.4, 0, 1);
  uwCol.copy(uwShallow).lerp(uwDeep, k);
  scene.fog.color.copy(uwCol); scene.fog.near = 0.5; scene.fog.far = G.lerp(340, 170, k);
  scene.background = uwCol; sky.visible = false; stars.visible = false;
  marineSnow.visible = true; marineSnow.position.set(Math.floor(camera.position.x / 30) * 30, y, Math.floor(camera.position.z / 30) * 30);
  if (!C.uw) { C.uw = true; $('uwtint').style.display = 'block'; }
  $('uwtint').style.opacity = String(0.15 + k * 0.45);
  return true;
}
function spaceView() {
  if (underwaterView()) return;
  const A = G.S && G.S.alien, F = A && !A.fallen && A.fortress;
  fortress.visible = !!(F && !F.down);
  if (fortress.visible) { fortress.position.set(F.x, F.z, F.y); fortress.userData.ring2.rotation.z += 0.002; }
  const alt = camera.position.y, k = G.clamp((alt - 4000) / 8000, 0, 1);
  scene.fog.color.copy(fogBase).lerp(fogSpace, k);
  scene.fog.near = 2500 + k * 15000; scene.fog.far = 26000 + k * 30000;
  sky.visible = k < 0.75;
  scene.background = k >= 0.75 ? fogSpace : null;
  stars.visible = k > 0; stars.material.opacity = k; stars.position.copy(camera.position);
}

// 하부 카메라 (함교 스크린 PiP): 모선 아래를 내려다봄
function msPip() {
  const me = C.me, ms = me && me.ms && me.st ? C.ents.get(me.ms) : null;
  if (!ms || !ms.obj || !ms.pos) return;
  if (!msScreen.belly) msScreen.belly = new THREE.PerspectiveCamera(75, 16 / 9, 10, 60000);
  const bc = msScreen.belly, gz = W().surface(ms.pos.x, ms.pos.y);
  bc.position.set(ms.pos.x, ms.pos.z - G.VEHICLES.mothership.H * 0.6 - 200, ms.pos.y);
  bc.up.set(Math.cos(ms.data[6]), 0, Math.sin(ms.data[6]));
  bc.lookAt(ms.pos.x, gz, ms.pos.y);
  const w = Math.round(Math.min(340, innerWidth * 0.3)), h = Math.round(w * 9 / 16), x = 16, top = C.touch ? 150 : 200;
  renderer.setScissorTest(true); renderer.setViewport(x, innerHeight - top - h, w, h); renderer.setScissor(x, innerHeight - top - h, w, h);
  renderer.render(scene, bc);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  const lb = $('ms-pip'); lb.style.cssText = 'left:' + (x - 2) + 'px;top:' + (top - 2) + 'px;width:' + w + 'px;height:' + h + 'px';
}
function sonarHud() {
  const me = C.me, cv = $('sonar');
  if (!me || !me.son || me.ms) { cv.style.display = 'none'; return; }
  cv.style.display = 'block';
  const c = cv.getContext('2d'), R = cv.width / 2, sc = R / 9000, t = performance.now() / 1000;
  c.clearRect(0, 0, cv.width, cv.height);
  c.fillStyle = 'rgba(2,20,18,0.85)'; c.beginPath(); c.arc(R, R, R - 1, 0, 7); c.fill();
  c.strokeStyle = 'rgba(95,255,208,0.35)'; c.lineWidth = 1; for (const rr of [3000, 6000, 9000]) { c.beginPath(); c.arc(R, R, rr * sc - 1, 0, 7); c.stroke(); }
  const sw = (t * 1.2) % 6.283; c.strokeStyle = 'rgba(95,255,208,0.6)'; c.beginPath(); c.moveTo(R, R); c.lineTo(R + Math.cos(sw) * R, R + Math.sin(sw) * R); c.stroke();
  const myV = C.ents.get(me.v); if (myV) { const a = myV.data[6]; c.strokeStyle = '#ffd36b'; c.beginPath(); c.moveTo(R, R); c.lineTo(R + Math.cos(a) * 18, R + Math.sin(a) * 18); c.stroke(); }
  for (const [dx, dy, dz, sub, hos] of me.son) {
    const x = R + dx * sc, y = R + dy * sc;
    c.fillStyle = hos === 1 ? '#ff4d4d' : hos === 0 ? '#5fff8a' : '#dddddd';
    if (sub) { c.beginPath(); c.moveTo(x, y - 4); c.lineTo(x + 4, y + 3); c.lineTo(x - 4, y + 3); c.closePath(); c.fill(); c.font = '9px sans-serif'; c.fillText(Math.round(-dz) + 'm', x + 5, y + 3); }
    else c.fillRect(x - 2.5, y - 2.5, 5, 5);
  }
  c.fillStyle = '#5fffd0'; c.font = 'bold 10px sans-serif'; c.textAlign = 'center'; c.fillText('📡 소나 ' + me.son.length + ' · I: 핑', R, 24);
  if (me.mdep) { c.fillStyle = '#cfe'; c.fillText('심도 ' + Math.round(-Math.min(0, me.z || 0)) + '/' + me.mdep + 'm', R, cv.height - 30); c.fillText('해저 ' + Math.round(-(me.gnd || 0)) + 'm', R, cv.height - 18); }
  c.textAlign = 'left';
}
function msTick() {
  const me = C.me, el = $('msscreen');
  const ms = me && me.ms ? C.ents.get(me.ms) : null;
  // 외부 스크린 렌더 (격납고에 있을 때)
  for (const [id, r] of C.ents) if (r.obj && r.obj.userData.mother && r.obj.userData.inner) r.obj.userData.inner.visible = !!(me && me.ms === id && me.ab);
  if (ms && ms.obj && me.ab && !me.st && msScreen.rt && (msScreen.frame++ % 3 === 0)) {
    const lo = new THREE.Vector3(G.VEHICLES.mothership.L * 0.5 + 900, -150, 0), at = new THREE.Vector3(G.VEHICLES.mothership.L * 0.5 + 6000, -1400, 0);
    msScreen.cam.position.copy(ms.obj.localToWorld(lo)); msScreen.cam.lookAt(ms.obj.localToWorld(at));
    ms.obj.userData.inner.visible = false;
    renderer.setRenderTarget(msScreen.rt); renderer.render(scene, msScreen.cam); renderer.setRenderTarget(null);
    ms.obj.userData.inner.visible = true;
  }
  // 함교 스크린 오버레이 (조종석·무장석)
  if (ms && me.st) {
    el.style.display = 'block';
    const R = { pilot: '조종석', beam: '모선 에너지 캐논', jugg: '저거넛 캐논 발사기', nuke: '핵 발사기', msl: '일반 탄두 발사기' }, ws = ['m_beam', 'm_jugg', 'm_nuke', 'm_msl'], roles = ['beam', 'jugg', 'nuke', 'msl'], keys = ['좌클릭', '우클릭', 'X', 'R'];
    const crew = me.crew || {};
    $('ms-title').textContent = '🛸 모선 외부 스크린 — ' + R[me.st] + (me.st === 'pilot' ? ' (W/S 추진 · A/D 선회 · Space/Z 고도 · B 대시 · M 지도 도약)' : ' (좌클릭 발사)') + ' · F 일어나기';
    $('ms-crew').innerHTML = Object.keys(R).map((r) => '<div' + (r === me.st ? ' class="on"' : '') + '>' + R[r] + ': ' + (crew[r] ? '<b>' + crew[r] + '</b>' : '<i>' + (r !== 'pilot' && crew.pilot ? '조종사 겸임' : '공석') + '</i>') + '</div>').join('');
    $('ms-weap').innerHTML = ws.map((w, i) => { const W0 = G.WEAPONS[w], mine = me.st === roles[i] || (me.st === 'pilot' && !crew[roles[i]]); return '<div class="' + (mine ? 'mine' : '') + '">' + (me.st === 'pilot' && !crew[roles[i]] ? '[' + keys[i] + '] ' : mine ? '[좌클릭] ' : '') + W0.name + ' — ' + (me.mch && me.mch[i] > 0 ? '⚡ 충전 중 ' + me.mch[i] + '초' : me.mrl && me.mrl[i] > 0 ? '재장전 ' + me.mrl[i] + '초' : (me.mw ? me.mw[i] : '?') + '/' + W0.mag) + (W0.charge ? ' (누르면 ' + W0.charge + '초 충전 후 자동 발사' + (w === 'm_beam' ? ', 함체 아래로' : '') + ')' : '') + '</div>'; }).join('');
  } else el.style.display = 'none';
}
function frame() {
  requestAnimationFrame(frame);
  const tnow = performance.now(), dt = Math.min(0.05, (tnow - last) / 1000);
  last = tnow;
  if (!C.built) { renderer.render(scene, camera); return; }
  const now = tnow / 1000;
  try {
    if (C.cine) { if (camera.fov !== 55) { camera.fov = 55; camera.updateProjectionMatrix(); } (C.cineMod || Cine).tick(dt, now); }
    else {
    updateEntities(now);
    const wantFov = C.me && !C.me.v && C.ads ? (C.me.w === 'sniper' ? 18 : C.me.w === 'rail' ? 25 : 45) : 70;
    if (Math.abs(camera.fov - wantFov) > 0.1) { camera.fov = G.lerp(camera.fov, wantFov, Math.min(1, dt * 12)); camera.updateProjectionMatrix(); }
    updateCamera(dt);
    localFire(dt);
    }
    updateChunks(camera.position.x, camera.position.z);
    sendInput(dt);
    // 그림자 카메라 추적
    const tgt = !C.cine && C.me && C.ents.get(C.me.v || C.me.e);
    if (tgt && tgt.pos) { toThree(tgt.pos.x, tgt.pos.y, tgt.pos.z, sun.target.position); sun.position.copy(sun.target.position).addScaledVector(sunDir, 600); }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      const k = p.t / p.life;
      if (k >= 1) { scene.remove(p.s); p.s.material.dispose(); parts.splice(i, 1); continue; }
      p.s.position.x += p.vx * dt; p.s.position.y += p.vz * dt; p.s.position.z += p.vy * dt;
      p.s.scale.setScalar(p.size * (1 + k * p.grow));
      p.s.material.opacity = p.op * (1 - k);
    }
    updateBigFx();
    if (C.shake > 0.01) { camera.position.x += (Math.random() - 0.5) * C.shake; camera.position.y += (Math.random() - 0.5) * C.shake; camera.position.z += (Math.random() - 0.5) * C.shake; C.shake *= Math.pow(0.15, dt); }
    for (const e of lightPool) { if (e.t > 0.6) continue; e.t += dt; e.l.intensity *= 0.85; if (e.t > 0.6) e.l.intensity = 0; }
    for (let i = wrecks.length - 1; i >= 0; i--) { const w = wrecks[i]; w.t += dt; if (Math.random() < 0.05) puff(w.x, w.y, w.z + 2, { color: 0x2a2a2a, op: 0.5, size: 3, life: 4, grow: 2.5, vz: 3 }); if (w.t > 40) { scene.remove(w.m); wrecks.splice(i, 1); } }
    if (Math.floor(tnow / 200) !== Math.floor((tnow - dt * 1000) / 200)) { updateFlags(); G.UI.hud(); }
    sky.position.copy(camera.position);
    spaceView();
    ams.tick();
    dsiView.tick();
    darkPortalAnim(performance.now() / 1000);
    if (C.cine) (C.cineMod || Cine).after();
    msTick();
    sonarHud();
    roomTick();
    labels();
    waypoint();
    flightHud();
    renderer.render(scene, camera);
    msPip();
  } catch (err) { console.error(err); renderer.render(scene, camera); }
}
frame();

function addChat(c) {
  const d = document.createElement('div');
  d.className = c.ch === 'nation' ? 'nat' : '';
  d.textContent = (c.ch === 'nation' ? '[국가] ' : '') + c.from + ': ' + c.msg;
  const log = $('chatlog');
  log.appendChild(d);
  while (log.children.length > 12) log.removeChild(log.firstChild);
}
C.chatCh = 'all';

// ============================================================ 네트워크 (온라인: WebSocket / 로컬: 브라우저 내 서버 워커)
const LOCAL = !!window.BIGWAR_LOCAL;
const LS_W = 'bigwar_local_world', LS_A = 'bigwar_local_acc', LS_NAME = 'bigwar_local_name';
let sock;
function onRaw(data) {
  const m = JSON.parse(data);
  switch (m.t) {
    case 'welcome': C.pid = m.pid; if (!C.built) buildWorld(m.seed); if (m.missed) setTimeout(() => G.UI.toast('🕰 자리를 비운 동안 ' + m.missed + '일이 흘렀습니다. 기록(Tab→기록)에서 확인하세요.', 'major'), 4000); break;
    case 'state': { if (m.destroyed && C.built) { const ns = new Set(m.destroyed); if (C.destroyedSet) for (const i of C.destroyedSet) if (!ns.has(i)) applyRestored(i); C.destroyedSet = ns; for (const i of m.destroyed) applyDestroyed(i); }
      if (C.built) devSync(m);
      const sig = m.provinces.map((p) => p.owner).join(','); G.S = m; G.S.player = m.me; if (sig !== C.ownSig) { C.ownSig = sig; G.World.ownerDirty = true; } G.UI.onState(); break; }
    case 's': onSnap(m); break;
    case 'toast': G.UI.toast(m.msg, m.type); break;
    case 'float': G.UI.float(m.msg); break;
    case 'hq': G.UI.openHQ(m.cid, m.offers); break;
    case 'transit': G.UI.openTransit(m); break;
    case 'ride': G.UI.ride(m); break;
    case 'chat': addChat(m.c); break;
    case 'chatlog': m.list.forEach(addChat); break;
    case 'loginErr':
      if (LOCAL && C.pendingLogin && /이미 존재/.test(m.msg)) { G.Net.send({ t: 'login', name: C.pendingLogin, pass: 'local-play', mode: 'login' }); C.pendingLogin = null; }
      else $('lerr').textContent = m.msg;
      break;
    case 'kicked': G.UI.toast('다른 곳에서 접속하여 연결이 종료되었습니다.', 'bad'); break;
  }
}
if (LOCAL) {
  let worker;
  try { worker = new Worker(window.BIGWAR_WORKER_URL || 'worker.js'); } catch (e) { $('lerr').textContent = '워커를 시작할 수 없습니다: ' + e.message; }
  sock = { readyState: 0, send: (s) => worker.postMessage({ t: '__msg', d: s }) };
  worker.onmessage = (e) => {
    const d = e.data;
    if (typeof d === 'string') return onRaw(d);
    if (d.t === '__save') { try { localStorage.setItem(LS_W, d.w); localStorage.setItem(LS_A, d.a); } catch (err) { console.warn('save failed', err); } }
    else if (d.t === '__ready') { sock.readyState = 1; $('loading').classList.add('hidden'); localTitle(); }
    else if (d.t === '__log') console.log('[server]', d.m);
  };
  worker.onerror = (e) => { $('lerr').textContent = '서버 워커 오류: ' + e.message; };
  let saved = null;
  try { const w = localStorage.getItem(LS_W), a = localStorage.getItem(LS_A); if (w) saved = { world: JSON.parse(w), accounts: a ? JSON.parse(a) : {} }; } catch (e) { saved = null; }
  $('loading').textContent = '세계를 준비하는 중... (처음에는 수 초 걸립니다)';
  $('loading').classList.remove('hidden');
  worker.postMessage({ t: '__init', saved });
  document.addEventListener('visibilitychange', () => { if (document.hidden) worker.postMessage({ t: '__savenow' }); });
  addEventListener('pagehide', () => worker.postMessage({ t: '__savenow' }));
} else {
  sock = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
  sock.onmessage = (ev) => onRaw(ev.data);
  sock.onclose = () => { G.UI && G.UI.toast('서버 연결이 끊겼습니다. 새로고침하세요.', 'bad'); };
}
G.Net = {
  send(o) { if (sock.readyState === 1) sock.send(JSON.stringify(o)); },
  act(a, o) { G.Net.send(Object.assign({ t: 'act', a }, o || {})); },
};
function doLogin(mode, start) {
  G.Net.send({ t: 'login', name: $('lname').value, pass: $('lpass').value, mode, start });
  try { localStorage.setItem('bw_name', $('lname').value); } catch (e) { /* */ }
}
function localTitle() {
  let name = '';
  try { name = localStorage.getItem(LS_NAME) || ''; } catch (e) { /* */ }
  const has = !!name;
  $('title').querySelector('.newg').innerHTML = (has ? '<button class="btn big" id="b-cont">▶ 이어하기 (' + G.esc(name) + ')</button><br><br>' : '') +
    '<input id="lname" placeholder="지휘관 이름" maxlength="16" value="' + G.esc(name || G.genName()) + '"><br>' +
    '<button class="btn big" id="b-reg-merc">무국적 용병으로 시작</button><button class="btn big" id="b-reg-join">임의 국가 신병으로 시작</button><br><button class="btn big" id="b-cine">🎬 시네마틱: 고대병기의 각성</button><button class="btn big" id="b-cine2">⚡ 시네마틱 II: 뇌신의 부활</button><button class="btn big" id="b-cine3">☠ 시네마틱 III: 멸망의 쌍두</button>' +
    (has ? '<div class="reg"><button class="btn danger" id="b-wipe">세계 초기화</button></div>' : '') + '<div id="lerr" class="warn"></div>';
  $('title').querySelector('.hint').innerHTML = '싱글 플레이 (브라우저 안에서 서버가 돌아갑니다). 창을 닫아도 다음에 열면 비운 시간만큼 세계가 진행됩니다 (게임 1일 = 실제 1분, 최대 365일).<br>51km × 51km 대륙 · 14개국 · 76개 도시 · 133개 기술 (반중력·레일건·레이저·플라즈마까지)';
  const start = (mode) => { if (mode === 'cine' || mode === 'cine2' || mode === 'cine3') { C.autoCine = mode === 'cine3' ? 3 : mode === 'cine2' ? 2 : 1; mode = 'join'; } const n = $('lname').value.trim() || '지휘관'; C.pendingLogin = n; try { localStorage.setItem(LS_NAME, n); } catch (e) { /* */ } G.Net.send({ t: 'login', name: n, pass: 'local-play', mode: 'register', start: mode }); $('loading').textContent = '월드 생성 중...'; $('loading').classList.remove('hidden'); };
  $('b-reg-merc').onclick = () => start('merc');
  $('b-reg-join').onclick = () => start('join');
  $('b-cine').onclick = () => { if (has) { C.autoCine = 1; $('b-cont').click(); } else start('cine'); };
  $('b-cine2').onclick = () => { if (has) { C.autoCine = 2; $('b-cont').click(); } else start('cine2'); };
  $('b-cine3').onclick = () => { if (has) { C.autoCine = 3; $('b-cont').click(); } else start('cine3'); };
  if (has) {
    $('b-cont').onclick = () => { G.Net.send({ t: 'login', name, pass: 'local-play', mode: 'login' }); $('loading').textContent = '월드 생성 중...'; $('loading').classList.remove('hidden'); };
    $('b-wipe').onclick = () => G.UI.ask('저장된 세계와 캐릭터를 모두 삭제하고 새로 시작합니까?', () => { try { localStorage.removeItem(LS_W); localStorage.removeItem(LS_A); localStorage.removeItem(LS_NAME); } catch (e) { /* */ } location.reload(); });
  }
}
if (!LOCAL) {
  $('b-login').onclick = () => doLogin('login');
  $('b-reg-merc').onclick = () => doLogin('register', 'merc');
  $('b-reg-join').onclick = () => doLogin('register', 'join');
  try { $('lname').value = localStorage.getItem('bw_name') || ''; } catch (e) { /* */ }
  $('lpass').addEventListener('keydown', (e) => { if (e.key === 'Enter') doLogin('login'); });
}


// ============================================================ 모바일 터치 조작
if (C.touch) (function () {
  const root = document.createElement('div');
  root.id = 'touch';
  root.innerHTML = `
    <div id="tc-menu">
      <button data-k="nation">국가</button><button data-k="command">지휘</button><button data-k="tech">테크</button>
      <button data-k="career">내정보</button><button data-k="missions">임무</button><button data-k="map">지도</button><button data-k="cine">🎬</button><button data-k="cine2">⚡</button><button data-k="cine3">☠</button><button data-k="sat" id="tc-sat" style="display:none">🛰위성</button><button data-k="chat">채팅</button><button data-k="admin" id="tc-admin" style="display:none">관리자</button>
    </div>
    <div id="tc-stick"><div id="tc-knob"></div></div>
    <div id="tc-look"></div>
    <div id="tc-btns">
      <button class="tb big" data-hold="f1" id="tb-fire">사격</button>
      <button class="tb" data-hold="f2" id="tb-f2">무장2</button>
      <button class="tb" data-hold="f3" id="tb-f3">무장3</button>
      <button class="tb" data-hold="f4" id="tb-f4">무장4</button>
      <button class="tb" data-hold="Space" id="tb-up">점프</button>
      <button class="tb" data-hold="KeyX" id="tb-blink">대시</button>
      <button class="tb" data-hold="KeyZ" id="tb-warp">공간도약</button>
      <button class="tb" data-tap="ads" id="tb-ads">조준</button>
      <button class="tb big" data-hold="Hook" id="tb-hook" style="display:none">🪝앵커</button>
      <button class="tb" data-tap="odm" id="tb-odm" style="display:none">🪝입체기동</button>
      <button class="tb" data-tap="wdark" id="tb-wdark" style="display:none">🌑다크디멘션</button>
      <button class="tb" data-tap="wpod" id="tb-wpod" style="display:none">🦂마디출격</button>
      <button class="tb" data-tap="cpcd" id="tb-cpcd" style="display:none">🌑원거리포</button>
      <button class="tb" data-tap="wgate" id="tb-wgate" style="display:none">🌑게이트</button>
      <button class="tb" data-tap="wgatem" id="tb-wgatem" style="display:none">반사</button>
      <button class="tb" data-hold="ShiftLeft" id="tb-reel" style="display:none">고속감기</button>
      <button class="tb" data-hold="KeyB" id="tb-boost">부스트</button>
      <button class="tb" data-hold="KeyZ" id="tb-down">하강</button>
      <button class="tb" data-hold="ShiftLeft" id="tb-thr">추력+</button>
      <button class="tb" data-hold="ControlLeft" id="tb-thrd">추력−</button>
      <button class="tb" data-tap="enter" id="tb-enter">탑승</button>
      <button class="tb" data-tap="use" id="tb-use">상호</button>
      <button class="tb" data-tap="reload" id="tb-reload">장전</button>
      <button class="tb" data-tap="next" id="tb-next">무기</button>
      <button class="tb" data-toggle="ShiftLeft" id="tb-run">달리기</button>
      <button class="tb" data-tap="view" id="tb-view">시점</button>
      <button class="tb" data-tap="satfire" id="tb-sat" style="display:none">위성포</button>
      <button class="tb" data-tap="emerg" id="tb-emerg" style="display:none">🚨비상</button>
      <button class="tb" data-tap="hjump" id="tb-hjump" style="display:none">🌀도약</button>
      <button class="tb" data-tap="msboard" id="tb-msboard" style="display:none">🛸승선</button>
      <button class="tb" data-tap="crewup" id="tb-crewup">🪖분대탑승</button>
      <button class="tb" data-tap="sonar" id="tb-sonar" style="display:none">📡소나</button>
      <button class="tb" data-hold="KeyB" id="tb-shield" style="display:none">🛡방패</button>
      <button class="tb" data-hold="KeyQ" id="tb-mq" style="display:none">스킬Q</button>
      <button class="tb" data-hold="KeyF" id="tb-mf" style="display:none">스킬F</button>
      <button class="tb" data-hold="KeyC" id="tb-mc" style="display:none">돌진</button>
    </div>`;
  document.body.appendChild(root);
  C.locked = true;
  C.tstick = [0, 0];
  const stick = $('tc-stick'), knob = $('tc-knob');
  let sid = null, sc = null;
  const setStick = (dx, dy) => {
    const r = 55, l = Math.hypot(dx, dy), k = l > r ? r / l : 1;
    knob.style.transform = 'translate(' + dx * k + 'px,' + dy * k + 'px)';
    const nx = (dx * k) / r, ny = (dy * k) / r;
    C.tstick = [ny, nx];
    C.keys.KeyW = ny < -0.35; C.keys.KeyS = ny > 0.35; C.keys.KeyA = nx < -0.35; C.keys.KeyD = nx > 0.35;
  };
  stick.addEventListener('pointerdown', (e) => { sid = e.pointerId; sc = { x: e.clientX, y: e.clientY }; stick.setPointerCapture(sid); Audio.init(); e.preventDefault(); });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === sid) setStick(e.clientX - sc.x, e.clientY - sc.y); });
  const endStick = (e) => { if (e.pointerId !== sid) return; sid = null; setStick(0, 0); C.keys.KeyW = C.keys.KeyS = C.keys.KeyA = C.keys.KeyD = false; };
  stick.addEventListener('pointerup', endStick); stick.addEventListener('pointercancel', endStick);
  // 시점/조준 드래그 (전투기에서는 조종간)
  const look = $('tc-look');
  let lid = null, lp = null;
  look.addEventListener('pointerdown', (e) => { lid = e.pointerId; lp = { x: e.clientX, y: e.clientY }; look.setPointerCapture(lid); e.preventDefault(); });
  look.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lid) return;
    const dx = e.clientX - lp.x, dy = e.clientY - lp.y;
    lp = { x: e.clientX, y: e.clientY };
    const inJet = C.me && C.me.vt && G.VEHICLES[C.me.vt].kind === 'jet';
    if (inJet && !C.assist) { C.stick[0] = G.clamp(C.stick[0] + dy * 0.012, -1, 1); C.stick[1] = G.clamp(C.stick[1] + dx * 0.012, -1, 1); }
    else { C.yaw += dx * 0.0065; C.pitch = G.clamp(C.pitch - dy * 0.0055 * (C.invert ? -1 : 1), -1.35, 1.2); }
  });
  const endLook = (e) => { if (e.pointerId === lid) lid = null; };
  look.addEventListener('pointerup', endLook); look.addEventListener('pointercancel', endLook);
  // 버튼
  root.querySelectorAll('[data-hold]').forEach((b) => {
    const on = (v) => (e) => {
      e.preventDefault();
      const k = b.dataset.hold;
      if (k === 'f1') C.mouse.l = v; else if (k === 'f2') C.mouse.r = v; else if (k === 'f3') { if (C.me && C.me.mech) C.mouse.m = v; else C.keys.KeyX = v; } else if (k === 'f4') C.keys.KeyR = v; else C.keys[k] = v;
      b.classList.toggle('on', v);
    };
    b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); on(true)(e); Audio.init(); });
    b.addEventListener('pointerup', on(false)); b.addEventListener('pointercancel', on(false));
  });
  root.querySelectorAll('[data-toggle]').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); const k = b.dataset.toggle; C.keys[k] = !C.keys[k]; b.classList.toggle('on', C.keys[k]); }));
  root.querySelectorAll('[data-tap]').forEach((b) => b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const t = b.dataset.tap;
    if (t === 'enter') G.Net.act('enter');
    else if (t === 'use') useKey();
    else if (t === 'reload') G.Net.act('reload');
    else if (t === 'next' && C.me && C.me.odm) G.Net.act('odm', { op: 'weap' });
    else if (t === 'next') { const p = G.S.player; G.Net.act('weapon', { v: (p.cur + 1) % p.weapons.length }); }
    else if (t === 'odm') G.Net.act('odm', { op: 'toggle' });
    else if (t === 'cpcd') { G.UI.cpcMode = true; G.UI.openBigmap(); }
    else if (t === 'wgate') G.Net.act('darkGate');
    else if (t === 'wgatem') G.Net.act('warGate');
    else if (t === 'wdark') { if (C.me && C.me.wdark && C.me.wdark.open) G.Net.act('warDark', { op: 'close' }); else { G.UI.darkMode = true; G.UI.openBigmap(); } }
    else if (t === 'wpod') { const out = C.me && C.me.pods && C.me.pods.some((q) => 'thjs'.includes(q)); G.Net.act('pod', { op: out ? 'recall' : 'launch' }); }
    else if (t === 'view' && C.fireCam) C.fireCam = null;
    else if (t === 'view') { if (C.me && C.me.vt && G.VEHICLES[C.me.vt].kind === 'ship' && !G.VEHICLES[C.me.vt].mother) C.shipOut = !C.shipOut; else C.fp = !C.fp; }
    else if (t === 'ads') { C.ads = !C.ads; b.classList.toggle('on', C.ads); }
    else if (t === 'satfire') satFire();
    else if (t === 'emerg') G.Net.act('emergency');
    else if (t === 'msboard') G.Net.act('msBoard');
    else if (t === 'crewup') G.Net.act('crewUp');
    else if (t === 'sonar') G.Net.act('sonar');
    else if (t === 'hjump') { G.UI.jumpMode = true; G.UI.openBigmap(); }
  }));
  root.querySelectorAll('#tc-menu button').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.k, UI = G.UI;
    if (k === 'sat') { if (UI.modalKind === 'sat' && !$('modal').classList.contains('hidden')) UI.closeAll(); else UI.openSat(); }
    else if (k === 'map') { const bm = $('bigmap'); if (bm.classList.contains('hidden')) UI.openBigmap(); else bm.classList.add('hidden'); }
    else if (k === 'cine') G.Cine.start();
    else if (k === 'cine2') G.CineM.start();
    else if (k === 'cine3') G.CineD.start();
    else if (k === 'chat') { const ci = $('chatin'); ci.classList.remove('hidden'); ci.focus(); }
    else if (UI.open && UI.tab === k) UI.closeAll(); else UI.openPanel(k);
  }));
  // 상황별 버튼 표시 (0.25초마다)
  setInterval(() => {
    const me = C.me;
    root.style.display = C.built && me ? 'block' : 'none';
    if (!me) return;
    { const cs = G.UI.canSat(); $('tc-sat').style.display = cs ? '' : 'none'; $('tb-sat').style.display = cs ? '' : 'none'; const nn = G.S.nations[G.S.player.nation]; $('tb-emerg').style.display = nn && nn.techs.fut_emergency ? '' : 'none'; $('tb-hjump').style.display = G.UI.canHyper() ? '' : 'none'; $('tb-msboard').style.display = nn && nn.mother && !me.ab && !me.st ? '' : 'none'; $('tb-sonar').style.display = me.son ? '' : 'none'; $('tb-shield').style.display = me.sh && !me.v ? '' : 'none'; const sk = me.skc || {}; $('tb-mq').style.display = sk.q ? '' : 'none'; $('tb-mf').style.display = sk.f ? '' : 'none'; $('tb-mc').style.display = sk.c ? '' : 'none'; if (me.mech) $('tb-blink').style.display = ''; }
    const d = me.vt ? G.VEHICLES[me.vt] : null, kind = d ? d.kind : 'foot';
    const show = (id, v) => { $(id).style.display = v ? '' : 'none'; };
    const nw = d ? (me.ws || []).length : 0;
    show('tb-f2', nw > 1); show('tb-f3', nw > 2); show('tb-f4', nw > 3);
    if (d && me.ws) { $('tb-fire').textContent = G.WEAPONS[me.ws[0]] ? G.WEAPONS[me.ws[0]].name.slice(0, 5) : '사격'; ['tb-f2', 'tb-f3', 'tb-f4'].forEach((id, i) => { if (me.ws[i + 1]) $(id).textContent = G.WEAPONS[me.ws[i + 1]].name.slice(0, 5); }); }
    else $('tb-fire').textContent = '사격';
    const agMe = !!(G.S.nations[G.S.player.nation] && G.Sim.eff(G.S.nations[G.S.player.nation]).fly);
    show('tb-up', kind === 'foot' || kind === 'heli' || kind === 'mech' || (d && (d.vtol || d.sub)));
    show('tb-blink', (kind === 'foot' && agMe) || kind === 'mech');
    show('tb-warp', kind === 'foot' && agMe);
    { const nn0 = G.S.nations[G.S.player.nation], odmT = !!(nn0 && nn0.techs.inf_odm); show('tb-odm', kind === 'foot' && odmT); $('tb-odm').textContent = me.odm ? (me.odm.t === 'ap' ? '🪝대인형→해제' : '🪝→대인형/해제') : '🪝입체기동'; show('tb-hook', kind === 'foot' && !!me.odm); show('tb-reel', kind === 'foot' && !!me.odm); }
    show('tb-ads', kind === 'foot' && !me.odm);
    show('tb-wdark', !!me.war); if (me.wdark) $('tb-wdark').textContent = me.wdark.open ? '🌑포탈닫기' : me.wdark.go ? '🌑이동중' : me.wdark.cd ? '🌑' + me.wdark.cd + '초' : '🌑다크디멘션';
    show('tb-cpcd', !!me.anc && !me.anc.mad); show('tb-wgate', !!me.war); show('tb-wgatem', !!me.war); if (me.anc) $('tb-wgatem').textContent = me.anc.gate === 'flow' ? '흘려보내기' : '반사';
    show('tb-wpod', !!me.pods && !me.anc); if (me.pods) $('tb-wpod').textContent = me.pods.some((q) => 'thjs'.includes(q)) ? '🦂마디귀환' : '🦂마디출격';
    if (me.odm && C.ads) { C.ads = false; $('tb-ads').classList.remove('on'); }
    if (kind !== 'foot' && C.ads) { C.ads = false; $('tb-ads').classList.remove('on'); }
    show('tb-boost', !!(d && (d.hover || d.vtol || d.grav) && kind !== 'mech') || !!(d && d.gf && kind === 'mech'));
    $('tb-boost').textContent = d && d.grav ? '초공간' : '부스트';
    $('tb-up').textContent = kind === 'foot' ? (me.odm ? '💨가스분사' : '점프') : d && d.sub ? '부상' : '상승';
    show('tb-down', kind === 'heli' || (d && (d.vtol || d.sub || (kind === 'mech' && d.hover))));
    $('tb-down').textContent = d && d.sub ? '잠항' : '하강';
    $('tb-down').dataset.hold = kind === 'heli' ? 'ControlLeft' : 'KeyZ';
    show('tb-thr', kind === 'jet' || (kind === 'mech' && d.jugg)); show('tb-thrd', kind === 'jet' || (kind === 'mech' && d.jugg));
    show('tb-reload', kind === 'foot'); show('tb-next', kind === 'foot'); show('tb-run', kind === 'foot' && !me.odm);
    if (me.odm && C.keys.ShiftLeft && $('tb-run').classList.contains('on')) { C.keys.ShiftLeft = false; $('tb-run').classList.remove('on'); }
    $('tb-next').textContent = me.odm ? (me.odm.w === 'spear' ? '⚡뇌창' : me.odm.t === 'ap' ? '🔫산탄' : '🗡칼날') : '무기';
    $('tb-reload').textContent = me.odm && me.odm.t !== 'ap' ? '칼날교체' : '장전';
    $('tb-enter').textContent = d ? (kind === 'jet' ? '탈출' : kind === 'ship' ? '하선' : '하차') : '탑승';
    const np = kind === 'foot' ? nearPoints() : {};
    show('tb-use', !!(np.hq || np.armory || np.shop));
    $('tc-menu').style.display = G.UI.anyOpen() ? 'none' : '';
    $('tc-admin').style.display = G.S.player && G.S.player.admin ? '' : 'none';
  }, 250);
  // 세로 화면 안내
  const orient = () => { const p = innerHeight > innerWidth; document.body.classList.toggle('portrait', p); };
  addEventListener('resize', orient); orient();
})();
