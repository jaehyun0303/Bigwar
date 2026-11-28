// BIGWAR 3D 클라이언트 (Three.js). 게임 좌표 (x 동, y 남, z 고도) ↔ three (x, z, y)
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

const G = window.G, W = () => G.World;
const C = (G.Client = { snaps: [], ents: new Map(), projs: new Map(), me: null, offset: null, keys: {}, mouse: { l: false, r: false, m: false }, yaw: 0, pitch: -0.12, camDist: 4.5, fp: false, stick: [0, 0], locked: false, built: false, pid: null, sens: 0.0022, invert: false, lastSnapAt: 0, quality: 1 });
const $ = (id) => document.getElementById(id);
const toThree = (x, y, z, v) => (v || new THREE.Vector3()).set(x, z, y);

// ============================================================ 네트워크
const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host);
G.Net = {
  send(o) { if (ws.readyState === 1) ws.send(JSON.stringify(o)); },
  act(a, o) { G.Net.send(Object.assign({ t: 'act', a }, o || {})); },
};
ws.onclose = () => { G.UI && G.UI.toast('서버 연결이 끊겼습니다. 새로고침하세요.', 'bad'); };
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  switch (m.t) {
    case 'welcome': C.pid = m.pid; if (!C.built) buildWorld(m.seed); break;
    case 'state': G.S = m; G.S.player = m.me; G.World.ownerDirty = true; G.UI.onState(); break;
    case 's': onSnap(m); break;
    case 'toast': G.UI.toast(m.msg, m.type); break;
    case 'float': G.UI.float(m.msg); break;
    case 'hq': G.UI.openHQ(m.cid, m.offers); break;
    case 'chat': addChat(m.c); break;
    case 'chatlog': m.list.forEach(addChat); break;
    case 'loginErr': $('lerr').textContent = m.msg; break;
    case 'kicked': alert('다른 곳에서 접속하여 연결이 종료되었습니다.'); break;
  }
};
function doLogin(mode, start) {
  G.Net.send({ t: 'login', name: $('lname').value, pass: $('lpass').value, mode, start });
  try { localStorage.setItem('bw_name', $('lname').value); } catch (e) { /* */ }
}
$('b-login').onclick = () => doLogin('login');
$('b-reg-merc').onclick = () => doLogin('register', 'merc');
$('b-reg-join').onclick = () => doLogin('register', 'join');
try { $('lname').value = localStorage.getItem('bw_name') || ''; } catch (e) { /* */ }
$('lpass').addEventListener('keydown', (e) => { if (e.key === 'Enter') doLogin('login'); });

