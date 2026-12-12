// Overlay UI: HUD, banner, toast, panel sudut, sinematik, kontrol sentuh
import { countryById, styleById } from './data.js';
import { icon, flag } from './icons.js';

const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TYPE_NAMES = { jab: 'Jab', cross: 'Straight', hook: 'Hook', upper: 'Uppercut', kick: 'Tendangan' };

export function statsTable(f, roundOnly) {
  const P = f.player.stats, A = f.ai.stats, r = f.round;
  const acc = (l, t) => t ? Math.round(l / t * 100) + '%' : '0%';
  const rows = [];
  const row = (label, a, b) => {
    const na = parseFloat(a) || 0, nb = parseFloat(b) || 0, tot = na + nb || 1;
    rows.push(`<tr><td class="a ${na > nb ? 'lead' : ''}">${a}</td><td class="lb">${label}<div class="cmp"><i style="width:${na / tot * 100}%"></i><b style="width:${nb / tot * 100}%"></b></div></td><td class="b ${nb > na ? 'lead' : ''}">${b}</td></tr>`);
  };
  if (roundOnly) {
    row(`Pukulan masuk R${r}`, P.rLanded[r], A.rLanded[r]);
    row(`Serangan R${r}`, P.rThrown[r], A.rThrown[r]);
    row(`Damage R${r}`, Math.round(P.roundDmg[r]), Math.round(A.roundDmg[r]));
  }
  row('Total pukulan masuk', P.landed, A.landed);
  row('Total serangan', P.thrown, A.thrown);
  row('Akurasi', acc(P.landed, P.thrown), acc(A.landed, A.thrown));
  for (const k of Object.keys(TYPE_NAMES)) {
    const a = P.type[k], b = A.type[k];
    if (a.t + b.t > 0) row(`${TYPE_NAMES[k]} masuk`, `${a.l}/${a.t}`, `${b.l}/${b.t}`);
  }
  row('Pukulan diblok', P.blocked, A.blocked);
  row('Total damage', Math.round(P.dmg), Math.round(A.dmg));
  row('Knockdown', P.kd, A.kd);
  row('Darah', Math.round(Math.max(0, f.player.hp / f.player.maxHp * 100)) + '%', Math.round(Math.max(0, f.ai.hp / f.ai.maxHp * 100)) + '%');
  return `<table class="stt"><tr><th>${esc(f.cfg.player.name)}</th><th></th><th>${esc(f.cfg.opponent.name)}</th></tr>${rows.join('')}</table>`;
}
export function logList(f, n = 10) {
  const items = f.log.slice(-n).reverse();
  if (!items.length) return '<div class="logi" style="opacity:.6">Belum ada kejadian penting.</div>';
  return items.map(l => `<div class="logi"><span>${esc(l.t)}</span>${esc(l.txt)}</div>`).join('');
}

export class UI {
  constructor(game) {
    this.game = game;
    this.root = $('ui'); this.hud = $('hud'); this.ctrl = $('controls');
    this.bannerEl = $('banner'); this.toastEl = $('toast'); this.fadeEl = $('fade');
    this.cineEl = $('cine');
    this.handlers = {};
    this.root.addEventListener('click', e => {
      const el = e.target.closest('[data-a]');
      if (!el || !this.root.contains(el)) return;
      const fn = this.handlers[el.dataset.a];
      if (fn) { this.game.audio.click(); fn(el.dataset, el); }
    });
  }

  screen(html, handlers = {}) { this.handlers = handlers; this.root.innerHTML = html; }
  clear() { this.root.innerHTML = ''; this.handlers = {}; }

