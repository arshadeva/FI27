// Logika pertarungan FI27
import * as THREE from 'three';
import { buildFighter, Animator } from './fighter.js';
import { buildArena } from './arena.js';
import { audio } from './audio.js';
import { styleById, clamp, rand, overall } from './data.js';

const ATK = {
  jab: { dur: 0.34, a0: 0.3, a1: 0.55, dmg: 4.5, stam: 3.5, reach: 1.38, stun: 0.24, zone: 'head', pow: 0.3, sp: 6 },
  cross: { dur: 0.44, a0: 0.38, a1: 0.62, dmg: 7.5, stam: 6, reach: 1.42, stun: 0.3, zone: 'head', pow: 0.55, sp: 9 },
  hook: { dur: 0.56, a0: 0.4, a1: 0.66, dmg: 11, stam: 9, reach: 1.2, stun: 0.38, zone: 'head', pow: 0.8, sp: 12 },
  upper: { dur: 0.58, a0: 0.42, a1: 0.66, dmg: 12, stam: 9.5, reach: 1.1, stun: 0.4, zone: 'head', pow: 0.85, sp: 12 },
  kick: { dur: 0.72, a0: 0.42, a1: 0.66, dmg: 13, stam: 12, reach: 1.75, stun: 0.42, zone: 'body', pow: 0.9, sp: 13 },
};

class Combatant {
  constructor(fight, data, isPlayer, color) {
    this.fight = fight; this.data = data; this.isPlayer = isPlayer;
    const st = styleById(data.style);
    this.style = st;
    const s = data.stats;
    this.s = s;
    const { root, J } = buildFighter(data.app, { barefoot: st.barefoot });
    this.root = root; this.J = J;
    this.anim = new Animator(J, 'guard');
    this.pos = new THREE.Vector3();
    this.yaw = 0;
    this.maxHp = 100 + s.chin * 0.6;
    this.hp = this.maxHp;
    this.stam = 100; this.sp = 0;
    this.state = 'idle'; this.stateT = 0;
    this.atk = null; this.queue = null;
    this.blocking = false; this.inv = 0;
    this.knockdowns = 0; this.kdRound = 0;
    this.stats = { thrown: 0, landed: 0, dmg: 0, kd: 0, roundDmg: [0, 0, 0, 0, 0] };
    this.combo = 0; this.comboT = 0;
    this.moveIn = { f: 0, s: 0 };
    this.lastAtkName = ''; this.lastAtkTime = 0;
    this.speedMul = 1.28 - s.speed / 100 * 0.5;
  }
  get opp() { return this.isPlayer ? this.fight.ai : this.fight.player; }
  get canAct() { return this.state === 'idle' || this.state === 'block'; }

  attack(name) {
    if (!this.canAct || this.fight.phase !== 'fight') { if (this.state === 'attack' && this.atk && this.atk.t > this.atk.dur * 0.55) this.queue = name; return; }
    if (name === 'kick' && !this.style.kick) name = 'upper';
    // kombinasi otomatis
    const now = this.fight.time;
    if (name === 'jab' && this.lastAtkName === 'jab' && now - this.lastAtkTime < 0.55) name = 'cross';
    const A = ATK[name];
    if (this.stam < A.stam * 0.6) { if (this.isPlayer) this.fight.ui.toast('Stamina habis!'); return; }
    this.state = 'attack'; this.blocking = false;
    const dur = A.dur * this.speedMul * (this.stam < 25 ? 1.2 : 1);
    this.atk = { name, A, t: 0, dur, hit: false, sfx: false, mul: 1 };
    this.anim.setBase('guard');
    this.anim.play(name, dur);
    this.stam -= A.stam;
    this.stats.thrown++;
    this.lastAtkName = name; this.lastAtkTime = now;
  }
  special() {
    if (!this.canAct || this.sp < 100 || this.fight.phase !== 'fight') return;
    this.sp = 0;
    this.specialSeq = this.style.kick ? ['jab', 'cross', 'hook', 'kick'] : ['jab', 'cross', 'hook', 'upper'];
    this.specialIdx = 0;
    audio.special();
    if (this.isPlayer) this.fight.ui.banner('SPESIAL!', '', 'gold', 700);
    this._nextSpecial();
  }
  _nextSpecial() {
    const name = this.specialSeq[this.specialIdx++];
    const A = ATK[name];
    const dur = A.dur * 0.8;
    this.state = 'attack';
    this.atk = { name, A, t: 0, dur, hit: false, sfx: false, mul: 1.45, special: true };
    this.anim.play(name, dur);
    this.stats.thrown++;
  }
  block(on) {
    if (on && this.canAct && this.fight.phase === 'fight') { this.state = 'block'; this.blocking = true; this.anim.setBase('block'); }
    else if (!on && this.state === 'block') { this.state = 'idle'; this.blocking = false; this.anim.setBase('guard'); }
  }
  dodge() {
    if (!this.canAct || this.stam < 8 || this.fight.phase !== 'fight') return;
    this.state = 'dodge'; this.stateT = 0; this.inv = 0.32; this.blocking = false;
    this.stam -= 8;
    this.anim.setBase('guard');
    this.anim.play('dodge', 0.42);
    // langkah mundur/samping
    const away = this.pos.clone().sub(this.opp.pos).setY(0).normalize();
    const side = new THREE.Vector3(-away.z, 0, away.x).multiplyScalar(this.moveIn.s || (Math.random() < 0.5 ? -0.6 : 0.6));
    this.dodgeVel = away.multiplyScalar(3.2).add(side.multiplyScalar(2.5));
    audio.whoosh(0.2);
  }

