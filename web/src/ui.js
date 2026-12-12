// Overlay UI: HUD, banner, toast, kontrol sentuh
import { countryById, styleById } from './data.js';

const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class UI {
  constructor(game) {
    this.game = game;
    this.root = $('ui'); this.hud = $('hud'); this.ctrl = $('controls');
    this.bannerEl = $('banner'); this.toastEl = $('toast'); this.fadeEl = $('fade');
    this.handlers = {};
    this.root.addEventListener('click', e => {
      const el = e.target.closest('[data-a]');
      if (!el || !this.root.contains(el)) return;
      const fn = this.handlers[el.dataset.a];
      if (fn) { this.game.audio.click(); fn(el.dataset, el); }
    });
  }

  screen(html, handlers = {}) {
    this.handlers = handlers;
    this.root.innerHTML = html;
  }
  clear() { this.root.innerHTML = ''; this.handlers = {}; }

  modal(title, text, buttons) {
    const div = document.createElement('div');
    div.className = 'modal';
    div.innerHTML = `<div class="panel"><h2>${title}</h2><p>${text}</p><div class="row">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('')}</div></div>`;
    div.addEventListener('click', e => {
      const b = e.target.closest('[data-i]'); if (!b) return;
      this.game.audio.click();
      div.remove();
      const fn = buttons[+b.dataset.i].fn; if (fn) fn();
    });
    this.root.appendChild(div);
    this.modalEl = div;
    return div;
  }
  closeModal() { if (this.modalEl && this.modalEl.parentNode) { this.modalEl.remove(); this.modalEl = null; return true; } return false; }

  fade(on) { this.fadeEl.classList.toggle('on', on); }

  banner(text, sub = '', cls = '', ms = 1200) {
    clearTimeout(this.bannerT);
    this.bannerEl.innerHTML = `<div class="b1 ${cls}">${esc(text)}</div>${sub ? `<div class="b2">${esc(sub)}</div>` : ''}`;
    this.bannerT = setTimeout(() => { this.bannerEl.innerHTML = ''; }, ms);
  }
  toast(msg, ms = 1600) {
    clearTimeout(this.toastT);
    this.toastEl.innerHTML = `<div>${esc(msg)}</div>`;
    this.toastT = setTimeout(() => { this.toastEl.innerHTML = ''; }, ms);
  }

  // ===== HUD =====
  buildHud(fight) {
    const p = fight.cfg.player, o = fight.cfg.opponent;
    const cp = countryById(p.country), co = countryById(o.country);
    this.hud.innerHTML = `
    <div class="hudtop">
      <div class="fbox">
        <div class="fname">${cp.flag} ${esc(p.name)}<small>${esc(styleById(p.style).name)}</small></div>
        <div class="hp"><i class="lag" id="hpLagP"></i><i class="cur" id="hpP"></i></div>
        <div class="st"><i id="stP"></i></div>
        <div class="sp" id="spP">${'<i></i>'.repeat(5)}</div>
      </div>
      <div class="clock"><div class="t" id="clk">90</div><div class="rd" id="rnd">RONDE 1</div></div>
      <div class="fbox r">
        <div class="fname"><small>${esc(styleById(o.style).name)}</small>${esc(o.name)} ${co.flag}</div>
        <div class="hp"><i class="lag" id="hpLagA"></i><i class="cur" id="hpA"></i></div>
        <div class="st"><i id="stA"></i></div>
        <div class="sp" id="spA">${'<i></i>'.repeat(5)}</div>
      </div>
    </div>
    <div class="combo l" id="comboP"></div><div class="combo r" id="comboA"></div>
    <div class="mash" id="mash"><div id="mashT"></div><div class="bar"><i id="mashBar" style="width:0%"></i></div></div>`;
    const pb = document.createElement('button'); pb.className = 'pausebtn'; pb.textContent = 'II';
    pb.addEventListener('pointerdown', e => { e.stopPropagation(); this.game.pause(); });
    this.hud.appendChild(pb);
    this.h = { hpP: $('hpP'), hpA: $('hpA'), lagP: $('hpLagP'), lagA: $('hpLagA'), stP: $('stP'), stA: $('stA'), spP: $('spP').children, spA: $('spA').children, clk: $('clk'), rnd: $('rnd') };
    this.last = {};
  }
  clearHud() { this.hud.innerHTML = ''; this.h = null; this.ctrl.innerHTML = ''; this.hud.style.visibility = ''; this.ctrl.style.visibility = ''; }
  _set(el, key, w) {
    const v = Math.round(w * 1000) / 10;
    if (this.last[key] !== v) { this.last[key] = v; el.style.width = v + '%'; }
  }
  updateHud(f) {
    const h = this.h; if (!h) return;
    const P = f.player, A = f.ai;
    this._set(h.hpP, 'hpP', Math.max(0, P.hp / P.maxHp)); this._set(h.lagP, 'lagP', Math.max(0, P.hp / P.maxHp));
    this._set(h.hpA, 'hpA', Math.max(0, A.hp / A.maxHp)); this._set(h.lagA, 'lagA', Math.max(0, A.hp / A.maxHp));
    h.hpP.classList.toggle('low', P.hp < P.maxHp * 0.3); h.hpA.classList.toggle('low', A.hp < A.maxHp * 0.3);
    this._set(h.stP, 'stP', P.stam / 100); this._set(h.stA, 'stA', A.stam / 100);
    for (let i = 0; i < 5; i++) { h.spP[i].classList.toggle('on', P.sp >= (i + 1) * 20); h.spA[i].classList.toggle('on', A.sp >= (i + 1) * 20); }
    const c = Math.ceil(f.clock);
    if (this.last.clk !== c) { this.last.clk = c; h.clk.textContent = c; }
    if (this.last.rnd !== f.round) { this.last.rnd = f.round; h.rnd.textContent = `RONDE ${f.round}/${f.rounds}`; }
    if (this.btnSpecial) this.btnSpecial.classList.toggle('ready', P.sp >= 100);
  }
  combo(isPlayer, n) {
    const el = $(isPlayer ? 'comboP' : 'comboA'); if (!el) return;
    el.textContent = `${n} HIT COMBO!`; el.classList.add('on');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 900);
  }
  showMash(on, text = '') {
    const m = $('mash'); if (!m) return;
    m.classList.toggle('on', on); $('mashT').textContent = text; $('mashBar').style.width = '0%';
  }
  mashProgress(k) { const b = $('mashBar'); if (b) b.style.width = Math.min(100, k * 100) + '%'; }

  vsIntro(cfg, onSkip) {
    const p = cfg.player, o = cfg.opponent;
    const cp = countryById(p.country), co = countryById(o.country);
    const rec = r => r ? `${r.w}-${r.l}${r.d ? '-' + r.d : ''} (${r.ko} KO)` : '';
    const div = document.createElement('div');
    div.className = 'vsbig'; div.id = 'vs';
    div.innerHTML = `
      <div class="side"><div class="nn">"${esc(p.nick || 'Rookie')}"</div><div class="nm">${esc(p.name)}</div><div class="rec">${cp.flag} ${esc(cp.name)} • ${esc(styleById(p.style).name)}<br>Rekor ${rec(p.record)}</div></div>
      <div class="vs">VS</div>
      <div class="side r"><div class="nn">"${esc(o.nick || '')}"</div><div class="nm">${esc(o.name)}</div><div class="rec">${esc(styleById(o.style).name)} • ${esc(co.name)} ${co.flag}<br>Rekor ${rec(o.record)}</div></div>
      <button class="btn ghost skip">LEWATI ▶</button>`;
    div.querySelector('.skip').addEventListener('click', () => { this.game.audio.click(); onSkip(); });
    if (cfg.eventName) { const t = document.createElement('div'); t.style.cssText = 'position:absolute;top:1.2em;left:0;right:0;text-align:center;font-weight:900;font-style:italic;font-size:1.4em;letter-spacing:.1em;color:#ffd24a;text-shadow:0 2px 8px #000'; t.textContent = cfg.eventName; div.appendChild(t); }
    if (cfg.trash) { const t = document.createElement('div'); t.style.cssText = 'position:absolute;bottom:4.5em;left:0;right:0;text-align:center;font-weight:800;font-style:italic;font-size:1.1em;text-shadow:0 2px 8px #000'; t.textContent = `${o.name}: ${cfg.trash}`; div.appendChild(t); }
    this.root.innerHTML = ''; this.root.appendChild(div);
    this.hud.style.visibility = 'hidden'; this.ctrl.style.visibility = 'hidden';
  }
  clearVs() { const v = $('vs'); if (v) v.remove(); this.hud.style.visibility = ''; this.ctrl.style.visibility = ''; }
}

