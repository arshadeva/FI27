// Arena / venue 3D: tarkam, GOR, pro, internasional, dunia, showbiz
import * as THREE from 'three';
import { GFX } from './fighter.js';
import { createCrowd } from './crowd.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function textTexture(lines, w = 512, h = 128, opt = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (opt.bg) { if (Array.isArray(opt.bg)) { const gr = g.createLinearGradient(0, 0, w, 0); opt.bg.forEach((col, i) => gr.addColorStop(i / (opt.bg.length - 1), col)); g.fillStyle = gr; } else g.fillStyle = opt.bg; g.fillRect(0, 0, w, h); }
  if (opt.border) { g.strokeStyle = opt.border; g.lineWidth = h * 0.06; g.strokeRect(0, 0, w, h); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const arr = Array.isArray(lines) ? lines : [lines];
  arr.forEach((ln, i) => {
    const size = (opt.size || 0.55) * h / arr.length * (i === 0 ? 1 : 0.7);
    g.font = `${opt.italic === false ? '' : 'italic '}900 ${size}px Arial, sans-serif`;
    g.fillStyle = (opt.colors && opt.colors[i]) || opt.fg || '#fff';
    if (opt.glow) { g.shadowColor = opt.glow; g.shadowBlur = h * 0.12; }
    g.fillText(ln, w / 2, h * (i + 0.5) / arr.length);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function matTex(tex, opt = {}) {
  return GFX.quality === 'low' ? new THREE.MeshLambertMaterial({ map: tex, ...lam(opt) }) : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, ...opt });
}
const lam = (o) => { const { metalness, roughness, envMapIntensity, ...r } = o; return r; };
const aMat = new Map();
function M(color, rough = 0.8, extra = {}) {
  const key = color + '|' + rough + '|' + JSON.stringify(extra);
  if (aMat.has(key)) return aMat.get(key);
  const m = mk(color, rough, extra); aMat.set(key, m); return m;
}
function mk(color, rough, extra) {
  return GFX.quality === 'low' ? new THREE.MeshLambertMaterial({ color, ...lam(extra) }) : new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
}
const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });

const VENUES = {
  tarkam: { bg: '#0b1024', fog: [14, 40], mat: '#2a62b8', apron: '#6b4a2a', rope: '#e8e8e8', post: '#a0783c', corner: ['#d11', '#16c'], elev: 0.5, crowd: 150, standing: true, ambient: 0.55, sun: '#ffd9a0', sunI: 2.2, title: ['TARKAM CUP', 'ANTAR KAMPUNG'] },
  gor: { bg: '#1a1712', fog: [18, 45], mat: '#1f6b3a', apron: '#7a1010', rope: '#c8102e', post: '#cccccc', corner: ['#c8102e', '#1f4fd1'], elev: 0.9, crowd: 260, ambient: 0.75, sun: '#fff4dd', sunI: 2.4, title: ['LIGA SEMI PRO', 'REGIONAL'] },
  pro: { bg: '#05060c', fog: [16, 55], mat: '#12161f', apron: '#c8102e', rope: '#f2f2f2', post: '#d4af37', corner: ['#c8102e', '#1f4fd1'], elev: 1.1, crowd: 520, ambient: 0.35, sun: '#ffffff', sunI: 3.0, title: ['FI27 PRO', 'KEJUARAAN NASIONAL'], beams: 6, screen: true },
  intl: { bg: '#04060f', fog: [18, 60], mat: '#0d1a3a', apron: '#0d1a3a', rope: '#ffd24a', post: '#ffd24a', corner: ['#c8102e', '#1f4fd1'], elev: 1.1, crowd: 640, ambient: 0.35, sun: '#fff8ee', sunI: 3.1, title: ['FI27 ASIA', 'ANTAR NEGARA'], beams: 8, screen: true, flags: true },
  world: { bg: '#030308', fog: [20, 70], mat: '#141414', apron: '#d4af37', rope: '#ffffff', post: '#d4af37', corner: ['#c8102e', '#1f4fd1'], elev: 1.2, crowd: 760, ambient: 0.32, sun: '#ffffff', sunI: 3.3, title: ['FI27 WORLD', 'KEJUARAAN DUNIA'], beams: 10, screen: true, flags: true, gold: true },
  showbiz: { bg: '#07020e', fog: [14, 50], mat: '#1a0628', apron: '#14041f', rope: '#ff3fd0', post: '#7a2ad1', corner: ['#ff2d55', '#00d4ff'], elev: 1.1, crowd: 560, ambient: 0.3, sun: '#f0d8ff', sunI: 2.8, title: ['NYALI COMBAT', 'SHOWBIZ FIGHT'], beams: 8, screen: true, neon: true },
};