  takeHit(att, A, mul, counter) {
    const f = this.fight;
    const facingOk = true;
    if (this.inv > 0) return 'miss';
    const s = att.s, d = this.s;
    let dmg = A.dmg * (0.6 + s.power / 100 * 0.8) * (1.25 - d.chin / 100 * 0.45) * (att.stam < 20 ? 0.65 : 1) * mul * rand(0.88, 1.12);
    if (counter) dmg *= 1.3;
    const crit = Math.random() < s.technique / 100 * 0.12;
    if (crit) dmg *= 1.5;
    let blocked = this.blocking && facingOk;
    if (blocked && A.zone === 'body' && Math.random() < 0.35) blocked = false; // tendangan bisa tembus
    if (blocked) {
      dmg *= 0.12 * (1.2 - d.defense / 100 * 0.5);
      this.stam -= A.dmg * 0.9;
      if (this.stam <= 0) { this.stam = 0; this.block(false); this.state = 'hit'; this.stateT = 0; this.stunT = 0.6; f.ui.toast(this.isPlayer ? 'Guard-mu jebol!' : 'Guard lawan jebol!'); }
      this.anim.play('blockHit', 0.25);
      audio.punch(A.pow, true);
      this.hp -= dmg;
      att.sp = Math.min(100, att.sp + 2);
      f.fx.spark(this.hitPoint(A), 0.6, true);
      return 'block';
    }
    this.hp -= dmg;
    this.stats.taken = (this.stats.taken || 0) + dmg;
    att.stats.landed++; att.stats.dmg += dmg; att.stats.roundDmg[f.round] += dmg;
    att.sp = Math.min(100, att.sp + A.sp * (att.atk && att.atk.special ? 0 : 1));
    this.sp = Math.min(100, this.sp + 3);
    this.stam = Math.max(0, this.stam - dmg * 0.3);
    att.combo++; att.comboT = 1.0;
    if (att.combo >= 3) f.ui.combo(att.isPlayer, att.combo);
    // interupsi
    if (this.state === 'attack' && !this.atk?.special) this.atk = null;
    this.state = 'hit'; this.stateT = 0; this.stunT = A.stun * (crit ? 1.4 : 1);
    this.blocking = false; this.anim.setBase('guard');
    this.anim.play(A.zone === 'body' ? 'hitBody' : 'hitHead', 0.36);
    this.knock = this.pos.clone().sub(att.pos).setY(0).normalize().multiplyScalar(0.8 + A.pow * 1.2);
    audio.punch(A.pow * (crit ? 1.3 : 1) * mul, false);
    const big = A.pow > 0.7 || crit || mul > 1.2;
    f.fx.spark(this.hitPoint(A), big ? 1.3 : 0.8, false);
    if (big) { f.shake(0.06 + A.pow * 0.05); audio.ooh(); f.excite(0.35); }
    else f.excite(0.12);
    if (crit && att.isPlayer) f.ui.toast('PUKULAN TELAK!');
    if (this.isPlayer) f.vibrate(big ? 40 : 18);
    // knockdown
    const flash = big && this.hp < this.maxHp * 0.22 && Math.random() < 0.25;
    if (this.hp <= 0 || flash) { this.hp = Math.max(this.hp, 0); f.knockdown(this, att); }
    return 'hit';
  }
  hitPoint(A) {
    const p = this.pos.clone(); p.y = (A.zone === 'body' ? 1.15 : 1.6) * this.root.userData.scale;
    return p.add(this.opp.pos.clone().sub(this.pos).setY(0).normalize().multiplyScalar(0.15));
  }

