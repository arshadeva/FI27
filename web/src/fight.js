// Logika pertarungan FI27 + sinematik dalam ring (masuk ring, sudut, pengumuman, sabuk)
import * as THREE from 'three';
import { buildFighter, Animator, mat, disposeObject, ringGirlApp } from './fighter.js';
import { Commentator } from './commentary.js';
import { buildArena, AISLE_X } from './arena.js';
import { audio } from './audio.js';
import { styleById, clamp, rand, overall, pick } from './data.js';

const ATK = {
  jab: { dur: 0.3, a0: 0.28, a1: 0.55, dmg: 4.5, stam: 3.5, reach: 1.38, stun: 0.22, zone: 'head', pow: 0.3, sp: 6 },
  cross: { dur: 0.4, a0: 0.36, a1: 0.62, dmg: 7.5, stam: 6, reach: 1.42, stun: 0.28, zone: 'head', pow: 0.55, sp: 9 },
  hook: { dur: 0.5, a0: 0.38, a1: 0.66, dmg: 11, stam: 9, reach: 1.2, stun: 0.36, zone: 'head', pow: 0.8, sp: 12 },
  upper: { dur: 0.52, a0: 0.4, a1: 0.66, dmg: 12, stam: 9.5, reach: 1.1, stun: 0.38, zone: 'head', pow: 0.85, sp: 12 },
  kick: { dur: 0.64, a0: 0.4, a1: 0.66, dmg: 13, stam: 12, reach: 1.75, stun: 0.4, zone: 'body', pow: 0.9, sp: 13 },
};
export const ATK_NAMES = { jab: 'Jab', cross: 'Straight', hook: 'Hook', upper: 'Uppercut', kick: 'Tendangan' };
const lerpAngle = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * Math.min(1, k); };

// gerak sederhana menuju titik (dipakai untuk adegan)
function walkTo(o, tx, tz, speed, dt, face = true) {
  const dx = tx - o.pos.x, dz = tz - o.pos.z, L = Math.hypot(dx, dz);
  if (L < 0.04) { o.anim.move.f = 0; return true; }
  const st = Math.min(L, speed * dt);
  o.pos.x += dx / L * st; o.pos.z += dz / L * st;
  if (face) o.yaw = lerpAngle(o.yaw, Math.atan2(dx, dz), dt * 8);
  o.anim.move.f = Math.min(1, speed / 1.4);
  return false;
}
function followPath(o, dt) {
  const w = o.path && o.path[0];
  if (!w) { o.anim.move.f = 0; return true; }
  if (!o.pathStart) { o.pathStart = o.pos.clone(); if (w.clip) o.anim.play(w.clip, w.clipDur || 1); if (w.base) o.anim.setBase(w.base); }
  const s0 = o.pathStart;
  const arrived = walkTo(o, w.x, w.z, w.speed || 1.4, dt);
  if (w.y !== undefined) {
    const tot = Math.hypot(w.x - s0.x, w.z - s0.z) || 1, rem = Math.hypot(w.x - o.pos.x, w.z - o.pos.z);
    o.pos.y = s0.y + (w.y - s0.y) * (1 - rem / tot);
  }
  if (arrived) { if (w.y !== undefined) o.pos.y = w.y; o.path.shift(); o.pathStart = null; }
  return !o.path.length;
}

class Person {
  constructor(app, outfit, pose) {
    const { root, J } = buildFighter(app, { outfit });
    root.traverse(o => { if (o.isMesh) o.castShadow = false; }); // hemat: hanya petarung yang berbayang
    this.root = root; this.J = J; this.anim = new Animator(J, pose);
    this.pos = new THREE.Vector3(); this.yaw = 0;
  }
  update(dt) { this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; this.anim.update(dt); }
}

class Combatant {
  constructor(fight, data, isPlayer) {
    this.fight = fight; this.data = data; this.isPlayer = isPlayer;
    const st = styleById(data.style);
    this.style = st;
    const s = this.s = data.stats;
    const { root, J } = buildFighter(data.app, { barefoot: st.barefoot, outfit: 'fight' });
    this.root = root; this.J = J;
    this.anim = new Animator(J, 'walkin');
    this.pos = new THREE.Vector3(); this.yaw = 0;
    this.maxHp = 100 + s.chin * 0.6; this.hp = this.maxHp;
    this.stam = 100; this.sp = 0;
    this.state = 'idle'; this.stateT = 0;
    this.atk = null; this.queue = null; this.buffer = null;
    this.blocking = false; this.inv = 0;
    this.knockdowns = 0; this.kdRound = 0;
    const r = () => [0, 0, 0, 0, 0, 0, 0];
    this.stats = { thrown: 0, landed: 0, dmg: 0, kd: 0, blocked: 0, roundDmg: r(), rThrown: r(), rLanded: r(), type: {} };
    for (const k of Object.keys(ATK)) this.stats.type[k] = { t: 0, l: 0 };
    this.combo = 0; this.comboT = 0;
    this.moveIn = { f: 0, s: 0 };
    this.lastAtkName = ''; this.lastAtkTime = 0;
    this.speedMul = 1.25 - s.speed / 100 * 0.5;
    this.tactic = 'normal';
    this.scripted = true;
  }
  get opp() { return this.isPlayer ? this.fight.ai : this.fight.player; }
  get canAct() { return this.state === 'idle' || this.state === 'block'; }

  attack(name) {
    const f = this.fight;
    if (f.phase !== 'fight') return;
    if (!this.canAct) {
      // input buffer: disimpan 0.4 dtk agar tombol terasa responsif
      if (this.state === 'attack' || this.state === 'hit' || this.state === 'dodge') this.buffer = { name, t: 0.4 };
      return;
    }
    if (name === 'kick' && !this.style.kick) name = 'upper';
    const now = f.time;
    if (name === 'jab' && this.lastAtkName === 'jab' && now - this.lastAtkTime < 0.6) name = 'cross';
    const A = ATK[name];
    const cost = A.stam * (this.tactic === 'attack' ? 1.15 : 1);
    if (this.stam < cost * 0.5) { if (this.isPlayer) f.ui.toast('Stamina habis!'); return; }
    this.state = 'attack'; this.blocking = false;
    const dur = A.dur * this.speedMul * (this.stam < 25 ? 1.2 : 1);
    this.atk = { name, A, t: 0, dur, hit: false, sfx: false, mul: this.tactic === 'attack' ? 1.12 : 1 };
    this.anim.setBase('guard');
    this.anim.play(name, dur);
    this.stam -= cost;
    this.stats.thrown++; this.stats.rThrown[f.round]++; this.stats.type[name].t++;
    this.lastAtkName = name; this.lastAtkTime = now;
  }
  special() {
    if (this.fight.phase !== 'fight') return;
    if (this.sp < 100) { if (this.isPlayer) this.fight.ui.toast('Bar spesial belum penuh'); return; }
    if (!this.canAct) { this.buffer = { name: 'special', t: 0.4 }; return; }
    this.sp = 0;
    this.specialSeq = this.style.kick ? ['jab', 'cross', 'hook', 'kick'] : ['jab', 'cross', 'hook', 'upper'];
    this.specialIdx = 0;
    audio.special();
    if (this.isPlayer) this.fight.ui.banner('SPESIAL!', '', 'gold', 700);
    this.fight.addLog(`${this.data.name} melepas serangan SPESIAL!`);
    this._nextSpecial();
  }
  _nextSpecial() {
    const name = this.specialSeq[this.specialIdx++];
    const A = ATK[name];
    const dur = A.dur * 0.8;
    this.state = 'attack';
    this.atk = { name, A, t: 0, dur, hit: false, sfx: false, mul: 1.45, special: true };
    this.anim.play(name, dur);
    this.stats.thrown++; this.stats.rThrown[this.fight.round]++; this.stats.type[name].t++;
  }
  block(on) {
    if (on && this.canAct && this.fight.phase === 'fight') { this.state = 'block'; this.blocking = true; this.anim.setBase('block'); }
    else if (on && this.state === 'attack' && this.atk && this.atk.t / this.atk.dur > this.atk.A.a1 && !this.atk.special) {
      // batalkan pemulihan serangan menjadi blok
      this.atk = null; this.anim.clip = null; this.state = 'block'; this.blocking = true; this.anim.setBase('block');
    }
    else if (!on && this.state === 'block') { this.state = 'idle'; this.blocking = false; this.anim.setBase('guard'); }
  }
  dodge() {
    const f = this.fight;
    if (f.phase !== 'fight') return;
    const cancel = this.state === 'attack' && this.atk && this.atk.t / this.atk.dur > this.atk.A.a1 && !this.atk.special;
    if (!this.canAct && !cancel) { if (this.state === 'hit') this.buffer = { name: 'dodge', t: 0.3 }; return; }
    if (this.stam < 8) { if (this.isPlayer) f.ui.toast('Stamina habis!'); return; }
    this.atk = null;
    this.state = 'dodge'; this.stateT = 0; this.inv = 0.32; this.blocking = false;
    this.stam -= 8;
    this.anim.setBase('guard');
    this.anim.play('dodge', 0.4);
    const away = this.pos.clone().sub(this.opp.pos).setY(0).normalize();
    const side = new THREE.Vector3(-away.z, 0, away.x).multiplyScalar(this.moveIn.s || (Math.random() < 0.5 ? -0.6 : 0.6));
    this.dodgeVel = away.multiplyScalar(3.2).add(side.multiplyScalar(2.5));
    audio.whoosh(0.2);
  }