// gabungkan mesh statis yang memakai material sama => draw call lebih sedikit
function mergeTree(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const by = new Map();
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.children.length || Array.isArray(o.material) || o.userData.a !== undefined) return;
    const k = o.material.uuid; if (!by.has(k)) by.set(k, []); by.get(k).push(o);
  });
  const mtx = new THREE.Matrix4();
  for (const list of by.values()) {
    if (list.length < 2) continue;
    try {
      const geos = list.map(m => {
        let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        g.applyMatrix4(mtx.multiplyMatrices(inv, m.matrixWorld));
        return g;
      });
      const merged = mergeGeometries(geos); if (!merged) continue;
      const mm = new THREE.Mesh(merged, list[0].material);
      mm.castShadow = list.some(m => m.castShadow); mm.receiveShadow = list.some(m => m.receiveShadow);
      list.forEach(m => m.parent.remove(m));
      root.add(mm);
    } catch (e) { /* lewati */ }
  }
}

export function buildArena(type = 'pro', o = {}) {
  aMat.clear();
  const V = { ...(VENUES[type] || VENUES.pro), key: VENUES[type] ? type : 'pro' };
  const group = new THREE.Group();
  const R = 3.7;                 // setengah ukuran area dalam tali
  const E = V.elev;
  const updaters = [];

  // ----- cahaya
  const hemi = new THREE.HemisphereLight('#bcd0ff', '#2a1d14', V.ambient);
  group.add(hemi);
  const sun = new THREE.DirectionalLight(V.sun, V.sunI);
  sun.position.set(3, 12, 5);
  sun.target.position.set(0, 0, 0);
  if (GFX.shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(GFX.quality === 'high' ? 2048 : 1024, GFX.quality === 'high' ? 2048 : 1024);
    const sc = sun.shadow.camera; sc.left = -4.8; sc.right = 4.8; sc.top = 4.8; sc.bottom = -4.8; sc.near = 2; sc.far = 25;
    sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
  }
  group.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(V.neon ? '#b04aff' : '#9ab8ff', V.neon ? 1.0 : 0.6);
  fill.position.set(-6, 5, -4); group.add(fill);
  if (V.neon) { const f2 = new THREE.DirectionalLight('#00d4ff', 0.8); f2.position.set(6, 4, -6); group.add(f2); }

  // ----- ring
  const ring = new THREE.Group(); group.add(ring);
  const matTexture = makeMatTexture(V);
  const top = new THREE.Mesh(new THREE.BoxGeometry(R * 2 + 1.2, 0.12, R * 2 + 1.2), [M(V.apron), M(V.apron), matTex(matTexture), M(V.apron), M(V.apron), M(V.apron)]);
  top.position.y = -0.06; top.receiveShadow = true; ring.add(top);
  const skirtTex = textTexture(V.title[0], 1024, 128, { bg: V.apron, fg: V.gold ? '#111' : '#fff', size: 0.6 });
  skirtTex.wrapS = THREE.RepeatWrapping;
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(R * 2 + 1.0, E, R * 2 + 1.0), matTex(skirtTex));
  skirt.position.y = -0.12 - E / 2; ring.add(skirt);
  // tiang & tali
  const postM = M(V.post, 0.4, { metalness: 0.5 });
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  const P = R + 0.25;
  corners.forEach(([x, z], i) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.55, 10), postM);
    post.position.set(x * P, 0.72, z * P); post.castShadow = GFX.shadows; ring.add(post);
    const padCol = i === 0 ? V.corner[0] : (i === 2 ? V.corner[1] : '#eeeeee');
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.0, 0.22), M(padCol, 0.6));
    pad.position.set(x * (P - 0.08), 0.85, z * (P - 0.08)); pad.rotation.y = Math.PI / 4; ring.add(pad);
  });
  const ropeM = V.neon ? basic(V.rope) : M(V.rope, 0.5);
  for (const h of [0.45, 0.85, 1.25]) {
    for (let i = 0; i < 4; i++) {
      const [x1, z1] = corners[i], [x2, z2] = corners[(i + 1) % 4];
      const len = Math.hypot((x2 - x1) * P, (z2 - z1) * P);
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, len, 6), ropeM);
      rope.position.set((x1 + x2) / 2 * P, h, (z1 + z2) / 2 * P);
      rope.rotation.z = Math.PI / 2; rope.rotation.y = Math.atan2(-(z2 - z1), x2 - x1);
      ring.add(rope);
    }
  }
  // tangga
  for (const sg of [1, -1]) {
    for (let k = 0; k < 3; k++) {
      const hh = E * (k + 1) / 3;
      const st = new THREE.Mesh(new THREE.BoxGeometry(1.0, hh, 0.3), M('#2a2a2a', 0.7));
      st.position.set(sg * (P - 0.3), -0.12 - E + hh / 2, sg * (P + 0.45 + (2 - k) * 0.3)); st.receiveShadow = true; ring.add(st);
    }
  }

  // ----- lantai & lingkungan
  const floorY = -E - 0.12;
  const env = buildEnvironment(type, V, floorY, R, updaters);
  group.add(env);
  mergeTree(ring); mergeTree(env);

  // ----- penonton
  const crowd = buildCrowd(V, floorY, R, o.crowdScale ?? 1);
  if (crowd) { group.add(crowd.group); updaters.push(crowd.update); }
  const crowdObj = crowd && crowd.crowd;

  return {
    crowd: crowdObj, group, R, P, floorY, bg: new THREE.Color(V.bg), fog: V.fog, venue: V, type,
    update(dt, excite = 0.3) { for (const u of updaters) u(dt, excite); },
    dispose() {
      group.traverse(o => { if (o.geometry) o.geometry.dispose(); const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []); ms.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
    },
  };
}