  update(dt) {
    const f = this.fight;
    this.stateT += dt;
    if (this.inv > 0) this.inv -= dt;
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    // regenerasi stamina
    if (this.state !== 'attack' && this.state !== 'down' && this.state !== 'ko') {
      const rate = (7 + this.s.stamina / 10) * (this.state === 'block' ? 0.45 : 1) * (Math.abs(this.moveIn.f) + Math.abs(this.moveIn.s) > 0.1 ? 0.75 : 1);
      this.stam = Math.min(100, this.stam + rate * dt);
    }
    const opp = this.opp;
    if (this.state === 'attack' && this.atk) {
      const a = this.atk; a.t += dt;
      const k = a.t / a.dur;
      if (!a.sfx && k > a.A.a0 - 0.12) { a.sfx = true; audio.whoosh(a.A.pow); }
      if (!a.hit && k >= a.A.a0 && k <= a.A.a1) {
        const d = this.pos.distanceTo(opp.pos);
        const reach = a.A.reach * (this.root.userData.scale / 0.94) + 0.05;
        if (d <= reach && opp.state !== 'down' && opp.state !== 'ko') {
          a.hit = true;
          const counter = opp.state === 'attack' && opp.atk && opp.atk.t / opp.atk.dur < opp.atk.A.a0;
          const r = opp.takeHit(this, a.A, a.mul, counter);
          if (r === 'hit' && a.special) f.slowmo(0.12, 0.5);
        }
      }
      // maju sedikit saat memukul
      if (k > a.A.a0 - 0.15 && k < a.A.a1) {
        const fw = opp.pos.clone().sub(this.pos).setY(0).normalize();
        if (this.pos.distanceTo(opp.pos) > 0.95) this.pos.addScaledVector(fw, dt * 0.9);
      }
      if (a.t >= a.dur) {
        this.atk = null; this.state = 'idle';
        if (this.specialSeq && this.specialIdx < this.specialSeq.length) { this._nextSpecial(); }
        else {
          this.specialSeq = null;
          if (this.queue) { const q = this.queue; this.queue = null; this.attack(q); }
        }
      }
    } else if (this.state === 'hit') {
      if (this.knock) { this.pos.addScaledVector(this.knock, dt); this.knock.multiplyScalar(Math.pow(0.02, dt)); }
      if (this.stateT > this.stunT) { this.state = 'idle'; this.knock = null; this.specialSeq = null; }
    } else if (this.state === 'dodge') {
      this.pos.addScaledVector(this.dodgeVel, dt);
      this.dodgeVel.multiplyScalar(Math.pow(0.01, dt));
      if (this.stateT > 0.42) this.state = 'idle';
    }
    // gerakan
    let mf = 0, ms = 0;
    if ((this.state === 'idle' || this.state === 'block') && f.phase === 'fight') {
      mf = this.moveIn.f; ms = this.moveIn.s;
      const speed = (1.7 + this.s.speed / 100 * 1.3) * (this.state === 'block' ? 0.5 : 1) * (this.stam < 15 ? 0.7 : 1);
      const fw = opp.pos.clone().sub(this.pos).setY(0); const dist = fw.length(); fw.normalize();
      const side = new THREE.Vector3(fw.z, 0, -fw.x);
      let v = fw.multiplyScalar(mf * speed * (mf < 0 ? 0.85 : 1)).add(side.multiplyScalar(ms * speed * 0.85));
      if (dist < 0.85 && mf > 0) v.addScaledVector(fw, -mf * speed);
      this.pos.addScaledVector(v, dt);
    }
    this.anim.move.f = mf; this.anim.move.s = ms;
    // hadap lawan
    if (this.state !== 'down' && this.state !== 'ko') {
      const dx = opp.pos.x - this.pos.x, dz = opp.pos.z - this.pos.z;
      const target = Math.atan2(dx, dz);
      let diff = target - this.yaw; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 12);
    }
    // batas ring
    const R = f.arena.R - 0.35;
    this.pos.x = clamp(this.pos.x, -R, R); this.pos.z = clamp(this.pos.z, -R, R);
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    this.anim.update(dt);
  }
}

