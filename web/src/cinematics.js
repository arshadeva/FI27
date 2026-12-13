// Adegan sinematik pra-tanding: Konferensi Pers & Timbang Badan
import * as THREE from 'three';
import { buildFighter, Animator, mat, GFX, disposeObject, ringGirlApp } from './fighter.js';
import { textTexture } from './arena.js';
import { createCrowd } from './crowd.js';
import { audio } from './audio.js';
import { pick, rand, BYON_CHATS } from './data.js';

const lerpAngle = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * Math.min(1, k); };

class Actor {
  constructor(app, outfit, pose, barefoot) {
    const { root, J } = buildFighter(app, { outfit, barefoot });
    this.root = root; this.J = J; this.anim = new Animator(J, pose);
    this.pos = new THREE.Vector3(); this.yaw = 0;
  }
  walkTo(x, z, sp, dt) {
    const dx = x - this.pos.x, dz = z - this.pos.z, L = Math.hypot(dx, dz);
    if (L < 0.04) { this.anim.move.f = 0; return true; }
    const s = Math.min(L, sp * dt); this.pos.x += dx / L * s; this.pos.z += dz / L * s;
    this.yaw = lerpAngle(this.yaw, Math.atan2(dx, dz), dt * 8); this.anim.move.f = Math.min(1, sp / 1.4);
    return false;
  }
  update(dt) { this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; this.anim.update(dt); }
}

const lam = (o) => { const { metalness, roughness, envMapIntensity, ...r } = o; return r; };
function M(color, rough = 0.8, extra = {}) { return GFX.quality === 'low' ? new THREE.MeshLambertMaterial({ color, ...lam(extra) }) : new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }); }

function makeRoom(scene, opt) {
  const g = new THREE.Group(); scene.add(g);
  scene.background = new THREE.Color(opt.bg || '#07080d');
  scene.fog = new THREE.Fog(scene.background, 12, 30);
  const hemi = new THREE.HemisphereLight('#cfd8ff', '#2a1d14', 0.7); g.add(hemi);
  const key = new THREE.DirectionalLight('#fff3e0', 2.6); key.position.set(2, 6, 6);
  if (GFX.shadows) { key.castShadow = true; key.shadow.mapSize.set(1024, 1024); const c = key.shadow.camera; c.left = -5; c.right = 5; c.top = 5; c.bottom = -5; key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; }
  g.add(key);
  const rim = new THREE.DirectionalLight(opt.rim || '#6a8cff', 1.4); rim.position.set(-4, 4, -4); g.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), M(opt.floor || '#151821', 0.9));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  // dinding latar dengan banner
  const wallTex = backdropTexture(opt);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(10, 4.6), new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.7, emissive: '#ffffff', emissiveMap: wallTex, emissiveIntensity: 0.25 }));
  wall.position.set(0, 2.3, -2.8); wall.receiveShadow = true; g.add(wall);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(40, 12), M('#07080d', 1)); back.position.set(0, 6, -2.9); g.add(back);
  return g;
}

function backdropTexture(opt) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 942;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 2048, 942);
  gr.addColorStop(0, opt.c1 || '#1a0306'); gr.addColorStop(0.5, opt.c2 || '#5a0a12'); gr.addColorStop(1, opt.c1 || '#1a0306');
  g.fillStyle = gr; g.fillRect(0, 0, 2048, 942);
  // pola logo
  g.font = 'italic 900 64px Arial'; g.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 60; y < 942; y += 120) for (let x = ((y / 120) % 2) * 120; x < 2048; x += 240) g.fillText('FI27', x, y);
  g.textAlign = 'center';
  g.font = 'italic 900 150px Arial'; g.fillStyle = '#ffffff'; g.shadowColor = 'rgba(227,27,35,.9)'; g.shadowBlur = 30;
  g.fillText(opt.title || 'KONFERENSI PERS', 1024, 230);
  g.shadowBlur = 0;
  g.font = '900 70px Arial'; g.fillStyle = '#ffd24a'; g.fillText(opt.sub || '', 1024, 340);
  g.font = 'italic 900 96px Arial'; g.fillStyle = '#ffffff';
  g.fillText(opt.left || '', 520, 560); g.fillText(opt.right || '', 1528, 560);
  g.fillStyle = '#e31b23'; g.font = 'italic 900 130px Arial'; g.fillText('VS', 1024, 570);
  g.font = '900 44px Arial'; g.fillStyle = 'rgba(255,255,255,.75)'; g.fillText('FIGHTER INDONESIA 27 • BY OSCAR MANDALA', 1024, 860);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function makeAudience(scene, rows, cols, z0, cams, owner) {
  const people = [];
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const x = (k - (cols - 1) / 2) * 0.72 + rand(-0.08, 0.08), z = z0 + r * 0.9, y = r * 0.2;
    if (Math.abs(x) < 1.0) continue; // lorong tengah untuk kamera
    people.push({ x, y, z, rot: Math.PI + rand(-0.25, 0.25), phone: cams && Math.random() < 0.6, mode: Math.random() < 0.5 ? 2 : 0 });
  }
  const c = createCrowd(people, { shirts: ['#222', '#333', '#445', '#1f3f7a', '#5a5a5a', '#7a1a1a', '#ddd', '#2a4a3a'], lowPoly: GFX.quality === 'low' });
  scene.add(c.group);
  if (owner) owner.crowd = c;
  return c.flashPts;
}

