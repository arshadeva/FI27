// Model 3D petarung prosedural + sistem animasi pose
import * as THREE from 'three';

export const GFX = { quality: 'high', shadows: true };

const matCache = new Map();
function mat(color, rough = 0.7, metal = 0, emissive) {
  const key = `${color}|${rough}|${metal}|${emissive || ''}|${GFX.quality}`;
  if (matCache.has(key)) return matCache.get(key);
  let m;
  if (GFX.quality === 'low') m = new THREE.MeshLambertMaterial({ color, emissive: emissive || 0x000000 });
  else m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive: emissive || 0x000000 });
  matCache.set(key, m);
  return m;
}
export function clearMatCache() { matCache.clear(); }

const geoCache = new Map();
function capsule(r, len) {
  const k = `c${r.toFixed(3)}_${len.toFixed(3)}`;
  if (!geoCache.has(k)) geoCache.set(k, new THREE.CapsuleGeometry(r, len, 4, 10));
  return geoCache.get(k);
}
function sphere(r, ws = 16, hs = 12, ts = 0, tl = Math.PI) {
  const k = `s${r}_${ws}_${hs}_${ts}_${tl}`;
  if (!geoCache.has(k)) geoCache.set(k, new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, ts, tl));
  return geoCache.get(k);
}
function box(x, y, z) {
  const k = `b${x}_${y}_${z}`;
  if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(x, y, z));
  return geoCache.get(k);
}

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = GFX.shadows;
  return m;
}

function shade(hex, f) {
  const c = new THREE.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString();
}