// ===== AI =====
class AI {
  constructor(c, level) {
    this.c = c; this.level = level; // 0..1
    this.t = 0; this.next = 0.3; this.mode = 'approach';
    this.reactT = 0; this.strafeDir = Math.random() < 0.5 ? -1 : 1;
    this.blockHold = 0;
  }
  update(dt) {
    const c = this.c, p = c.opp, f = c.fight;
    if (f.phase !== 'fight' || c.state === 'down' || c.state === 'ko') { c.moveIn.f = 0; c.moveIn.s = 0; return; }
    const L = this.level;
    const d = c.pos.distanceTo(p.pos);
    // reaksi terhadap serangan pemain
    if (p.state === 'attack' && p.atk && p.atk.t < 0.05 + dt) {
      this.reactT = rand(0.08, 0.22) * (1.4 - L);
      this.pendingDefense = true;
    }
    if (this.pendingDefense) {
      this.reactT -= dt;
      if (this.reactT <= 0) {
        this.pendingDefense = false;
        if (c.canAct) {
          const r = Math.random();
          const defChance = 0.15 + L * 0.55 + (c.s.defense - 50) / 300;
          if (r < defChance * 0.7) { c.block(true); this.blockHold = rand(0.35, 0.7); }
          else if (r < defChance) c.dodge();
          else if (r < defChance + 0.1 * L && d < 1.3) c.attack(Math.random() < 0.5 ? 'jab' : 'hook'); // counter
        }
      }
    }
    if (this.blockHold > 0) { this.blockHold -= dt; if (this.blockHold <= 0) c.block(false); }

    this.t += dt;
    if (this.t < this.next) return;
    this.t = 0; this.next = rand(0.12, 0.35) * (1.3 - L * 0.5);
    const lowHp = c.hp < c.maxHp * 0.3, lowSt = c.stam < 25;
    const reachK = c.style.kick ? 1.6 : 1.3;
    if (lowSt && Math.random() < 0.6) { // mundur cari nafas
      c.moveIn.f = -0.8; c.moveIn.s = this.strafeDir * 0.8; if (Math.random() < 0.1) this.strafeDir *= -1; return;
    }
    if (d > 1.55) {
      c.moveIn.f = 1; c.moveIn.s = Math.random() < 0.3 ? this.strafeDir * 0.6 : 0;
      if (c.style.kick && d < reachK + 0.1 && Math.random() < 0.25 + L * 0.2) c.attack('kick');
    } else if (d < 0.95) {
      c.moveIn.f = -0.7; c.moveIn.s = this.strafeDir * 0.5;
    } else {
      c.moveIn.f = rand(-0.3, 0.3); c.moveIn.s = Math.random() < 0.5 ? this.strafeDir * 0.6 : 0;
      if (Math.random() < 0.05) this.strafeDir *= -1;
      const aggr = (0.35 + L * 0.45) * (lowHp ? 0.6 : 1) * (p.state === 'hit' ? 1.6 : 1);
      if (c.canAct && Math.random() < aggr) {
        c.block(false);
        const r = Math.random();
        let move;
        if (r < 0.35) move = 'jab'; else if (r < 0.6) move = 'cross'; else if (r < 0.82) move = 'hook'; else move = 'kick';
        c.attack(move);
        if (Math.random() < 0.3 + L * 0.4) c.queue = Math.random() < 0.5 ? 'hook' : 'cross';
      }
      if (c.sp >= 100 && Math.random() < 0.3 + L * 0.4) c.special();
    }
  }
}

// ===== Efek partikel =====
class FX {
  constructor(scene) {
    this.scene = scene; this.parts = [];
    this.geo = new THREE.SphereGeometry(0.03, 5, 4);
    this.flashGeo = new THREE.PlaneGeometry(0.6, 0.6);
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,230,150,.8)'); gr.addColorStop(1, 'rgba(255,120,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.flashTex = new THREE.CanvasTexture(c);
  }
  spark(p, size, blocked) {
    const m = new THREE.SpriteMaterial({ map: this.flashTex, color: blocked ? '#9ad0ff' : '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const s = new THREE.Sprite(m); s.position.copy(p); s.scale.setScalar(0.3 * size); this.scene.add(s);
    this.parts.push({ o: s, t: 0, life: 0.18, grow: 5 * size, flash: true });
    const n = blocked ? 4 : Math.round(8 * size);
    for (let i = 0; i < n; i++) {
      const mm = new THREE.MeshBasicMaterial({ color: blocked ? '#cfe8ff' : (Math.random() < 0.5 ? '#ffffff' : '#bfe6ff'), transparent: true });
      const o = new THREE.Mesh(this.geo, mm); o.position.copy(p); this.scene.add(o);
      this.parts.push({ o, t: 0, life: 0.35 + Math.random() * 0.25, v: new THREE.Vector3(rand(-2, 2), rand(0.5, 3), rand(-2, 2)) });
    }
  }
  update(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]; p.t += dt;
      const k = p.t / p.life;
      if (p.flash) { p.o.scale.setScalar(p.o.scale.x + p.grow * dt); p.o.material.opacity = 1 - k; }
      else { p.v.y -= 9 * dt; p.o.position.addScaledVector(p.v, dt); p.o.material.opacity = 1 - k; }
      if (k >= 1) { this.scene.remove(p.o); p.o.material.dispose(); this.parts.splice(i, 1); }
    }
  }
  clear() { for (const p of this.parts) { this.scene.remove(p.o); p.o.material.dispose(); } this.parts = []; }
}

