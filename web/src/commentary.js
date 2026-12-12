// Komentator pertandingan FI27: teks + suara (TTS), bereaksi pada kejadian di ring
import { audio } from './audio.js';

const pick = a => a[Math.floor(Math.random() * a.length)];
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

const LINES = {
  start: ['Bel berbunyi! Kedua petarung langsung saling mengukur jarak.', 'Ronde {round} dimulai, {p} dan {o} siap bertarung!', 'Pertarungan dimulai! Penonton sudah tidak sabar!'],
  startLast: ['Ronde terakhir! Semua dipertaruhkan sekarang!', 'Ini ronde penentuan, siapa yang lebih bernyali?'],
  bigHit: ['Pukulan keras dari {a}!', 'Wow! {a} mendaratkan pukulan telak!', 'Itu pasti terasa! {v} kena telak!', 'Kepala {v} tersentak ke belakang!', 'Bersih dan keras! {a} memang berbahaya!'],
  body: ['Serangan ke badan dari {a}, itu menguras napas!', '{a} menghajar perut lawan!', 'Body shot yang menyakitkan!'],
  kick: ['Tendangan keras dari {a}!', 'Tendangan mendarat! {v} goyah!', 'Kaki {a} seperti cambuk!'],
  combo: ['Kombinasi cantik dari {a}!', '{a} melepaskan rentetan pukulan!', '{n} pukulan beruntun! Luar biasa!', 'Kombo {a} mengalir deras!'],
  special: ['Jurus pamungkas dari {a}!', 'Ini dia serangan spesial {a}!', '{a} mengeluarkan semua tenaganya!'],
  dodge: ['Elakan yang indah dari {a}!', 'Refleks cepat! {a} lolos dari pukulan!', 'Hanya mengenai angin!'],
  block: ['{a} bertahan dengan rapat.', 'Guard {a} masih kokoh.', 'Pertahanan yang disiplin dari {a}.'],
  guardBreak: ['Guard {v} jebol!', 'Pertahanan {v} hancur!'],
  knockdown: ['Jatuh! {v} jatuh ke kanvas!', 'KNOCKDOWN! {a} menjatuhkan {v}!', 'Astaga! {v} tumbang! Wasit mulai menghitung!'],
  rise: ['{v} bangkit! Nyali yang luar biasa!', '{v} masih mau lanjut! Penonton bersorak!', 'Bangun lagi! {v} belum menyerah!'],
  hurt: ['{v} mulai goyah!', '{v} dalam masalah besar!', 'Lutut {v} terlihat lemas!'],
  tired: ['{x} kehabisan napas.', 'Stamina {x} terlihat menipis.', '{x} mulai kelelahan.'],
  ten: ['Sepuluh detik terakhir!', 'Waktu hampir habis untuk ronde ini!'],
  roundEnd: ['Bel tanda akhir ronde {round}!', 'Ronde {round} selesai.'],
  roundLead: ['Ronde ini milik {x}.', '{x} unggul di ronde ini.', 'Saya rasa juri memberi nilai untuk {x}.'],
  roundEven: ['Ronde yang sangat ketat!', 'Sulit menentukan pemenang ronde ini.'],
  ko: ['KO! Pertarungan selesai! {a} menang!', 'Selesai sudah! {a} menang KO yang spektakuler!', 'Tidak bisa dilanjutkan! {a} pemenangnya!'],
  decision: ['Pertarungan sampai akhir! Kita tunggu keputusan juri.', 'Bel akhir! Semua tergantung kartu juri.'],
  idle: ['Kedua petarung saling membaca gerakan.', 'Penonton memberi semangat untuk {p}!', '{o} mencari celah.', 'Jab {p} mulai menemukan sasaran.', 'Atmosfer arena benar-benar panas malam ini!', 'Pertarungan yang seimbang sejauh ini.', 'Sudut {o} terus berteriak memberi instruksi.', '{p} dengan rekor {rec} malam ini.'],
};

export class Commentator {
  constructor(fight) {
    this.f = fight;
    this.cd = 3; this.idleT = 9; this.gap = {};
    this.on = fight.game.settings.commentary !== false;
    const P = fight.cfg.player, O = fight.cfg.opponent;
    this.vars = { p: short(P.name), o: short(O.name), rec: `${P.record ? P.record.w : 0} menang` };
  }
  // prio: 0 isian, 1 biasa, 2 penting (memotong)
  say(key, v = {}, prio = 1) {
    if (!this.on || !LINES[key]) return;
    if (prio < 2 && this.cd > 0) return;
    if (this.gap[key] > 0 && prio < 2) return;
    const text = fill(pick(LINES[key]), { ...this.vars, ...v });
    this.cd = prio >= 2 ? 3.2 : 4.2 + Math.random() * 2;
    this.gap[key] = prio >= 2 ? 0 : 7;
    this.idleT = 10 + Math.random() * 6;
    this.f.ui.comm(text);
    if (this.f.game.settings.voice) audio.say(text, 1.12, 1.05, { ifIdle: prio < 2, flush: false });
  }
  name(c) { return c === this.f.player ? this.vars.p : this.vars.o; }
  hit(att, vic, A, dmg, crit, isKick) {
    const v = { a: this.name(att), v: this.name(vic) };
    if (vic.hp < vic.maxHp * 0.25 && !vic._hurtSaid) { vic._hurtSaid = true; this.say('hurt', v, 1); return; }
    if (att.atk && att.atk.special && att.specialIdx === 1) { this.say('special', v, 1); return; }
    if (att.combo === 4) { this.say('combo', { ...v, n: att.combo }, 1); return; }
    if (crit || dmg > 11) this.say(isKick ? 'kick' : A.zone === 'body' ? 'body' : 'bigHit', v, 1);
  }
  update(dt) {
    this.cd -= dt;
    for (const k in this.gap) this.gap[k] -= dt;
    if (this.f.phase !== 'fight') return;
    this.idleT -= dt;
    if (this.idleT <= 0) {
      const { player: P, ai: A } = this.f;
      if (P.stam < 25 || A.stam < 25) this.say('tired', { x: this.name(P.stam < A.stam ? P : A) }, 0);
      else this.say('idle', {}, 0);
      this.idleT = 9 + Math.random() * 6;
    }
  }
}
function short(n) { const p = String(n || '').split(' '); return p.length > 1 && p[0].length <= 3 ? n : p[0] || n; }
