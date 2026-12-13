// FI27 Fighter Indonesia 27 - by Oscar Mandala
import * as THREE from 'three';
import { audio } from './audio.js';
import { buildFighter, Animator, GFX, clearMatCache, disposeObject, POSES } from './fighter.js';
import { loadModels } from './model.js';
import { buildArena } from './arena.js';
import { Fight } from './fight.js';
import { UI, Controls, esc, statsTable, logList } from './ui.js';
import { icon, flag } from './icons.js';
import { PressConference, WeighIn } from './cinematics.js';
import { World } from './world.js';
import { openPhone } from './phone.js';
import * as Life from './life.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  COUNTRIES, countryById, STYLES, styleById, HAIR, BEARD, FACES, BROWS, EYES, GENDERS, SKINS, HAIRCOL, KITCOL, TIERS, BYON_EVENTS, BYON_CHATS,
  Save, SLOTS, loadSettings, saveSettings, newCareer, buildLadder, generateOpponent, makeStats, overall, formatRp,
  randomAppearance, pick, rand, clamp,
} from './data.js';

const VERSION = '1.5.0';
const STAT_NAMES = { power: 'Kekuatan', speed: 'Kecepatan', stamina: 'Pemulihan', defense: 'Pertahanan', chin: 'Daya Tahan', technique: 'Teknik' };
const TRAIN = [
  { k: 'power', name: 'Angkat Beban', ic: 'dumbbell', d: 'Pukulan & tendangan makin keras.' },
  { k: 'speed', name: 'Skipping & Sprint', ic: 'bolt', d: 'Serangan lebih cepat, gerak lincah.' },
  { k: 'stamina', name: 'Lari Pagi', ic: 'walk', d: 'Darah pulih lebih banyak saat istirahat antar ronde.' },
  { k: 'defense', name: 'Sparring Bertahan', ic: 'shield', d: 'Blok lebih kuat & AI lebih sulit tembus.' },
  { k: 'chin', name: 'Latihan Leher & Core', ic: 'heart', d: 'Darah lebih banyak, susah di-KO.' },
  { k: 'technique', name: 'Drill Teknik', ic: 'star', d: 'Peluang pukulan telak (kritikal).' },
];

// ======== Scene menu (latar 3D) ========
class MenuScene {
  constructor(game) {
    this.game = game;
    this.scene = new THREE.Scene();
    this.scene.environment = game.envMap || null;
    this.venue = null;
    this.view = 'title';
    this.t = 0; this.yaw = 0; this.dragYaw = 0;
    this.lookAt = new THREE.Vector3(); this.camPos = new THREE.Vector3(0, 1.5, 5);
  }
  setVenue(v) {
    if (this.venue === v) return;
    if (this.arena) { this.scene.remove(this.arena.group); this.arena.dispose(); }
    this.venue = v;
    this.arena = buildArena(v, { crowdScale: 0.55 });
    this.scene.add(this.arena.group);
    this.scene.background = this.arena.bg;
    this.scene.fog = new THREE.Fog(this.arena.bg, this.arena.fog[0], this.arena.fog[1]);
  }
  setFighter(f) {
    if (this.fighter) { this.scene.remove(this.fighter.root); disposeObject(this.fighter.root); }
    const { root, J } = buildFighter(f.app, { barefoot: styleById(f.style).barefoot });
    this.fighter = { root, J, anim: new Animator(J, 'guard'), style: styleById(f.style) };
    this.scene.add(root);
  }
  setView(v) { this.view = v; if (!v.startsWith('creator')) this.dragYaw = 0; this.nextMove = 1; }
  update(dt) {
    this.t += dt;
    const f = this.fighter;
    if (f) {
      if (this.view === 'title') {
        f.root.position.set(0, 0, 0);
        f.root.rotation.y = -0.6 + Math.sin(this.t * 0.4) * 0.25;
        this.nextMove -= dt;
        if (this.nextMove <= 0 && !f.anim.playing) {
          const m = pick(['jab', 'jab', 'cross', 'hook', f.style.kick ? 'kick' : 'upper']);
          f.anim.play(m, m === 'kick' ? 0.75 : 0.45); this.nextMove = rand(0.5, 1.4);
        }
        f.anim.setBase('guard');
      } else {
        f.root.position.set(0, 0, 0);
        f.root.rotation.y = (this.view === 'creatorFace' ? 0.15 : 0.35) + this.dragYaw;
        f.anim.setBase(this.view === 'hub' ? 'guard' : 'stand');
      }
      f.anim.update(dt);
    }
    let pos, look;
    if (this.view === 'title') {
      const a = 0.5 + Math.sin(this.t * 0.07) * 0.35;
      pos = new THREE.Vector3(Math.sin(a) * 4.2 - 1.6, 1.55 + Math.sin(this.t * 0.2) * 0.1, Math.cos(a) * 4.2);
      look = new THREE.Vector3(-1.5, 1.05, 0);
    } else if (this.view === 'creatorFace' && f) {
      const hh = 1.69 * f.root.scale.y;
      pos = new THREE.Vector3(0.3, hh + 0.02, 1.0); look = new THREE.Vector3(0.3, hh - 0.03, 0);
    } else {
      pos = new THREE.Vector3(1.0, 1.2, 3.6); look = new THREE.Vector3(1.0, 0.95, 0);
    }
    this.camPos.lerp(pos, Math.min(1, dt * 2.5)); this.lookAt.lerp(look, Math.min(1, dt * 3));
    const cam = this.game.camera;
    cam.position.copy(this.camPos); cam.lookAt(this.lookAt);
    if (this.arena) this.arena.update(dt, 0.25);
  }
}