// ============================================================ 렌더러
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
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
scene.fog = new THREE.Fog(0xaebfd1, 900, 9000);
scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x4a4535, 1.1));
const sun = new THREE.DirectionalLight(0xfff1dc, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -140, right: 140, top: 140, bottom: -140, near: 1, far: 1200 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
scene.add(sun, sun.target);

// ============================================================ 월드 구축
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const world = { flags: [], cityGroup: new THREE.Group() };
function buildWorld(seed) {
  $('loading').classList.remove('hidden');
  setTimeout(() => {
    G.World.gen(seed);
    const Wd = W(), T = Wd.T, TT = Wd.TT;
    // ---- 지형 텍스처
    const PPT = 8, S = Wd.W * PPT;
    const groundTex = tex(S, S, (g) => {
      const col = { [TT.WATER]: '#3c4a3e', [TT.SAND]: '#c2b083', [TT.GRASS]: '#5d7a3c', [TT.FOREST]: '#3f5a2b', [TT.ROAD]: '#3a3b3e', [TT.BUILD]: '#55565a', [TT.BRIDGE]: '#3a3b3e', [TT.BASE]: '#7d7a6c', [TT.PLAZA]: '#9b958a', [TT.PARK]: '#5f8a42', [TT.RUNWAY]: '#2f3033' };
      for (let y = 0; y < Wd.H; y++) for (let x = 0; x < Wd.W; x++) {
        const i = y * Wd.W + x, t = Wd.tiles[i];
        let c = col[t];
        if (t === TT.GRASS) { const v = Wd.bh[i] % 3; c = ['#5d7a3c', '#61803f', '#587337'][v]; if (Wd.el[i] > 60) c = '#6e7650'; }
        g.fillStyle = c; g.fillRect(x * PPT, y * PPT, PPT, PPT);
      }
      // 도로 표식
      const isR = (x, y) => { const t = Wd.tile(x, y); return t === TT.ROAD || t === TT.BRIDGE; };
      g.fillStyle = '#d9cf7a';
      for (let y = 0; y < Wd.H; y++) for (let x = 0; x < Wd.W; x++) {
        if (!isR(x, y)) continue;
        const lr = isR(x - 1, y) || isR(x + 1, y), ud = isR(x, y - 1) || isR(x, y + 1);
        if (lr && !ud) { for (let k = 0; k < PPT; k += 4) g.fillRect(x * PPT + k, y * PPT + PPT / 2 - 0.3, 2, 0.6); }
        else if (ud && !lr) { for (let k = 0; k < PPT; k += 4) g.fillRect(x * PPT + PPT / 2 - 0.3, y * PPT + k, 0.6, 2); }
      }
      g.fillStyle = '#e8e8e8';
      for (const c of Wd.cities) {
        const rx = Math.floor(c.runway.x / T), ry = c.y;
        for (let k = 0; k < 18; k++) { const x = rx + c.runway.dir * k; if (k % 2 === 0) g.fillRect(x * PPT + 1, (ry + 1) * PPT - 0.5, 4, 1); }
        g.fillRect((c.runway.dir > 0 ? rx : rx) * PPT, ry * PPT + 1, 1.5, PPT * 2 - 2);
      }
      // 노이즈
      const img = g.getImageData(0, 0, S, S), d = img.data;
      for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 18; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
      g.putImageData(img, 0, 0);
    });
    groundTex.flipY = false;
    groundTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    groundTex.magFilter = THREE.LinearFilter;
    // ---- 지형 메시
    const NV = Wd.W + 1;
    const pos = new Float32Array(NV * NV * 3), uv = new Float32Array(NV * NV * 2);
    for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) {
      const k = j * NV + i;
      pos[k * 3] = i * T; pos[k * 3 + 1] = Wd.vh[k]; pos[k * 3 + 2] = j * T;
      uv[k * 2] = i / Wd.W; uv[k * 2 + 1] = j / Wd.H;
    }
    const idx = [];
    for (let j = 0; j < Wd.H; j++) for (let i = 0; i < Wd.W; i++) { const a = j * NV + i, b = a + 1, c = a + NV, d = c + 1; idx.push(a, c, b, b, c, d); }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    tg.setIndex(idx);
    tg.computeVertexNormals();
    const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.96 }));
    terrain.receiveShadow = true;
    scene.add(terrain);
    // 활주로·다리는 평평한 판
    const flat = new THREE.MeshStandardMaterial({ color: 0x8a8a8a, roughness: 0.9 });
    const runwayMat = new THREE.MeshStandardMaterial({ map: tex(1024, 64, (g, w, h) => { g.fillStyle = '#2e2f32'; g.fillRect(0, 0, w, h); g.fillStyle = '#ececec'; for (let x = 60; x < w - 60; x += 48) g.fillRect(x, h / 2 - 1.5, 26, 3); g.fillRect(0, 2, w, 2); g.fillRect(0, h - 4, w, 2); for (let k = 0; k < 8; k++) { g.fillRect(6, 6 + k * 7, 34, 4); g.fillRect(w - 40, 6 + k * 7, 34, 4); } }), roughness: 0.85 });
    for (const c of Wd.cities) {
      const L = 18 * T, cx = c.runway.x + c.runway.dir * (L / 2 - T / 2);
      const m = new THREE.Mesh(new THREE.BoxGeometry(L, 0.3, 2 * T), runwayMat);
      m.position.set(cx, c.elev + 0.12, c.runway.y); m.rotation.y = 0; m.receiveShadow = true;
      scene.add(m);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(6, 22, 6), flat); tower.position.set(cx, c.elev + 11, c.runway.y - 2.2 * T); tower.castShadow = true; scene.add(tower);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(9, 4, 9), new THREE.MeshStandardMaterial({ color: 0x223344, roughness: 0.2, metalness: 0.6 })); cab.position.set(cx, c.elev + 24, c.runway.y - 2.2 * T); scene.add(cab);
    }
    const bridges = [];
    for (let i = 0; i < Wd.tiles.length; i++) if (Wd.tiles[i] === TT.BRIDGE) bridges.push(i);
    if (bridges.length) {
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(T, 1.2, T), new THREE.MeshStandardMaterial({ color: 0x505258, roughness: 0.8 }), bridges.length);
      const mt = new THREE.Matrix4();
      bridges.forEach((i, k) => { mt.makeTranslation((i % Wd.W) * T + T / 2, Wd.el[i] - 0.6, Math.floor(i / Wd.W) * T + T / 2); im.setMatrixAt(k, mt); });
      im.receiveShadow = true; im.castShadow = true;
      scene.add(im);
    }
    // ---- 물
    const water = new THREE.Mesh(new THREE.PlaneGeometry(Wd.PW * 4, Wd.PH * 4), new THREE.MeshStandardMaterial({ color: 0x1d4a68, roughness: 0.06, metalness: 0.35, transparent: true, opacity: 0.93 }));
    water.rotation.x = -Math.PI / 2; water.position.set(Wd.PW / 2, 0, Wd.PH / 2);
    scene.add(water);
    world.water = water;
    // ---- 건물 (층수별 인스턴싱, 창문 텍스처)
    const wallImg = tex(64, 64, (g) => {
      g.fillStyle = '#c9c7c0'; g.fillRect(0, 0, 64, 64);
      g.fillStyle = '#b9b7b0'; g.fillRect(0, 54, 64, 10);
      for (let k = 0; k < 2; k++) { const gr = g.createLinearGradient(0, 10, 0, 50); gr.addColorStop(0, '#5d7486'); gr.addColorStop(1, '#25333f'); g.fillStyle = gr; g.fillRect(6 + k * 32, 10, 22, 40); }
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x6c6b68, roughness: 0.95 });
    const classes = new Map();
    for (let i = 0; i < Wd.tiles.length; i++) {
      if (Wd.tiles[i] !== TT.BUILD) continue;
      const floors = Math.max(2, Math.round(Wd.bht[i] / 3.5));
      if (!classes.has(floors)) classes.set(floors, []);
      classes.get(floors).push(i);
    }
    const tints = [0xffffff, 0xe8dcc8, 0xc8d4e0, 0xd8c0b0, 0xbfc6c9, 0xf0e8da, 0xa9b8c6];
    const mt = new THREE.Matrix4(), col = new THREE.Color();
    for (const [floors, list] of classes) {
      const t = wallImg.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, floors);
      const wm = new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, metalness: 0.05 });
      const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
      const im = new THREE.InstancedMesh(geo, [wm, wm, roofMat, roofMat, wm, wm], list.length);
      list.forEach((i, k) => {
        const x = (i % Wd.W) * T + T / 2, y = Math.floor(i / Wd.W) * T + T / 2, inset = 1.2 + (Wd.bh[i] % 4) * 0.5;
        mt.makeScale(T - inset * 2, floors * 3.5, T - inset * 2).setPosition(x, Wd.el[i] - 0.5, y);
        im.setMatrixAt(k, mt);
        im.setColorAt(k, col.setHex(tints[Wd.bh[i] % tints.length]));
      });
      im.castShadow = true; im.receiveShadow = true;
      scene.add(im);
    }
    // ---- 나무
    const trees = [];
    for (let i = 0; i < Wd.tiles.length; i++) {
      const t = Wd.tiles[i], h = Wd.bh[i];
      const n = t === TT.FOREST ? 2 + (h % 2) : t === TT.PARK ? (h % 3 === 0 ? 1 : 0) : t === TT.GRASS ? (h % 40 === 0 ? 1 : 0) : 0;
      for (let k = 0; k < n; k++) {
        const x = (i % Wd.W) * T + ((G.hash(i, k, 1) % 1000) / 1000) * T, y = Math.floor(i / Wd.W) * T + ((G.hash(i, k, 2) % 1000) / 1000) * T;
        trees.push([x, y, Wd.ground(x, y), 0.7 + (G.hash(i, k, 3) % 100) / 100]);
      }
    }
    const trunkG = new THREE.CylinderGeometry(0.25, 0.4, 4, 6); trunkG.translate(0, 2, 0);
    const canG = new THREE.ConeGeometry(3, 9, 7); canG.translate(0, 8, 0);
    const trunk = new THREE.InstancedMesh(trunkG, new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 }), trees.length);
    const canopy = new THREE.InstancedMesh(canG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), trees.length);
    trees.forEach(([x, y, z, s], k) => {
      mt.makeScale(s, s, s).setPosition(x, z, y);
      trunk.setMatrixAt(k, mt); canopy.setMatrixAt(k, mt);
      canopy.setColorAt(k, col.setHSL(0.26 + (k % 7) * 0.012, 0.45, 0.2 + (k % 5) * 0.025));
    });
    canopy.castShadow = true; trunk.castShadow = true;
    scene.add(trunk, canopy);
    // ---- 도시 시설
    buildCities();
    C.built = true;
    $('loading').classList.add('hidden');
    $('title').classList.add('hidden');
    $('hud').classList.remove('hidden');
    G.UI.toast('클릭해서 마우스를 잠그세요. Tab: 국가 · K: 작전 지휘 · M: 지도 · E: 탑승 · F: 청사/병기창/암시장', 'info');
  }, 30);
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
    world.flags.push({ c, mat: flagMat, flag });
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
function updateFlags() {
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
const WLEN = [0.35, 0.9, 1.1, 0.6, 0.85, 1.0, 1.3, 1.0];

function mkHuman(role, fac, colorIdx) {
  const g = new THREE.Group();
  const uni = role === 1 ? CIV[colorIdx % 8] : role === 3 ? '#2b2b2b' : new THREE.Color(natColor(fac)).lerp(new THREE.Color('#4a5a3a'), 0.55).getStyle();
  const m = mat(uni);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.55, 4, 8), m); torso.position.y = 1.15; torso.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), mat('#d9b38c')); head.position.y = 1.67; head.castShadow = true;
  g.add(torso, head);
  if (role !== 1) { const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(role === 3 ? '#111' : '#3a4630')); helmet.position.y = 1.7; g.add(helmet); }
  const legM = mat(role === 1 ? '#2d3540' : '#3b4230');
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
  g.userData = { legs: [l1, l2], arms, gun, chute };
  return g;
}