  takeHit(att, A, mul, counter, name) {
    const f = this.fight;
    if (this.inv > 0) return 'miss';
    const s = att.s, d = this.s;
    let dmg = A.dmg * (0.6 + s.power / 100 * 0.8) * (1.25 - d.chin / 100 * 0.45) * (att.stam < 20 ? 0.65 : 1) * mul * rand(0.88, 1.12);
    if (counter) dmg *= 1.3;
    const crit = Math.random() < s.technique / 100 * 0.12;
    if (crit) dmg *= 1.5;
    let blocked = this.blocking;
    if (blocked && A.zone === 'body' && Math.random() < 0.35) blocked = false;
    if (blocked) {
      dmg *= 0.12 * (1.2 - d.defense / 100 * 0.5) * (this.tactic === 'defend' ? 0.75 : 1);
      this.stam -= A.dmg * 0.9 * (this.tactic === 'defend' ? 0.8 : 1);
      this.stats.blocked++;
      if (Math.random() < 0.12) f.comm.say('block', { a: f.comm.name(this) }, 0);
      this.anim.play('blockHit', 0.25);
      audio.punch(A.pow, true);
      this.hp -= dmg;
      att.sp = Math.min(100, att.sp + 2);
      f.fx.spark(this.hitPoint(A), 0.6, true);
      return 'block';
    }
    this.hp -= dmg;
    att.stats.landed++; att.stats.dmg += dmg; att.stats.roundDmg[f.round] += dmg; att.stats.rLanded[f.round]++;
    if (name && att.stats.type[name]) att.stats.type[name].l++;
    att.sp = Math.min(100, att.sp + A.sp * (att.atk && att.atk.special ? 0 : 1));
    this.sp = Math.min(100, this.sp + 3);
    this.stam = Math.max(0, this.stam - dmg * 0.3);
    att.combo++; att.comboT = 1.0;
    if (att.combo >= 3) { f.ui.combo(att.isPlayer, att.combo); if (att.combo === 3 || att.combo === 5) f.addLog(`${att.data.name} kombo ${att.combo} pukulan!`); }
    if (this.state === 'attack' && !this.atk?.special) this.atk = null;
    this.state = 'hit'; this.stateT = 0; this.stunT = A.stun * (crit ? 1.4 : 1) * (this.isPlayer ? 0.85 : 1);
    this.blocking = false; this.anim.setBase('guard');
    this.anim.play(A.zone === 'body' ? 'hitBody' : 'hitHead', 0.34);
    this.knock = this.pos.clone().sub(att.pos).setY(0).normalize().multiplyScalar(0.8 + A.pow * 1.2);
    audio.punch(A.pow * (crit ? 1.3 : 1) * mul, false);
    const big = A.pow > 0.7 || crit || mul > 1.2;
    f.fx.spark(this.hitPoint(A), big ? 1.3 : 0.8, false);
    if (big) { f.shake(0.05 + A.pow * 0.04); audio.ooh(); f.excite(0.35); if (dmg > 10) f.addLog(`${ATK_NAMES[name] || 'Pukulan'} keras ${att.data.name} masuk telak (${Math.round(dmg)})`); }
    else f.excite(0.12);
    if (crit && att.isPlayer) f.ui.toast('PUKULAN TELAK!');
    if (this.isPlayer) f.vibrate(big ? 40 : 18);
    const flash = big && this.hp < this.maxHp * 0.22 && Math.random() < 0.25;
    if (this.hp <= 0 || flash) { this.hp = Math.max(this.hp, 0); f.knockdown(this, att); }
    else f.comm.hit(att, this, A, dmg, crit, name === 'kick');
    return 'hit';
  }
  hitPoint(A) {
    const p = this.pos.clone(); p.y = (A.zone === 'body' ? 1.15 : 1.6) * this.root.userData.scale;
    return p.add(this.opp.pos.clone().sub(this.pos).setY(0).normalize().multiplyScalar(0.15));
  }

  update(dt) {
    if (this.scripted) {
      this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; this.anim.update(dt); return;
    }
    const f = this.fight;
    this.stateT += dt;
    if (this.inv > 0) this.inv -= dt;
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    if (this.buffer) {
      this.buffer.t -= dt;
      if (this.buffer.t <= 0) this.buffer = null;
      else if (this.canAct) { const b = this.buffer.name; this.buffer = null; if (b === 'special') this.special(); else if (b === 'dodge') this.dodge(); else this.attack(b); }
    }
    this.stam = 100; // v1.5: tanpa stamina — bebas memukul/menendang kapan saja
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
          const r = opp.takeHit(this, a.A, a.mul, counter, a.name);
          if (r === 'hit' && a.special) f.slowmo(0.12, 0.5);
          if (r === 'miss' && opp.state === 'dodge' && Math.random() < 0.5) f.comm.say('dodge', { a: f.comm.name(opp) }, 1);
        }
      }
      if (k > a.A.a0 - 0.15 && k < a.A.a1) {
        const fw = opp.pos.clone().sub(this.pos).setY(0).normalize();
        if (this.pos.distanceTo(opp.pos) > 0.95) this.pos.addScaledVector(fw, dt * 0.9);
      }
      if (a.t >= a.dur) {
        this.atk = null; this.state = 'idle';
        if (this.specialSeq && this.specialIdx < this.specialSeq.length) this._nextSpecial();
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
      if (this.stateT > 0.38) this.state = 'idle';
    }
    let mf = 0, ms = 0;
    // input dihaluskan (akselerasi/pengereman), gerak tidak patah-patah
    if (!this.mvIn) this.mvIn = { f: 0, s: 0 };
    const canMove = (this.state === 'idle' || this.state === 'block') && f.phase === 'fight';
    const ka = 1 - Math.exp(-(canMove ? 11 : 16) * dt);
    this.mvIn.f += ((canMove ? this.moveIn.f : 0) - this.mvIn.f) * ka;
    this.mvIn.s += ((canMove ? this.moveIn.s : 0) - this.mvIn.s) * ka;
    if (canMove) {
      mf = this.mvIn.f; ms = this.mvIn.s;
      const speed = (1.8 + this.s.speed / 100 * 1.3) * (this.state === 'block' ? 0.5 : 1) * (this.stam < 15 ? 0.7 : 1);
      const fw = opp.pos.clone().sub(this.pos).setY(0); const dist = fw.length(); fw.normalize();
      const side = new THREE.Vector3(fw.z, 0, -fw.x);
      const v = fw.multiplyScalar(mf * speed * (mf < 0 ? 0.85 : 1)).add(side.multiplyScalar(ms * speed * 0.85));
      if (dist < 0.85 && mf > 0) v.addScaledVector(fw, -mf * speed);
      this.pos.addScaledVector(v, dt);
    }
    if (!this.scripted || f.phase === 'fight') { this.anim.move.f = mf; this.anim.move.s = ms; }
    if (this.state !== 'down' && this.state !== 'ko') {
      const target = Math.atan2(opp.pos.x - this.pos.x, opp.pos.z - this.pos.z);
      this.yaw = lerpAngle(this.yaw, target, 1 - Math.exp(-10 * dt));
    }
    const R = f.arena.R - 0.35;
    this.pos.x = clamp(this.pos.x, -R, R); this.pos.z = clamp(this.pos.z, -R, R); this.pos.y = 0;
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    this.anim.update(dt);
  }
}

