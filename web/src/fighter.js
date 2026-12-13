// Model 3D manusia prosedural (HD) + sistem animasi pose untuk FI27
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MODEL, buildModelFighter, disposeModel } from './model.js';

export const GFX = { quality: 'high', shadows: true, seg: 18 };

const matCache = new Map();
export function mat(color, rough = 0.7, metal = 0, extra) {
  const key = `${color}|${rough}|${metal}|${extra ? JSON.stringify(extra) : ''}|${GFX.quality}`;
  if (matCache.has(key)) return matCache.get(key);
  let m;
  if (GFX.quality === 'low') m = new THREE.MeshLambertMaterial({ color, ...(extra && extra.emissive ? { emissive: extra.emissive } : {}) });
  else m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.55, ...(extra || {}) });
  matCache.set(key, m);
  return m;
}
export function clearMatCache() { matCache.clear(); geoCache.clear(); }

const geoCache = new Map();
const cached = (k, fn) => { if (!geoCache.has(k)) geoCache.set(k, fn()); return geoCache.get(k); };
const S = () => GFX.quality === 'low' ? 10 : GFX.quality === 'medium' ? 14 : 20;

function sphere(r, ts = 0, tl = Math.PI) {
  const s = S();
  return cached(`s${r}_${ts}_${tl}_${s}`, () => new THREE.SphereGeometry(r, s, Math.round(s * 0.75), 0, Math.PI * 2, ts, tl));
}
function box(x, y, z) { return cached(`b${x}_${y}_${z}`, () => new THREE.BoxGeometry(x, y, z)); }
function cyl(rt, rb, h, open = false) { const s = S(); return cached(`c${rt}_${rb}_${h}_${open}_${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s, 1, open)); }
function capsule(r, len) { const s = S(); return cached(`k${r}_${len}_${s}`, () => new THREE.CapsuleGeometry(r, len, 5, s)); }

// tungkai halus: profil [[radius, y]] dari atas (y=0) ke bawah (negatif), ujung membulat
function limb(prof) {
  const s = S();
  return cached('L' + JSON.stringify(prof) + s, () => {
    const top = prof[0], bot = prof[prof.length - 1];
    const pts = [];
    pts.push([0, bot[1] - bot[0] * 0.95], [bot[0] * 0.62, bot[1] - bot[0] * 0.78], [bot[0] * 0.92, bot[1] - bot[0] * 0.35]);
    for (let i = prof.length - 1; i >= 0; i--) pts.push(prof[i]);
    pts.push([top[0] * 0.92, top[1] + top[0] * 0.35], [top[0] * 0.62, top[1] + top[0] * 0.78], [0, top[1] + top[0] * 0.95]);
    return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), s);
  });
}
// badan (lathe tertutup)
function lathe(prof) {
  const s = S();
  return cached('T' + JSON.stringify(prof) + s, () => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), s));
}

function mesh(geo, material, x = 0, y = 0, z = 0, sx, sy, sz) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  if (sx !== undefined) m.scale.set(sx, sy ?? sx, sz ?? sx);
  m.castShadow = GFX.shadows;
  return m;
}
export function shade(hex, f) { const c = new THREE.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString(); }

/*
 * app: {skin, hair, hairColor, beard, height, weight, shorts, gloves}
 * opts.outfit: 'fight' | 'weigh' | 'tee' | 'coach' | 'ref'
 */
export function buildFighter(app, opts = {}) {
  if (MODEL.ready) {
    MODEL.quality = GFX.quality;
    try {
      const r = buildModelFighter(app, opts, GFX.shadows);
      const of = opts.outfit || (opts.referee ? 'ref' : 'fight');
      if (of === 'fight') addGloves(r.J, app.gloves || '#c8102e');
      if (of === 'ringgirl') addCard(r.J, opts.card || 'FI27');
      return r;
    } catch (e) { console.error('model gagal, pakai prosedural', e); }
  }
  const outfit = opts.outfit || (opts.referee ? 'ref' : 'fight');
  const w = THREE.MathUtils.clamp(1 + ((app.weight || 75) - 75) / 110, 0.82, 1.3);
  const sw = Math.sqrt(w);
  const skinHex = app.skin || '#c68a5c';
  const skin = mat(skinHex, 0.5, 0, { envMapIntensity: 0.4 });
  const skinDark = mat(shade(skinHex, 0.85), 0.55);
  const kit = app.shorts || '#c8102e';
  const shortsM = mat(kit, 0.55, 0.05);
  const whiteM = mat('#f2f2f2', 0.6);
  const darkM = mat('#141414', 0.5);
  const hairM = mat(app.hairColor || '#111', 0.85);
  const gloveM = mat(app.gloves || '#c8102e', 0.28, 0.08, { envMapIntensity: 0.9 });
  const shirtCol = outfit === 'ref' ? '#f4f4f4' : outfit === 'coach' ? (app.jacket || '#1b2440') : (app.shirt || shade(kit, 0.35));
  const shirtM = mat(shirtCol, 0.85);
  const pantsM = mat(outfit === 'coach' ? (app.jacket ? shade(app.jacket, 0.6) : '#101522') : '#1a1a1a', 0.8);
  const clothedTorso = outfit === 'tee' || outfit === 'coach' || outfit === 'ref';
  const longPants = clothedTorso;
  const gloves = outfit === 'fight';
  const shoes = clothedTorso || (outfit === 'fight' && !opts.barefoot);
  const shoeM = mat(clothedTorso ? (outfit === 'tee' ? '#f0f0f0' : '#151515') : shade(kit, 0.45), 0.5);

  const J = {};
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body); J.body = body;
  const hips = new THREE.Group(); hips.position.y = 1.0; body.add(hips); J.hips = hips;

  // ===== panggul / celana
  if (longPants) {
    hips.add(mesh(lathe([[0, -0.12], [0.14, -0.11], [0.165, -0.04], [0.16, 0.06], [0.15, 0.12], [0, 0.13]]), pantsM, 0, 0, 0, 1.0 * w, 1, 0.78 * w));
    if (outfit !== 'coach') hips.add(mesh(cyl(0.153 * w, 0.153 * w, 0.035), darkM, 0, 0.1, 0, 1, 1, 0.8));
  } else {
    const tr = mesh(lathe([[0, -0.16], [0.15, -0.155], [0.18, -0.1], [0.172, 0.0], [0.158, 0.09], [0.15, 0.13], [0, 0.14]]), shortsM, 0, 0, 0, 1.0 * w, 1, 0.8 * w);
    hips.add(tr);
    const band = mesh(cyl(0.157, 0.16, 0.06), whiteM, 0, 0.1, 0, w, 1, 0.82 * w); hips.add(band);
    if (outfit === 'fight') {
      for (const sd of [-1, 1]) hips.add(mesh(box(0.012, 0.2, 0.05), whiteM, sd * 0.175 * w, -0.04, 0));
    }
  }

  // ===== perut
  const spine = new THREE.Group(); spine.position.y = 0.08; hips.add(spine); J.spine = spine;
  const torsoM = clothedTorso ? shirtM : skin;
  spine.add(mesh(lathe([[0, -0.03], [0.13, -0.02], [0.135, 0.08], [0.14, 0.18], [0.145, 0.26], [0, 0.27]]), torsoM, 0, 0, 0, 1.12 * w, 1, 0.74 * sw));
  if (!clothedTorso && GFX.quality !== 'low') {
    // otot perut (six pack halus)
    for (let r = 0; r < 3; r++) for (const sd of [-1, 1]) {
      spine.add(mesh(sphere(0.032), skin, sd * 0.034 * w, 0.04 + r * 0.06, 0.09 * sw, 1.0, 0.8, 0.32));
    }
  }
  // ===== dada
  const chest = new THREE.Group(); chest.position.y = 0.22; spine.add(chest); J.chest = chest;
  chest.add(mesh(lathe([[0, -0.02], [0.145, -0.01], [0.165, 0.09], [0.168, 0.17], [0.15, 0.26], [0.1, 0.31], [0, 0.33]]), torsoM, 0, 0, 0, 1.27 * w, 1, 0.74 * sw));
  if (!clothedTorso) {
    for (const sd of [-1, 1]) chest.add(mesh(sphere(0.085), skin, sd * 0.072 * w, 0.155, 0.075 * sw, 1.25 * w, 0.72, 0.45));
  } else if (outfit === 'ref') {
    chest.add(mesh(box(0.09, 0.035, 0.02), darkM, 0, 0.29, 0.1));
    for (const sd of [-1, 1]) chest.add(mesh(box(0.025, 0.34, 0.01), darkM, sd * 0.065, 0.12, 0.118 * sw));
  } else if (outfit === 'coach') {
    chest.add(mesh(box(0.012, 0.3, 0.01), whiteM, 0, 0.12, 0.122 * sw));
    chest.add(mesh(box(0.3 * w, 0.06, 0.06), whiteM, -0.07, 0.26, 0.0)).rotation.z = 0.5; // handuk
  } else if (outfit === 'tee') {
    chest.add(mesh(box(0.12, 0.06, 0.01), mat(app.shorts || '#c8102e', 0.6), 0, 0.17, 0.123 * sw)); // logo kaos
  }
  // trapezius
  chest.add(mesh(sphere(0.07), clothedTorso ? shirtM : skin, 0, 0.27, -0.02, 1.9 * w, 0.55, 0.8));

  // ===== leher & kepala
  const neck = new THREE.Group(); neck.position.y = 0.3; chest.add(neck); J.neck = neck;
  neck.add(mesh(cyl(0.056 * sw, 0.068 * sw, 0.13), skin, 0, 0.03, 0));
  const head = new THREE.Group(); head.position.y = 0.08; neck.add(head); J.head = head;
  buildHead(head, app, skin, skinDark, hairM, darkM, outfit);

  // ===== lengan
  for (const sd of [1, -1]) {
    const side = sd > 0 ? 'l' : 'r';
    const sh = new THREE.Group(); sh.position.set(sd * 0.2 * w, 0.24, 0); chest.add(sh); J[side + 'Sh'] = sh;
    const sleeve = outfit === 'tee' || outfit === 'ref' || outfit === 'coach';
    const upM = sleeve ? shirtM : skin;
    sh.add(mesh(sphere(0.07 * w), upM, sd * 0.005, -0.015, 0, 1.08, 1.12, 1.02));
    sh.add(mesh(limb([[0.058 * w, -0.02], [0.064 * w, -0.1], [0.055 * w, -0.2], [0.046 * w, -0.27]]), upM));
    if (!sleeve) sh.add(mesh(sphere(0.04 * w), skin, 0, -0.13, 0.03, 1, 1.4, 0.9)); // bisep
    const el = new THREE.Group(); el.position.y = -0.29; sh.add(el); J[side + 'El'] = el;
    const foreM = outfit === 'coach' ? shirtM : skin;
    el.add(mesh(sphere(0.047 * w), foreM, 0, 0, 0));
    el.add(mesh(limb([[0.05 * w, -0.01], [0.053 * w, -0.07], [0.044 * w, -0.16], [0.036 * w, -0.23]]), foreM));
    const hand = new THREE.Group(); hand.position.y = -0.27; el.add(hand); J[side + 'Hand'] = hand;
    if (gloves) {
      const g = mesh(sphere(0.078), gloveM, 0, -0.012, 0.012, 0.98, 1.18, 1.14); hand.add(g);
      const th = mesh(capsule(0.024, 0.05), gloveM, -sd * 0.055, 0.0, 0.045); th.rotation.set(0.4, 0, sd * 0.5); hand.add(th);
      hand.add(mesh(cyl(0.056, 0.06, 0.09), gloveM, 0, 0.075, 0));
      hand.add(mesh(cyl(0.061, 0.061, 0.018), whiteM, 0, 0.095, 0));
    } else {
      const f = mesh(sphere(0.042), skin, 0, -0.01, 0.005, 0.85, 1.15, 1.0); hand.add(f);
      const th = mesh(capsule(0.014, 0.03), skin, -sd * 0.03, 0.0, 0.025); th.rotation.z = sd * 0.5; hand.add(th);
    }
  }

  // ===== kaki
  for (const sd of [1, -1]) {
    const side = sd > 0 ? 'l' : 'r';
    const hp = new THREE.Group(); hp.position.set(sd * 0.095 * w, -0.06, 0); hips.add(hp); J[side + 'Hip'] = hp;
    if (longPants) {
      hp.add(mesh(limb([[0.1 * w, -0.0], [0.095 * w, -0.15], [0.075 * w, -0.42]]), pantsM));
    } else {
      hp.add(mesh(limb([[0.088 * w, -0.02], [0.092 * w, -0.12], [0.08 * w, -0.28], [0.06 * w, -0.42]]), skin));
      hp.add(mesh(cyl(0.104 * w, 0.098 * w, 0.2), shortsM, 0, -0.08, 0));
    }
    const kn = new THREE.Group(); kn.position.y = -0.44; hp.add(kn); J[side + 'Kn'] = kn;
    kn.add(mesh(sphere(0.06 * w), longPants ? pantsM : skin, 0, 0.0, 0.01));
    if (longPants) kn.add(mesh(limb([[0.07 * w, -0.01], [0.068 * w, -0.15], [0.055 * w, -0.4]]), pantsM));
    else kn.add(mesh(limb([[0.058 * w, -0.01], [0.064 * w, -0.11], [0.05 * w, -0.25], [0.037 * w, -0.4]]), skin));
    const an = new THREE.Group(); an.position.y = -0.44; kn.add(an); J[side + 'An'] = an;
    const fM = shoes ? shoeM : skin;
    const ft = mesh(capsule(0.042, 0.13), fM, 0, -0.03, 0.05, 1.2, 1, 1); ft.rotation.x = Math.PI / 2; ft.scale.set(1.15, 1, 0.75); an.add(ft);
    if (shoes) {
      an.add(mesh(cyl(0.05, 0.055, outfit === 'fight' ? 0.14 : 0.06), fM, 0, outfit === 'fight' ? 0.04 : 0.0, 0));
      if (outfit === 'fight') an.add(mesh(cyl(0.052, 0.052, 0.015), whiteM, 0, 0.1, 0));
    } else if (outfit === 'fight' || outfit === 'weigh') {
      an.add(mesh(cyl(0.045, 0.05, 0.06), whiteM, 0, 0.02, 0)); // ankle wrap
    }
  }

  const scale = (app.height || 178) / 190;
  root.scale.setScalar(scale);
  root.userData.scale = scale;
  mergeStatic(root);
  return { root, J };
}

// kartu ronde ring girl (teks bisa diganti: J.setCard('RONDE 2'))
function addCard(J, text) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 160;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (t) => {
    const g = cv.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 160); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#e8e8e8');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#c8102e'; g.fillRect(0, 0, 256, 26); g.fillRect(0, 134, 256, 26);
    g.fillStyle = '#ffffff'; g.font = 'bold 18px sans-serif'; g.textAlign = 'center'; g.fillText('FIGHTER INDONESIA 27', 128, 19);
    g.fillStyle = '#111'; g.font = `900 ${t.length > 6 ? 46 : 64}px sans-serif`; g.textBaseline = 'middle'; g.fillText(t, 128, 82);
    tex.needsUpdate = true;
  };
  draw(text);
  // dua sisi terpisah supaya tulisan tidak terbalik dilihat dari mana pun
  const m = new THREE.Group();
  const geo = new THREE.PlaneGeometry(0.42, 0.26), mt = new THREE.MeshBasicMaterial({ map: tex });
  const a = new THREE.Mesh(geo, mt), b = new THREE.Mesh(geo, mt); b.rotation.y = Math.PI; m.add(a, b);
  m.position.set(0, -0.26, 0.03); m.rotation.z = Math.PI;
  J.rHand.add(m);
  J.setCard = draw;
}
export function ringGirlApp(i = 0) {
  const skins = ['#f3d2b3', '#e6b98f', '#d9a274', '#c68a5c'];
  const hairs = ['gondrong', 'cepol', 'gondrong'];
  const cols = ['#e0115f', '#111111', '#c8102e', '#ffffff', '#ffcc00'];
  return { gender: 'f', skin: skins[(i * 3 + 1) % skins.length], hair: hairs[i % hairs.length], hairColor: ['#2b1b10', '#111111', '#7a5230', '#b08850'][i % 4],
    face: ['standar', 'tirus', 'mancung'][i % 3], brow: 'tipis', eye: '#4a2a14', shorts: cols[i % cols.length], height: 168 + (i % 3) * 3, weight: 54 };
}

// sarung tinju untuk model asli (menempel di sendi tangan proxy)
function addGloves(J, col) {
  const gloveM = mat(col, 0.3, 0.06, { envMapIntensity: 0.9 });
  const whiteM = mat('#f2f2f2', 0.6);
  for (const sd of [1, -1]) {
    const hand = J[sd > 0 ? 'lHand' : 'rHand'];
    const g = new THREE.Group(); g.position.y = -0.055; hand.add(g);
    g.add(mesh(sphere(0.074), gloveM, 0, -0.012, 0.008, 0.95, 1.2, 1.1));
    const th = mesh(capsule(0.024, 0.05), gloveM, -sd * 0.052, -0.0, 0.04); th.rotation.set(0.4, 0, sd * 0.45); g.add(th);
    g.add(mesh(cyl(0.05, 0.058, 0.1), gloveM, 0, 0.07, 0));
    g.add(mesh(cyl(0.052, 0.052, 0.022), whiteM, 0, 0.1, 0));
  }
}

// Gabungkan mesh statis per sendi & material => draw call jauh lebih sedikit (lebih ringan)
function mergeStatic(root) {
  const groups = [];
  root.traverse(o => { if (o.isGroup || o === root) groups.push(o); });
  for (const g of groups) {
    const byMat = new Map();
    for (const c of g.children) {
      if (!c.isMesh || c.children.length || Array.isArray(c.material)) continue;
      const k = c.material.uuid;
      if (!byMat.has(k)) byMat.set(k, []);
      byMat.get(k).push(c);
    }
    for (const list of byMat.values()) {
      if (list.length < 2) continue;
      try {
        const geos = list.map(m => {
          m.updateMatrix();
          let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
          for (const a of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(a)) geo.deleteAttribute(a);
          if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
          if (!geo.attributes.normal) geo.computeVertexNormals();
          geo.applyMatrix4(m.matrix);
          return geo;
        });
        const merged = mergeGeometries(geos);
        if (!merged) continue;
        const mm = new THREE.Mesh(merged, list[0].material);
        mm.castShadow = list.some(m => m.castShadow); mm.receiveShadow = list.some(m => m.receiveShadow);
        list.forEach(m => g.remove(m));
        g.add(mm);
      } catch (e) { /* biarkan apa adanya */ }
    }
  }
}

function buildHead(head, app, skin, skinDark, hairM, darkM, outfit) {
  head.add(mesh(sphere(0.112), skin, 0, 0.105, -0.005, 0.9, 1.08, 1.0));
  head.add(mesh(sphere(0.088), skin, 0, 0.05, 0.022, 0.92, 0.85, 1.0)); // rahang
  head.add(mesh(sphere(0.04), skin, 0, 0.012, 0.075, 1.0, 0.8, 0.8)); // dagu
  const eyeW = mat('#f4f0ea', 0.3), iris = mat('#2b1a10', 0.25), lip = mat(shade(app.skin || '#c68a5c', 0.72), 0.5);
  for (const s of [-1, 1]) {
    head.add(mesh(sphere(0.026), skin, s * 0.055, 0.075, 0.07, 1.1, 0.7, 0.8)); // pipi
    head.add(mesh(sphere(0.0165), eyeW, s * 0.038, 0.113, 0.091, 1.1, 0.75, 0.55));
    head.add(mesh(sphere(0.0085), iris, s * 0.038, 0.113, 0.1, 1, 1, 0.5));
    const brow = mesh(box(0.042, 0.01, 0.014), hairM, s * 0.04, 0.138, 0.1); brow.rotation.z = -s * 0.12; head.add(brow);
    head.add(mesh(sphere(0.026), skin, s * 0.1, 0.1, -0.005, 0.45, 1, 0.75)); // telinga
    head.add(mesh(sphere(0.018), skinDark, s * 0.104, 0.1, -0.003, 0.3, 0.7, 0.5));
  }
  head.add(mesh(box(0.08, 0.016, 0.02), skin, 0, 0.13, 0.098)); // tulang alis
  const nose = mesh(box(0.022, 0.05, 0.028), skin, 0, 0.087, 0.108); nose.rotation.x = -0.28; head.add(nose);
  head.add(mesh(sphere(0.016), skin, 0, 0.068, 0.115, 1.3, 0.8, 0.9));
  head.add(mesh(capsule(0.008, 0.03), lip, 0, 0.044, 0.099)).rotation.z = Math.PI / 2;
  addHair(head, outfit === 'ref' ? 'cepak' : app.hair, hairM);
  addBeard(head, app.beard, hairM);
  if (outfit === 'coach') {
    const capM = mat(app.jacket || '#1b2440', 0.7);
    head.add(mesh(sphere(0.122, 0, 1.45), capM, 0, 0.11, -0.005, 0.93, 1.05, 1.0));
    const brim = mesh(cyl(0.09, 0.09, 0.012), capM, 0, 0.145, 0.1, 1, 1, 0.8); brim.rotation.x = 0.25; head.add(brim);
  }
}

function addHair(head, style, m) {
  const add = (g, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0) => { const h = mesh(g, m, x, y, z, sx, sy, sz); h.rotation.x = rx; head.add(h); return h; };
  switch (style) {
    case 'botak': break;
    case 'cepak': add(sphere(0.116, 0, 1.2), 0, 0.107, -0.012, 0.92, 1.08, 1.0, -0.32); break;
    case 'pendek': add(sphere(0.12, 0, 1.55), 0, 0.107, -0.014, 0.93, 1.08, 1.03, -0.4); break;
    case 'spike':
      add(sphere(0.117, 0, 1.25), 0, 0.107, -0.012, 0.92, 1.08, 1.0, -0.32);
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2, r = 0.05 + (i % 2) * 0.015;
        const c = add(cached('cone', () => new THREE.ConeGeometry(0.028, 0.08, 7)), Math.cos(a) * r, 0.215, Math.sin(a) * r - 0.015);
        c.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
      }
      break;
    case 'mohawk':
      add(sphere(0.114, 0, 1.0), 0, 0.107, -0.012, 0.92, 1.08, 1.0, -0.32);
      for (let i = 0; i < 6; i++) add(cached('mh', () => new THREE.ConeGeometry(0.03, 0.1, 6)), 0, 0.2 + Math.sin(i / 5 * Math.PI) * 0.03, 0.07 - i * 0.035).rotation.x = -0.3 - i * 0.12;
      break;
    case 'undercut': add(sphere(0.122, 0, 0.95), 0, 0.125, 0.0, 0.96, 1.3, 1.06, -0.12); break;
    case 'gondrong':
      add(sphere(0.122, 0, 1.6), 0, 0.107, -0.014, 0.95, 1.08, 1.04, -0.44);
      add(limb([[0.1, 0], [0.105, -0.1], [0.09, -0.2]]), 0, 0.12, -0.065, 1, 1, 0.5);
      break;
    case 'kuncir':
      add(sphere(0.12, 0, 1.5), 0, 0.107, -0.014, 0.93, 1.08, 1.03, -0.4);
      add(sphere(0.042), 0, 0.165, -0.115);
      add(capsule(0.022, 0.08), 0, 0.09, -0.14);
      break;
    case 'afro': add(sphere(0.152), 0, 0.165, -0.05, 1.0, 0.9, 0.96); break;
    case 'gimbal':
      add(sphere(0.12, 0, 1.55), 0, 0.107, -0.014, 0.93, 1.08, 1.03, -0.4);
      for (let i = 0; i < 12; i++) {
        const a = Math.PI * 0.12 + (i / 11) * Math.PI * 0.76;
        const d = add(capsule(0.014, 0.17), Math.cos(a) * 0.098, 0.02, -Math.sin(a) * 0.085);
        d.rotation.z = Math.cos(a) * 0.25; d.rotation.x = -Math.sin(a) * 0.15;
      }
      break;
  }
}

function addBeard(head, style, m) {
  const add = (g, x, y, z, sx = 1, sy = 1, sz = 1) => { const h = mesh(g, m, x, y, z, sx, sy, sz); head.add(h); return h; };
  switch (style) {
    case 'tipis': add(sphere(0.091, 1.55, 1.15), 0, 0.052, 0.023, 0.97, 0.88, 1.03); break;
    case 'kumis': add(capsule(0.009, 0.05), 0, 0.058, 0.104).rotation.z = Math.PI / 2; break;
    case 'kambing': add(capsule(0.009, 0.05), 0, 0.058, 0.104).rotation.z = Math.PI / 2; add(sphere(0.028), 0, 0.012, 0.09, 1, 1.4, 0.8); break;
    case 'lebat': add(sphere(0.097, 1.3, 1.5), 0, 0.054, 0.024, 0.99, 0.95, 1.06); add(capsule(0.011, 0.055), 0, 0.058, 0.106).rotation.z = Math.PI / 2; break;
  }
}

// ======== POSES ========
// konvensi: lengan/kaki x negatif = ke depan; tulang punggung x positif = condong ke depan; lutut x positif = ditekuk
export const J_NAMES = ['body', 'hips', 'spine', 'chest', 'neck', 'head', 'lSh', 'lEl', 'rSh', 'rEl', 'lHip', 'lKn', 'lAn', 'rHip', 'rKn', 'rAn'];
const Z = [0, 0, 0];
const LEGS_STAND = { lHip: [0, 0.12, 0.11], lKn: [0.05, 0, 0], rHip: [0, -0.12, -0.11], rKn: [0.05, 0, 0], lAn: [0, 0, -0.1], rAn: [0, 0, 0.1] };
const SIT = { lHip: [-1.5, 0, 0.12], lKn: [1.5, 0, 0], lAn: [0.05, 0, 0], rHip: [-1.5, 0, -0.12], rKn: [1.5, 0, 0], rAn: [0.05, 0, 0], dy: -0.44 };
export const POSES = {
  guard: {
    hips: [0, -0.55, 0], spine: [0.2, 0.22, 0], chest: [0.14, 0.16, 0], neck: [0.05, 0.08, 0], head: [-0.22, 0.08, 0],
    lSh: [-0.75, -0.5, -0.12], lEl: [-2.0, 0, 0], rSh: [-0.5, 0.55, 0.1], rEl: [-2.4, 0, 0],
    lHip: [-0.42, 0.4, 0.3], lKn: [0.62, 0, 0], lAn: [-0.2, 0, -0.08], rHip: [0.26, 0.15, -0.3], rKn: [0.05, 0, 0], rAn: [-0.3, 0, 0.08], dy: -0.085,
  },
  block: {
    hips: [0, -0.45, 0], spine: [0.32, 0.18, 0], chest: [0.16, 0.14, 0], head: [0.05, 0.05, 0], neck: [0.05, 0.05, 0],
    lSh: [-1.05, -0.55, -0.05], lEl: [-2.45, 0, 0], rSh: [-1.0, 0.6, 0.05], rEl: [-2.5, 0, 0],
    lHip: [-0.45, 0.35, 0.3], lKn: [0.72, 0, 0], lAn: [-0.22, 0, -0.08], rHip: [0.28, 0.15, -0.3], rKn: [0.3, 0, 0], rAn: [-0.45, 0, 0.08], dy: -0.11,
  },
  faceoff: {
    hips: [0, -0.1, 0], spine: [0.15, 0.05, 0], chest: [0.08, 0.05, 0], neck: [0.1, 0, 0], head: [-0.05, 0, 0],
    lSh: [-0.85, -0.45, -0.05], lEl: [-2.15, 0, 0], rSh: [-0.85, 0.45, 0.05], rEl: [-2.15, 0, 0],
    lHip: [-0.12, 0.12, 0.15], lKn: [0.15, 0, 0], rHip: [0.08, -0.12, -0.15], rKn: [0.12, 0, 0], lAn: [0, 0, -0.12], rAn: [0, 0, 0.12], dy: -0.02,  },
  victory: {
    hips: Z, spine: [-0.15, 0, 0], chest: [-0.1, 0, 0], head: [-0.35, 0, 0], neck: [-0.1, 0, 0],
    lSh: [-0.4, 0, 2.6], lEl: [-0.4, 0, 0], rSh: [-0.4, 0, -2.6], rEl: [-0.4, 0, 0], ...LEGS_STAND, lHip: [-0.05, 0, 0.12], rHip: [0.05, 0, -0.12], dy: 0,
  },
  raiseL: { // satu tangan diangkat (diangkat wasit)
    hips: Z, spine: [-0.08, 0, 0], chest: [-0.05, 0, 0.05], head: [-0.25, 0, 0], neck: Z,
    lSh: [-0.15, 0, 2.75], lEl: [-0.15, 0, 0], rSh: [0.0, 0, -0.25], rEl: [-1.2, 0, 0], ...LEGS_STAND, dy: 0,
  },
  belt: { // angkat sabuk di atas kepala
    hips: Z, spine: [-0.18, 0, 0], chest: [-0.12, 0, 0], head: [-0.4, 0, 0], neck: [-0.1, 0, 0],
    lSh: [-0.35, 0, 2.62], lEl: [0, 0, 0.55], rSh: [-0.35, 0, -2.62], rEl: [0, 0, -0.55], ...LEGS_STAND, lHip: [-0.05, 0, 0.15], rHip: [0.05, 0, -0.15], dy: 0,
  },
  beltWaist: { // sabuk di pinggang, tangan menunjuk ke penonton
    hips: Z, spine: [-0.05, 0, 0], chest: [-0.05, 0.1, 0], head: [-0.2, 0.1, 0], neck: Z,
    lSh: [-1.9, 0, 0.5], lEl: [-0.2, 0, 0], rSh: [0.05, 0, -0.35], rEl: [-1.6, 0, 0], ...LEGS_STAND, dy: 0,
  },
  flex: { // double biceps
    hips: Z, spine: [-0.06, 0, 0], chest: [-0.08, 0, 0], head: [-0.05, 0, 0], neck: Z,
    lSh: [-0.15, 0, 1.45], lEl: [0, 0, 1.75], rSh: [-0.15, 0, -1.45], rEl: [0, 0, -1.75],
    lHip: [-0.05, 0, 0.18], lKn: [0.08, 0, 0], rHip: [0.05, 0, -0.18], rKn: [0.08, 0, 0], lAn: Z, rAn: Z, dy: -0.01,
  },
  flex2: { // most muscular / lat spread
    hips: Z, spine: [0.25, 0, 0], chest: [0.15, 0, 0], head: [-0.15, 0, 0], neck: Z,
    lSh: [-0.5, 0.6, 0.55], lEl: [-1.4, 0, -0.6], rSh: [-0.5, -0.6, -0.55], rEl: [-1.4, 0, 0.6],
    lHip: [-0.15, 0, 0.18], lKn: [0.25, 0, 0], rHip: [0.05, 0, -0.18], rKn: [0.25, 0, 0], lAn: Z, rAn: Z, dy: -0.04,
  },
  taunt: {
    hips: [0, -0.2, 0], spine: [-0.1, 0, 0], chest: [-0.15, 0.1, 0], head: [-0.15, 0.1, 0], neck: Z,
    lSh: [-0.3, 0, 1.2], lEl: [-0.9, 0, 0], rSh: [-0.3, 0, -1.2], rEl: [-0.9, 0, 0],
    lHip: [-0.2, 0, 0.2], lKn: [0.25, 0, 0], rHip: [0.15, 0, -0.2], rKn: [0.25, 0, 0], lAn: Z, rAn: Z, dy: -0.03,
  },
  stand: {
    hips: Z, spine: [-0.03, 0, 0], chest: [-0.06, 0, 0], head: [0.02, 0, 0], neck: [0.03, 0, 0],
    lSh: [0.05, -0.15, 0.2], lEl: [-0.25, 0, 0], rSh: [0.05, 0.15, -0.2], rEl: [-0.25, 0, 0],
    lHip: [0, 0.12, 0.11], lKn: [0.04, 0, 0], lAn: [0, 0, -0.1], rHip: [0, -0.12, -0.11], rKn: [0.04, 0, 0], rAn: [0, 0, 0.1], dy: -0.005,
  },
  walkin: {
    hips: Z, spine: [0.08, 0, 0], chest: [-0.02, 0, 0], head: [-0.06, 0, 0], neck: [0.04, 0, 0],
    lSh: [-0.25, -0.3, 0.2], lEl: [-1.25, 0, 0], rSh: [-0.25, 0.3, -0.2], rEl: [-1.25, 0, 0],
    lHip: [0, 0.1, 0.1], lKn: [0.06, 0, 0], lAn: [0, 0, -0.1], rHip: [0, -0.1, -0.1], rKn: [0.06, 0, 0], rAn: [0, 0, 0.1], dy: -0.01,
  },
  handsHips: {
    hips: Z, spine: [-0.03, 0, 0], chest: Z, head: [0, 0, 0], neck: Z,
    lSh: [0.1, 0, 0.55], lEl: [-1.6, 0, -0.3], rSh: [0.1, 0, -0.55], rEl: [-1.6, 0, 0.3], ...LEGS_STAND, lHip: [0, 0, 0.12], rHip: [0, 0, -0.12], dy: 0,
  },
  sitCorner: { // duduk di bangku sudut, lengan di tali
    hips: Z, spine: [-0.12, 0, 0], chest: [-0.08, 0, 0], neck: Z, head: [-0.12, 0, 0],
    lSh: [-0.2, 0, 1.25], lEl: [-0.4, 0, 0.2], rSh: [-0.2, 0, -1.25], rEl: [-0.4, 0, -0.2], ...SIT,
  },
  sitTable: { // duduk di meja konferensi pers
    hips: Z, spine: [0.1, 0, 0], chest: [0.05, 0, 0], neck: Z, head: [-0.05, 0, 0],
    lSh: [-0.75, 0, 0.12], lEl: [-1.0, 0, -0.3], rSh: [-0.75, 0, -0.12], rEl: [-1.0, 0, 0.3], ...SIT,
  },
  down: {
    body: [-1.48, 0, 0], hips: [0, 0, 0.05], spine: [0.05, 0, 0], chest: Z, head: [0.2, 0.4, 0], neck: Z,
    lSh: [-0.2, 0, 1.3], lEl: [-0.6, 0, 0], rSh: [-0.6, 0, -1.0], rEl: [-1.0, 0, 0],
    lHip: [-0.25, 0, 0.25], lKn: [0.5, 0, 0], rHip: [-0.05, 0, -0.15], rKn: [0.15, 0, 0], lAn: [0.3, 0, 0], rAn: [0.3, 0, 0], dy: 0, dz: 0,
  },
  kneel: {
    body: Z, hips: Z, spine: [0.5, 0, 0], chest: [0.2, 0, 0], head: [0.2, 0, 0], neck: Z,
    lSh: [-0.6, 0, 0.2], lEl: [-0.5, 0, 0], rSh: [-0.9, 0, -0.2], rEl: [-0.3, 0, 0],
    lHip: [-1.5, 0, 0.1], lKn: [1.6, 0, 0], lAn: Z, rHip: [0.1, 0, -0.1], rKn: [1.6, 0, 0], rAn: [0.6, 0, 0], dy: -0.48,
  },
  dejected: { // kalah, kepala tertunduk
    hips: Z, spine: [0.25, 0, 0], chest: [0.1, 0, 0], head: [0.45, 0, 0], neck: [0.1, 0, 0],
    lSh: [0.1, 0, 0.1], lEl: [-0.3, 0, 0], rSh: [0.1, 0, -0.1], rEl: [-0.3, 0, 0], ...LEGS_STAND, dy: -0.02,
  },
  // wasit
  refIdle: {
    hips: Z, spine: [0.12, 0, 0], chest: [0.05, 0, 0], head: Z, neck: Z,
    lSh: [-0.2, 0, 0.25], lEl: [-0.9, 0, 0], rSh: [-0.2, 0, -0.25], rEl: [-0.9, 0, 0],
    lHip: [-0.05, 0, 0.12], lKn: [0.2, 0, 0], rHip: [0.05, 0, -0.12], rKn: [0.2, 0, 0], lAn: Z, rAn: Z, dy: -0.03,
  },
  refCount: {
    hips: Z, spine: [0.5, 0, 0], chest: [0.15, 0, 0], head: [-0.2, 0, 0], neck: Z,
    lSh: [-0.2, 0, 0.3], lEl: [-0.5, 0, 0], rSh: [-1.4, 0, -0.1], rEl: [-0.2, 0, 0],
    lHip: [-0.3, 0, 0.15], lKn: [0.6, 0, 0], rHip: [0.1, 0, -0.15], rKn: [0.6, 0, 0], lAn: Z, rAn: Z, dy: -0.12,
  },
  refStop: {
    hips: Z, spine: [0.1, 0, 0], chest: Z, head: Z, neck: Z,
    lSh: [-0.2, 0, 1.55], lEl: Z, rSh: [-0.2, 0, -1.55], rEl: Z,
    lHip: [-0.1, 0, 0.2], lKn: [0.2, 0, 0], rHip: [0.1, 0, -0.2], rKn: [0.2, 0, 0], lAn: Z, rAn: Z, dy: -0.03,
  },
  refRaise: { // mengangkat tangan pemenang (tangan kanan wasit ke atas)
    hips: Z, spine: [0.02, 0, -0.05], chest: Z, head: [-0.1, -0.3, 0], neck: Z,
    lSh: [0.05, 0, 0.15], lEl: [-0.3, 0, 0], rSh: [-0.2, 0, -2.7], rEl: [-0.1, 0, 0], ...LEGS_STAND, dy: 0,
  },
  // pelatih
  coachIdle: {
    hips: Z, spine: [0.15, 0, 0], chest: [0.05, 0, 0], head: [0, 0, 0], neck: Z,
    lSh: [-0.6, 0, 0.3], lEl: [-1.3, 0, -0.4], rSh: [-0.6, 0, -0.3], rEl: [-1.3, 0, 0.4], ...LEGS_STAND, dy: 0,
  },
  massage: { // memijat bahu petarung
    hips: Z, spine: [0.55, 0, 0], chest: [0.15, 0, 0], head: [-0.25, 0, 0], neck: Z,
    lSh: [-1.35, 0, 0.18], lEl: [-0.6, 0, 0], rSh: [-1.35, 0, -0.18], rEl: [-0.6, 0, 0],
    lHip: [-0.2, 0, 0.12], lKn: [0.25, 0, 0], rHip: [0.15, 0, -0.12], rKn: [0.2, 0, 0], lAn: Z, rAn: Z, dy: -0.04,
  },
  // ring girl: kartu di atas kepala, tangan di pinggang, berat di satu kaki
  ringPose: {
    hips: [0, 0.15, 0.09], spine: [-0.04, -0.05, -0.07], chest: [-0.08, -0.05, -0.03], neck: Z, head: [-0.05, 0.15, 0.1],
    rSh: [-0.15, 0, -2.75], rEl: [-0.25, 0, 0], lSh: [0.15, 0, 0.6], lEl: [-1.65, 0, -0.35],
    lHip: [-0.12, 0.25, 0.04], lKn: [0.3, 0, 0], lAn: [-0.1, 0, 0], rHip: [0.03, -0.1, -0.06], rKn: [0.02, 0, 0], rAn: Z, dy: -0.01,
  },
  ringCard: { // berjalan membawa kartu ronde
    hips: Z, spine: [-0.04, 0, 0], chest: [-0.06, 0, 0], neck: Z, head: [-0.05, 0, 0],
    rSh: [-0.15, 0, -2.75], rEl: [-0.25, 0, 0], lSh: [0.05, 0, 0.12], lEl: [-0.4, 0, 0],
    lHip: [0, 0, 0.02], lKn: [0.05, 0, 0], rHip: [0, 0, -0.02], rKn: [0.05, 0, 0], lAn: Z, rAn: Z, dy: 0,
  },
  ringSide: { // berdiri di samping juara, satu tangan di pinggang, tersenyum ke kamera
    hips: [0, -0.15, -0.08], spine: [-0.03, 0.05, 0.06], chest: [-0.06, 0.05, 0.03], neck: Z, head: [-0.05, -0.1, -0.1],
    lSh: [0.1, 0, 0.6], lEl: [-1.6, 0, -0.35], rSh: [-0.6, 0, -0.5], rEl: [-1.0, 0, 0],
    lHip: [0.02, 0.1, 0.06], lKn: [0.02, 0, 0], rHip: [-0.15, -0.25, -0.03], rKn: [0.3, 0, 0], rAn: [-0.1, 0, 0], lAn: Z, dy: -0.01,
  },
  selfie: { // pacar foto selfie bareng juara
    hips: [0, -0.2, 0], spine: [-0.03, 0.1, 0.05], chest: [-0.05, 0.1, 0], neck: Z, head: [-0.08, -0.2, -0.15],
    lSh: [-1.6, 0, 0.9], lEl: [-0.6, 0, 0], rSh: [-0.4, 0, -0.5], rEl: [-1.2, 0, 0],
    lHip: [0, 0.1, 0.06], lKn: [0.03, 0, 0], rHip: [-0.12, -0.2, -0.05], rKn: [0.25, 0, 0], lAn: Z, rAn: [-0.1, 0, 0], dy: -0.01,
  },
  // jurnalis / penonton press
  photo: {
    hips: Z, spine: [0.05, 0, 0], chest: Z, head: [0.05, 0, 0], neck: Z,
    lSh: [-1.3, 0, -0.35], lEl: [-1.5, 0, 0], rSh: [-1.3, 0, 0.35], rEl: [-1.5, 0, 0], ...LEGS_STAND, dy: 0,
  },
};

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
  flexShow: [[0, {}], [0.2, POSES.flex], [0.5, { ...POSES.flex, chest: [-0.12, 0.25, 0], head: [-0.1, 0.3, 0] }], [0.6, POSES.flex2], [0.85, POSES.flex2], [1, {}]],
  point: [[0, {}], [0.25, { rSh: [-1.6, -0.1, 0.0], rEl: [-0.05, 0, 0], chest: [0, -0.2, 0], head: [-0.1, 0, 0] }], [0.8, { rSh: [-1.6, -0.1, 0.0], rEl: [-0.05, 0, 0], chest: [0, -0.2, 0], head: [-0.15, 0, 0] }], [1, {}]],
  talk: [[0, {}], [0.25, { rSh: [-0.9, 0, -0.2], rEl: [-1.0, 0, 0.3], head: [-0.05, 0.1, 0] }], [0.5, { rSh: [-1.0, 0, -0.35], rEl: [-0.7, 0, 0.2], head: [0.03, -0.05, 0] }], [0.75, { rSh: [-0.9, 0, -0.15], rEl: [-1.1, 0, 0.3], head: [-0.05, 0.05, 0] }], [1, {}]],
  shout: [[0, {}], [0.2, { rSh: [-1.5, 0, -0.1], rEl: [-0.1, 0, 0], lSh: [-1.0, 0.5, 0.2], lEl: [-2.2, 0, 0], spine: [0.25, 0, 0], head: [-0.15, 0, 0] }], [0.45, { rSh: [-1.2, 0, -0.2], rEl: [-0.4, 0, 0], lSh: [-1.0, 0.5, 0.2], lEl: [-2.2, 0, 0], spine: [0.25, 0, 0] }], [0.7, { rSh: [-1.6, 0, -0.1], rEl: [-0.1, 0, 0], lSh: [-1.0, 0.5, 0.2], lEl: [-2.2, 0, 0], spine: [0.25, 0, 0] }], [1, {}]],
  clap: [[0, {}], [0.25, { lSh: [-1.2, 0.6, 0], lEl: [-0.7, 0, 0], rSh: [-1.2, -0.6, 0], rEl: [-0.7, 0, 0] }], [0.4, { lSh: [-1.2, 0.3, 0.3], lEl: [-0.7, 0, 0], rSh: [-1.2, -0.3, -0.3], rEl: [-0.7, 0, 0] }], [0.55, { lSh: [-1.2, 0.6, 0], lEl: [-0.7, 0, 0], rSh: [-1.2, -0.6, 0], rEl: [-0.7, 0, 0] }], [0.7, { lSh: [-1.2, 0.3, 0.3], lEl: [-0.7, 0, 0], rSh: [-1.2, -0.3, -0.3], rEl: [-0.7, 0, 0] }], [1, {}]],
  wave: [[0, {}], [0.2, { rSh: [-0.2, 0, -2.6], rEl: [0, 0, -0.4] }], [0.4, { rSh: [-0.2, 0, -2.4], rEl: [0, 0, 0.3] }], [0.6, { rSh: [-0.2, 0, -2.6], rEl: [0, 0, -0.4] }], [0.8, { rSh: [-0.2, 0, -2.4], rEl: [0, 0, 0.3] }], [1, {}]],
  stepUp: [[0, {}], [0.4, { lHip: [-1.2, 0, 0.1], lKn: [1.4, 0, 0], spine: [0.25, 0, 0] }], [0.7, { rHip: [-0.6, 0, -0.1], rKn: [1.2, 0, 0], spine: [0.15, 0, 0] }], [1, {}]],
  duck: [[0, {}], [0.5, { spine: [0.9, 0, 0], chest: [0.2, 0, 0], head: [-0.4, 0, 0], lHip: [-0.9, 0, 0.1], lKn: [1.2, 0, 0], rHip: [-0.3, 0, -0.1], rKn: [1.0, 0, 0], dy: -0.25 }], [1, {}]],
  ringWave: [[0, {}], [0.25, { lSh: [-0.2, 0, 2.5], lEl: [0, 0, 0.5] }], [0.45, { lSh: [-0.2, 0, 2.3], lEl: [0, 0, -0.3] }], [0.65, { lSh: [-0.2, 0, 2.5], lEl: [0, 0, 0.5] }], [1, {}]],
  blowKiss: [[0, {}], [0.3, { rSh: [-1.3, 0, 0.2], rEl: [-2.3, 0, 0], head: [0.05, 0, 0.1] }], [0.55, { rSh: [-1.5, 0, -0.2], rEl: [-0.4, 0, 0], head: [-0.1, 0, 0] }], [1, {}]],
  drink: [[0, {}], [0.3, { rSh: [-1.0, 0, -0.5], rEl: [-2.3, 0, 0], head: [-0.35, 0, 0] }], [0.7, { rSh: [-1.0, 0, -0.5], rEl: [-2.3, 0, 0], head: [-0.35, 0, 0] }], [1, {}]],
};

const ease = t => t * t * (3 - 2 * t);
function v3(p, j, base) { return p[j] || base[j] || Z; }

export class Animator {
  constructor(J, basePose = 'guard') {
    this.J = J;
    this.fem = !!(J.body && J.body.parent && J.body.parent.userData.fem);
    this.cur = {};
    for (const n of J_NAMES) this.cur[n] = [0, 0, 0];
    this.cur.dy = 0; this.cur.dz = 0;
    this.clip = null; this.t = 0; this.dur = 1;
    this.time = Math.random() * 10;
    this.walkPhase = 0;
    this.move = { f: 0, s: 0 };
    this.bodyK = 10; this.speed = 14;
    this.snap(basePose);
  }
  snap(name) {
    const p = POSES[name] || POSES.guard;
    for (const n of J_NAMES) this.cur[n] = (p[n] || Z).slice();
    this.cur.dy = p.dy || 0; this.cur.dz = p.dz || 0;
    this.vel = null;
    this.base = name;
    this.apply(0);
    this.J.body.position.y = name === 'down' ? 0.13 : 0;
    if (this.J.__sync) this.J.__sync();
  }
  setBase(name) { this.base = name; }
  play(name, dur) { if (!CLIPS[name]) return; this.clip = name; this.t = 0; this.dur = dur; }
  get playing() { return !!this.clip; }

  _target() {
    const base = POSES[this.base] || POSES.guard;
    if (!this.clip) return base;
    const keys = CLIPS[this.clip];
    const t = Math.min(1, this.t / this.dur);
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [t0, a] = keys[i], [t1, b] = keys[i + 1];
    const pa = keys[Math.max(0, i - 1)][1], nb = keys[Math.min(keys.length - 1, i + 2)][1];
    let u = THREE.MathUtils.clamp((t - t0) / Math.max(0.0001, t1 - t0), 0, 1);
    // segmen awal & akhir: ease in/out; tengah: spline Catmull-Rom (tanpa berhenti di tiap key)
    const first = i === 0, last = i === keys.length - 2;
    if (first && last) u = ease(u); else if (first) u = u * u * (2 - u); else if (last) u = u * (2 - u);
    const u2 = u * u, u3 = u2 * u;
    const cr = (p0, p1, p2, p3) => 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
    const out = {};
    for (const n of J_NAMES) {
      const v0 = first ? v3(a, n, base) : v3(pa, n, base), v1 = v3(a, n, base), v2 = v3(b, n, base), v4 = last ? v2 : v3(nb, n, base);
      out[n] = [cr(v0[0], v1[0], v2[0], v4[0]), cr(v0[1], v1[1], v2[1], v4[1]), cr(v0[2], v1[2], v2[2], v4[2])];
    }
    const sc = (k) => [pa, a, b, nb].map(x => x[k] ?? base[k] ?? 0);
    const dy = sc('dy'), dz = sc('dz');
    out.dy = cr(first ? dy[1] : dy[0], dy[1], dy[2], last ? dy[2] : dy[3]);
    out.dz = cr(first ? dz[1] : dz[0], dz[1], dz[2], last ? dz[2] : dz[3]);
    return out;
  }

  // pegas teredam kritis (halus, tanpa sentakan; stabil untuk dt besar)
  _spring(c, v, i, g, w, dt) {
    const x = c[i] - g, tmp = (v[i] + w * x) * dt, e = Math.exp(-w * dt);
    v[i] = (v[i] - w * tmp) * e; c[i] = g + (x + tmp) * e;
  }
  update(dt) {
    this.time += dt;
    if (this.clip) { this.t += dt; if (this.t >= this.dur) this.clip = null; }
    const tgt = this._target();
    if (!this.vel) { this.vel = {}; for (const n of J_NAMES) this.vel[n] = [0, 0, 0]; this.vel.d = [0, 0]; }
    const w = this.clip ? 30 : this.speed * 1.15;
    const wb = this.bodyK * 1.1;
    for (const n of J_NAMES) {
      const c = this.cur[n], g = tgt[n] || Z, v = this.vel[n];
      const ww = n === 'body' ? wb : w;
      this._spring(c, v, 0, g[0], ww, dt); this._spring(c, v, 1, g[1], ww, dt); this._spring(c, v, 2, g[2], ww, dt);
    }
    const wd = this.base === 'down' ? wb : w;
    const cd = [this.cur.dy, this.cur.dz];
    this._spring(cd, this.vel.d, 0, tgt.dy || 0, wd, dt); this._spring(cd, this.vel.d, 1, tgt.dz || 0, wd, dt);
    this.cur.dy = cd[0]; this.cur.dz = cd[1];
    this.apply(dt);
  }

  apply(dt0 = 0.016) {
    const J = this.J, c = this.cur;
    for (const n of J_NAMES) { const j = J[n]; if (j) j.rotation.set(c[n][0], c[n][1], c[n][2]); }
    let dy = c.dy;
    const b = this.base, tm = this.time;
    const fighting = b === 'guard' || b === 'block';
    if (fighting && !this.clip) {
      // ritme petinju: memantul ringan, berat badan berpindah, bahu bergulir, kepala bergerak halus
      const ph = this.phaseOff || (this.phaseOff = Math.random() * 6);
      const bounce = Math.sin(tm * 4.6 + ph);
      dy += bounce * 0.011 - 0.004;
      J.lKn.rotation.x += Math.max(0, -bounce) * 0.06; J.rKn.rotation.x += Math.max(0, -bounce) * 0.05;
      J.hips.rotation.z += Math.sin(tm * 2.3 + ph) * 0.025;
      J.hips.rotation.y += Math.sin(tm * 1.15 + ph) * 0.04;
      J.chest.rotation.y += Math.sin(tm * 2.3 + ph + 0.6) * 0.045;
      J.spine.rotation.x += Math.sin(tm * 1.7 + ph) * 0.02;
      J.lSh.rotation.x += Math.sin(tm * 4.6 + ph + 1) * 0.035; J.lSh.rotation.y += Math.sin(tm * 2.3 + ph) * 0.03;
      J.rSh.rotation.x += Math.sin(tm * 4.6 + ph + 2) * 0.03;
      J.head.rotation.y += Math.sin(tm * 0.9 + ph) * 0.03; J.head.rotation.z += Math.sin(tm * 1.3 + ph) * 0.02;
    } else if (!this.clip && b !== 'down') {
      // napas
      J.chest.rotation.x += Math.sin(tm * 1.8) * 0.015;
      J.head.rotation.x += Math.sin(tm * 1.8 + 0.5) * 0.01;
      // berat badan berpindah perlahan (tidak kaku seperti patung)
      const sw = Math.sin(tm * 0.55 + (this.phaseOff || 0));
      J.hips.rotation.z += sw * 0.018; J.spine.rotation.z -= sw * 0.012;
      J.head.rotation.y += Math.sin(tm * 0.37) * 0.05;
    }
    if (b === 'victory' || b === 'belt') { dy += Math.abs(Math.sin(tm * 5)) * (b === 'belt' ? 0.03 : 0.08); J.lSh.rotation.z += Math.sin(tm * 5) * 0.1; J.rSh.rotation.z -= Math.sin(tm * 5) * 0.1; }
    if (b === 'massage') { const m = Math.sin(tm * 9) * 0.12; J.lEl.rotation.x += m; J.rEl.rotation.x -= m; J.lSh.rotation.x += m * 0.4; J.rSh.rotation.x -= m * 0.4; }
    if (b === 'sitCorner') { J.chest.rotation.x += Math.sin(tm * 3.2) * 0.04; dy += Math.sin(tm * 3.2) * 0.005; } // terengah-engah
    if (b === 'flex' || b === 'flex2') { const q = Math.sin(tm * 7) * 0.04; J.lEl.rotation.z += q; J.rEl.rotation.z -= q; }
    this.mvS = (this.mvS || 0) + (Math.hypot(this.move.f, this.move.s) - (this.mvS || 0)) * (1 - Math.exp(-10 * dt0));
    const mv = this.mvS;
    if (mv > 0.05 && b !== 'down' && !b.startsWith('sit')) {
      const a = Math.min(1, mv);
      if (fighting) {
        // langkah petinju: geser pendek, kaki tidak menyilang, badan naik-turun mantap
        this.walkPhase += mv * dt0 * 10;
        const s = Math.sin(this.walkPhase), c = Math.cos(this.walkPhase);
        const sl = 0.2 * a * Math.sign(this.move.f || 1);
        J.lHip.rotation.x += s * sl; J.rHip.rotation.x -= s * sl * 0.8;
        J.lKn.rotation.x += Math.max(0, -s) * 0.3 * a; J.rKn.rotation.x += Math.max(0, s) * 0.3 * a;
        J.lAn.rotation.x -= Math.max(0, -s) * 0.15 * a; J.rAn.rotation.x -= Math.max(0, s) * 0.15 * a;
        dy -= Math.abs(c) * 0.018 * a;
        J.lHip.rotation.z += this.move.s * 0.12 * (s + 1) * 0.5; J.rHip.rotation.z += this.move.s * 0.12 * (1 - s) * 0.5;
        J.chest.rotation.y += s * 0.05 * a; J.spine.rotation.z += this.move.s * 0.05;
      } else if (this.fem) {
        // jalan anggun (ring girl / pacar): langkah satu garis, pinggul berayun
        this.walkPhase += mv * dt0 * 7.4;
        const s = Math.sin(this.walkPhase), c = Math.cos(this.walkPhase);
        const sl = 0.36 * a * Math.sign(this.move.f || 1);
        J.lHip.rotation.x += s * sl; J.rHip.rotation.x -= s * sl;
        J.lHip.rotation.z -= 0.06 * a; J.rHip.rotation.z += 0.06 * a;
        J.lKn.rotation.x += Math.max(0, -s) * 0.5 * a; J.rKn.rotation.x += Math.max(0, s) * 0.5 * a;
        dy += (Math.abs(c) - 1) * 0.015 * a;
        J.hips.rotation.z += s * 0.09 * a; J.hips.rotation.y += s * 0.1 * a; J.chest.rotation.z -= s * 0.06 * a;
        J.lSh.rotation.x -= s * 0.18 * a; J.rSh.rotation.x += s * 0.12 * a;
      } else {
        // jalan maskulin: langkah lebar, kaki selebar bahu, bahu berayun (bukan pinggul)
        this.walkPhase += mv * dt0 * 6.8;
        const s = Math.sin(this.walkPhase), c = Math.cos(this.walkPhase);
        const sl = 0.42 * a * Math.sign(this.move.f || 1);
        J.lHip.rotation.x += s * sl; J.rHip.rotation.x -= s * sl;
        J.lKn.rotation.x += Math.max(0, -s) * 0.55 * a + 0.05; J.rKn.rotation.x += Math.max(0, s) * 0.55 * a + 0.05;
        J.lAn.rotation.x += Math.max(0, s) * 0.2 * a; J.rAn.rotation.x += Math.max(0, -s) * 0.2 * a;
        dy += (Math.abs(c) - 1) * 0.025 * a;
        J.lSh.rotation.x -= s * 0.22 * a; J.rSh.rotation.x += s * 0.22 * a;
        J.chest.rotation.y -= s * 0.09 * a; J.hips.rotation.y += s * 0.035 * a;
        J.spine.rotation.z += c * 0.012 * a;
        J.head.rotation.y += s * 0.04 * a;
      }
    }
    J.hips.position.y = (J.hips.userData.h || 1.0) + dy;
    J.hips.position.z = c.dz;
    const by = b === 'down' ? 0.13 : 0;
    J.body.position.y += (by - J.body.position.y) * Math.min(1, dt0 * 6);
    if (J.__sync) J.__sync();
  }
}

export function disposeObject(root) { if (root && root.userData.model) disposeModel(root); }