// lampu flash kamera wartawan
class Flashes {
  constructor(scene, pts) {
    this.pts = pts; this.scene = scene; this.list = [];
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(230,240,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.tex = new THREE.CanvasTexture(c);
    this.light = new THREE.PointLight('#e8f0ff', 0, 12, 1.5); scene.add(this.light);
    this.rate = 2;
  }
  update(dt) {
    if (this.pts.length && Math.random() < dt * this.rate) {
      const p = pick(this.pts);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      s.position.copy(p); s.scale.setScalar(0.9); this.scene.add(s);
      this.list.push({ s, t: 0 });
      this.light.position.copy(p); this.light.intensity = 25;
      if (Math.random() < 0.6) audio.shutter();
    }
    this.light.intensity *= Math.pow(0.0005, dt);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const f = this.list[i]; f.t += dt;
      f.s.material.opacity = 1 - f.t / 0.15;
      if (f.t > 0.15) { this.scene.remove(f.s); f.s.material.dispose(); this.list.splice(i, 1); }
    }
  }
}

function teeApp(f, shirt) { return { ...f.app, shirt }; }

// ============ Base cutscene ============
class Cutscene {
  constructor(game, cfg, onDone) {
    this.game = game; this.cfg = cfg; this.onDone = onDone;
    this.scene = new THREE.Scene(); this.scene.environment = game.envMap || null;
    this.t = 0; this.step = 0; this.stepT = 0;
    this.camPos = new THREE.Vector3(); this.camLook = new THREE.Vector3(); this.camInit = false;
    this.actors = [];
    this.effects = {};
  }
  add(a) { this.actors.push(a); this.scene.add(a.root); return a; }
  shot(pos, look, k = 2.5) { this.camTgt = pos; this.lookTgt = look; this.camK = k; if (!this.camInit) { this.camPos.copy(pos); this.camLook.copy(look); this.camInit = true; } }
  cut(pos, look) { this.camPos.copy(pos); this.camLook.copy(look); this.shot(pos, look, this.camK || 2.5); }
  next() { this.step++; this.stepT = 0; this.entered = false; }
  done() {
    if (this.finished) return; this.finished = true;
    this.game.ui.caption(''); this.game.ui.hideChoice(); this.game.ui.skip(false); this.game.ui.cinema(false);
    audio.stopSpeech();
    this.onDone(this.effects);
  }
  update(dt) {
    this.t += dt; this.stepT += dt;
    this.script(dt);
    for (const a of this.actors) a.update(dt);
    if (this.flashes) this.flashes.update(dt);
    if (this.crowd) this.crowd.update(dt, 0.45, Math.min(1, (this.flashes ? this.flashes.rate : 2) / 8));
    if (this.camTgt) {
      this.camPos.lerp(this.camTgt, Math.min(1, dt * this.camK));
      this.camLook.lerp(this.lookTgt, Math.min(1, dt * this.camK * 1.3));
    }
    const cam = this.game.camera;
    cam.position.copy(this.camPos); cam.lookAt(this.camLook);
  }
  dispose() {
    this.scene.traverse(o => { if (o.userData && o.userData.model) disposeObject(o); });
    this.scene.traverse(o => { if (o.isInstancedMesh || (o.material && o.material.map && o.material.map.isCanvasTexture)) { o.geometry && o.geometry.dispose(); } });
  }
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ============ KONFERENSI PERS ============
export class PressConference extends Cutscene {
  constructor(game, cfg, onDone) {
    super(game, cfg, onDone);
    const p = cfg.player, o = cfg.opponent;
    makeRoom(this.scene, { title: 'KONFERENSI PERS', sub: cfg.eventName || 'FI27 FIGHT NIGHT', left: p.name.toUpperCase(), right: o.name.toUpperCase(), c1: cfg.venue === 'showbiz' ? '#14001f' : '#1a0306', c2: cfg.venue === 'showbiz' ? '#5a0a7a' : '#5a0a12', rim: cfg.venue === 'showbiz' ? '#ff3fd0' : '#6a8cff' });
    // meja panjang + taplak
    const clothTex = textTexture(['FI27', 'FIGHTER INDONESIA 27'], 1024, 256, { bg: ['#0a0a0a', '#1a1a1a', '#0a0a0a'], colors: ['#ffffff', '#ffd24a'] });
    const table = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.78, 0.9), [M('#111'), M('#111'), M('#222'), M('#111'), new THREE.MeshStandardMaterial({ map: clothTex, roughness: 0.8 }), M('#111')]);
    table.position.set(0, 0.39, -1.3); table.castShadow = true; table.receiveShadow = true; this.scene.add(table);
    const micM = mat('#1a1a1a', 0.4, 0.5), headM = mat('#333', 0.6);
    for (const x of [-1.3, 0, 1.3]) {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 6), micM); stand.position.set(x, 0.92, -1.08); stand.rotation.x = -0.4; this.scene.add(stand);
      const mic = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), headM); mic.position.set(x, 1.04, -1.03); this.scene.add(mic);
      const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 10), new THREE.MeshStandardMaterial({ color: '#9fd8ff', transparent: true, opacity: 0.6, roughness: 0.1 }));
      bottle.position.set(x + 0.35, 0.89, -1.35); this.scene.add(bottle);
      const chair = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.5), M('#202020')); seat.position.y = 0.47; chair.add(seat);
      const backr = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.06), M('#202020')); backr.position.set(0, 0.85, -0.25); chair.add(backr);
      chair.position.set(x, 0, -1.95); this.scene.add(chair);
      // papan nama
      const nm = x < 0 ? p.name : x > 0 ? o.name : 'MC';
      const card = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.02), new THREE.MeshBasicMaterial({ map: textTexture([nm.toUpperCase()], 512, 128, { bg: '#f4f4f4', fg: '#111', italic: false }) }));
      card.position.set(x, 0.85, -0.87); this.scene.add(card);
    }
    this.pa = this.add(new Actor(teeApp(p, '#111111'), 'tee', 'sitTable')); this.pa.pos.set(-1.3, 0, -1.85);
    this.oa = this.add(new Actor(teeApp(o, '#2a2a2a'), 'tee', 'sitTable')); this.oa.pos.set(1.3, 0, -1.85);
    this.mc = this.add(new Actor({ skin: '#c68a5c', hair: 'pendek', hairColor: '#111', beard: 'none', height: 170, weight: 72, jacket: '#151515' }, 'coach', 'sitTable')); this.mc.pos.set(0, 0, -1.85);
    this.mc.root.traverse(o => { }); // MC berjas
    const pts = makeAudience(this.scene, 4, 12, 2.3, true, this);
    this.flashes = new Flashes(this.scene, pts);
    audio.setCrowd(0.2, 0.02);
    game.ui.cinema(true);
    game.ui.skip(true, () => this.done());
  }
  script(dt) {
    const ui = this.game.ui, p = this.cfg.player, o = this.cfg.opponent;
    const st = this.step, T = this.stepT;
    const first = !this.entered; this.entered = true;
    switch (st) {
      case 0:
        if (first) { this.shot(V(0, 2.4, 5.5), V(0, 1.0, -1.6), 1.2); this.cut(V(-1.5, 2.6, 6.5), V(0, 1.0, -1.6)); ui.caption('MC', `Selamat datang di konferensi pers ${this.cfg.eventName || 'FI27'}! ${p.name} melawan ${o.name}!`); audio.say('Selamat datang di konferensi pers', 1, 0.8); this.mc.anim.play('talk', 2.5); }
        this.shot(V(0, 2.2, 4.8), V(0, 1.0, -1.6), 0.8);
        if (T > 3.6) this.next();
        break;
      case 1:
        if (first) {
          this.cut(V(0.4, 1.35, -0.2), V(1.3, 1.25, -1.85));
          const line = this.cfg.trash || pick(BYON_CHATS.concat(['"Saya sudah siap tempur. Dia akan tumbang!"', '"Dia belum pernah lawan orang seperti saya."']));
          ui.caption(o.name, line); this.oa.anim.play('talk', 2.8); this.flashes.rate = 5;
        }
        this.shot(V(0.55, 1.32, -0.35), V(1.3, 1.25, -1.85), 0.6);
        if (T > 3.2) this.next();
        break;
      case 2: {
        // sesi tanya-jawab: 3 pertanyaan wartawan, tiap jawaban punya efek & reaksi lawan
        if (!this.qs) { this.qs = pressQuestions(this.cfg); this.qi = 0; this.qPhase = 0; this.qT = 0; this.effects = { fame: 0, xp: 0, followers: 0, answers: [] }; }
        const q = this.qs[this.qi];
        this.qT += dt;
        if (this.qPhase === 0) {
          this.qPhase = 1; this.qT = 0; this.choiceMade = false;
          this.cut(V(0, 1.7, 2.2), V(-1.3, 1.2, -1.85));
          ui.caption(q.who, q.q.replace('{p}', p.name).replace('{o}', o.name));
          this.flashes.rate = 6;
          setTimeout(() => {
            if (this.step !== 2 || this.finished || this.qs[this.qi] !== q) return;
            ui.choice('Jawabanmu (' + (this.qi + 1) + '/' + this.qs.length + ')', q.a.map(a => ({ label: a.l, text: a.t.replace('{o}', o.name), icon: a.i })), (i) => this.answer(i));
          }, 1100);
        } else if (this.qPhase === 1) {
          this.shot(V(-0.55, 1.32, -0.35), V(-1.3, 1.25, -1.85), 0.6);
          if (this.qT > 14 && !this.choiceMade) { ui.hideChoice(); this.answer(0); }
          if (this.choiceMade && this.qT - this.answerT > 2.8) { this.qPhase = 2; this.qT = 0; this.reactOpp(); }
        } else if (this.qPhase === 2) {
          this.shot(V(0.55, 1.32, -0.35), V(1.3, 1.25, -1.85), 0.6);
          if (this.qT > 2.6) { this.qi++; this.qPhase = 0; if (this.qi >= this.qs.length) this.next(); }
        }
        break;
      }
      case 3:
        if (first) {
          ui.caption('MC', 'Silakan berdiri untuk FACE OFF!');
          this.pa.anim.setBase('stand'); this.oa.anim.setBase('stand'); this.flashes.rate = 9;
          audio.cheer(0.4, 2);
          this.pa.pos.z = -2.0; this.oa.pos.z = -2.0;
        }
        if (T > 1.5 && !this.faceSet) {
          // potong kamera: keduanya sudah di depan meja, saling berhadapan
          this.faceSet = true;
          this.pa.pos.set(-0.47, 0, -0.2); this.oa.pos.set(0.47, 0, -0.2);
          this.pa.yaw = Math.PI / 2; this.oa.yaw = -Math.PI / 2;
          this.pa.anim.snap('faceoff'); this.oa.anim.snap('faceoff');
          this.cut(V(-0.15, 1.62, 1.45), V(0, 1.5, -0.2));
        }
        if (this.faceSet) this.shot(V(0.1, 1.6, 1.15), V(0, 1.52, -0.2), 0.5);
        else this.shot(V(0, 1.9, 3.4), V(0, 1.3, -1.6), 2);
        if (T > 1.8 && !this.faceCap) { this.faceCap = true; ui.caption('', 'FACE OFF!'); audio.impact(); }
        if (T > 5.2) this.done();
        break;
    }
  }
  answer(i) {
    if (this.choiceMade) return;
    this.choiceMade = true; this.answerT = this.qT;
    const ui = this.game.ui, p = this.cfg.player, o = this.cfg.opponent;
    const a = this.qs[this.qi].a[i];
    this.lastAns = a;
    ui.caption(p.name, a.t.replace('{o}', o.name));
    const anim = { hormat: 'talk', pede: 'talk', provok: 'point', lucu: 'talk', bijak: 'talk', dingin: 'talk' }[a.k] || 'talk';
    this.pa.anim.play(anim, 2.4);
    if (a.k === 'provok') { audio.ooh(); this.flashes.rate = 11; }
    else if (a.k === 'lucu') audio.cheer(0.3, 1.2);
    else if (a.k === 'pede') audio.cheer(0.35, 1.3);
    const e = this.effects;
    e.fame += a.f || 0; e.xp += a.x || 0; e.followers += a.fl || 0;
    if (a.k === 'provok') e.aiAggro = true;
    e.answers.push(a.l);
    e.pressChoice = a.l;
  }
  reactOpp() {
    const ui = this.game.ui, o = this.cfg.opponent, k = this.lastAns ? this.lastAns.k : 'hormat';
    const R = {
      hormat: ['"Respek. Tapi di ring nanti saya gak kenal teman."', '"Saya juga hormati dia. Semoga dia siap."', '"Kata-kata manis gak akan nolong kamu nanti."'],
      pede: ['"Pede boleh, tapi jangan kebablasan."', '"Kita lihat siapa yang tersenyum di akhir."', '"Latihan keras? Saya latihan dua kali lebih keras."'],
      provok: ['"Ngomong doang gampang! Buktikan!"', '"Kamu bakal nyesel ngomong gitu."', '"Tandunya buat kamu sendiri, bro!"', '"Hahaha... lucu. Sampai ketemu di ring."'],
      lucu: ['"Hahaha, oke oke. Tapi saya serius."', '"Bercanda terus, nanti nangis."', '"Dia pelawak atau petarung sih?"'],
      bijak: ['"Bagus. Saya juga bertarung buat keluarga."', '"Jawaban yang dewasa. Tapi saya tetap menang."', '"..."'],
      dingin: ['"Diam-diam menghanyutkan, ya?"', '"Gak usah sok misterius."', '"Tatapannya doang yang serem."'],
    }[k] || ['"Kita lihat nanti."'];
    ui.caption(o.name, pick(R));
    this.oa.anim.play(k === 'provok' ? 'point' : 'talk', 2.2);
    if (k === 'provok') this.flashes.rate = 9;
  }
}

