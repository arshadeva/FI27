# FI27 — Fighter Indonesia 27
**by Oscar Mandala**

Game fighter 3D **offline** untuk Android (landscape 16:9). Dibuat dengan Three.js (WebGL) dan dibungkus sebagai APK Android native (WebView + WebViewAssetLoader). Karakter memakai model 3D manusia asli (gratis, CC0) dengan tekstur kulit, otot, wajah dan rambut sungguhan; arena dan suara (sorakan penonton, bel ronde, peluit wasit, pukulan, musik lobby) dibuat prosedural, jadi APK tetap kecil dan tidak butuh internet.

## Fitur
- **Mode Karir** ala "Become a Legend": Tarung Tarkam → Semi Profesional → Profesional Nasional → Antar Negara (Asia) → Kejuaraan Dunia → Legenda.
- **Buat Petarung**: nama, julukan, asal negara (20 negara), gaya tarung (Tinju, Muay Thai, Pencak Silat, Kickboxing, MMA), tinggi, berat, warna kulit, 10 gaya rambut, warna rambut, jenggot/kumis, warna celana & sarung tinju.
- **Mode Nyali Combat**: tarung showbiz ala BYON dengan panggung neon, trash talk, dan bayaran besar (bisa juga dari menu karir).
- **Tarung Cepat**: pilih arena, kesulitan, jumlah ronde.
- **Save / Load**: 3 slot, autosave setelah tiap pertarungan karir, simpan manual dari menu karir.
- **Backup save ke file** (v1.5): Load Data → *Backup (Ekspor)* simpan file `.json` (pilih folder Download / Google Drive). Setelah hapus / install ulang / update game: Load Data → *Pulihkan (Impor)* → pilih file itu, progres kembali seperti semula. Ada juga opsi kode teks.
- Wasit 3D (hitungan knockdown), juri (keputusan angka), knockdown / KO / TKO, kombo, blok, hindar, serangan spesial.
- Penonton 3D yang bersorak, suara penonton dinamis, bel ronde, peluit wasit, suara wasit (TTS jika tersedia).
- **Pra-tanding sinematik**: konferensi pers (pilih jawaban: Hormat / Percaya Diri / Provokasi), timbang badan sambil pose dengan timbangan digital, walk-in masuk ring lewat lorong penonton, face off, dan perkenalan wasit.
- **Timer ronde** (m:ss, peringatan 10 detik terakhir). Saat waktu habis petarung kembali ke sudut, duduk dan **dipijat pelatih**, lalu pilih taktik ronde berikutnya.
- **Pelatih di sisi ring** memberi instruksi selama ronde; **statistik & log pertandingan sementara** (tombol statistik / jeda / panel sudut).
- **Upacara juara**: wasit mengangkat tangan pemenang, juara mengangkat sabuk dengan konfeti (pertarungan gelar).
- **Render HD 720p / 1080p** (Pengaturan > Resolusi Render), model karakter halus dengan pencahayaan lingkungan (PBR), semua ikon & bendera berupa **SVG**, tombol sentuh lebih besar & responsif (joystick mengambang, getar singkat).
- **Penonton berbentuk manusia** (kaki, badan, kepala, rambut/topi, lengan) yang bersorak, tepuk tangan, dan **fans yang memotret pakai HP dengan flash**; animasinya dihitung di GPU jadi ringan.
- **Layar penuh** (tidak ada bar hitam di HP layar lebar), **tombol KEMBALI** di layar, tombol tarung lebih berjarak.
- Gerakan lebih halus: animasi sendi pakai pegas teredam + kurva spline, gerak petarung berakselerasi, kamera dihaluskan.
- **v1.3 — Model 3D asli**: badan berotot bertekstur (normal map), wajah jelas, **7 template wajah** (Standar, Rahang Kotak, Tirus, Bulat, Tegas, Hidung Mancung, Petarung), **rambut sungguhan** (Botak, Cepak, Crop Pendek, Belah Samping, Gondrong, Cepol/Kuncir) dengan warna bebas, alis tebal/tipis, warna mata, brewok, pilihan **petarung laki-laki / perempuan**. Celana, sepatu, kaos wasit & jaket pelatih mengikuti gerak tubuh. Animasi lama di-retarget ke kerangka model (65 tulang, jari mengepal saat bertarung).
- **v1.4 — Gerakan lebih maskulin**: kuda-kuda petinju baru (sarung di dagu, siku rapat, dagu turun, kaki lebar & lutut ditekuk), langkah geser petinju, jalan tegap dengan ayunan bahu, pose berdiri & face off baru.
- Teks komentator opsional (Pengaturan > Teks Komentator). Suara robot TTS dimatikan secara bawaan (bisa dinyalakan di Pengaturan).
- **Musik lobby** baru: groove santai + bonang/gamelan dan gong (prosedural, tanpa file).
- **v1.5 — Kehidupan & Kota**:
  - **Tanpa stamina**: pukul & tendang kapan saja, tidak ada lagi stun karena stamina habis.
  - Grafis lebih HD (resolusi 1440p di grafis Tinggi, bayangan lembut 2048, tekstur anisotropik 8x) dan gerak idle lebih natural (bounce petinju, napas, pindah berat badan).
  - **Ring girl** menemani saat timbang badan, membawa papan ronde saat istirahat, dan ikut foto bersama juara (plus pasanganmu naik ring).
  - **Konferensi pers** 3 pertanyaan wartawan acak (8 topik × 4 jawaban: percaya diri, rendah hati, provokasi, bercanda, dingin...) dengan reaksi lawan; jawaban memengaruhi popularitas, followers & agresivitas lawan.
  - **HP & FI-Gram**: followers, posting (latihan, selfie, mobil, rumah, pasangan, keluarga, sabuk), bisa viral; **DM** dengan kenalan & fans (pilihan balasan sesuai kepribadian), kencan, tembak jadi pacar, lamar, menikah, punya anak.
  - **Uang dipakai**: beli rumah (kos → mansion / villa), kendaraan (motor → supercar), barang mewah; **investasi** deposito, saham, reksa dana, kripto; **kontrak brand** sesuai jumlah followers.
  - **Umur**: karir mulai umur 20, 1 pertandingan = 3 bulan, atribut menurun pelan mulai umur 34, **pensiun** umur 40–45 dengan layar warisan.
  - **Kota (open world)**: jalan bebas di kota 3D (joystick + geser layar untuk kamera), **gandengan tangan dengan pasangan**, lalu lintas & pejalan kaki, siang-malam, naik kendaraan milikmu, datangi Rumah, Hotel, Gym, Restoran, Kafe, Dealer, Mall, Bank, Agensi Brand, Agen Properti, Gedung Pernikahan, Arena. Adegan romantis ditampilkan dengan layar memudar (tidak eksplisit).
