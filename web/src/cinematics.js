// Adegan sinematik pra-tanding: Konferensi Pers & Timbang Badan
import * as THREE from 'three';
import { buildFighter, Animator, mat, GFX } from './fighter.js';
import { textTexture } from './arena.js';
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

function M(color, rough = 0.8, extra = {}) { return GFX.quality === 'low' ? new THREE.MeshLambertMaterial({ color, ...extra }) : new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }); }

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

function makeAudience(scene, rows, cols, z0, cams) {
  const n = rows * cols;
  const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.2, 0.45, 3, 8), M('#ffffff', 0.9), n);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8), M('#ffffff', 0.7), n);
  const camI = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.12, 0.14), M('#111', 0.4), n);
  const shirts = ['#222', '#333', '#445', '#1f3f7a', '#5a5a5a', '#7a1a1a', '#ddd'], skins = ['#e6b98f', '#c68a5c', '#b07446', '#965e38', '#d9a274'];
  const col = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
  const pts = [];
  let i = 0;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++, i++) {
    const x = (k - (cols - 1) / 2) * 0.75 + rand(-0.1, 0.1), z = z0 + r * 0.95, y = r * 0.18;
    q.setFromEuler(new THREE.Euler(0, Math.PI + rand(-0.2, 0.2), 0));
    m4.compose(new THREE.Vector3(x, y + 0.5, z), q, s); body.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(x, y + 1.05, z), q, s); head.setMatrixAt(i, m4);
    const hasCam = cams && Math.random() < 0.55;
    m4.compose(new THREE.Vector3(x, y + (hasCam ? 1.05 : -5), z - 0.16), q, s); camI.setMatrixAt(i, m4);
    body.setColorAt(i, col.set(pick(shirts))); head.setColorAt(i, col.set(pick(skins)));
    if (hasCam) pts.push(new THREE.Vector3(x, y + 1.08, z - 0.26));
  }
  body.instanceColor.needsUpdate = true; head.instanceColor.needsUpdate = true;
  scene.add(body, head, camI);
  return pts;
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
    if (this.camTgt) {
      this.camPos.lerp(this.camTgt, Math.min(1, dt * this.camK));
      this.camLook.lerp(this.lookTgt, Math.min(1, dt * this.camK * 1.3));
    }
    const cam = this.game.camera;
    cam.position.copy(this.camPos); cam.lookAt(this.camLook);
  }
  dispose() {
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
    const pts = makeAudience(this.scene, 4, 9, 1.4, true);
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
      case 2:
        if (first) {
          this.cut(V(-0.4, 1.35, -0.2), V(-1.3, 1.25, -1.85));
          ui.caption('MC', `${p.name}, apa tanggapanmu?`);
          this.choiceMade = false;
          setTimeout(() => {
            if (this.step !== 2 || this.finished) return;
            ui.choice('Pilih jawabanmu', [
              { label: 'Hormat', text: '"Saya hormati dia. Kita buktikan di ring."', icon: 'heart' },
              { label: 'Percaya Diri', text: '"Saya sudah latihan keras. Malam itu milik saya!"', icon: 'star' },
              { label: 'Provokasi', text: '"Siapkan tandu buat dia!"', icon: 'fire' },
            ], (i) => this.answer(i));
          }, 900);
        }
        this.shot(V(-0.55, 1.32, -0.35), V(-1.3, 1.25, -1.85), 0.6);
        if (T > 12 && !this.choiceMade) { ui.hideChoice(); this.answer(1); }
        if (this.choiceMade && T - this.answerT > 3) this.next();
        break;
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
          this.cut(V(-0.15, 1.62, 1.75), V(0, 1.5, -0.2));
        }
        if (this.faceSet) this.shot(V(0.1, 1.6, 1.45), V(0, 1.52, -0.2), 0.5);
        else this.shot(V(0, 1.9, 3.4), V(0, 1.3, -1.6), 2);
        if (T > 1.8 && !this.faceCap) { this.faceCap = true; ui.caption('', 'FACE OFF!'); audio.impact(); }
        if (T > 5.2) this.done();
        break;
    }
  }
  answer(i) {
    this.choiceMade = true; this.answerT = this.stepT;
    const ui = this.game.ui, p = this.cfg.player;
    const lines = ['"Saya hormati dia. Kita buktikan di ring."', '"Saya sudah latihan keras. Malam itu milik saya!"', '"Siapkan tandu buat dia!"'];
    ui.caption(p.name, lines[i]);
    this.pa.anim.play(i === 2 ? 'point' : 'talk', 2.4);
    if (i === 2) { audio.ooh(); this.flashes.rate = 10; this.oa.anim.play('point', 2); }
    else if (i === 1) audio.cheer(0.4, 1.5);
    this.effects = [{ fame: 1, xp: 1 }, { fame: 3 }, { fame: 6, aiAggro: true }][i];
    this.effects.pressChoice = ['Hormat', 'Percaya Diri', 'Provokasi'][i];
  }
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
    const pts = makeAudience(this.scene, 3, 11, 1.2, true);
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