// ===== Pertarungan =====
export class Fight {
  constructor(game, cfg) {
    this.game = game; this.cfg = cfg; this.ui = game.ui;
    this.scene = new THREE.Scene();
    this.arena = buildArena(cfg.venue, { crowdScale: cfg.crowdScale ?? 1 });
    this.scene.add(this.arena.group);
    this.scene.background = this.arena.bg;
    this.scene.fog = new THREE.Fog(this.arena.bg, this.arena.fog[0], this.arena.fog[1]);
    this.player = new Combatant(this, cfg.player, true);
    this.ai = new Combatant(this, cfg.opponent, false);
    this.scene.add(this.player.root, this.ai.root);
    // wasit
    const refApp = { skin: '#c68a5c', hair: 'cepak', hairColor: '#222', beard: 'kumis', height: 175, weight: 78, shorts: '#111', gloves: '#111' };
    const rf = buildFighter(refApp, { referee: true });
    this.ref = { root: rf.root, anim: new Animator(rf.J, 'refIdle'), pos: new THREE.Vector3(0, 0, -2), yaw: 0 };
    this.ref.anim.snap('refIdle');
    this.scene.add(this.ref.root);
    const diff = cfg.difficulty ?? 1;
    const lvl = clamp((overall(cfg.opponent.stats) - 30) / 70 * 0.7 + [0, 0.15, 0.3][diff], 0.05, 1);
    this.brain = new AI(this.ai, lvl);
    this.fx = new FX(this.scene);
    this.rounds = cfg.rounds || 3;
    this.roundTime = cfg.roundTime || 90;
    this.round = 1; this.clock = this.roundTime;
    this.time = 0; this.phase = 'intro'; this.phaseT = 0;
    this.timeScale = 1; this.slowT = 0;
    this.shakeAmt = 0; this.exc = 0.3;
    this.cam = game.camera;
    this.camAngle = null; this.camPos = new THREE.Vector3(); this.camLook = new THREE.Vector3();
    this.result = null;
    this.player.pos.set(-1.6, 0, 0); this.ai.pos.set(1.6, 0, 0);
    this.player.yaw = Math.PI / 2; this.ai.yaw = -Math.PI / 2;
    this.judges = [[0, 0], [0, 0], [0, 0]];
    this.crowdBase = (cfg.crowd ?? 0.6);
    audio.setCrowd(this.crowdBase * 0.8, this.crowdBase * 0.3);
    this.introT = 0;
  }

  excite(v) { this.exc = Math.min(1, this.exc + v); if (v > 0.25) audio.cheer(Math.min(1, v * 1.8), 1.6); }
  shake(a) { if (this.game.settings.shake) this.shakeAmt = Math.max(this.shakeAmt, a); }
  slowmo(scale, dur) { this.timeScale = scale; this.slowT = dur; }
  vibrate(ms) { try { if (this.game.settings.vibrate && navigator.vibrate) navigator.vibrate(ms); } catch (e) { } }

  start() {
    this.phase = 'intro'; this.phaseT = 0;
    this.player.anim.setBase('taunt'); this.ai.anim.setBase('taunt');
    this.ui.vsIntro(this.cfg, () => this.skipIntro());
    audio.cheer(0.8, 3);
    if (this.cfg.announce) audio.say(this.cfg.announce, 1.0, 0.7);
  }
  skipIntro() {
    if (this.phase !== 'intro') return;
    this.ui.clearVs();
    this.beginRound();
  }
  beginRound() {
    this.phase = 'ready'; this.phaseT = 0; this.clock = this.roundTime;
    for (const c of [this.player, this.ai]) { c.anim.setBase('guard'); c.state = 'idle'; c.atk = null; c.kdRound = 0; }
    this.player.pos.set(-1.4, 0, 0); this.ai.pos.set(1.4, 0, 0);
    this.ui.banner(`RONDE ${this.round}`, this.round === this.rounds ? 'RONDE TERAKHIR' : '', '', 1200);
    audio.say(`Ronde ${this.round}`, 1.05, 0.7);
    this.refPose('refStop');
  }
  refPose(p) { this.ref.anim.setBase(p); }

