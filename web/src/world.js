// FI27 - KOTA (open world): jalan-jalan bebas, gandengan dengan pasangan, naik kendaraan, datangi tempat-tempat
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildFighter, Animator, GFX, disposeObject } from './fighter.js';
import { icon } from './icons.js';
import { audio } from './audio.js';
import { esc } from './ui.js';
import { formatRp, pick, rand, clamp, randomAppearance, TIERS } from './data.js';
import * as Life from './life.js';
import { openPhone } from './phone.js';

const N = 5, BLOCK = 34, ROAD = 12, CELL = BLOCK + ROAD, HALF = N * CELL / 2;
const bc = i => (i - (N - 1) / 2) * CELL;           // pusat blok
const groundY = (x, z) => {
  const i = Math.round(x / CELL + (N - 1) / 2), j = Math.round(z / CELL + (N - 1) / 2);
  return i >= 0 && i < N && j >= 0 && j < N && Math.abs(x - bc(i)) < BLOCK / 2 && Math.abs(z - bc(j)) < BLOCK / 2 ? 0.18 : 0;
};
const HOLD = { sx: 0.15, pz: -0.46, py: 0, cz: 0.46, cy: 0, ex: -0.15, side: 0.48 };
const lerpAngle = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * Math.min(1, k); };