// ===== AI =====
class AI {
  constructor(c, level) {
    this.c = c; this.level = level;
    this.t = 0; this.next = 0.3;
    this.reactT = 0; this.strafeDir = Math.random() < 0.5 ? -1 : 1;
    this.blockHold = 0;
  }
  update(dt) {
    const c = this.c, p = c.opp, f = c.fight;
    if (f.phase !== 'fight' || c.state === 'down' || c.state === 'ko') { c.moveIn.f = 0; c.moveIn.s = 0; return; }
    const L = this.level;
    const d = c.pos.distanceTo(p.pos);
    if (p.state === 'attack' && p.atk && p.atk.t < 0.05 + dt) { this.reactT = rand(0.08, 0.22) * (1.4 - L); this.pendingDefense = true; }
    if (this.pendingDefense) {
      this.reactT -= dt;
      if (this.reactT <= 0) {
        this.pendingDefense = false;
        if (c.canAct) {
          const r = Math.random();
          const defChance = 0.15 + L * 0.55 + (c.s.defense - 50) / 300 + (f.aiAggro ? -0.08 : 0);
          if (r < defChance * 0.7) { c.block(true); this.blockHold = rand(0.35, 0.7); }
          else if (r < defChance) c.dodge();
          else if (r < defChance + 0.1 * L && d < 1.3) c.attack(Math.random() < 0.5 ? 'jab' : 'hook');
        }
      }
    }
    if (this.blockHold > 0) { this.blockHold -= dt; if (this.blockHold <= 0) c.block(false); }
    this.t += dt;
    if (this.t < this.next) return;
    this.t = 0; this.next = rand(0.12, 0.35) * (1.3 - L * 0.5);
    const lowHp = c.hp < c.maxHp * 0.3, lowSt = c.stam < 25;
    const reachK = c.style.kick ? 1.6 : 1.3;
    if (lowSt && Math.random() < 0.6) { c.moveIn.f = -0.8; c.moveIn.s = this.strafeDir * 0.8; if (Math.random() < 0.1) this.strafeDir *= -1; return; }
    if (d > 1.55) {
      c.moveIn.f = 1; c.moveIn.s = Math.random() < 0.3 ? this.strafeDir * 0.6 : 0;
      if (c.style.kick && d < reachK + 0.1 && Math.random() < 0.25 + L * 0.2) c.attack('kick');
    } else if (d < 0.95) {
      c.moveIn.f = -0.7; c.moveIn.s = this.strafeDir * 0.5;
    } else {
      c.moveIn.f = rand(-0.3, 0.3); c.moveIn.s = Math.random() < 0.5 ? this.strafeDir * 0.6 : 0;
      if (Math.random() < 0.05) this.strafeDir *= -1;
      const aggr = (0.35 + L * 0.45) * (lowHp ? 0.6 : 1) * (p.state === 'hit' ? 1.6 : 1) * (f.aiAggro ? 1.25 : 1);
      if (c.canAct && Math.random() < aggr) {
        c.block(false);
        const r = Math.random();
        const move = r < 0.35 ? 'jab' : r < 0.6 ? 'cross' : r < 0.82 ? 'hook' : 'kick';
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
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,230,150,.8)'); gr.addColorStop(1, 'rgba(255,120,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    this.flashTex = new THREE.CanvasTexture(c);
    this.confetti = null;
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
  startConfetti(center) {
    const n = 420;
    const geo = new THREE.PlaneGeometry(0.06, 0.1);
    const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const im = new THREE.InstancedMesh(geo, m, n);
    const cols = ['#ffd24a', '#e31b23', '#ffffff', '#ffb000', '#ff6a6a'];
    const col = new THREE.Color();
    this.cf = [];
    for (let i = 0; i < n; i++) {
      im.setColorAt(i, col.set(cols[i % cols.length]));
      this.cf.push({ p: new THREE.Vector3(center.x + rand(-4, 4), rand(4, 12), center.z + rand(-4, 4)), v: rand(0.6, 1.4), r: new THREE.Euler(rand(0, 6), rand(0, 6), rand(0, 6)), w: rand(2, 6), ph: rand(0, 6) });
    }
    im.instanceColor.needsUpdate = true;
    this.scene.add(im); this.confetti = im;
  }
  update(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i]; p.t += dt;
      const k = p.t / p.life;
      if (p.flash) { p.o.scale.setScalar(p.o.scale.x + p.grow * dt); p.o.material.opacity = 1 - k; }
      else { p.v.y -= 9 * dt; p.o.position.addScaledVector(p.v, dt); p.o.material.opacity = 1 - k; }
      if (k >= 1) { this.scene.remove(p.o); p.o.material.dispose(); this.parts.splice(i, 1); }
    }
    if (this.confetti) {
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1);
      this.cf.forEach((c, i) => {
        c.p.y -= c.v * dt; c.p.x += Math.sin(c.ph + c.p.y) * dt * 0.4;
        c.r.x += c.w * dt; c.r.y += c.w * 0.7 * dt;
        if (c.p.y < 0) c.p.y += 11;
        q.setFromEuler(c.r); m4.compose(c.p, q, s1); this.confetti.setMatrixAt(i, m4);
      });
      this.confetti.instanceMatrix.needsUpdate = true;
    }
  }
  clear() { for (const p of this.parts) { this.scene.remove(p.o); p.o.material.dispose(); } this.parts = []; if (this.confetti) { this.scene.remove(this.confetti); this.confetti = null; } }
}

function makeStool() {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 16), mat('#202020', 0.5));
  seat.position.y = 0.5; seat.castShadow = true; g.add(seat);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.78;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 6), mat('#999999', 0.3, 0.8));
    leg.position.set(Math.cos(a) * 0.14, 0.25, Math.sin(a) * 0.14); g.add(leg);
  }
  return g;
}

