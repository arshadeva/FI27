// FI27 - Simulasi kehidupan: umur, sosmed (FI-Gram), DM & pacaran, aset, investasi, brand, keluarga, pensiun
import { pick, rand, clamp, randomAppearance, formatRp } from './data.js';

export const START_AGE = 20, RETIRE_MIN = 40, RETIRE_MAX = 45;
export const WEEKS_PER_FIGHT = 12; // satu pertandingan = satu musim (3 bulan)

export const ASSETS = [
  // tempat tinggal
  { id: 'kos', type: 'rumah', name: 'Kamar Kos', price: 0, prestige: 0, desc: 'Tempat tinggal awal. Sempit tapi cukup.', mood: 0 },
  { id: 'rumah1', type: 'rumah', name: 'Rumah Sederhana', price: 350e6, prestige: 4, desc: 'Rumah tipe 45 di pinggir kota.', mood: 4 },
  { id: 'rumah2', type: 'rumah', name: 'Rumah Minimalis Modern', price: 1.4e9, prestige: 10, desc: '2 lantai, carport, taman kecil.', mood: 7 },
  { id: 'apart', type: 'rumah', name: 'Penthouse Apartemen', price: 5e9, prestige: 20, desc: 'Lantai paling atas, pemandangan kota.', mood: 10 },
  { id: 'mansion', type: 'rumah', name: 'Mansion Elit', price: 25e9, prestige: 40, desc: 'Kolam renang, gym pribadi, 8 kamar.', mood: 14 },
  { id: 'villa', type: 'rumah', name: 'Villa Tepi Pantai', price: 60e9, prestige: 60, desc: 'Villa mewah menghadap laut.', mood: 18 },
  // kendaraan (bisa dikendarai di kota)
  { id: 'matic', type: 'mobil', name: 'Motor Matic', price: 22e6, prestige: 1, speed: 15, color: '#d01e2e', kind: 'motor', desc: 'Irit, lincah di gang sempit.' },
  { id: 'sportbike', type: 'mobil', name: 'Motor Sport 250cc', price: 85e6, prestige: 3, speed: 22, color: '#1f4fd1', kind: 'motor', desc: 'Suara gahar, akselerasi cepat.' },
  { id: 'city', type: 'mobil', name: 'City Car', price: 260e6, prestige: 4, speed: 18, color: '#e8e8e8', kind: 'mobil', desc: 'Mobil kota yang nyaman.' },
  { id: 'suv', type: 'mobil', name: 'SUV Gagah', price: 950e6, prestige: 9, speed: 21, color: '#111111', kind: 'mobil', desc: 'Besar, tinggi, berwibawa.' },
  { id: 'sport', type: 'mobil', name: 'Mobil Sport', price: 6.5e9, prestige: 25, speed: 30, color: '#ffcc00', kind: 'sport', desc: 'Mesin V8, 0-100 dalam 4 detik.' },
  { id: 'super', type: 'mobil', name: 'Supercar Hiperspeed', price: 18e9, prestige: 45, speed: 36, color: '#ff6a00', kind: 'sport', desc: 'Mobil impian semua orang.' },
  // barang mewah
  { id: 'jam', type: 'barang', name: 'Jam Tangan Mewah', price: 180e6, prestige: 3, desc: 'Pamer di FI-Gram = followers naik.' },
  { id: 'gympri', type: 'barang', name: 'Gym Pribadi', price: 2.5e9, prestige: 6, desc: 'Bonus +1 poin latihan tiap pertandingan.' },
  { id: 'yacht', type: 'barang', name: 'Kapal Pesiar', price: 45e9, prestige: 50, desc: 'Liburan mewah bareng keluarga.' },
  { id: 'jet', type: 'barang', name: 'Jet Pribadi', price: 150e9, prestige: 90, desc: 'Puncak kesuksesan.' },
];
export const assetById = id => ASSETS.find(a => a.id === id);

export const INVEST = [
  { id: 'dep', name: 'Deposito Bank', desc: 'Aman, bunga ±5%/tahun.', mu: 0.05, vol: 0.0 },
  { id: 'saham', name: 'Saham Blue Chip', desc: 'Rata-rata ±12%/tahun, naik-turun.', mu: 0.12, vol: 0.035 },
  { id: 'reksa', name: 'Reksa Dana', desc: 'Stabil ±8%/tahun.', mu: 0.08, vol: 0.012 },
  { id: 'kripto', name: 'Kripto', desc: 'Bisa terbang ke bulan... atau ambruk.', mu: 0.25, vol: 0.13 },
];

