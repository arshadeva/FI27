// Model 3D manusia asli (Quaternius Universal Base Characters, CC0) + retarget animasi prosedural FI27
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

export const MODEL = { ready: false };

// ===== Template wajah, rambut, alis, mata =====
export const FACES = [
  { id: 'standar', name: 'Standar', p: {} },
  { id: 'kotak', name: 'Rahang Kotak', p: { jaw: 0.13, chin: 0.5, brow: 0.3 } },
  { id: 'tirus', name: 'Tirus', p: { jaw: -0.12, chin: 0.7, cheek: -0.6 } },
  { id: 'bulat', name: 'Bulat', p: { jaw: 0.09, cheek: 1, chin: -0.5 } },
  { id: 'tegas', name: 'Tegas', p: { brow: 1, jaw: 0.08, nose: 0.6, chin: 0.6 } },
  { id: 'mancung', name: 'Hidung Mancung', p: { nose: 1.3, noseW: -0.3, cheek: -0.3 } },
  { id: 'petarung', name: 'Petarung', p: { brow: 0.8, nose: 0.5, noseW: 0.9, jaw: 0.15, cheek: 0.5 } },
];
export const HAIRS = [
  { id: 'botak', name: 'Botak' },
  { id: 'cepak', name: 'Cepak', mesh: 'Hair_Buzzed', tex: 1, g: 'male' },
  { id: 'crop', name: 'Crop Pendek', mesh: 'Hair_BuzzedFemale', tex: 1, g: 'female' },
  { id: 'belah', name: 'Belah Samping', mesh: 'Hair_SimpleParted', tex: 1, g: 'male' },
  { id: 'gondrong', name: 'Gondrong', mesh: 'Hair_Long', tex: 2, g: 'female' },
  { id: 'cepol', name: 'Cepol / Kuncir', mesh: 'Hair_Buns', tex: 2, g: 'female' },
];
export const BEARDS = [
  { id: 'none', name: 'Tanpa Brewok' },
  { id: 'lebat', name: 'Brewok Lebat', mesh: 'Hair_Beard', tex: 1, g: 'male' },
];
export const BROWS = [
  { id: 'tebal', name: 'Tebal', mesh: 'Eyebrows_Regular', tex: 1, g: 'male' },
  { id: 'tipis', name: 'Tipis', mesh: 'Eyebrows_Female', tex: 2, g: 'female' },
];
export const EYES = ['#4a2a14', '#1c120b', '#7a5a2a', '#3d6b3a', '#3a68a8', '#6b7680'];
// id rambut lama (v1.0–v1.2) -> template baru
const HAIR_MIGRATE = { pendek: 'belah', spike: 'cepak', mohawk: 'cepak', undercut: 'belah', kuncir: 'cepol', afro: 'gondrong', gimbal: 'gondrong' };
export function normalizeApp(app) {
  if (!app) return app;
  if (!HAIRS.some(h => h.id === app.hair)) app.hair = HAIR_MIGRATE[app.hair] || 'cepak';
  if (!BEARDS.some(b => b.id === app.beard)) app.beard = ['kumis', 'kambing'].includes(app.beard) ? 'lebat' : 'none';
  if (app.gender === 'f') app.beard = 'none';
  if (!FACES.some(f => f.id === app.face)) app.face = 'standar';
  if (!BROWS.some(b => b.id === app.brow)) app.brow = app.gender === 'f' ? 'tipis' : 'tebal';
  if (!app.eye) app.eye = EYES[0];
  if (app.gender !== 'f') app.gender = 'm';
  return app;
}