export function makeBelt() {
  const g = new THREE.Group();
  const leather = mat('#141414', 0.45);
  const gold = mat('#e8b93a', 0.22, 1.0, { envMapIntensity: 1.4 });
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.13, 0.025), leather); g.add(strap);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 28), gold); plate.rotation.x = Math.PI / 2; plate.position.z = 0.02; g.add(plate);
  const gem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.035, 20), mat('#c8102e', 0.15, 0.4)); gem.rotation.x = Math.PI / 2; gem.position.z = 0.03; g.add(gem);
  for (const sx of [-1, 1]) for (const k of [0.22, 0.36]) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.02), gold); sp.position.set(sx * k, 0, 0.015); g.add(sp);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

const COACH_TIPS = {
  lowStam: ['Atur napas! Jangan buang tenaga!', 'Stamina tipis, mundur dulu!', 'Jaga jarak, pulihkan napas!'],
  oppLow: ['Dia goyah! Serang terus!', 'Habisi sekarang! Kombinasi!', 'Lawan sudah lelah, tekan!'],
  hurt: ['Angkat guard! Lindungi kepala!', 'Hindari pukulan beratnya!', 'Jangan diam di depan dia!'],
  idle: ['Pakai jab! Atur jarak!', 'Bergerak terus, jangan jadi target!', 'Kombinasi jab-straight!', 'Serang badannya!', 'Fokus! Lihat pundaknya!'],
  special: ['Bar spesial penuh, gunakan!'],
};

// ===== Pertarungan =====
export class Fight {
  constructor(game, cfg) {
    this.game = game; this.cfg = cfg; this.ui = game.ui;
    this.scene = new THREE.Scene();
    this.scene.environment = game.envMap || null;
    this.arena = buildArena(cfg.venue, { crowdScale: cfg.crowdScale ?? 1 });
    this.scene.add(this.arena.group);
    this.scene.background = this.arena.bg;
    this.scene.fog = new THREE.Fog(this.arena.bg, this.arena.fog[0], this.arena.fog[1]);
    const R = this.arena.R, P = this.arena.P, fy = this.arena.floorY;
    this.player = new Combatant(this, cfg.player, true);
    this.ai = new Combatant(this, cfg.opponent, false);
    this.scene.add(this.player.root, this.ai.root);
    // wasit & pelatih
    this.ref = new Person({ skin: '#c68a5c', hair: 'cepak', hairColor: '#222', beard: 'kumis', height: 175, weight: 78 }, 'ref', 'refIdle');
    this.scene.add(this.ref.root);
    const coachApp = (jacket, skin) => ({ skin, hair: 'cepak', hairColor: '#1a1a1a', beard: pick(['kumis', 'tipis', 'none', 'lebat']), height: 172, weight: 82, jacket });
    this.coachP = new Person(coachApp(cfg.player.app.shorts && cfg.player.app.shorts !== '#ffffff' ? cfg.player.app.shorts : '#c8102e', pick(['#c68a5c', '#b07446', '#d9a274'])), 'coach', 'coachIdle');
    this.coachA = new Person(coachApp('#1b2440', pick(['#e6b98f', '#965e38', '#c68a5c'])), 'coach', 'coachIdle');
    this.coachSpot = { p: new THREE.Vector3(P + 1.0, fy, P + 0.6), a: new THREE.Vector3(-(P + 1.0), fy, -(P + 0.6)) };
    this.coachP.pos.copy(this.coachSpot.p); this.coachA.pos.copy(this.coachSpot.a);
    this.coachP.yaw = Math.atan2(-this.coachP.pos.x, -this.coachP.pos.z); this.coachA.yaw = Math.atan2(-this.coachA.pos.x, -this.coachA.pos.z);
    this.scene.add(this.coachP.root, this.coachA.root);
    this.stoolP = makeStool(); this.stoolA = makeStool();
    this.cornerPos = { p: new THREE.Vector3(R - 0.32, 0, R - 0.32), a: new THREE.Vector3(-(R - 0.32), 0, -(R - 0.32)) };
    this.stoolP.position.copy(this.cornerPos.p); this.stoolA.position.copy(this.cornerPos.a);
    this.stoolP.visible = this.stoolA.visible = false;
    this.scene.add(this.stoolP, this.stoolA);
    // lampu sorot untuk masuk ring
    this.spot = new THREE.SpotLight('#fff4e0', 260, 40, 0.28, 0.6, 1.6);
    this.spot.position.set(0, 12, 0); this.scene.add(this.spot, this.spot.target); this.spot.visible = false;

    const diff = cfg.difficulty ?? 1;
    const lvl = clamp((overall(cfg.opponent.stats) - 30) / 70 * 0.7 + [0, 0.15, 0.3][diff], 0.05, 1);
    this.brain = new AI(this.ai, lvl);
    this.aiAggro = !!cfg.aiAggro;
    this.fx = new FX(this.scene);
    this.rounds = cfg.rounds || 3;
    this.roundTime = cfg.roundTime || 90;
    this.round = 1; this.clock = this.roundTime;
    this.time = 0; this.phase = 'init'; this.phaseT = 0;
    this.timeScale = 1; this.slowT = 0;
    this.shakeAmt = 0; this.exc = 0.3;
    this.cam = game.camera; this.camMode = 'fight';
    this.camAngle = null; this.camPos = new THREE.Vector3(); this.camLook = new THREE.Vector3(); this.camInit = false;
    this.result = null;
    this.judges = [[0, 0], [0, 0], [0, 0]];
    this.crowdBase = (cfg.crowd ?? 0.6);
    this.log = [];
    this.tipT = 6;
    this.comm = new Commentator(this);
    // ring girl pembawa kartu ronde + rombongan perayaan (dibuat saat dibutuhkan)
    this.extras = [];
    this.girlSeed = Math.floor(Math.random() * 5);
    if (this.rounds > 1) {
      this.ringGirl = new Person(ringGirlApp(this.girlSeed), 'ringgirl', 'ringCard');
      this.ringGirl.root.visible = false; this.scene.add(this.ringGirl.root); this.extras.push(this.ringGirl);
    }
    audio.setCrowd(this.crowdBase * 0.8, this.crowdBase * 0.3);
  }