export const BRANDS = [
  { id: 'kopi', name: 'Kopi Jago', fl: 3000, pay: 2.5e6, weeks: 26, cat: 'Minuman' },
  { id: 'mie', name: 'Mie Pedas Nusantara', fl: 15000, pay: 9e6, weeks: 26, cat: 'Makanan' },
  { id: 'sepatu', name: 'Sepatu Garuda', fl: 60000, pay: 32e6, weeks: 26, cat: 'Olahraga' },
  { id: 'energi', name: 'Minuman Energi Petir', fl: 200000, pay: 95e6, weeks: 26, cat: 'Minuman' },
  { id: 'hp', name: 'Ponsel Nusa X', fl: 600000, pay: 280e6, weeks: 26, cat: 'Teknologi' },
  { id: 'bank', name: 'Bank Digital Merdeka', fl: 1500000, pay: 750e6, weeks: 26, cat: 'Keuangan' },
  { id: 'motor', name: 'Motor Listrik Kilat', fl: 4000000, pay: 2e9, weeks: 26, cat: 'Otomotif' },
  { id: 'aurum', name: 'Jam Aurum Swiss', fl: 10000000, pay: 5.5e9, weeks: 26, cat: 'Mewah' },
];

const PERSONAS = [
  { id: 'manis', name: 'Manis & Perhatian', likes: ['romantis', 'sopan'], dislikes: ['sombong'] },
  { id: 'humor', name: 'Suka Bercanda', likes: ['lucu', 'santai'], dislikes: ['kaku'] },
  { id: 'ambisi', name: 'Ambisius', likes: ['sukses', 'pede'], dislikes: ['malas'] },
  { id: 'kalem', name: 'Kalem & Religius', likes: ['sopan', 'keluarga'], dislikes: ['genit'] },
  { id: 'party', name: 'Anak Gaul', likes: ['santai', 'genit', 'lucu'], dislikes: ['kaku'] },
];
const JOBS_F = ['Model', 'Selebgram', 'Penyanyi', 'Dokter', 'Pramugari', 'Mahasiswi', 'Barista', 'Presenter TV', 'Atlet Voli', 'Desainer', 'Aktris'];
const JOBS_M = ['Aktor', 'Pengusaha', 'Dokter', 'Pilot', 'Musisi', 'Atlet Basket', 'Chef', 'Arsitek', 'Model', 'Presenter TV'];
const NAMES_GF = ['Ayu', 'Sari', 'Dewi', 'Nadia', 'Citra', 'Intan', 'Laras', 'Bunga', 'Kirana', 'Anisa', 'Tiara', 'Salsa', 'Amel', 'Bella', 'Raisa', 'Mira', 'Keisha', 'Clara', 'Jessica', 'Vania'];
const LAST_GF = ['Putri', 'Lestari', 'Maharani', 'Anggraini', 'Wulandari', 'Permata', 'Saraswati', 'Kusuma', 'Pratiwi', 'Amelia'];
const NAMES_BF = ['Reza', 'Dimas', 'Arya', 'Bima', 'Kevin', 'Rangga', 'Dion', 'Fajar', 'Galih', 'Rizky', 'Adit', 'Bagas'];
const LAST_BF = ['Pratama', 'Saputra', 'Wijaya', 'Nugroho', 'Hidayat', 'Kusuma', 'Santoso', 'Mahendra'];
const KID_M = ['Arka', 'Bima', 'Raka', 'Dafa', 'Kenzo', 'Gibran', 'Rafa', 'Satria', 'Elang', 'Bayu'];
const KID_F = ['Alya', 'Kayla', 'Nayla', 'Aira', 'Zahra', 'Kirana', 'Naura', 'Cinta', 'Mentari', 'Bintang'];