// app: {skin, hair, hairColor, beard, height, weight, shorts, gloves}
export function buildFighter(app, opts = {}) {
  const ref = opts.referee;
  const w = THREE.MathUtils.clamp(1 + ((app.weight || 75) - 75) / 110, 0.82, 1.28);
  const skin = mat(app.skin, 0.62);
  const shortsM = mat(ref ? '#1a1a1a' : app.shorts, 0.8);
  const shirtM = mat('#f4f4f4', 0.85);
  const gloveM = mat(app.gloves || '#c8102e', 0.32, 0.05);
  const hairM = mat(app.hairColor || '#111', 0.9);
  const darkM = mat('#151515', 0.6);
  const whiteM = mat('#f2f2f2', 0.6);
  const shoeM = mat(opts.barefoot ? app.skin : (ref ? '#111' : shade(app.shorts, 0.5)), 0.6);

  const J = {};
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body); J.body = body;
  const hips = new THREE.Group(); hips.position.y = 1.0; body.add(hips); J.hips = hips;

  // celana
  const pelvis = mesh(new THREE.CylinderGeometry(0.165 * w, 0.15 * w, 0.24, 14), shortsM, 0, -0.03, 0);
  pelvis.scale.z = 0.78; hips.add(pelvis);
  if (!ref) {
    const band = mesh(new THREE.CylinderGeometry(0.168 * w, 0.168 * w, 0.05, 14), whiteM, 0, 0.08, 0);
    band.scale.z = 0.8; hips.add(band);
  }
  const spine = new THREE.Group(); spine.position.y = 0.08; hips.add(spine); J.spine = spine;
  const torsoM = ref ? shirtM : skin;
  const abd = mesh(capsule(0.13 * w, 0.14), torsoM, 0, 0.1, 0); abd.scale.set(1.12, 1, 0.78); spine.add(abd);
  const chest = new THREE.Group(); chest.position.y = 0.22; spine.add(chest); J.chest = chest;
  const chestMesh = mesh(capsule(0.15, 0.16), torsoM, 0, 0.11, 0);
  chestMesh.scale.set(1.35 * w, 1, 0.78 * Math.sqrt(w)); chest.add(chestMesh);
  if (!ref) {
    // otot dada
    for (const s of [-1, 1]) {
      const pec = mesh(sphere(0.085, 12, 8), skin, s * 0.075 * w, 0.14, 0.05 * Math.sqrt(w));
      pec.scale.set(1.15, 0.7, 0.5); chest.add(pec);
    }
  } else {
    const tie = mesh(box(0.08, 0.035, 0.02), darkM, 0, 0.29, 0.12); chest.add(tie);
    // garis hitam baju wasit
    for (const s of [-1, 1]) chest.add(mesh(box(0.02, 0.3, 0.01), darkM, s * 0.06, 0.1, 0.125));
  }
  const neck = new THREE.Group(); neck.position.y = 0.3; chest.add(neck); J.neck = neck;
  neck.add(mesh(new THREE.CylinderGeometry(0.055 * Math.sqrt(w), 0.065 * Math.sqrt(w), 0.12, 10), skin, 0, 0.03, 0));
  const head = new THREE.Group(); head.position.y = 0.08; neck.add(head); J.head = head;
  const skull = mesh(sphere(0.115, 20, 16), skin, 0, 0.1, 0); skull.scale.set(0.9, 1.08, 1); head.add(skull);
  const jaw = mesh(sphere(0.09, 14, 10), skin, 0, 0.05, 0.02); jaw.scale.set(0.95, 0.8, 1); head.add(jaw);
  // wajah
  for (const s of [-1, 1]) {
    head.add(mesh(sphere(0.016, 8, 6), whiteM, s * 0.04, 0.115, 0.093));
    head.add(mesh(sphere(0.009, 8, 6), darkM, s * 0.04, 0.115, 0.106));
    const brow = mesh(box(0.04, 0.009, 0.012), hairM, s * 0.042, 0.142, 0.103); brow.rotation.z = -s * 0.12; head.add(brow);
    const ear = mesh(sphere(0.026, 8, 6), skin, s * 0.104, 0.1, 0.0); ear.scale.set(0.5, 1, 0.8); head.add(ear);
  }
  const nose = mesh(box(0.024, 0.045, 0.03), mat(shade(app.skin, 0.92), 0.6), 0, 0.088, 0.113); nose.rotation.x = -0.25; head.add(nose);
  head.add(mesh(box(0.042, 0.007, 0.012), mat('#6b2b2b', 0.6), 0, 0.045, 0.1));
  addHair(head, app.hair, hairM);
  addBeard(head, app.beard, hairM);
  if (ref) { const cap = mesh(sphere(0.12, 14, 8, 0, 1.2), darkM, 0, 0.115, -0.005); head.add(cap); }

  // lengan
  for (const s of [1, -1]) {
    const side = s > 0 ? 'l' : 'r';
    const sh = new THREE.Group(); sh.position.set(s * 0.2 * w, 0.24, 0); chest.add(sh); J[side + 'Sh'] = sh;
    const delt = mesh(sphere(0.07 * w, 12, 10), ref ? shirtM : skin, 0, -0.02, 0); sh.add(delt);
    const ua = mesh(capsule(0.055 * w, 0.19), ref ? shirtM : skin, 0, -0.14, 0); sh.add(ua);
    const el = new THREE.Group(); el.position.y = -0.29; sh.add(el); J[side + 'El'] = el;
    el.add(mesh(capsule(0.047 * w, 0.17), skin, 0, -0.12, 0));
    const hand = new THREE.Group(); hand.position.y = -0.27; el.add(hand); J[side + 'Hand'] = hand;
    if (ref) hand.add(mesh(sphere(0.045, 10, 8), skin, 0, 0, 0));
    else {
      const g = mesh(sphere(0.078, 14, 12), gloveM, 0, -0.01, 0.01); g.scale.set(0.95, 1.2, 1.12); hand.add(g);
      const cuff = mesh(new THREE.CylinderGeometry(0.058, 0.06, 0.07, 10), whiteM, 0, 0.07, 0); hand.add(cuff);
    }
  }
  // kaki
  for (const s of [1, -1]) {
    const side = s > 0 ? 'l' : 'r';
    const hp = new THREE.Group(); hp.position.set(s * 0.095 * w, -0.06, 0); hips.add(hp); J[side + 'Hip'] = hp;
    const legM = ref ? shortsM : shortsM;
    // paha atas tertutup celana
    const shortLeg = mesh(new THREE.CylinderGeometry(0.095 * w, 0.085 * w, ref ? 0.44 : 0.2, 12), legM, 0, ref ? -0.2 : -0.08, 0);
    hp.add(shortLeg);
    if (!ref) hp.add(mesh(capsule(0.072 * w, 0.26), skin, 0, -0.24, 0));
    const kn = new THREE.Group(); kn.position.y = -0.44; hp.add(kn); J[side + 'Kn'] = kn;
    kn.add(mesh(capsule(0.058 * w, 0.3), ref ? shortsM : skin, 0, -0.2, 0));
    const an = new THREE.Group(); an.position.y = -0.44; kn.add(an); J[side + 'An'] = an;
    an.add(mesh(box(0.085, 0.06, 0.2), shoeM, 0, -0.02, 0.045));
    if (!opts.barefoot && !ref) an.add(mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.12, 10), shoeM, 0, 0.04, 0));
  }

  const scale = (app.height || 178) / 190;
  root.scale.setScalar(scale);
  root.userData.scale = scale;
  return { root, J };
}

