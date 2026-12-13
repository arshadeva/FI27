// FI27 - HP petarung: FI-Gram (sosmed), Pesan (DM/pacaran), Dompet & Investasi, Toko Aset, Keluarga, Brand
import { esc } from './ui.js';
import { icon } from './icons.js';
import { formatRp, TIERS } from './data.js';
import * as Life from './life.js';

const TABS = [
  ['gram', 'FI-Gram', 'camera'], ['dm', 'Pesan', 'mic'], ['brand', 'Brand', 'star'], ['dompet', 'Dompet', 'money'],
  ['aset', 'Aset', 'home'], ['keluarga', 'Keluarga', 'heart'], ['notif', 'Info', 'list'],
];

export function openPhone(game, opts = {}) {
  const st = { tab: opts.tab || 'gram', chat: null, shop: opts.shop || null };
  const c = game.career; const L = Life.ensureLife(c);
  const close = () => { game.saveCareer(true); (opts.onClose || (() => game.hub()))(); };
  const prevBack = game.backFn;
  game.backFn = () => { if (st.chat) { st.chat = null; render(); } else close(); };

  const avatar = (app, big) => `<span class="ava ${big ? 'big' : ''}" style="background:${app && app.skin || '#c68a5c'}"><i style="background:${app && app.hairColor || '#111'}"></i></span>`;
  const head = () => `<div class="phtop"><b>${esc(c.fighter.name)}</b><span>${Life.dateLabel(c)}</span><span class="pm">${formatRp(c.money)}</span><button class="btn ghost" data-a="close" style="font-size:.75em;padding:.5em 1em">${icon('back')} TUTUP</button></div>`;
  const tabs = () => `<div class="phtabs">${TABS.map(([id, n, ic]) => {
    let badge = '';
    if (id === 'brand' && L.brandOffers.length) badge = `<em>${L.brandOffers.length}</em>`;
    return `<button class="tab ${st.tab === id ? 'on' : ''}" data-a="tab" data-t="${id}">${icon(ic)}<span>${n}</span>${badge}</button>`;
  }).join('')}</div>`;

  function gram() {
    const posts = L.posts.slice(0, 12).map(p => `<div class="post"><div class="pimg t-${p.type}">${icon({ latihan: 'dumbbell', selfie: 'camera', mobil: 'bolt', rumah: 'home', pacar: 'heart', keluarga: 'user', sabuk: 'belt' }[p.type] || 'camera')}${p.viral ? '<em>VIRAL</em>' : ''}</div><div class="pcap"><b>${esc(c.fighter.nick)}</b> ${esc(p.cap)}<small>❤ ${Life.fmtFollowers(p.likes)} • 💬 ${Life.fmtFollowers(p.comments)} • +${Life.fmtFollowers(p.gain)} followers</small></div></div>`).join('') || '<div style="opacity:.6;padding:1em">Belum ada postingan. Ayo posting pertamamu!</div>';
    const types = Life.POST_TYPES.map(t => { const ok = Life.canPost(c, t); return `<button class="btn ${ok ? 'ghost' : 'ghost dis'}" data-a="post" data-p="${t.id}" style="font-size:.72em;padding:.5em .8em">${esc(t.name)}</button>`; }).join('');
    return `<div class="gprof">${avatar(c.fighter.app, true)}<div><b>@${esc(c.fighter.nick.toLowerCase().replace(/[^a-z0-9]/g, ''))}.fi27</b><div class="gst"><span><b>${L.posts.length}</b>Postingan</span><span><b>${Life.fmtFollowers(L.followers)}</b>Followers</span><span><b>${L.following}</b>Following</span></div><small>${esc(c.fighter.name)} • Petarung ${esc(TIERS[c.tier].short)} • Rekor ${c.record.w}-${c.record.l}${L.partner ? ' • ❤ ' + esc(L.partner.name) : ''}</small></div></div>
      <div class="gpost"><span>Buat postingan:</span>${types}</div>
      <div class="posts">${posts}</div>`;
  }
  function dmList() {
    const rows = [];
    if (L.partner) rows.push(L.partner);
    rows.push(...L.contacts);
    return `<div class="dml">${rows.map(x => {
      const last = (L.dms[x.id] || []).slice(-1)[0];
      const rel = L.partner && L.partner.id === x.id ? { pacar: 'Pacar ❤', tunangan: 'Tunangan 💍', menikah: 'Pasangan 💒' }[x.stage] : x.dateable ? 'Bisa diajak kencan' : 'Kenalan';
      return `<div class="li" data-a="chat" data-c="${x.id}">${avatar(x.app)}<div class="n">${esc(x.name)} <small>${esc(x.job)} • ${esc(Life.personaById(x.persona).name)} • ${rel}</small><small>${last ? esc((last.f === 'me' ? 'Kamu: ' : '') + last.t) : 'Belum ada pesan'}</small></div><div class="aff"><i style="width:${Math.round(x.aff)}%"></i></div></div>`;
    }).join('') || '<div style="opacity:.6;padding:1em">Belum ada pesan.</div>'}</div>`;
  }
  function chat() {
    const x = Life.contactById(L, st.chat); if (!x) { st.chat = null; return dmList(); }
    const isP = L.partner && L.partner.id === x.id;
    const msgs = (L.dms[x.id] || []).slice(-14).map(m => `<div class="msg ${m.f}">${esc(m.t)}</div>`).join('');
    st.opts = st.opts && st.optsFor === x.id ? st.opts : Life.dmOptions(x); st.optsFor = x.id;
    const acts = [];
    if (!isP && x.dateable) acts.push(`<button class="btn gold" data-a="date" style="font-size:.75em">${icon('heart')} Ajak Kencan (Restoran)</button>`);
    if (!isP && x.aff >= 70) acts.push(`<button class="btn" data-a="askout" style="font-size:.75em">💘 Tembak Jadi Pacar</button>`);
    if (isP) {
      acts.push(`<button class="btn gold" data-a="date" style="font-size:.75em">${icon('heart')} Kencan</button>`);
      if (x.stage === 'pacar') acts.push(`<button class="btn" data-a="propose" style="font-size:.75em">💍 Lamar</button>`);
      if (x.stage === 'tunangan') acts.push(`<button class="btn" data-a="marry" style="font-size:.75em">💒 Menikah (${formatRp(Life.weddingCost(c))})</button>`);
      if (x.stage !== 'menikah') acts.push(`<button class="btn ghost" data-a="breakup" style="font-size:.75em">Putus</button>`);
    }
    return `<div class="chat"><div class="chh"><button class="btn ghost" data-a="unchat" style="font-size:.7em;padding:.4em .8em">${icon('back')}</button>${avatar(x.app)}<div><b>${esc(x.name)}</b><small>${esc(x.handle)} • ${esc(x.job)} • ${x.age} th</small></div><div class="aff wide"><i style="width:${Math.round(x.aff)}%"></i><span>Rasa suka ${Math.round(x.aff)}</span></div></div>
      <div class="msgs" id="msgs">${msgs || '<div style="opacity:.5;text-align:center">Mulai obrolan!</div>'}</div>
      <div class="acts">${acts.join('')}</div>
      <div class="reps">${st.opts.map((o, i) => `<button class="rep" data-a="send" data-i="${i}">${esc(o.t)}</button>`).join('')}</div></div>`;
  }
  function brand() {
    const offers = L.brandOffers.map(o => `<div class="li"><div class="n">${esc(o.name)} <small>${esc(o.cat)} • ${o.weeks} minggu • ${formatRp(o.pay)}/minggu + bonus tanda tangan ${formatRp(o.pay * 2)}</small></div><button class="btn gold" data-a="acc" data-b="${o.id}" style="font-size:.75em">Terima</button><button class="btn ghost" data-a="rej" data-b="${o.id}" style="font-size:.75em">Tolak</button></div>`).join('');
    const act = L.brands.map(b => `<div class="li done"><div class="n">${esc(b.name)} <small>${formatRp(b.pay)}/minggu • sisa ${b.left} minggu</small></div><span class="st w">AKTIF</span></div>`).join('');
    const next = Life.BRANDS.filter(b => L.followers < b.fl).slice(0, 3).map(b => `<div class="li" style="opacity:.55"><div class="n">${esc(b.name)} <small>Butuh ${Life.fmtFollowers(b.fl)} followers</small></div>${icon('lock')}</div>`).join('');
    return `<div class="sec"><h4>Tawaran Masuk</h4>${offers || '<div style="opacity:.6;padding:.5em">Belum ada tawaran. Tambah followers dengan menang & posting!</div>'}<h4>Kontrak Aktif</h4>${act || '<div style="opacity:.6;padding:.5em">Belum ada.</div>'}<h4>Brand Berikutnya</h4>${next}<div style="opacity:.6;font-size:.8em;margin-top:.6em">Total penghasilan brand: ${formatRp(L.totalBrand)}</div></div>`;
  }
  function dompet() {
    const rows = Life.INVEST.map(iv => {
      const v = L.invest[iv.id], base = L.investIn[iv.id], pl = v - base;
      return `<div class="li"><div class="n">${esc(iv.name)} <small>${esc(iv.desc)}</small><small>Nilai: <b>${formatRp(v)}</b> ${base ? `<span style="color:${pl >= 0 ? '#3ad07a' : '#ff5a5a'}">(${pl >= 0 ? '+' : ''}${formatRp(Math.abs(pl)).replace('Rp ', pl < 0 ? '-Rp ' : 'Rp ')})</span>` : ''}</small></div>
        <div class="invb">${[0.1, 0.5].map(p => `<button class="btn ghost" data-a="inv" data-i="${iv.id}" data-p="${p}" style="font-size:.7em">+${p * 100}%</button>`).join('')}<button class="btn ghost" data-a="inv" data-i="${iv.id}" data-p="-1" style="font-size:.7em">Cairkan</button></div></div>`;
    }).join('');
    const upkeep = 150000 + L.owned.reduce((s, id) => s + ((Life.assetById(id) || {}).price || 0) * 0.0004, 0) + L.children.length * 1.5e6;
    return `<div class="sec"><div class="wal"><div><small>Uang Tunai</small><b>${formatRp(c.money)}</b></div><div><small>Kekayaan Bersih</small><b>${formatRp(Life.netWorth(c))}</b></div><div><small>Biaya Hidup / minggu</small><b>${formatRp(upkeep)}</b></div></div>
      <h4>Investasi</h4><div style="opacity:.6;font-size:.78em;margin-bottom:.4em">Tombol +10% / +50% memakai persentase dari uang tunai. Hasil investasi dihitung tiap minggu (1 pertandingan = 12 minggu).</div>${rows}</div>`;
  }
  function aset() {
    const types = st.shop ? [st.shop] : ['rumah', 'mobil', 'barang'];
    const names = { rumah: 'Properti', mobil: 'Kendaraan', barang: 'Barang Mewah' };
    return `<div class="sec">${types.map(t => `<h4>${names[t]}</h4>` + Life.ASSETS.filter(a => a.type === t && a.price > 0).map(a => {
      const own = L.owned.includes(a.id);
      return `<div class="li ${own ? 'me' : ''}"><div class="n">${esc(a.name)} <small>${esc(a.desc)} • Gengsi +${a.prestige}</small></div><b style="color:#ffd24a;font-size:.85em">${formatRp(a.price)}</b>${own ? `<button class="btn ghost" data-a="sell" data-x="${a.id}" style="font-size:.7em">Jual</button>` : `<button class="btn ${c.money >= a.price ? 'gold' : 'ghost dis'}" data-a="buy" data-x="${a.id}" style="font-size:.7em">Beli</button>`}</div>`;
    }).join('')).join('')}${st.shop ? '' : `<div style="opacity:.6;font-size:.78em;margin-top:.5em">Tempat tinggal: <b>${esc(Life.assetById(L.home).name)}</b>${L.car ? ` • Kendaraan utama: <b>${esc(Life.assetById(L.car).name)}</b>` : ''}</div>`}</div>`;
  }
  function keluarga() {
    const p = L.partner;
    const kids = L.children.map(k => `<div class="li"><div class="n">${k.g === 'm' ? '👦' : '👧'} ${esc(k.name)} <small>${Math.floor((L.weeks - k.born) / 52)} tahun</small></div></div>`).join('');
    return `<div class="sec"><h4>Pasangan</h4>${p ? `<div class="li me">${avatar(p.app)}<div class="n">${esc(p.name)} <small>${{ pacar: 'Pacar', tunangan: 'Tunangan', menikah: 'Suami/Istri' }[p.stage]} • ${esc(p.job)} • bersama sejak umur ${Life.START_AGE + Math.floor(p.since / 52)}</small></div><div class="aff wide"><i style="width:${Math.round(p.aff)}%"></i><span>Sayang ${Math.round(p.aff)}</span></div></div>
      <div class="row" style="justify-content:flex-start;gap:.5em;margin:.4em 0"><button class="btn ghost" data-a="gift" data-v="2000000" style="font-size:.72em">Hadiah Bunga & Coklat (Rp 2 jt)</button><button class="btn ghost" data-a="gift" data-v="35000000" style="font-size:.72em">Tas Branded (Rp 35 jt)</button><button class="btn ghost" data-a="gift" data-v="250000000" style="font-size:.72em">Perhiasan (Rp 250 jt)</button></div>`
      : '<div style="opacity:.6;padding:.5em">Masih jomblo. Ngobrol di menu Pesan, ajak kencan, lalu tembak!</div>'}
      ${L.pregnant ? `<div class="li">🤰 Sedang menanti buah hati • ${40 - L.pregnant.w} minggu lagi</div>` : ''}
      <h4>Anak</h4>${kids || '<div style="opacity:.6;padding:.5em">Belum punya anak. (Menikah dulu, lalu habiskan malam romantis bersama pasangan.)</div>'}
      <h4>Kehidupan</h4><div class="li"><div class="n">Umur ${Life.age(c)} <small>Karir dimulai umur ${Life.START_AGE}. Pensiun bisa umur ${Life.RETIRE_MIN}–${Life.RETIRE_MAX}.</small></div><div class="aff wide"><i style="width:${Math.round(L.mood)}%;background:#3ad07a"></i><span>Kebahagiaan ${Math.round(L.mood)}</span></div></div>
      ${L.exes.length ? `<div style="opacity:.5;font-size:.75em">Mantan: ${L.exes.map(esc).join(', ')}</div>` : ''}</div>`;
  }
  function notif() {
    return `<div class="sec">${L.notifs.slice().reverse().map(n => `<div class="li"><div class="r" style="font-size:.7em">${Life.START_AGE + Math.floor(n.w / 52)}th</div><div class="n" style="font-weight:600">${esc(n.t)}</div></div>`).join('') || 'Belum ada.'}</div>`;
  }

  function render() {
    const body = st.tab === 'gram' ? gram() : st.tab === 'dm' ? (st.chat ? chat() : dmList()) : st.tab === 'brand' ? brand() : st.tab === 'dompet' ? dompet() : st.tab === 'aset' ? aset() : st.tab === 'keluarga' ? keluarga() : notif();
    game.ui.screen(`<div class="screen dimfull phone">${head()}<div class="phbody">${tabs()}<div class="phc">${body}</div></div></div>`, handlers);
    const m = document.getElementById('msgs'); if (m) m.scrollTop = m.scrollHeight;
  }
  const toast = (t, ms = 2200) => game.ui.toast(t, ms);
  const handlers = {
    close,
    tab: d => { st.tab = d.t; st.chat = null; st.shop = null; render(); },
    post: d => { const r = Life.makePost(c, d.p); if (r.err) toast(r.err); else { toast(`Diposting! ❤ ${Life.fmtFollowers(r.likes)} likes • +${Life.fmtFollowers(r.gain)} followers${r.viral ? ' • VIRAL!' : ''}`, 2600); game.audio.confirm && game.audio.confirm(); } render(); },
    chat: d => { st.chat = d.c; st.opts = null; render(); },
    unchat: () => { st.chat = null; render(); },
    send: d => { const o = st.opts[+d.i]; Life.sendDM(c, st.chat, o); st.opts = null; render(); },
    date: () => {
      if (opts.inWorld) { const x = Life.contactById(L, st.chat); toast(`${x.name} sekarang menemanimu jalan-jalan! Pergi ke Restoran untuk kencan.`, 2800); opts.onCompanion && opts.onCompanion(x.id); return; }
      const r = Life.goDate(c, st.chat, 'restoran'); if (!r) return;
      if (r.err) toast(r.err); else { Life.advance(c, 0); toast(`Kencan romantis di restoran! (${formatRp(r.cost)}) Rasa suka +${r.gain}`, 2600); }
      render();
    },
    askout: () => { const r = Life.askOut(c, st.chat); game.ui.modal(r.ok ? '💘 Diterima!' : 'Ditolak...', esc(r.msg), [{ label: 'OK', fn: render }]); },
    propose: () => { const r = Life.propose(c); game.ui.modal(r.ok ? '💍 Bertunangan!' : 'Lamaran', esc(r.msg), [{ label: 'OK', fn: render }]); },
    marry: () => { const r = Life.marry(c); game.ui.modal(r.ok ? '💒 Selamat Menikah!' : 'Pernikahan', esc(r.msg), [{ label: 'OK', fn: render }]); },
    breakup: () => game.ui.modal('Putus?', `Yakin mau putus dengan ${esc(L.partner.name)}?`, [{ label: 'Batal', cls: 'ghost' }, { label: 'Putus', fn: () => { Life.breakUp(c); st.chat = null; render(); } }]),
    acc: d => { const r = Life.acceptBrand(c, d.b); if (r) toast(`Kontrak ${r.name} ditandatangani! Bonus ${formatRp(r.bonus)}`, 2600); render(); },
    rej: d => { Life.rejectBrand(c, d.b); render(); },
    inv: d => { const p = +d.p; if (p < 0) Life.investMove(c, d.i, -Infinity); else Life.investMove(c, d.i, Math.floor(c.money * p)); render(); },
    buy: d => { const r = Life.buyAsset(c, d.x); toast(r.msg, 2400); render(); },
    sell: d => game.ui.modal('Jual Aset?', `Dijual 70% dari harga beli.`, [{ label: 'Batal', cls: 'ghost' }, { label: 'Jual', fn: () => { const r = Life.sellAsset(c, d.x); if (r) toast(r.msg); render(); } }]),
    gift: d => { const r = Life.giftPartner(c, +d.v); if (r) toast(r.msg, 2400); render(); },
  };
  render();
  return { render, restoreBack: () => { game.backFn = prevBack; } };
}