// ---------------- status awal / migrasi ----------------
export function ensureLife(c) {
  if (c.life && c.life.v >= 1) return c.life;
  const g = (c.fighter.app && c.fighter.app.gender) === 'f' ? 'f' : 'm';
  const startW = Math.max(0, (c.week - 1) * WEEKS_PER_FIGHT);
  const L = c.life = {
    v: 1, weeks: startW, followers: 120 + (c.fame || 0) * 40, following: 87,
    posts: [], notifs: [], contacts: [], dms: {}, partner: null, exes: [], children: [], pregnant: null,
    home: 'kos', owned: ['kos'], invest: { dep: 0, saham: 0, reksa: 0, kripto: 0 }, investIn: { dep: 0, saham: 0, reksa: 0, kripto: 0 },
    brands: [], brandOffers: [], mood: 70, retired: false, lastPost: -99, lastBirthday: START_AGE + Math.floor(startW / 52),
    likedBy: g === 'f' ? 'm' : 'f', totalBrand: 0, dates: 0, nights: 0,
  };
  for (let i = 0; i < 4; i++) L.contacts.push(newContact(L, c));
  L.notifs.push({ w: L.weeks, t: 'Selamat datang di FI-Gram! Posting momenmu dan kumpulkan followers.' });
  return L;
}
export const age = c => START_AGE + Math.floor(ensureLife(c).weeks / 52);
export const ageExact = c => START_AGE + ensureLife(c).weeks / 52;
export function dateLabel(c) {
  const w = ensureLife(c).weeks % 52;
  const bln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][Math.min(11, Math.floor(w / 4.34))];
  return `${bln} • Umur ${age(c)}`;
}

let cid = 0;
export function newContact(L, c) {
  const want = L.likedBy;
  const app = randomAppearance(pick(['ID', 'ID', 'ID', 'MY', 'JP', 'KR', 'BR', 'US']), want);
  if (want === 'f') { app.hair = pick(['gondrong', 'cepol', 'gondrong']); app.weight = Math.round(rand(48, 60)); app.height = Math.round(rand(158, 174)); }
  const used = new Set(L.contacts.map(x => x.name));
  let name;
  for (let k = 0; k < 10; k++) { name = want === 'f' ? `${pick(NAMES_GF)} ${pick(LAST_GF)}` : `${pick(NAMES_BF)} ${pick(LAST_BF)}`; if (!used.has(name)) break; }
  const p = pick(PERSONAS);
  return {
    id: 'c' + Date.now().toString(36) + (cid++), name, app, persona: p.id, job: pick(want === 'f' ? JOBS_F : JOBS_M),
    aff: Math.round(rand(5, 25)), age: START_AGE + Math.floor(L.weeks / 52) + Math.round(rand(-3, 2)),
    handle: '@' + name.toLowerCase().replace(/[^a-z]/g, '') + Math.floor(rand(1, 99)), fl: Math.round(rand(2, 80)) * 1000,
    dateable: false, met: false,
  };
}
export const personaById = id => PERSONAS.find(p => p.id === id) || PERSONAS[0];
export const contactById = (L, id) => L.contacts.find(x => x.id === id) || (L.partner && L.partner.id === id ? L.partner : null);

export function prestige(c) {
  const L = ensureLife(c);
  return L.owned.reduce((s, id) => s + ((assetById(id) || {}).prestige || 0), 0);
}
export function netWorth(c) {
  const L = ensureLife(c);
  const inv = Object.values(L.invest).reduce((a, b) => a + b, 0);
  const assets = L.owned.reduce((s, id) => s + ((assetById(id) || {}).price || 0) * 0.7, 0);
  return c.money + inv + assets;
}
export function fmtFollowers(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',') + ' jt';
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace('.', ',') + ' rb';
  return String(Math.round(n));
}
function notify(L, t) { L.notifs.push({ w: L.weeks, t }); if (L.notifs.length > 40) L.notifs.shift(); return t; }
function dmPush(L, id, from, text) { (L.dms[id] = L.dms[id] || []).push({ f: from, t: text, w: L.weeks }); if (L.dms[id].length > 40) L.dms[id].shift(); }