  knockdown(victim, att) {
    victim.state = 'down'; victim.atk = null; victim.specialSeq = null; victim.blocking = false;
    victim.anim.clip = null; victim.anim.bodyK = 7; victim.anim.setBase('down');
    victim.knockdowns++; victim.kdRound++; att.stats.kd++;
    this.phase = 'knockdown'; this.phaseT = 0; this.count = 0; this.countT = -0.8;
    this.kdVictim = victim; this.kdAttacker = att;
    att.anim.setBase('guard'); att.state = 'idle';
    this.slowmo(0.3, 0.9);
    audio.bodyFall(); audio.cheer(1, 3.2); audio.ooh();
    this.exc = 1;
    setTimeout(() => audio.whistle(0.5), 400);
    this.ui.banner('KNOCKDOWN!', '', 'red', 1400);
    this.shake(0.15);
    // tentukan apakah bisa bangkit
    const finalKO = victim.knockdowns >= 3;
    const chinF = victim.s.chin / 100;
    const deep = victim.hp <= 0 ? 1 : 0.5;
    this.kdWillRise = !finalKO && Math.random() < clamp(0.85 - victim.knockdowns * 0.25 + chinF * 0.2 - deep * 0.15, 0.1, 0.95);
    this.kdRiseAt = this.kdWillRise ? Math.floor(rand(3, 8)) : 99;
    if (finalKO) this.kdRiseAt = 99;
    this.mash = 0; this.mashNeed = 14 + victim.knockdowns * 8;
    if (victim.isPlayer) this.ui.showMash(true, finalKO ? 'TKO...' : 'KETUK TOMBOL CEPAT UNTUK BANGKIT!');
  }
  playerMash() {
    if (this.phase === 'knockdown' && this.kdVictim === this.player && this.player.knockdowns < 3) {
      this.mash++; this.ui.mashProgress(this.mash / this.mashNeed);
    }
  }

  endFight(winner, method) {
    if (this.phase === 'end') return;
    this.phase = 'end'; this.phaseT = 0;
    const loser = winner === this.player ? this.ai : this.player;
    winner.anim.clip = null; winner.anim.setBase('victory'); winner.state = 'win';
    if (loser.state !== 'down') { loser.anim.setBase('stand'); loser.state = 'ko'; }
    audio.bell(3);
    audio.cheer(1, 4);
    this.refPose('refStop');
    this.exc = 1;
    const isWin = winner === this.player;
    this.result = { win: isWin, method, round: this.round, time: this.roundTime - this.clock, pStats: this.player.stats, aStats: this.ai.stats, cards: this.cards };
    this.ui.banner(method === 'KO' ? 'K.O.!' : method === 'TKO' ? 'T.K.O.!' : 'KEPUTUSAN JURI', isWin ? 'KAMU MENANG!' : 'KAMU KALAH', isWin ? 'gold' : 'red', 2600);
    audio.say(isWin ? `Pemenangnya, ${this.cfg.player.name}!` : `Pemenangnya, ${this.cfg.opponent.name}!`, 1, 0.7);
    setTimeout(() => this.game.onFightEnd(this.result), 4200);
  }

  scoreRound() {
    const r = this.round;
    const pd = this.player.stats.roundDmg[r], ad = this.ai.stats.roundDmg[r];
    for (const j of this.judges) {
      const pp = pd * rand(0.85, 1.15) + this.ai.kdRound * 0, aa = ad * rand(0.85, 1.15);
      let ps = 10, as = 10;
      if (pp > aa) as = 9; else if (aa > pp) ps = 9; else { if (Math.random() < 0.5) as = 9; else ps = 9; }
      ps -= this.player.kdRound; as -= this.ai.kdRound;
      j[0] += ps; j[1] += as;
    }
  }

  decision() {
    const votes = this.judges.map(j => j[0] > j[1] ? 1 : j[0] < j[1] ? -1 : 0);
    const sum = votes.reduce((a, b) => a + b, 0);
    this.cards = this.judges.map(j => `${j[0]}-${j[1]}`);
    let winner;
    if (sum > 0) winner = this.player; else if (sum < 0) winner = this.ai;
    else winner = this.player.stats.dmg >= this.ai.stats.dmg ? this.player : this.ai;
    this.endFight(winner, 'Keputusan');
  }