const PRESS_Q = [
  { who: 'Wartawan', q: '{p}, bagaimana persiapanmu menghadapi {o}?', a: [
    { l: 'Percaya Diri', t: '"Camp saya sempurna. Saya di kondisi terbaik sepanjang karier!"', i: 'star', k: 'pede', f: 3, fl: 300 },
    { l: 'Rendah Hati', t: '"Saya latihan seperti biasa. Hormat untuk {o}."', i: 'heart', k: 'hormat', f: 1, x: 2, fl: 120 },
    { l: 'Provokasi', t: '"Persiapan? Buat lawan kayak dia? Pemanasan aja cukup."', i: 'fire', k: 'provok', f: 6, fl: 700 },
    { l: 'Dingin', t: '"...Kalian lihat aja nanti malam."', i: 'shield', k: 'dingin', f: 2, fl: 250 },
  ] },
  { who: 'Wartawan TV', q: 'Banyak yang bilang {o} lebih unggul. Tanggapanmu?', a: [
    { l: 'Tenang', t: '"Di atas kertas boleh. Tapi pertarungan bukan di kertas."', i: 'star', k: 'bijak', f: 2, x: 1, fl: 200 },
    { l: 'Panas', t: '"Unggul apanya? Dia belum pernah kena pukulan saya!"', i: 'fire', k: 'provok', f: 5, fl: 600 },
    { l: 'Bercanda', t: '"Unggul? Unggul gantengnya, mungkin. Hahaha!"', i: 'mic', k: 'lucu', f: 3, fl: 500 },
    { l: 'Hormat', t: '"Dia memang hebat. Makanya saya pengin lawan dia."', i: 'heart', k: 'hormat', f: 1, x: 2, fl: 150 },
  ] },
  { who: 'Jurnalis Olahraga', q: 'Prediksimu? Menang KO atau angka?', a: [
    { l: 'KO Ronde 1', t: '"KO ronde pertama. Catat itu!"', i: 'fire', k: 'pede', f: 5, fl: 650 },
    { l: 'Realistis', t: '"Yang penting menang. Cara menangnya biar ring yang jawab."', i: 'star', k: 'bijak', f: 2, x: 2, fl: 180 },
    { l: 'Provokasi', t: '"Prediksi saya: {o} pulang naik ambulans."', i: 'fire', k: 'provok', f: 7, fl: 900 },
    { l: 'Bercanda', t: '"Prediksi saya habis ini makan nasi padang. Menang dulu tapi."', i: 'mic', k: 'lucu', f: 3, fl: 450 },
  ] },
  { who: 'Vlogger', q: 'Pesan buat fans dan followers kamu?', a: [
    { l: 'Terima Kasih', t: '"Terima kasih buat semua dukungan. Ini buat kalian!"', i: 'heart', k: 'hormat', f: 2, fl: 800 },
    { l: 'Semangat', t: '"Nyalakan TV kalian, ini bakal jadi malam bersejarah!"', i: 'star', k: 'pede', f: 3, fl: 700 },
    { l: 'Promosi', t: '"Follow FI-Gram saya, nanti ada giveaway sarung tangan!"', i: 'mic', k: 'lucu', f: 2, fl: 1400 },
    { l: 'Indonesia', t: '"Ini buat Indonesia. Merah putih di atas segalanya!"', i: 'heart', k: 'bijak', f: 4, fl: 1000 },
  ] },
  { who: 'Wartawan', q: 'Gimana rasanya bertarung di depan publik sebesar ini?', a: [
    { l: 'Santai', t: '"Makin rame makin semangat. Saya hidup buat momen ini."', i: 'star', k: 'pede', f: 3, fl: 350 },
    { l: 'Jujur', t: '"Deg-degan pasti. Tapi itu tanda saya siap."', i: 'heart', k: 'bijak', f: 1, x: 3, fl: 200 },
    { l: 'Sombong', t: '"Mereka semua datang buat lihat saya, bukan dia."', i: 'fire', k: 'provok', f: 5, fl: 550 },
    { l: 'Bercanda', t: '"Rasanya kayak kondangan, cuma bedanya ada yang dipukulin."', i: 'mic', k: 'lucu', f: 3, fl: 500 },
  ] },
  { who: 'Wartawan Gosip', q: 'Katanya kamu lagi dekat sama seseorang, benar?', a: [
    { l: 'Senyum', t: '"Hehe... no comment. Fokus ke pertarungan dulu."', i: 'mic', k: 'lucu', f: 2, fl: 600 },
    { l: 'Akui', t: '"Iya, dia penyemangat saya. Nanti dia ada di ring side!"', i: 'heart', k: 'hormat', f: 3, fl: 900 },
    { l: 'Tegas', t: '"Pertanyaan berikutnya. Saya di sini buat bertarung."', i: 'shield', k: 'dingin', f: 1, x: 1, fl: 150 },
    { l: 'Gombal', t: '"Dekat sama sabuk juara, itu pasti."', i: 'star', k: 'pede', f: 3, fl: 500 },
  ] },
  { who: 'Jurnalis Senior', q: '{o} bilang kamu cuma beruntung selama ini. Ada jawaban?', a: [
    { l: 'Panas', t: '"Beruntung? Nanti saya tunjukkan keberuntungan di mukanya."', i: 'fire', k: 'provok', f: 6, fl: 750 },
    { l: 'Dewasa', t: '"Hasil gak bohong. Biar rekor yang bicara."', i: 'star', k: 'bijak', f: 3, x: 2, fl: 300 },
    { l: 'Cuek', t: '"Saya gak dengar. Dia siapa ya?"', i: 'shield', k: 'dingin', f: 4, fl: 500 },
    { l: 'Bercanda', t: '"Iya, beruntung punya tangan sekeras ini."', i: 'mic', k: 'lucu', f: 3, fl: 450 },
  ] },
  { who: 'Wartawan', q: 'Untuk siapa kemenangan ini kamu persembahkan?', a: [
    { l: 'Keluarga', t: '"Buat keluarga saya. Mereka alasan saya bertarung."', i: 'heart', k: 'bijak', f: 2, x: 2, fl: 400 },
    { l: 'Pelatih', t: '"Buat pelatih dan tim saya yang kerja keras di belakang."', i: 'heart', k: 'hormat', f: 1, x: 3, fl: 250 },
    { l: 'Diri Sendiri', t: '"Buat diri saya sendiri. Saya yang berdarah di ring."', i: 'fire', k: 'pede', f: 3, fl: 350 },
    { l: 'Haters', t: '"Buat semua yang dulu meremehkan saya. Lihat sekarang!"', i: 'fire', k: 'provok', f: 5, fl: 700 },
  ] },
];
function pressQuestions(cfg) {
  const pool = PRESS_Q.slice();
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool.slice(0, 3);
}