// ---------------- waktu berjalan ----------------
// mengembalikan daftar kejadian penting (untuk toast)
export function advance(c, weeks, opts = {}) {
  const L = ensureLife(c), ev = [];
  for (let i = 0; i < weeks; i++) {
    L.weeks++;
    // investasi
    for (const iv of INVEST) {
      const v = L.invest[iv.id]; if (!v) continue;
      const r = iv.mu / 52 + (iv.vol ? (Math.random() + Math.random() + Math.random() - 1.5) * iv.vol : 0);
      L.invest[iv.id] = Math.max(0, Math.round(v * (1 + r)));
    }
    // kontrak brand
    for (const b of L.brands) { if (b.left > 0) { c.money += b.pay; L.totalBrand += b.pay; b.left--; if (b.left === 0) ev.push(notify(L, `Kontrak ${b.name} selesai. Total ${formatRp(b.pay * b.weeks)}.`)); } }
    L.brands = L.brands.filter(b => b.left > 0);
    // biaya hidup & perawatan aset
    const upkeep = 150000 + L.owned.reduce((s, id) => s + ((assetById(id) || {}).price || 0) * 0.0004, 0) + L.children.length * 1.5e6;
    c.money = Math.max(0, Math.round(c.money - upkeep));
    // followers natural (tergantung popularitas & gengsi)
    const pr = prestige(c);
    L.followers += Math.round((c.fame || 0) * 0.6 + pr * 2 + L.followers * 0.002 * Math.random());
    // pasangan: kangen kalau dicuekin
    if (L.partner) {
      L.partner.aff = clamp(L.partner.aff - 0.25, 0, 100);
      if (L.partner.aff < 15 && L.partner.stage !== 'menikah' && Math.random() < 0.06) {
        ev.push(notify(L, `${L.partner.name} memutuskanmu karena merasa dicuekin. 💔`));
        dmPush(L, L.partner.id, 'them', 'Maaf, aku capek. Kita sampai sini aja ya...');
        L.exes.push(L.partner.name); L.contacts.push({ ...L.partner, aff: 5 }); L.partner = null; L.mood -= 15;
      }
    }
    // kehamilan
    if (L.pregnant) {
      L.pregnant.w++;
      if (L.pregnant.w >= 40) {
        const g = Math.random() < 0.5 ? 'm' : 'f';
        const kid = { name: pick(g === 'm' ? KID_M : KID_F), g, born: L.weeks };
        L.children.push(kid); L.pregnant = null; L.mood = clamp(L.mood + 20, 0, 100);
        ev.push(notify(L, `👶 Selamat! Anak ${g === 'm' ? 'laki-laki' : 'perempuan'}mu lahir: ${kid.name}!`));
        L.followers += Math.round(L.followers * 0.05 + 2000);
      }
    }
    // DM masuk acak dari kenalan / fans
    if (Math.random() < 0.18) incomingDM(c, L);
    // tawaran brand
    if (Math.random() < 0.12) brandOffer(c, L);
    // kenalan baru
    if (L.contacts.length < 8 && Math.random() < 0.05 + (c.fame || 0) / 4000) { const nc = newContact(L, c); L.contacts.push(nc); dmPush(L, nc.id, 'them', pick(['Hai kak! Aku fans berat kamu 😍', 'Halo, boleh kenalan? Aku nonton tarunganmu kemarin.', 'Keren banget sih kamu di ring 🔥', 'Hai! Temen aku bilang kamu ramah, salam kenal ya'])); ev.push(notify(L, `DM baru dari ${nc.name}`)); }
    // ulang tahun & penuaan
    const a = START_AGE + Math.floor(L.weeks / 52);
    if (a > L.lastBirthday) {
      L.lastBirthday = a;
      ev.push(notify(L, `🎂 Selamat ulang tahun ke-${a}!`));
      const s = c.fighter.stats;
      if (a >= 34) { s.speed = Math.max(20, s.speed - 1); s.stamina = Math.max(20, s.stamina - 1); }
      if (a >= 37) { s.power = Math.max(20, s.power - 1); s.chin = Math.max(20, s.chin - 1); ev.push('Umur mulai berpengaruh: atribut fisik sedikit menurun.'); }
      for (const k of L.children) { const ka = Math.floor((L.weeks - k.born) / 52); if (ka > 0) k.age = ka; }
    }
  }
  L.mood = clamp(L.mood + (L.partner ? 0.5 : -0.3) * weeks / 4, 0, 100);
  return ev;
}

