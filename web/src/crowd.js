// Penonton manusia (instanced, animasi sepenuhnya di GPU => ringan untuk HP)
// Tiap orang: kaki, celana, sepatu, badan berbaju, leher, kepala, rambut/topi, 2 lengan
// Mode lengan: 0 santai, 1 sorak (angkat tangan), 2 tepuk tangan, 3 pegang HP (foto + flash)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// part: 0 kulit, 1 baju, 2 celana, 3 rambut/topi, 4 sepatu, 5 HP, 6 flash
function P(geo, part, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  if (rx) g.rotateX(rx);
  g.scale(sx, sy, sz); g.translate(x, y, z);
  const n = g.attributes.position.count;
  g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'part'].includes(k)) g.deleteAttribute(k);
  return g;
}

const geoCache = {};
function bodyGeo(variant, lowPoly) {
  const key = variant + (lowPoly ? 'L' : 'H');
  if (geoCache[key]) return geoCache[key];
  const s = lowPoly ? 6 : 8;
  const parts = [
    P(new THREE.BoxGeometry(0.11, 0.08, 0.24), 4, 0.1, 0.04, 0.04),
    P(new THREE.BoxGeometry(0.11, 0.08, 0.24), 4, -0.1, 0.04, 0.04),
    P(new THREE.CylinderGeometry(0.072, 0.058, 0.8, s, 1, true), 2, 0.1, 0.47, 0),
    P(new THREE.CylinderGeometry(0.072, 0.058, 0.8, s, 1, true), 2, -0.1, 0.47, 0),
    P(new THREE.CylinderGeometry(0.17, 0.165, 0.2, s + 2), 2, 0, 0.9, 0, 1, 1, 0.72),
    P(new THREE.CylinderGeometry(0.205, 0.165, 0.5, s + 2, 1, true), 1, 0, 1.24, 0, 1, 1, 0.62),
    P(new THREE.SphereGeometry(0.205, s + 2, 3, 0, Math.PI * 2, 0, Math.PI / 2), 1, 0, 1.49, 0, 1, 0.32, 0.62),
    P(new THREE.CylinderGeometry(0.048, 0.055, 0.12, s), 0, 0, 1.55, 0),
    P(new THREE.SphereGeometry(0.104, s + 2, s - 1), 0, 0, 1.665, 0.005, 1, 1.17, 1.05),
    P(new THREE.BoxGeometry(0.024, 0.04, 0.03), 0, 0, 1.655, 0.108),
  ];
  if (variant === 0) { // rambut pendek
    parts.push(P(new THREE.SphereGeometry(0.112, s + 2, 5, 0, Math.PI * 2, 0, Math.PI * 0.56), 3, 0, 1.685, -0.008, 1, 1.12, 1.08));
  } else if (variant === 1) { // rambut panjang
    parts.push(P(new THREE.SphereGeometry(0.114, s + 2, 5, 0, Math.PI * 2, 0, Math.PI * 0.6), 3, 0, 1.685, -0.01, 1.03, 1.15, 1.1));
    parts.push(P(new THREE.BoxGeometry(0.21, 0.3, 0.07), 3, 0, 1.53, -0.085));
  } else { // topi
    parts.push(P(new THREE.SphereGeometry(0.116, s + 2, 4, 0, Math.PI * 2, 0, Math.PI * 0.48), 3, 0, 1.69, -0.005, 1, 1.0, 1.06));
    parts.push(P(new THREE.CylinderGeometry(0.075, 0.075, 0.014, s), 3, 0, 1.705, 0.1, 1.2, 1, 1));
  }
  const g = mergeGeometries(parts);
  g.computeBoundingSphere();
  geoCache[key] = g; return g;
}
function armGeo(lowPoly) {
  const key = 'arm' + (lowPoly ? 'L' : 'H');
  if (geoCache[key]) return geoCache[key];
  const s = lowPoly ? 5 : 7;
  const g = mergeGeometries([
    P(new THREE.SphereGeometry(0.068, 6, 3), 1, 0, 0, 0),
    P(new THREE.CylinderGeometry(0.064, 0.056, 0.24, s, 1, true), 1, 0, -0.12, 0),
    P(new THREE.CylinderGeometry(0.05, 0.04, 0.36, s, 1, true), 0, 0, -0.4, 0),
    P(new THREE.SphereGeometry(0.047, 5, 3), 0, 0, -0.6, 0.005),
    P(new THREE.BoxGeometry(0.075, 0.014, 0.145), 5, 0, -0.64, 0.025),
    P(new THREE.OctahedronGeometry(0.013), 6, 0.022, -0.65, 0.075),
  ]);
  g.computeBoundingSphere();
  geoCache[key] = g; return g;
}

