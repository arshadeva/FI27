// Data game FI27: negara, gaya bertarung, tingkatan karir, simpan/muat
export const COUNTRIES = [
  { id: 'ID', name: 'Indonesia', flag: '🇮🇩', region: 'id' },
  { id: 'MY', name: 'Malaysia', flag: '🇲🇾', region: 'my' },
  { id: 'TH', name: 'Thailand', flag: '🇹🇭', region: 'th' },
  { id: 'PH', name: 'Filipina', flag: '🇵🇭', region: 'ph' },
  { id: 'VN', name: 'Vietnam', flag: '🇻🇳', region: 'vn' },
  { id: 'SG', name: 'Singapura', flag: '🇸🇬', region: 'my' },
  { id: 'JP', name: 'Jepang', flag: '🇯🇵', region: 'jp' },
  { id: 'KR', name: 'Korea Selatan', flag: '🇰🇷', region: 'kr' },
  { id: 'CN', name: 'Tiongkok', flag: '🇨🇳', region: 'cn' },
  { id: 'IN', name: 'India', flag: '🇮🇳', region: 'in' },
  { id: 'US', name: 'Amerika Serikat', flag: '🇺🇸', region: 'en' },
  { id: 'GB', name: 'Inggris', flag: '🇬🇧', region: 'en' },
  { id: 'AU', name: 'Australia', flag: '🇦🇺', region: 'en' },
  { id: 'BR', name: 'Brasil', flag: '🇧🇷', region: 'br' },
  { id: 'MX', name: 'Meksiko', flag: '🇲🇽', region: 'mx' },
  { id: 'RU', name: 'Rusia', flag: '🇷🇺', region: 'ru' },
  { id: 'NG', name: 'Nigeria', flag: '🇳🇬', region: 'ng' },
  { id: 'NL', name: 'Belanda', flag: '🇳🇱', region: 'nl' },
  { id: 'FR', name: 'Prancis', flag: '🇫🇷', region: 'fr' },
  { id: 'TR', name: 'Turki', flag: '🇹🇷', region: 'tr' },
];
export const countryById = id => COUNTRIES.find(c => c.id === id) || COUNTRIES[0];