function addHair(head, style, m) {
  const add = (g, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0) => { const h = mesh(g, m, x, y, z); h.scale.set(sx, sy, sz); h.rotation.x = rx; head.add(h); return h; };
  switch (style) {
    case 'botak': break;
    case 'cepak': add(sphere(0.119, 18, 10, 0, 1.15), 0, 0.105, -0.01, 0.92, 1.08, 1, -0.3); break;
    case 'pendek': add(sphere(0.124, 18, 12, 0, 1.55), 0, 0.105, -0.012, 0.93, 1.08, 1.02, -0.38); break;
    case 'spike':
      add(sphere(0.12, 18, 10, 0, 1.2), 0, 0.105, -0.01, 0.92, 1.08, 1, -0.3);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2, r = 0.055;
        const c = add(new THREE.ConeGeometry(0.03, 0.08, 6), Math.cos(a) * r, 0.215, Math.sin(a) * r - 0.01);
        c.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      }
      break;
    case 'mohawk':
      add(box(0.04, 0.09, 0.24), 0, 0.2, -0.02);
      add(sphere(0.117, 18, 10, 0, 1.0), 0, 0.105, -0.01, 0.92, 1.08, 1, -0.3);
      break;
    case 'undercut':
      add(sphere(0.125, 18, 10, 0, 0.95), 0, 0.12, 0.0, 0.95, 1.25, 1.05, -0.15);
      break;
    case 'gondrong':
      add(sphere(0.126, 18, 12, 0, 1.6), 0, 0.105, -0.012, 0.94, 1.08, 1.03, -0.42);
      add(box(0.2, 0.22, 0.06), 0, 0.0, -0.085);
      break;
    case 'kuncir':
      add(sphere(0.124, 18, 12, 0, 1.5), 0, 0.105, -0.012, 0.93, 1.08, 1.02, -0.38);
      add(sphere(0.045, 10, 8), 0, 0.16, -0.12);
      add(capsule(0.025, 0.08), 0, 0.09, -0.15);
      break;
    case 'afro':
      add(sphere(0.155, 16, 12), 0, 0.16, -0.055, 1, 0.9, 0.95);
      break;
    case 'gimbal':
      add(sphere(0.125, 18, 12, 0, 1.55), 0, 0.105, -0.012, 0.93, 1.08, 1.02, -0.38);
      for (let i = 0; i < 10; i++) {
        const a = Math.PI * 0.15 + (i / 9) * Math.PI * 0.7;
        const d = add(capsule(0.016, 0.18), Math.cos(a) * 0.1, 0.0, -Math.sin(a) * 0.09);
        d.rotation.z = Math.cos(a) * 0.2;
      }
      break;
  }
}

function addBeard(head, style, m) {
  const add = (g, x, y, z, sx = 1, sy = 1, sz = 1) => { const h = mesh(g, m, x, y, z); h.scale.set(sx, sy, sz); head.add(h); return h; };
  switch (style) {
    case 'tipis': add(sphere(0.094, 14, 10, 1.5, 1.2), 0, 0.06, 0.021, 0.97, 0.85, 1.02); break;
    case 'kumis': add(box(0.07, 0.014, 0.02), 0, 0.06, 0.104); break;
    case 'kambing': add(box(0.07, 0.014, 0.02), 0, 0.06, 0.104); add(new THREE.ConeGeometry(0.03, 0.07, 8), 0, -0.005, 0.085).rotation.x = Math.PI; break;
    case 'lebat': add(sphere(0.1, 14, 10, 1.3, 1.5), 0, 0.06, 0.022, 0.98, 0.95, 1.05); add(box(0.07, 0.016, 0.02), 0, 0.06, 0.106); break;
  }
}