const VERT_HEAD = /* glsl */`
uniform float uTime; uniform float uExcite; uniform float uFlash;
attribute float part;
attribute vec3 iSkin; attribute vec3 iShirt; attribute vec3 iPants; attribute vec3 iHair;
attribute vec4 iAnim;   // fase, kecepatan, tinggi lompat, reaksi
attribute vec2 iArm;    // sisi (+1 kiri, -1 kanan, 0 badan), mode
varying vec3 vCC; varying float vFl;
mat3 cRotX(float a){ float c = cos(a), s = sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
mat3 cRotZ(float a){ float c = cos(a), s = sin(a); return mat3(c,s,0., -s,c,0., 0.,0.,1.); }
`;
const VERT_NORMAL = /* glsl */`
#include <beginnormal_vertex>
float cE = clamp(uExcite * iAnim.w, 0.0, 1.0);
float cT = uTime * iAnim.y + iAnim.x;
float cBob = max(0.0, sin(uTime * iAnim.y * 1.7 + iAnim.x)) * iAnim.z * (0.15 + cE * 2.2);
mat3 cR = mat3(1.0);
float cSide = iArm.x, cMode = iArm.y;
if (abs(cSide) > 0.5) {
  float ax = -0.06 + sin(cT * 0.5) * 0.05, bz = cSide * 0.1;
  if (cMode < 0.5) { ax = mix(ax, -1.1 + 0.25 * sin(cT * 2.3 + cSide), cE * 0.55); bz = mix(bz, cSide * 0.3, cE * 0.5); }
  else if (cMode < 1.5) { ax = mix(ax, -2.7 + 0.28 * sin(cT * 2.1 + cSide * 1.3), cE); bz = cSide * mix(0.1, 0.38 + 0.14 * sin(cT * 2.1), cE); }
  else if (cMode < 2.5) { float k = clamp(cE + 0.35, 0.0, 1.0); ax = mix(ax, -1.25, k); bz = mix(bz, -cSide * (0.27 + 0.13 * sin(uTime * 12.0 + iAnim.x)), k); }
  else { ax = -1.9 + 0.05 * sin(cT * 0.7); bz = -cSide * 0.24; }
  cR = cRotZ(bz) * cRotX(ax);
}
objectNormal = cR * objectNormal;
`;
const VERT_POS = /* glsl */`
#include <begin_vertex>
vFl = 0.0;
if (part > 4.5 && cMode < 2.5) transformed = vec3(0.0);
if (part > 5.5 && cMode > 2.5) {
  float fl = step(fract(uTime * (0.07 + uFlash * 0.35) + iAnim.x * 1.37), 0.02 + uFlash * 0.01);
  vec3 c0 = vec3(0.022, -0.65, 0.075);
  transformed = c0 + (transformed - c0) * (1.0 + fl * 9.0);
  vFl = fl;
}
transformed = cR * transformed;
transformed.y += cBob;
vCC = part < 0.5 ? iSkin : part < 1.5 ? iShirt : part < 2.5 ? iPants : part < 3.5 ? iHair : part < 4.5 ? vec3(0.09) : part < 5.5 ? vec3(0.06) : vec3(0.8);
`;

function crowdMaterial(uniforms) {
  const m = new THREE.MeshLambertMaterial({ color: '#ffffff' });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uniforms.uTime; sh.uniforms.uExcite = uniforms.uExcite; sh.uniforms.uFlash = uniforms.uFlash;
    sh.vertexShader = VERT_HEAD + sh.vertexShader
      .replace('#include <beginnormal_vertex>', VERT_NORMAL)
      .replace('#include <begin_vertex>', VERT_POS);
    sh.fragmentShader = 'varying vec3 vCC; varying float vFl;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vCC;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(vFl) * 6.0;');
  };
  m.customProgramCacheKey = () => 'fi27crowd';
  return m;
}

const SKINS = ['#f1c9a5', '#e6b98f', '#d9a274', '#c68a5c', '#b07446', '#965e38', '#7a4a2a'];
const HAIRS = ['#111111', '#1c140e', '#2b1d12', '#3a2614', '#111111', '#5a3a1e', '#888888'];
const PANTS = ['#1d2433', '#22252b', '#2f3b55', '#3a3a3a', '#4a3b2a', '#121212', '#5a6070', '#20304a'];
const CAPS = ['#c8102e', '#111111', '#1f4fd1', '#f4f4f4', '#2e7d32', '#ffcc00'];

/**
 * people: [{x,y,z,rot,h?, mode?, phone?}]
 * opt: { shirts:[], lowPoly, react }
 */