// ---------------- sosmed ----------------
export const POST_TYPES = [
  { id: 'latihan', name: 'Foto Latihan', cap: ['Kerja keras gak pernah bohong 💪', 'No pain no gain 🥊', 'Pagi-pagi udah sparring 🔥'], k: 1 },
  { id: 'selfie', name: 'Selfie', cap: ['Mood hari ini 😎', 'Senyum dulu sebelum perang', 'Lagi santai'], k: 0.9 },
  { id: 'mobil', name: 'Pamer Kendaraan', cap: ['Teman baru di garasi 🏎️', 'Hasil keringat sendiri', 'Gas tipis-tipis'], k: 1.5, need: 'mobil' },
  { id: 'rumah', name: 'Rumah Baru', cap: ['Home sweet home 🏠', 'Akhirnya punya rumah sendiri', 'Alhamdulillah'], k: 1.4, need: 'rumah' },
  { id: 'pacar', name: 'Foto Bareng Pasangan', cap: ['Penyemangatku ❤️', 'Sabuk boleh hilang, kamu jangan', 'Date night 🌙'], k: 1.6, need: 'partner' },
  { id: 'keluarga', name: 'Foto Keluarga', cap: ['Keluarga kecilku 👨‍👩‍👧', 'Alasan aku bertarung', 'Weekend bareng anak'], k: 1.8, need: 'kids' },
  { id: 'sabuk', name: 'Pamer Sabuk/Gelar', cap: ['JUARA! 🏆', 'Buat Indonesia 🇮🇩', 'Ini baru permulaan'], k: 2, need: 'title' },
];
export function canPost(c, t) {
  const L = ensureLife(c);
  if (t.need === 'mobil') return L.owned.some(id => (assetById(id) || {}).type === 'mobil');
  if (t.need === 'rumah') return L.home !== 'kos';
  if (t.need === 'partner') return !!L.partner;
  if (t.need === 'kids') return L.children.length > 0;
  if (t.need === 'title') return c.titles.length > 0;
  return true;
}
export function makePost(c, typeId) {
  const L = ensureLife(c);
  const t = POST_TYPES.find(p => p.id === typeId);
  if (L.weeks - L.lastPost < 1) return { err: 'Kamu baru saja posting. Tunggu minggu depan biar gak dibilang spam!' };
  L.lastPost = L.weeks;
  const pr = prestige(c);
  const base = L.followers * rand(0.04, 0.11) * t.k + 30;
  const likes = Math.round(base * (1 + pr / 80));
  const gain = Math.round(likes * rand(0.05, 0.16) + (c.fame || 0) * 3);
  const viral = Math.random() < 0.06;
  const post = { w: L.weeks, type: t.id, cap: pick(t.cap), likes: viral ? likes * 6 : likes, comments: Math.round(likes * rand(0.02, 0.06)), gain: viral ? gain * 8 : gain, viral };
  L.followers += post.gain; L.posts.unshift(post); if (L.posts.length > 30) L.posts.pop();
  c.fame = (c.fame || 0) + (viral ? 3 : 0);
  if (L.partner && t.id === 'pacar') L.partner.aff = clamp(L.partner.aff + 6, 0, 100);
  if (viral) notify(L, 'Postinganmu VIRAL! 🚀');
  return post;
}
export function fightFollowers(c, win, ko, tier, champ) {
  const L = ensureLife(c);
  const g = win ? Math.round((300 + (c.fame || 0) * 25) * (1 + tier * 1.5) * (ko ? 1.4 : 1) * (champ ? 2.5 : 1) * rand(0.8, 1.2)) : Math.round(rand(20, 120) * (1 + tier));
  L.followers += g;
  // pasangan senang kalau menang
  if (L.partner) L.partner.aff = clamp(L.partner.aff + (win ? 3 : 1), 0, 100);
  return g;
}