// ======== Game ========
class Game {
  constructor() {
    this.audio = audio;
    this.settings = loadSettings();
    this.applyGfxSetting();
    this.stage = document.getElementById('stage');
    const canvas = document.getElementById('gl');
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: GFX.quality !== 'low', powerPreference: 'high-performance', stencil: false });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = GFX.shadows;
    this.renderer.shadowMap.type = GFX.quality === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 160);
    try {
      const pm = new THREE.PMREMGenerator(this.renderer);
      this.envMap = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      pm.dispose();
    } catch (e) { console.warn('envmap', e); this.envMap = null; }
    this.cut = null;
    this.ui = new UI(this);
    this.controls = new Controls(this);
    this.menu = new MenuScene(this);
    this.fight = null; this.paused = false;
    this.career = null; this.slot = 0;
    this.applyAudio();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 200));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (this.fight && !this.paused && this.fight.phase === 'fight') this.pause(); if (audio.ctx) audio.ctx.suspend(); }
      else if (audio.ctx) audio.ctx.resume();
    });
    // aktifkan audio setelah sentuhan pertama
    const unlock = () => { audio.init(); this.applyAudio(); if (!this.fight) { audio.startMusic('menu'); audio.setCrowd(0.18, 0.05); } };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    window.fi27Back = () => this.back();
    this.backBtn = document.getElementById('backBtn');
    this.backBtn.innerHTML = icon('back') + '<span>KEMBALI</span>';
    this.backBtn.addEventListener('click', (e) => { e.stopPropagation(); audio.click(); this.back(); });
    this.fps = { t: 0, n: 0, low: 0 };
    this.last = performance.now();
    this.loop = this.loop.bind(this);
  }

  applyGfxSetting() {
    let q = this.settings.quality;
    if (q === 'auto') {
      const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
      q = (cores >= 8 && mem >= 6) ? 'high' : (cores <= 4 || mem <= 2) ? 'low' : 'medium';
    }
    GFX.quality = q; GFX.shadows = q !== 'low';
    const r = this.settings.res || 'auto';
    // otomatis: tajam sesuai layar HP (maks 1080p), ringan di HP kentang
    this.targetH = r === '1440p' ? 1440 : r === '1080p' ? 1080 : r === '720p' ? 720 : (q === 'low' ? 720 : q === 'high' ? 1440 : 1080);
  }
  applyAudio() {
    const s = this.settings;
    audio.vol = { master: s.master, crowd: s.crowd, sfx: s.sfx, music: s.music };
    audio.voiceOn = s.voice;
    audio.applyVolumes();
  }

  resize() {
    const W = window.innerWidth, H = window.innerHeight;
    let w = W, h = H;
    if (this.settings.aspect === '169') { if (W / H > 16 / 9) w = Math.round(H * 16 / 9); else h = Math.round(W * 9 / 16); }
    const st = this.stage.style;
    st.width = w + 'px'; st.height = h + 'px'; st.left = Math.round((W - w) / 2) + 'px'; st.top = Math.round((H - h) / 2) + 'px';
    st.fontSize = (h / 720 * 16) + 'px';
    // resolusi render: 720p / 1080p (tidak pernah di bawah 720p kecuali layar asli lebih kecil)
    const native = h * (window.devicePixelRatio || 1);
    const want = Math.min(native, Math.max(Math.min(720, this.targetH), this.targetH * (this.dynScale || 1)));
    const pr = Math.max(0.5, want / h);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  start() {
    this.menu.setVenue('pro');
    const last = Save.last();
    const s = last ? Save.load(last) : null;
    this.menu.setFighter(s ? s.fighter : this.defaultFighter());
    this.title();
    requestAnimationFrame(this.loop);
    const boot = document.getElementById('boot');
    document.getElementById('bootbar').style.width = '100%';
    setTimeout(() => { boot.classList.add('hide'); setTimeout(() => boot.remove(), 600); }, 400);
  }

  loop(now) {
    requestAnimationFrame(this.loop);
    let dt = (now - this.last) / 1000; this.last = now;
    if (dt > 0.1) dt = 0.1;
    // haluskan dt agar gerakan tidak tersendat saat frame tidak rata
    this.sdt = this.sdt ? this.sdt + (dt - this.sdt) * 0.3 : dt;
    if (Math.abs(dt - this.sdt) < 0.02) dt = this.sdt;
    // pengaturan performa adaptif
    this.fps.t += dt; this.fps.n++;
    if (this.fps.t > 2) {
      const fps = this.fps.n / this.fps.t; this.fps.t = 0; this.fps.n = 0;
      if (fps < 42 && (this.dynScale || 1) > 0.67) { this.fps.low++; if (this.fps.low >= 2) { this.dynScale = (this.dynScale || 1) * 0.8; this.fps.low = 0; this.resize(); } }
      else this.fps.low = 0;
    }
    this.updateBackBtn();
    try {
      if (this.cut) {
        this.cut.update(dt);
        if (this.cut) this.renderer.render(this.cut.scene, this.camera);
      } else if (this.world) {
        this.world.update(dt);
        if (this.world) this.renderer.render(this.world.scene, this.camera);
      } else if (this.fight) {
        if (!this.paused) {
          this.fight.input(this.controls.state);
          this.fight.update(dt);
        }
        this.renderer.render(this.fight.scene, this.camera);
      } else {
        this.menu.update(dt);
        this.renderer.render(this.menu.scene, this.camera);
      }
    } catch (e) { console.error(e); }
  }

  updateBackBtn() {
    const show = !this.cut && (this.fight ? this.ui.root.childElementCount > 0 : !!this.backFn);
    if (show !== this._backShown) { this._backShown = show; this.backBtn.classList.toggle('on', show); }
  }

  defaultFighter() {
    return { name: 'Bima Satria', nick: 'Garuda Muda', country: 'ID', style: 'silat', app: { gender: 'm', skin: SKINS[3], hair: 'belah', hairColor: '#111111', beard: 'none', face: 'tegas', brow: 'tebal', eye: EYES[0], height: 175, weight: 70, shorts: '#c8102e', gloves: '#c8102e' }, stats: makeStats('silat', 40) };
  }

  back() {
    if (this.ui.closeModal()) return true;
    const sk = document.getElementById('skipBtn');
    if ((this.cut || this.fight) && sk && sk.style.display !== 'none' && sk.onclick) { sk.onclick(); return true; }
    if (this.cut) return true;
    if (this.fight && this.ui.root.childElementCount && this.backFn) { this.backFn(); return true; }
    if (this.fight) { if (!this.paused) this.pause(); else this.resume(); return true; }
    if (this.backFn) { this.backFn(); return true; }
    this.confirmExit();
    return true;
  }
  confirmExit() {
    this.ui.modal('Keluar Game?', 'Progres karir yang belum disimpan akan hilang.', [
      { label: 'Batal', cls: 'ghost' },
      { label: 'Keluar', fn: () => { try { if (window.AndroidApp) window.AndroidApp.exit(); else window.close(); } catch (e) { } } },
    ]);
  }

  // ======== LAYAR JUDUL ========
  title() {
    this.backFn = null;
    this.menu.setView('title');
    this.menu.setVenue(this.career ? TIERS[this.career.tier].venue === 'tarkam' ? 'tarkam' : TIERS[this.career.tier].venue : 'pro');
    audio.startMusic('menu'); audio.setCrowd(0.18, 0.05);
    const last = Save.last();
    const any = Save.list().some(Boolean);
    this.ui.screen(`
      <div class="screen dim">
        <div class="menu-col">
          <div class="title-logo"><span class="fi">FI</span><span class="n">27</span></div>
          <div class="title-sub">FIGHTER INDONESIA 27</div>
          <div class="title-by">by Oscar Mandala</div>
          <div class="menu-list">
            ${last ? `<button class="mbtn" data-a="continue"><span class="ic">${icon('play')}</span><span>Lanjutkan<small>Slot ${last} • ${esc(Save.load(last).fighter.name)}</small></span></button>` : ''}
            <button class="mbtn" data-a="new"><span class="ic">${icon('plus')}</span><span>New Game<small>Mode Karir: dari Tarkam sampai Legenda Dunia</small></span></button>
            <button class="mbtn" data-a="load"><span class="ic">${icon('folder')}</span><span>Load Data<small>${any ? 'Muat karir / pulihkan backup' : 'Pulihkan dari file backup'}</small></span></button>
            <button class="mbtn" data-a="byon"><span class="ic">${icon('fire')}</span><span>Mode Nyali Combat<small>Tarung showbiz ala BYON</small></span></button>
            <button class="mbtn" data-a="quick"><span class="ic">${icon('swords')}</span><span>Tarung Cepat<small>Pertarungan bebas tanpa karir</small></span></button>
            <button class="mbtn" data-a="settings"><span class="ic">${icon('gear')}</span><span>Pengaturan</span></button>
            <button class="mbtn" data-a="credits"><span class="ic">${icon('info')}</span><span>Cara Main & Kredit</span></button>
            <button class="mbtn" data-a="exit"><span class="ic">${icon('power')}</span><span>Keluar</span></button>
          </div>
        </div>
        <div class="ver">v${VERSION} • FI27 by Oscar Mandala</div>
      </div>`, {
      continue: () => this.loadSlot(last),
      new: () => this.slotSelect('new'),
      load: () => this.slotSelect('load'),
      byon: () => this.byonScreen(false),
      quick: () => this.quickScreen(),
      settings: () => this.settingsScreen(() => this.title()),
      credits: () => this.creditsScreen(),
      exit: () => this.confirmExit(),
    });
  }

  // ======== SLOT ========
  slotSelect(mode) {
    this.backFn = () => this.title();
    const list = Save.list();
    const cards = list.map((s, i) => {
      const n = i + 1;
      if (!s) return `<div class="panel slot empty" data-a="pick" data-n="${n}"><div class="sn">SLOT ${n}</div><div style="font-size:2.4em">${icon('plus')}</div><div>${mode === 'new' ? 'Slot Kosong - Buat Petarung' : 'Kosong'}</div></div>`;
      const t = TIERS[s.tier]; const c = countryById(s.fighter.country);
      return `<div class="panel slot" data-a="pick" data-n="${n}">
        <div class="sn">SLOT ${n}</div>
        <div class="nm">${flag(c.id)} ${esc(s.fighter.name)}</div>
        <div class="info">"${esc(s.fighter.nick)}"<br>${esc(styleById(s.fighter.style).name)} • OVR ${overall(s.fighter.stats)}<br>Kelas: <b>${t.short}</b><br>Rekor: ${s.record.w}-${s.record.l} (${s.record.ko} KO)<br>Uang: ${formatRp(s.money)}<br><span style="opacity:.6">${s.life ? 'Umur ' + (Life.START_AGE + Math.floor(s.life.weeks / 52)) + ' • ' + Life.fmtFollowers(s.life.followers) + ' followers' : 'Minggu ' + s.week} • ${new Date(s.savedAt).toLocaleString('id-ID')}</span></div>
        <div class="row"><button class="btn ghost" data-a="del" data-n="${n}" style="font-size:.75em">Hapus</button></div>
      </div>`;
    }).join('');
    this.ui.screen(`<div class="screen dimfull" style="flex-direction:column">
      <div class="hdr"><button class="back" data-a="back">${icon('back')} Kembali</button><h1>${mode === 'new' ? 'New Game <b>• Pilih Slot</b>' : 'Load <b>Data</b>'}</h1><div class="sp"></div>
        <button class="btn ghost" data-a="exp" style="font-size:.75em">${icon('save')} Backup (Ekspor)</button><button class="btn gold" data-a="imp" style="font-size:.75em">${icon('folder')} Pulihkan (Impor)</button></div>
      <div class="slots">${cards}</div>
      <div style="text-align:center;opacity:.6;font-size:.75em;padding-bottom:.8em">Sebelum hapus / update game, tekan <b>Backup (Ekspor)</b> dan simpan filenya. Setelah install ulang, tekan <b>Pulihkan (Impor)</b> lalu pilih file tersebut. <a data-a="paste" style="text-decoration:underline">Pakai kode teks</a></div></div>`, {
      back: () => this.title(),
      exp: () => this.exportBackup(),
      imp: () => this.importBackup(),
      paste: () => this.pasteBackup(),
      pick: (d) => {
        const n = +d.n, s = Save.load(n);
        if (mode === 'load') { if (s) this.loadSlot(n); return; }
        if (s) this.ui.modal('Timpa Slot?', `Slot ${n} berisi karir <b>${esc(s.fighter.name)}</b>. Data lama akan dihapus.`, [{ label: 'Batal', cls: 'ghost' }, { label: 'Timpa', fn: () => this.creator(n) }]);
        else this.creator(n);
      },
      del: (d) => {
        this.ui.modal('Hapus Data?', `Data di slot ${d.n} akan dihapus permanen.`, [{ label: 'Batal', cls: 'ghost' }, { label: 'Hapus', fn: () => { Save.remove(+d.n); this.slotSelect(mode); } }]);
      },
    });
  }

  loadSlot(n) {
    const s = Save.load(n);
    if (!s) { this.ui.toast('Data tidak ditemukan'); return; }
    this.career = s; this.slot = n;
    this.ui.toast(`Data slot ${n} dimuat`);
    this.hub();
  }
  saveCareer(silent) {
    if (!this.career || !this.slot) return;
    const ok = Save.save(this.slot, this.career);
    if (!silent) this.ui.toast(ok ? `Tersimpan di slot ${this.slot}` : 'Gagal menyimpan!');
  }

  // ======== BUAT PETARUNG ========
  creator(slot) {
    const d = this.draft = this.defaultFighter();
    d.name = ''; d.nick = '';
    d.app = randomAppearance('ID');
    d.app.shorts = '#c8102e'; d.app.gloves = '#c8102e';
    this.creatorSlot = slot; this.creatorTab = 'id';
    this.menu.setVenue('gor'); this.menu.setView('creator'); this.menu.setFighter(d);
    this.backFn = () => this.slotSelect('new');
    this.renderCreator();
  }
  renderCreator() {
    const d = this.draft, a = d.app, tab = this.creatorTab;
    const sel = (key, label, val) => `<div class="opt"><label>${label}</label><div class="sel3"><button class="arr" data-a="prev" data-k="${key}">${icon('back')}</button><div class="v">${val}</div><button class="arr" data-a="next" data-k="${key}">${icon('next')}</button></div></div>`;
    const sw = (key, label, list, cur) => `<div class="opt"><label>${label}</label><div class="sw">${list.map(c => `<i data-a="color" data-k="${key}" data-c="${c}" class="${c === cur ? 'on' : ''}" style="background:${c}"></i>`).join('')}</div></div>`;
    let body = '';
    const st = styleById(d.style);
    const stats = this.previewStats();
    if (tab === 'id') {
      body = `<div class="opt"><label>Nama</label><input class="txt" id="fname" maxlength="18" placeholder="Nama petarung" value="${esc(d.name)}"></div>
        <div class="opt"><label>Julukan</label><input class="txt" id="fnick" maxlength="20" placeholder="contoh: Macan Kemayoran" value="${esc(d.nick)}"></div>
        ${sel('country', 'Asal Negara', `${flag(d.country)} ${countryById(d.country).name}`)}
        ${sel('style', 'Gaya Tarung', st.name)}
        <div style="font-size:.8em;opacity:.7;padding:.4em 0">${st.desc}</div>
        <div class="statmini">${Object.keys(STAT_NAMES).map(k => `<div><div class="statl"><span>${STAT_NAMES[k]}</span><span>${stats[k]}</span></div><div class="bar"><i style="width:${stats[k]}%"></i></div></div>`).join('')}</div>`;
    } else if (tab === 'body') {
      body = `${sel('gender', 'Jenis Kelamin', GENDERS.find(g => g.id === (a.gender || 'm')).name)}${sel('height', 'Tinggi', a.height + ' cm')}${sel('weight', 'Berat', a.weight + ' kg')}${sw('skin', 'Warna Kulit', SKINS, a.skin)}
        <div style="font-size:.8em;opacity:.65;padding:.6em 0;line-height:1.5">• Lebih tinggi = jangkauan pukulan lebih jauh.<br>• Lebih berat = pukulan lebih keras tapi sedikit lebih lambat.</div>`;
    } else if (tab === 'hair') {
      body = `${sel('face', 'Template Wajah', (FACES.find(f => f.id === a.face) || FACES[0]).name)}${sw('eye', 'Warna Mata', EYES, a.eye)}${sel('brow', 'Alis', (BROWS.find(b => b.id === a.brow) || BROWS[0]).name)}
        ${sel('hair', 'Gaya Rambut', (HAIR.find(h => h.id === a.hair) || HAIR[0]).name)}${sw('hairColor', 'Warna Rambut', HAIRCOL, a.hairColor)}${a.gender === 'f' ? '' : sel('beard', 'Jenggot / Brewok', (BEARD.find(b => b.id === a.beard) || BEARD[0]).name)}`;
    } else {
      body = `${sw('shorts', 'Celana', KITCOL, a.shorts)}${sw('gloves', 'Sarung Tinju', KITCOL, a.gloves)}`;
    }
    const tabs = [['id', 'Identitas'], ['body', 'Tubuh'], ['hair', 'Wajah & Rambut'], ['kit', 'Kostum']];
    this.ui.screen(`<div class="screen">
      <div id="drag" style="position:absolute;left:0;top:0;width:52%;height:100%"></div>
      <div style="position:absolute;left:1.4em;top:1em"><button class="back" data-a="back">${icon('back')} Kembali</button></div>
      <div style="position:absolute;left:1.6em;bottom:1.2em;font-size:.8em;opacity:.6">${icon('rotate')} Geser untuk memutar karakter</div>
      <div class="panel creator">
        <div class="hdr" style="padding:.8em 1em .2em"><h1 style="font-size:1.5em">Buat <b>Petarung</b></h1></div>
        <div class="tabs">${tabs.map(([k, n]) => `<button class="tab ${tab === k ? 'on' : ''}" data-a="tab" data-k="${k}">${n}</button>`).join('')}</div>
        <div class="opts">${body}</div>
        <div class="foot"><button class="btn ghost" data-a="random">${icon('dice')} Acak</button><button class="btn gold" data-a="done">Mulai Karir ${icon('next')}</button></div>
      </div></div>`, {
      back: () => this.slotSelect('new'),
      tab: (x) => { this.readNames(); this.creatorTab = x.k; this.menu.setView(x.k === 'hair' ? 'creatorFace' : 'creator'); this.renderCreator(); },
      prev: (x) => this.creatorStep(x.k, -1), next: (x) => this.creatorStep(x.k, 1),
      color: (x) => { this.readNames(); d.app[x.k] = x.c; this.menu.setFighter(d); this.renderCreator(); },
      random: () => {
        this.readNames();
        const c = pick(COUNTRIES.slice(0, 6)).id; d.country = Math.random() < 0.7 ? 'ID' : c;
        d.app = randomAppearance(d.country, d.app.gender); d.style = pick(STYLES).id; this.statSeed = null;
        this.menu.setFighter(d); this.renderCreator();
      },
      done: () => this.finishCreator(),
    });
    const drag = document.getElementById('drag');
    let lx = null;
    drag.addEventListener('pointerdown', e => { lx = e.clientX; drag.setPointerCapture(e.pointerId); });
    drag.addEventListener('pointermove', e => { if (lx == null) return; this.menu.dragYaw += (e.clientX - lx) * 0.012; lx = e.clientX; });
    drag.addEventListener('pointerup', () => { lx = null; });
  }
  readNames() {
    const n = document.getElementById('fname'), k = document.getElementById('fnick');
    if (n) this.draft.name = n.value.trim();
    if (k) this.draft.nick = k.value.trim();
  }
  previewStats() {
    const d = this.draft;
    if (!this.statSeed || this.statSeed.style !== d.style) this.statSeed = { style: d.style, stats: makeStats(d.style, 40) };
    const s = { ...this.statSeed.stats };
    const wd = d.app.weight - 75;
    s.power = clamp(Math.round(s.power + wd / 5), 20, 99); s.speed = clamp(Math.round(s.speed - wd / 6), 20, 99);
    s.chin = clamp(Math.round(s.chin + wd / 10), 20, 99);
    return s;
  }
  creatorStep(k, dir) {
    this.readNames();
    const d = this.draft, a = d.app;
    const cyc = (list, cur, key = x => x) => { const i = list.findIndex(x => key(x) === cur); return list[(i + dir + list.length) % list.length]; };
    if (k === 'country') d.country = cyc(COUNTRIES, d.country, c => c.id).id;
    if (k === 'style') d.style = cyc(STYLES, d.style, s => s.id).id;
    if (k === 'height') a.height = clamp(a.height + dir * 2, 155, 210);
    if (k === 'weight') a.weight = clamp(a.weight + dir * 2, 50, 125);
    if (k === 'hair') a.hair = cyc(HAIR, a.hair, h => h.id).id;
    if (k === 'beard') a.beard = cyc(BEARD, a.beard, b => b.id).id;
    if (k === 'face') a.face = cyc(FACES, a.face, f => f.id).id;
    if (k === 'brow') a.brow = cyc(BROWS, a.brow, b => b.id).id;
    if (k === 'gender') {
      a.gender = a.gender === 'f' ? 'm' : 'f';
      if (a.gender === 'f') { a.beard = 'none'; a.brow = 'tipis'; if (['cepak', 'botak', 'belah'].includes(a.hair)) a.hair = 'gondrong'; a.height = Math.min(a.height, 178); a.weight = Math.min(a.weight, 72); }
      else { a.brow = 'tebal'; if (['gondrong', 'cepol'].includes(a.hair)) a.hair = 'cepak'; }
    }
    this.menu.setFighter(d);
    this.renderCreator();
  }
  finishCreator() {
    this.readNames();
    const d = this.draft;
    if (!d.name) { this.ui.toast('Isi nama petarung dulu!'); this.creatorTab = 'id'; this.renderCreator(); return; }
    if (!d.nick) d.nick = pick(['Rookie', 'Si Anak Baru', 'Bocah Kampung', 'Harimau Muda']);
    d.stats = this.previewStats();
    d.record = { w: 0, l: 0, ko: 0 };
    this.career = newCareer(JSON.parse(JSON.stringify(d)));
    Life.ensureLife(this.career);
    this.slot = this.creatorSlot;
    this.saveCareer(true);
    audio.confirm();
    this.ui.modal('Selamat Datang di FI27!', `<b>${esc(d.name)}</b> "${esc(d.nick)}" memulai perjalanan dari <b>Tarung Tarkam</b>.<br>Menangkan semua lawan di tiap kelas untuk naik ke Semi Pro, Profesional, Antar Negara, hingga Kejuaraan Dunia!`, [{ label: 'Ayo Mulai!', cls: 'gold', fn: () => this.hub() }]);
  }

  // ======== HUB KARIR ========
  nextOpponent() {
    const c = this.career;
    return c.ladder.find(o => o.result !== 'W');
  }
  hub() {
    const c = this.career; if (!c) return this.title();
    const f = c.fighter, t = TIERS[c.tier];
    const L = Life.ensureLife(c);
    if (this.lifeEvents && this.lifeEvents.length) { const ev = this.lifeEvents; this.lifeEvents = null; setTimeout(() => this.ui.toast(ev.slice(0, 4).join(' • '), 4200), 600); }
    if (!L.retired && Life.mustRetire(c)) { setTimeout(() => this.retireScreen(true), 50); }
    this.menu.setVenue(t.venue); this.menu.setView('hub'); this.menu.setFighter(f);
    audio.startMusic('menu'); audio.setCrowd(0.12, 0.03);
    this.backFn = () => this.askMenu();
    const opp = this.nextOpponent();
    const idx = c.ladder.indexOf(opp);
    const purse = this.pursFor(idx);
    const oc = countryById(opp.country);
    const cc = countryById(f.country);
    this.ui.screen(`<div class="hub screen">
      <div class="hubtop">
        <div><div class="nm">${flag(cc.id)} ${esc(f.name)}</div><div style="opacity:.75;font-size:.85em">"${esc(f.nick)}" • ${esc(styleById(f.style).name)} • OVR <b>${overall(f.stats)}</b></div></div>
        <span class="tag">${t.short}</span>
        <div class="money"><b>${formatRp(c.money)}</b><div style="font-size:.75em;opacity:.7">${Life.dateLabel(c)} • ${Life.fmtFollowers(L.followers)} followers • Slot ${this.slot}</div></div>
        ${!L.retired && Life.canRetire(c) ? `<button class="btn ghost" data-a="retire" style="font-size:.75em">PENSIUN</button>` : ''}
      </div>
      <div class="hubbody">
        <div class="hubleft">
          <div class="panel" style="padding:.9em 1em">
            <div style="font-weight:900;font-style:italic">REKOR KARIR</div>
            <div style="font-size:1.8em;font-weight:900">${c.record.w}<span style="opacity:.5">-</span>${c.record.l} <span style="font-size:.5em;opacity:.7">(${c.record.ko} KO)</span></div>
            <div class="tierline">${TIERS.map((x, i) => `<i class="${i < c.tier ? 'done' : i === c.tier ? 'cur' : ''}"></i>`).join('')}</div>
            <div style="font-size:.75em;opacity:.7;margin-top:.3em">${c.titles.length ? icon('trophy') + ' ' + c.titles.map(esc).join(', ') : 'Belum ada gelar'}</div>
          </div>
        </div>
        <div class="hubright" style="grid-template-columns:1fr 1fr 1fr 1fr">
          ${L.retired ? `<div class="panel card next" data-a="legacy" style="grid-column:1 / span 4"><h3>${icon('trophy')} SUDAH PENSIUN • ${esc(Life.legacy(c).rank)}</h3><p style="opacity:.9">Kamu pensiun di umur ${Life.age(c)} dengan rekor ${c.record.w}-${c.record.l}. Nikmati hidup di kota bersama keluarga!</p><button class="btn gold" style="position:absolute;right:1em;bottom:1em">LIHAT WARISAN ${icon('next')}</button></div>` : `<div class="panel card next" data-a="fight" style="grid-column:1 / span 4">
            <h3>${opp.champion ? icon('belt') + ' PERTARUNGAN GELAR' : 'PERTANDINGAN BERIKUTNYA'} • ${esc(t.name)}</h3>
            <div class="vs"><div class="o">${flag(oc.id)} ${esc(opp.name)}</div><span class="pill">"${esc(opp.nick)}"</span><span class="pill">${esc(styleById(opp.style).name)}</span><span class="pill">OVR ${overall(opp.stats)}</span><span class="pill">Rekor ${opp.record.w}-${opp.record.l}</span></div>
            <p style="opacity:.9">Bayaran: <b style="color:#ffd24a">${formatRp(purse)}</b> • ${t.rounds} ronde • Lawan ${idx + 1}/${c.ladder.length}${opp.result === 'L' ? ' • <b>Ajang balas dendam!</b>' : ''}</p>
            <button class="btn gold" style="position:absolute;right:1em;bottom:1em">TARUNG ${icon('next')}</button>
          </div>`}
          <div class="panel card" data-a="train"><h3>Latihan</h3><p>Poin latihan: <b style="color:#ffd24a">${c.xp}</b><br>Tingkatkan atribut petarung.</p><div class="big">${icon('dumbbell')}</div></div>
          <div class="panel card" data-a="ladder"><h3>Peringkat</h3><p>Tangga lawan ${esc(t.short)}.<br>Kalahkan juaranya!</p><div class="big">${icon('chart')}</div></div>
          <div class="panel card evt neon" data-a="byon" style="padding:1em"><h3>Nyali Combat</h3><p>Tarung showbiz bayaran besar!</p><div class="big">${icon('fire')}</div></div>
          <div class="panel card evt" data-a="world" style="background:linear-gradient(160deg,rgba(20,90,60,.95),rgba(8,30,22,.95))"><h3>Kota</h3><p>Jalan-jalan bebas${L.partner ? ' bareng ' + esc(L.partner.name.split(' ')[0]) : ''}, beli rumah/mobil, kencan.</p><div class="big">${icon('walk')}</div></div>
          <div class="panel card" data-a="phone"><h3>HP • FI-Gram</h3><p>${Life.fmtFollowers(L.followers)} followers${L.brandOffers.length ? ` • <b style="color:#ffd24a">${L.brandOffers.length} tawaran brand</b>` : ''}. DM, investasi, keluarga.</p><div class="big">${icon('camera')}</div></div>
          <div class="panel card" data-a="profile"><h3>Profil</h3><p>Statistik & riwayat tarung.</p><div class="big">${icon('user')}</div></div>
          <div class="panel card" data-a="save"><h3>Simpan & Backup</h3><p>Slot ${this.slot}. Ekspor file backup.</p><div class="big">${icon('save')}</div></div>
        </div>
      </div></div>`, {
      fight: () => this.startCareerFight(opp, purse),
      train: () => { this.trainBack = null; this.trainScreen(); },
      world: () => this.openWorld(),
      phone: () => openPhone(this, { onClose: () => this.hub() }),
      retire: () => this.ui.modal('Pensiun?', `Umur ${Life.age(c)}. Setelah pensiun kamu tidak bisa bertarung lagi, tapi tetap bisa menikmati hidup di kota.`, [{ label: 'Belum', cls: 'ghost' }, { label: 'Pensiun', cls: 'gold', fn: () => this.retireScreen(false) }]),
      legacy: () => this.retireScreen(false, true),
      ladder: () => this.ladderScreen(),
      byon: () => L.retired ? this.ui.toast('Kamu sudah pensiun dari dunia tarung.') : this.byonScreen(true),
      profile: () => this.profileScreen(),
      save: () => { this.saveCareer(); this.ui.modal('Simpan & Backup', `Progres tersimpan di slot ${this.slot}.<br><span style="opacity:.75;font-size:.85em">Ekspor file backup supaya data aman saat game dihapus / di-update. Pulihkan lewat menu Load Data → Pulihkan.</span>`, [{ label: 'Tutup', cls: 'ghost' }, { label: 'Ekspor Backup', cls: 'gold', fn: () => this.exportBackup() }, { label: 'Menu Utama', cls: 'ghost', fn: () => this.askMenu() }]); },
      menu: () => this.askMenu(),
    });
  }

  // ======== KOTA (open world) ========
  openWorld() {
    if (!this.career) return;
    this.ui.fade(true); audio.stopMusic();
    setTimeout(() => {
      try { this.ui.clear(); this.world = new World(this); }
      catch (e) { console.error(e); this.world = null; this.ui.toast('Gagal memuat kota'); this.hub(); }
      this.ui.fade(false);
    }, 380);
  }
  closeWorld(then) {
    this.ui.fade(true);
    setTimeout(() => {
      const w = this.world; this.world = null;
      try { if (w) w.dispose(); } catch (e) { console.error(e); }
      this.ui.clearHud();
      (then || (() => this.hub()))();
      this.ui.fade(false);
    }, 380);
  }

  // ======== PENSIUN ========
  retireScreen(forced, view) {
    const c = this.career, L = Life.ensureLife(c);
    if (this.world) { this.closeWorld(() => this.retireScreen(forced, view)); return; }
    if (!view) { L.retired = true; L.retiredAge = Life.age(c); this.saveCareer(true); }
    const lg = Life.legacy(c);
    this.backFn = () => this.hub();
    audio.cheer && audio.cheer(0.5, 3);
    this.ui.screen(`<div class="screen dimfull" style="flex-direction:column;align-items:center;justify-content:center">
      <div class="panel" style="padding:1.6em 2.4em;width:70%;text-align:center">
        <div style="opacity:.7;font-weight:800">${forced ? 'UMUR ' + Life.RETIRE_MAX + ' • WAKTUNYA GANTUNG SARUNG TANGAN' : 'UPACARA PENSIUN'}</div>
        <h1 style="font-size:2.4em;font-weight:900;font-style:italic;color:#ffd24a;margin:.2em 0">${esc(lg.rank)}</h1>
        <div style="font-size:1.2em;font-weight:900">${esc(c.fighter.name)} "${esc(c.fighter.nick)}"</div>
        <div class="rew" style="margin:1em 0"><div>Rekor<b>${c.record.w}-${c.record.l}</b></div><div>KO<b>${c.record.ko}</b></div><div>Gelar<b>${c.titles.length}</b></div><div>Followers<b>${Life.fmtFollowers(L.followers)}</b></div><div>Kekayaan<b>${formatRp(lg.nw)}</b></div></div>
        <div style="opacity:.85;line-height:1.6">${c.titles.length ? icon('trophy') + ' ' + c.titles.map(esc).join(', ') + '<br>' : ''}${L.partner ? `Pasangan: ${esc(L.partner.name)} (${L.partner.stage})` : 'Hidup sendiri'}${L.children.length ? ` • Anak: ${L.children.map(k => esc(k.name)).join(', ')}` : ''}<br>Skor warisan: <b>${lg.score}</b> • Pensiun di umur ${L.retiredAge || Life.age(c)}</div>
        <div class="row" style="margin-top:1.2em;justify-content:center;gap:.8em"><button class="btn gold" data-a="ok">Lanjut Hidup di Kota ${icon('next')}</button><button class="btn ghost" data-a="exp">Ekspor Backup</button></div>
      </div></div>`, { ok: () => this.hub(), exp: () => this.exportBackup() });
  }

  // ======== BACKUP SAVE (ekspor / impor file) ========
  backupData() {
    const slots = {};
    for (let i = 1; i <= SLOTS; i++) { const s = Save.load(i); if (s) slots[i] = s; }
    return { fi27backup: 1, version: VERSION, at: Date.now(), slots, settings: this.settings };
  }
  exportBackup() {
    if (this.career && this.slot) this.saveCareer(true);
    const data = this.backupData();
    if (!Object.keys(data.slots).length) { this.ui.toast('Belum ada data untuk dibackup'); return; }
    const json = JSON.stringify(data);
    const d = new Date(), pad = n => String(n).padStart(2, '0');
    const name = `FI27_backup_${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}.json`;
    try {
      if (window.AndroidApp && window.AndroidApp.saveFile) {
        window.fi27OnSaved = (ok) => {
          if (ok === null) this.ui.toast('Ekspor dibatalkan');
          else if (ok) this.ui.modal('Backup Tersimpan ✔', `File <b>${esc(name)}</b> berhasil disimpan.<br><span style="opacity:.75;font-size:.85em">Setelah install ulang / update: Load Data → Pulihkan (Impor) → pilih file ini.</span>`, [{ label: 'OK', cls: 'gold' }]);
          else this.showBackupCode(json);
        };
        window.AndroidApp.saveFile(name, json); return;
      }
    } catch (e) { console.error(e); }
    try {
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = name;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      this.ui.toast('File backup diunduh: ' + name, 3000);
    } catch (e) { this.showBackupCode(json); }
  }
  showBackupCode(json) {
    const m = this.ui.modal('Kode Backup', `<div style="font-size:.8em;opacity:.8;margin-bottom:.4em">Salin semua teks ini dan simpan di tempat aman (catatan / chat ke diri sendiri).</div><textarea id="bkCode" readonly style="width:100%;height:9em;font-size:.7em;background:#111;color:#ddd;border-radius:.4em;padding:.5em">${esc(json)}</textarea>`, [{ label: 'Salin', cls: 'gold', fn: () => { try { navigator.clipboard.writeText(json); this.ui.toast('Tersalin!'); } catch (e) { } } }, { label: 'Tutup', cls: 'ghost' }], true);
    setTimeout(() => { const t = document.getElementById('bkCode'); if (t) t.select(); }, 100);
  }
  importBackup() {
    window.fi27OnImport = (text) => this.applyBackup(text);
    try { if (window.AndroidApp && window.AndroidApp.openFile) { window.AndroidApp.openFile(); return; } } catch (e) { console.error(e); }
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json,text/plain,*/*';
    inp.onchange = () => { const f = inp.files && inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => this.applyBackup(String(r.result)); r.readAsText(f); };
    inp.click();
  }
  pasteBackup() {
    this.ui.modal('Tempel Kode Backup', `<textarea id="bkIn" style="width:100%;height:9em;font-size:.7em;background:#111;color:#ddd;border-radius:.4em;padding:.5em" placeholder="Tempel isi file backup di sini"></textarea>`, [{ label: 'Batal', cls: 'ghost' }, { label: 'Pulihkan', cls: 'gold', fn: () => { const t = document.getElementById('bkIn'); this.applyBackup(t ? t.value : ''); } }], true);
  }
  applyBackup(text) {
    let data;
    try { data = JSON.parse(String(text || '').trim()); } catch (e) { this.ui.modal('Gagal', 'File bukan backup FI27 yang valid.', [{ label: 'OK' }]); return false; }
    // terima juga file satu slot (data karir langsung)
    if (data && data.fighter && data.record) data = { fi27backup: 1, slots: { [data.slot || 1]: data } };
    if (!data || !data.fi27backup || !data.slots) { this.ui.modal('Gagal', 'File bukan backup FI27 yang valid.', [{ label: 'OK' }]); return false; }
    const ids = Object.keys(data.slots).filter(k => data.slots[k] && data.slots[k].fighter);
    const names = ids.map(k => `Slot ${k}: <b>${esc(data.slots[k].fighter.name)}</b> (${data.slots[k].record.w}-${data.slots[k].record.l})`).join('<br>');
    this.ui.modal('Pulihkan Backup?', `${names}<br><span style="opacity:.7;font-size:.85em">Data di slot yang sama akan ditimpa.${data.at ? ' Dibuat: ' + new Date(data.at).toLocaleString('id-ID') : ''}</span>`, [
      { label: 'Batal', cls: 'ghost' },
      { label: 'Pulihkan', cls: 'gold', fn: () => {
        let n = 0;
        for (const k of ids) { const s = data.slots[k]; const slot = Math.min(SLOTS, Math.max(1, +k || 1)); if (Save.save(slot, s)) n++; }
        if (data.settings && typeof data.settings === 'object') { this.settings = Object.assign(this.settings, data.settings); saveSettings(this.settings); this.applyAudio(); }
        this.ui.toast(`${n} slot berhasil dipulihkan!`, 2600);
        this.slotSelect('load');
      } },
    ]);
    return true;
  }
  askMenu() {
    this.ui.modal('Kembali ke Menu Utama?', 'Simpan dulu progres karirmu?', [
      { label: 'Batal', cls: 'ghost' },
      { label: 'Tanpa Simpan', cls: 'ghost', fn: () => this.title() },
      { label: 'Simpan & Keluar', cls: 'gold', fn: () => { this.saveCareer(); this.title(); } },
    ]);
  }
  pursFor(idx) {
    const t = TIERS[this.career.tier];
    const k = idx / Math.max(1, t.count - 1);
    return Math.round((t.purse[0] + (t.purse[1] - t.purse[0]) * k) / 10000) * 10000;
  }

  trainScreen(onBack) {
    const c = this.career, f = c.fighter;
    if (onBack !== undefined) this.trainBack = onBack;
    const goBack = () => { const b = this.trainBack; this.trainBack = null; b ? b() : this.hub(); };
    this.backFn = goBack;
    const campCost = Math.round(300000 * Math.pow(4, c.tier));
    const cost = v => 1 + Math.max(0, Math.floor((v - 45) / 15));
    this.ui.screen(`<div class="screen dimfull" style="flex-direction:column">
      <div class="hdr"><button class="back" data-a="back">${icon('back')} Kembali</button><h1>Latihan <b>• Poin: ${c.xp}</b></h1><div class="sp"></div>
        <button class="btn gold" data-a="camp">Kamp Latihan +1 Poin (${formatRp(campCost)})</button></div>
      <div class="train">${TRAIN.map(t => {
        const v = f.stats[t.k], cst = cost(v);
        return `<div class="panel tr"><h3>${icon(t.ic)} ${t.name}</h3><div style="font-size:.78em;opacity:.65">${STAT_NAMES[t.k]} — ${t.d}</div>
          <div class="lvl">${v}</div><div class="bar"><i style="width:${v}%"></i></div>
          <button class="btn ${c.xp >= cst && v < 99 ? '' : 'dis'}" data-a="up" data-k="${t.k}">Latih (+2) • ${cst} poin</button></div>`;
      }).join('')}</div>
      <div style="text-align:center;padding:0 0 1em;opacity:.6;font-size:.8em">Dapatkan poin latihan dengan menang bertarung. Uang: ${formatRp(c.money)}</div></div>`, {
      back: goBack,
      up: (x) => {
        const v = f.stats[x.k], cst = cost(v);
        if (c.xp < cst || v >= 99) return;
        c.xp -= cst; f.stats[x.k] = Math.min(99, v + 2);
        audio.confirm(); this.trainScreen();
      },
      camp: () => {
        if (c.money < campCost) { this.ui.toast('Uang tidak cukup!'); return; }
        c.money -= campCost; c.xp += 1; audio.confirm(); this.trainScreen();
      },
    });
  }

  ladderScreen() {
    const c = this.career, t = TIERS[c.tier];
    this.backFn = () => this.hub();
    const next = this.nextOpponent();
    const rows = [...c.ladder].reverse().map(o => {
      const cc = countryById(o.country);
      return `<div class="li ${o.result === 'W' ? 'done' : ''} ${o === next ? 'me' : ''}"><div class="r">${o.champion ? icon('belt') : '#' + o.rank}</div>
        <div class="n">${flag(cc.id)} ${esc(o.name)} <small>"${esc(o.nick)}" • ${esc(styleById(o.style).name)} • Rekor ${o.record.w}-${o.record.l}</small></div>
        <div style="font-weight:900;width:4em;text-align:center">${overall(o.stats)}</div>
        <div class="st ${o.result === 'W' ? 'w' : o.result === 'L' ? 'l' : ''}">${o.result === 'W' ? 'MENANG' : o.result === 'L' ? 'KALAH' : o === next ? 'BERIKUTNYA' : '—'}</div></div>`;
    }).join('');
    this.ui.screen(`<div class="screen dimfull" style="flex-direction:column">
      <div class="hdr"><button class="back" data-a="back">${icon('back')} Kembali</button><h1>${esc(t.name)} <b>• Peringkat</b></h1></div>
      <div style="padding:0 1.6em .6em;opacity:.75">${esc(t.desc)} Gelar: <b>${esc(t.title)}</b></div>
      <div class="list">${rows}</div></div>`, { back: () => this.hub() });
  }

  profileScreen() {
    const c = this.career, f = c.fighter;
    this.backFn = () => this.hub();
    const hist = c.history.slice(-30).reverse().map(h => `<div class="li"><div class="r" style="font-size:.8em">M${h.week}</div><div class="n">${esc(h.opp)} <small>${esc(h.tier)}</small></div><div class="st ${h.win ? 'w' : 'l'}">${h.win ? 'MENANG' : 'KALAH'} • ${esc(h.method)}</div></div>`).join('') || '<div style="opacity:.6;padding:1em">Belum ada pertarungan.</div>';
    this.ui.screen(`<div class="screen dimfull" style="flex-direction:column">
      <div class="hdr"><button class="back" data-a="back">${icon('back')} Kembali</button><h1>Profil <b>• ${esc(f.name)}</b></h1></div>
      <div style="display:flex;gap:1.2em;padding:0 1.6em 1em;flex:1;min-height:0">
        <div class="panel" style="width:40%;padding:1em 1.2em">
          <div style="font-weight:900;font-style:italic;margin-bottom:.5em">ATRIBUT • OVR ${overall(f.stats)}</div>
          ${Object.keys(STAT_NAMES).map(k => `<div style="margin-bottom:.5em"><div class="statl"><span>${STAT_NAMES[k]}</span><span>${f.stats[k]}</span></div><div class="bar"><i style="width:${f.stats[k]}%"></i></div></div>`).join('')}
          <div style="font-size:.85em;opacity:.8;margin-top:.6em;line-height:1.6">${flag(f.country)} ${countryById(f.country).name} • ${f.app.height} cm • ${f.app.weight} kg<br>Gelar: ${c.titles.length ? c.titles.map(esc).join(', ') : '-'}<br>Total pendapatan: ${formatRp(c.earned || 0)}</div>
        </div>
        <div class="list" style="padding:0">${hist}</div>
      </div></div>`, { back: () => this.hub() });
  }

  // ======== NYALI COMBAT (BYON-style) ========
  byonScreen(fromCareer) {
    this.backFn = () => fromCareer ? this.hub() : this.title();
    const c = this.career;
    const tier = fromCareer ? c.tier : 4;
    this.menu.setVenue('showbiz');
    audio.startMusic('showbiz');
    const cards = BYON_EVENTS.map(e => {
      const lock = fromCareer && tier < e.minTier;
      return `<div class="panel evt neon ${lock ? 'lock' : ''}" data-a="go" data-id="${e.id}">
        <h3>${icon('fire')} ${esc(e.name)}</h3><div style="font-size:.85em;opacity:.8">${esc(e.desc)}</div>
        <div><span class="pill">Lawan OVR ±${e.rating}</span>${fromCareer ? `<span class="pill">+${e.fame} Popularitas</span>` : ''}</div>
        <div class="pr">${lock ? icon('lock') + ' Terbuka di kelas ' + TIERS[e.minTier].short : (fromCareer ? 'Bayaran ' + formatRp(e.purse) : 'Main sekarang ' + icon('next'))}</div></div>`;
    }).join('');
    this.ui.screen(`<div class="screen dimfull" style="flex-direction:column;background:linear-gradient(160deg,rgba(30,5,50,.92),rgba(5,2,12,.92))">
      <div class="hdr"><button class="back" data-a="back">${icon('back')} Kembali</button><h1 style="color:#ff6af0">Nyali <b style="color:#00d4ff">Combat</b></h1><div class="sp"></div><div style="opacity:.7;font-size:.85em;max-width:40%;text-align:right">Tarung showbiz ala BYON: bawa nyalimu, penonton penuh, lampu neon!</div></div>
      <div class="grid2">${cards}</div></div>`, {
      back: () => fromCareer ? this.hub() : this.title(),
      go: (x) => {
        const e = BYON_EVENTS.find(b => b.id === x.id);
        this.startByon(e, fromCareer);
      },
    });
  }
  startByon(e, fromCareer) {
    let player;
    if (fromCareer) player = this.careerFighterData();
    else {
      const last = Save.last(); const s = last ? Save.load(last) : null;
      player = s ? { ...s.fighter, record: s.record } : { ...this.defaultFighter(), stats: makeStats('silat', 70), record: { w: 0, l: 0, ko: 0 } };
    }
    const opp = generateOpponent(e.minTier >= 3 ? pick(['US', 'BR', 'TH', 'RU', 'JP']) : 'ID', e.rating + (fromCareer ? 0 : Math.round(overall(player.stats) - e.rating) * 0.5), { gender: player.app && player.app.gender });
    if (e.id === 'b2') { opp.nick = 'Seleb Viral'; opp.style = 'mma'; }
    if (e.id === 'b3') { opp.nick = 'Raja Jalanan'; opp.style = 'mma'; }
    const cfg = {
      player, opponent: opp, venue: 'showbiz', rounds: 3, roundTime: Math.min(this.settings.roundTime, 90), crowd: 0.95,
      difficulty: this.settings.difficulty, eventName: `NYALI COMBAT • ${e.name.toUpperCase()}`, trash: pick(BYON_CHATS),
      announce: `Nyali Combat! ${e.name}!`,
      title: e.id === 'b5' || e.id === 'b4' ? `Sabuk ${e.name}` : null,
      onEnd: (res) => {
        if (fromCareer) {
          const c = this.career;
          const pay = res.win ? e.purse : Math.round(e.purse * 0.4);
          const fame = res.win ? e.fame : Math.round(e.fame / 3);
          this.applyResult(res, { opp: opp.name, tier: 'Nyali Combat', pay, fame, xp: res.win ? 2 : 1 });
          return { pay, fame, xp: res.win ? 2 : 1 };
        }
        return null;
      },
      after: () => fromCareer ? this.hub() : this.byonScreen(false),
      ...(fromCareer ? this.partnerCfg() : {}),
    };
    this.preFight(cfg, fromCareer);
  }

  partnerCfg() {
    const c = this.career; if (!c) return {};
    const p = Life.ensureLife(c).partner; if (!p) return {};
    return { partner: { ...p.app, shirt: p.app.gender === 'f' ? '#e0115f' : '#1d2a44' }, partnerName: p.name };
  }
  careerFighterData() {
    const c = this.career;
    return { ...c.fighter, record: { w: c.record.w, l: c.record.l, ko: c.record.ko } };
  }

  // ======== TARUNG CEPAT ========
  quickScreen() {
    this.backFn = () => this.title();
    const q = this.quick = this.quick || { venue: 'pro', diff: this.settings.difficulty, rounds: 3, who: Save.last() ? 'save' : 'random', oppStyle: 'acak' };
    const venues = [['tarkam', 'Lapangan Tarkam'], ['gor', 'GOR Kota'], ['pro', 'Arena Pro'], ['intl', 'Arena Asia'], ['world', 'Stadion Dunia'], ['showbiz', 'Panggung Nyali Combat']];
    const sel = (key, label, val) => `<div class="opt"><label>${label}</label><div class="sel3"><button class="arr" data-a="step" data-k="${key}" data-d="-1">${icon('back')}</button><div class="v">${val}</div><button class="arr" data-a="step" data-k="${key}" data-d="1">${icon('next')}</button></div></div>`;
    this.ui.screen(`<div class="screen dimfull" style="flex-direction:column">
      <div class="hdr"><button class="back" data-a="back">${icon('back')} Kembali</button><h1>Tarung <b>Cepat</b></h1></div>
      <div class="panel" style="margin:0 auto;width:60%;padding:1em 1.6em">
        ${sel('venue', 'Arena', venues.find(v => v[0] === q.venue)[1])}
        ${sel('diff', 'Kesulitan', ['Mudah', 'Normal', 'Sulit'][q.diff])}
        ${sel('rounds', 'Jumlah Ronde', q.rounds)}
        ${sel('who', 'Petarungmu', q.who === 'save' ? 'Dari save terakhir' : 'Acak')}
        ${sel('oppStyle', 'Gaya Lawan', q.oppStyle === 'acak' ? 'Acak' : styleById(q.oppStyle).name)}
        <div style="display:flex;justify-content:flex-end;margin-top:1em"><button class="btn gold" data-a="go">TARUNG ${icon('next')}</button></div>
      </div></div>`, {
      back: () => this.title(),
      step: (x) => {
        const dir = +x.d;
        const cyc = (arr, cur) => arr[(arr.indexOf(cur) + dir + arr.length) % arr.length];
        if (x.k === 'venue') q.venue = cyc(venues.map(v => v[0]), q.venue);
        if (x.k === 'diff') q.diff = cyc([0, 1, 2], q.diff);
        if (x.k === 'rounds') q.rounds = cyc([1, 2, 3, 4, 5], q.rounds);
        if (x.k === 'who') q.who = cyc(Save.last() ? ['save', 'random'] : ['random'], q.who);
        if (x.k === 'oppStyle') q.oppStyle = cyc(['acak', ...STYLES.map(s => s.id)], q.oppStyle);
        this.quickScreen();
      },
      go: () => {
        let player;
        const last = Save.last(); const s = last && q.who === 'save' ? Save.load(last) : null;
        if (s) player = { ...s.fighter, record: s.record };
        else { const st = pick(STYLES).id; const cid = 'ID'; player = { name: generateOpponent(cid, 50).name, nick: 'Penantang', country: cid, style: st, app: randomAppearance(cid), stats: makeStats(st, 62), record: { w: 0, l: 0, ko: 0 } }; }
        const rating = [45, 62, 80][q.diff];
        const oppC = q.venue === 'world' || q.venue === 'intl' ? pick(['TH', 'JP', 'US', 'BR', 'PH', 'RU']) : 'ID';
        const opp = generateOpponent(oppC, rating, { gender: player.app && player.app.gender, ...(q.oppStyle !== 'acak' ? { style: q.oppStyle } : {}) });
        this.startFight({ player, opponent: opp, venue: q.venue, rounds: q.rounds, roundTime: this.settings.roundTime, crowd: q.venue === 'tarkam' ? 0.5 : 0.8, difficulty: q.diff, after: () => this.quickScreen() });
      },
    });
  }

  // ======== PERTARUNGAN KARIR ========
  startCareerFight(opp, purse) {
    const c = this.career, t = TIERS[c.tier];
    const cfg = {
      player: this.careerFighterData(), opponent: opp, venue: t.venue, rounds: t.rounds, roundTime: this.settings.roundTime,
      crowd: t.crowd, difficulty: this.settings.difficulty,
      eventName: `${t.name.toUpperCase()}${opp.champion ? ' • PERTARUNGAN GELAR' : ''}`,
      title: opp.champion ? t.title : null,
      announce: opp.champion ? 'Pertarungan perebutan gelar!' : '',
      onEnd: (res) => this.careerResult(res, opp, purse),
      after: () => this.hub(),
      ...this.partnerCfg(),
    };
    this.preFight(cfg, true);
  }

  applyResult(res, info) {
    const c = this.career;
    const ko = res.method !== 'Keputusan';
    if (res.win) { c.record.w++; if (ko) c.record.ko++; } else c.record.l++;
    c.money += info.pay; c.earned = (c.earned || 0) + info.pay;
    c.fame = Math.max(0, c.fame + info.fame);
    c.xp += info.xp + (res.win && ko ? 1 : 0);
    c.history.push({ week: c.week, opp: info.opp, tier: info.tier, win: res.win, method: res.method === 'Keputusan' ? 'Angka' : res.method });
    if (c.history.length > 80) c.history.shift();
    c.week++;
    c.fighter.record = { ...c.record };
    // waktu kehidupan berjalan: 1 pertandingan = 1 musim
    const L = Life.ensureLife(c);
    const fol = Life.fightFollowers(c, res.win, ko, c.tier, !!info.champ);
    if (L.owned.includes('gympri')) c.xp += 1;
    const ev = Life.advance(c, Life.WEEKS_PER_FIGHT);
    this.lifeEvents = [`+${Life.fmtFollowers(fol)} followers FI-Gram`, ...ev];
  }

  careerResult(res, opp, purse) {
    const c = this.career, t = TIERS[c.tier];
    const pay = res.win ? purse : Math.round(purse * 0.3);
    const fame = res.win ? 4 + c.tier * 4 + (opp.champion ? 10 : 0) : -2;
    const xp = res.win ? 2 : 1;
    this.applyResult(res, { opp: opp.name, tier: t.short, pay, fame, xp, champ: opp.champion });
    opp.result = res.win ? 'W' : 'L';
    if (res.win) { opp.record.l++; } else { opp.record.w++; }
    // naik kelas
    if (!this.nextOpponent()) {
      c.titles.push(t.title);
      if (c.tier < TIERS.length - 1) {
        c.tier++; c.ladder = buildLadder(c.tier, c.fighter.country, c.fighter.app.gender);
        this.pendingPromo = { title: t.title, next: TIERS[c.tier] };
      } else {
        c.legend = (c.legend || 0) + 1;
        c.ladder = buildLadder(c.tier, c.fighter.country, c.fighter.app.gender);
        this.pendingPromo = { title: t.title, legend: true };
      }
    }
    this.saveCareer(true);
    return { pay, fame, xp: xp + (res.win && res.method !== 'Keputusan' ? 1 : 0) };
  }

  // ======== PRA-TANDING: konferensi pers -> timbang badan -> tarung ========
  preFight(cfg, career) {
    const mode = this.settings.cutscene || 'full';
    if (mode !== 'full') { this.startFight(cfg); return; }
    this.runCutscene(PressConference, cfg, (fx) => {
      if (fx && fx.aiAggro) cfg.aiAggro = true;
      if (fx && career && this.career) {
        this.career.fame += fx.fame || 0; this.career.xp += fx.xp || 0;
        if (fx.followers) { Life.ensureLife(this.career).followers += fx.followers; }
        if (fx.fame || fx.xp) this.ui.toast(`Konferensi pers: ${fx.fame ? '+' + fx.fame + ' popularitas' : ''}${fx.xp ? ' +' + fx.xp + ' poin latihan' : ''}${fx.followers ? ' +' + Life.fmtFollowers(fx.followers) + ' followers' : ''}`, 2600);
      }
      this.runCutscene(WeighIn, cfg, () => this.startFight(cfg));
    });
  }
  runCutscene(Cls, cfg, next) {
    this.ui.fade(true);
    audio.stopMusic();
    setTimeout(() => {
      try {
        this.ui.clear(); this.backFn = null;
        const old = this.cut;
        this.cut = new Cls(this, cfg, (fx) => {
          this.ui.fade(true);
          setTimeout(() => {
            const c = this.cut; this.cut = null;
            try { if (c) c.dispose(); } catch (e) { console.error(e); }
            next(fx);
          }, 380);
        });
        if (old) old.dispose();
      } catch (e) { console.error(e); this.cut = null; next({}); return; }
      this.ui.fade(false);
    }, 380);
  }

  startFight(cfg) {
    this.ui.fade(true);
    audio.stopMusic();
    setTimeout(() => {
      try {
        this.fightCfg = cfg;
        this.ui.clear();
        const f = new Fight(this, cfg);
        this.fight = f; this.paused = false;
        this.ui.buildHud(f);
        this.controls.build(f);
        this.backFn = null;
        f.start();
      } catch (e) { console.error(e); this.ui.toast('Gagal memuat arena'); this.fight = null; cfg.after(); }
      this.ui.fade(false);
    }, 380);
  }

  pause(showStats) {
    const f = this.fight;
    if (!f || this.paused || f.phase === 'end' || f.phase === 'verdict' || f.phase === 'belt') return;
    this.paused = true;
    const t = Math.max(0, f.clock);
    const head = `<div class="pinfo">${icon('clock')} Ronde ${f.round}/${f.rounds} • ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')} tersisa</div>`;
    const stats = `<div class="pstats"><div>${statsTable(f)}</div><div><div class="logh">${icon('list')} LOG PERTANDINGAN</div>${logList(f, 12)}</div></div>`;
    const help = `<span style="font-size:.85em;opacity:.7">Joystick = gerak • JAB 2x = straight • BLOK tahan • SPESIAL saat bar penuh</span>`;
    this.ui.modal(showStats ? `${icon('stats')} Statistik Sementara` : `${icon('pause')} Jeda`, head + (showStats ? stats : help + stats), [
      { label: `${icon('play')} Lanjut`, cls: 'gold', fn: () => this.resume() },
      { label: `${icon('gear')} Pengaturan`, cls: 'ghost', fn: () => { this.paused = true; this.inFightSettings(); } },
      { label: `${icon('hand')} Menyerah`, cls: 'ghost', fn: () => { this.paused = false; this.fight.endFight(this.fight.ai, 'TKO'); } },
    ], true);
  }
  resume() { this.paused = false; this.ui.closeModal(); }
  inFightSettings() {
    this.settingsScreen(() => { this.ui.clear(); this.paused = false; this.pause(); }, true);
  }

  onFightEnd(result) {
    const cfg = this.fightCfg;
    let rewards = null;
    try { if (cfg.onEnd) rewards = cfg.onEnd(result); } catch (e) { console.error(e); }
    const f = this.fight;
    this.ui.fade(true);
    setTimeout(() => {
      if (f) { f.dispose(); }
      this.fight = null; this.ui.clearHud(); this.ui.bannerEl.innerHTML = '';
      this.menu.setView('hub');
      this.menu.setFighter(cfg.player);
      this.menu.setVenue(cfg.venue);
      audio.setCrowd(0.25, 0.1); audio.startMusic(cfg.venue === 'showbiz' ? 'showbiz' : 'menu');
      this.resultScreen(result, cfg, rewards);
      this.ui.fade(false);
    }, 400);
  }

  resultScreen(r, cfg, rewards) {
    const p = r.pStats, a = r.aStats;
    const acc = s => s.thrown ? Math.round(s.landed / s.thrown * 100) : 0;
    const row = (l, x, y) => `<tr><td>${x}</td><td>${l}</td><td>${y}</td></tr>`;
    const method = r.method === 'Keputusan' ? `KEPUTUSAN JURI (${(r.cards || []).join(', ')})` : `${r.method} • RONDE ${r.round} • ${Math.floor(r.time / 60)}:${String(Math.floor(r.time % 60)).padStart(2, '0')}`;
    const next = () => {
      if (this.pendingPromo) {
        const pr = this.pendingPromo; this.pendingPromo = null;
        audio.cheer(1, 3); audio.bell(3);
        if (pr.legend) this.ui.modal(icon('trophy') + ' LEGENDA DUNIA!', `Kamu adalah <b>${esc(pr.title)}</b>! Namamu tercatat sebagai legenda FI27. Pertahankan gelarmu melawan penantang baru!`, [{ label: 'Lanjut', cls: 'gold', fn: () => cfg.after() }]);
        else this.ui.modal(icon('trophy') + ' JUARA! NAIK KELAS!', `Selamat! Kamu meraih gelar <b>${esc(pr.title)}</b>.<br>Sekarang kamu naik ke <b>${esc(pr.next.name)}</b>.<br><span style="opacity:.7">${esc(pr.next.desc)}</span>`, [{ label: 'Ayo!', cls: 'gold', fn: () => cfg.after() }]);
      } else cfg.after();
    };
    this.backFn = next;
    this.ui.screen(`<div class="screen dimfull"><div class="panel res">
      <h1 class="${r.win ? 'w' : 'l'}">${r.win ? 'MENANG!' : 'KALAH'}</h1>
      <div class="m">${esc(method)}</div>
      <table>
        <tr><td>${esc(cfg.player.name)}</td><td></td><td>${esc(cfg.opponent.name)}</td></tr>
        ${row('Pukulan Masuk', p.landed, a.landed)}${row('Total Serangan', p.thrown, a.thrown)}${row('Akurasi', acc(p) + '%', acc(a) + '%')}${row('Total Damage', Math.round(p.dmg), Math.round(a.dmg))}${row('Knockdown', p.kd, a.kd)}
      </table>
      ${rewards ? `<div class="rew"><div>Bayaran<b>${formatRp(rewards.pay)}</b></div><div>Poin Latihan<b>+${rewards.xp}</b></div><div>Popularitas<b>${rewards.fame >= 0 ? '+' : ''}${rewards.fame}</b></div></div><div style="font-size:.8em;opacity:.6;margin-bottom:.8em">${icon('check')} Progres karir tersimpan otomatis (slot ${this.slot})</div>` : ''}
      <button class="btn gold" data-a="next">Lanjut ${icon('next')}</button>
    </div></div>`, { next });
  }

  // ======== PENGATURAN ========
  settingsScreen(onBack, inFight) {
    const s = this.settings;
    this.backFn = () => { saveSettings(s); onBack(); };
    const pct = v => Math.round(v * 100) + '%';
    const sel = (key, label, val) => `<div class="opt"><label>${label}</label><div class="sel3"><button class="arr" data-a="step" data-k="${key}" data-d="-1">${icon('back')}</button><div class="v">${val}</div><button class="arr" data-a="step" data-k="${key}" data-d="1">${icon('next')}</button></div></div>`;
    const onoff = v => v ? 'AKTIF' : 'MATI';
    const qn = { auto: 'Otomatis', low: 'Rendah (ringan)', medium: 'Sedang', high: 'Tinggi' };
    const rn = { auto: 'Otomatis (HD)', '720p': '720p HD', '1080p': '1080p Full HD', '1440p': '1440p 2K' };
    const cn = { full: 'Lengkap (Pers + Timbang + Walk-in)', short: 'Walk-in saja', off: 'Mati (langsung tarung)' };
    this.ui.screen(`<div class="screen dimfull" style="flex-direction:column">
      <div class="hdr"><button class="back" data-a="back">${icon('back')} Kembali</button><h1>Penga<b>turan</b></h1></div>
      <div class="panel opts" style="margin:0 auto 1em;width:70%;flex:1">
        ${sel('master', 'Volume Utama', pct(s.master))}${sel('crowd', 'Suara Penonton', pct(s.crowd))}${sel('sfx', 'Efek Suara', pct(s.sfx))}${sel('music', 'Musik', pct(s.music))}
        ${sel('voice', 'Suara Robot Wasit (TTS)', onoff(s.voice))}${sel('commentary', 'Teks Komentator', onoff(s.commentary === true))}${sel('shake', 'Guncangan Kamera', onoff(s.shake))}${sel('vibrate', 'Getar HP', onoff(s.vibrate))}
        ${sel('quality', 'Grafis', qn[s.quality])}${sel('res', 'Resolusi Render', rn[s.res || 'auto'])}${sel('aspect', 'Layar', s.aspect === '169' ? '16:9' : 'Penuh')}
        ${sel('cutscene', 'Animasi Pra-Tanding', cn[s.cutscene || 'full'])}
        ${sel('roundTime', 'Durasi Ronde', s.roundTime + ' detik')}${sel('difficulty', 'Kesulitan AI', ['Mudah', 'Normal', 'Sulit'][s.difficulty])}
      </div></div>`, {
      back: () => this.backFn(),
      step: (x) => {
        const d = +x.d, k = x.k;
        const cyc = (arr, cur) => arr[(arr.indexOf(cur) + d + arr.length) % arr.length];
        if (['master', 'crowd', 'sfx', 'music'].includes(k)) s[k] = clamp(Math.round((s[k] + d * 0.1) * 10) / 10, 0, 1);
        if (['voice', 'shake', 'vibrate'].includes(k)) s[k] = !s[k];
        if (k === 'commentary') s.commentary = s.commentary !== true;
        if (k === 'quality') { s.quality = cyc(['auto', 'low', 'medium', 'high'], s.quality); this.applyGfxSetting(); clearMatCache(); this.ui.toast('Grafis berlaku di arena berikutnya'); this.resize(); }
        if (k === 'res') { s.res = cyc(['auto', '720p', '1080p', '1440p'], s.res || 'auto'); this.applyGfxSetting(); this.dynScale = 1; this.resize(); }
        if (k === 'cutscene') s.cutscene = cyc(['full', 'short', 'off'], s.cutscene || 'full');
        if (k === 'aspect') { s.aspect = s.aspect === '169' ? 'full' : '169'; this.resize(); }
        if (k === 'roundTime') s.roundTime = cyc([60, 90, 120, 180], s.roundTime);
        if (k === 'difficulty') s.difficulty = cyc([0, 1, 2], s.difficulty);
        this.applyAudio(); saveSettings(s);
        if (k === 'sfx' || k === 'master') audio.punch(0.5);
        if (k === 'crowd') audio.cheer(0.6, 1.2);
        this.settingsScreen(onBack, inFight);
      },
    });
  }

  creditsScreen() {
    this.backFn = () => this.title();
    this.ui.screen(`<div class="screen dimfull" style="flex-direction:column">
      <div class="hdr"><button class="back" data-a="back">${icon('back')} Kembali</button><h1>Cara Main <b>& Kredit</b></h1></div>
      <div style="display:flex;gap:1.2em;padding:0 1.6em 1.2em;flex:1;min-height:0">
        <div class="panel opts" style="flex:1;line-height:1.7;font-size:.92em">
          <b>KONTROL LAYAR SENTUH</b><br>
          ${icon('walk')} Joystick (muncul di mana jari menyentuh sisi kiri): kanan = maju, kiri = mundur, atas/bawah = memutar<br>
          ${icon('fist')} JAB: pukulan cepat (tekan 2x = straight)<br>
          ${icon('burst')} HOOK: pukulan keras dari samping<br>
          ${icon('kick')} TENDANG / UPPER: serangan terkuat (gaya Tinju = uppercut)<br>
          ${icon('shield')} BLOK: tahan untuk bertahan<br>
          ${icon('dodge')} HINDAR: langkah cepat menghindari serangan<br>
          ${icon('bolt')} SPESIAL: kombo 4 serangan saat bar pink penuh<br>
          ${icon('stats')} Tombol statistik: lihat statistik & log pertandingan sementara<br>
          Saat jatuh (knockdown): <b>ketuk tombol cepat</b> agar bangkit sebelum hitungan 10!<br><br>
          <b>ANTAR RONDE</b>: petarung duduk di sudut, dipijat pelatih. Pilih taktik ronde berikutnya (Normal / Menyerang / Bertahan).<br><br>
          <b>KEYBOARD</b>: WASD gerak • J jab • K hook • L tendang • I/Shift blok • Spasi hindar • U spesial • Esc jeda<br><br>
          <b>KARIR</b>: Tarkam, Semi Pro, Profesional Nasional, Antar Negara (Asia), lalu Kejuaraan Dunia. Sebelum tanding ada konferensi pers & timbang badan; juara mengangkat sabuk di atas ring. Kalahkan juara di tiap kelas. Data tersimpan otomatis setelah bertarung dan bisa disimpan manual dari menu karir.
        </div>
        <div class="panel" style="width:36%;padding:1.4em;text-align:center;display:flex;flex-direction:column;justify-content:center">
          <div class="title-logo" style="font-size:.5em"><span class="fi">FI</span><span class="n">27</span></div>
          <div style="font-weight:900;letter-spacing:.2em;margin-top:.5em">FIGHTER INDONESIA 27</div>
          <div style="margin-top:1em;opacity:.8">Dibuat oleh</div>
          <div style="font-size:1.5em;font-weight:900;font-style:italic;color:#ffd24a">Oscar Mandala</div>
          <div style="margin-top:1em;font-size:.8em;opacity:.6">Versi ${VERSION}<br>Game offline • Three.js WebGL • Render HD 720p/1080p<br>Model karakter &amp; rambut: Universal Base Characters oleh Quaternius (CC0)<br>Suara &amp; musik dibuat secara prosedural</div>
        </div>
      </div></div>`, { back: () => this.title() });
  }
}

// ===== boot =====
async function boot() {
  const bar = document.getElementById('bootbar');
  if (bar) bar.style.width = '35%';
  try {
    await Promise.race([loadModels('models/'), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout model')), 25000))]);
  } catch (e) { console.warn('Model 3D gagal dimuat, pakai model prosedural', e); }
  if (bar) bar.style.width = '80%';
  try {
    const game = new Game();
    window.FI27 = game;
    window.FI27dbg = { buildFighter, Animator, THREE, POSES };
    game.start();
  } catch (e) {
    console.error(e);
    const b = document.getElementById('boot');
    if (b) b.insertAdjacentHTML('beforeend', `<div style="margin-top:20px;color:#f66;max-width:80%;text-align:center">Gagal memulai: ${String(e.message || e)}<br>Pastikan WebGL aktif.</div>`);
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