  excite(v) { this.exc = Math.min(1, this.exc + v); if (v > 0.25) audio.cheer(Math.min(1, v * 1.8), 1.6); }
  shake(a) { if (this.game.settings.shake) this.shakeAmt = Math.max(this.shakeAmt, a); }
  slowmo(scale, dur) { this.timeScale = scale; this.slowT = dur; }
  vibrate(ms) { try { if (this.game.settings.vibrate && navigator.vibrate) navigator.vibrate(ms); } catch (e) { } }
  clockText() { const t = Math.max(0, this.roundTime - this.clock); return `R${this.round} ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; }
  addLog(txt) { this.log.push({ t: this.clockText(), txt }); if (this.log.length > 60) this.log.shift(); this.ui.feed(txt); }

  // ===================== ALUR =====================
  start() {
    const cine = this.game.settings.cutscene !== 'off' && !this.cfg.noWalk;
    if (cine) this.startWalkIn(); else this.skipToFight();
  }

  startWalkIn() {
    const R = this.arena.R, P = this.arena.P, fy = this.arena.floorY;
    const tarkam = this.arena.type === 'tarkam';
    const mk = (sg) => {
      const x = sg * AISLE_X;
      return [
        { x, z: sg * (tarkam ? 12 : 13.5), speed: 1.5 },
        { x, z: sg * (P + 1.55), speed: 1.5 },
        { x, z: sg * (P + 0.35), y: 0, speed: 1.0, clip: 'stepUp', clipDur: 1.0 },
        { x: sg * (R - 0.55), z: sg * (R - 0.55), speed: 1.0, clip: 'duck', clipDur: 0.9 },
        { x: sg * 1.4, z: sg * 1.0, speed: 1.4, base: 'walkin' },
      ];
    };
    for (const [c, sg] of [[this.player, 1], [this.ai, -1]]) {
      c.scripted = true; c.anim.snap('walkin');
      c.pos.set(sg * AISLE_X, fy, sg * (tarkam ? 15 : 17.5)); c.yaw = sg > 0 ? Math.PI : 0;
      c.path = mk(sg);
    }
    this.ref.pos.set(1.7, 0, -1.5); this.ref.anim.snap('refIdle');
    this.phase = 'walkP'; this.phaseT = 0; this.camMode = 'follow'; this.camTarget = this.ai; this.walker = this.ai;
    // lawan masuk lebih dulu (tradisi), lalu pemain
    this.walker = this.ai; this.camTarget = this.ai; this.phase = 'walkA';
    this.spot.visible = true;
    audio.startMusic('walkout'); audio.cheer(0.6, 3);
    this.ui.cinema(true);
    this.ui.caption('', `Memasuki arena dari sudut biru... ${this.cfg.opponent.name}!`);
    audio.say(`Dari sudut biru, ${this.cfg.opponent.name}!`, 1, 0.7);
    this.ui.skip(true, () => this.skipToFight());
  }

  skipToFight() {
    this.ui.skip(false); this.ui.cinema(false); this.ui.caption(''); this.ui.clearVs();
    this.spot.visible = false;
    audio.stopMusic(); audio.stopSpeech();
    for (const [c, sg] of [[this.player, 1], [this.ai, -1]]) { c.path = null; c.pos.set(sg * 1.2, 0, sg * 1.0); c.yaw = sg > 0 ? -2.3 : 0.85; c.anim.snap('guard'); }
    this.ref.pos.set(0, 0, -1.6);
    this.camInit = false;
    this.beginRound();
  }

  beginRound() {
    this.phase = 'ready'; this.phaseT = 0; this.clock = this.roundTime; this.camMode = 'fight'; this.tenWarn = false;
    for (const c of [this.player, this.ai]) { c.scripted = true; c.anim.setBase('guard'); c.state = 'idle'; c.atk = null; c.kdRound = 0; c.buffer = null; }
    this.ui.banner(`RONDE ${this.round}`, this.round === this.rounds ? 'RONDE TERAKHIR' : '', '', 1300);
    audio.say(`Ronde ${this.round}`, 1.05, 0.7);
    this.ref.anim.setBase('refStop');
    this.ui.showHud(true);
  }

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
    this.comm.say('knockdown', { a: this.comm.name(att), v: this.comm.name(victim) }, 2);
    this.addLog(`KNOCKDOWN! ${victim.data.name} dijatuhkan ${att.data.name}`);
    this.shake(0.12);
    const finalKO = victim.knockdowns >= 3;
    const chinF = victim.s.chin / 100;
    const deep = victim.hp <= 0 ? 1 : 0.5;
    this.kdWillRise = !finalKO && Math.random() < clamp(0.85 - victim.knockdowns * 0.25 + chinF * 0.2 - deep * 0.15, 0.1, 0.95);
    this.kdRiseAt = this.kdWillRise ? Math.floor(rand(3, 8)) : 99;
    this.mash = 0; this.mashNeed = 14 + victim.knockdowns * 8;
    if (victim.isPlayer) this.ui.showMash(true, finalKO ? 'TKO...' : 'KETUK TOMBOL CEPAT UNTUK BANGKIT!');
  }
  playerMash() {
    if (this.phase === 'knockdown' && this.kdVictim === this.player && this.player.knockdowns < 3) { this.mash++; this.ui.mashProgress(this.mash / this.mashNeed); }
  }

  endFight(winner, method) {
    if (this.result) return;
    this.phase = 'end'; this.phaseT = 0;
    const loser = winner === this.player ? this.ai : this.player;
    this.winner = winner; this.loser = loser;
    winner.anim.clip = null; winner.anim.setBase('victory'); winner.state = 'win';
    if (loser.state !== 'down') { loser.anim.setBase('dejected'); loser.state = 'ko'; }
    winner.scripted = true; loser.scripted = true;
    audio.bell(3); audio.cheer(1, 4);
    this.comm.cd = 0; this.comm.say(method === 'Keputusan' ? 'decision' : 'ko', { a: this.comm.name(winner) }, 2);
    this.ref.anim.setBase('refStop');
    this.exc = 1;
    const isWin = winner === this.player;
    this.result = { win: isWin, method, round: this.round, time: this.roundTime - this.clock, pStats: this.player.stats, aStats: this.ai.stats, cards: this.cards, log: this.log.slice() };
    this.ui.showHud(false);
    this.ui.banner(method === 'KO' ? 'K.O.!' : method === 'TKO' ? 'T.K.O.!' : 'KEPUTUSAN JURI', isWin ? 'KAMU MENANG!' : 'KAMU KALAH', isWin ? 'gold' : 'red', 2400);
    this.addLog(`Pertarungan selesai: ${winner.data.name} menang ${method}`);
    this.ui.skip(true, () => this.finish());
  }
  finish() {
    if (this.finished) return; this.finished = true;
    this.ui.skip(false); this.ui.cinema(false); this.ui.caption('');
    this.game.onFightEnd(this.result);
  }

  scoreRound() {
    const r = this.round;
    const pd = this.player.stats.roundDmg[r], ad = this.ai.stats.roundDmg[r];
    for (const j of this.judges) {
      const pp = pd * rand(0.85, 1.15), aa = ad * rand(0.85, 1.15);
      let ps = 10, as = 10;
      if (pp > aa) as = 9; else if (aa > pp) ps = 9; else if (Math.random() < 0.5) as = 9; else ps = 9;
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
    this.result.cards = this.cards;
  }

  // pelatih di sudut memberi instruksi
  coachTip() {
    const P = this.player, A = this.ai;
    let k = 'idle';
    if (P.sp >= 100) k = 'special';
    
    else if (A.hp < A.maxHp * 0.3) k = 'oppLow';
    else if (P.hp < P.maxHp * 0.4 || P.state === 'hit') k = 'hurt';
    const txt = pick(COACH_TIPS[k]);
    this.ui.coachSay(txt);
    this.coachP.anim.play(Math.random() < 0.5 ? 'shout' : 'clap', 1.2);
    if (Math.random() < 0.5) this.coachA.anim.play('shout', 1.2);
  }

  // ===================== UPDATE =====================
  update(rdt) {
    if (this.slowT > 0) { this.slowT -= rdt; if (this.slowT <= 0) this.timeScale = 1; }
    const dt = Math.min(0.05, rdt) * this.timeScale;
    this.time += dt; this.phaseT += rdt;
    const P = this.player, A = this.ai, R = this.arena.R;
    this.comm.update(rdt);

    switch (this.phase) {
      case 'walkA': case 'walkP': {
        const w = this.walker;
        w.anim.setBase(w.path && w.path.length <= 1 ? 'walkin' : 'walkin');
        const done = followPath(w, rdt);
        this.spot.target.position.copy(w.pos); this.spot.position.set(w.pos.x * 0.7, 12, w.pos.z * 0.7);
        if (done || this.phaseT > 14) {
          w.anim.play('wave', 1.4);
          if (this.phase === 'walkA') {
            this.phase = 'walkP'; this.phaseT = 0; this.walker = P; this.camTarget = P;
            this.ui.caption('', `Dan dari sudut merah... ${this.cfg.player.name}!`);
            audio.say(`Dari sudut merah, ${this.cfg.player.name}!`, 1, 0.7); audio.cheer(1, 3);
          } else {
            this.phase = 'intro'; this.phaseT = 0; this.camMode = 'orbit'; this.orbitC = new THREE.Vector3(0, 1.2, 0);
            this.spot.visible = false; this.ui.caption('');
            this.ui.vsIntro(this.cfg, () => this.skipToFight());
            audio.cheer(0.9, 3);
            if (this.cfg.announce) audio.say(this.cfg.announce, 1.0, 0.7);
            P.anim.setBase('taunt'); A.anim.setBase('taunt');
          }
        }
        // petarung yang sudah masuk menunggu di dalam ring
        if (this.phase === 'walkP' && A.path && A.path.length === 0) A.anim.setBase('walkin');
        break;
      }
      case 'intro':
        if (this.phaseT > 4.5) {
          this.ui.clearVs(); this.phase = 'refcall'; this.phaseT = 0; this.camMode = 'refcall';
          P.anim.setBase('faceoff'); A.anim.setBase('faceoff');
          this.ui.caption('Wasit', 'Bertarung yang bersih. Ikuti aba-aba saya. Lindungi diri setiap saat!');
          audio.say('Bertarung yang bersih, ikuti aba-aba saya', 1.1, 0.7);
        }
        break;
      case 'refcall':
        walkTo(P, 0.42, 0.0, 1.2, rdt, false); P.yaw = lerpAngle(P.yaw, -Math.PI / 2, rdt * 6);
        walkTo(A, -0.42, 0.0, 1.2, rdt, false); A.yaw = lerpAngle(A.yaw, Math.PI / 2, rdt * 6);
        walkTo(this.ref, 0, -0.75, 1.2, rdt, false); this.ref.yaw = lerpAngle(this.ref.yaw, 0, rdt * 6);
        if (this.phaseT > 0.5 && !this.ref.anim.playing && this.phaseT < 3) this.ref.anim.play('talk', 1.2);
        if (this.phaseT > 3.6) {
          this.ui.caption(''); this.ui.cinema(false); this.ui.skip(false);
          audio.stopMusic(); P.anim.setBase('guard'); A.anim.setBase('guard');
          this.camInit = false;
          this.beginRound();
        }
        break;
      case 'ready': {
        walkTo(P, 1.2, 1.0, 1.6, rdt, false); walkTo(A, -1.2, -1.0, 1.6, rdt, false);
        for (const c of [P, A]) c.yaw = lerpAngle(c.yaw, Math.atan2(c.opp.pos.x - c.pos.x, c.opp.pos.z - c.pos.z), rdt * 6);
        if (this.phaseT > 1.6 && !this.bellRung) { this.bellRung = true; audio.bell(1); this.ui.banner('FIGHT!', '', 'gold', 800); audio.say('Fight!', 1.1, 0.6); audio.cheer(0.7, 2); setTimeout(() => { if (this.phase === 'fight') this.comm.say(this.round === this.rounds && this.rounds > 1 ? 'startLast' : 'start', { round: this.round }, 2); }, 1300); }
        if (this.phaseT > 2.0) {
          this.phase = 'fight'; this.bellRung = false; this.ref.anim.setBase('refIdle');
          for (const c of [P, A]) { c.scripted = false; c.pos.y = 0; }
        }
        break;
      }
      case 'fight':
        this.clock -= dt;
        if (!this.tenWarn && this.clock <= 10) { this.tenWarn = true; audio.clapper(3); this.ui.toast('10 DETIK TERAKHIR!'); this.comm.say('ten', {}, 1); }
        this.tipT -= rdt;
        if (this.tipT <= 0) { this.tipT = rand(7, 11); this.coachTip(); }
        if (this.clock <= 0) {
          this.clock = 0; this.scoreRound();
          audio.bell(2);
          if (this.round >= this.rounds) this.decision();
          else {
            this.phase = 'roundEnd'; this.phaseT = 0;
            this.ui.banner(`AKHIR RONDE ${this.round}`, '', '', 1500); audio.cheer(0.5, 2);
            this.addLog(`Ronde ${this.round} selesai`);
            { const pd = P.stats.roundDmg[this.round], ad = A.stats.roundDmg[this.round];
              this.comm.cd = 0; this.comm.say('roundEnd', { round: this.round }, 2);
              setTimeout(() => this.comm.say(Math.abs(pd - ad) < 6 ? 'roundEven' : 'roundLead', { x: this.comm.name(pd > ad ? P : A) }, 2), 3300); }
            for (const c of [P, A]) { c.scripted = true; c.state = 'idle'; c.atk = null; c.block(false); c.blocking = false; c.anim.clip = null; c.anim.setBase('walkin'); }
            this.ref.anim.setBase('refStop');
          }
        }
        this.brain.update(dt);
        break;
      case 'roundEnd': {
        // berjalan ke sudut masing-masing
        const cp = this.cornerPos;
        const a1 = walkTo(P, cp.p.x - 0.15, cp.p.z - 0.15, 1.5, rdt);
        const a2 = walkTo(A, cp.a.x + 0.15, cp.a.z + 0.15, 1.5, rdt);
        walkTo(this.ref, 2.2, -2.2, 1.2, rdt);
        if (this.phaseT > 0.8) { this.stoolP.visible = this.stoolA.visible = true; }
        // pelatih naik ke apron
        walkTo(this.coachP, this.arena.P + 0.42, this.arena.P - 0.05, 1.6, rdt); this.coachP.pos.y += (0 - this.coachP.pos.y) * Math.min(1, rdt * 3);
        walkTo(this.coachA, -(this.arena.P + 0.42), -(this.arena.P - 0.05), 1.6, rdt); this.coachA.pos.y += (0 - this.coachA.pos.y) * Math.min(1, rdt * 3);
        if ((a1 && a2) || this.phaseT > 3.5) this.enterCorner();
        break;
      }
      case 'corner': {
        this.cornerT -= rdt;
        this.ui.cornerTimer(Math.max(0, Math.ceil(this.cornerT)));
        const k = Math.min(1, rdt * 0.5);
        for (const c of [P, A]) { c.hp = Math.min(c.maxHp, c.hp + c.restHp * rdt / 12); c.stam += (100 - c.stam) * k; }
        if (Math.random() < rdt * 0.4) this.coachP.anim.play('talk', 1.2);
        if (this.ringGirl) {
          // berkeliling ring sambil mengangkat kartu ronde
          const g = this.ringGirl, a = this.phaseT * 0.42 + 2.4, r = 1.45;
          g.pos.set(Math.cos(a) * r, 0, Math.sin(a) * r);
          g.yaw = Math.atan2(-Math.sin(a), Math.cos(a)); g.anim.move.f = 0.7;
          if (Math.random() < rdt * 0.25) g.anim.play('ringWave', 1.4);
        }
        if (this.cornerT <= 0) this.leaveCorner();
        break;
      }
      case 'knockdown': {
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
            this.addLog(`${v.data.name} bangkit di hitungan ${this.count}`);
            this.comm.cd = 0; this.comm.say('rise', { v: this.comm.name(v) }, 2);
          } else if (this.count >= 10) {
            this.ui.showMash(false);
            this.endFight(this.kdAttacker, v.knockdowns >= 3 ? 'TKO' : 'KO');
          }
        }
        break;
      }
      case 'rise':
        if (this.phaseT > 1.6) { this.kdVictim.state = 'idle'; this.phase = 'fight'; this.ui.banner('LANJUT!', '', '', 600); this.ref.anim.setBase('refIdle'); audio.whistle(0.3); }
        break;
      case 'end': {
        const L = this.loser;
        if (this.phaseT > 2.4 && !this.verdictStarted) {
          this.verdictStarted = true; this.phase = 'verdict'; this.phaseT = 0; this.camMode = 'front';
          if (L.state === 'down') { L.anim.setBase('dejected'); L.anim.play('getup', 1.2); L.anim.bodyK = 8; }
          this.winner.anim.setBase('walkin');
          this.ui.cinema(true);
        }
        break;
      }
      case 'verdict': {
        const W = this.winner, L = this.loser;
        const D = this.camDir(), rgt = this.camRight();
        const face = Math.atan2(-D.x, -D.z);
        const c = new THREE.Vector3(0, 0, 0);
        const ok1 = walkTo(this.ref, c.x, c.z, 1.4, rdt);
        const wp = c.clone().addScaledVector(rgt, -0.55), lp = c.clone().addScaledVector(rgt, 0.75);
        const ok2 = walkTo(W, wp.x, wp.z, 1.3, rdt);
        const ok3 = this.phaseT > 1.2 ? walkTo(L, lp.x, lp.z, 1.0, rdt) : false;
        if (ok1) this.ref.yaw = lerpAngle(this.ref.yaw, face, rdt * 5);
        if (ok2) W.yaw = lerpAngle(W.yaw, face, rdt * 5);
        if (ok3) L.yaw = lerpAngle(L.yaw, face, rdt * 5);
        if (this.phaseT > 2.4 && !this.raised) {
          this.raised = true;
          this.ref.anim.setBase('refRaise'); W.anim.setBase('raiseL'); L.anim.setBase('dejected');
          this.ui.caption('Ring Announcer', `Dan pemenangnya... ${W.data.name.toUpperCase()}!`);
          audio.say(`Dan pemenangnya, ${W.data.name}!`, 0.95, 0.7); audio.cheer(1, 4); audio.impact();
          if (W === this.player) this.celebrate(W, face, rgt);
        }
        if (this.phaseT > 6) {
          if (this.cfg.title && W === this.player) this.startBelt();
          else this.finish();
        }
        break;
      }
      case 'belt': {
        if (this.belt) {
          const lh = new THREE.Vector3(), rh = new THREE.Vector3();
          this.winner.J.lHand.getWorldPosition(lh); this.winner.J.rHand.getWorldPosition(rh);
          const mid = lh.add(rh).multiplyScalar(0.5);
          this.belt.position.copy(mid); this.belt.position.y += 0.06;
          this.belt.rotation.set(0, this.winner.yaw, 0);
        }
        if (this.phaseT > 7.5) this.finish();
        break;
      }
    }

    // pisahkan petarung saat bertarung
    if (this.phase === 'fight' || this.phase === 'rise' || this.phase === 'knockdown') {
      const dv = A.pos.clone().sub(P.pos); dv.y = 0; const dist = dv.length();
      if (dist < 0.8 && P.state !== 'down' && A.state !== 'down') { dv.normalize().multiplyScalar((0.8 - dist) / 2); A.pos.add(dv); P.pos.sub(dv); }
    }
    if (this.phase === 'knockdown') {
      const att = this.kdAttacker;
      const away = att.pos.clone().sub(this.kdVictim.pos).setY(0); if (away.length() < 2.2) att.pos.addScaledVector(away.normalize(), dt * 1.2);
    }
    P.update(dt); A.update(dt);
    this.updateRef(dt);
    this.coachP.update(rdt); this.coachA.update(rdt);
    for (const g of this.extras) if (g.root.visible) g.update(rdt);
    // pelatih menghadap ring
    if (this.phase === 'fight' || this.phase === 'ready') {
      for (const [c, sp] of [[this.coachP, this.coachSpot.p], [this.coachA, this.coachSpot.a]]) {
        walkTo(c, sp.x, sp.z, 1.5, rdt, false); c.pos.y += (sp.y - c.pos.y) * Math.min(1, rdt * 3);
        const tgt = (c === this.coachP ? P : A).pos;
        c.yaw = lerpAngle(c.yaw, Math.atan2(tgt.x - c.pos.x, tgt.z - c.pos.z), rdt * 4);
      }
    }
    this.fx.update(dt);
    this.exc += ((this.phase === 'fight' ? this.crowdBase * 0.5 : 0.6) - this.exc) * Math.min(1, rdt * 0.4);
    this.arena.update(rdt, this.exc);
    this.updateCamera(rdt);
    this.ui.updateHud(this);
  }

  enterCorner() {
    const P = this.player, A = this.ai, cp = this.cornerPos;
    this.phase = 'corner'; this.phaseT = 0; this.cornerT = 15; this.camMode = 'corner';
    for (const [c, pos] of [[P, cp.p], [A, cp.a]]) {
      c.pos.set(pos.x, 0, pos.z); c.yaw = Math.atan2(-pos.x, -pos.z); c.anim.move.f = 0; c.anim.setBase('sitCorner');
      c.restHp = c.maxHp * (0.08 + c.s.stamina / 1000) * (c.tactic === 'defend' ? 1.3 : 1);
    }
    for (const [co, f] of [[this.coachP, P], [this.coachA, A]]) {
      co.pos.y = 0; co.yaw = Math.atan2(f.pos.x - co.pos.x, f.pos.z - co.pos.z); co.anim.setBase('massage');
    }
    this.coachP.anim.setBase('massage');
    this.ref.anim.setBase('refIdle');
    this.ui.showHud(false);
    this.ui.cornerPanel(this, (tac) => { P.tactic = tac; }, () => this.leaveCorner());
    audio.setCrowd(this.crowdBase * 0.6, 0.05);
    setTimeout(() => { if (this.phase === 'corner') P.anim.play('drink', 1.6); }, 1500);
    if (this.ringGirl) { this.ringGirl.root.visible = true; this.ringGirl.J.setCard && this.ringGirl.J.setCard('RONDE ' + (this.round + 1)); this.ringGirl.anim.setBase('ringCard'); }
  }
  leaveCorner() {
    if (this.phase !== 'corner') return;
    this.ui.hideCorner();
    if (this.ringGirl) this.ringGirl.root.visible = false;
    this.stoolP.visible = this.stoolA.visible = false;
    for (const co of [this.coachP, this.coachA]) co.anim.setBase('coachIdle');
    this.coachP.pos.copy(this.coachSpot.p); this.coachA.pos.copy(this.coachSpot.a);
    audio.setCrowd(this.crowdBase * 0.8, this.crowdBase * 0.3);
    this.round++;
    this.camInit = false;
    this.beginRound();
    this.ui.coachSay(this.player.tactic === 'attack' ? 'Ingat: tekan terus dari awal ronde!' : this.player.tactic === 'defend' ? 'Ingat: jaga guard, cari counter!' : 'Ingat: tetap tenang dan pakai jab!');
  }

  // ring girl & pacar naik ke ring untuk foto bersama juara
  celebrate(W, face, rgt) {
    if (this.celebrated) return; this.celebrated = true;
    const D = this.camDir();
    const back = D.clone().multiplyScalar(-0.25);
    const mk = (app, outfit, pose, side, dist) => {
      const p = new Person(app, outfit, pose);
      p.pos.copy(W.pos).addScaledVector(rgt, side * dist).add(back); p.pos.y = 0; p.yaw = face + side * -0.35;
      this.scene.add(p.root); this.extras.push(p); return p;
    };
    if (this.ringGirl) this.ringGirl.root.visible = false;
    this.cheer1 = mk(ringGirlApp(this.girlSeed + 1), 'ringgirl', 'ringPose', -1, this.cfg.partner ? 1.15 : 0.75);
    this.cheer2 = mk(ringGirlApp(this.girlSeed + 2), 'ringgirl', 'ringSide', 1, 0.62);
    if (this.cfg.partner) {
      const pt = mk(this.cfg.partner, 'dress', 'selfie', -1, 0.42);
      pt.pos.add(D.clone().multiplyScalar(0.2));
      this.ui.toast(`${this.cfg.partnerName || 'Pacarmu'} naik ke ring untuk foto bareng!`, 2600);
    }
    this.fx && this.fx.flashes && (this.fx.flashes = 1);
  }

  startBelt() {
    this.phase = 'belt'; this.phaseT = 0; this.camMode = 'orbit'; this.orbitC = this.winner.pos.clone().setY(1.4);
    this.belt = makeBelt(); this.scene.add(this.belt);
    this.winner.anim.setBase('belt'); this.ref.anim.setBase('refIdle');
    this.fx.startConfetti(this.winner.pos);
    this.ui.caption('', `${this.winner.data.name} — ${this.cfg.title.toUpperCase()}!`);
    this.ui.banner('JUARA BARU!', this.cfg.title.toUpperCase(), 'gold', 3500);
    audio.cheer(1, 6); audio.bell(3); audio.startMusic('walkout');
  }

  updateRef(dt) {
    const r = this.ref, P = this.player, A = this.ai;
    if (['fight', 'knockdown', 'rise', 'ready'].includes(this.phase)) {
      const mid = P.pos.clone().add(A.pos).multiplyScalar(0.5);
      let target;
      if (this.phase === 'knockdown' && this.kdVictim) {
        const v = this.kdVictim.pos;
        target = v.clone().add(new THREE.Vector3(Math.sin(this.kdVictim.yaw) * -1.2, 0, Math.cos(this.kdVictim.yaw) * -1.2).add(this.camRight().multiplyScalar(0.8)));
        r.anim.setBase('refCount');
        if (this.countT < 0.2) r.anim.cur.rSh[0] = -1.7; else r.anim.cur.rSh[0] += (-0.3 - r.anim.cur.rSh[0]) * 0.1;
      } else target = mid.clone().add(this.camDir().multiplyScalar(1.9));
      const R = this.arena.R - 0.3;
      target.x = clamp(target.x, -R, R); target.z = clamp(target.z, -R, R);
      const d = target.clone().sub(r.pos); d.y = 0;
      const L = d.length();
      if (L > 0.05) r.pos.addScaledVector(d.normalize(), Math.min(L, dt * 2.6));
      r.anim.move.f = L > 0.15 ? 0.6 : 0;
      const look = (this.phase === 'knockdown' && this.kdVictim ? this.kdVictim.pos : mid).clone().sub(r.pos);
      r.yaw = Math.atan2(look.x, look.z);
    }
    r.update(dt);
  }

  camDir() { const a = this.camAngle ?? 0; return new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); }
  camRight() { const d = this.camDir(); return new THREE.Vector3(-d.z, 0, d.x); }

  updateCamera(dt) {
    const P = this.player, A = this.ai, cam = this.cam;
    const mid = P.pos.clone().add(A.pos).multiplyScalar(0.5);
    const ax = A.pos.clone().sub(P.pos).setY(0); const sep = ax.length() || 1; ax.normalize();
    const D = new THREE.Vector3(ax.z, 0, -ax.x);
    const targetAngle = Math.atan2(D.x, D.z);
    let pos, look, kp = 3.2, kl = 4.5;
    switch (this.camMode) {
      case 'follow': {
        const w = this.camTarget;
        const fwd = new THREE.Vector3(Math.sin(w.yaw), 0, Math.cos(w.yaw));
        const side = new THREE.Vector3(fwd.z, 0, -fwd.x);
        pos = w.pos.clone().addScaledVector(fwd, 3.0).addScaledVector(side, 1.0); pos.y = w.pos.y + 1.55;
        look = w.pos.clone(); look.y = w.pos.y + 1.35;
        kp = 2.5;
        break;
      }
      case 'orbit': {
        const t = this.phaseT;
        const a = (this.camAngle ?? 0) + Math.PI * 0.3 - t * 0.18;
        const r = this.phase === 'belt' ? 3.2 - Math.min(1, t * 0.2) : 5.2 - t * 0.2;
        pos = new THREE.Vector3(this.orbitC.x - Math.sin(a) * r, this.orbitC.y + 0.2 + t * 0.04, this.orbitC.z - Math.cos(a) * r);
        look = this.orbitC.clone();
        break;
      }
      case 'refcall': {
        pos = new THREE.Vector3(0.2, 1.6, 2.6); look = new THREE.Vector3(0, 1.4, -0.2); kp = 2;
        if (this.phaseT > 2) { pos.set(1.1, 1.62, 0.6); look.set(-0.3, 1.55, 0); }
        break;
      }
      case 'corner': {
        const c = this.cornerPos.p;
        pos = new THREE.Vector3(c.x - 2.3, 1.45, c.z - 1.4); look = new THREE.Vector3(c.x, 0.85, c.z);
        kp = 2.5;
        break;
      }
      case 'front': {
        const d = this.camDir();
        pos = new THREE.Vector3(-d.x * 3.4, 1.55, -d.z * 3.4); look = new THREE.Vector3(0, 1.35, 0);
        kp = 2;
        break;
      }
      default: {
        if (this.camAngle == null || !this.camInit) { if (this.camAngle == null) this.camAngle = targetAngle; }
        this.camAngle = lerpAngle(this.camAngle, targetAngle, 1 - Math.exp(-1.8 * dt));
        const dir = this.camDir();
        let dist = 3.6 + sep * 0.75, h = 1.75;
        look = mid.clone(); look.y = 1.1;
        if (this.phase === 'end') { dist = 3.6; h = 1.4; const w = this.winner || P; look = w.pos.clone(); look.y = 1.25; }
        if (this.phase === 'knockdown') { dist = 4.2; h = 2.1; look = this.kdVictim.pos.clone().lerp(mid, 0.4); look.y = 0.6; }
        pos = look.clone().addScaledVector(dir, -dist); pos.y = h;
        const out = Math.max(Math.abs(pos.x), Math.abs(pos.z)) - (this.arena.R + 0.2);
        if (out > 0) pos.y += Math.min(0.9, out * 0.6);
      }
    }
    if (this.camAngle == null) this.camAngle = targetAngle;
    if (!this.camInit) { this.camPos.copy(pos); this.camLook.copy(look); this.camInit = true; }
    this.camPos.lerp(pos, 1 - Math.exp(-kp * dt));
    this.camLook.lerp(look, 1 - Math.exp(-kl * dt));
    cam.position.copy(this.camPos);
    if (this.shakeAmt > 0.001) {
      cam.position.x += (Math.random() - 0.5) * this.shakeAmt; cam.position.y += (Math.random() - 0.5) * this.shakeAmt;
      this.shakeAmt *= Math.pow(0.002, dt);
    }
    cam.lookAt(this.camLook);
  }

  input(inp) {
    const P = this.player;
    if (this.phase !== 'fight') { P.moveIn.f = 0; P.moveIn.s = 0; return; }
    P.moveIn.f = inp.x; P.moveIn.s = -inp.y;
    P.block(inp.block);
  }
  dispose() {
    this.fx.clear();
    this.arena.dispose();
    for (const c of [this.player, this.ai, this.ref, this.coachP, this.coachA, ...(this.extras || [])]) if (c) disposeObject(c.root);
  }
}