const NAMES = {
  id: { f: ['Budi', 'Agus', 'Rizky', 'Dimas', 'Bayu', 'Eko', 'Joko', 'Andi', 'Fajar', 'Yoga', 'Hendra', 'Bambang', 'Arif', 'Rendi', 'Gilang', 'Teguh', 'Wahyu', 'Ucok', 'Daeng', 'Made', 'Komang', 'Asep', 'Ujang', 'Iwan', 'Galih', 'Reza', 'Tono', 'Rahmat'], l: ['Santoso', 'Saputra', 'Pratama', 'Wijaya', 'Siregar', 'Nainggolan', 'Hidayat', 'Kurniawan', 'Setiawan', 'Simanjuntak', 'Lubis', 'Wibowo', 'Gunawan', 'Nugroho', 'Sitompul', 'Hutapea', 'Purnomo', 'Ramadhan', 'Manurung', 'Pattimura', 'Rumbewas', 'Tanjung', 'Harahap', 'Daulay'] },
  my: { f: ['Ahmad', 'Hafiz', 'Faizal', 'Amir', 'Syafiq', 'Kamal', 'Razak', 'Zul'], l: ['Ismail', 'Rahman', 'Hassan', 'Yusof', 'Osman', 'Hamzah', 'Aziz'] },
  th: { f: ['Somchai', 'Sombat', 'Nattapong', 'Kittisak', 'Anan', 'Prakit', 'Chaiya', 'Wichai'], l: ['Sor Kanchana', 'Por Wattana', 'Kiatsiri', 'Sitthong', 'Petchnamkham', 'Boonmee'] },
  ph: { f: ['Jomar', 'Rey', 'Jerwin', 'Carlo', 'Dante', 'Paolo', 'Ramil'], l: ['Dela Cruz', 'Bautista', 'Villanueva', 'Santos', 'Mendoza', 'Aquino'] },
  vn: { f: ['Nguyen', 'Tran', 'Duc', 'Minh', 'Quang', 'Hoang'], l: ['Van Long', 'Thanh Tung', 'Duy Nhat', 'Minh Tri', 'Hai Dang'] },
  jp: { f: ['Takeshi', 'Kenji', 'Ryota', 'Naoya', 'Hiroshi', 'Daisuke', 'Shinji'], l: ['Tanaka', 'Inoue', 'Yamamoto', 'Kobayashi', 'Sato', 'Nakamura'] },
  kr: { f: ['Min-ho', 'Ji-hoon', 'Dong-hyun', 'Sung-jin', 'Tae-yang'], l: ['Kim', 'Park', 'Lee', 'Choi', 'Jung'] },
  cn: { f: ['Wei', 'Li', 'Zhang', 'Jun', 'Long', 'Feng'], l: ['Wang', 'Chen', 'Zhou', 'Liu', 'Huang'] },
  in: { f: ['Arjun', 'Vikram', 'Rohit', 'Sanjay', 'Raj'], l: ['Singh', 'Sharma', 'Kumar', 'Patel', 'Yadav'] },
  en: { f: ['Jake', 'Mike', 'Connor', 'Ryan', 'Danny', 'Marcus', 'Liam', 'Tommy'], l: ['Johnson', 'Miller', 'Stone', 'Walker', 'Brooks', 'Hunter', 'Cole', 'Barrett'] },
  br: { f: ['Joao', 'Lucas', 'Thiago', 'Rafael', 'Bruno'], l: ['Souza', 'Pereira', 'Costa', 'Almeida', 'Barbosa'] },
  mx: { f: ['Juan', 'Carlos', 'Diego', 'Luis', 'Miguel'], l: ['Ramirez', 'Hernandez', 'Lopez', 'Torres', 'Navarro'] },
  ru: { f: ['Ivan', 'Dmitri', 'Sergei', 'Alexei', 'Pavel'], l: ['Volkov', 'Petrov', 'Ivanov', 'Orlov', 'Sokolov'] },
  ng: { f: ['Chidi', 'Emeka', 'Tunde', 'Segun', 'Obinna'], l: ['Okafor', 'Balogun', 'Eze', 'Nwosu', 'Adeyemi'] },
  nl: { f: ['Rico', 'Daan', 'Peter', 'Sem'], l: ['Visser', 'Bakker', 'Jansen', 'De Vries'] },
  fr: { f: ['Louis', 'Benoit', 'Jean', 'Hugo'], l: ['Lefebvre', 'Garnier', 'Dupont', 'Moreau'] },
  tr: { f: ['Mehmet', 'Emre', 'Burak', 'Ali'], l: ['Yilmaz', 'Kaya', 'Demir', 'Celik'] },
};
const NAMES_F = {
  id: ['Sari', 'Dewi', 'Putri', 'Rina', 'Ayu', 'Intan', 'Wulan', 'Mega', 'Nadia', 'Tari', 'Fitri', 'Lestari', 'Indah', 'Citra', 'Nur', 'Ratna'],
  my: ['Aisyah', 'Nurul', 'Siti', 'Farah'], th: ['Nong', 'Ploy', 'Fah', 'Mali'], ph: ['Maria', 'Joy', 'Angel', 'Princess'],
  vn: ['Lan', 'Mai', 'Hoa', 'Thu'], jp: ['Yuki', 'Aoi', 'Rin', 'Sakura'], kr: ['Ji-woo', 'Seo-yeon', 'Min-ji'], cn: ['Mei', 'Xiu', 'Lan', 'Ying'],
  in: ['Priya', 'Anjali', 'Kavya'], en: ['Jessica', 'Ashley', 'Megan', 'Holly', 'Kayla'], br: ['Ana', 'Beatriz', 'Larissa'], mx: ['Sofia', 'Valeria', 'Lucia'],
  ru: ['Olga', 'Irina', 'Natasha'], ng: ['Ngozi', 'Amaka', 'Funmi'], nl: ['Sanne', 'Lotte'], fr: ['Camille', 'Chloe'], tr: ['Elif', 'Zeynep'],
};
const NICKS_F = ['Si Kilat', 'Ratu Ring', 'Macan Betina', 'Si Lincah', 'Bunga Besi', 'Srikandi', 'Si Cantik Maut', 'Kupu-kupu Baja', 'Queen', 'Lady Thunder', 'Viper', 'The Storm'];
const NICKS = ['Si Badai', 'Macan Kemayoran', 'Tangan Besi', 'Si Petir', 'Banteng Muda', 'Elang Jawa', 'Si Bayangan', 'Komodo', 'Raja Jalanan', 'Si Palu', 'Harimau Sumatra', 'Gledek', 'Si Cepat', 'Tembok Baja', 'Kilat', 'Si Gila', 'Naga Hitam', 'Pendekar', 'Si Batu', 'Garuda', 'The Hammer', 'Iron Fist', 'Destroyer', 'The Machine', 'Thunder', 'Cobra', 'The Beast', 'Mad Dog'];

