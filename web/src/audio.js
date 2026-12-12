// FI27 procedural audio engine - semua suara dibuat dengan WebAudio (offline, tanpa file)
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.vol = { master: 0.9, crowd: 0.8, sfx: 0.9, music: 0.55 };
    this.crowdLevel = 0;
    this.crowdTarget = 0;
    this.musicOn = false;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(ctx.destination);
    this.sfxBus = ctx.createGain(); this.sfxBus.connect(this.master);
    this.crowdBus = ctx.createGain(); this.crowdBus.connect(this.master);
    this.musicBus = ctx.createGain(); this.musicBus.connect(this.master);
    this.applyVolumes();
    this.noise = this._makeNoise(3, 'pink');
    this.white = this._makeNoise(1, 'white');
    this.clapBuf = this._makeClaps(4);
    this._buildCrowd();
  }

  applyVolumes() {
    if (!this.ctx) return;
    this.master.gain.value = this.vol.master;
    this.sfxBus.gain.value = this.vol.sfx;
    this.crowdBus.gain.value = this.vol.crowd;
    this.musicBus.gain.value = this.vol.music * 0.5;
  }

  _makeNoise(sec, type) {
    const ctx = this.ctx, len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'white') { d[i] = w; continue; }
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    }
    return buf;
  }

  _makeClaps(sec) {
    const ctx = this.ctx, sr = ctx.sampleRate, len = Math.floor(sr * sec);
    const buf = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let c = 0; c < 900; c++) {
        const start = Math.floor(Math.random() * (len - 2000));
        const amp = 0.15 + Math.random() * 0.25;
        const dec = 300 + Math.random() * 500;
        for (let i = 0; i < 1600; i++) d[start + i] += (Math.random() * 2 - 1) * amp * Math.exp(-i / dec);
      }
      // smooth loop seam
      for (let i = 0; i < 2000; i++) { const k = i / 2000; d[i] *= k; d[len - 1 - i] *= k; }
    }
    return buf;
  }

  _buildCrowd() {
    const ctx = this.ctx;
    // murmur: noise lewat filter formant (seperti suara banyak orang)
    this.crowdGain = ctx.createGain(); this.crowdGain.gain.value = 0;
    this.crowdGain.connect(this.crowdBus);
    const formants = [[420, 3], [900, 4], [1700, 5], [2600, 6]];
    this.cheerFilters = [];
    formants.forEach(([f, q], i) => {
      const src = ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
      src.playbackRate.value = 0.9 + i * 0.07;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0.9 - i * 0.15;
      // LFO acak memberi efek "rame"
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.3 + Math.random() * 0.6;
      const lg = ctx.createGain(); lg.gain.value = 0.35;
      lfo.connect(lg); lg.connect(g.gain); lfo.start();
      src.connect(bp); bp.connect(g); g.connect(this.crowdGain);
      src.start(0, Math.random() * 2);
      this.cheerFilters.push(bp);
    });
    // tepuk tangan
    this.clapGain = ctx.createGain(); this.clapGain.gain.value = 0;
    const cs = ctx.createBufferSource(); cs.buffer = this.clapBuf; cs.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700;
    cs.connect(hp); hp.connect(this.clapGain); this.clapGain.connect(this.crowdBus); cs.start();
  }

  // level 0..1 suasana penonton
  setCrowd(level, claps = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.crowdGain.gain.setTargetAtTime(level * 0.9, t, 0.6);
    this.clapGain.gain.setTargetAtTime(claps * 0.5, t, 0.5);
    this.baseCrowd = level; this.baseClap = claps;
  }

  // sorakan (intensitas 0..1)
  cheer(intensity = 0.6, dur = 1.6) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const base = this.baseCrowd || 0.3;
    const peak = Math.min(1.6, base + intensity * 1.1);
    this.crowdGain.gain.cancelScheduledValues(t);
    this.crowdGain.gain.setTargetAtTime(peak, t, 0.08);
    this.crowdGain.gain.setTargetAtTime(base * 0.9, t + dur * 0.5, dur * 0.4);
    this.cheerFilters.forEach((f, i) => {
      const fq = [420, 900, 1700, 2600][i];
      f.frequency.cancelScheduledValues(t);
      f.frequency.setTargetAtTime(fq * (1 + intensity * 0.45), t, 0.1);
      f.frequency.setTargetAtTime(fq, t + dur * 0.5, dur * 0.4);
    });
    if (intensity > 0.5) {
      this.clapGain.gain.cancelScheduledValues(t);
      this.clapGain.gain.setTargetAtTime(0.25 + intensity * 0.5, t + 0.2, 0.2);
      this.clapGain.gain.setTargetAtTime((this.baseClap || 0) * 0.5, t + dur, 0.6);
    }
    // teriakan "woo"
    if (intensity > 0.4) this._woo(intensity, dur);
  }

  _woo(intensity, dur) {
    const ctx = this.ctx, t = ctx.currentTime;
    for (let v = 0; v < 6; v++) {
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      const f0 = 180 + Math.random() * 200;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.linearRampToValueAtTime(f0 * (1.3 + Math.random() * 0.4), t + 0.35);
      o.frequency.linearRampToValueAtTime(f0 * 1.1, t + dur);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700 + Math.random() * 500; bp.Q.value = 2;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.018 * intensity, t + 0.2 + Math.random() * 0.2);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(bp); bp.connect(g); g.connect(this.crowdBus);
      o.start(t); o.stop(t + dur + 0.1);
    }
  }

  // "Ooooh" penonton saat pukulan keras / knockdown
  ooh() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = this.noise;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 6;
    bp.frequency.setValueAtTime(350, t); bp.frequency.linearRampToValueAtTime(650, t + 0.4); bp.frequency.linearRampToValueAtTime(380, t + 1.6);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.4, t + 0.25); g.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
    src.connect(bp); bp.connect(g); g.connect(this.crowdBus); src.start(t, Math.random()); src.stop(t + 2);
  }

  _env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  punch(power = 0.5, blocked = false) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    // thump rendah
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(blocked ? 160 : 140 + power * 40, t);
    o.frequency.exponentialRampToValueAtTime(blocked ? 90 : 45, t + 0.12);
    const g = ctx.createGain(); this._env(g, t, 0.004, blocked ? 0.5 : 0.7 + power * 0.6, 0.16 + power * 0.1);
    o.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + 0.35);
    // tamparan (noise)
    const n = ctx.createBufferSource(); n.buffer = this.white;
    const f = ctx.createBiquadFilter(); f.type = blocked ? 'lowpass' : 'highpass'; f.frequency.value = blocked ? 900 : 1200 - power * 400;
    const g2 = ctx.createGain(); this._env(g2, t, 0.002, blocked ? 0.35 : 0.5 + power * 0.5, 0.05 + power * 0.06);
    n.connect(f); f.connect(g2); g2.connect(this.sfxBus); n.start(t, Math.random() * 0.5); n.stop(t + 0.2);
    if (power > 0.7 && !blocked) {
      const s = ctx.createBufferSource(); s.buffer = this.white;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2500; bp.Q.value = 1;
      const g3 = ctx.createGain(); this._env(g3, t, 0.001, 0.4, 0.09);
      s.connect(bp); bp.connect(g3); g3.connect(this.sfxBus); s.start(t + 0.01); s.stop(t + 0.15);
    }
  }

  whoosh(power = 0.5) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const n = ctx.createBufferSource(); n.buffer = this.white;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.5;
    bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(1400 + power * 800, t + 0.12);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12 + power * 0.12, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    n.connect(bp); bp.connect(g); g.connect(this.sfxBus); n.start(t, Math.random() * 0.5); n.stop(t + 0.22);
  }

  bodyFall() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    for (let k = 0; k < 2; k++) {
      const tt = t + k * 0.12;
      const o = ctx.createOscillator(); o.frequency.setValueAtTime(90, tt); o.frequency.exponentialRampToValueAtTime(35, tt + 0.25);
      const g = ctx.createGain(); this._env(g, tt, 0.005, k ? 0.6 : 1.0, 0.3);
      o.connect(g); g.connect(this.sfxBus); o.start(tt); o.stop(tt + 0.4);
      const n = ctx.createBufferSource(); n.buffer = this.white;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
      const g2 = ctx.createGain(); this._env(g2, tt, 0.003, 0.5, 0.2);
      n.connect(lp); lp.connect(g2); g2.connect(this.sfxBus); n.start(tt); n.stop(tt + 0.3);
    }
  }

  // bel ronde tinju (ding)
  bell(times = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    for (let k = 0; k < times; k++) {
      const t = ctx.currentTime + k * 0.32;
      [1, 2.76, 5.4, 8.93].forEach((m, i) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 620 * m;
        const g = ctx.createGain(); this._env(g, t, 0.002, [0.5, 0.25, 0.12, 0.06][i], 1.6 - i * 0.3);
        o.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + 2);
      });
    }
  }

  // peluit wasit
  whistle(dur = 0.6) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = 2850;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 28;
    const lg = ctx.createGain(); lg.gain.value = 140; lfo.connect(lg); lg.connect(o.frequency);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.03); g.gain.setValueAtTime(0.22, t + dur - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const n = ctx.createBufferSource(); n.buffer = this.white;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2900; bp.Q.value = 3;
    const gn = ctx.createGain(); gn.gain.value = 0.15;
    n.connect(bp); bp.connect(gn); gn.connect(g);
    o.connect(g); g.connect(this.sfxBus);
    o.start(t); lfo.start(t); n.start(t); o.stop(t + dur); lfo.stop(t + dur); n.stop(t + dur);
  }

  // kayu tanda 10 detik terakhir
  clapper(times = 3) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    for (let k = 0; k < times; k++) {
      const t = ctx.currentTime + k * 0.16;
      const n = ctx.createBufferSource(); n.buffer = this.white;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 4;
      const g = ctx.createGain(); this._env(g, t, 0.001, 0.9, 0.05);
      n.connect(bp); bp.connect(g); g.connect(this.sfxBus); n.start(t, Math.random()); n.stop(t + 0.08);
    }
  }
  // jepretan kamera wartawan
  shutter() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    [0, 0.045].forEach((d, i) => {
      const n = ctx.createBufferSource(); n.buffer = this.white;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2500;
      const g = ctx.createGain(); this._env(g, t + d, 0.001, i ? 0.12 : 0.2, 0.03);
      n.connect(hp); hp.connect(g); g.connect(this.sfxBus); n.start(t + d, Math.random()); n.stop(t + d + 0.05);
    });
  }
  // dentuman whoosh sinematik
  impact() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.8);
    const g = ctx.createGain(); this._env(g, t, 0.01, 0.9, 0.9); o.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + 1);
    const n = ctx.createBufferSource(); n.buffer = this.noise;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(3000, t); lp.frequency.exponentialRampToValueAtTime(200, t + 0.8);
    const g2 = ctx.createGain(); this._env(g2, t, 0.01, 0.5, 0.8); n.connect(lp); lp.connect(g2); g2.connect(this.sfxBus); n.start(t); n.stop(t + 1);
  }

  click() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(500, t + 0.06);
    const g = ctx.createGain(); this._env(g, t, 0.002, 0.15, 0.07);
    o.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + 0.1);
  }

  confirm() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    [660, 990].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      const g = ctx.createGain(); this._env(g, t + i * 0.07, 0.003, 0.15, 0.15);
      o.connect(g); g.connect(this.sfxBus); o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.2);
    });
  }

  special() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(880, t + 0.35);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2000;
    const g = ctx.createGain(); this._env(g, t, 0.01, 0.18, 0.4);
    o.connect(lp); lp.connect(g); g.connect(this.sfxBus); o.start(t); o.stop(t + 0.5);
  }

  // suara wasit / announcer / komentator: TTS bawaan Android (jembatan native) atau Web Speech
  // opt: { flush: putus suara sebelumnya, ifIdle: hanya bila sedang diam }
  say(text, rate = 1, pitch = 0.8, opt = {}) {
    if (!this.voiceOn || !text) return false;
    try {
      const A = window.AndroidApp;
      if (A && A.speak && (!A.ttsReady || A.ttsReady())) {
        if (opt.ifIdle && A.isSpeaking && A.isSpeaking()) return false;
        A.speak(String(text), rate, pitch + 0.2, !!opt.flush);
        return true;
      }
      if (!window.speechSynthesis) return false;
      if (opt.ifIdle && (speechSynthesis.speaking || speechSynthesis.pending)) return false;
      if (opt.flush) speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'id-ID'; u.rate = rate; u.pitch = pitch; u.volume = Math.min(1, this.vol.master * this.vol.sfx + 0.1);
      const vs = speechSynthesis.getVoices();
      const v = vs.find(v => /id[-_]ID|in[-_]ID/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang));
      if (v) u.voice = v;
      speechSynthesis.speak(u);
      return true;
    } catch (e) { return false; }
  }
  stopSpeech() {
    try { const A = window.AndroidApp; if (A && A.stopSpeech) A.stopSpeech(); } catch (e) { }
    try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { }
  }

  // ===== Musik menu (sequencer sederhana) =====
  startMusic(style = 'menu') {
    if (!this.ctx) return;
    if (this.musicOn && this.musicStyle === style) return;
    this.stopMusic();
    this.musicOn = true; this.musicStyle = style;
    this.step = 0; this.nextNote = this.ctx.currentTime + 0.1;
    this.bpm = style === 'showbiz' ? 118 : style === 'walkout' ? 128 : style === 'calm' ? 84 : 90;
    this.musicTimer = setInterval(() => this._schedule(), 50);
  }
  stopMusic() {
    this.musicOn = false;
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }
  _schedule() {
    const ctx = this.ctx;
    const spb = 60 / this.bpm / 4;
    while (this.nextNote < ctx.currentTime + 0.2) {
      this._playStep(this.step, this.nextNote);
      this.nextNote += spb * (this.musicStyle === 'menu' && this.step % 2 === 0 ? 1.12 : this.musicStyle === 'menu' ? 0.88 : 1); this.step = (this.step + 1) % 256;
    }
  }
  // musik lobby: groove hip-hop santai + bonang/gamelan, 16 bar dengan bagian intro/verse/hook
  _menuStep(s, t) {
    const ctx = this.ctx, bus = this.musicBus;
    const hz = n => 440 * Math.pow(2, (n - 69) / 12);
    const barAll = Math.floor(s / 16), bar = barAll % 4, st = s % 16;
    const sect = barAll < 4 ? 0 : barAll < 12 ? 1 : 2; // 0 intro, 1 verse, 2 hook
    const prog = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
    const ch = prog[bar], root = ch[0] - 24;
    const noise = (f, type, a, d, len, q = 0.8) => {
      const n = ctx.createBufferSource(); n.buffer = this.white;
      const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
      const g = ctx.createGain(); this._env(g, t, 0.002, a, d); n.connect(fl); fl.connect(g); g.connect(bus); n.start(t, Math.random()); n.stop(t + len);
    };
    if (sect > 0) {
      if (st === 0 || st === 10 || (sect === 2 && st === 7)) { // kick boom-bap
        const o = ctx.createOscillator(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
        const g = ctx.createGain(); this._env(g, t, 0.002, 0.95, 0.3); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.35);
      }
      if (st === 4 || st === 12) { noise(1500, 'bandpass', 0.5, 0.2, 0.25); noise(4000, 'highpass', 0.15, 0.12, 0.15); }
      if (st % 2 === 0 || (sect === 2 && st % 4 === 3)) noise(8000, 'highpass', st % 4 === 2 ? 0.1 : 0.06, 0.04, 0.06);
      // bass
      const bp = [0, -1, -1, 0, -1, -1, 12, -1, 0, -1, 7, -1, -1, 0, 10, -1];
      if (bp[st] >= 0) {
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(root + bp[st]);
        const g = ctx.createGain(); this._env(g, t, 0.01, 0.55, 0.3); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.35);
      }
    }
    // pad / electric piano chord
    if (st === 0 || (sect > 0 && st === 8)) {
      ch.forEach((n, i) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = hz(n);
        const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = hz(n) * 2.001;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.045, t + 0.02 + i * 0.015); g.gain.exponentialRampToValueAtTime(0.0008, t + 1.6);
        const g2 = ctx.createGain(); g2.gain.value = 0.25;
        o.connect(g); o2.connect(g2); g2.connect(g); g.connect(bus); o.start(t); o2.start(t); o.stop(t + 1.7); o2.stop(t + 1.7);
      });
    }
    // bonang / saron (pentatonik pelog-ish), lebih rapat di hook
    const mel = sect === 2 ? [0, 2, 4, 2, 5, 4, 2, 0, 4, 5, 7, 5, 4, 2, 4, -1] : [0, -1, 2, -1, 4, -1, 2, -1, 5, -1, 4, -1, 2, -1, -1, -1];
    const scale = [0, 1, 3, 7, 8, 12, 13, 15];
    if (mel[st] >= 0 && (sect > 0 || st % 4 === 0)) {
      const n = 69 + scale[(mel[st] + bar * 2) % scale.length] - (bar === 1 ? 4 : bar === 2 ? 2 : 0);
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = hz(n);
      const m = ctx.createOscillator(); m.type = 'sine'; m.frequency.value = hz(n) * 3.5;
      const mg = ctx.createGain(); mg.gain.setValueAtTime(hz(n) * 1.2, t); mg.gain.exponentialRampToValueAtTime(1, t + 0.5);
      m.connect(mg); mg.connect(o.frequency);
      const g = ctx.createGain(); this._env(g, t, 0.002, sect === 2 ? 0.07 : 0.055, 0.9);
      o.connect(g); g.connect(bus); o.start(t); m.start(t); o.stop(t + 1.0); m.stop(t + 1.0);
    }
    // gong di awal tiap 8 bar
    if (s % 128 === 0) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = hz(33);
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = hz(33) * 1.48;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.2, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 4);
      o.connect(g); o2.connect(g); g.connect(bus); o.start(t); o2.start(t); o.stop(t + 4); o2.stop(t + 4);
    }
  }

  _playStep(s, t) {
    if (this.musicStyle === 'menu') return this._menuStep(s, t);
    const ctx = this.ctx, bus = this.musicBus;
    const bar = Math.floor(s / 16) % 4, st = s % 16;
    const roots = [45, 41, 43, 40]; // A F G E (minor epic)
    const root = roots[bar];
    const hz = n => 440 * Math.pow(2, (n - 69) / 12);
    // kick
    if (st % 4 === 0 || ((this.musicStyle === 'showbiz' || this.musicStyle === 'walkout') && (st === 14 || st === 10))) {
      const o = ctx.createOscillator(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15);
      const g = ctx.createGain(); this._env(g, t, 0.002, 0.9, 0.25); o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.3);
    }
    // snare / clap
    if (st === 4 || st === 12) {
      const n = ctx.createBufferSource(); n.buffer = this.white;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.8;
      const g = ctx.createGain(); this._env(g, t, 0.002, 0.45, 0.18); n.connect(bp); bp.connect(g); g.connect(bus); n.start(t, Math.random()); n.stop(t + 0.25);
    }
    // hihat
    if (st % 2 === 1) {
      const n = ctx.createBufferSource(); n.buffer = this.white;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000;
      const g = ctx.createGain(); this._env(g, t, 0.001, 0.12, 0.04); n.connect(hp); hp.connect(g); g.connect(bus); n.start(t, Math.random()); n.stop(t + 0.06);
    }
    // bass
    const bassPat = [0, -1, 0, 12, -1, 0, 7, -1, 0, -1, 0, 12, -1, 10, 7, 3];
    if (bassPat[st] >= 0) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(root - 12 + bassPat[st]);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(200, t + 0.15);
      const g = ctx.createGain(); this._env(g, t, 0.005, 0.25, 0.16); o.connect(lp); lp.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.22);
    }
    // pad
    if (st === 0) {
      [0, 3, 7, 12].forEach((iv, i) => {
        const minor = bar === 1 || bar === 2 ? (iv === 3 ? 4 : iv) : iv;
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(root + 12 + minor);
        o.detune.value = (i - 1.5) * 6;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 0.4); g.gain.linearRampToValueAtTime(0.0001, t + 2.4);
        o.connect(g); g.connect(bus); o.start(t); o.stop(t + 2.5);
      });
    }
    // lead arpeggio (gamelan-ish pentatonic)
    if (this.musicStyle !== 'calm' && (st % 4 === 2 || (bar === 3 && st % 2 === 0))) {
      const pent = [0, 3, 5, 7, 10, 12, 15];
      const n = root + 24 + pent[(s * 7 + bar * 3) % pent.length];
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = hz(n);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
      const g = ctx.createGain(); this._env(g, t, 0.004, 0.04, 0.25); o.connect(lp); lp.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.3);
    }
  }
}

export const audio = new AudioEngine();