// ============ TIMBANG BADAN ============
export class WeighIn extends Cutscene {
  constructor(game, cfg, onDone) {
    super(game, cfg, onDone);
    const p = cfg.player, o = cfg.opponent;
    makeRoom(this.scene, { title: 'TIMBANG BADAN RESMI', sub: cfg.eventName || 'FI27 FIGHT NIGHT', left: p.name.toUpperCase(), right: o.name.toUpperCase(), c1: '#02081a', c2: '#0a2a6a', rim: '#ffd24a', floor: '#101318' });
    // panggung
    const stage = new THREE.Mesh(new THREE.BoxGeometry(7, 0.5, 3.2), M('#1a1a22', 0.6)); stage.position.set(0, 0.25, -1.4); stage.receiveShadow = true; stage.castShadow = true; this.scene.add(stage);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(7.02, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: '#ffd24a' })); edge.position.set(0, 0.5, 0.2); this.scene.add(edge);
    // timbangan
    const scale = new THREE.Group();
    const plat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.6), mat('#c0c4cc', 0.3, 0.8)); plat.position.y = 0.05; scale.add(plat);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 8), mat('#c0c4cc', 0.3, 0.8)); post.position.set(0, 0.6, -0.32); scale.add(post);
    this.dispCanvas = document.createElement('canvas'); this.dispCanvas.width = 256; this.dispCanvas.height = 96;
    this.dispTex = new THREE.CanvasTexture(this.dispCanvas); this.dispTex.colorSpace = THREE.SRGBColorSpace;
    const disp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.05), [M('#111'), M('#111'), M('#111'), M('#111'), new THREE.MeshBasicMaterial({ map: this.dispTex }), M('#111')]);
    disp.position.set(0, 1.18, -0.3); scale.add(disp);
    scale.position.set(0, 0.5, -1.3); this.scene.add(scale);
    this.setDisplay('0.0');
    // papan berat besar
    this.board = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.7), new THREE.MeshBasicMaterial({ map: this.dispTex, transparent: true }));
    this.board.position.set(0, 3.95, -2.75); this.scene.add(this.board);
    // lampu sorot panggung
    const spot = new THREE.SpotLight('#ffffff', 120, 20, 0.45, 0.5, 1.4); spot.position.set(0, 6, 2); spot.target.position.set(0, 1, -1.3); this.scene.add(spot, spot.target);
    this.pa = this.add(new Actor(p.app, 'weigh', 'stand', true)); this.pa.pos.set(-2.6, 0.5, -1.3); this.pa.yaw = Math.PI / 2;
    this.oa = this.add(new Actor(o.app, 'weigh', 'stand', true)); this.oa.pos.set(2.6, 0.5, -1.3); this.oa.yaw = -Math.PI / 2;
    this.off = this.add(new Actor({ skin: '#b07446', hair: 'cepak', hairColor: '#222', beard: 'none', height: 172, weight: 75 }, 'ref', 'handsHips')); this.off.pos.set(0.9, 0.5, -2.1); this.off.yaw = 0;
    // ring girl menemani di samping timbangan
    const gi = Math.floor(Math.random() * 5);
    this.girls = [0, 1].map(k => { const g = this.add(new Actor(ringGirlApp(gi + k), 'ringgirl', k ? 'ringSide' : 'ringPose')); g.pos.set(k ? 0.78 : -0.78, 0.5, -1.8); g.yaw = k ? -0.25 : 0.25; g.anim.time = k * 1.7; return g; });
    const pts = makeAudience(this.scene, 3, 14, 2.9, true, this);
    this.flashes = new Flashes(this.scene, pts); this.flashes.rate = 3;
    audio.setCrowd(0.45, 0.2);
    game.ui.cinema(true);
    game.ui.skip(true, () => this.done());
    this.wP = (p.app.weight + rand(-0.6, 0.4)).toFixed(1);
    this.wO = (o.app.weight + rand(-0.6, 0.4)).toFixed(1);
  }
  setDisplay(txt) {
    const g = this.dispCanvas.getContext('2d');
    g.fillStyle = '#050805'; g.fillRect(0, 0, 256, 96);
    g.fillStyle = '#5aff8a'; g.font = 'bold 64px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#5aff8a'; g.shadowBlur = 12; g.fillText(txt + ' kg', 128, 50);
    this.dispTex.needsUpdate = true;
  }
  weighStep(actor, name, w, dt, T, fromX) {
    const ui = this.game.ui;
    if (T < 1.6) actor.walkTo(0, -1.3, 1.3, dt);
    else { actor.anim.move.f = 0; actor.yaw = lerpAngle(actor.yaw, 0, dt * 6); }
    if (T > 1.6 && T < 3) { const k = Math.min(1, (T - 1.6) / 1.2); this.setDisplay((w * k + (1 - k) * rand(0, w)).toFixed(1)); }
    if (T > 3 && !this.shown) {
      this.shown = true; this.setDisplay(w);
      ui.caption('Petugas', `${name}: ${w} kg — RESMI!`);
      audio.say(`${name}, ${Math.round(w)} kilogram`, 1, 0.8); audio.cheer(0.6, 2); this.flashes.rate = 8;
      actor.anim.setBase('flex'); actor.anim.play('flexShow', 2.4); this.off.anim.play('clap', 1);
      if (this.girls) { this.girls[0].anim.play('blowKiss', 1.4); this.girls[1].anim.play('ringWave', 1.6); }
    }
    if (T > 3 && T < 5.5) { /* pose */ }
  }
  script(dt) {
    const ui = this.game.ui, p = this.cfg.player, o = this.cfg.opponent;
    const st = this.step, T = this.stepT;
    const first = !this.entered; this.entered = true;
    switch (st) {
      case 0:
        if (first) { this.cut(V(0, 2.2, 6.5), V(0, 1.4, -1.3)); ui.caption('', `Timbang badan resmi • ${this.cfg.eventName || 'FI27'}`); audio.cheer(0.4, 2); }
        this.shot(V(0, 1.9, 5.2), V(0, 1.4, -1.3), 0.8);
        if (T > 2.2) this.next();
        break;
      case 1:
        if (first) { this.shown = false; ui.caption('Petugas', `Silakan naik, ${p.name}!`); }
        this.weighStep(this.pa, p.name, this.wP, dt, T);
        this.shot(T < 3 ? V(0.6, 1.6, 2.6) : V(0.2, 1.5, 1.6), V(this.pa.pos.x, 1.45, -1.3), 1.5);
        if (T > 6) { this.pa.anim.setBase('stand'); this.next(); }
        break;
      case 2:
        if (first) { this.shown = false; ui.caption('Petugas', `Selanjutnya, ${o.name}!`); }
        this.pa.walkTo(-1.4, -1.0, 1.3, dt); if (this.pa.anim.move.f === 0) this.pa.yaw = lerpAngle(this.pa.yaw, 0.6, dt * 4);
        this.weighStep(this.oa, o.name, this.wO, dt, T);
        this.shot(T < 3 ? V(-0.6, 1.6, 2.6) : V(-0.2, 1.5, 1.6), V(this.oa.pos.x, 1.45, -1.3), 1.5);
        if (T > 6) { this.oa.anim.setBase('stand'); this.next(); }
        break;
      case 3:
        if (first) { ui.caption('', 'FACE OFF!'); audio.impact(); this.flashes.rate = 12; audio.cheer(0.9, 3); }
        this.pa.walkTo(-0.46, -0.9, 1.2, dt); this.oa.walkTo(0.46, -0.9, 1.2, dt);
        if (T > 1.2) {
          this.pa.yaw = lerpAngle(this.pa.yaw, Math.PI / 2, dt * 6); this.oa.yaw = lerpAngle(this.oa.yaw, -Math.PI / 2, dt * 6);
          this.pa.anim.setBase('faceoff'); this.oa.anim.setBase('faceoff');
        }
        this.shot(T < 2.5 ? V(0, 1.7, 2.2) : V(0.08, 2.05, 0.35), V(0, 2.0, -0.9), 1.5);
        if (T > 5.2) this.done();
        break;
    }
  }
}