function mkVehicle(vt, fac, colorIdx) {
  const d = G.VEHICLES[vt], g = new THREE.Group(), u = {};
  const mil = new THREE.Color(natColor(fac)).lerp(new THREE.Color('#5b6246'), 0.6).getStyle();
  const camo = mat(vt === 'car' ? CARS[colorIdx % 8] : mil, { roughness: vt === 'car' ? 0.3 : 0.8, metalness: vt === 'car' ? 0.5 : 0.1 });
  const darkM = mat('#1d1d1d'), glass = mat('#1c2a36', { roughness: 0.1, metalness: 0.8 });
  const L = d.L, Wd = d.W, H = d.H;
  if (d.kind === 'ground') {
    if (vt === 'car' || vt === 'jeep') {
      const b = box(L, H * 0.45, Wd, camo); b.position.y = H * 0.4; g.add(b);
      const cab = box(L * 0.5, H * 0.38, Wd * 0.92, vt === 'car' ? glass : camo); cab.position.set(-L * 0.05, H * 0.8, 0); g.add(cab);
      for (const [x, z] of [[L * 0.32, Wd / 2], [L * 0.32, -Wd / 2], [-L * 0.32, Wd / 2], [-L * 0.32, -Wd / 2]]) { const w = cyl(0.36, 0.36, 0.25, darkM, 12); w.rotation.x = Math.PI / 2; w.position.set(x, 0.36, z); g.add(w); }
      if (vt === 'jeep') { const t = new THREE.Group(); t.position.set(-L * 0.1, H * 1.05, 0); const mg = cyl(0.06, 0.06, 1.4, darkM); mg.rotation.z = Math.PI / 2; mg.position.x = 0.6; const piv = new THREE.Group(); piv.add(mg); t.add(piv); g.add(t); u.turret = t; u.barrel = piv; }
    } else {
      if (d.tank || vt === 'apc') { for (const z of [Wd / 2 - 0.35, -Wd / 2 + 0.35]) { const tr = box(L, H * 0.38, 0.7, darkM); tr.position.set(0, H * 0.19, z); g.add(tr); } }
      const hull = box(L * 0.96, H * 0.42, Wd * 0.82, camo); hull.position.y = H * 0.48; g.add(hull);
      const glacis = box(L * 0.25, H * 0.3, Wd * 0.8, camo); glacis.position.set(L * 0.42, H * 0.5, 0); glacis.rotation.z = -0.5; g.add(glacis);
      const t = new THREE.Group(); t.position.set(-L * 0.05, H * 0.69, 0);
      const tur = vt === 'apc' ? box(L * 0.25, H * 0.25, Wd * 0.4, camo) : box(L * 0.42, H * 0.3, Wd * 0.62, camo);
      tur.position.y = H * 0.15; t.add(tur);
      const piv = new THREE.Group(); piv.position.set(L * 0.18, H * 0.15, 0);
      const bl = d.tank ? L * 0.55 : L * 0.3, br = d.tank ? 0.1 + (vt === 'mbt' || vt === 'mbt3' ? 0.05 : 0) : 0.05;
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
    // 고정익
    const gray = mat(new THREE.Color(natColor(fac)).lerp(new THREE.Color('#8a9099'), 0.75).getStyle(), { roughness: 0.45, metalness: 0.35 });
    const big = vt === 'bomber';
    const fus = cyl(H * (big ? 0.28 : 0.2), H * 0.16, L * 0.75, gray, 14); fus.rotation.z = -Math.PI / 2; fus.position.x = -L * 0.05; g.add(fus);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(H * (big ? 0.28 : 0.2), L * 0.22, 14), gray); nose.rotation.z = -Math.PI / 2; nose.position.x = L * 0.43; nose.castShadow = true; g.add(nose);
    const can = new THREE.Mesh(new THREE.SphereGeometry(H * 0.15, 12, 8), glass); can.scale.set(2.6, 1, 1); can.position.set(L * 0.22, H * 0.18, 0); g.add(can);
    const wingShape = new THREE.Shape();
    const span = d.W / 2, root = big ? L * 0.18 : L * 0.42, tip = big ? L * 0.08 : L * 0.08, sweep = big ? L * 0.05 : vt === 'prop' ? 0 : L * 0.3;
    wingShape.moveTo(0, 0); wingShape.lineTo(-sweep, span); wingShape.lineTo(-sweep - tip, span); wingShape.lineTo(-root, 0); wingShape.lineTo(0, 0);
    const wg = new THREE.ExtrudeGeometry(wingShape, { depth: 0.12, bevelEnabled: false });
    wg.rotateX(Math.PI / 2);
    const w1 = new THREE.Mesh(wg, gray); w1.position.set(L * (big ? 0.05 : 0.12), 0, 0); w1.castShadow = true;
    const w2 = w1.clone(); w2.scale.z = -1;
    g.add(w1, w2);
    const tailShape = new THREE.Shape(); tailShape.moveTo(0, 0); tailShape.lineTo(-L * 0.12, H * 0.9); tailShape.lineTo(-L * 0.2, H * 0.9); tailShape.lineTo(-L * 0.22, 0);
    const finG = new THREE.ExtrudeGeometry(tailShape, { depth: 0.1, bevelEnabled: false });
    const fin = new THREE.Mesh(finG, gray); fin.position.set(-L * 0.25, H * 0.1, vt === 'jet4' || vt === 'stealth' ? 0.9 : -0.05); fin.castShadow = true; g.add(fin);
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
const puffTex = tex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
const parts = [];
function puff(x, y, z, o) {
  if (parts.length > 700) return;
  const m = new THREE.SpriteMaterial({ map: puffTex, color: o.color || 0x888888, transparent: true, opacity: o.op || 0.6, depthWrite: false, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending });
  const s = new THREE.Sprite(m);
  toThree(x, y, z, s.position);
  s.scale.setScalar(o.size || 2);
  scene.add(s);
  parts.push({ s, life: o.life || 2, t: 0, grow: o.grow || 1, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0.6, op: o.op || 0.6, size: o.size || 2 });
}
const lights = [];
function flash(x, y, z, int, dist) {
  const l = new THREE.PointLight(0xffaa55, int, dist, 2);
  toThree(x, y, z + 2, l.position);
  scene.add(l);
  lights.push({ l, t: 0 });
  if (lights.length > 6) { const o = lights.shift(); scene.remove(o.l); }
}
const wrecks = [];
function onFx(f) {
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
    for (let i = 0; i < 60; i++) puff(x + G.rand(-200, 200), y + G.rand(-200, 200), z + G.rand(0, 400), { color: i % 2 ? 0xffc070 : 0x5a4a3a, add: i % 2 === 1, op: 0.9, size: 120, life: 12, grow: 2, vz: 25 });
    flash(x, y, z + 300, 100000, 8000);
    G.UI.nukeFlash();
    Audio.boom(0, 100);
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
  C.me = m.me;
  C.projSnap = { list: m.p, recv: now };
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
    if (!r || r.sig !== b[0] + (b[0] === 'v' ? b[2] : b[9])) {
      if (r) scene.remove(r.obj);
      const obj = b[0] === 'h' ? mkHuman(b[9], b[8], typeof b[12] === 'number' ? b[12] : 0) : mkVehicle(b[2], b[12], b[15]);
      r = { obj, sig: b[0] + (b[0] === 'v' ? b[2] : b[9]), type: b[0], fac: b[0] === 'h' ? b[8] : b[12] };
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
      if (u.barrel) u.barrel.rotation.z = b[10];
      if (u.rotor) { u.rotor.rotation.y += 0.6; u.trotor.rotation.z += 0.8; }
      if (u.prop) u.prop.rotation.x += 0.9;
      if (u.ab) { const s = G.clamp(b[14] / d.speed, 0.2, 1.2); u.ab.scale.set(1, s * 1.5, 1); u.ab.material.opacity = 0.4 + s * 0.4; }
      if (b[11] < 0.3 && Math.random() < 0.15) puff(x, y, z + 1, { color: 0x222222, op: 0.6, size: 3, life: 2.5, grow: 2, vz: 2 });
      r.pos = { x, y, z }; r.name = b[17]; r.vt = b[2];
    }
  }
  for (const [id, r] of C.ents) if (!seen.has(id)) { scene.remove(r.obj); C.ents.delete(id); }
  // 투사체
  if (C.projSnap) {
    const dt = now - C.projSnap.recv, seenP = new Set();
    for (const p of C.projSnap.list) {
      seenP.add(p[0]);
      let r = C.projs.get(p[0]);
      if (!r) { r = { obj: mkProj(p[1]), kind: p[1] }; scene.add(r.obj); C.projs.set(p[0], r); if (p[1] === 0 && Math.random() < 0.3) Audio.shot(camera.position.distanceTo(toThree(p[2], p[3], p[4])), 0); else if (p[1] !== 0) Audio.shot(camera.position.distanceTo(toThree(p[2], p[3], p[4])), 1); }
      const x = p[2] + p[5] * dt, y = p[3] + p[6] * dt, z = p[4] + p[7] * dt - (p[1] === 4 || p[1] === 2 ? 4.9 * dt * dt : 0);
      r.obj.position.set(x, z, y);
      _v.set(x + p[5], z + p[7], y + p[6]);
      r.obj.lookAt(_v);
      if ((p[1] === 1 || p[1] === 3) && Math.random() < 0.7) puff(x, y, z, { color: 0xcccccc, op: 0.5, size: 1.2, life: 1.5, grow: 2, vz: 0.2 });
    }
    for (const [id, r] of C.projs) if (!seenP.has(id)) { scene.remove(r.obj); C.projs.delete(id); }
  }
}

// ============================================================ 입력
const view = renderer.domElement;
view.addEventListener('click', () => { if (!G.UI.anyOpen() && C.built) view.requestPointerLock(); });
document.addEventListener('pointerlockchange', () => { C.locked = document.pointerLockElement === view; $('clickhint').style.display = C.locked || !C.built ? 'none' : 'block'; });
document.addEventListener('mousemove', (e) => {
  if (!C.locked) return;
  const inJet = C.me && C.me.vt && G.VEHICLES[C.me.vt].kind === 'jet';
  if (inJet) {
    C.stick[0] = G.clamp(C.stick[0] + e.movementY * 0.004 * (C.invert ? 1 : -1) * -1, -1, 1);
    C.stick[1] = G.clamp(C.stick[1] + e.movementX * 0.004, -1, 1);
  } else {
    C.yaw += e.movementX * C.sens;
    C.pitch = G.clamp(C.pitch - e.movementY * C.sens * (C.invert ? -1 : 1), -1.35, 1.2);
  }
});
document.addEventListener('mousedown', (e) => { if (!C.locked) return; if (e.button === 0) C.mouse.l = true; if (e.button === 2) C.mouse.r = true; if (e.button === 1) C.mouse.m = true; Audio.init(); });
document.addEventListener('mouseup', (e) => { if (e.button === 0) C.mouse.l = false; if (e.button === 2) C.mouse.r = false; if (e.button === 1) C.mouse.m = false; });
document.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('wheel', (e) => { if (!C.locked) return; C.camDist = G.clamp(C.camDist * (e.deltaY > 0 ? 1.12 : 0.9), 2.5, 60); });
addEventListener('keydown', (e) => {
  const tag = e.target.tagName;
  const chatIn = $('chatin');
  if (e.target === chatIn) {
    if (e.key === 'Enter') { const v = chatIn.value.trim(); if (v) G.Net.send({ t: 'chat', msg: v, ch: C.chatCh }); chatIn.value = ''; chatIn.blur(); chatIn.classList.add('hidden'); view.requestPointerLock(); }
    else if (e.key === 'Escape') { chatIn.blur(); chatIn.classList.add('hidden'); }
    else if (e.key === 'Tab') { e.preventDefault(); C.chatCh = C.chatCh === 'nation' ? 'all' : 'nation'; chatIn.placeholder = C.chatCh === 'nation' ? '[국가 채널]' : '[전체 채널]'; }
    return;
  }
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') { if (e.key === 'Escape') e.target.blur(); return; }
  if (!C.built || !G.S) return;
  const UI = G.UI;
  if (e.code === 'Escape') { UI.closeAll(); return; }
  if (e.code === 'Enter') { C.keys = {}; chatIn.classList.remove('hidden'); document.exitPointerLock(); setTimeout(() => chatIn.focus(), 0); return; }
  const panelKey = { Tab: 'nation', KeyT: 'tech', KeyC: 'career', KeyJ: 'missions', KeyK: 'command' }[e.code];
  if (panelKey && !(e.code === 'KeyC' && C.me && C.me.vt)) { e.preventDefault(); if (UI.open && UI.tab === panelKey) UI.closeAll(); else { document.exitPointerLock(); UI.openPanel(panelKey); } return; }
  if (e.code === 'KeyM') { const bm = $('bigmap'); if (bm.classList.contains('hidden')) { document.exitPointerLock(); UI.openBigmap(); } else bm.classList.add('hidden'); return; }
  if (UI.anyOpen()) return;
  C.keys[e.code] = true;
  if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
  const inJet = C.me && C.me.vt && G.VEHICLES[C.me.vt].kind === 'jet';
  if (e.code === 'KeyE' && !inJet) G.Net.act('enter');
  if (e.code === 'KeyG') G.Net.act('enter');
  if (e.code === 'KeyF') useKey();
  if (e.code === 'KeyV') C.fp = !C.fp;
  if (e.code === 'KeyR' && !(C.me && C.me.v)) G.Net.act('reload');
  if (/^Digit[1-8]$/.test(e.code) && !(C.me && C.me.v)) G.Net.act('weapon', { v: +e.code.slice(5) - 1 });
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
  return out;
}
G.Client.nearPoints = nearPoints;
function useKey() {
  if (!C.me || C.me.v) return;
  const np = nearPoints();
  document.exitPointerLock();
  if (np.hq) G.Net.act('hq');
  else if (np.armory) G.UI.openArmory(np.armory.id);
  else if (np.shop) G.UI.openShop(np.shop.id);
}

// 조준점: 카메라 중심 광선 → 지형/건물/엔티티
const camDir = new THREE.Vector3();
function aimPoint() {
  camera.getWorldDirection(camDir);
  const o = camera.position;
  const ox = o.x, oy = o.z, oz = o.y, dx = camDir.x, dy = camDir.z, dz = camDir.y;
  let best = 1500;
  for (const [id, r] of C.ents) {
    if (!r.pos || id === (C.me && C.me.e) || id === (C.me && C.me.v)) continue;
    const cz = r.type === 'h' ? r.pos.z + 0.9 : r.pos.z + 1, rad = r.type === 'h' ? 0.5 : Math.max(G.VEHICLES[r.vt].L, 4) * 0.4;
    const fx = r.pos.x - ox, fy = r.pos.y - oy, fz = cz - oz, t = fx * dx + fy * dy + fz * dz;
    if (t < 0 || t > best) continue;
    const d2 = fx * fx + fy * fy + fz * fz - t * t;
    if (d2 < rad * rad) best = t;
  }
  let t = 0.5;
  while (t < best) {
    if (W().blocked3(ox + dx * t, oy + dy * t, oz + dz * t) || oz + dz * t < 0) { best = t; break; }
    t += t < 60 ? 0.5 : t < 300 ? 2 : 5;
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
  const sp = G.clamp(C.stick[0] + (k.KeyS ? 1 : 0) - (k.KeyW ? 1 : 0), -1, 1);
  const sr = G.clamp(C.stick[1] + (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0), -1, 1);
  const sy = (k.KeyE ? 1 : 0) - (k.KeyQ ? 1 : 0);
  G.Net.send({
    t: 'in', k: { w: !!k.KeyW, a: !!k.KeyA, s: !!k.KeyS, d: !!k.KeyD, shift: !!(k.ShiftLeft || k.ShiftRight), ctrl: !!(k.ControlLeft || k.ControlRight || k.KeyC), space: !!k.Space },
    f1: C.mouse.l && C.locked, f2: C.mouse.r && C.locked && !!C.me.v, f3: (C.mouse.m || k.KeyX || (inJet && k.Space)) && C.locked,
    aim: C.aim, cy: C.yaw, cp: C.pitch, st: [sp, sr, sy],
  });
}

// ============================================================ 카메라
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function updateCamera(dt) {
  const me = C.me;
  if (!me) return;
  const myV = me.v ? C.ents.get(me.v) : null, myH = C.ents.get(me.e);
  const fo = myV || myH;
  if (!fo || !fo.pos) return;
  const p = fo.pos;
  const d = myV ? G.VEHICLES[me.vt] : null;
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
    const yawNow = Math.atan2(f.z, f.x);
    C.yaw = yawNow; C.pitch = Math.asin(G.clamp(f.y, -1, 1));
    C.aim = [p.x + f.x * 800, p.y + f.z * 800, p.z + f.y * 800];
    return;
  }
  camera.up.set(0, 1, 0);
  const cy = C.yaw, cp = C.pitch;
  const dir = new THREE.Vector3(Math.cos(cp) * Math.cos(cy), Math.sin(cp), Math.cos(cp) * Math.sin(cy));
  const right = new THREE.Vector3(-Math.sin(cy), 0, Math.cos(cy));
  let target, dist;
  if (d) { target = toThree(p.x, p.y, p.z + d.H + 1.5); dist = Math.max(d.L * 1.4, 8) + C.camDist * 1.5; }
  else { target = toThree(p.x, p.y, p.z + 1.6); dist = C.camDist; }
  if (C.fp && !d) { camera.position.copy(target).addScaledVector(dir, 0.3); camera.lookAt(target.clone().addScaledVector(dir, 10)); }
  else {
    const off = d ? 0 : 0.7;
    let want = target.clone().addScaledVector(dir, -dist).addScaledVector(right, off);
    // 카메라 충돌
    const steps = 20;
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
    if (!r.pos || id === (me && me.e) || id === (me && me.v) || n > 40) continue;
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
function flightHud() {
  const me = C.me, fh = $('flighthud');
  const inJet = me && me.vt && G.VEHICLES[me.vt].kind === 'jet';
  fh.classList.toggle('hidden', !inJet);
  $('crosshair').style.display = inJet || !me || me.dead ? 'none' : 'block';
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
let lastShot = 0;
Audio.shot = (dist, heavy) => { const t = performance.now(); if (t - lastShot < 40) return; lastShot = t; Audio.noise(heavy ? 0.3 : 0.09, (heavy ? 0.2 : 0.12) / (1 + dist / 60), heavy ? 900 : 2600); };
Audio.boom = (dist, r) => Audio.noise(0.4 + r * 0.05, 0.35 / (1 + dist / (80 + r * 20)), 300);

// ============================================================ 메인 루프
let last = performance.now();
function frame() {
  requestAnimationFrame(frame);
  const tnow = performance.now(), dt = Math.min(0.05, (tnow - last) / 1000);
  last = tnow;
  if (!C.built) { renderer.render(scene, camera); return; }
  const now = tnow / 1000;
  try {
    updateEntities(now);
    updateCamera(dt);
    sendInput(dt);
    // 그림자 카메라 추적
    const tgt = C.me && C.ents.get(C.me.v || C.me.e);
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
    for (let i = lights.length - 1; i >= 0; i--) { const l = lights[i]; l.t += dt; l.l.intensity *= 0.85; if (l.t > 0.6) { scene.remove(l.l); lights.splice(i, 1); } }
    for (let i = wrecks.length - 1; i >= 0; i--) { const w = wrecks[i]; w.t += dt; if (Math.random() < 0.05) puff(w.x, w.y, w.z + 2, { color: 0x2a2a2a, op: 0.5, size: 3, life: 4, grow: 2.5, vz: 3 }); if (w.t > 40) { scene.remove(w.m); wrecks.splice(i, 1); } }
    if (Math.floor(tnow / 200) !== Math.floor((tnow - dt * 1000) / 200)) { updateFlags(); G.UI.hud(); }
    sky.position.copy(camera.position);
    labels();
    flightHud();
    renderer.render(scene, camera);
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