// ======== POSES ========
// konvensi: lengan/kaki x negatif = ke depan; tulang punggung x positif = condong ke depan; lutut x positif = ditekuk
const J_NAMES = ['body', 'hips', 'spine', 'chest', 'neck', 'head', 'lSh', 'lEl', 'rSh', 'rEl', 'lHip', 'lKn', 'lAn', 'rHip', 'rKn', 'rAn'];
const P = (o) => o;
export const POSES = {
  guard: P({
    hips: [0, -0.45, 0], spine: [0.1, 0.12, 0], chest: [0.06, 0.12, 0], neck: [0.0, 0.1, 0], head: [-0.08, 0.1, 0],
    lSh: [-0.75, 0.15, -0.05], lEl: [-1.95, 0, 0.15], rSh: [-0.55, -0.35, 0.18], rEl: [-2.25, 0, -0.1],
    lHip: [-0.42, 0, 0.1], lKn: [0.5, 0, 0], lAn: [-0.08, 0, 0], rHip: [0.22, 0, -0.1], rKn: [0.42, 0, 0], rAn: [-0.25, 0, 0],
    dy: -0.07,
  }),
  block: P({
    hips: [0, -0.3, 0], spine: [0.22, 0.05, 0], chest: [0.08, 0.15, 0], head: [0.15, 0.05, 0], neck: [0.05, 0.05, 0],
    lSh: [-1.15, 0.45, 0.05], lEl: [-2.35, 0, 0.2], rSh: [-1.1, -0.55, -0.05], rEl: [-2.35, 0, -0.2],
    lHip: [-0.4, 0, 0.1], lKn: [0.6, 0, 0], lAn: [-0.1, 0, 0], rHip: [0.25, 0, -0.1], rKn: [0.55, 0, 0], rAn: [-0.3, 0, 0], dy: -0.1,
  }),
  victory: P({
    hips: [0, 0, 0], spine: [-0.15, 0, 0], chest: [-0.1, 0, 0], head: [-0.35, 0, 0], neck: [-0.1, 0, 0],
    lSh: [-0.4, 0, 2.6], lEl: [-0.4, 0, 0], rSh: [-0.4, 0, -2.6], rEl: [-0.4, 0, 0],
    lHip: [-0.05, 0, 0.12], lKn: [0.05, 0, 0], rHip: [0.05, 0, -0.12], rKn: [0.05, 0, 0], lAn: [0, 0, 0], rAn: [0, 0, 0], dy: 0,
  }),
  taunt: P({
    hips: [0, -0.2, 0], spine: [-0.1, 0, 0], chest: [-0.15, 0.1, 0], head: [-0.15, 0.1, 0],
    lSh: [-0.3, 0, 1.2], lEl: [-0.9, 0, 0], rSh: [-0.3, 0, -1.2], rEl: [-0.9, 0, 0],
    lHip: [-0.2, 0, 0.2], lKn: [0.25, 0, 0], rHip: [0.15, 0, -0.2], rKn: [0.25, 0, 0], lAn: [0, 0, 0], rAn: [0, 0, 0], dy: -0.03,
  }),
  stand: P({
    hips: [0, 0, 0], spine: [0, 0, 0], chest: [0, 0, 0], head: [0, 0, 0], neck: [0, 0, 0],
    lSh: [0.05, 0, 0.12], lEl: [-0.2, 0, 0], rSh: [0.05, 0, -0.12], rEl: [-0.2, 0, 0],
    lHip: [0, 0, 0.05], lKn: [0.05, 0, 0], rHip: [0, 0, -0.05], rKn: [0.05, 0, 0], lAn: [0, 0, 0], rAn: [0, 0, 0], dy: 0,
  }),
  down: P({
    body: [-1.48, 0, 0], hips: [0, 0, 0.05], spine: [0.05, 0, 0], chest: [0, 0, 0], head: [0.2, 0.4, 0], neck: [0, 0, 0],
    lSh: [-0.2, 0, 1.3], lEl: [-0.6, 0, 0], rSh: [-0.6, 0, -1.0], rEl: [-1.0, 0, 0],
    lHip: [-0.25, 0, 0.25], lKn: [0.5, 0, 0], rHip: [-0.05, 0, -0.15], rKn: [0.15, 0, 0], lAn: [0.3, 0, 0], rAn: [0.3, 0, 0], dy: 0, dz: 0,
  }),
  kneel: P({
    body: [0, 0, 0], hips: [0, 0, 0], spine: [0.5, 0, 0], chest: [0.2, 0, 0], head: [0.2, 0, 0],
    lSh: [-0.6, 0, 0.2], lEl: [-0.5, 0, 0], rSh: [-0.9, 0, -0.2], rEl: [-0.3, 0, 0],
    lHip: [-1.5, 0, 0.1], lKn: [1.6, 0, 0], lAn: [0, 0, 0], rHip: [0.1, 0, -0.1], rKn: [1.6, 0, 0], rAn: [0.6, 0, 0], dy: -0.48,
  }),
  // wasit
  refIdle: P({
    hips: [0, 0, 0], spine: [0.12, 0, 0], chest: [0.05, 0, 0], head: [0, 0, 0],
    lSh: [-0.2, 0, 0.25], lEl: [-0.9, 0, 0], rSh: [-0.2, 0, -0.25], rEl: [-0.9, 0, 0],
    lHip: [-0.05, 0, 0.12], lKn: [0.2, 0, 0], rHip: [0.05, 0, -0.12], rKn: [0.2, 0, 0], lAn: [0, 0, 0], rAn: [0, 0, 0], dy: -0.03,
  }),
  refCount: P({
    hips: [0, 0, 0], spine: [0.5, 0, 0], chest: [0.15, 0, 0], head: [-0.2, 0, 0],
    lSh: [-0.2, 0, 0.3], lEl: [-0.5, 0, 0], rSh: [-1.4, 0, -0.1], rEl: [-0.2, 0, 0],
    lHip: [-0.3, 0, 0.15], lKn: [0.6, 0, 0], rHip: [0.1, 0, -0.15], rKn: [0.6, 0, 0], lAn: [0, 0, 0], rAn: [0, 0, 0], dy: -0.12,
  }),
  refStop: P({
    hips: [0, 0, 0], spine: [0.1, 0, 0], chest: [0, 0, 0], head: [0, 0, 0],
    lSh: [-0.2, 0, 1.55], lEl: [0, 0, 0], rSh: [-0.2, 0, -1.55], rEl: [0, 0, 0],
    lHip: [-0.1, 0, 0.2], lKn: [0.2, 0, 0], rHip: [0.1, 0, -0.2], rKn: [0.2, 0, 0], lAn: [0, 0, 0], rAn: [0, 0, 0], dy: -0.03,
  }),
};