- Kamera samping yang stabil (tidak bikin pusing), guncangan kamera bisa dimatikan, grafis Rendah/Sedang/Tinggi + penyesuaian performa otomatis.

## Kontrol
Joystick kiri: gerak (kanan maju, kiri mundur, atas/bawah memutar). Tombol: JAB (2x = straight), HOOK, TENDANG/UPPER, BLOK (tahan), HINDAR, SPESIAL. Saat knockdown: ketuk tombol cepat untuk bangkit.
Keyboard (browser): WASD, J, K, L, I/Shift, Spasi, U, Esc.

## Build APK
APK dibuat otomatis oleh **GitHub Actions** (`.github/workflows/build-apk.yml`) di setiap push:
- File APK ada di tab **Releases** (tag `v1.0.<nomor>`) dan sebagai **artifact** di tab Actions.

Build lokal:
```bash
cd web && npm ci && npm run build      # bundle game ke android/app/src/main/assets/www
cd ../android && gradle assembleRelease # butuh JDK 17 + Android SDK 36
```

### Tanda tangan APK (opsional, disarankan)
Tanpa secret, APK ditandatangani debug key yang berbeda tiap build (update harus uninstall dulu, data save ikut terhapus — pakai fitur Backup / Pulihkan sebelum uninstall).
Agar bisa update tanpa uninstall, buat keystore sekali lalu isi GitHub Secrets:
`KEYSTORE_BASE64` (isi `base64 -w0 fi27.jks`), `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`.
```bash
keytool -genkeypair -v -keystore fi27.jks -alias fi27 -keyalg RSA -keysize 2048 -validity 10000
```

## Struktur
- `web/src` — kode game (main, fight, fighter, model, commentary, arena, crowd, cinematics, audio, ui, data, life, phone, world)
- `web/models` — model GLB + tekstur karakter (dikompres)

## Kredit aset
- Model karakter & rambut: **Universal Base Characters** oleh **Quaternius** (lisensi CC0 / domain publik) — quaternius.com
- `android/` — proyek Android (Java, AGP 8.11, compileSdk/targetSdk 36, minSdk 24)