  modal(title, text, buttons, wide) {
    const div = document.createElement('div');
    div.className = 'modal';
    div.innerHTML = `<div class="panel ${wide ? 'wide' : ''}"><h2>${title}</h2><div class="mtext">${text}</div><div class="row">${buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${b.label}</button>`).join('')}</div></div>`;
    div.addEventListener('click', e => {
      const b = e.target.closest('[data-i]'); if (!b) return;
      this.game.audio.click();
      div.remove(); if (this.modalEl === div) this.modalEl = null;
      const fn = buttons[+b.dataset.i].fn; if (fn) fn();
    });
    (this.game.fight || this.game.cut ? document.getElementById('stage') : this.root).appendChild(div);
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

  // ===== sinematik =====
  cinema(on) { this.cineEl.classList.toggle('on', on); }
  caption(name, text) {
    const c = $('caption');
    if (!text) { c.classList.remove('on'); return; }
    c.innerHTML = `${name ? `<b>${esc(name)}</b>` : ''}<span>${esc(text)}</span>`;
    c.classList.remove('on'); void c.offsetWidth; c.classList.add('on');
  }
  skip(on, fn) {
    const b = $('skipBtn');
    b.style.display = on ? 'flex' : 'none';
    b.onclick = on ? () => { this.game.audio.click(); fn(); } : null;
  }
  choice(title, opts, cb) {
    const el = $('choice');
    el.innerHTML = `<div class="ch-t">${esc(title)}</div>` + opts.map((o, i) => `<button class="ch" data-i="${i}">${icon(o.icon || 'mic')}<span><b>${esc(o.label)}</b><small>${esc(o.text)}</small></span></button>`).join('');
    el.classList.add('on');
    el.onclick = e => { const b = e.target.closest('[data-i]'); if (!b) return; this.game.audio.click(); el.classList.remove('on'); el.onclick = null; cb(+b.dataset.i); };
  }
  hideChoice() { const el = $('choice'); el.classList.remove('on'); el.onclick = null; }

  // ===== HUD =====
  buildHud(fight) {
    const p = fight.cfg.player, o = fight.cfg.opponent;
    this.hud.innerHTML = `
    <div class="hudtop">
      <div class="fbox">
        <div class="fname">${flag(p.country)} ${esc(p.name)}<small>${esc(styleById(p.style).name)}</small></div>
        <div class="hp"><i class="lag" id="hpLagP"></i><i class="cur" id="hpP"></i></div>
        <div class="st"><i id="stP"></i></div>
        <div class="sp" id="spP">${'<i></i>'.repeat(5)}</div>
      </div>
      <div class="clock" id="clkBox"><div class="t" id="clk">90</div><div class="rd" id="rnd">RONDE 1</div></div>
      <div class="fbox r">
        <div class="fname"><small>${esc(styleById(o.style).name)}</small>${esc(o.name)} ${flag(o.country)}</div>
        <div class="hp"><i class="lag" id="hpLagA"></i><i class="cur" id="hpA"></i></div>
        <div class="st"><i id="stA"></i></div>
        <div class="sp" id="spA">${'<i></i>'.repeat(5)}</div>
      </div>
    </div>
    <div class="coachb" id="coachB">${icon('coach')}<div><small>PELATIH</small><span id="coachT"></span></div></div>
    <div class="feed" id="feed"></div>
    <div class="combo l" id="comboP"></div><div class="combo r" id="comboA"></div>
    <div class="mash" id="mash"><div id="mashT"></div><div class="bar"><i id="mashBar" style="width:0%"></i></div></div>`;
    const pb = document.createElement('button'); pb.className = 'pausebtn'; pb.innerHTML = icon('pause');
    pb.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); this.game.pause(); });
    this.hud.appendChild(pb);
    const sb = document.createElement('button'); sb.className = 'pausebtn statbtn'; sb.innerHTML = icon('stats');
    sb.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); this.game.pause(true); });
    this.hud.appendChild(sb);
    this.h = { hpP: $('hpP'), hpA: $('hpA'), lagP: $('hpLagP'), lagA: $('hpLagA'), stP: $('stP'), stA: $('stA'), spP: $('spP').children, spA: $('spA').children, clk: $('clk'), rnd: $('rnd'), clkBox: $('clkBox') };
    this.last = {};
    this.showHud(false);
  }
  showHud(on) { this.hud.style.visibility = on ? '' : 'hidden'; this.ctrl.style.visibility = on ? '' : 'hidden'; }
  clearHud() { this.hud.innerHTML = ''; this.h = null; this.ctrl.innerHTML = ''; this.showHud(true); this.hideCorner(); this.cinema(false); this.caption(''); this.skip(false); this.hideChoice(); }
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
    if (this.last.clk !== c) { this.last.clk = c; h.clk.textContent = `${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`; h.clkBox.classList.toggle('warn', c <= 10 && f.phase === 'fight'); }
    if (this.last.rnd !== f.round) { this.last.rnd = f.round; h.rnd.textContent = `RONDE ${f.round}/${f.rounds}`; }
    if (this.btnSpecial) this.btnSpecial.classList.toggle('ready', P.sp >= 100);
  }
  combo(isPlayer, n) {
    const el = $(isPlayer ? 'comboP' : 'comboA'); if (!el) return;
    el.textContent = `${n} HIT COMBO!`; el.classList.add('on');
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 900);
  }
  comm(txt) {
    let el = $('comm');
    if (!el) { el = document.createElement('div'); el.id = 'comm'; this.hud.appendChild(el); }
    el.innerHTML = `${icon('mic')}<span>${esc(txt)}</span>`;
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    clearTimeout(this._commT); this._commT = setTimeout(() => el.classList.remove('on'), 4200);
  }
  feed(txt) {
    const el = $('feed'); if (!el) return;
    const d = document.createElement('div'); d.textContent = txt; el.prepend(d);
    while (el.children.length > 3) el.lastChild.remove();
    setTimeout(() => d.classList.add('out'), 3500); setTimeout(() => d.remove(), 4200);
  }
  coachSay(txt) {
    const b = $('coachB'); if (!b) return;
    $('coachT').textContent = txt; b.classList.add('on');
    clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('on'), 3200);
  }
  showMash(on, text = '') {
    const m = $('mash'); if (!m) return;
    m.classList.toggle('on', on); $('mashT').textContent = text; $('mashBar').style.width = '0%';
  }
  mashProgress(k) { const b = $('mashBar'); if (b) b.style.width = Math.min(100, k * 100) + '%'; }

  // ===== panel sudut (istirahat antar ronde) =====
  cornerPanel(f, onTactic, onContinue) {
    const P = f.player, A = f.ai;
    const lead = P.stats.dmg - A.stats.dmg;
    const tips = [];
    if (P.stam < 50) tips.push('Napasmu berat. Jangan buang pukulan, pilih momen.');
    if (A.stats.type.hook.l + A.stats.type.upper.l > 3) tips.push('Pukulan beratnya sering masuk. Angkat guard lebih tinggi!');
    if (P.stats.thrown && P.stats.landed / P.stats.thrown < 0.35) tips.push('Akurasimu rendah. Dekati dulu, baru lepaskan kombinasi.');
    if (A.hp < A.maxHp * 0.45) tips.push('Dia mulai goyah! Ronde ini kesempatanmu!');
    if (lead < -15) tips.push('Kamu tertinggal angka. Harus lebih agresif!');
    if (lead > 15) tips.push('Kamu unggul. Tetap disiplin, jangan ceroboh.');
    if (!tips.length) tips.push('Pertarungan ketat. Pakai jab untuk atur jarak, lalu straight!');
    const el = document.createElement('div'); el.className = 'corner'; el.id = 'corner';
    el.innerHTML = `
      <div class="panel cpanel">
        <div class="ch1">${icon('coach')} SUDUT MERAH • ISTIRAHAT RONDE ${f.round}</div>
        <div class="ctip">${tips.slice(0, 2).map(t => `<div>"${esc(t)}"</div>`).join('')}</div>
        <div class="cscroll">${statsTable(f, true)}<div class="ch2">${icon('list')} LOG PERTANDINGAN</div>${logList(f, 8)}</div>
      </div>
      <div class="panel cside">
        <div class="ch2">${icon('whistle')} INSTRUKSI PELATIH</div>
        <button class="tac ${P.tactic === 'attack' ? 'on' : ''}" data-t="attack">${icon('fire')}<span><b>Serang</b><small>Damage +12%, stamina lebih boros</small></span></button>
        <button class="tac ${P.tactic === 'normal' ? 'on' : ''}" data-t="normal">${icon('star')}<span><b>Seimbang</b><small>Main normal sesuai rencana</small></span></button>
        <button class="tac ${P.tactic === 'defend' ? 'on' : ''}" data-t="defend">${icon('shield')}<span><b>Bertahan</b><small>Blok lebih kuat, stamina cepat pulih</small></span></button>
        <div class="cbar"><div>${icon('heart')} Darah <b id="cHp"></b></div><div>${icon('bolt')} Stamina <b id="cSt"></b></div></div>
        <button class="btn gold cgo" id="cGo">${icon('play')} LANJUT RONDE ${f.round + 1} <span id="cT">15</span></button>
      </div>`;
    el.querySelectorAll('.tac').forEach(b => b.addEventListener('click', () => {
      this.game.audio.click(); el.querySelectorAll('.tac').forEach(x => x.classList.remove('on')); b.classList.add('on'); onTactic(b.dataset.t);
    }));
    el.querySelector('#cGo').addEventListener('click', () => { this.game.audio.click(); onContinue(); });
    this.hideCorner();
    document.getElementById('stage').appendChild(el);
    this.cornerF = f;
  }
  cornerTimer(n) {
    const t = $('cT'); if (t) t.textContent = n;
    const f = this.cornerF;
    if (f && $('cHp')) { $('cHp').textContent = Math.round(f.player.hp / f.player.maxHp * 100) + '%'; $('cSt').textContent = Math.round(f.player.stam) + '%'; }
  }
  hideCorner() { const c = $('corner'); if (c) c.remove(); }

  vsIntro(cfg, onSkip) {
    const p = cfg.player, o = cfg.opponent;
    const cp = countryById(p.country), co = countryById(o.country);
    const rec = r => r ? `${r.w}-${r.l}${r.d ? '-' + r.d : ''} (${r.ko} KO)` : '';
    const div = document.createElement('div');
    div.className = 'vsbig'; div.id = 'vs';
    div.innerHTML = `
      <div class="side"><div class="nn">"${esc(p.nick || 'Rookie')}"</div><div class="nm">${esc(p.name)}</div><div class="rec">${flag(p.country)} ${esc(cp.name)} • ${esc(styleById(p.style).name)}<br>Rekor ${rec(p.record)}</div></div>
      <div class="vs">VS</div>
      <div class="side r"><div class="nn">"${esc(o.nick || '')}"</div><div class="nm">${esc(o.name)}</div><div class="rec">${esc(styleById(o.style).name)} • ${esc(co.name)} ${flag(o.country)}<br>Rekor ${rec(o.record)}</div></div>`;
    if (cfg.eventName) { const t = document.createElement('div'); t.className = 'vsev'; t.textContent = cfg.eventName; div.appendChild(t); }
    if (cfg.trash) { const t = document.createElement('div'); t.className = 'vstr'; t.textContent = `${o.name}: ${cfg.trash}`; div.appendChild(t); }
    this.clearVs();
    document.getElementById('stage').appendChild(div);
  }
  clearVs() { const v = $('vs'); if (v) v.remove(); }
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
    if (!f || this.game.paused) return;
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
        <div class="ab" data-b="block" style="right:1.6em;bottom:1.6em;width:6.2em;height:6.2em">${icon('shield')}BLOK</div>
        <div class="ab big" data-b="jab" style="right:10.4em;bottom:1.4em;width:7.2em;height:7.2em">${icon('fist')}JAB</div>
        <div class="ab big" data-b="hook" style="right:1.4em;bottom:10.2em;width:7.2em;height:7.2em">${icon('burst')}HOOK</div>
        <div class="ab" data-b="kick" style="right:10.9em;bottom:11em;width:6em;height:6em">${icon(kick ? 'kick' : 'upper')}${kick ? 'TENDANG' : 'UPPER'}</div>
        <div class="ab" data-b="dodge" style="right:20.2em;bottom:1.9em;width:5.4em;height:5.4em">${icon('dodge')}HINDAR</div>
        <div class="ab sp" data-b="special" style="right:2.3em;bottom:20em;width:5.4em;height:5.4em">${icon('bolt')}SPESIAL</div>
      </div>`;
    this.game.ui.btnSpecial = c.querySelector('[data-b=special]');
    const joy = c.querySelector('#joy'), base = c.querySelector('#joybase'), knob = c.querySelector('#joyknob');
    let jid = null, cx = 0, cy = 0;
    const stage = document.getElementById('stage');
    const fontPx = () => parseFloat(stage.style.fontSize) || 16;
    const setKnob = (dx, dy) => { knob.style.transform = `translate3d(${dx}px,${dy}px,0)`; };
    const move = e => {
      if (e.pointerId !== jid) return;
      const max = fontPx() * 3.2;
      let dx = e.clientX - cx, dy = e.clientY - cy; const L = Math.hypot(dx, dy);
      if (L > max) { dx *= max / L; dy *= max / L; }
      setKnob(dx, dy);
      const nx = dx / max, ny = dy / max;
      this.state.x = Math.abs(nx) < 0.15 ? 0 : nx; this.state.y = Math.abs(ny) < 0.22 ? 0 : ny;
    };
    joy.addEventListener('pointerdown', e => {
      e.preventDefault(); jid = e.pointerId; try { joy.setPointerCapture(e.pointerId); } catch (_) { }
      // joystick mengambang: pusat di titik sentuh pertama
      const r = joy.getBoundingClientRect();
      cx = e.clientX; cy = e.clientY;
      base.style.left = (cx - r.left - base.offsetWidth / 2) + 'px'; base.style.top = (cy - r.top - base.offsetHeight / 2) + 'px'; base.style.bottom = 'auto';
      base.classList.add('act');
      this.touchActive = true; move(e);
    });
    const up = e => { if (e.pointerId !== jid) return; jid = null; setKnob(0, 0); this.state.x = 0; this.state.y = 0; this.touchActive = false; base.classList.remove('act'); base.style.left = ''; base.style.top = ''; base.style.bottom = ''; };
    joy.addEventListener('pointermove', move);
    joy.addEventListener('pointerup', up); joy.addEventListener('pointercancel', up);
    const vib = () => { try { if (this.game.settings.vibrate && navigator.vibrate) navigator.vibrate(8); } catch (_) { } };
    c.querySelectorAll('.ab').forEach(b => {
      const name = b.dataset.b;
      const press = e => {
        e.preventDefault(); e.stopPropagation();
        b.classList.add('down'); vib();
        try { b.setPointerCapture(e.pointerId); } catch (_) { }
        const f = this.game.fight; if (!f || this.game.paused) return;
        if (f.phase === 'knockdown') { f.playerMash(); return; }
        if (name === 'block') { this.touchBlock = true; this.state.block = true; }
        else if (name === 'dodge') f.player.dodge();
        else if (name === 'special') f.player.special();
        else f.player.attack(name);
      };
      const rel = () => { b.classList.remove('down'); if (name === 'block') { this.touchBlock = false; this.state.block = !!(this.keys['i'] || this.keys['shift']); } };
      b.addEventListener('pointerdown', press);
      b.addEventListener('pointerup', rel); b.addEventListener('pointercancel', rel); b.addEventListener('lostpointercapture', rel);
      b.addEventListener('contextmenu', e => e.preventDefault());
    });
  }
}