// ===== Kontrol sentuh + keyboard =====
export class Controls {
  constructor(game) {
    this.game = game;
    this.state = { x: 0, y: 0, block: false };
    this.keys = {};
    window.addEventListener('keydown', e => this.key(e, true));
    window.addEventListener('keyup', e => this.key(e, false));
  }
  key(e, down) {
    if (e.target && e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (this.keys[k] === down) return;
    this.keys[k] = down;
    const f = this.game.fight;
    if (k === 'escape' && down) { this.game.back(); return; }
    if (!f) return;
    if (down) {
      if (f.phase === 'knockdown') f.playerMash();
      if (k === 'j') f.player.attack('jab');
      if (k === 'k') f.player.attack('hook');
      if (k === 'l') f.player.attack('kick');
      if (k === ' ') f.player.dodge();
      if (k === 'u') f.player.special();
    }
    this.kbAxes();
  }
  kbAxes() {
    const K = this.keys;
    if (this.touchActive) return;
    this.state.x = (K['d'] || K['arrowright'] ? 1 : 0) - (K['a'] || K['arrowleft'] ? 1 : 0);
    this.state.y = (K['s'] || K['arrowdown'] ? 1 : 0) - (K['w'] || K['arrowup'] ? 1 : 0);
    this.state.block = !!(K['i'] || K['shift'] || this.touchBlock);
  }

  build(fight) {
    const c = this.game.ui.ctrl;
    const kick = fight.player.style.kick;
    c.innerHTML = `
      <div class="joy" id="joy"><div class="joybase" id="joybase"><div class="joyknob" id="joyknob"></div></div></div>
      <div class="abtns" id="abtns">
        <div class="ab" data-b="block" style="right:1.2em;bottom:1.2em;width:6.2em;height:6.2em"><b>🛡</b>BLOK</div>
        <div class="ab" data-b="jab" style="right:8.2em;bottom:1.3em;width:6.6em;height:6.6em"><b>👊</b>JAB</div>
        <div class="ab" data-b="hook" style="right:1.4em;bottom:8.2em;width:6.6em;height:6.6em"><b>💥</b>HOOK</div>
        <div class="ab" data-b="kick" style="right:8.9em;bottom:8.9em;width:5.6em;height:5.6em"><b>${kick ? '🦵' : '⤴'}</b>${kick ? 'TENDANG' : 'UPPER'}</div>
        <div class="ab" data-b="dodge" style="right:15.6em;bottom:1.4em;width:5em;height:5em"><b>↩</b>HINDAR</div>
        <div class="ab" data-b="special" style="right:2.2em;bottom:15.6em;width:5em;height:5em"><b>⚡</b>SPESIAL</div>
      </div>`;
    this.game.ui.btnSpecial = c.querySelector('[data-b=special]');
    const joy = c.querySelector('#joy'), base = c.querySelector('#joybase'), knob = c.querySelector('#joyknob');
    let jid = null, cx = 0, cy = 0;
    const fontPx = () => parseFloat(getComputedStyle(document.getElementById('stage')).fontSize);
    const setKnob = (dx, dy) => { knob.style.transform = `translate(${dx}px,${dy}px)`; };
    joy.addEventListener('pointerdown', e => {
      e.preventDefault(); jid = e.pointerId; joy.setPointerCapture(e.pointerId);
      const r = base.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      this.touchActive = true; move(e);
    });
    const move = e => {
      if (e.pointerId !== jid) return;
      const max = fontPx() * 3.2;
      let dx = e.clientX - cx, dy = e.clientY - cy; const L = Math.hypot(dx, dy);
      if (L > max) { dx *= max / L; dy *= max / L; }
      setKnob(dx, dy);
      const nx = dx / max, ny = dy / max;
      this.state.x = Math.abs(nx) < 0.18 ? 0 : nx; this.state.y = Math.abs(ny) < 0.25 ? 0 : ny;
    };
    const up = e => { if (e.pointerId !== jid) return; jid = null; setKnob(0, 0); this.state.x = 0; this.state.y = 0; this.touchActive = false; };
    joy.addEventListener('pointermove', move);
    joy.addEventListener('pointerup', up); joy.addEventListener('pointercancel', up);
    c.querySelectorAll('.ab').forEach(b => {
      const name = b.dataset.b;
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); b.classList.add('down');
        try { b.setPointerCapture(e.pointerId); } catch (_) { }
        const f = this.game.fight; if (!f) return;
        if (f.phase === 'knockdown') { f.playerMash(); return; }
        if (name === 'block') { this.touchBlock = true; this.state.block = true; }
        else if (name === 'dodge') f.player.dodge();
        else if (name === 'special') f.player.special();
        else f.player.attack(name);
      });
      const rel = () => { b.classList.remove('down'); if (name === 'block') { this.touchBlock = false; this.state.block = !!(this.keys['i'] || this.keys['shift']); } };
      b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); b.addEventListener('lostpointercapture', rel);
    });
  }
}