// klip serangan: keyframes [t, pose-overrides]
const CLIPS = {
  jab: [[0, {}], [0.35, { lSh: [-1.55, 0.18, -0.1], lEl: [-0.05, 0, 0], chest: [0.06, -0.15, 0], hips: [0, -0.6, 0], head: [-0.05, 0.25, 0], dz: 0.08 }], [0.6, { lSh: [-1.55, 0.18, -0.1], lEl: [-0.08, 0, 0], chest: [0.06, -0.15, 0], hips: [0, -0.6, 0], head: [-0.05, 0.25, 0], dz: 0.08 }], [1, {}]],
  cross: [[0, {}], [0.15, { rSh: [-0.4, -0.3, 0.1], chest: [0.05, 0.25, 0] }], [0.45, { rSh: [-1.58, -0.2, 0.08], rEl: [-0.05, 0, 0], chest: [0.12, -0.35, 0], spine: [0.15, -0.2, 0], hips: [0, -0.05, 0], head: [-0.05, -0.05, 0], rHip: [0.15, 0, -0.1], rAn: [-0.4, 0, 0], dz: 0.15 }], [0.65, { rSh: [-1.58, -0.2, 0.08], rEl: [-0.05, 0, 0], chest: [0.12, -0.35, 0], spine: [0.15, -0.2, 0], hips: [0, -0.05, 0], dz: 0.15 }], [1, {}]],
  hook: [[0, {}], [0.3, { lSh: [-0.25, 0, 1.25], lEl: [-1.6, 0, 0], chest: [0.08, 0.45, 0], hips: [0, -0.7, 0] }], [0.55, { lSh: [-0.25, -0.2, 1.45], lEl: [-1.55, 0, 0], chest: [0.1, -0.55, 0], spine: [0.1, -0.15, 0], hips: [0, -0.1, 0], head: [-0.05, 0.3, 0], dz: 0.1 }], [0.7, { lSh: [-0.25, -0.2, 1.45], lEl: [-1.55, 0, 0], chest: [0.1, -0.6, 0], spine: [0.1, -0.15, 0], hips: [0, -0.1, 0], dz: 0.1 }], [1, {}]],
  upper: [[0, {}], [0.3, { rSh: [0.3, -0.2, -0.15], rEl: [-1.7, 0, 0], spine: [0.3, 0.1, 0], dy: -0.16, chest: [0.1, 0.2, 0] }], [0.55, { rSh: [-1.9, -0.3, 0.05], rEl: [-1.65, 0, 0], spine: [-0.1, -0.25, 0], chest: [-0.05, -0.2, 0], hips: [0, -0.15, 0], head: [-0.2, 0, 0], dy: 0.0, dz: 0.1 }], [0.7, { rSh: [-1.9, -0.3, 0.05], rEl: [-1.65, 0, 0], spine: [-0.1, -0.25, 0], chest: [-0.05, -0.2, 0], hips: [0, -0.15, 0], dz: 0.1 }], [1, {}]],
  kick: [[0, {}], [0.3, { hips: [0, -0.1, 0], rHip: [-1.0, 0, -0.35], rKn: [1.9, 0, 0], spine: [0.0, 0.2, 0.15], lKn: [0.3, 0, 0], dy: -0.03 }], [0.52, { hips: [0, 0.55, 0], rHip: [-1.25, 0.2, -1.15], rKn: [0.12, 0, 0], rAn: [0.5, 0, 0], spine: [-0.05, 0.15, 0.45], chest: [0.0, 0.1, 0.1], lHip: [-0.05, 0.3, 0.1], lKn: [0.15, 0, 0], lAn: [0, 0, 0], lSh: [-0.6, 0, 0.6], rSh: [0.4, 0, -0.5], rEl: [-0.8, 0, 0], head: [0, -0.3, -0.2], dz: 0.05 }], [0.72, { hips: [0, 0.5, 0], rHip: [-1.15, 0.2, -1.05], rKn: [0.3, 0, 0], spine: [-0.05, 0.15, 0.4], lHip: [-0.05, 0.3, 0.1], lKn: [0.15, 0, 0], lSh: [-0.6, 0, 0.6], rSh: [0.4, 0, -0.5] }], [1, {}]],
  hitHead: [[0, {}], [0.2, { head: [-0.6, 0.3, 0.2], neck: [-0.3, 0, 0], spine: [-0.25, 0, 0.1], chest: [-0.15, 0.2, 0], dz: -0.08 }], [1, {}]],
  hitBody: [[0, {}], [0.2, { spine: [0.55, 0, 0], chest: [0.2, 0, 0], head: [0.3, 0, 0], lSh: [-0.4, 0.3, 0], rSh: [-0.4, -0.3, 0], dy: -0.1, dz: -0.06 }], [1, {}]],
  blockHit: [[0, {}], [0.25, { spine: [0.05, 0, 0], dz: -0.06 }], [1, {}]],
  dodge: [[0, {}], [0.35, { spine: [-0.45, 0, 0.25], chest: [-0.1, 0, 0.1], head: [-0.2, 0, 0], dy: -0.12, dz: -0.15, lKn: [0.8, 0, 0], rKn: [0.7, 0, 0] }], [0.7, { spine: [-0.4, 0, 0.2], dy: -0.1, dz: -0.12 }], [1, {}]],
  getup: [[0, { ...POSES.down }], [0.45, { ...POSES.kneel }], [1, {}]],
  taunt: [[0, {}], [0.3, POSES.taunt], [0.7, { ...POSES.taunt, chest: [-0.25, 0.2, 0], head: [-0.3, 0, 0] }], [1, {}]],
};