export const pick = a => a[Math.floor(Math.random() * a.length)];
export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const STYLES = [
  { id: 'tinju', name: 'Tinju', desc: 'Raja pukulan, kombinasi cepat. Tombol tendang jadi Uppercut.', mod: { power: 4, speed: 4, stamina: 2, defense: 2, chin: 2, technique: 4 }, kick: false, barefoot: false },
  { id: 'muaythai', name: 'Muay Thai', desc: 'Tendangan keras & daya tahan tinggi.', mod: { power: 4, speed: 2, stamina: 4, defense: 2, chin: 4, technique: 2 }, kick: true, barefoot: true },
  { id: 'silat', name: 'Pencak Silat', desc: 'Seni bela diri asli Indonesia. Gesit & teknis.', mod: { power: 2, speed: 5, stamina: 3, defense: 4, chin: 1, technique: 5 }, kick: true, barefoot: true },
  { id: 'kickboxing', name: 'Kickboxing', desc: 'Seimbang antara pukulan dan tendangan.', mod: { power: 3, speed: 3, stamina: 3, defense: 3, chin: 3, technique: 3 }, kick: true, barefoot: false },
  { id: 'mma', name: 'MMA / Brawler', desc: 'Petarung jalanan bertenaga besar, dagu kuat.', mod: { power: 6, speed: 1, stamina: 3, defense: 1, chin: 6, technique: 1 }, kick: true, barefoot: true },
];
export const styleById = id => STYLES.find(s => s.id === id) || STYLES[0];

export { HAIRS as HAIR, BEARDS as BEARD, FACES, BROWS, EYES } from './model.js';
import { HAIRS, BEARDS, FACES, EYES } from './model.js';
export const GENDERS = [{ id: 'm', name: 'Laki-laki' }, { id: 'f', name: 'Perempuan' }];
export const SKINS = ['#f3d2b3', '#e6b98f', '#d9a274', '#c68a5c', '#b07446', '#965e38', '#7a4a2a', '#5a361f'];
export const HAIRCOL = ['#111111', '#2b1b10', '#4a2e18', '#7a5230', '#b08850', '#d8c08a', '#8a1a1a', '#e8e8e8', '#1f3fa8', '#e33aa0'];
export const KITCOL = ['#c8102e', '#ffffff', '#111111', '#1f4fd1', '#ffcc00', '#18a058', '#7a2ad1', '#ff6a00', '#00b8d4', '#d4a017', '#ff3fa0', '#555555'];

export const TIERS = [
  { id: 0, name: 'Tarung Tarkam', short: 'TARKAM', desc: 'Tarung antar kampung di lapangan desa. Mulai dari nol!', venue: 'tarkam', count: 5, rating: [32, 48], purse: [300000, 1500000], rounds: 2, crowd: 0.45, region: 'id', title: 'Jagoan Kampung' },
  { id: 1, name: 'Semi Profesional', short: 'SEMI-PRO', desc: 'Liga regional di GOR kota. Lawan makin serius.', venue: 'gor', count: 5, rating: [46, 60], purse: [2500000, 9000000], rounds: 3, crowd: 0.6, region: 'id', title: 'Juara Regional' },
  { id: 2, name: 'Profesional Nasional', short: 'PRO', desc: 'Panggung nasional, siaran TV. Rebut sabuk juara Indonesia!', venue: 'pro', count: 6, rating: [58, 74], purse: [15000000, 60000000], rounds: 3, crowd: 0.75, region: 'id', title: 'Juara Nasional' },
  { id: 3, name: 'Antar Negara (Asia)', short: 'ASIA', desc: 'Bawa Merah Putih melawan jagoan Asia.', venue: 'intl', count: 6, rating: [70, 84], purse: [120000000, 400000000], rounds: 3, crowd: 0.85, region: 'asia', title: 'Juara Asia' },
  { id: 4, name: 'Kejuaraan Dunia', short: 'DUNIA', desc: 'Panggung terbesar. Jadilah LEGENDA dunia!', venue: 'world', count: 5, rating: [82, 96], purse: [900000000, 3500000000], rounds: 3, crowd: 1.0, region: 'world', title: 'Juara Dunia' },
];