function makeMatTexture(V) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = V.mat; g.fillRect(0, 0, 512, 512);
  // tekstur kanvas halus
  for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.03})`; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
  g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 6; g.strokeRect(30, 30, 452, 452);
  g.save(); g.translate(256, 256);
  g.beginPath(); g.arc(0, 0, 110, 0, Math.PI * 2); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fill();
  g.lineWidth = 5; g.strokeStyle = V.gold ? '#d4af37' : 'rgba(255,255,255,0.6)'; g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'italic 900 92px Arial'; g.fillStyle = '#ffffff'; g.fillText('FI', -30, -8);
  g.fillStyle = '#e31b23'; g.fillText('27', 52, -8);
  g.font = '900 20px Arial'; g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillText('FIGHTER INDONESIA', 0, 58);
  g.restore();
  // logo sudut
  g.font = 'italic 900 26px Arial'; g.fillStyle = 'rgba(255,255,255,0.3)';
  g.fillText(V.title[1], 140, 470); g.fillText(V.title[1], 372, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function buildEnvironment(type, V, fy, R, updaters) {
  const g = new THREE.Group();
  if (type === 'tarkam') {
    // tanah lapangan
    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 32), M('#3a3122', 1));
    ground.rotation.x = -Math.PI / 2; ground.position.y = fy; ground.receiveShadow = true; g.add(ground);
    const grass = new THREE.Mesh(new THREE.RingGeometry(16, 60, 32), M('#1d2b16', 1));
    grass.rotation.x = -Math.PI / 2; grass.position.y = fy + 0.01; g.add(grass);
    // langit malam
    const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 16, 10), new THREE.MeshBasicMaterial({ color: '#0b1430', side: THREE.BackSide, fog: false }));
    g.add(sky);
    const stars = new THREE.BufferGeometry(); const sp = [];
    for (let i = 0; i < 300; i++) { const a = Math.random() * Math.PI * 2, e = 0.15 + Math.random() * 1.2; sp.push(Math.cos(a) * Math.cos(e) * 75, Math.sin(e) * 75, Math.sin(a) * Math.cos(e) * 75); }
    stars.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    g.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: '#ffffff', size: 0.25, fog: false })));
    // tiang lampu & lampu bohlam
    const bulbM = basic('#ffd27a');
    const poleM = M('#5a4630');
    const polePos = [[-7, -7], [7, -7], [7, 7], [-7, 7]];
    polePos.forEach(([x, z]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6, 8), poleM); p.position.set(x, fy + 3, z); g.add(p);
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), bulbM); b.position.set(x, fy + 6, z); g.add(b);
    });
    // untaian lampu & umbul-umbul merah putih
    for (let i = 0; i < 4; i++) {
      const [x1, z1] = polePos[i], [x2, z2] = polePos[(i + 1) % 4];
      for (let k = 1; k < 14; k++) {
        const t = k / 14, sag = Math.sin(t * Math.PI) * 1.2;
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), basic(k % 3 === 0 ? '#ff6060' : (k % 3 === 1 ? '#ffe08a' : '#7affb0')));
        b.position.set(x1 + (x2 - x1) * t, fy + 5.8 - sag, z1 + (z2 - z1) * t); g.add(b);
        const flag = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 3), basic(k % 2 ? '#e31b23' : '#f4f4f4', { side: THREE.DoubleSide }));
        flag.position.set(x1 + (x2 - x1) * t, fy + 5.5 - sag, z1 + (z2 - z1) * t); flag.rotation.x = Math.PI; g.add(flag);
      }
    }
    // pohon & rumah
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + Math.random() * 0.2, d = 20 + Math.random() * 14;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (i % 3 === 0) {
        const house = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 4), M(['#8a7a62', '#9a5a4a', '#6a7a8a'][i % 3])); house.position.set(x, fy + 1.5, z); house.rotation.y = -a; g.add(house);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(3.3, 1.8, 4), M('#7a2a1a')); roof.position.set(x, fy + 3.9, z); roof.rotation.y = -a + Math.PI / 4; g.add(roof);
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.7), basic('#ffcf70')); win.position.set(x - Math.cos(a) * 2.01, fy + 1.6, z - Math.sin(a) * 2.01); win.lookAt(0, fy + 1.6, 0); g.add(win);
      } else {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 4, 6), M('#3a2a1a')); trunk.position.set(x, fy + 2, z); g.add(trunk);
        const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 0), M('#16301a', 1, { flatShading: true })); leaf.position.set(x, fy + 5, z); g.add(leaf);
      }
    }
    // spanduk
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.3), matTex(textTexture(['TARKAM CUP 2027', 'PEMUDA KAMPUNG BERSATU'], 1024, 160, { bg: '#f4f4f4', colors: ['#c8102e', '#222'] }), { side: THREE.DoubleSide }));
    ban.position.set(0, fy + 4.2, -11); g.add(ban);
    const bp1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 5), poleM); bp1.position.set(-4.6, fy + 2.5, -11); g.add(bp1);
    const bp2 = bp1.clone(); bp2.position.x = 4.6; g.add(bp2);
  } else {
    // indoor
    const isGor = type === 'gor';
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), M(isGor ? '#7a5a36' : '#0b0b10', isGor ? 0.6 : 0.9));
    floor.rotation.x = -Math.PI / 2; floor.position.y = fy; floor.receiveShadow = true; g.add(floor);
    const wallM = M(isGor ? '#c9c2b0' : (V.neon ? '#0e0518' : '#08080e'), 1, { side: THREE.BackSide });
    const hall = new THREE.Mesh(new THREE.CylinderGeometry(34, 34, 26, 24, 1, true), wallM);
    hall.position.y = fy + 13; g.add(hall);
    const roof = new THREE.Mesh(new THREE.CircleGeometry(34, 24), M(isGor ? '#8d8a80' : '#050508', 1, { side: THREE.DoubleSide }));
    roof.rotation.x = Math.PI / 2; roof.position.y = fy + 26; g.add(roof);
    // tribun bertingkat dengan lorong masuk
    const standM = M(isGor ? '#8a8578' : (V.neon ? '#1a0b26' : '#16161c'), 0.9);
    for (let side = 0; side < 4; side++) for (let row = 0; row < 9; row++) {
      const d = R + 4.2 + row * 1.15, span = d + 2.6, hh = row * 0.55 + 0.1;
      const segs = side < 2 ? [[-span, (side === 0 ? -AISLE_X : AISLE_X) - 1.3], [(side === 0 ? -AISLE_X : AISLE_X) + 1.3, span]] : [[-span, span]];
      for (const [a, b] of segs) {
        const len = b - a; if (len <= 0.1) continue;
        const st = new THREE.Mesh(new THREE.BoxGeometry(side < 2 ? len : 1.15, hh, side < 2 ? 1.15 : len), standM);
        const c = (a + b) / 2;
        if (side === 0) st.position.set(c, fy + hh / 2, -d); else if (side === 1) st.position.set(c, fy + hh / 2, d);
        else if (side === 2) st.position.set(-d, fy + hh / 2, c); else st.position.set(d, fy + hh / 2, c);
        st.receiveShadow = true; g.add(st);
      }
    }
    // karpet & gerbang masuk
    for (const sg of [1, -1]) {
      const carpet = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 15), M(sg > 0 ? '#8a0c16' : '#0c2a8a', 0.9));
      carpet.rotation.x = -Math.PI / 2; carpet.position.set(sg * AISLE_X, fy + 0.012, sg * (R + 8.5)); carpet.receiveShadow = true; g.add(carpet);
      const gateZ = sg * (R + 15.5);
      const pil = M('#222', 0.4, { metalness: 0.6 });
      for (const px of [-1.4, 1.4]) { const pl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 0.4), pil); pl.position.set(sg * AISLE_X + px, fy + 2.1, gateZ); g.add(pl); }
      const top = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 0.3), new THREE.MeshBasicMaterial({ map: textTexture(['FI27', sg > 0 ? 'SUDUT MERAH' : 'SUDUT BIRU'], 512, 128, { bg: sg > 0 ? ['#5a0008', '#c8102e', '#5a0008'] : ['#00104a', '#1f4fd1', '#00104a'], colors: ['#fff', '#ffd24a'] }) }));
      top.position.set(sg * AISLE_X, fy + 4.4, gateZ); top.rotation.y = sg > 0 ? Math.PI : 0; g.add(top);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.8), new THREE.MeshBasicMaterial({ color: sg > 0 ? '#ff4a3a' : '#4a7aff', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.position.set(sg * AISLE_X, fy + 1.9, gateZ + sg * 0.15); glow.rotation.y = sg > 0 ? Math.PI : 0; g.add(glow);
    }
    if (isGor) {
      // lampu neon panjang
      for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(3, 0.1, 0.35), basic('#fffbe8')); l.position.set(i * 6, fy + 12, j * 6); g.add(l);
      }
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(14, 2), matTex(textTexture(['KEJUARAAN BELA DIRI REGIONAL', 'GOR KOTA - FI27 SEMI PRO LEAGUE'], 1400, 200, { bg: ['#c8102e', '#8a0c1f'], colors: ['#fff', '#ffd24a'] })));
      ban.position.set(0, fy + 7.5, -20); g.add(ban);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(5, 3.4), matTex(flagTexture('ID')));
      flag.position.set(-12, fy + 8, -18); flag.rotation.y = 0.5; g.add(flag);
    } else {
      // rangka lampu di atas ring
      const truss = new THREE.Mesh(new THREE.BoxGeometry(10, 0.4, 10), M('#222', 0.5, { metalness: 0.6, wireframe: true }));
      truss.position.y = 9.5; g.add(truss);
      const trussSolid = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.15, 0.15), M('#333'));
      for (const z of [-5, 5]) { const t = trussSolid.clone(); t.position.set(0, 9.5, z); g.add(t); const t2 = trussSolid.clone(); t2.rotation.y = Math.PI / 2; t2.position.set(z, 9.5, 0); g.add(t2); }
      // berkas cahaya (beams)
      const beams = [];
      const beamGeo = new THREE.ConeGeometry(1.4, 9, 16, 1, true); beamGeo.translate(0, -4.5, 0);
      const cols = V.neon ? ['#ff3fd0', '#00d4ff', '#9a4aff'] : (V.gold ? ['#ffe7a0', '#ffffff'] : ['#ffffff', '#cfe0ff']);
      for (let i = 0; i < (V.beams || 6); i++) {
        const a = (i / V.beams) * Math.PI * 2;
        const bm = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: cols[i % cols.length], transparent: true, opacity: V.neon ? 0.09 : 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
        bm.position.set(Math.cos(a) * 5, 9.4, Math.sin(a) * 5);
        bm.userData = { a, s: 0.3 + Math.random() * 0.4, ph: Math.random() * 6 };
        g.add(bm); beams.push(bm);
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.4, 10), basic(cols[i % cols.length])); head.position.copy(bm.position); g.add(head);
      }
      let tt = 0;
      updaters.push((dt, ex) => {
        tt += dt;
        for (const b of beams) {
          const u = b.userData;
          b.rotation.x = Math.sin(tt * u.s + u.ph) * 0.45;
          b.rotation.z = Math.cos(tt * u.s * 0.8 + u.ph) * 0.45;
          b.material.opacity = (V.neon ? 0.07 : 0.045) + ex * 0.05;
        }
      });
      // layar besar
      if (V.screen) {
        const scr = textTexture(['FI27', V.title[1]], 1024, 512, { bg: ['#1a0003', '#5a0010', '#1a0003'], colors: ['#ffffff', '#ffd24a'], glow: '#ff2a3a', size: 0.7 });
        const sm = new THREE.MeshBasicMaterial({ map: scr });
        for (let i = 0; i < 4; i++) {
          const s = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.9, 0.1), [M('#111'), M('#111'), M('#111'), M('#111'), sm, sm]);
          const a = i * Math.PI / 2;
          s.position.set(Math.sin(a) * 2.2, 7.8, Math.cos(a) * 2.2); s.rotation.y = a; g.add(s);
        }
        const big = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), new THREE.MeshBasicMaterial({ map: textTexture([V.title[0], 'FIGHTER INDONESIA 27'], 1024, 384, { bg: V.neon ? ['#2a0040', '#7a0080', '#2a0040'] : ['#050510', '#1a1a3a', '#050510'], colors: ['#fff', V.neon ? '#ff9af0' : '#ffd24a'], glow: V.neon ? '#ff3fd0' : '#3a6aff' }) }));
        big.position.set(0, fy + 13, -30); g.add(big);
      }
      // papan LED mengelilingi ring
      const led = textTexture(['FI27 • FIGHTER INDONESIA 27 • BY OSCAR MANDALA • '], 2048, 96, { bg: V.neon ? '#14001f' : '#05050a', fg: V.neon ? '#ff6af0' : '#ffd24a', size: 0.75, italic: true });
      led.wrapS = THREE.RepeatWrapping; led.repeat.x = 2;
      const ledM = new THREE.MeshBasicMaterial({ map: led });
      const a0 = Math.atan2(AISLE_X, Math.sqrt(7.6 * 7.6 - AISLE_X * AISLE_X));
      for (const st of [a0 + 0.22, a0 + Math.PI + 0.22]) {
        const ledBand = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 0.8, 24, 1, true, st, Math.PI - 0.44), ledM);
        ledBand.position.y = fy + 0.4; g.add(ledBand);
      }
      updaters.push(dt => { led.offset.x -= dt * 0.05; });
      if (V.flags) {
        const ids = V.gold ? ['ID', 'US', 'GB', 'BR', 'JP', 'TH', 'RU', 'MX'] : ['ID', 'MY', 'TH', 'PH', 'JP', 'KR', 'VN', 'CN'];
        ids.forEach((id, i) => {
          const a = (i / ids.length) * Math.PI * 2;
          const f = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), new THREE.MeshBasicMaterial({ map: flagTexture(id), side: THREE.DoubleSide }));
          f.position.set(Math.sin(a) * 26, fy + 15, Math.cos(a) * 26); f.lookAt(0, fy + 15, 0); g.add(f);
        });
      }
      if (V.neon) {
        // strip neon
        for (let i = 0; i < 3; i++) {
          const ringN = new THREE.Mesh(new THREE.TorusGeometry(9 + i * 5, 0.06, 6, 48), basic(i % 2 ? '#00d4ff' : '#ff3fd0'));
          ringN.rotation.x = Math.PI / 2; ringN.position.y = fy + 0.05 + i * 1.6; g.add(ringN);
        }
        const stage = new THREE.Mesh(new THREE.BoxGeometry(8, 0.6, 3), M('#1a0628')); stage.position.set(0, fy + 0.3, 18); g.add(stage);
        const arch = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.12, 8, 30, Math.PI), basic('#ff3fd0')); arch.position.set(0, fy + 0.6, 18); g.add(arch);
      }
    }
  }
  return g;
}

export function flagTexture(id) {
  const c = document.createElement('canvas'); c.width = 96; c.height = 64; const g = c.getContext('2d');
  const h = (cols) => cols.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, i * 64 / cols.length, 96, 64 / cols.length + 1); });
  const v = (cols) => cols.forEach((col, i) => { g.fillStyle = col; g.fillRect(i * 96 / cols.length, 0, 96 / cols.length + 1, 64); });
  switch (id) {
    case 'ID': h(['#e31b23', '#ffffff']); break;
    case 'MY': h(['#cc0001', '#fff', '#cc0001', '#fff', '#cc0001', '#fff', '#cc0001']); g.fillStyle = '#010066'; g.fillRect(0, 0, 48, 36); break;
    case 'TH': h(['#a51931', '#f4f5f8', '#2d2a4a', '#2d2a4a', '#f4f5f8', '#a51931']); break;
    case 'PH': h(['#0038a8', '#ce1126']); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 0); g.lineTo(50, 32); g.lineTo(0, 64); g.fill(); break;
    case 'VN': g.fillStyle = '#da251d'; g.fillRect(0, 0, 96, 64); g.fillStyle = '#ff0'; g.font = '40px Arial'; g.textAlign = 'center'; g.fillText('★', 48, 46); break;
    case 'JP': g.fillStyle = '#fff'; g.fillRect(0, 0, 96, 64); g.fillStyle = '#bc002d'; g.beginPath(); g.arc(48, 32, 18, 0, 7); g.fill(); break;
    case 'KR': g.fillStyle = '#fff'; g.fillRect(0, 0, 96, 64); g.fillStyle = '#cd2e3a'; g.beginPath(); g.arc(48, 32, 15, Math.PI, 0); g.fill(); g.fillStyle = '#0047a0'; g.beginPath(); g.arc(48, 32, 15, 0, Math.PI); g.fill(); break;
    case 'CN': g.fillStyle = '#de2910'; g.fillRect(0, 0, 96, 64); g.fillStyle = '#ffde00'; g.font = '24px Arial'; g.fillText('★', 10, 28); break;
    case 'US': h(['#b22234', '#fff', '#b22234', '#fff', '#b22234', '#fff', '#b22234']); g.fillStyle = '#3c3b6e'; g.fillRect(0, 0, 40, 34); break;
    case 'GB': g.fillStyle = '#012169'; g.fillRect(0, 0, 96, 64); g.strokeStyle = '#fff'; g.lineWidth = 12; g.beginPath(); g.moveTo(0, 0); g.lineTo(96, 64); g.moveTo(96, 0); g.lineTo(0, 64); g.stroke(); g.fillStyle = '#fff'; g.fillRect(38, 0, 20, 64); g.fillRect(0, 22, 96, 20); g.fillStyle = '#c8102e'; g.fillRect(42, 0, 12, 64); g.fillRect(0, 26, 96, 12); break;
    case 'BR': g.fillStyle = '#009c3b'; g.fillRect(0, 0, 96, 64); g.fillStyle = '#ffdf00'; g.beginPath(); g.moveTo(48, 6); g.lineTo(90, 32); g.lineTo(48, 58); g.lineTo(6, 32); g.fill(); g.fillStyle = '#002776'; g.beginPath(); g.arc(48, 32, 13, 0, 7); g.fill(); break;
    case 'RU': h(['#fff', '#0039a6', '#d52b1e']); break;
    case 'MX': v(['#006847', '#fff', '#ce1126']); break;
    case 'NL': h(['#ae1c28', '#fff', '#21468b']); break;
    case 'FR': v(['#0055a4', '#fff', '#ef4135']); break;
    case 'NG': v(['#008751', '#fff', '#008751']); break;
    case 'IN': h(['#ff9933', '#fff', '#138808']); break;
    case 'TR': g.fillStyle = '#e30a17'; g.fillRect(0, 0, 96, 64); g.fillStyle = '#fff'; g.beginPath(); g.arc(38, 32, 14, 0, 7); g.fill(); g.fillStyle = '#e30a17'; g.beginPath(); g.arc(42, 32, 11, 0, 7); g.fill(); break;
    case 'AU': g.fillStyle = '#012169'; g.fillRect(0, 0, 96, 64); g.fillStyle = '#fff'; g.font = '18px Arial'; g.fillText('★', 60, 40); g.fillText('★', 20, 54); break;
    case 'SG': h(['#ef3340', '#fff']); break;
    default: h(['#888', '#ccc']);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export const AISLE_X = 3.65;
function inAisle(x, z, R) {
  return (z > R + 0.8 && Math.abs(x - AISLE_X) < 1.5) || (z < -(R + 0.8) && Math.abs(x + AISLE_X) < 1.5);
}

function buildCrowd(V, fy, R, scale) {
  // jumlah dibatasi agar ringan; animasi di GPU
  const cap = { tarkam: 120, gor: 220, pro: 340, intl: 400, world: 460, showbiz: 360 };
  const base = Math.min(V.crowd, cap[V.key] || 300);
  const n = Math.round(base * scale * (GFX.quality === 'low' ? 0.5 : GFX.quality === 'medium' ? 0.72 : 1));
  if (n <= 0) return null;
  const seats = [];
  const jit = () => (Math.random() - 0.5) * 0.12;
  if (V.standing) {
    for (let ring = 0; ring < 7; ring++) {
      const d = R + 2.3 + ring * 0.7;
      const per = Math.floor(d * 8 / 0.62);
      for (let k = 0; k < per; k++) {
        const t = k / per; let x, z;
        const L = d * 8, u = t * L;
        if (u < 2 * d) { x = -d + u; z = -d; } else if (u < 4 * d) { x = d; z = -d + (u - 2 * d); } else if (u < 6 * d) { x = d - (u - 4 * d); z = d; } else { x = -d; z = d - (u - 6 * d); }
        x += jit() * 2; z += jit() * 2;
        if (!inAisle(x, z, R)) seats.push({ x, y: fy, z, row: ring });
      }
    }
  } else {
    for (let row = 0; row < 9; row++) {
      const d = R + 4.2 + row * 1.15, span = d + 1.6;
      for (let side = 0; side < 4; side++) {
        for (let a = -span; a <= span; a += 0.66) {
          let x, z;
          if (side === 0) { x = a; z = -d; } else if (side === 1) { x = a; z = d; } else if (side === 2) { x = -d; z = a; } else { x = d; z = a; }
          if (Math.abs(a) > d - 0.3 && side > 1) continue; // sudut tidak dobel
          x += jit(); z += jit();
          if (!inAisle(x, z, R)) seats.push({ x, y: fy + row * 0.55 + 0.1, z, row });
        }
      }
    }
  }
  // utamakan baris depan
  seats.sort((a, b) => (a.row + Math.random() * 3) - (b.row + Math.random() * 3));
  const people = seats.slice(0, n).map(st => {
    const nearAisle = (st.z > 0 && Math.abs(st.x - AISLE_X) < 3) || (st.z < 0 && Math.abs(st.x + AISLE_X) < 3);
    return { x: st.x, y: st.y, z: st.z, rot: Math.atan2(-st.x, -st.z) + (Math.random() - 0.5) * 0.3, phone: Math.random() < (nearAisle ? 0.45 : 0.16) };
  });
  const shirts = V.neon ? ['#2a1040', '#401060', '#101030', '#ff3fd0', '#111', '#222', '#00a0c0', '#f4f4f4'] : undefined;
  const c = createCrowd(people, { shirts, lowPoly: GFX.quality !== 'high' });
  return { group: c.group, update: (dt, ex) => c.update(dt, ex), crowd: c };
}