const ease = t => t * t * (3 - 2 * t);
function v3(p, j, base) { return p[j] || base[j] || [0, 0, 0]; }

export class Animator {
  constructor(J, basePose = 'guard') {
    this.J = J;
    this.base = basePose;
    this.cur = {};
    for (const n of J_NAMES) this.cur[n] = [0, 0, 0];
    this.cur.dy = 0; this.cur.dz = 0;
    this.clip = null; this.t = 0; this.dur = 1;
    this.time = Math.random() * 10;
    this.walkPhase = 0;
    this.move = { f: 0, s: 0 };
    this.bodyK = 10;
    this.snap(basePose);
    this.base = basePose;
  }
  snap(name) {
    const p = POSES[name] || POSES.guard;
    for (const n of J_NAMES) this.cur[n] = (p[n] || [0, 0, 0]).slice();
    this.cur.dy = p.dy || 0; this.cur.dz = p.dz || 0;
    this.base = name;
    this.apply(0);
    this.J.body.position.y = name === 'down' ? 0.13 : 0;
  }
  setBase(name) { this.base = name; }
  play(name, dur) { this.clip = name; this.t = 0; this.dur = dur; }
  get playing() { return !!this.clip; }

  _target() {
    const base = POSES[this.base] || POSES.guard;
    if (!this.clip) return base;
    const keys = CLIPS[this.clip];
    const t = Math.min(1, this.t / this.dur);
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [t0, a] = keys[i], [t1, b] = keys[i + 1];
    const k = ease(THREE.MathUtils.clamp((t - t0) / Math.max(0.0001, t1 - t0), 0, 1));
    const out = {};
    for (const n of J_NAMES) {
      const va = v3(a, n, base), vb = v3(b, n, base);
      out[n] = [va[0] + (vb[0] - va[0]) * k, va[1] + (vb[1] - va[1]) * k, va[2] + (vb[2] - va[2]) * k];
    }
    const ady = a.dy ?? base.dy ?? 0, bdy = b.dy ?? base.dy ?? 0;
    const adz = a.dz ?? base.dz ?? 0, bdz = b.dz ?? base.dz ?? 0;
    out.dy = ady + (bdy - ady) * k; out.dz = adz + (bdz - adz) * k;
    return out;
  }