// ---------------- DM & pacaran ----------------
const REPLIES = {
  sopan: ['Terima kasih banyak, kamu baik sekali 🙏', 'Senang kenal kamu. Semoga harimu menyenangkan.'],
  lucu: ['Hati-hati, nanti kamu ikut ke-KO sama senyumku 😂', 'Aku jago tarung, tapi kalah sama pesonamu wkwk'],
  romantis: ['Dari semua lawan, cuma kamu yang bikin aku deg-degan ❤️', 'Aku pengin ngobrol sama kamu tiap hari'],
  pede: ['Iya dong, aku bakal jadi juara dunia. Mau temenin?', 'Kalau aku menang nanti, aku traktir kamu'],
  santai: ['Hehe santai aja, ngobrol biasa aja ya', 'Lagi apa nih? Aku baru kelar latihan'],
  genit: ['Kamu cantik banget sih, bikin gak fokus latihan 😏', 'Fotomu bikin aku lupa jadwal sparring 😍'],
  keluarga: ['Aku pengin punya keluarga kecil yang bahagia suatu hari', 'Orang tuaku pasti suka sama kamu'],
  sombong: ['Wajar kamu DM, siapa sih yang gak kenal aku', 'Followers aku banyak, kamu beruntung aku bales'],
  kaku: ['Oke.', 'Iya.'],
};
const THEM = {
  pos: ['Hihi kamu bisa aja 😊', 'Aduh jadi salting 🙈', 'Aku suka cara kamu ngobrol', 'Kapan-kapan kita ketemu yuk!', 'Kamu beda dari yang lain ya', '❤️❤️'],
  neu: ['Oh gitu ya', 'Hmm oke', 'Haha iya', 'Semangat ya latihannya'],
  neg: ['Kok gitu sih...', 'Ih apaan deh 😒', 'Kamu agak sombong ya', 'Hmm aku kurang suka'],
};
export function dmOptions(contact) {
  const keys = Object.keys(REPLIES).filter(k => k !== 'kaku');
  const sel = [];
  while (sel.length < 3) { const k = pick(keys); if (!sel.includes(k)) sel.push(k); }
  return sel.map(k => ({ k, t: pick(REPLIES[k]) }));
}
export function sendDM(c, contactId, opt) {
  const L = ensureLife(c);
  const ct = contactById(L, contactId); if (!ct) return null;
  const p = personaById(ct.persona);
  dmPush(L, ct.id, 'me', opt.t);
  let d = 2;
  if (p.likes.includes(opt.k)) d = rand(7, 12);
  else if (p.dislikes.includes(opt.k)) d = -rand(6, 10);
  else if (opt.k === 'sombong') d = -4;
  // terkenal & kaya = lebih menarik
  d += Math.min(4, (c.fame || 0) / 60 + prestige(c) / 40);
  ct.aff = clamp(ct.aff + d, 0, 100);
  const mood = d > 5 ? 'pos' : d < 0 ? 'neg' : 'neu';
  let reply = pick(THEM[mood]);
  if (ct.aff >= 55 && !ct.dateable && L.partner?.id !== ct.id) { ct.dateable = true; reply = 'Eh, kamu asik juga. Kalau mau ajak aku jalan, aku mau kok 😊'; }
  dmPush(L, ct.id, 'them', reply);
  return { d, reply };
}
function incomingDM(c, L) {
  const pool = L.contacts.filter(x => x.aff > 20);
  if (L.partner && Math.random() < 0.5) {
    dmPush(L, L.partner.id, 'them', pick(['Kangen... kapan ketemu? 🥺', 'Semangat latihannya sayang ❤️', 'Jangan lupa makan ya', 'Malam ini jalan yuk?', 'Aku bangga sama kamu']));
    notify(L, `Pesan dari ${L.partner.name} ❤️`); return;
  }
  if (!pool.length) return;
  const ct = pick(pool);
  dmPush(L, ct.id, 'them', pick(['Hai, lagi apa?', 'Aku liat postinganmu, keren!', 'Semangat buat pertandingan berikutnya!', 'Kamu sibuk ya sekarang?', 'Kapan-kapan ngopi yuk ☕']));
  notify(L, `DM baru dari ${ct.name}`);
}
function brandOffer(c, L) {
  const have = new Set([...L.brands.map(b => b.id), ...L.brandOffers.map(b => b.id)]);
  const ok = BRANDS.filter(b => L.followers >= b.fl && !have.has(b.id));
  if (!ok.length || L.brandOffers.length >= 3) return;
  const b = ok[ok.length - 1 - Math.floor(Math.random() * Math.min(2, ok.length))];
  const mult = 1 + Math.min(2, (L.followers / b.fl - 1) * 0.15);
  L.brandOffers.push({ id: b.id, name: b.name, cat: b.cat, pay: Math.round(b.pay * mult / 1e5) * 1e5, weeks: b.weeks });
  notify(L, `📩 Tawaran kerja sama dari ${b.name}!`);
}
export function acceptBrand(c, id) {
  const L = ensureLife(c);
  const o = L.brandOffers.find(b => b.id === id); if (!o) return null;
  L.brandOffers = L.brandOffers.filter(b => b !== o);
  L.brands.push({ ...o, left: o.weeks });
  const bonus = Math.round(o.pay * 2);
  c.money += bonus; L.totalBrand += bonus;
  L.followers += Math.round(L.followers * 0.02);
  return { ...o, bonus };
}
export function rejectBrand(c, id) { const L = ensureLife(c); L.brandOffers = L.brandOffers.filter(b => b.id !== id); }