export const BYON_EVENTS = [
  { id: 'b1', name: 'Duel Gengsi', desc: 'Rival lama nantang di atas ring showbiz.', minTier: 0, rating: 45, purse: 5000000, fame: 15 },
  { id: 'b2', name: 'Artis vs Petarung', desc: 'Selebriti viral nekat naik ring. Jangan malu-maluin!', minTier: 0, rating: 38, purse: 8000000, fame: 25 },
  { id: 'b3', name: 'Raja Jalanan', desc: 'Jagoan jalanan tanpa ampun. Bawa nyalimu!', minTier: 1, rating: 60, purse: 25000000, fame: 30 },
  { id: 'b4', name: 'Main Event Nyali', desc: 'Partai utama, penonton penuh, siaran langsung.', minTier: 2, rating: 72, purse: 90000000, fame: 45 },
  { id: 'b5', name: 'Super Fight Internasional', desc: 'Lawan bintang luar negeri di panggung showbiz.', minTier: 3, rating: 85, purse: 500000000, fame: 70 },
];
export const BYON_CHATS = ['"Lu cuma jago di sosmed!"', '"Gue bakal bikin lu tidur ronde satu!"', '"Bawa nyali, jangan cuma bawa mulut!"', '"Ini ring, bukan panggung joget!"', '"Siapin ambulans buat dia!"', '"Gue gak takut sama siapa pun!"'];

const asia = ['MY', 'TH', 'PH', 'VN', 'SG', 'JP', 'KR', 'CN', 'IN'];
const world = ['US', 'GB', 'AU', 'BR', 'MX', 'RU', 'NG', 'NL', 'FR', 'TR', 'JP', 'TH'];

export function randomAppearance(countryId, gender = 'm') {
  const c = countryById(countryId);
  let skinIdx;
  if (['ng', 'br'].includes(c.region)) skinIdx = Math.floor(rand(4, 8));
  else if (['jp', 'kr', 'cn', 'ru', 'nl', 'fr', 'en'].includes(c.region)) skinIdx = Math.floor(rand(0, 4));
  else skinIdx = Math.floor(rand(2, 7));
  const f = gender === 'f';
  const hairPool = f ? ['gondrong', 'cepol', 'crop', 'gondrong', 'cepol'] : ['cepak', 'belah', 'botak', 'cepak', 'belah', 'crop', 'gondrong'];
  const asianEye = ['id', 'my', 'th', 'ph', 'vn', 'jp', 'kr', 'cn', 'in', 'ng', 'mx', 'tr'].includes(c.region);
  return {
    gender: f ? 'f' : 'm',
    skin: SKINS[Math.min(7, skinIdx)],
    hair: pick(hairPool),
    hairColor: Math.random() < 0.8 ? pick(HAIRCOL.slice(0, 3)) : pick(HAIRCOL),
    beard: f ? 'none' : pick(['none', 'none', 'lebat']),
    face: pick(FACES).id,
    brow: f ? 'tipis' : (Math.random() < 0.85 ? 'tebal' : 'tipis'),
    eye: asianEye || Math.random() < 0.5 ? pick(EYES.slice(0, 3)) : pick(EYES),
    shorts: pick(KITCOL), gloves: pick(KITCOL),
    height: f ? Math.round(rand(155, 178)) : Math.round(rand(163, 192)), weight: f ? Math.round(rand(48, 72)) : Math.round(rand(58, 95)),
  };
}

export function makeStats(styleId, rating) {
  const st = styleById(styleId);
  const s = {};
  for (const k of ['power', 'speed', 'stamina', 'defense', 'chin', 'technique']) s[k] = Math.round(clamp(rating + (st.mod[k] - 3) * 3 + rand(-4, 4), 20, 99));
  return s;
}
export const overall = s => Math.round((s.power + s.speed + s.stamina + s.defense + s.chin + s.technique) / 6);