const PLACES = [
  { id: 'rumah', name: 'RUMAH', bi: 1, bj: 2, col: '#d9c3a0', h: 9, ic: 'home' },
  { id: 'hotel', name: 'HOTEL BINTANG 5', bi: 3, bj: 2, col: '#2a3550', h: 34, ic: 'heart' },
  { id: 'gym', name: 'FI27 GYM', bi: 2, bj: 1, col: '#3a3a3a', h: 10, ic: 'dumbbell' },
  { id: 'restoran', name: 'RESTORAN', bi: 2, bj: 3, col: '#7a2a1a', h: 8, ic: 'star' },
  { id: 'dealer', name: 'DEALER MOBIL', bi: 1, bj: 1, col: '#c8ccd4', h: 9, ic: 'bolt' },
  { id: 'mall', name: 'MALL', bi: 3, bj: 3, col: '#e8e0d0', h: 16, ic: 'money' },
  { id: 'bank', name: 'BANK & INVESTASI', bi: 3, bj: 1, col: '#1a4a3a', h: 26, ic: 'chart' },
  { id: 'agensi', name: 'AGENSI BRAND', bi: 1, bj: 3, col: '#4a1a5a', h: 20, ic: 'camera' },
  { id: 'arena', name: 'ARENA FI27', bi: 0, bj: 2, col: '#8a1010', h: 14, ic: 'trophy', big: true },
  { id: 'properti', name: 'AGEN PROPERTI', bi: 4, bj: 2, col: '#5a4a2a', h: 12, ic: 'home' },
  { id: 'nikah', name: 'GEDUNG PERNIKAHAN', bi: 2, bj: 0, col: '#f4f0ea', h: 11, ic: 'heart' },
  { id: 'kafe', name: 'KAFE', bi: 2, bj: 4, col: '#6a4a2a', h: 7, ic: 'mic' },
];

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function signTex(text, col) {
  return canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#111'; g.fillRect(0, 0, w, h); g.strokeStyle = col; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#fff'; g.font = `900 ${text.length > 12 ? 44 : 60}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2);
  });
}
function mat(color, rough = 0.8, extra = {}) {
  return GFX.quality === 'low' ? new THREE.MeshLambertMaterial({ color, ...(extra.emissive ? { emissive: extra.emissive } : {}) }) : new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
}
// kotak dengan UV dalam satuan meter (jendela tidak melar) + warna per-vertex
function boxUV(w, h, d, color, su = 4, sv = 3.5) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv, col = new THREE.Color(color);
  const dims = [[d, h], [d, h], [0, 0], [0, 0], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k, [fw, fh] = dims[f];
    if (!fw) uv.setXY(i, 0.02, 0.02); else uv.setXY(i, uv.getX(i) * fw / su, uv.getY(i) * fh / sv);
  }
  const c = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < c.length; i += 3) { c[i] = col.r; c[i + 1] = col.g; c[i + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
function colored(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo; const col = new THREE.Color(color);
  const c = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < c.length; i += 3) { c[i] = col.r; c[i + 1] = col.g; c[i + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}
// model kendaraan sederhana (satu draw call)
function vehicleMesh(color, kind = 'mobil') {
  const parts = [];
  const add = (geo, c, x, y, z, rx = 0, rz = 0) => { geo.rotateX(rx); geo.rotateZ(rz); geo.translate(x, y, z); parts.push(colored(geo, c)); };
  if (kind === 'motor') {
    add(new THREE.BoxGeometry(0.3, 0.35, 1.5), color, 0, 0.6, 0);
    add(new THREE.BoxGeometry(0.25, 0.12, 0.6), '#111', 0, 0.82, -0.2);
    for (const z of [-0.62, 0.62]) add(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 14), '#151515', 0, 0.3, z, 0, Math.PI / 2);
    add(new THREE.BoxGeometry(0.6, 0.05, 0.05), '#222', 0, 1.0, 0.55);
    add(new THREE.SphereGeometry(0.08, 8, 6), '#fff8d0', 0, 0.78, 0.8);
    // pengendara siluet
    add(new THREE.BoxGeometry(0.42, 0.6, 0.3), '#1a1a22', 0, 1.15, -0.15);
    add(new THREE.SphereGeometry(0.17, 10, 8), color, 0, 1.6, -0.1);
  } else if (kind === 'sport') {
    add(new THREE.BoxGeometry(1.95, 0.42, 4.4), color, 0, 0.45, 0);
    add(new THREE.BoxGeometry(1.9, 0.18, 1.3), color, 0, 0.6, 1.4, -0.12);
    add(new THREE.BoxGeometry(1.5, 0.38, 1.7), '#141a22', 0, 0.82, -0.35);
    add(new THREE.BoxGeometry(1.8, 0.06, 0.4), '#111', 0, 1.0, -2.05);
    for (const x of [-0.7, 0.7]) add(new THREE.BoxGeometry(0.06, 0.3, 0.06), '#111', x, 0.82, -2.05);
    for (const x of [-0.9, 0.9]) for (const z of [-1.4, 1.4]) add(new THREE.CylinderGeometry(0.34, 0.34, 0.3, 16), '#111', x, 0.34, z, 0, Math.PI / 2);
    for (const x of [-0.65, 0.65]) { add(new THREE.BoxGeometry(0.4, 0.08, 0.05), '#fff8d0', x, 0.55, 2.21); add(new THREE.BoxGeometry(0.5, 0.08, 0.05), '#ff2020', x, 0.55, -2.21); }
  } else {
    add(new THREE.BoxGeometry(1.8, 0.6, 4.2), color, 0, 0.55, 0);
    add(new THREE.BoxGeometry(1.6, 0.55, 2.1), '#1a2028', 0, 1.1, -0.25);
    add(new THREE.BoxGeometry(1.62, 0.08, 2.0), color, 0, 1.4, -0.25);
    for (const x of [-0.85, 0.85]) for (const z of [-1.35, 1.35]) add(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14), '#111', x, 0.36, z, 0, Math.PI / 2);
    for (const x of [-0.6, 0.6]) { add(new THREE.BoxGeometry(0.35, 0.14, 0.05), '#fff8d0', x, 0.65, 2.11); add(new THREE.BoxGeometry(0.35, 0.12, 0.05), '#ff2020', x, 0.65, -2.11); }
  }
  const m = new THREE.Mesh(mergeGeometries(parts), mat('#ffffff', 0.45, { vertexColors: true, metalness: 0.3 }));
  if (GFX.quality === 'low') m.material.vertexColors = true;
  m.castShadow = GFX.shadows;
  return m;
}

class Walker {
  constructor(app, outfit, pose = 'stand') {
    const { root, J } = buildFighter(app, { outfit });
    this.root = root; this.J = J; this.anim = new Animator(J, pose);
    this.pos = new THREE.Vector3(); this.yaw = 0; this.speed = 0;
  }
  update(dt) {
    this.anim.move.f = this.speed / 1.5;
    this.pos.y += (groundY(this.pos.x, this.pos.z) - this.pos.y) * Math.min(1, dt * 12);
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; this.anim.update(dt);
  }
}

export class World {
  constructor(game, opts = {}) {
    this.game = game; this.opts = opts;
    this.c = game.career; this.L = Life.ensureLife(this.c);
    this.scene = new THREE.Scene(); this.scene.environment = game.envMap || null;
    this.colliders = []; this.zones = []; this.npcs = []; this.cars = [];
    this.hour = opts.hour ?? 17.2; this.t = 0;
    this.camYaw = Math.PI; this.camPitch = 0.32; this.camDist = 5.2;
    this.camPos = new THREE.Vector3(); this.camLook = new THREE.Vector3(); this.camInit = false;
    this.frozen = false; this.run = false; this.driving = false;
    this.build();
    this.spawnPlayer();
    this.buildHud();
    audio.startMusic('menu'); audio.setCrowd(0.05, 0.02);
    game.backFn = () => this.askExit();
  }

  // ================= dunia =================
  build() {
    const S = this.scene;
    S.background = new THREE.Color('#87b5e8'); S.fog = new THREE.Fog(S.background, 60, 170);
    this.hemi = new THREE.HemisphereLight('#dfe8ff', '#4a4032', 0.9); S.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff1d6', 2.4); this.sun.position.set(30, 50, 20);
    if (GFX.shadows) {
      this.sun.castShadow = true; const sm = GFX.quality === 'high' ? 2048 : 1024; this.sun.shadow.mapSize.set(sm, sm);
      const cam = this.sun.shadow.camera; cam.left = -22; cam.right = 22; cam.top = 22; cam.bottom = -22; cam.near = 1; cam.far = 140;
      this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03;
    }
    S.add(this.sun); S.add(this.sun.target);
    // tanah aspal
    const asphalt = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#3a3c40'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1800; i++) { const v = 50 + Math.random() * 25; g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } });
    asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping; asphalt.repeat.set(60, 60);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 120, HALF * 2 + 120), mat('#ffffff', 0.95, { map: asphalt }));
    if (ground.material.isMeshLambertMaterial) ground.material.map = asphalt;
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; S.add(ground);
    // marka jalan putus-putus
    const dash = canvasTex(64, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#f2f2f2'; g.fillRect(26, 0, 12, 128); });
    dash.wrapT = THREE.RepeatWrapping;
    const dashM = new THREE.MeshBasicMaterial({ map: dash, transparent: true, depthWrite: false });
    const roads = [];
    for (let k = 0; k <= N; k++) {
      const p = -HALF + k * CELL;
      const a = new THREE.PlaneGeometry(0.5, HALF * 2); a.rotateX(-Math.PI / 2); a.translate(p, 0.02, 0); roads.push(a);
      const b = new THREE.PlaneGeometry(0.5, HALF * 2); b.rotateX(-Math.PI / 2); b.rotateY(Math.PI / 2); b.translate(0, 0.02, p); roads.push(b);
    }
    for (const r of roads) { const uv = r.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * HALF * 2 / 6); }
    S.add(new THREE.Mesh(mergeGeometries(roads), dashM));
    // trotoar + bangunan umum (digabung)
    const winTex = canvasTex(128, 112, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#28323e'; g.fillRect(18, 22, 92, 62); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(18, 22, 30, 62); g.fillStyle = '#d8d8d8'; g.fillRect(0, h - 8, w, 8); });
    const winEm = canvasTex(512, 448, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { if (Math.random() < 0.45) { g.fillStyle = pick(['#ffd88a', '#fff2c8', '#ffe0a0', '#cfe6ff']); g.fillRect(x * 128 + 18, y * 112 + 22, 92, 62); } } });
    for (const t of [winTex, winEm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
    winEm.repeat.set(0.25, 0.25);
    this.bldMat = GFX.quality === 'low' ? new THREE.MeshLambertMaterial({ map: winTex, vertexColors: true, emissive: '#ffffff', emissiveMap: winEm, emissiveIntensity: 0 })
      : new THREE.MeshStandardMaterial({ map: winTex, vertexColors: true, roughness: 0.75, emissive: '#ffffff', emissiveMap: winEm, emissiveIntensity: 0 });
    const walks = [], blds = [], green = [];
    const PAL = ['#c9b79c', '#9aa6b2', '#d8d2c4', '#b5654a', '#7d8a96', '#e0c9a6', '#8f9e8b', '#c7c0d8', '#a3816a', '#d4d4d4'];
    const placeAt = {}; for (const p of PLACES) placeAt[p.bi + ',' + p.bj] = p;
    const treePos = [], lampPos = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x = bc(i), z = bc(j);
      const sw = new THREE.BoxGeometry(BLOCK, 0.18, BLOCK); sw.translate(x, 0.09, z); walks.push(colored(sw, '#7e7b74'));
      // lampu & pohon di sudut / tepi
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lampPos.push([x + dx * (BLOCK / 2 - 0.8), z + dz * (BLOCK / 2 - 0.8)]);
      for (let k = -1; k <= 1; k += 2) { treePos.push([x + k * 8, z - BLOCK / 2 + 1.2]); treePos.push([x + k * 8, z + BLOCK / 2 - 1.2]); }
      if (i === 2 && j === 2) { // taman kota
        const gr = new THREE.BoxGeometry(BLOCK - 4, 0.22, BLOCK - 4); gr.translate(x, 0.1, z); green.push(colored(gr, '#3f8a3a'));
        for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; treePos.push([x + Math.cos(a) * 11, z + Math.sin(a) * 11]); }
        continue;
      }
      const P = placeAt[i + ',' + j];
      if (P) continue;
      // 2-4 bangunan per blok
      const cnt = 2 + ((i * 7 + j * 3) % 3);
      const inner = BLOCK - 7;
      for (let k = 0; k < cnt; k++) {
        const w = inner / cnt - 1.5, d = inner * rand(0.55, 0.9), h = Math.round(rand(6, i === 2 || j === 2 ? 22 : 40) / 3.5) * 3.5;
        const bx = x - inner / 2 + (k + 0.5) * (inner / cnt), bz = z + rand(-2, 2);
        const g = boxUV(w, h, d, pick(PAL)); g.translate(bx, h / 2 + 0.18, bz); blds.push(g);
        this.colliders.push({ x0: bx - w / 2, x1: bx + w / 2, z0: bz - d / 2, z1: bz + d / 2 });
      }
    }
    const walkMesh = new THREE.Mesh(mergeGeometries(walks), mat('#ffffff', 0.9, { vertexColors: true })); walkMesh.receiveShadow = true; S.add(walkMesh);
    if (green.length) { const gm = new THREE.Mesh(mergeGeometries(green), mat('#ffffff', 1, { vertexColors: true })); gm.receiveShadow = true; S.add(gm); }
    const bm = new THREE.Mesh(mergeGeometries(blds), this.bldMat); bm.castShadow = GFX.shadows; bm.receiveShadow = true; S.add(bm);
    // air mancur taman
    const fx = bc(2), fz = bc(2);
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.3, 0.6, 28), mat('#d8d4cc', 0.6)); pool.position.set(fx, 0.3, fz); S.add(pool);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.7, 0.1, 28), mat('#3a8ad8', 0.1, { metalness: 0.2 })); water.position.set(fx, 0.58, fz); S.add(water);
    this.fountain = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.5, 2.6, 10), new THREE.MeshBasicMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.55 })); this.fountain.position.set(fx, 1.9, fz); S.add(this.fountain);
    this.colliders.push({ x0: fx - 4.3, x1: fx + 4.3, z0: fz - 4.3, z1: fz + 4.3 });
    // pohon (instanced)
    const trunkG = new THREE.CylinderGeometry(0.15, 0.22, 2.2, 6); trunkG.translate(0, 1.1, 0);
    const crownG = new THREE.IcosahedronGeometry(1.5, 0); crownG.translate(0, 3.1, 0);
    const tr = new THREE.InstancedMesh(trunkG, mat('#5a3d24'), treePos.length), cr = new THREE.InstancedMesh(crownG, mat('#2f7a34', 0.9, { flatShading: true }), treePos.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    treePos.forEach(([x, z], k) => { const s = rand(0.85, 1.25); sc.set(s, s, s); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand(0, 6)); m4.compose(new THREE.Vector3(x, 0.18, z), q, sc); tr.setMatrixAt(k, m4); cr.setMatrixAt(k, m4); cr.setColorAt(k, new THREE.Color(pick(['#2f7a34', '#3a8a3a', '#2a6a2e', '#4a8a2a']))); });
    tr.castShadow = cr.castShadow = GFX.shadows; S.add(tr, cr);
    // lampu jalan (instanced) + kepala lampu yang menyala malam
    const poleG = new THREE.CylinderGeometry(0.07, 0.09, 5, 6); poleG.translate(0, 2.5, 0);
    const headG = new THREE.BoxGeometry(0.5, 0.15, 0.3); headG.translate(0, 5, 0);
    const pl = new THREE.InstancedMesh(poleG, mat('#2a2a2e', 0.5, { metalness: 0.6 }), lampPos.length);
    this.lampMat = new THREE.MeshBasicMaterial({ color: '#555' });
    const hd = new THREE.InstancedMesh(headG, this.lampMat, lampPos.length);
    lampPos.forEach(([x, z], k) => { m4.makeTranslation(x, 0.18, z); pl.setMatrixAt(k, m4); hd.setMatrixAt(k, m4); });
    S.add(pl, hd);
    // tempat-tempat penting
    for (const p of PLACES) this.buildPlace(p);
    // langit: matahari / bulan
    this.skyBall = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff4c0', fog: false }));
    S.add(this.skyBall);
    // lalu lintas
    const nCars = GFX.quality === 'low' ? 5 : GFX.quality === 'high' ? 12 : 8;
    for (let k = 0; k < nCars; k++) this.spawnTraffic(k);
    // pejalan kaki
    const nNpc = GFX.quality === 'low' ? 3 : GFX.quality === 'high' ? 9 : 6;
    for (let k = 0; k < nNpc; k++) this.spawnNpc(k);
  }

  buildPlace(p) {
    const S = this.scene, x = bc(p.bi), z = bc(p.bj);
    // pintu menghadap ke pusat kota
    let fx = 0, fz = 0;
    const dx = 2 - p.bi, dz = 2 - p.bj;
    if (Math.abs(dz) >= Math.abs(dx) && dz !== 0) fz = Math.sign(dz); else fx = Math.sign(dx) || 1;
    const w = p.big ? 26 : 20, d = p.big ? 24 : 16, h = p.h;
    const isHome = p.id === 'rumah';
    let g;
    if (isHome) g = this.buildHome(x, z, fx, fz);
    else {
      const geo = boxUV(w, h, d, p.col); geo.translate(x - fx * 3, h / 2 + 0.18, z - fz * 3);
      g = new THREE.Mesh(geo, this.bldMat); g.castShadow = GFX.shadows; g.receiveShadow = true; S.add(g);
      this.colliders.push({ x0: x - fx * 3 - w / 2, x1: x - fx * 3 + w / 2, z0: z - fz * 3 - d / 2, z1: z - fz * 3 + d / 2 });
      // papan nama di atas pintu
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 2), new THREE.MeshBasicMaterial({ map: signTex(p.name, '#ffd24a') }));
      const fd = (fx ? w : d) / 2 + 0.06;
      sign.position.set(x - fx * 3 + fx * fd, Math.min(h - 1.2, 6.5), z - fz * 3 + fz * fd); sign.rotation.y = Math.atan2(fx, fz); S.add(sign);
      // pintu kaca
      const door = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ color: '#1c2a38' }));
      door.position.set(x - fx * 3 + fx * (fd + 0.01), 1.68, z - fz * 3 + fz * (fd + 0.01)); door.rotation.y = Math.atan2(fx, fz); S.add(door);
      if (p.id === 'arena') { // lampu sorot arena
        for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.4, 14, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe0a0', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide })); b.position.set(x + s * 8, h + 7, z); b.rotation.z = s * 0.3; S.add(b); }
      }
    }
    // zona interaksi (cincin bercahaya di depan pintu)
    const off = isHome ? 9 : (fx ? w : d) / 2 - 3 + 2.6;
    const zx = x + fx * off, zz = z + fz * off;
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 32), new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(zx, 0.22, zz); S.add(ring);
    const marker = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 4), new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0.85 }));
    marker.rotation.x = Math.PI; marker.position.set(zx, 2.6, zz); S.add(marker);
    this.zones.push({ ...p, x: zx, z: zz, r: 1.9, ring, marker, face: Math.atan2(-fx, -fz), fx, fz });
  }
  buildHome(x, z, fx, fz) {
    const S = this.scene, L = this.L;
    const home = L.home || 'kos';
    const spec = { kos: [10, 7, 9, '#b8a890'], rumah1: [12, 5, 11, '#e6d8b8'], rumah2: [16, 8, 13, '#f0f0ec'], apart: [18, 40, 18, '#9aa8b8'], mansion: [26, 10, 20, '#f4ece0'], villa: [28, 8, 22, '#fff8ee'] }[home] || [10, 7, 9, '#b8a890'];
    const [w, h, d, col] = spec;
    const geo = boxUV(w, h, d, col); geo.translate(x - fx * 2, h / 2 + 0.18, z - fz * 2);
    const m = new THREE.Mesh(geo, this.bldMat); m.castShadow = GFX.shadows; m.receiveShadow = true; S.add(m);
    if (home !== 'apart' && home !== 'kos') { // atap
      const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.75, 3, 4), mat(home === 'villa' || home === 'mansion' ? '#3a2a20' : '#8a3a2a', 0.8));
      roof.position.set(x - fx * 2, h + 1.68, z - fz * 2); roof.rotation.y = Math.PI / 4; roof.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d)); roof.castShadow = GFX.shadows; S.add(roof);
    }
    if (home === 'mansion' || home === 'villa') { const pool = new THREE.Mesh(new THREE.BoxGeometry(8, 0.1, 4), mat('#3ab0e8', 0.1)); pool.position.set(x + fx * 7 + fz * 6, 0.25, z + fz * 7 + fx * 6); S.add(pool); }
    this.colliders.push({ x0: x - fx * 2 - w / 2, x1: x - fx * 2 + w / 2, z0: z - fz * 2 - d / 2, z1: z - fz * 2 + d / 2 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: signTex(Life.assetById(home).name.toUpperCase(), '#3ad07a') }));
    const fd = (fx ? w : d) / 2 + 0.06;
    sign.position.set(x - fx * 2 + fx * fd, Math.min(h - 0.8, 4.2), z - fz * 2 + fz * fd); sign.rotation.y = Math.atan2(fx, fz); S.add(sign);
    return m;
  }

  spawnTraffic(k) {
    const pal = ['#d01e2e', '#1f4fd1', '#e8e8e8', '#111111', '#ffcc00', '#18a058', '#888888', '#7a2ad1'];
    const mesh = vehicleMesh(pick(pal), Math.random() < 0.2 ? 'motor' : 'mobil');
    const alongX = k % 2 === 0, line = Math.floor(rand(0, N + 1)), dir = Math.random() < 0.5 ? 1 : -1;
    const car = { mesh, alongX, dir, s: rand(-HALF, HALF), lane: -HALF + line * CELL + dir * 2.6 * (alongX ? -1 : 1), v: rand(7, 11), cv: 0 };
    this.cars.push(car); this.scene.add(mesh);
  }
  spawnNpc(k) {
    const g = Math.random() < 0.5 ? 'f' : 'm';
    const app = randomAppearance(pick(['ID', 'ID', 'ID', 'JP', 'US', 'BR']), g);
    app.shirt = pick(['#c8102e', '#1f4fd1', '#ffffff', '#111111', '#18a058', '#ffcc00', '#ff6a00', '#7a2ad1', '#e0115f']);
    const w = new Walker(app, g === 'f' && Math.random() < 0.5 ? 'dress' : 'tee');
    // berjalan memutari satu blok di trotoar
    const i = Math.floor(rand(0, N)), j = Math.floor(rand(0, N)), r = BLOCK / 2 - 1.6;
    const cx = bc(i), cz = bc(j);
    w.path = [[cx - r, cz - r], [cx + r, cz - r], [cx + r, cz + r], [cx - r, cz + r]];
    if (Math.random() < 0.5) w.path.reverse();
    w.pi = Math.floor(rand(0, 4)); const p0 = w.path[w.pi]; w.pos.set(p0[0], 0.18, p0[1]); w.pi = (w.pi + 1) % 4;
    w.vmax = rand(1.0, 1.5); w.anim.phaseOff = rand(0, 6);
    this.npcs.push(w); this.scene.add(w.root);
  }

  spawnPlayer() {
    const c = this.c, L = this.L;
    const app = { ...c.fighter.app, shirt: c.fighter.app.shorts || '#c8102e' };
    this.player = new Walker(app, 'tee');
    const hz = this.zones.find(z => z.id === 'rumah');
    this.player.pos.set(hz.x + hz.fx * 4, 0.18, hz.z + hz.fz * 4);
    this.player.yaw = Math.atan2(hz.fx, hz.fz);
    this.camYaw = this.player.yaw + Math.PI;
    this.scene.add(this.player.root);
    // pasangan ikut jalan-jalan
    if (L.partner) this.setCompanion(L.partner.id);
  }
  setCompanion(id) {
    if (this.comp) { this.scene.remove(this.comp.root); disposeObject(this.comp.root); this.comp = null; }
    const x = Life.contactById(this.L, id); if (!x) return;
    const fem = x.app.gender === 'f';
    const app = { ...x.app, shirt: fem ? pick(['#e0115f', '#ff3fa0', '#ffffff', '#111111', '#c8102e']) : '#1d2a44' };
    this.comp = new Walker(app, fem ? 'dress' : 'tee');
    this.comp.id = id;
    const p = this.player.pos;
    this.comp.pos.set(p.x + 1, 0.18, p.z + 0.5); this.comp.yaw = this.player.yaw;
    this.scene.add(this.comp.root);
  }
  isPartner() { return this.comp && this.L.partner && this.comp.id === this.L.partner.id; }

  // ================= HUD & kontrol =================
  buildHud() {
    const ui = this.game.ui;
    ui.clear(); ui.hud.innerHTML = ''; ui.showHud(true);
    ui.hud.innerHTML = `<div class="whud"><span class="pill" id="wDate"></span><span class="pill" id="wMoney"></span><span class="pill" id="wFol"></span><span class="pill" id="wComp"></span></div>
      <div class="wmap"><canvas id="wMap" width="200" height="200"></canvas></div><div class="wprompt" id="wPrompt" style="display:none"></div>`;
    const ctrl = ui.ctrl;
    ctrl.innerHTML = `<div class="wlook" id="wLook"></div>
      <div class="joy" id="joy"><div class="joybase" id="joybase"><div class="joyknob" id="joyknob"></div></div></div>
      <div class="wbtns">
        <div class="wb act hide" data-w="act">${icon('hand')}AKSI</div>
        <div class="row2">
          <div class="wb ${this.L.car ? '' : 'hide'}" data-w="car">${icon('bolt')}<span id="wCarT">KENDARAAN</span></div>
          <div class="wb" data-w="run">${icon('walk')}<span id="wRunT">LARI</span></div>
          <div class="wb" data-w="phone">${icon('mic')}HP</div>
          <div class="wb" data-w="exit">${icon('home')}HUB</div>
        </div>
      </div>`;
    this.joy = { x: 0, y: 0 };
    const joy = ctrl.querySelector('#joy'), base = ctrl.querySelector('#joybase'), knob = ctrl.querySelector('#joyknob');
    let jid = null, cx = 0, cy = 0;
    const stage = document.getElementById('stage');
    const fpx = () => parseFloat(stage.style.fontSize) || 16;
    const move = e => {
      if (e.pointerId !== jid) return;
      const max = fpx() * 3.2; let dx = e.clientX - cx, dy = e.clientY - cy; const L = Math.hypot(dx, dy);
      if (L > max) { dx *= max / L; dy *= max / L; }
      knob.style.transform = `translate3d(${dx}px,${dy}px,0)`;
      this.joy.x = dx / max; this.joy.y = dy / max;
    };
    joy.addEventListener('pointerdown', e => {
      e.preventDefault(); jid = e.pointerId; try { joy.setPointerCapture(jid); } catch (_) { }
      const r = joy.getBoundingClientRect(); cx = e.clientX; cy = e.clientY;
      base.style.left = (cx - r.left - base.offsetWidth / 2) + 'px'; base.style.top = (cy - r.top - base.offsetHeight / 2) + 'px'; base.style.bottom = 'auto';
      base.classList.add('act'); move(e);
    });
    const up = e => { if (e.pointerId !== jid) return; jid = null; knob.style.transform = ''; this.joy.x = 0; this.joy.y = 0; base.classList.remove('act'); base.style.left = ''; base.style.top = ''; base.style.bottom = ''; };
    joy.addEventListener('pointermove', move); joy.addEventListener('pointerup', up); joy.addEventListener('pointercancel', up);
    // geser layar kanan untuk memutar kamera
    const look = ctrl.querySelector('#wLook'); let lid = null, lx = 0, ly = 0;
    look.addEventListener('pointerdown', e => { lid = e.pointerId; lx = e.clientX; ly = e.clientY; try { look.setPointerCapture(lid); } catch (_) { } });
    look.addEventListener('pointermove', e => { if (e.pointerId !== lid) return; const k = 3.2 / (stage.clientWidth || 800); this.camYaw -= (e.clientX - lx) * k * 2; this.camPitch = clamp(this.camPitch + (e.clientY - ly) * k, 0.08, 0.9); lx = e.clientX; ly = e.clientY; });
    const lup = e => { if (e.pointerId === lid) lid = null; }; look.addEventListener('pointerup', lup); look.addEventListener('pointercancel', lup);
    ctrl.querySelectorAll('.wb').forEach(b => {
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('down'); });
      const rel = () => b.classList.remove('down');
      b.addEventListener('pointerup', e => { rel(); if (this.frozen) return; audio.click(); this.button(b.dataset.w); });
      b.addEventListener('pointercancel', rel);
    });
    this.keyH = e => {
      if (this.frozen || e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === 'e' || k === 'enter') this.button('act');
      if (k === 'shift') this.button('run');
      if (k === 'f') this.button('car');
      if (k === 'p') this.button('phone');
    };
    window.addEventListener('keydown', this.keyH);
    this.mapCtx = document.getElementById('wMap').getContext('2d');
    this.refreshHud();
  }
  refreshHud() {
    const $ = id => document.getElementById(id);
    if (!$('wDate')) return;
    const hh = Math.floor(this.hour), mm = Math.floor((this.hour % 1) * 60);
    $('wDate').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} • ${Life.dateLabel(this.c)}`;
    $('wMoney').textContent = formatRp(this.c.money);
    $('wFol').textContent = `${Life.fmtFollowers(this.L.followers)} followers`;
    const cp = $('wComp');
    if (this.comp) { const x = Life.contactById(this.L, this.comp.id); cp.style.display = ''; cp.textContent = `${this.isPartner() ? '❤ ' : ''}${x ? x.name : ''}`; } else cp.style.display = 'none';
  }
  button(w) {
    if (w === 'act' && this.zone) this.interact(this.zone);
    if (w === 'act' && !this.zone && this.nearCar) this.enterCar();
    if (w === 'run') { this.run = !this.run; const t = document.getElementById('wRunT'); if (t) t.textContent = this.run ? 'JALAN' : 'LARI'; }
    if (w === 'car') { if (this.driving) this.exitCar(); else this.enterCar(true); }
    if (w === 'phone') this.openPhone();
    if (w === 'exit') this.askExit();
  }
  openPhone(tab, shop) {
    this.frozen = true; this.joy.x = this.joy.y = 0;
    this.game.ui.showHud(false);
    openPhone(this.game, { tab, shop, inWorld: true, onClose: () => this.unfreeze(), onCompanion: id => { this.unfreeze(); this.setCompanion(id); } });
  }
  unfreeze() {
    this.game.ui.clear(); this.game.ui.showHud(true); this.frozen = false; this.game.backFn = () => this.askExit();
    // kendaraan baru dibeli?
    const cb = this.game.ui.ctrl.querySelector('[data-w=car]'); if (cb) cb.classList.toggle('hide', !this.L.car);
    this.refreshHud();
  }
  modal(title, text, buttons) {
    this.frozen = true; this.joy.x = this.joy.y = 0;
    const wrap = buttons.map(b => ({ ...b, fn: () => { this.modalEl = null; this.frozen = false; if (b.fn) b.fn(); } }));
    this.modalEl = this.game.ui.modal(title, text, wrap);
  }
  blackout(text, sub, ms = 2600, then) {
    this.frozen = true;
    const el = document.createElement('div'); el.className = 'blackout'; el.innerHTML = `<div>${esc(text)}</div>${sub ? `<small>${esc(sub)}</small>` : ''}`;
    document.getElementById('stage').appendChild(el);
    audio.setCrowd(0, 0);
    setTimeout(() => { el.remove(); this.frozen = false; this.refreshHud(); if (then) then(); }, ms);
  }
  passWeeks(n, label) {
    const ev = Life.advance(this.c, n);
    this.game.saveCareer(true);
    if (ev.length) setTimeout(() => this.game.ui.toast(ev.slice(-3).join(' • '), 3600), 300);
    if (Life.mustRetire(this.c)) setTimeout(() => this.exit(() => this.game.retireScreen(true)), 1500);
  }

  // ================= interaksi tempat =================
  interact(z) {
    const c = this.c, L = this.L, P = L.partner, comp = this.comp ? Life.contactById(L, this.comp.id) : null;
    const tierMul = 1 + c.tier * 0.8;
    switch (z.id) {
      case 'rumah': {
        const b = [{ label: 'Tidur (1 minggu)', cls: 'gold', fn: () => this.blackout('Zzz... seminggu berlalu', 'Istirahat memulihkan semangat', 2000, () => { this.hour = 8; L.mood = clamp(L.mood + 4, 0, 100); this.passWeeks(1); }) }];
        if (P && (this.isPartner() || P.stage === 'menikah')) b.push({ label: '❤ Malam Romantis', fn: () => this.romance('rumah') });
        b.push({ label: 'Buka HP', cls: 'ghost', fn: () => this.openPhone('keluarga') }, { label: 'Tutup', cls: 'ghost' });
        this.modal(`🏠 ${esc(Life.assetById(L.home).name)}`, `${P ? `Kamu tinggal ${P.stage === 'menikah' ? 'bersama ' + esc(P.name) : 'sendiri (pacar: ' + esc(P.name) + ')'}` : 'Kamu tinggal sendiri.'}${L.children.length ? ` • Anak: ${L.children.map(k => esc(k.name)).join(', ')}` : ''}<br>Kebahagiaan: ${Math.round(L.mood)}/100`, b);
        break;
      }
      case 'hotel': {
        const cost = Math.round(1.5e6 * tierMul);
        const b = [];
        if (this.isPartner()) b.push({ label: `❤ Sewa Suite (${formatRp(cost)})`, cls: 'gold', fn: () => { if (c.money < cost) return this.game.ui.toast('Uangmu kurang!'); c.money -= cost; this.romance('hotel'); } });
        else b.push({ label: `Menginap & Spa (${formatRp(cost)})`, cls: 'gold', fn: () => { if (c.money < cost) return this.game.ui.toast('Uangmu kurang!'); c.money -= cost; this.blackout('Menginap di hotel bintang 5', 'Badan segar kembali', 2000, () => { L.mood = clamp(L.mood + 10, 0, 100); this.hour = 9; this.passWeeks(1); }); } });
        b.push({ label: 'Tutup', cls: 'ghost' });
        this.modal('🏨 Hotel Bintang 5', this.isPartner() ? `Habiskan malam berdua dengan ${esc(P.name)}?` : 'Ajak pasanganmu ke sini untuk malam romantis. Kalau sendiri, kamu bisa menginap & spa.', b);
        break;
      }
      case 'gym': {
        const cost = Math.round(500000 * tierMul);
        this.modal('🏋️ FI27 GYM', 'Latihan intensif bersama pelatih: +2 poin latihan (1 minggu).', [
          { label: `Latihan (${formatRp(cost)})`, cls: 'gold', fn: () => { if (c.money < cost) return this.game.ui.toast('Uangmu kurang!'); c.money -= cost; this.blackout('Latihan keras seminggu penuh 💪', '+2 Poin Latihan', 2000, () => { c.xp += 2; this.passWeeks(1); }); } },
          { label: 'Menu Latihan', fn: () => this.exit(() => this.game.trainScreen(() => this.game.openWorld())) },
          { label: 'Tutup', cls: 'ghost' }]);
        break;
      }
      case 'restoran': case 'kafe': {
        const resto = z.id === 'restoran';
        const b = [];
        if (comp) {
          b.push({ label: resto ? '🍷 Makan Malam Romantis' : '☕ Ngopi Berdua', cls: 'gold', fn: () => {
            const r = Life.goDate(c, comp.id, resto ? 'restoran' : 'kafe');
            if (r.err) return this.game.ui.toast(r.err);
            this.blackout(resto ? `Makan malam romantis bersama ${comp.name}` : `Ngobrol santai bersama ${comp.name}`, `Rasa suka +${r.gain} (sekarang ${r.aff}) • ${formatRp(r.cost)}`, 2600, () => {
              this.hour = Math.min(23.5, this.hour + 2);
              const x = Life.contactById(L, comp.id);
              if (!this.isPartner() && x && x.aff >= 70) setTimeout(() => this.modal('💘 Momen yang tepat!', `${esc(x.name)} kelihatan nyaman banget sama kamu. Tembak sekarang?`, [{ label: 'Tembak!', cls: 'gold', fn: () => { const rr = Life.askOut(c, x.id); this.game.ui.modal(rr.ok ? '💘 Diterima!' : 'Belum berhasil', esc(rr.msg), [{ label: 'OK' }]); if (rr.ok) this.comp.id = L.partner.id; this.refreshHud(); } }, { label: 'Nanti saja', cls: 'ghost' }]), 400);
            });
          } });
        } else b.push({ label: resto ? 'Makan Sendiri (Rp 150 rb)' : 'Ngopi Sendiri (Rp 50 rb)', cls: 'gold', fn: () => { const k = resto ? 150000 : 50000; if (c.money < k) return; c.money -= k; L.mood = clamp(L.mood + 2, 0, 100); this.game.ui.toast('Kenyang! Mood naik sedikit.'); if (Math.random() < 0.35) { const nc = Life.newContact(L, c); L.contacts.push(nc); (L.dms[nc.id] = L.dms[nc.id] || []).push({ f: 'them', t: 'Hai! Tadi kita ketemu di ' + (resto ? 'restoran' : 'kafe') + ', boleh kenalan? 😊', w: L.weeks }); setTimeout(() => this.game.ui.toast(`${nc.name} minta kenalan! Cek DM di HP.`, 2600), 1700); } } });
        b.push({ label: 'Ajak Seseorang (HP)', fn: () => this.openPhone('dm') }, { label: 'Tutup', cls: 'ghost' });
        this.modal(resto ? '🍽️ Restoran' : '☕ Kafe', comp ? `Kamu datang bersama ${esc(comp.name)}.` : 'Kamu datang sendirian. Ajak pasangan/gebetan lewat HP (Pesan → Ajak Kencan).', b);
        break;
      }
      case 'dealer': this.openPhone('aset', 'mobil'); break;
      case 'properti': this.openPhone('aset', 'rumah'); break;
      case 'mall':
        this.modal('🛍️ Mall', 'Mau belanja apa?', [
          { label: 'Barang Mewah', cls: 'gold', fn: () => this.openPhone('aset', 'barang') },
          ...(P ? [{ label: `Hadiah untuk ${esc(P.name)}`, fn: () => this.openPhone('keluarga') }] : []),
          { label: 'Tutup', cls: 'ghost' }]);
        break;
      case 'bank': this.openPhone('dompet'); break;
      case 'agensi': this.openPhone('brand'); break;
      case 'arena': this.modal('🏟️ Arena FI27', 'Kembali ke hub karir untuk bertarung?', [{ label: 'Ke Hub Karir', cls: 'gold', fn: () => this.exit() }, { label: 'Tutup', cls: 'ghost' }]); break;
      case 'nikah': {
        if (P && P.stage === 'tunangan') {
          this.modal('💒 Gedung Pernikahan', `Gelar pesta pernikahan dengan ${esc(P.name)}? Biaya ${formatRp(Life.weddingCost(c))}.`, [
            { label: 'Menikah!', cls: 'gold', fn: () => { const r = Life.marry(c); if (!r.ok) return this.game.ui.toast(r.msg, 2600); this.blackout(`💒 ${c.fighter.name} & ${P.name}`, 'Resmi menjadi suami istri! Pesta meriah, ribuan fans mengucapkan selamat.', 3400, () => this.passWeeks(1)); } },
            { label: 'Nanti', cls: 'ghost' }]);
        } else this.modal('💒 Gedung Pernikahan', P ? (P.stage === 'menikah' ? `Kamu sudah menikah dengan ${esc(P.name)} ❤` : `Lamar ${esc(P.name)} dulu (HP → Pesan → Lamar).`) : 'Cari pasangan dulu ya!', [{ label: 'OK', cls: 'ghost' }]);
        break;
      }
    }
  }
  romance(place) {
    const r = Life.intimate(this.c, place);
    if (!r.ok) { this.game.ui.toast(r.msg, 2600); return; }
    // tidak eksplisit: layar memudar, lalu pagi hari
    this.blackout(r.msg, r.baby ? 'Beberapa minggu kemudian... ada kabar bahagia! 🤰' : 'Keesokan paginya...', 3200, () => { this.hour = 8.5; this.passWeeks(1); });
  }

  // ================= kendaraan =================
  enterCar(summon) {
    const id = this.L.car; if (!id) return;
    const a = Life.assetById(id);
    if (!this.myCar || this.myCar.id !== id) {
      if (this.myCar) { this.scene.remove(this.myCar.mesh); }
      this.myCar = { id, mesh: vehicleMesh(a.color, a.kind), pos: new THREE.Vector3(), yaw: 0, v: 0, max: a.speed, kind: a.kind };
      this.scene.add(this.myCar.mesh);
      summon = true;
    }
    if (summon && !this.nearCar) {
      const p = this.player.pos, r = new THREE.Vector3(-Math.cos(this.player.yaw), 0, Math.sin(this.player.yaw));
      this.myCar.pos.set(p.x + r.x * 2.4, 0, p.z + r.z * 2.4); this.myCar.yaw = this.player.yaw;
      if (this.collide(this.myCar.pos.x, this.myCar.pos.z, 1.2)) this.myCar.pos.set(p.x, 0, p.z);
    }
    this.driving = true; this.player.root.visible = false; if (this.comp) this.comp.root.visible = false;
    const t = document.getElementById('wCarT'); if (t) t.textContent = 'TURUN';
    audio.impact && audio.impact(0.2);
  }
  exitCar() {
    const car = this.myCar; this.driving = false; car.v = 0;
    const r = new THREE.Vector3(-Math.cos(car.yaw), 0, Math.sin(car.yaw));
    let px = car.pos.x + r.x * 2.2, pz = car.pos.z + r.z * 2.2;
    if (this.collide(px, pz, 0.35)) { px = car.pos.x - r.x * 2.2; pz = car.pos.z - r.z * 2.2; }
    this.player.pos.set(px, 0.18, pz); this.player.yaw = car.yaw;
    this.player.root.visible = true;
    if (this.comp) { this.comp.root.visible = true; this.comp.pos.set(car.pos.x - r.x * 2.2, 0.18, car.pos.z - r.z * 2.2); }
    const t = document.getElementById('wCarT'); if (t) t.textContent = 'KENDARAAN';
  }

  collide(x, z, rad) {
    if (Math.abs(x) > HALF + 20 || Math.abs(z) > HALF + 20) return true;
    for (const b of this.colliders) if (x > b.x0 - rad && x < b.x1 + rad && z > b.z0 - rad && z < b.z1 + rad) return true;
    return false;
  }
  moveWithCollision(pos, dx, dz, rad) {
    if (!this.collide(pos.x + dx, pos.z + dz, rad)) { pos.x += dx; pos.z += dz; return true; }
    let ok = false;
    if (!this.collide(pos.x + dx, pos.z, rad)) { pos.x += dx; ok = true; }
    else if (!this.collide(pos.x, pos.z + dz, rad)) { pos.z += dz; ok = true; }
    return ok;
  }

  // ================= update =================
  update(dt) {
    this.t += dt;
    const P = this.player;
    // jam berjalan: 1 jam game = 25 detik
    // dialog ditutup lewat tombol KEMBALI -> lanjutkan
    if (this.frozen && this.modalEl && !this.modalEl.parentNode) { this.modalEl = null; this.frozen = false; }
    if (!this.frozen) { this.hour += dt / 25; if (this.hour >= 24) { this.hour -= 24; } }
    this.updateSky();
    const jx = this.frozen ? 0 : this.joy.x || this.kx(), jy = this.frozen ? 0 : this.joy.y || this.ky();
    const fwd = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw)), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    if (this.driving) this.updateCar(dt, jx, jy);
    else {
      const mag = Math.min(1, Math.hypot(jx, jy));
      if (mag > 0.12) {
        const dir = fwd.clone().multiplyScalar(-jy).add(right.clone().multiplyScalar(jx)).normalize();
        const sp = (this.run ? 5.6 : 2.0) * Math.min(1, (mag - 0.12) / 0.6 + 0.3);
        P.speed += (sp - P.speed) * Math.min(1, dt * 6);
        this.moveWithCollision(P.pos, dir.x * P.speed * dt, dir.z * P.speed * dt, 0.35);
        P.yaw = lerpAngle(P.yaw, Math.atan2(dir.x, dir.z), dt * 10);
      } else P.speed += (0 - P.speed) * Math.min(1, dt * 8);
      // condong saat lari
      P.update(dt);
      if (P.speed > 3) { P.J.spine.rotation.x += 0.18; P.J.__sync && P.J.__sync(); }
    }
    // pasangan / teman jalan
    if (this.comp && !this.driving) this.updateCompanion(dt);
    else if (this.comp && this.driving) { this.comp.pos.copy(this.myCar.pos); }
    // pejalan kaki
    for (const n of this.npcs) {
      const tg = n.path[n.pi], dx = tg[0] - n.pos.x, dz = tg[1] - n.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.3) n.pi = (n.pi + 1) % 4;
      // berhenti kalau pemain tepat di depan
      const pd = Math.hypot(P.pos.x - n.pos.x, P.pos.z - n.pos.z);
      const blocked = !this.driving && pd < 1.1;
      const want = blocked ? 0 : n.vmax;
      n.speed += (want - n.speed) * Math.min(1, dt * 4);
      if (d > 0.01) { n.pos.x += dx / d * n.speed * dt; n.pos.z += dz / d * n.speed * dt; n.yaw = lerpAngle(n.yaw, Math.atan2(dx, dz), dt * 6); }
      const far = Math.hypot(n.pos.x - this.camPos.x, n.pos.z - this.camPos.z) > 55;
      n.root.visible = !far;
      if (!far) n.update(dt);
    }
    // lalu lintas (berhenti kalau ada pemain/kendaraan di depan)
    const me = this.driving ? this.myCar.pos : P.pos;
    for (const car of this.cars) {
      const ax = car.alongX;
      const cx = ax ? car.s : car.lane, cz = ax ? car.lane : car.s;
      const ahead = ax ? (me.x - cx) * car.dir : (me.z - cz) * car.dir, side = ax ? Math.abs(me.z - cz) : Math.abs(me.x - cx);
      const stop = ahead > 0 && ahead < 7 && side < 1.8;
      car.cv += ((stop ? 0 : car.v) - car.cv) * Math.min(1, dt * (stop ? 5 : 1.2));
      car.s += car.cv * car.dir * dt;
      if (car.s > HALF + 15) car.s = -HALF - 15; if (car.s < -HALF - 15) car.s = HALF + 15;
      const m = car.mesh;
      m.position.set(ax ? car.s : car.lane, 0, ax ? car.lane : car.s);
      m.rotation.y = ax ? (car.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (car.dir > 0 ? 0 : Math.PI);
    }
    // zona interaksi
    let zone = null;
    for (const z of this.zones) {
      z.marker.position.y = 3.1 + Math.sin(this.t * 3) * 0.2; z.marker.rotation.y += dt * 2;
      z.marker.visible = Math.hypot(this.camPos.x - z.x, this.camPos.z - z.z) > 4.5;
      if (!this.driving && Math.hypot(P.pos.x - z.x, P.pos.z - z.z) < z.r) zone = z;
    }
    this.nearCar = !this.driving && this.myCar && Math.hypot(P.pos.x - this.myCar.pos.x, P.pos.z - this.myCar.pos.z) < 3;
    if (zone !== this.zone || this.nearCar !== this._nearCar) {
      this.zone = zone; this._nearCar = this.nearCar;
      const ab = this.game.ui.ctrl.querySelector('[data-w=act]'), pr = document.getElementById('wPrompt');
      if (ab) ab.classList.toggle('hide', !zone && !this.nearCar);
      if (pr) { pr.style.display = zone || this.nearCar ? '' : 'none'; pr.textContent = zone ? `${zone.name} — tekan AKSI` : 'Kendaraanmu — tekan AKSI untuk naik'; }
    }
    if (this.fountain) this.fountain.scale.y = 1 + Math.sin(this.t * 6) * 0.08;
    // kamera orbit
    const tgt = this.driving ? this.myCar.pos : P.pos;
    const dist = this.driving ? 8.5 : this.camDist, hh = this.driving ? 1.4 : 1.5;
    if (this.driving) this.camYaw = lerpAngle(this.camYaw, this.myCar.yaw + Math.PI, dt * 2.5 * Math.min(1, Math.abs(this.myCar.v) / 4 + 0.2));
    const cp = Math.cos(this.camPitch);
    const want = new THREE.Vector3(tgt.x + Math.sin(this.camYaw) * dist * cp, tgt.y + hh + Math.sin(this.camPitch) * dist, tgt.z + Math.cos(this.camYaw) * dist * cp);
    // jangan tembus gedung
    for (let k = 1; k <= 10; k++) {
      const f = k / 10, x = tgt.x + (want.x - tgt.x) * f, z = tgt.z + (want.z - tgt.z) * f;
      if (this.collide(x, z, 0.3) && want.y < 30) { want.x = tgt.x + (want.x - tgt.x) * (f - 0.1); want.z = tgt.z + (want.z - tgt.z) * (f - 0.1); want.y = Math.max(want.y, tgt.y + hh + 1.2); break; }
    }
    const look = new THREE.Vector3(tgt.x, tgt.y + hh, tgt.z);
    if (!this.camInit) { this.camPos.copy(want); this.camLook.copy(look); this.camInit = true; }
    this.camPos.lerp(want, Math.min(1, dt * 8)); this.camLook.lerp(look, Math.min(1, dt * 12));
    const cam = this.game.camera; cam.position.copy(this.camPos); cam.lookAt(this.camLook);
    // bayangan mengikuti pemain
    this.sun.target.position.set(tgt.x, 0, tgt.z); this.sun.position.set(tgt.x + this.sunDir.x * 40, this.sunDir.y * 40, tgt.z + this.sunDir.z * 40);
    // HUD
    this.hudT = (this.hudT || 0) + dt;
    if (this.hudT > 0.2) { this.hudT = 0; this.refreshHud(); this.drawMap(); }
  }
  kx() { const K = this.game.controls.keys; return (K['d'] || K['arrowright'] ? 1 : 0) - (K['a'] || K['arrowleft'] ? 1 : 0); }
  ky() { const K = this.game.controls.keys; return (K['s'] || K['arrowdown'] ? 1 : 0) - (K['w'] || K['arrowup'] ? 1 : 0); }

  updateCompanion(dt) {
    const P = this.player, C = this.comp;
    const hold = this.isPartner();
    const r = new THREE.Vector3(-Math.cos(P.yaw), 0, Math.sin(P.yaw)), f = new THREE.Vector3(Math.sin(P.yaw), 0, Math.cos(P.yaw));
    const side = (this.hold || HOLD).side;
    const tx = P.pos.x + r.x * (hold ? side : 0.9) - f.x * (hold ? 0.05 : 0.9), tz = P.pos.z + r.z * (hold ? side : 0.9) - f.z * (hold ? 0.05 : 0.9);
    const dx = tx - C.pos.x, dz = tz - C.pos.z, d = Math.hypot(dx, dz);
    if (d > 12) { C.pos.set(tx, 0.18, tz); }
    const want = d < 0.08 ? 0 : Math.min(P.speed * 1.05 + d * 2.2, 6.5);
    C.speed += (want - C.speed) * Math.min(1, dt * 8);
    if (d > 0.02) {
      const st = Math.min(d, C.speed * dt);
      this.moveWithCollision(C.pos, dx / d * st, dz / d * st, 0.3);
    }
    C.yaw = lerpAngle(C.yaw, P.speed > 0.3 || d > 0.4 ? (d > 0.4 ? Math.atan2(dx, dz) : P.yaw) : P.yaw, dt * 8);
    C.update(dt);
    // gandengan tangan: lengan kanan pemain & lengan kiri pasangan saling meraih
    const near = Math.hypot(P.pos.x - C.pos.x, P.pos.z - C.pos.z) < 0.85;
    if (hold && near) {
      const PJ = P.J, CJ = C.J;
      const H = this.hold || HOLD;
      PJ.rSh.rotation.x = H.sx; PJ.rSh.rotation.z = H.pz; PJ.rSh.rotation.y = H.py; PJ.rEl.rotation.x = H.ex;
      CJ.lSh.rotation.x = H.sx; CJ.lSh.rotation.z = H.cz; CJ.lSh.rotation.y = H.cy; CJ.lEl.rotation.x = H.ex;
      PJ.__sync && PJ.__sync(); CJ.__sync && CJ.__sync();
    }
  }

  updateCar(dt, jx, jy) {
    const car = this.myCar;
    const thr = -jy, acc = car.kind === 'motor' ? 9 : 7;
    if (Math.abs(thr) > 0.1) car.v += thr * acc * dt;
    else car.v *= Math.pow(0.4, dt);
    car.v = clamp(car.v, -car.max * 0.3, car.max);
    const steer = jx * Math.min(1, Math.abs(car.v) / 4) * (car.v >= 0 ? 1 : -1);
    car.yaw -= steer * dt * 1.8;
    const dx = Math.sin(car.yaw) * car.v * dt, dz = Math.cos(car.yaw) * car.v * dt;
    if (!this.moveWithCollision(car.pos, dx, dz, car.kind === 'motor' ? 0.5 : 1.1)) car.v *= -0.25;
    // tabrak mobil lain
    for (const o of this.cars) { if (Math.hypot(o.mesh.position.x - car.pos.x, o.mesh.position.z - car.pos.z) < 2.6) { car.v *= 0.5; car.pos.x -= dx * 2; car.pos.z -= dz * 2; } }
    car.mesh.position.copy(car.pos); car.mesh.rotation.y = car.yaw;
    car.mesh.rotation.z = car.kind === 'motor' ? steer * 0.35 : 0;
    this.player.pos.set(car.pos.x, 0.18, car.pos.z);
  }

  updateSky() {
    const h = this.hour;
    const day = clamp(Math.sin((h - 6) / 12 * Math.PI) * 1.4, -0.2, 1); // >0 siang
    const a = (h - 6) / 12 * Math.PI;
    this.sunDir = this.sunDir || new THREE.Vector3();
    if (day > -0.1) this.sunDir.set(Math.cos(a) * 0.8, Math.max(0.25, Math.sin(a)), 0.45).normalize();
    else this.sunDir.set(-0.4, 0.8, -0.3).normalize();
    const dusk = clamp(1 - Math.abs(day - 0.15) * 3.5, 0, 1);
    const sky = new THREE.Color('#0a1028').lerp(new THREE.Color('#87b5e8'), clamp(day, 0, 1));
    sky.lerp(new THREE.Color('#ff8a50'), dusk * 0.55);
    this.scene.background.copy(sky); this.scene.fog.color.copy(sky);
    this.sun.intensity = 0.15 + clamp(day, 0, 1) * 2.5;
    this.sun.color.set(day > 0 ? '#fff1d6' : '#a0b4ff').lerp(new THREE.Color('#ffb070'), dusk * 0.6);
    this.hemi.intensity = 0.2 + clamp(day, 0, 1) * 0.8;
    this.scene.environmentIntensity = 0.12 + clamp(day, 0, 1) * 0.88;
    const night = clamp(-day * 4 + 0.6, 0, 1);
    this.bldMat.emissiveIntensity = night * 1.4;
    this.lampMat.color.set(night > 0.3 ? '#ffe2a0' : '#555555');
    const P = this.player.pos;
    this.skyBall.position.set(P.x + this.sunDir.x * 140, this.sunDir.y * 140, P.z + this.sunDir.z * 140);
    this.skyBall.material.color.set(day > -0.05 ? '#fff4c0' : '#dfe6ff');
  }

  drawMap() {
    const g = this.mapCtx; if (!g) return;
    const W = 200, sc = 200 / 110, P = this.driving ? this.myCar.pos : this.player.pos;
    g.save(); g.fillStyle = '#2a2c30'; g.fillRect(0, 0, W, W);
    g.translate(W / 2, W / 2); g.rotate(this.camYaw - Math.PI); g.scale(sc, sc); g.translate(-P.x, -P.z);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { g.fillStyle = i === 2 && j === 2 ? '#3f8a3a' : '#8a8a84'; g.fillRect(bc(i) - BLOCK / 2, bc(j) - BLOCK / 2, BLOCK, BLOCK); }
    for (const z of this.zones) { g.fillStyle = z.id === 'rumah' ? '#3ad07a' : '#ffd24a'; g.beginPath(); g.arc(z.x, z.z, 3, 0, Math.PI * 2); g.fill(); }
    if (this.myCar && !this.driving) { g.fillStyle = '#4ab0ff'; g.fillRect(this.myCar.pos.x - 2, this.myCar.pos.z - 2, 4, 4); }
    g.restore();
    // pemain di tengah (panah)
    g.save(); g.translate(W / 2, W / 2); g.rotate(-((this.driving ? this.myCar.yaw : this.player.yaw) - this.camYaw + Math.PI));
    g.fillStyle = '#e31b23'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 7); g.lineTo(-6, 7); g.closePath(); g.fill(); g.stroke(); g.restore();
  }

  askExit() {
    if (this.frozen) return;
    this.modal('Kembali ke Hub?', 'Progres kehidupanmu disimpan otomatis.', [{ label: 'Batal', cls: 'ghost' }, { label: 'Ke Hub', cls: 'gold', fn: () => this.exit() }]);
  }
  exit(then) {
    this.game.saveCareer(true);
    this.game.closeWorld(then);
  }
  dispose() {
    window.removeEventListener('keydown', this.keyH);
    const ui = this.game.ui; ui.hud.innerHTML = ''; ui.ctrl.innerHTML = '';
    for (const w of [this.player, this.comp, ...this.npcs]) if (w) disposeObject(w.root);
    this.scene.traverse(o => { if (o.isMesh && !o.userData.model) { o.geometry && o.geometry.dispose(); } });
  }
}