// kencan (di restoran / kafe) dengan kenalan atau pasangan
export function goDate(c, contactId, place = 'restoran') {
  const L = ensureLife(c);
  const ct = contactById(L, contactId); if (!ct) return null;
  const cost = place === 'restoran' ? Math.max(350000, Math.round(c.money * 0.002)) : 120000;
  if (c.money < cost) return { err: `Uangmu kurang (${formatRp(cost)}).` };
  c.money -= cost;
  const gain = rand(8, 15) + prestige(c) / 30;
  ct.aff = clamp(ct.aff + gain, 0, 100); ct.met = true; L.dates++;
  L.mood = clamp(L.mood + 5, 0, 100);
  return { cost, gain: Math.round(gain), aff: Math.round(ct.aff) };
}
export function askOut(c, contactId) {
  const L = ensureLife(c);
  const ct = L.contacts.find(x => x.id === contactId); if (!ct) return null;
  if (L.partner) return { ok: false, msg: 'Kamu sudah punya pasangan! Jangan selingkuh ya 😅' };
  const chance = (ct.aff - 50) / 35 + (c.fame || 0) / 500;
  if (ct.aff >= 70 && Math.random() < Math.max(0.35, chance)) {
    L.contacts = L.contacts.filter(x => x !== ct);
    L.partner = { ...ct, stage: 'pacar', since: L.weeks, aff: Math.max(ct.aff, 70) };
    dmPush(L, ct.id, 'them', 'IYA! Aku mau jadi pacarmu ❤️❤️');
    L.mood = clamp(L.mood + 15, 0, 100);
    L.followers += Math.round(L.followers * 0.03 + 500);
    notify(L, `💘 Kamu resmi pacaran dengan ${ct.name}!`);
    return { ok: true, msg: `${ct.name} menerima cintamu! Sekarang kalian pacaran ❤️` };
  }
  ct.aff = clamp(ct.aff - 8, 0, 100);
  return { ok: false, msg: `${ct.name}: "Maaf... aku masih pengin kenal kamu lebih jauh dulu."` };
}
export function propose(c) {
  const L = ensureLife(c), p = L.partner;
  if (!p || p.stage !== 'pacar') return null;
  const ring = Math.max(25e6, Math.round(c.money * 0.01 / 1e6) * 1e6);
  if (c.money < ring) return { ok: false, msg: `Cincin lamaran butuh ${formatRp(ring)}.` };
  if (p.aff < 80) { p.aff -= 5; return { ok: false, msg: `${p.name}: "Aku belum siap... kita jalani dulu ya." (Rasa sayang perlu 80+)` }; }
  c.money -= ring; p.stage = 'tunangan'; p.aff = clamp(p.aff + 8, 0, 100);
  notify(L, `💍 ${p.name} menerima lamaranmu!`);
  L.followers += Math.round(L.followers * 0.05 + 1000);
  return { ok: true, msg: `${p.name} bilang IYA! Kalian bertunangan 💍 (cincin ${formatRp(ring)})` };
}
export function weddingCost(c) { return Math.max(150e6, Math.round(netWorth(c) * 0.02 / 1e6) * 1e6); }
export function marry(c) {
  const L = ensureLife(c), p = L.partner;
  if (!p || p.stage !== 'tunangan') return null;
  const cost = weddingCost(c);
  if (c.money < cost) return { ok: false, msg: `Biaya pernikahan ${formatRp(cost)}. Kumpulkan uang dulu!` };
  c.money -= cost; p.stage = 'menikah'; p.married = L.weeks; p.aff = 100;
  L.mood = 100; L.followers += Math.round(L.followers * 0.1 + 3000);
  notify(L, `💒 Kamu resmi menikah dengan ${p.name}!`);
  return { ok: true, msg: `Selamat! Kamu dan ${p.name} resmi menikah 💒 (biaya ${formatRp(cost)})`, cost };
}
// malam romantis (tidak eksplisit, layar memudar)
export function intimate(c, place) {
  const L = ensureLife(c), p = L.partner;
  if (!p) return { ok: false, msg: 'Kamu belum punya pasangan.' };
  if (p.aff < 45) return { ok: false, msg: `${p.name} sedang tidak mood. Ajak kencan dulu biar makin dekat.` };
  p.aff = clamp(p.aff + 6, 0, 100); L.mood = clamp(L.mood + 8, 0, 100); L.nights++;
  let baby = false;
  if (p.stage === 'menikah' && !L.pregnant && L.children.length < 5 && Math.random() < 0.35) { L.pregnant = { w: 0 }; baby = true; notify(L, `🤰 ${L.likedBy === 'f' ? p.name : 'Kamu'} hamil! Bayi lahir sekitar 40 minggu lagi.`); }
  return { ok: true, baby, msg: place === 'hotel' ? `Malam yang romantis bersama ${p.name} di hotel... ❤️` : `Malam yang hangat bersama ${p.name} di rumah... ❤️` };
}
export function giftPartner(c, price) {
  const L = ensureLife(c), p = L.partner || null; if (!p) return null;
  if (c.money < price) return { ok: false, msg: 'Uangmu kurang.' };
  c.money -= price; const g = clamp(4 + Math.log10(price / 1e5) * 4, 3, 20);
  p.aff = clamp(p.aff + g, 0, 100);
  return { ok: true, msg: `${p.name} senang banget sama hadiahnya! (+${Math.round(g)} sayang)` };
}
export function breakUp(c) {
  const L = ensureLife(c), p = L.partner; if (!p) return;
  L.exes.push(p.name); L.partner = null; L.mood = clamp(L.mood - 20, 0, 100);
  notify(L, `Kamu berpisah dengan ${p.name}.`);
}