  update(dt) {
    this.time += dt;
    if (this.clip) { this.t += dt; if (this.t >= this.dur) this.clip = null; }
    const tgt = this._target();
    const k = 1 - Math.exp(-(this.clip ? 38 : 14) * dt);
    const kb = 1 - Math.exp(-this.bodyK * dt);
    for (const n of J_NAMES) {
      const c = this.cur[n], g = tgt[n] || [0, 0, 0];
      const kk = n === 'body' ? kb : k;
      c[0] += (g[0] - c[0]) * kk; c[1] += (g[1] - c[1]) * kk; c[2] += (g[2] - c[2]) * kk;
    }
    const kd = this.base === 'down' ? kb : k;
    this.cur.dy += ((tgt.dy || 0) - this.cur.dy) * kd;
    this.cur.dz += ((tgt.dz || 0) - this.cur.dz) * kd;
    this.apply(dt);
  }

  apply(dt0 = 0.016) {
    const J = this.J, c = this.cur;
    for (const n of J_NAMES) { const j = J[n]; if (j) j.rotation.set(c[n][0], c[n][1], c[n][2]); }
    let dy = c.dy, extraL = 0, extraR = 0, extraKL = 0, extraKR = 0;
    const fighting = this.base === 'guard' || this.base === 'block';
    if (fighting && !this.clip) {
      // pantulan kuda-kuda
      dy += Math.sin(this.time * 6.5) * 0.012;
      J.chest.rotation.y += Math.sin(this.time * 3.2) * 0.04;
      J.lSh.rotation.x += Math.sin(this.time * 6.5 + 1) * 0.04;
      J.rSh.rotation.x += Math.sin(this.time * 6.5 + 2) * 0.04;
    }
    if (this.base === 'victory') { dy += Math.abs(Math.sin(this.time * 5)) * 0.08; J.lSh.rotation.z += Math.sin(this.time * 5) * 0.15; J.rSh.rotation.z -= Math.sin(this.time * 5) * 0.15; }
    const mv = Math.hypot(this.move.f, this.move.s);
    if (mv > 0.05 && this.base !== 'down') {
      this.walkPhase += mv * dt0 * 9;
      const s = Math.sin(this.walkPhase), a = Math.min(1, mv);
      extraL = s * 0.35 * a * Math.sign(this.move.f || 1); extraR = -extraL;
      extraKL = Math.max(0, -s) * 0.45 * a; extraKR = Math.max(0, s) * 0.45 * a;
      dy += Math.abs(Math.cos(this.walkPhase)) * 0.02 * a;
      J.lHip.rotation.z += this.move.s * 0.15 * s; J.rHip.rotation.z += this.move.s * 0.15 * s;
    }
    J.lHip.rotation.x += extraL; J.rHip.rotation.x += extraR;
    J.lKn.rotation.x += extraKL; J.rKn.rotation.x += extraKR;
    J.hips.position.y = 1.0 + dy;
    J.hips.position.z = c.dz;
    const by = this.base === 'down' ? 0.13 : 0;
    J.body.position.y += (by - J.body.position.y) * Math.min(1, dt0 * 6);
  }
}

export function disposeObject(obj) {
  obj.traverse(o => {
    if (o.geometry && !isCached(o.geometry)) o.geometry.dispose();
  });
}
function isCached(g) { for (const v of geoCache.values()) if (v === g) return true; return false; }