export function createCrowd(people, opt = {}) {
  const group = new THREE.Group();
  const uniforms = { uTime: { value: Math.random() * 100 }, uExcite: { value: 0.3 }, uFlash: { value: 0.3 } };
  const mat = crowdMaterial(uniforms);
  const shirts = opt.shirts || ['#c8102e', '#f4f4f4', '#222', '#1f4fd1', '#ffcc00', '#2e7d32', '#555', '#8a5a2a', '#e86a1a', '#333a55'];
  const col = new THREE.Color();
  // bagi per varian tubuh
  const byV = [[], [], []];
  for (const p of people) {
    p.v = p.v ?? (Math.random() < 0.3 ? 1 : Math.random() < 0.22 ? 2 : 0);
    p.h = p.h ?? (p.v === 1 ? 0.92 + Math.random() * 0.1 : 0.96 + Math.random() * 0.14);
    p.w = p.w ?? (0.92 + Math.random() * 0.2);
    p.skin = SKINS[(Math.random() * SKINS.length) | 0];
    p.shirt = shirts[(Math.random() * shirts.length) | 0];
    p.pants = PANTS[(Math.random() * PANTS.length) | 0];
    p.hair = p.v === 2 ? CAPS[(Math.random() * CAPS.length) | 0] : (Math.random() < 0.08 ? p.skin : HAIRS[(Math.random() * HAIRS.length) | 0]);
    if (p.mode == null) { const r = Math.random(); p.mode = r < 0.4 ? 1 : r < 0.68 ? 2 : 0; }
    p.ph = Math.random() * 20; p.sp = 2.6 + Math.random() * 2.4; p.amp = 0.025 + Math.random() * 0.05; p.react = 0.6 + Math.random() * 0.6;
    byV[p.v].push(p);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const attrs = (n) => ({
    iSkin: new Float32Array(n * 3), iShirt: new Float32Array(n * 3), iPants: new Float32Array(n * 3), iHair: new Float32Array(n * 3),
    iAnim: new Float32Array(n * 4), iArm: new Float32Array(n * 2),
  });
  const fill = (a, i, p, side, mode) => {
    col.set(p.skin).toArray(a.iSkin, i * 3); col.set(p.shirt).toArray(a.iShirt, i * 3);
    col.set(p.pants).toArray(a.iPants, i * 3); col.set(p.hair).toArray(a.iHair, i * 3);
    a.iAnim[i * 4] = p.ph; a.iAnim[i * 4 + 1] = p.sp; a.iAnim[i * 4 + 2] = p.amp; a.iAnim[i * 4 + 3] = p.react;
    a.iArm[i * 2] = side; a.iArm[i * 2 + 1] = mode;
  };
  const attach = (geo, a) => {
    const g = geo.clone();
    g.setAttribute('iSkin', new THREE.InstancedBufferAttribute(a.iSkin, 3));
    g.setAttribute('iShirt', new THREE.InstancedBufferAttribute(a.iShirt, 3));
    g.setAttribute('iPants', new THREE.InstancedBufferAttribute(a.iPants, 3));
    g.setAttribute('iHair', new THREE.InstancedBufferAttribute(a.iHair, 3));
    g.setAttribute('iAnim', new THREE.InstancedBufferAttribute(a.iAnim, 4));
    g.setAttribute('iArm', new THREE.InstancedBufferAttribute(a.iArm, 2));
    return g;
  };
  const meshes = [];
  for (let v = 0; v < 3; v++) {
    const list = byV[v]; if (!list.length) continue;
    const a = attrs(list.length);
    const mesh = new THREE.InstancedMesh(attach(bodyGeo(v, opt.lowPoly), a), mat, list.length);
    list.forEach((p, i) => {
      q.setFromAxisAngle(up, p.rot); pos.set(p.x, p.y, p.z); sc.set(p.h * p.w, p.h, p.h * p.w);
      mesh.setMatrixAt(i, m4.compose(pos, q, sc));
      fill(a, i, p, 0, -1);
    });
    mesh.frustumCulled = false; meshes.push(mesh); group.add(mesh);
  }
  // lengan
  const n2 = people.length * 2;
  const a = attrs(n2);
  const arms = new THREE.InstancedMesh(attach(armGeo(opt.lowPoly), a), mat, n2);
  const flashPts = [];
  people.forEach((p, i) => {
    for (let k = 0; k < 2; k++) {
      const side = k ? -1 : 1;
      const mode = p.phone ? (side < 0 ? 3 : 0) : p.mode;
      const sw = 0.215 * p.w * p.h * side;
      q.setFromAxisAngle(up, p.rot);
      pos.set(p.x + Math.cos(p.rot) * sw, p.y + 1.47 * p.h, p.z - Math.sin(p.rot) * sw);
      sc.set(p.h, p.h, p.h);
      arms.setMatrixAt(i * 2 + k, m4.compose(pos, q, sc));
      fill(a, i * 2 + k, p, side, mode);
      if (p.phone && side < 0) flashPts.push(new THREE.Vector3(pos.x + Math.sin(p.rot) * 0.55, pos.y + 0.2, pos.z + Math.cos(p.rot) * 0.55));
    }
  });
  arms.frustumCulled = false; group.add(arms); meshes.push(arms);
  return {
    group, flashPts, uniforms,
    update(dt, excite = 0.3, flash) {
      uniforms.uTime.value += dt;
      const e = uniforms.uExcite.value; uniforms.uExcite.value = e + (excite - e) * Math.min(1, dt * 3);
      uniforms.uFlash.value = flash ?? Math.min(1, excite * 1.2);
    },
    dispose() { meshes.forEach(m => m.geometry.dispose()); mat.dispose(); },
  };
}