export function generateOpponent(countryId, rating, opts = {}) {
  const c = countryById(countryId);
  const pool = NAMES[c.region] || NAMES.id;
  const style = opts.style || (c.region === 'th' ? 'muaythai' : (c.region === 'id' ? pick(['silat', 'tinju', 'kickboxing', 'mma', 'muaythai']) : pick(STYLES).id));
  const wins = opts.wins ?? Math.max(0, Math.round(rating / 5 + rand(-3, 6)));
  const fem = opts.gender === 'f';
  return {
    name: `${fem ? pick(NAMES_F[c.region] || NAMES_F.id) : pick(pool.f)} ${pick(pool.l)}`,
    nick: pick(fem ? NICKS_F : NICKS), country: c.id, style,
    app: randomAppearance(c.id, fem ? 'f' : 'm'),
    stats: makeStats(style, rating),
    record: { w: wins, l: Math.max(0, Math.round(rand(0, wins / 2.5))), ko: Math.round(wins * rand(0.3, 0.7)) },
  };
}

export function opponentCountryFor(tier, playerCountry) {
  if (tier.region === 'id') return Math.random() < 0.85 ? 'ID' : pick(['MY', 'TH', 'PH']);
  if (tier.region === 'asia') return pick(asia.filter(x => x !== playerCountry));
  return pick(world.filter(x => x !== playerCountry));
}

export function buildLadder(tierIdx, playerCountry, gender = 'm') {
  const tier = TIERS[tierIdx];
  const list = [];
  for (let i = 0; i < tier.count; i++) {
    const r = Math.round(tier.rating[0] + (tier.rating[1] - tier.rating[0]) * (i / (tier.count - 1)));
    const o = generateOpponent(opponentCountryFor(tier, playerCountry), r, { gender });
    o.rank = tier.count - i;
    o.result = null;
    list.push(o);
  }
  list[list.length - 1].champion = true;
  return list;
}

export function formatRp(v) {
  if (v >= 1e9) return 'Rp ' + (v / 1e9).toFixed(2).replace('.', ',') + ' M';
  if (v >= 1e6) return 'Rp ' + (v / 1e6).toFixed(1).replace('.', ',') + ' jt';
  return 'Rp ' + Math.round(v).toLocaleString('id-ID');
}

// ===== Save / Load =====
const SLOT_KEY = n => `fi27_slot_${n}`;
export const SLOTS = 3;
export const Save = {
  list() {
    const out = [];
    for (let i = 1; i <= SLOTS; i++) {
      try { const s = localStorage.getItem(SLOT_KEY(i)); out.push(s ? JSON.parse(s) : null); } catch (e) { out.push(null); }
    }
    return out;
  },
  load(n) { try { const s = localStorage.getItem(SLOT_KEY(n)); return s ? JSON.parse(s) : null; } catch (e) { return null; } },
  save(n, data) {
    try { data.slot = n; data.savedAt = Date.now(); localStorage.setItem(SLOT_KEY(n), JSON.stringify(data)); localStorage.setItem('fi27_last', String(n)); return true; } catch (e) { return false; }
  },
  remove(n) { try { localStorage.removeItem(SLOT_KEY(n)); } catch (e) { } },
  last() { try { const n = +localStorage.getItem('fi27_last'); return n && this.load(n) ? n : 0; } catch (e) { return 0; } },
};

export const DEFAULT_SETTINGS = { master: 0.9, crowd: 0.8, sfx: 0.9, music: 0.55, shake: true, quality: 'auto', roundTime: 90, difficulty: 1, aspect: 'full', vibrate: true, voice: false, hints: true, res: 'auto', cutscene: 'full', commentary: false, v: 3 };
export function loadSettings() {
  try {
    const s = Object.assign({}, DEFAULT_SETTINGS, JSON.parse(localStorage.getItem('fi27_settings') || '{}'));
    if ((s.v || 0) < 2) { s.v = 2; s.aspect = 'full'; s.quality = 'auto'; s.res = 'auto'; } // v1.2: layar penuh & grafis otomatis baru
    if (s.v < 3) { s.v = 3; s.voice = false; s.commentary = false; } // v1.4: suara TTS robotik dimatikan
    return s;
  } catch (e) { return Object.assign({}, DEFAULT_SETTINGS); }
}
export function saveSettings(s) { try { localStorage.setItem('fi27_settings', JSON.stringify(s)); } catch (e) { } }

export function newCareer(f) {
  return {
    version: 1,
    fighter: f,
    tier: 0, ladder: buildLadder(0, f.country, f.app && f.app.gender),
    record: { w: 0, l: 0, d: 0, ko: 0 },
    money: 250000, fame: 0, xp: 3, week: 1,
    titles: [], history: [], byonDone: [],
  };
}