  update(rdt) {
    if (this.slowT > 0) { this.slowT -= rdt; if (this.slowT <= 0) this.timeScale = 1; }
    const dt = Math.min(0.05, rdt) * this.timeScale;
    this.time += dt; this.phaseT += rdt;
    const P = this.player, A = this.ai;

    if (this.phase === 'intro') {
      this.introT += rdt;
      if (this.introT > 6.5) this.skipIntro();
    } else if (this.phase === 'ready') {
      if (this.phaseT > 1.6 && !this.bellRung) { this.bellRung = true; audio.bell(1); this.ui.banner('FIGHT!', '', 'gold', 800); audio.say('Fight!', 1.1, 0.6); audio.cheer(0.7, 2); }
      if (this.phaseT > 2.0) { this.phase = 'fight'; this.bellRung = false; this.refPose('refIdle'); }
    } else if (this.phase === 'fight') {
      this.clock -= dt;
      if (this.clock <= 0) {
        this.clock = 0; this.scoreRound();
        audio.bell(2);
        if (this.round >= this.rounds) { this.decision(); }
        else { this.phase = 'break'; this.phaseT = 0; this.ui.banner(`AKHIR RONDE ${this.round}`, '', '', 1500); audio.cheer(0.5, 2); }
      }
      this.brain.update(dt);
    } else if (this.phase === 'break') {
      for (const c of [P, A]) { c.moveIn.f = 0; c.moveIn.s = 0; if (c.state === 'block') c.block(false); }
      if (this.phaseT > 3.2) {
        for (const c of [P, A]) { c.hp = Math.min(c.maxHp, c.hp + c.maxHp * (0.08 + c.s.stamina / 1000)); c.stam = 100; }
        this.round++; this.beginRound();
      }
    } else if (this.phase === 'knockdown') {
      const v = this.kdVictim;
      this.countT += rdt;
      if (this.countT >= 1) {
        this.countT = 0; this.count++;
        if (this.count <= 10) { this.ui.banner(String(this.count), '', 'red', 700); audio.say(['satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh'][this.count - 1], 1.2, 0.7); audio.punch(0.15, true); }
        const playerRise = v.isPlayer && v.knockdowns < 3 && this.mash >= this.mashNeed;
        const aiRise = !v.isPlayer && this.count >= this.kdRiseAt;
        if ((playerRise || aiRise) && this.count < 10) {
          v.state = 'getup'; v.anim.setBase('guard'); v.anim.play('getup', 1.1); v.anim.bodyK = 10;
          v.hp = Math.max(v.hp, v.maxHp * (0.22 + v.s.chin / 400)); this.phase = 'rise'; this.phaseT = 0;
          this.ui.showMash(false); audio.cheer(0.8, 2);
        } else if (this.count >= 10) {
          this.ui.showMash(false);
          this.endFight(this.kdAttacker, v.knockdowns >= 3 ? 'TKO' : 'KO');
        }
      }
    } else if (this.phase === 'rise') {
      if (this.phaseT > 1.6) { this.kdVictim.state = 'idle'; this.phase = 'fight'; this.ui.banner('LANJUT!', '', '', 600); this.refPose('refIdle'); audio.whistle(0.3); }
    }

    // pisahkan petarung
    const dv = A.pos.clone().sub(P.pos); dv.y = 0; const dist = dv.length();
    if (dist < 0.8 && P.state !== 'down' && A.state !== 'down') { dv.normalize().multiplyScalar((0.8 - dist) / 2); A.pos.add(dv); P.pos.sub(dv); }
    if (this.phase === 'knockdown' || this.phase === 'end') {
      // penyerang mundur ke sudut netral
      const att = this.kdAttacker;
      if (att && att.state !== 'win') { const away = att.pos.clone().sub((this.kdVictim || A).pos).setY(0); if (away.length() < 2.2) att.pos.addScaledVector(away.normalize(), dt * 1.2); }
    }
    P.update(dt); A.update(dt);
    this.updateRef(dt);
    this.fx.update(dt);
    this.exc += ((this.phase === 'fight' ? this.crowdBase * 0.5 : 0.6) - this.exc) * Math.min(1, rdt * 0.4);
    this.arena.update(rdt, this.exc);
    this.updateCamera(rdt);
    this.ui.updateHud(this);
  }