// ---------------- aset & investasi ----------------
export function buyAsset(c, id) {
  const L = ensureLife(c), a = assetById(id);
  if (!a || L.owned.includes(id)) return { ok: false, msg: 'Sudah dimiliki.' };
  if (c.money < a.price) return { ok: false, msg: `Uang belum cukup. Butuh ${formatRp(a.price)}.` };
  c.money -= a.price; L.owned.push(id);
  if (a.type === 'rumah' && a.price > ((assetById(L.home) || {}).price || 0)) L.home = id;
  if (a.type === 'mobil' && (!L.car || a.price > ((assetById(L.car) || {}).price || 0))) L.car = id;
  L.followers += Math.round(a.prestige * 120); L.mood = clamp(L.mood + 6, 0, 100);
  if (L.partner) L.partner.aff = clamp(L.partner.aff + a.prestige / 4, 0, 100);
  notify(L, `Kamu membeli ${a.name}!`);
  return { ok: true, msg: `${a.name} sekarang milikmu! 🎉` };
}
export function sellAsset(c, id) {
  const L = ensureLife(c), a = assetById(id);
  if (!a || !L.owned.includes(id) || id === 'kos') return null;
  const v = Math.round(a.price * 0.7);
  c.money += v; L.owned = L.owned.filter(x => x !== id);
  if (L.home === id) L.home = L.owned.filter(x => assetById(x).type === 'rumah').sort((x, y) => assetById(y).price - assetById(x).price)[0] || 'kos';
  if (L.car === id) L.car = L.owned.filter(x => assetById(x).type === 'mobil').sort((x, y) => assetById(y).price - assetById(x).price)[0] || null;
  return { ok: true, msg: `${a.name} terjual ${formatRp(v)}.` };
}
export function investMove(c, id, amount) {
  const L = ensureLife(c);
  if (amount > 0) { amount = Math.min(amount, c.money); c.money -= amount; L.invest[id] += amount; L.investIn[id] += amount; }
  else { const a = Math.min(-amount, L.invest[id]); L.invest[id] -= a; c.money += a; L.investIn[id] = Math.max(0, L.investIn[id] - a); }
  return true;
}

// ---------------- pensiun ----------------
export function canRetire(c) { return age(c) >= RETIRE_MIN; }
export function mustRetire(c) { return age(c) >= RETIRE_MAX; }
export function legacy(c) {
  const L = ensureLife(c);
  const nw = netWorth(c);
  let score = c.record.w * 3 + c.record.ko * 2 + c.titles.length * 25 + (c.legend || 0) * 40 + Math.log10(Math.max(1, L.followers)) * 8 + Math.log10(Math.max(1, nw)) * 4 + L.children.length * 5 + (L.partner && L.partner.stage === 'menikah' ? 10 : 0);
  const rank = score > 420 ? 'LEGENDA ABADI' : score > 300 ? 'LEGENDA' : score > 200 ? 'BINTANG BESAR' : score > 120 ? 'PETARUNG HEBAT' : 'PETARUNG BIASA';
  return { score: Math.round(score), rank, nw };
}