// ===== pemuatan =====
const MAPS = { lSh: 'upperarm_l', lEl: 'lowerarm_l', lHand: 'hand_l', rSh: 'upperarm_r', rEl: 'lowerarm_r', rHand: 'hand_r', hips: 'pelvis', spine: 'spine_01', chest: 'spine_03', neck: 'neck_01', head: 'Head', lHip: 'thigh_l', lKn: 'calf_l', lAn: 'foot_l', rHip: 'thigh_r', rKn: 'calf_r', rAn: 'foot_r' };
const ALIGN = { upperarm_l: 'lowerarm_l', lowerarm_l: 'hand_l', hand_l: 'middle_01_l', upperarm_r: 'lowerarm_r', lowerarm_r: 'hand_r', hand_r: 'middle_01_r', thigh_l: 'calf_l', calf_l: 'foot_l', thigh_r: 'calf_r', calf_r: 'foot_r' };
const PROXY_PARENT = { body: null, hips: 'body', spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', lSh: 'chest', lEl: 'lSh', lHand: 'lEl', rSh: 'chest', rEl: 'rSh', rHand: 'rEl', lHip: 'hips', lKn: 'lHip', lAn: 'lKn', rHip: 'hips', rKn: 'rHip', rAn: 'rKn' };
const PROXY_ORDER = Object.keys(PROXY_PARENT);
const FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
const DOWN = new THREE.Vector3(0, -1, 0);

export async function loadModels(base = 'models/') {
  const gl = new GLTFLoader();
  const tl = new THREE.TextureLoader();
  const tex = (n, srgb) => tl.loadAsync(base + n).then(t => { t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
  const [male, female, hair, T] = await Promise.all([
    gl.loadAsync(base + 'male.glb'), gl.loadAsync(base + 'female.glb'), gl.loadAsync(base + 'hair.glb'),
    Promise.all([
      tex('male_base.jpg', 1), tex('male_nrm.jpg'), tex('male_rough.jpg'), tex('male_mask.png'),
      tex('female_base.jpg', 1), tex('female_nrm.jpg'), tex('female_rough.jpg'), tex('female_mask.png'),
      tex('hair1_base.jpg', 1), tex('hair1_nrm.jpg'), tex('hair2_base.jpg', 1), tex('hair2_nrm.jpg'), tex('eye.jpg', 1),
    ]),
  ]);
  MODEL.tex = {
    male: { map: T[0], nrm: T[1], rough: T[2], mask: T[3] },
    female: { map: T[4], nrm: T[5], rough: T[6], mask: T[7] },
    hair: { 1: { map: T[8], nrm: T[9] }, 2: { map: T[10], nrm: T[11] } },
    eye: T[12],
  };
  MODEL.male = prepGender(male.scene);
  MODEL.female = prepGender(female.scene);
  MODEL.hair = {};
  hair.scene.traverse(o => { if (o.isMesh) MODEL.hair[o.name] = o.geometry; });
  for (const g of ['male', 'female']) MODEL[g].headSize = MODEL[g].height - MODEL[g].rest.Head.y;
  MODEL.shells = new Map();
  MODEL.ready = true;
}

function prepGender(scene) {
  scene.updateMatrixWorld(true);
  const holder = new THREE.Group(); holder.quaternion.copy(FLIP); holder.add(scene); holder.updateMatrixWorld(true);
  const bones = [], idx = {};
  scene.traverse(o => { if (o.isBone) { idx[o.name] = bones.length; bones.push(o); } });
  let body = null;
  scene.traverse(o => { if (o.isSkinnedMesh && /hero/i.test(o.name)) body = o; });
  // posisi & orientasi istirahat (ruang model: y atas, menghadap +Z, meter)
  const rest = {}, rsq = [];
  const tq = new THREE.Quaternion(), tp = new THREE.Vector3(), ts = new THREE.Vector3();
  for (const b of bones) { b.matrixWorld.decompose(tp, tq, ts); rest[b.name] = tp.clone(); rsq.push(tq.clone()); }
  const bb = new THREE.Box3();
  const pos = body.geometry.attributes.position, v = new THREE.Vector3();
  const meshM = body.matrixWorld.clone(); // sudah termasuk FLIP dari holder
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(meshM); bb.expandByPoint(v); }
  const height = bb.max.y;
  // offset retarget: q_bone(rs) = q_proxy(rs) * off
  const info = [];
  const parentQ = (b) => { const p = b.parent; return p && p.isBone ? null : (() => { p.updateMatrixWorld(true); const q = new THREE.Quaternion(); p.matrixWorld.decompose(tp, q, ts); return q; })(); };
  const proxyOf = {}; for (const [k, n] of Object.entries(MAPS)) proxyOf[n] = k;
  for (let i = 0; i < bones.length; i++) {
    const b = bones[i];
    const pi = b.parent && b.parent.isBone ? idx[b.parent.name] : -1;
    const e = { name: b.name, i, pi, bindQ: b.quaternion.clone(), proxy: proxyOf[b.name] || null, off: null, baseQ: pi < 0 ? parentQ(b) : null };
    if (e.proxy) {
      let off = rsq[i].clone();
      if (ALIGN[b.name]) {
        const dir = rest[ALIGN[b.name]].clone().sub(rest[b.name]).normalize();
        off.premultiply(new THREE.Quaternion().setFromUnitVectors(dir, DOWN));
      }
      e.off = off;
    }
    info.push(e);
  }
  // jari mengepal / rileks (lokal), dihitung pada pose istirahat retarget
  const fingers = { fist: {}, relax: {} };
  const curRs = rsq.map(q => q.clone());
  for (const e of info) if (e.off) curRs[e.i] = e.off.clone();
  for (const mode of ['fist', 'relax']) {
    const rs = curRs.map(q => q.clone());
    for (const e of info) {
      if (e.pi >= 0 && !e.off) rs[e.i] = rs[e.pi].clone().multiply(e.bindQ);
      const m = /^(index|middle|ring|pinky|thumb)_0([123])_(l|r)$/.exec(e.name);
      if (!m) continue;
      const sd = m[3] === 'l' ? -1 : 1;
      const thumb = m[1] === 'thumb';
      const ang = (mode === 'fist' ? (thumb ? 0.55 : [1.45, 1.6, 1.2][+m[2] - 1]) : (thumb ? 0.15 : [0.25, 0.35, 0.3][+m[2] - 1])) * sd;
      const axis = thumb ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
      const P = rs[e.pi];
      const la = axis.clone().applyQuaternion(P.clone().invert());
      const q = new THREE.Quaternion().setFromAxisAngle(la, ang).multiply(e.bindQ);
      fingers[mode][e.name] = q;
      rs[e.i] = P.clone().multiply(q);
    }
  }
  const R = rest;
  return { scene, bones, idx, info, rest: R, height, fingers, bodyName: body.name, meshM, headIdx: body.skeleton.bones.findIndex(b => b.name === 'Head'), neckIdx: body.skeleton.bones.findIndex(b => b.name === 'neck_01') };
}

// ===== material =====
const lin = (hex) => new THREE.Color(hex);
const SKIN_REF = lin('#aa7551');
function bodyMaterial(g, app, outfit) {
  const T = MODEL.tex[g];
  const low = MODEL.quality === 'low';
  const m = low ? new THREE.MeshLambertMaterial({ map: T.map }) : new THREE.MeshStandardMaterial({ map: T.map, normalMap: T.nrm, roughnessMap: T.rough, roughness: 1, metalness: 0, envMapIntensity: 0.45 });
  const sk = lin(app.skin || '#c68a5c');
  const rr = [sk.r / SKIN_REF.r, sk.g / SKIN_REF.g, sk.b / SKIN_REF.b];
  const L = Math.pow(0.3 * rr[0] + 0.55 * rr[1] + 0.15 * rr[2], 0.85);
  const tint = new THREE.Vector3(...rr.map(r => L * Math.pow(r / (0.3 * rr[0] + 0.55 * rr[1] + 0.15 * rr[2]), 0.55)));
  const kit = outfit === 'ref' || outfit === 'coach' || outfit === 'tee' || outfit === 'dress' ? '#222222' : (app.shorts || '#c8102e');
  const u = { uSkin: { value: tint }, uKit: { value: lin(kit) }, uMask: { value: T.mask } };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSkin; uniform vec3 uKit; uniform sampler2D uMask;')
      .replace('#include <map_fragment>', `
#ifdef USE_MAP
  vec4 texel = texture2D( map, vMapUv );
  float mk = texture2D( uMask, vMapUv ).r;
  float lum = dot( texel.rgb, vec3( 0.3, 0.5, 0.2 ) );
  vec3 kitC = uKit * ( 0.45 + 1.2 * lum );
  vec3 skC = texel.rgb * uSkin;
  skC = skC / ( 1.0 + max( skC - 0.7, 0.0 ) );
  diffuseColor.rgb *= mix( skC, kitC, mk );
#endif`);
  };
  m.customProgramCacheKey = () => 'fi27body' + (low ? 'L' : 'S');
  m.userData.own = true;
  return m;
}
function eyeMaterial(app) {
  const m = new THREE.MeshStandardMaterial({ map: MODEL.tex.eye, roughness: 0.15, metalness: 0, envMapIntensity: 0.8 });
  const u = { uIris: { value: lin(app.eye || EYES[0]) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uIris;')
      .replace('#include <map_fragment>', `
#ifdef USE_MAP
  vec4 texel = texture2D( map, vMapUv );
  float sat = max( max( texel.r, texel.g ), texel.b ) - min( min( texel.r, texel.g ), texel.b );
  float lum = dot( texel.rgb, vec3( 0.3, 0.5, 0.2 ) );
  diffuseColor.rgb *= mix( texel.rgb, uIris * ( 0.6 + 2.2 * lum ), smoothstep( 0.05, 0.16, sat ) );
#endif`);
  };
  m.customProgramCacheKey = () => 'fi27eye';
  m.userData.own = true;
  return m;
}
function hairMaterial(col, texId) {
  const T = MODEL.tex.hair[texId];
  const c = lin(col || '#111111').multiplyScalar(2.2);
  c.r = Math.min(1, c.r); c.g = Math.min(1, c.g); c.b = Math.min(1, c.b);
  const m = MODEL.quality === 'low'
    ? new THREE.MeshLambertMaterial({ map: T.map, color: c, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ map: T.map, normalMap: T.nrm, color: c, roughness: 0.55, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.5 });
  m.userData.own = true;
  return m;
}
function clothMaterial(col, rough = 0.8, extra) {
  const m = MODEL.quality === 'low' ? new THREE.MeshLambertMaterial({ color: col }) : new THREE.MeshStandardMaterial({ color: col, roughness: rough, metalness: 0, envMapIntensity: 0.4, ...(extra || {}) });
  m.userData.own = true;
  return m;
}

// ===== pakaian (cangkang dari permukaan badan, ikut skin) =====
function shellGeometry(g, type) {
  const key = g + type;
  if (MODEL.shells.has(key)) return MODEL.shells.get(key);
  const G = MODEL[g], R = G.rest;
  const body = G.scene.getObjectByName(G.bodyName);
  const geo = body.geometry, pos = geo.attributes.position, nor = geo.attributes.normal;
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const names = body.skeleton.bones.map(b => b.name);
  const n = pos.count;
  const P = new Array(n), dom = new Array(n);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    P[i] = v.fromBufferAttribute(pos, i).applyMatrix4(G.meshM).clone();
    let bw = -1, bn = '';
    for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bn = names[si.getComponent(i, k)]; } }
    dom[i] = bn.replace(/_(l|r)$/, '');
  }
  const waist = R.pelvis.y + (g === 'female' ? 0.125 : 0.115);
  const waistB = waist - 0.05;
  const kneeY = R.calf_l.y, thighY = R.thigh_l.y;
  const cut = kneeY + 0.52 * (thighY - kneeY);
  const ankle = R.foot_l.y + 0.035;
  const neckY = R.neck_01.y - 0.01;
  const sleeveX = R.upperarm_l.x + (R.lowerarm_l.x - R.upperarm_l.x) * 0.55;
  const cuffX = R.hand_l.x - 0.04;
  const S = { pelvis: 1, thigh: 1, spine_01: 1, spine_02: 1, spine_03: 1, clavicle: 1, upperarm: 1, lowerarm: 1, calf: 1, foot: 1, ball: 1, neck_01: 1 };
  let test, thick, band = null, clampP = (p) => p;
  switch (type) {
    case 'trunks':
      test = (i) => ['pelvis', 'thigh', 'spine_01', 'spine_02'].includes(dom[i]) && P[i].y > cut && P[i].y < waistB;
      thick = (i) => 0.007 + 0.03 * THREE.MathUtils.smoothstep(waist - P[i].y, 0.03, waist - cut) * (dom[i] === 'thigh' ? 1 : 0.5);
      clampP = (p) => { p.y = THREE.MathUtils.clamp(p.y, cut, waistB); return p; };
      break;
    case 'band':
      test = (i) => ['pelvis', 'thigh', 'spine_01', 'spine_02'].includes(dom[i]) && P[i].y > waistB && P[i].y < waist;
      thick = (i) => 0.011;
      clampP = (p) => { p.y = THREE.MathUtils.clamp(p.y, waistB, waist); return p; };
      break;
    case 'shirtS': case 'shirtL':
      test = (i) => {
        const d = dom[i], ax = Math.abs(P[i].x);
        if (P[i].y < waist - 0.07 || P[i].y > neckY) return false;
        if (['spine_01', 'spine_02', 'spine_03', 'clavicle', 'pelvis'].includes(d)) return ax < R.upperarm_l.x + 0.06;
        if (d === 'upperarm') return type === 'shirtL' || ax < sleeveX;
        if (d === 'lowerarm') return type === 'shirtL' && ax < cuffX;
        return false;
      };
      thick = (i) => 0.008 + (dom[i] === 'pelvis' ? 0.016 : P[i].y < waist + 0.02 ? 0.01 : 0) + (dom[i] === 'upperarm' || dom[i] === 'lowerarm' ? 0.006 : 0);
      clampP = (p) => {
        p.y = THREE.MathUtils.clamp(p.y, waist - 0.07, neckY);
        const lim = type === 'shirtL' ? cuffX : sleeveX;
        if (Math.abs(p.x) > lim) p.x = Math.sign(p.x) * lim;
        return p;
      };
      break;
    case 'pants':
      test = (i) => ['pelvis', 'thigh', 'calf', 'spine_01'].includes(dom[i]) && P[i].y > ankle + 0.04 && P[i].y < waist + 0.015;
      thick = (i) => 0.01 + (dom[i] === 'calf' ? 0.012 : 0.006);
      clampP = (p) => { p.y = THREE.MathUtils.clamp(p.y, ankle + 0.04, waist + 0.015); return p; };
      break;
    case 'shoes': case 'boots': {
      const top = type === 'boots' ? R.foot_l.y + 0.17 : ankle + 0.045;
      test = (i) => ['foot', 'ball', 'calf'].includes(dom[i]) && P[i].y < top;
      thick = (i) => 0.009 + (P[i].y < 0.02 ? 0.006 : 0);
      clampP = (p) => { p.y = Math.min(p.y, top); return p; };
      break;
    }
  }
  const idx = geo.index.array;
  const tri = [[], []];
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    const ok = (test(a) ? 1 : 0) + (test(b) ? 1 : 0) + (test(c) ? 1 : 0);
    if (ok < 1) continue;
    tri[0].push(a, b, c);
  }
  // salin atribut + dorong keluar sepanjang normal (ruang mentah: skala 1/100)
  const used = new Map(); const order = [];
  for (const list of tri) for (const k of list) if (!used.has(k)) { used.set(k, order.length); order.push(k); }
  const m = order.length;
  const np = new Float32Array(m * 3), nn = new Float32Array(m * 3), nu = new Float32Array(m * 2);
  const nsi = new (si.array.constructor)(m * 4), nsw = new Float32Array(m * 4);
  const uv = geo.attributes.uv;
  const sc = 1 / G.meshM.getMaxScaleOnAxis();
  const Mi = G.meshM.clone().invert();
  const q = new THREE.Vector3();
  for (let j = 0; j < m; j++) {
    const i = order[j], t = thick(i) * sc;
    if (test(i)) q.fromBufferAttribute(pos, i); else q.copy(clampP(P[i].clone())).applyMatrix4(Mi);
    np[j * 3] = q.x + nor.getX(i) * t; np[j * 3 + 1] = q.y + nor.getY(i) * t; np[j * 3 + 2] = q.z + nor.getZ(i) * t;
    nn[j * 3] = nor.getX(i); nn[j * 3 + 1] = nor.getY(i); nn[j * 3 + 2] = nor.getZ(i);
    nu[j * 2] = uv.getX(i); nu[j * 2 + 1] = uv.getY(i);
    for (let k = 0; k < 4; k++) { nsi[j * 4 + k] = si.getComponent(i, k); nsw[j * 4 + k] = sw.getComponent(i, k); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(np, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(nu, 2));
  out.setAttribute('skinIndex', new THREE.BufferAttribute(nsi, 4));
  out.setAttribute('skinWeight', new THREE.BufferAttribute(nsw, 4));
  const ind = [...tri[0].map(k => used.get(k)), ...tri[1].map(k => used.get(k))];
  out.setIndex(ind);
  MODEL.shells.set(key, out);
  return out;
}

// ===== deformasi wajah =====
function faceDeform(G, p, x, y, z, w) {
  // x,y,z: ruang model (meter), relatif tulang kepala; w: bobot kepala
  const ss = THREE.MathUtils.smoothstep;
  let dx = 0, dy = 0, dz = 0;
  const front = ss(z, -0.01, 0.05);
  if (p.jaw) { const f = ss(y, 0.07, 0.0) * (1 - ss(y, -0.07, -0.11)); dx += x * p.jaw * f; }
  if (p.chin) { const f = ss(y, 0.0, -0.05) * ss(z, 0.03, 0.08) * (1 - ss(Math.abs(x), 0.02, 0.05)); dz += 0.012 * p.chin * f; dy -= 0.007 * p.chin * f; }
  if (p.cheek) { const f = ss(Math.abs(x), 0.02, 0.05) * ss(y, -0.02, 0.03) * (1 - ss(y, 0.06, 0.09)) * front; dx += Math.sign(x) * 0.007 * p.cheek * f; dz += 0.003 * p.cheek * f; }
  const nz = ss(z, 0.07, 0.11) * (1 - ss(Math.abs(x), 0.012, 0.03)) * ss(y, 0.0, 0.03) * (1 - ss(y, 0.08, 0.1));
  if (p.nose) { dz += 0.012 * p.nose * nz; }
  if (p.noseW) { dx += x * 0.6 * p.noseW * nz; }
  if (p.brow) { const f = ss(y, 0.07, 0.095) * (1 - ss(y, 0.115, 0.14)) * ss(z, 0.05, 0.09) * (1 - ss(Math.abs(x), 0.055, 0.075)); dz += 0.007 * p.brow * f; dy -= 0.002 * p.brow * f; }
  return [dx * w, dy * w, dz * w];
}
function deformBodyGeo(G, geo, p) {
  const out = new THREE.BufferGeometry();
  for (const k of Object.keys(geo.attributes)) out.setAttribute(k, geo.attributes[k]);
  out.setIndex(geo.index); out.groups = geo.groups;
  const pos = geo.attributes.position.clone();
  const si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const H = G.rest.Head, M = G.meshM, Mi = M.clone().invert();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    let w = 0;
    for (let k = 0; k < 4; k++) { const j = si.getComponent(i, k); if (j === G.headIdx) w += sw.getComponent(i, k); else if (j === G.neckIdx) w += sw.getComponent(i, k) * 0.5; }
    if (w < 0.02) continue;
    v.fromBufferAttribute(pos, i).applyMatrix4(M);
    const d = faceDeform(G, p, v.x - H.x, v.y - H.y, v.z - H.z, w);
    v.x += d[0]; v.y += d[1]; v.z += d[2];
    v.applyMatrix4(Mi);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  out.setAttribute('position', pos);
  out.computeVertexNormals();
  out.boundingSphere = geo.boundingSphere; out.userData.own = true;
  return out;
}
function headPiece(name, nativeG, G, s, matl, faceP) {
  const src = MODEL.hair[name]; if (!src) return null;
  const N = MODEL[nativeG];
  let geo = src;
  if (faceP && Object.keys(faceP).length && nativeG === G.name) {
    geo = src.clone(); geo.userData.own = true;
    const pos = geo.attributes.position, H = N.rest.Head;
    for (let i = 0; i < pos.count; i++) {
      const d = faceDeform(G, faceP, pos.getX(i) - H.x, pos.getY(i) - H.y, pos.getZ(i) - H.z, 1);
      pos.setXYZ(i, pos.getX(i) + d[0], pos.getY(i) + d[1], pos.getZ(i) + d[2]);
    }
  }
  const m = new THREE.Mesh(geo, matl);
  const k = G.headSize / N.headSize;
  const H = N.rest.Head;
  m.scale.setScalar(s * k);
  m.position.set(-H.x * s * k, -H.y * s * k, -H.z * s * k);
  return m;
}

// ===== karakter =====
/*
 * Membuat karakter: proxy J (sendi tak terlihat untuk Animator) + model skinned yang mengikutinya.
 * outfit: 'fight' | 'weigh' | 'tee' | 'coach' | 'ref'
 */
export function buildModelFighter(app, opts, shadows) {
  normalizeApp(app);
  const outfit = opts.outfit || (opts.referee ? 'ref' : 'fight');
  const gName = app.gender === 'f' ? 'female' : 'male';
  const G = MODEL[gName]; G.name = gName;
  const R = G.rest;
  const s = 1.9 / G.height;
  const w = THREE.MathUtils.clamp(1 + ((app.weight || 75) - 75) / 140, 0.88, 1.2);
  const bw = Math.sqrt(w);

  // --- proxy sendi
  const J = {};
  const root = new THREE.Group();
  for (const n of PROXY_ORDER) { J[n] = new THREE.Group(); if (PROXY_PARENT[n]) J[PROXY_PARENT[n]].add(J[n]); else root.add(J[n]); }
  const rel = (a, b) => R[a].clone().sub(R[b]).multiplyScalar(s);
  const pz = new THREE.Vector3(R.pelvis.x, R.pelvis.y, 0);
  J.hips.position.set(0, R.pelvis.y * s, 0); J.hips.userData.h = R.pelvis.y * s;
  J.spine.position.copy(R.spine_01.clone().sub(pz).multiplyScalar(s));
  J.chest.position.copy(rel('spine_03', 'spine_01'));
  J.neck.position.copy(rel('neck_01', 'spine_03'));
  J.head.position.copy(rel('Head', 'neck_01'));
  for (const sd of ['l', 'r']) {
    J[sd + 'Sh'].position.copy(rel('upperarm_' + sd, 'spine_03')).multiply(new THREE.Vector3(bw, 1, 1));
    J[sd + 'El'].position.set(0, -R['lowerarm_' + sd].distanceTo(R['upperarm_' + sd]) * s, 0);
    J[sd + 'Hand'].position.set(0, -R['hand_' + sd].distanceTo(R['lowerarm_' + sd]) * s, 0);
    J[sd + 'Hip'].position.copy(R['thigh_' + sd].clone().sub(pz).multiplyScalar(s)).multiply(new THREE.Vector3(bw, 1, 1));
    J[sd + 'Kn'].position.set(0, -R['calf_' + sd].distanceTo(R['thigh_' + sd]) * s, 0);
    J[sd + 'An'].position.set(0, -R['foot_' + sd].distanceTo(R['calf_' + sd]) * s, 0);
  }

  // --- model
  const scene = SkeletonUtils.clone(G.scene);
  const holder = new THREE.Group();
  holder.quaternion.copy(FLIP);
  holder.scale.set(s * bw, s, s * (0.5 + 0.5 * bw));
  holder.add(scene);
  root.add(holder);
  const bones = [];
  scene.traverse(o => { if (o.isBone) bones.push(o); });
  const fingers = G.fingers[outfit === 'fight' || outfit === 'weigh' ? 'fist' : 'relax'];
  root.userData.fem = gName === 'female';
  for (const b of bones) if (fingers[b.name]) b.quaternion.copy(fingers[b.name]);
  const faceP = (FACES.find(f => f.id === app.face) || FACES[0]).p;
  const own = [];
  let bodyMesh = null;
  scene.traverse(o => {
    if (!o.isSkinnedMesh) return;
    o.frustumCulled = false;
    o.castShadow = shadows; o.receiveShadow = false;
    if (o.name === G.bodyName) {
      bodyMesh = o;
      o.material = bodyMaterial(gName, app, outfit);
      if (Object.keys(faceP).length) o.geometry = deformBodyGeo(G, o.geometry, faceP);
    } else if (/eyes/i.test(o.name)) { o.material = eyeMaterial(app); o.castShadow = false; }
    else o.visible = false; // alis skinned diganti alis pilihan
  });
  // pakaian
  const kit = app.shorts || '#c8102e';
  const addShell = (type, col, bandCol, rough) => {
    if (bandCol) addShell('band', bandCol, null, rough);
    const geo = shellGeometry(gName, type);
    const sm = new THREE.SkinnedMesh(geo, clothMaterial(col, rough));
    sm.bind(bodyMesh.skeleton, bodyMesh.bindMatrix);
    sm.frustumCulled = false; sm.castShadow = shadows;
    bodyMesh.parent.add(sm);
    return sm;
  };
  const shade = (hex, f) => '#' + new THREE.Color(hex).multiplyScalar(f).getHexString();
  if (outfit === 'fight' || outfit === 'weigh') {
    addShell('trunks', kit, outfit === 'fight' ? '#f2f2f2' : shade(kit, 0.6), 0.5);
    if (outfit === 'fight' && !opts.barefoot) addShell('boots', shade(kit, 0.5), null, 0.45);
  } else if (outfit === 'ringgirl') {
    addShell('shoes', '#111111', null, 0.3);
  } else if (outfit === 'dress') {
    addShell('shirtS', app.shirt || '#e0115f', null, 0.7);
    addShell('trunks', app.shirt || '#e0115f', null, 0.7);
    addShell('shoes', '#111111', null, 0.3);
  } else if (outfit === 'tee') {
    addShell('shirtS', app.shirt || shade(kit, 0.4), null, 0.85);
    addShell('pants', '#1d1d22', null, 0.85);
    addShell('shoes', '#efefef', null, 0.6);
  } else if (outfit === 'coach') {
    addShell('shirtL', app.jacket || '#1b2440', null, 0.8);
    addShell('pants', app.jacket ? shade(app.jacket, 0.6) : '#101522', null, 0.85);
    addShell('shoes', '#161616', null, 0.5);
  } else if (outfit === 'ref') {
    addShell('shirtS', '#e9eef5', null, 0.85);
    addShell('pants', '#141414', null, 0.85);
    addShell('shoes', '#101010', null, 0.4);
  }
  // rambut, jenggot, alis (menempel di sendi kepala)
  const hairCol = app.hairColor || '#111111';
  const hairDef = HAIRS.find(h => h.id === (outfit === 'ref' ? 'cepak' : app.hair));
  if (hairDef && hairDef.mesh) { const hm = headPiece(hairDef.mesh, hairDef.g, G, s, hairMaterial(hairCol, hairDef.tex)); if (hm) { hm.castShadow = shadows; J.head.add(hm); } }
  const beardDef = BEARDS.find(b => b.id === app.beard);
  if (beardDef && beardDef.mesh) { const bm = headPiece(beardDef.mesh, beardDef.g, G, s, hairMaterial(hairCol, beardDef.tex), faceP); if (bm) J.head.add(bm); }
  const browDef = BROWS.find(b => b.id === app.brow) || BROWS[0];
  { const em = headPiece(browDef.mesh, browDef.g, G, s, hairMaterial(shade(hairCol, 0.8), browDef.tex), faceP); if (em) J.head.add(em); }

  // --- retarget
  const st = { G, bones, holder, scene, J };
  const rootBone = bones[0];
  scene.updateMatrixWorld(true);
  holder.updateMatrix();
  const M = new THREE.Matrix4().compose(new THREE.Vector3(), FLIP, holder.scale);
  const chain = [];
  for (let o = rootBone; o !== holder; o = o.parent) chain.unshift(o);
  for (const o of chain) { o.updateMatrix(); M.multiply(o.matrix); }
  st.pelvisInv = M.invert();
  const baseQ = new THREE.Quaternion().copy(FLIP);
  for (const o of chain) baseQ.multiply(o.quaternion);
  st.baseQ = baseQ;
  st.pOff = new THREE.Vector3(0, 0, R.pelvis.z * s);
  const pq = {}; for (const n of PROXY_ORDER) pq[n] = new THREE.Quaternion();
  const rs = bones.map(() => new THREE.Quaternion());
  const tq = new THREE.Quaternion(), tv = new THREE.Vector3(), hp = new THREE.Vector3();
  const pelvis = bones[G.idx.pelvis];
  J.__sync = () => {
    for (const n of PROXY_ORDER) { const p = PROXY_PARENT[n]; if (p) pq[n].copy(pq[p]).multiply(J[n].quaternion); else pq[n].copy(J[n].quaternion); }
    const info = G.info;
    for (let i = 0; i < info.length; i++) {
      const e = info[i];
      if (e.pi < 0) { rs[i].copy(baseQ); continue; }
      if (e.off) {
        rs[i].copy(pq[e.proxy]).multiply(e.off);
        bones[i].quaternion.copy(tq.copy(rs[e.pi]).invert().multiply(rs[i]));
      } else rs[i].copy(rs[e.pi]).multiply(bones[i].quaternion);
    }
    // posisi panggul mengikuti proxy
    hp.copy(J.hips.position).applyQuaternion(pq.body).add(J.body.position);
    tv.copy(st.pOff).applyQuaternion(pq.hips).add(hp);
    pelvis.position.copy(tv.applyMatrix4(st.pelvisInv));
  };
  const scale = (app.height || 178) / 190;
  root.scale.setScalar(scale);
  root.userData.scale = scale;
  root.userData.model = true;
  return { root, J };
}

export function disposeModel(root) {
  root.traverse(o => {
    if (o.geometry && o.geometry.userData.own) o.geometry.dispose();
    const ms = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    for (const m of ms) if (m.userData && m.userData.own) m.dispose();
  });
}