  updateRef(dt) {
    const r = this.ref, P = this.player, A = this.ai;
    const mid = P.pos.clone().add(A.pos).multiplyScalar(0.5);
    let target;
    if (this.phase === 'knockdown' && this.kdVictim) {
      const v = this.kdVictim.pos;
      target = v.clone().add(new THREE.Vector3(Math.sin(this.kdVictim.yaw) * -1.2, 0, Math.cos(this.kdVictim.yaw) * -1.2).add(this.camRight().multiplyScalar(0.8)));
      this.refPose('refCount');
      if (this.countT < 0.2) r.anim.cur.rSh[0] = -1.7; else r.anim.cur.rSh[0] += (-0.3 - r.anim.cur.rSh[0]) * 0.1;
    } else {
      const back = this.camDir().multiplyScalar(1.9);
      target = mid.clone().add(back);
    }
    const R = this.arena.R - 0.3;
    target.x = clamp(target.x, -R, R); target.z = clamp(target.z, -R, R);
    const d = target.clone().sub(r.pos); d.y = 0;
    const L = d.length();
    const step = Math.min(L, dt * 2.6);
    if (L > 0.05) r.pos.addScaledVector(d.normalize(), step);
    r.anim.move.f = L > 0.15 ? 0.6 : 0;
    const look = (this.phase === 'knockdown' && this.kdVictim ? this.kdVictim.pos : mid).clone().sub(r.pos);
    r.yaw = Math.atan2(look.x, look.z);
    r.root.position.copy(r.pos); r.root.rotation.y = r.yaw;
    r.anim.update(dt);
  }

  camDir() { const a = this.camAngle ?? 0; return new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); }
  camRight() { const d = this.camDir(); return new THREE.Vector3(-d.z, 0, d.x); }

  updateCamera(dt) {
    const P = this.player, A = this.ai, cam = this.cam;
    const mid = P.pos.clone().add(A.pos).multiplyScalar(0.5);
    const ax = A.pos.clone().sub(P.pos).setY(0); const sep = ax.length() || 1; ax.normalize();
    // arah kamera: pemain selalu di kiri layar
    const D = new THREE.Vector3(ax.z, 0, -ax.x);
    const targetAngle = Math.atan2(D.x, D.z);
    if (this.camAngle == null) this.camAngle = targetAngle;
    let diff = targetAngle - this.camAngle; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
    this.camAngle += diff * Math.min(1, dt * 2.2);
    const dir = this.camDir();
    let dist = 3.6 + sep * 0.75, h = 1.75, look = mid.clone(); look.y = 1.1;
    if (this.phase === 'intro') {
      const t = this.introT;
      const a = this.camAngle + Math.PI * 0.35 - t * 0.12;
      const d2 = 5.5 - t * 0.25;
      const pos = new THREE.Vector3(mid.x - Math.sin(a) * d2, 1.5 + t * 0.06, mid.z - Math.cos(a) * d2);
      this.camPos.lerp(pos, this.camPos.lengthSq() === 0 ? 1 : Math.min(1, dt * 3));
      this.camLook.lerp(look, Math.min(1, dt * 4));
    } else {
      if (this.phase === 'end') { dist = 3.6; h = 1.4; const w = this.result?.win ? P : A; look = w.pos.clone(); look.y = 1.25; }
      if (this.phase === 'knockdown') { dist = 4.2; h = 2.1; look = this.kdVictim.pos.clone().lerp(mid, 0.4); look.y = 0.6; }
      const pos = look.clone().addScaledVector(dir, -dist); pos.y = h;
      // kamera di luar tali ring: naikkan agar tidak terhalang tali
      const out = Math.max(Math.abs(pos.x), Math.abs(pos.z)) - (this.arena.R + 0.2);
      if (out > 0) pos.y += Math.min(0.9, out * 0.6);
      this.camPos.lerp(pos, Math.min(1, dt * 3.2));
      this.camLook.lerp(look, Math.min(1, dt * 4.5));
    }
    cam.position.copy(this.camPos);
    if (this.shakeAmt > 0.001) {
      cam.position.x += (Math.random() - 0.5) * this.shakeAmt; cam.position.y += (Math.random() - 0.5) * this.shakeAmt;
      this.shakeAmt *= Math.pow(0.002, dt);
    }
    cam.lookAt(this.camLook);
  }

  // input dari pemain
  input(inp) {
    const P = this.player;
    if (this.phase !== 'fight') { P.moveIn.f = 0; P.moveIn.s = 0; return; }
    // joystick: x = maju/mundur relatif layar (lawan di kanan), y = memutar
    P.moveIn.f = inp.x; P.moveIn.s = -inp.y;
    P.block(inp.block);
  }
  dispose() {
    this.fx.clear();
    this.arena.dispose();
    this.scene.traverse(o => { if (o.geometry && o.geometry.dispose) { /* geometri karakter di-cache */ } });
  }
}
