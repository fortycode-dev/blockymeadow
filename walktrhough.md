# Walkthrough Blocky Meadow Quest

Dokumentasi arsitektur, penyimpanan data, dan deployment server dalam Bahasa Indonesia. Disusun berdasarkan implementasi proyek pada 16 Desember 2026.

## 1. Gambaran aplikasi

Blocky Meadow Quest adalah permainan edukasi multiplayer berbasis browser untuk 1–4 pemain per ruangan. Antarmuka utama berbahasa Indonesia; materi mencakup Matematika, English, Akhlak, dan Agama Islam. Pemain bergabung menggunakan kode ruangan tujuh digit, tanpa membuat akun.

| Mode | Aktivitas | Durasi dan akhir permainan |
| --- | --- | --- |
| Sunny Meadow (`meadow`) | Menjelajah, menjawab soal peti, dan memancing | 3/5/7 menit; berakhir saat waktu habis atau peti selesai dikumpulkan |
| Halloween Night (`halloween`) | Menjawab soal untuk mendapatkan satu balok, lalu membangun benteng bersama | 3/5/7 menit; waktu habis atau target peti dan benteng selesai; memancing dinonaktifkan |
| Dream House & Garden (`homestead`) | Membangun 83 bagian rumah, kebun, dan halaman, lalu mengisi perabot dan membangun kandang | 10/15 menit atau tanpa batas; jika waktu habis sebelum bangunan utama selesai, pertandingan berakhir |

Rumah berukuran 15×15 tile dengan dua kamar tidur, ruang keluarga, dapur, dan kamar mandi. Kelima ruangan terhubung melalui lorong tengah dan lima pintu dalam. Target awal adalah 83 bagian: 56 bagian rumah, 12 kebun, dan 15 halaman. Bagian boleh dibangun dalam urutan apa saja. Atap menghilang saat pemain masuk agar isi ruangan terlihat.

Setelah 83 bagian Homestead selesai, penghitung waktu dihentikan dan pemain tetap dapat menjelajah sampai meninggalkan ruangan. Empat kuda, empat sepeda, dan enam rusa muncul. Menunggang dan berburu rusa dengan panah kartun adalah permainan bebas, tanpa soal atau tambahan skor edukasi. Jumlah rusa yang didapat dicatat terpisah; rusa muncul kembali setelah delapan detik.

Fase ini juga membuka kolam renang di utara rumah, taman bermain di timur laut, serta garis pembangunan kandang di timur. Setelah perayaan delapan detik, peti baru menyediakan enam bagian kandang ayam, delapan bagian kandang sapi, dan 18 perabot. Peti **Perabot** menampilkan jenis perabot, mata pelajaran, kesulitan, dan poin sebelum dibuka. Jawaban benar memberi poin soal serta satu perabot; pemain membawanya ke kotak emas yang cocok di dalam ruangan untuk pemasangan otomatis (+10 poin). Hanya satu bahan/perabot boleh dibawa. Target awal tetap 83 bagian; progres kandang dan perabot dihitung terpisah. Setiap kamar tidur mendapat tempat tidur, lemari, dan meja samping; ruang keluarga mendapat sofa, meja, rak buku, karpet, dan kursi; dapur mendapat kabinet, kompor, kulkas, dan meja makan; kamar mandi mendapat bak mandi, toilet, dan wastafel. Ruangan tetap dapat dilalui setelah seluruh perabot terpasang, dan karpet dapat diinjak.

Setelah setiap kandang selesai, server memunculkan empat ayam atau tiga sapi, yang berkeliaran di pekarangannya dan terlihat oleh seluruh pemain. Perabot dan kandang dapat dikerjakan dalam urutan apa saja. Menyelesaikan seluruh perabot tidak mengakhiri permainan. Aturan tiga jawaban salah tetap berlaku per pemain per peti; pemain lain masih boleh menjawab.

Dekati tangga kolam dan pilih **Berenang**, gunakan joystick/tombol arah, lalu **Keluar kolam** untuk kembali ke darat. Seluncuran dipakai satu pemain: karakter otomatis naik tangga tiga detik lalu meluncur 1,7 detik sambil mengangkat tangan. Jungkat-jungkit menunggu minimal dua pemain yang duduk di dua kursinya; gerakan berhenti jika satu pemain turun/terputus. Tombol **Turun dari permainan** atau E mengakhiri aktivitas.

Memancing di kolam alami baru terbuka setelah rumah selesai dan merupakan permainan bebas: lempar umpan, tunggu gigitan, lalu tarik ikan tanpa soal atau poin edukasi. Jumlah ikan dan animasinya tetap diperbarui. Mode Sunny Meadow mempertahankan memancing berbasis soal; Halloween tetap tanpa memancing. Semua aktivitas baru dinonaktifkan sebelum rumah selesai.

## 2. Arsitektur sistem

```mermaid
flowchart LR
    B[Browser: React + Phaser] <-->|HTTPS dan Socket.IO| N[Nginx: TLS dan reverse proxy]
    N <-->|HTTP / WebSocket ke port 3002| S[Node.js: Express + Socket.IO]
    S --> R[RoomManager]
    R --> G[GameSession dan sesi aktivitas]
    G --> M[State ruangan di RAM]
    G --> Q[Bank soal: question.json]
```

Pada komputer lokal, browser dapat langsung mengakses Node.js tanpa Nginx. Saat development, Vite melayani frontend dan meneruskan koneksi `/socket.io` ke backend.

### 2.1 Teknologi

| Lapisan | Teknologi dan fungsi |
| --- | --- |
| Tampilan dunia | Phaser 3: peta, sprite, animasi, kamera, efek, input |
| Antarmuka | React 19 dan CSS: lobi, HUD, pilihan karakter, modal soal, hasil |
| Bahasa dan build | TypeScript, Vite 6; konfigurasi versi tepat di `package-lock.json` |
| Backend | Node.js, Express 5, Socket.IO 4 |
| Grafis | Tekstur pixel art orisinal yang digambar secara prosedural |
| Audio | Web Audio API untuk musik/SFX; bundle MP3 Gadis dari edge-tts untuk narasi; Web Speech API sebagai cadangan |
| Penyimpanan | JSON di disk, state server di RAM, preferensi dan sesi di browser |

### 2.2 Struktur direktori

```text
minecraft-quest/
├── client/
│   ├── src/
│   │   ├── game/
│   │   │   ├── assets/       # Generator tekstur pixel art
│   │   │   ├── audio/        # AudioManager
│   │   │   ├── entities/     # Visual fishing, fortress, homestead, exploration
│   │   │   ├── map/          # Tampilan peta
│   │   │   └── scenes/       # MeadowScene: dunia dan pemain
│   │   ├── network/         # Socket.IO client dan store React
│   │   └── ui/              # Lobi, HUD, modal, kontrol sentuh
│   ├── dist/                # Hasil npm run build
│   └── vite.config.ts
├── server/src/
│   ├── index.ts             # Entry point, port, shutdown
│   ├── app.ts               # Express, Socket.IO, routing event, loop server
│   ├── RoomManager.ts       # Ruangan, anggota, token, reconnect
│   ├── GameSession.ts       # State pertandingan dan aturan utama
│   ├── FishingSession.ts
│   ├── FortressSession.ts
│   ├── HomesteadSession.ts
│   ├── ExplorationSession.ts
│   ├── PostHomeSession.ts    # Perabot, kolam, taman bermain, kandang/hewan
│   ├── questions.ts         # Memuat dan memvalidasi bank soal
│   ├── checkQuestions.ts    # Perintah pemeriksaan soal
│   └── data/question.json   # Bank soal yang dapat diedit
├── shared/                  # Tipe, peta, collision, aturan bersama
├── tests/                   # Pengujian aturan dan jaringan
├── docs/VERIFICATION.md     # Catatan verifikasi fitur
├── package.json
└── package-lock.json
```

### 2.3 Pembagian tanggung jawab

**Client** menampilkan dunia, membaca input, menginterpolasi gerakan, mengelola modal dan audio. `client/src/network/store.ts` menyimpan snapshot publik yang diterima dari server. Koneksi menggunakan origin halaman saat ini, sehingga frontend dan backend dapat dilayani melalui satu domain tanpa konfigurasi URL API tambahan.

**Server bersifat authoritative:** keputusan skor, posisi valid, tabrakan, kepemilikan peti, jawaban benar, bahan bangunan, kendaraan, dan hasil panah ditentukan server. Client mengirim arah gerakan, bukan posisi atau kecepatan yang harus dipercaya server.

`RoomManager` membuat kode unik, membatasi empat pemain, menyimpan kredensial sesi, memindahkan peran host, dan membersihkan anggota yang terputus. `GameSession` mengoordinasikan pertandingan; sesi terpisah mengurus memancing, benteng/zombie, pembangunan rumah, serta kendaraan/rusa/panah. `PostHomeSession` mengelola 14 bagian kandang dan 18 perabot, spawn hewan, berenang, dan lintasan taman bermain secara authoritative. Reservasi bahan memperhitungkan isi peti dan barang yang sedang dibawa sehingga tidak ada hadiah berlebih untuk target terakhir. Input gerakan tidak dapat mengambil alih lintasan otomatis seluncuran/jungkat-jungkit. Geometri kolam, permainan, pekarangan, dan collision ada di `shared/activities.ts`. Denah lima ruangan, ukuran bagian bangunan, dan collision utama berada di `shared/homestead.ts`; titik perabot yang sesuai tiap ruangan berada di `shared/furniture.ts`. Snapshot `homesteadActivities` memisahkan `barnSlots` dan `furnitureSlots`. Keduanya memakai event peti dan `homestead:place_item` yang sama. Penempatan ditolak jika jenis salah, terlalu jauh, sudah terisi, atau akan menimpa pemain dengan objek solid.

`shared/` menyediakan kontrak data dan fungsi peta yang digunakan kedua sisi. Memakai aturan bersama membantu tampilan client sesuai dengan perhitungan server, tetapi server tetap memvalidasi setiap tindakan.

### 2.4 Alur koneksi dan permainan

1. Pemain membuat atau bergabung ke ruangan. Server mengembalikan `roomCode`, `playerId`, token sesi, dan snapshot ruangan.
2. Host memilih mode/durasi. Pemain memilih avatar dan menyatakan siap.
3. Host memulai pertandingan. Server menyiapkan item acak dan hitung mundur tiga detik.
4. Loop server berjalan setiap 50 ms, sekitar 20 tick/detik. Server memproses input, collision, timer, NPC, dan aktivitas, lalu mengirim snapshot publik.
5. Saat peti diambil, server memeriksa jarak dan mengunci peti untuk satu pemain. Kunci berlaku maksimal 120 detik, dibatasi waktu akhir pertandingan jika ada.
6. Server mengirim soal tanpa `correctIndex`. Saat jawaban diterima, server mencocokkannya dengan bank soal dan memperbarui state.
7. Jawaban benar memberi 10/20/30 poin sesuai tingkat kesulitan. Setelah tiga jawaban salah pada peti yang sama, hanya pemain tersebut yang diblokir dari peti itu untuk pertandingan tersebut; pemain lain tetap dapat menjawab.
8. Putus koneksi melepaskan peti, aktivitas memancing, dan kendaraan. Anggota diberi masa reconnect sekitar 30 detik sebelum dibersihkan. Slot sementara tetap dihitung dalam kapasitas empat pemain.

Pemain baru dapat bergabung di lobi, saat hitung mundur, atau ketika permainan sudah berjalan, termasuk fase eksplorasi setelah rumah selesai. Saat masuk di tengah permainan, pemain langsung masuk ke peta tanpa menekan Siap, memulai dengan skor nol, serta ditempatkan di tanah yang aman dengan memperhitungkan bangunan, kolam, permainan, dan pemain lain. Timer, match ID, skor teman, peti terkunci, serta progres dunia tetap dipertahankan. Snapshot juga memuat farm/hewan dan aktivitas yang sedang berlangsung, sehingga pemain baru dapat langsung membantu membangun atau menjadi pemain kedua di jungkat-jungkit.

Batas empat pemain tetap berlaku dan mencakup slot yang sedang menunggu reconnect. Ruangan dengan pertandingan yang sudah berakhir menerima pemain baru setelah host memilih Main lagi dan kembali ke lobi. Pemain lama dengan token sesi sah tetap dapat menyambung kembali selama keanggotaannya belum dibersihkan. Jika seluruh anggota sebelumnya sedang terputus, pemain baru yang terhubung akan menerima peran host.

### 2.5 Event jaringan utama

| Event | Arah | Fungsi |
| --- | --- | --- |
| `room:create`, `room:join`, `room:resume`, `room:leave` | Client → server | Siklus hidup keanggotaan |
| `player:update`, `room:settings` | Client → server | Nama/avatar/siap serta pengaturan host |
| `game:start`, `game:again` | Client → server | Mulai permainan atau kembali dari hasil ke lobi |
| `player:move` | Client → server | Input arah `dx`, `dy` |
| `item:lock`, `item:unlock`, `item:answer` | Client → server | Mengambil peti, membatalkan, menjawab |
| `fishing:cast`, `fishing:hook`, `fishing:cancel`, `fishing:answer` | Client → server | Alur memancing |
| `fortress:place_block`, `homestead:place_item` | Client → server | Penempatan bahan bangunan |
| `ride:mount`, `ride:dismount`, `deer:shoot` | Client → server | Aktivitas setelah Homestead selesai |
| `activity:enter`, `activity:leave`, `fishing:reel` | Client → server | Berenang/taman bermain serta penarikan ikan bebas |
| `room:updated` | Server → client | Snapshot state publik |
| `game:started`, `game:ended` | Server → client | Perubahan fase pertandingan |
| `item:resolved`, `fishing:caught`, `deer:hunted` | Server → client | Efek hasil aktivitas |
| `homestead:placed`, `homestead:completed`, `fortress:placed`, `fortress:completed` | Server → client | Efek dan progres pembangunan |

Sebagian besar perintah menggunakan acknowledgment `{ ok: true, data }` atau `{ ok: false, error }`. Gerakan dikirim tanpa acknowledgment. Definisi payload dan implementasi lengkap tersedia di `shared/types.ts` dan `server/src/app.ts`.

## 3. Database dan penyimpanan data

### 3.1 Kondisi saat ini

**Belum ada database SQL, MongoDB, Redis, akun pengguna, atau penyimpanan progres permanen.** Menjalankan aplikasi tidak memerlukan instalasi database maupun `DATABASE_URL`.

| Data | Lokasi | Masa berlaku |
| --- | --- | --- |
| Bank 120 soal dan kunci jawaban | `server/src/data/question.json` | Tetap ada di disk sampai file diubah |
| Bundle suara Gadis | `client/public/speech/gadis/` dan manifest di `client/src/game/audio/` | File MP3 statis; dimuat browser saat tombol dengarkan ditekan |
| Ruangan, anggota, token reconnect | `Map` di RAM Node.js | Selama proses dan keanggotaan ruangan masih aktif |
| Posisi, skor, percobaan salah, kunci peti, timer | RAM, di dalam sesi pertandingan | Selama sesi aktif; direset saat pertandingan baru |
| Bagian rumah/benteng, kendaraan, rusa, panah | RAM sesi mode terkait | Tidak bertahan melewati restart server |
| Kandang, ayam/sapi, kursi jungkat-jungkit, fase seluncuran/berenang | RAM `PostHomeSession` | Selama ruangan/proses aktif; aktivitas dilepas saat disconnect |
| Kredensial reconnect | `sessionStorage`, key `meadow-session` | Sesi tab/browser; bukan akun permanen |
| Nama terakhir | `localStorage`, key `meadow-name` | Sampai dihapus oleh pengguna/browser |
| Pengaturan audio dan zoom | `localStorage`, key `meadow-audio`, `meadow-zoom` | Sampai dihapus oleh pengguna/browser |

Restart aplikasi, reboot VPS, atau crash proses menghapus semua ruangan, skor, dan bangunan aktif. Restart otomatis oleh systemd tidak memulihkan progres. Jika semua anggota keluar, ruangan dihapus; anggota yang putus koneksi dibersihkan setelah masa reconnect. Bank soal tetap tersedia karena tersimpan sebagai file.

### 3.2 Model data logis

```mermaid
erDiagram
    ROOM ||--|{ PLAYER : memiliki
    ROOM ||--|| GAME_SESSION : menjalankan
    GAME_SESSION ||--o{ MYSTERY_ITEM : menyediakan
    QUESTION ||--o{ MYSTERY_ITEM : digunakan_oleh
    GAME_SESSION ||--o{ BUILD_SLOT : mengelola
    GAME_SESSION ||--o{ RIDE : mengelola
    GAME_SESSION ||--o{ DEER : mengelola
```

Diagram ini menggambarkan hubungan objek di memori, **bukan tabel database yang sudah diimplementasikan**. `Room` menyimpan kode dan host; `Player` menyimpan avatar, posisi, skor, statistik, dan barang bawaan. `StoredItem` menghubungkan peti ke ID soal dan penghitung salah per pemain. `RoomState` adalah versi publik untuk browser, sedangkan token anggota dan kunci jawaban disimpan di sisi server.

### 3.3 Menambah soal

Edit **`server/src/data/question.json`**, berupa satu array JSON. Nama file menggunakan bentuk tunggal `question.json`.

```json
[
  {
    "id": "math_e_11",
    "category": "math",
    "difficulty": "easy",
    "points": 10,
    "ageGroup": "3-5",
    "question": "Ada satu apel dan satu apel lagi. Berapa jumlahnya?",
    "visual": "🍎 + 🍎",
    "options": ["1", "2", "3"],
    "correctIndex": 1,
    "ttsLang": "id-ID"
  }
]
```

Contoh di atas menunjukkan format satu soal. Saat menambah soal, sisipkan objek baru ke array yang sudah ada, jangan mengganti seluruh bank dengan contoh tersebut. Pastikan ID belum dipakai.

| Field | Ketentuan |
| --- | --- |
| `id` | Teks unik dan tidak kosong |
| `category` | `math`, `english`, `akhlak`, atau `agama` |
| `difficulty` | `easy`, `medium`, atau `hard` |
| `points` | Wajib sesuai difficulty: 10, 20, atau 30 |
| `ageGroup` | `3-5` atau `6-8`; saat ini metadata, bukan filter ruangan |
| `question` | Teks pertanyaan tidak kosong |
| `visual` | Opsional, teks/emoji |
| `options` | Tepat tiga pilihan teks berbeda dan tidak kosong |
| `correctIndex` | Indeks 0/1/2: pilihan pertama/kedua/ketiga |
| `ttsLang` | `id-ID` atau `en-US` |

Gunakan UTF-8, tanda kutip ganda, tanpa komentar dan tanpa koma setelah elemen terakhir. Saat ini bank berisi 120 soal: empat kategori × tiga kesulitan × sepuluh soal. Jumlah tersebut dapat ditambah; validator tidak mengharuskan total tetap 120.

Validasi di Windows:

```powershell
npm.cmd run check:questions
```

Di Linux, gunakan `npm run check:questions`. Bank soal dimuat saat proses server dimulai: **restart server setelah perubahan**. Agar suara Gadis sesuai soal baru, jalankan `npm.cmd run speech:generate`, `npm.cmd run speech:check`, lalu build ulang frontend sebelum restart. Tanpa pembaruan bundle, soal baru/berubah memakai suara perangkat sebagai cadangan jika tersedia. Restart tetap mengakhiri ruangan aktif. Frontend tidak boleh diberi akses publik ke file bank soal karena memuat kunci jawaban.

Bundle Gadis menggunakan `id-ID-GadisNeural` untuk seluruh soal dan narasi, termasuk pertanyaan English, dengan kecepatan dikurangi 15%. Tombol dengarkan tersedia untuk sambutan, soal dan tiga pilihan, hasil jawaban, bantuan, dan hasil pertandingan. Tekan kembali untuk menghentikan. Suara mengikuti mute; musik dikecilkan selama pembacaan. Label antarmuka menjelaskan bahwa suara dibuat secara sintetis dengan AI.

Pembuatan bundle memakai [edge-tts](https://github.com/rany2/edge-tts), dengan panduan aksesibilitas dari [speech skill](https://github.com/openai/skills/blob/main/skills/.curated/speech/SKILL.md). Ini tidak memanggil OpenAI API dan tidak memerlukan API key. Untuk membuat atau memperbarui bundle di Windows:

```powershell
python -m venv .venv-speech
.\.venv-speech\Scripts\python.exe -m pip install -r scripts/requirements-speech.txt
npm.cmd run speech:generate
npm.cmd run speech:check
npm.cmd run build
```

Python 3.10+ dan internet hanya diperlukan pada komputer pembuat bundle. Generator membaca soal/pilihan dan `shared/narration.json`, memakai cache berdasarkan isi teks, lalu menulis MP3 serta manifest. Data pemain dan kunci jawaban tidak dikirim untuk sintesis. Jika terhenti, jalankan kembali untuk memakai cache yang telah selesai. Simpan manifest dan MP3 ke Git bersama perubahan soal. Server hosting cukup memakai bundle yang sudah dibuat; tidak membutuhkan Python atau koneksi TTS saat bermain.

### 3.4 Jika nanti membutuhkan database

Untuk menyimpan rumah, riwayat belajar, dan progres setelah restart, diperlukan pengembangan tambahan: desain identitas pemain, skema data, migrasi, transaksi hasil jawaban, snapshot progres, serta proses pemulihan sesi. PostgreSQL dapat digunakan untuk data permanen; Redis dapat membantu koordinasi real-time jika arsitektur nantinya diubah untuk banyak instance.

Ini merupakan arah pengembangan, belum tersedia pada kode saat ini. Menambahkan variabel koneksi database saja tidak akan mengaktifkan penyimpanan progres.

## 4. Menjalankan pada Windows dan Wi-Fi lokal

Prasyarat proyek: Node.js 22 atau lebih baru dan npm. Lingkungan lokal yang diperiksa memakai Node.js 22.18.0. Gunakan versi LTS yang masih didukung dan jalankan pengujian saat mengganti versi mayor; installer tersedia melalui [situs resmi Node.js](https://nodejs.org/en/download).

```powershell
cd H:\Projects\minecraft-quest
npm.cmd ci
npm.cmd run check:questions
npm.cmd run build
npm.cmd start
```

Buka `http://localhost:3002`. Perangkat lain pada Wi-Fi yang sama membuka `http://IP-KOMPUTER:3002`, memakai alamat LAN yang dicetak server. Izinkan Node.js melalui Windows Firewall untuk jaringan privat jika diminta. Jaringan tamu dengan isolasi perangkat dapat menghalangi koneksi.

Gunakan `npm.cmd` karena PowerShell pada komputer ini memblokir `npm.ps1`. Tidak perlu mengubah execution policy untuk menjalankan perintah tersebut.

Untuk development dengan pembaruan otomatis:

```powershell
npm.cmd run dev
```

Buka `http://localhost:5173`; Vite meneruskan `/socket.io` ke backend port 3002. Untuk mengganti port backend dalam sesi PowerShell:

```powershell
$env:PORT = '3010'
npm.cmd start
```

Hentikan dengan Ctrl+C. Setelah perubahan backend, jalankan kembali server dan refresh semua tab. Port 3001 pada komputer pengembangan digunakan aplikasi lain; jangan menghentikannya untuk menjalankan game ini.

## 5. Deployment ke VPS Linux

Panduan berikut memakai **Ubuntu Server 24.04 LTS, satu proses Node.js, Nginx, systemd, dan domain pada root situs**. Nama `game.example.com`, `IP-SERVER`, dan user SSH `ubuntu` adalah contoh yang harus diganti. Perintah pada bagian ini adalah panduan untuk server tujuan, bukan perintah yang telah dijalankan pada proyek lokal.

Hosting harus mendukung proses Node.js yang berjalan terus dan koneksi Socket.IO/WebSocket. Mengunggah `client/dist` saja ke hosting statis tidak menjalankan multiplayer. Konfigurasi awal menggunakan satu instance agar seluruh pemain mengakses state ruangan yang sama.

### 5.1 Siapkan server dan domain

1. Siapkan VPS dan akun SSH dengan akses `sudo`.
2. Arahkan DNS A `game.example.com` ke IPv4 VPS. Tambahkan AAAA hanya jika IPv6 server benar-benar dikonfigurasi.
3. Pasang Node.js LTS yang didukung, minimal versi 22, mengikuti metode Linux pada [dokumentasi resmi Node.js](https://nodejs.org/en/download). Instal secara system-wide agar dapat dipakai user service; instalasi NVM milik user SSH memerlukan penyesuaian path service.
4. Verifikasi Node/npm dan siapkan paket sistem:

```bash
node --version
npm --version
command -v node
command -v npm
sudo apt update
sudo apt install -y nginx ufw
sudo adduser --system --group --home /opt/blocky-meadow blockymeadow
sudo install -d -o blockymeadow -g blockymeadow /opt/blocky-meadow/app
```

Jangan melanjutkan jika `node --version` masih di bawah 22. Node dari repositori bawaan OS belum tentu memenuhi versi proyek.

### 5.2 Kirim source dari komputer Windows

Jalankan dari folder proyek di PowerShell. Arsip ini mengikutsertakan source, shared types, soal, manifest, lockfile, dan tes; tidak mengirim `node_modules`, cache, maupun hasil build Windows.

```powershell
tar -czf blocky-meadow-src.tar.gz package.json package-lock.json tsconfig.json client/src client/public client/index.html client/vite.config.ts server shared scripts tests
scp .\blocky-meadow-src.tar.gz ubuntu@IP-SERVER:/tmp/blocky-meadow-src.tar.gz
```

Pada VPS, ekstrak dan build sebagai user aplikasi:

```bash
sudo -u blockymeadow tar -xzf /tmp/blocky-meadow-src.tar.gz -C /opt/blocky-meadow/app
cd /opt/blocky-meadow/app
sudo -u blockymeadow env npm_config_cache=/opt/blocky-meadow/.npm-cache npm ci --include=dev
sudo -u blockymeadow npm run check:questions
sudo -u blockymeadow npm test
sudo -u blockymeadow npm run build
```

`tsx` berada di `devDependencies` tetapi digunakan oleh `npm start`, sehingga deployment saat ini tetap memerlukan dependensi development. Jangan menjalankan `npm ci --omit=dev` atau memangkasnya setelah build. Build hanya menghasilkan frontend di `client/dist` dan memeriksa TypeScript; backend tetap dijalankan melalui `tsx` dari source TypeScript.

### 5.3 Jalankan otomatis dengan systemd

Contoh berikut mengasumsikan Node terpasang di `/usr/bin/node`. Sesuaikan `ExecStart` dengan hasil `command -v node` jika berbeda. Path tersebut harus dapat dieksekusi oleh user `blockymeadow`.

Buat `/etc/systemd/system/blocky-meadow.service`:

```ini
[Unit]
Description=Blocky Meadow Quest
After=network.target

[Service]
Type=simple
User=blockymeadow
Group=blockymeadow
WorkingDirectory=/opt/blocky-meadow/app
Environment=NODE_ENV=production
Environment=PORT=3002
Environment=PATH=/usr/local/bin:/usr/bin:/bin
ExecStart=/usr/bin/node /opt/blocky-meadow/app/node_modules/tsx/dist/cli.mjs /opt/blocky-meadow/app/server/src/index.ts
Restart=on-failure
RestartSec=5
TimeoutStopSec=20
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

Service memanggil entry point yang sama dengan `npm start`, tanpa mengandalkan shell interaktif. Penjelasan lifecycle dan `Restart` tersedia di [dokumentasi systemd.service](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html).

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now blocky-meadow
sudo systemctl status blocky-meadow --no-pager
curl -f http://127.0.0.1:3002/health
```

Respons health yang diharapkan: `{"ok":true}`. Endpoint ini memeriksa proses HTTP, bukan kelancaran seluruh permainan. Jika gagal, periksa:

```bash
sudo journalctl -u blocky-meadow -n 100 --no-pager
```

### 5.4 Pasang reverse proxy Nginx

Buat `/etc/nginx/sites-available/blocky-meadow`:

```nginx
server {
    listen 80;
    server_name game.example.com;

    location / {
        proxy_pass http://127.0.0.1:3002;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 75s;
        proxy_send_timeout 75s;
    }

    location /socket.io/ {
        proxy_pass http://127.0.0.1:3002;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 75s;
        proxy_send_timeout 75s;
        proxy_buffering off;
    }
}
```

Lokasi `/` meneruskan frontend dan health ke Express. Lokasi `/socket.io/` mendukung polling HTTP serta upgrade WebSocket. Header upgrade dan timeout mengikuti panduan [Nginx WebSocket](https://nginx.org/en/docs/http/websocket.html) dan [Socket.IO reverse proxy](https://socket.io/docs/v4/reverse-proxy/).

Aktifkan konfigurasi sekali pada pemasangan pertama:

```bash
sudo ln -s /etc/nginx/sites-available/blocky-meadow /etc/nginx/sites-enabled/blocky-meadow
sudo nginx -t
sudo systemctl reload nginx
```

Jika symlink sudah ada, cukup jalankan pemeriksaan dan reload. Pastikan tidak ada server block lain yang memakai domain yang sama. Buka `http://game.example.com` dan periksa `/health` sebelum memasang HTTPS.

### 5.5 Firewall dan HTTPS

Izinkan SSH sebelum mengaktifkan firewall. Contoh `OpenSSH` mengasumsikan SSH port standar; jika memakai port lain, buat aturan untuk port tersebut terlebih dahulu.

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw default deny incoming
sudo ufw enable
sudo ufw status verbose
```

Pada firewall provider VPS, buka TCP 80/443 dan port SSH yang diperlukan. **Jangan membuka port 3002 untuk internet.** Kode saat ini bind ke `0.0.0.0`, sehingga pembatasan firewall diperlukan agar akses publik melalui Nginx. Periksa dan hapus aturan lama yang mengizinkan 3002 jika ada, termasuk aturan IPv6.

Pasang Certbot melalui metode snap pada [panduan resmi Certbot untuk Nginx](https://certbot.eff.org/instructions?ws=nginx&os=snap). Untuk Ubuntu dengan snapd tersedia dan tanpa instalasi Certbot lain yang berbenturan:

```bash
sudo snap install --classic certbot
sudo /snap/bin/certbot --nginx -d game.example.com
sudo /snap/bin/certbot renew --dry-run
```

Ikuti dialog sertifikat dan aktifkan pengalihan HTTP ke HTTPS. Validasi membutuhkan domain yang sudah mengarah ke server dan port 80 yang dapat dijangkau. Gunakan `https://game.example.com` untuk semua pemain; koneksi Socket.IO mengikuti origin HTTPS tersebut.

### 5.6 Verifikasi setelah deployment

```bash
curl -f https://game.example.com/health
sudo nginx -t
sudo systemctl is-active blocky-meadow
sudo journalctl -u blocky-meadow -n 50 --no-pager
```

Kemudian lakukan pengujian browser:

- Buat ruangan dari komputer, bergabung dari ponsel menggunakan domain yang sama.
- Pastikan kode tujuh digit, pergerakan pemain, pembatasan empat pemain, dan skor tersinkron.
- Buka peti, dengarkan soal, jawab, lalu uji refresh/reconnect.
- Coba fullscreen, zoom, joystick, dan kontrol audio di perangkat sasaran.
- Periksa tab Network untuk `/socket.io/`: koneksi WebSocket dapat menunjukkan status 101; polling dapat tetap dipakai sebagai fallback.
- Uji setiap mode, termasuk pembangunan dan eksplorasi setelah Homestead selesai.

Narasi utama memakai file MP3 Gadis yang ikut dalam hasil build. Cadangan TTS bergantung pada suara yang tersedia di browser/perangkat. Perilaku fullscreen juga dapat berbeda antara browser ponsel. Pemeriksaan `/health` tidak menggantikan pengujian multiplayer tersebut.

## 6. Pembaruan, backup, dan operasional

### 6.1 Mengunggah versi baru

Untuk metode sederhana satu direktori ini, lakukan pembaruan saat tidak ada pertandingan aktif. Simpan salinan versi sebelumnya di luar direktori aplikasi, lalu hentikan service sebelum menimpa source agar proses tidak membaca campuran versi.

```bash
sudo systemctl stop blocky-meadow
```

Unggah arsip baru, ulangi ekstraksi, `npm ci --include=dev`, validasi soal, tes, dan build pada bagian 5.2. Setelah seluruh pemeriksaan berhasil:

```bash
sudo systemctl start blocky-meadow
curl -f http://127.0.0.1:3002/health
```

Refresh tab pemain setelah pembaruan. Jika build gagal, pulihkan versi source dan lockfile sebelumnya, instal ulang dependensi, build ulang, lalu mulai service. Metode ini memiliki downtime; belum tersedia deployment tanpa kehilangan state pertandingan.

### 6.2 Mengubah soal pada VPS

Backup `server/src/data/question.json`, edit dengan UTF-8, kemudian jalankan:

```bash
cd /opt/blocky-meadow/app
sudo -u blockymeadow npm run check:questions
sudo systemctl restart blocky-meadow
```

Lakukan restart hanya setelah validasi berhasil dan setelah memberi tahu pemain bahwa ruangan aktif akan berakhir. Untuk suara Gadis yang sesuai, buat ulang bundle di komputer pengembangan, lalu unggah manifest dan MP3, build frontend, dan restart. Mengedit JSON langsung tanpa bundle baru hanya menyediakan cadangan TTS perangkat untuk soal yang berubah; tes kelengkapan bundle akan gagal sampai bundle diperbarui.

### 6.3 Apa yang perlu dibackup

Simpan source, `package.json`, `package-lock.json`, bank soal, bundle MP3 beserta manifest, konfigurasi Nginx, dan file service systemd. Kelola sertifikat HTTPS sebagai konfigurasi server yang sensitif. `node_modules`, `.npm-cache`, virtual environment Python, dan hasil build dapat dibuat ulang.

Backup file proyek **tidak mencakup progres pertandingan di RAM**. Saat ini tidak tersedia perintah ekspor/restore rumah atau skor aktif.

### 6.4 Batas skalabilitas

Jalankan **satu instance proses aplikasi**. Jangan mengaktifkan PM2 cluster, beberapa worker, atau beberapa replika di belakang load balancer tanpa perubahan arsitektur: setiap proses sekarang mempunyai `RoomManager` sendiri dan tidak berbagi ruangan.

Redis adapter Socket.IO saja tidak memindahkan state `GameSession` ke penyimpanan bersama. Dukungan multi-instance nantinya memerlukan pengaturan kepemilikan ruangan, routing koneksi, sinkronisasi state, dan mekanisme pemulihan. Batas 500 ruangan pada kode adalah batas penjagaan, bukan kapasitas server yang telah dibuktikan melalui load test.

## 7. Pemecahan masalah

| Gejala | Pemeriksaan dan tindakan |
| --- | --- |
| `npm.ps1 cannot be loaded` | Pada Windows, gunakan `npm.cmd` |
| `EADDRINUSE` | Port sudah dipakai; periksa proses pemilik atau pilih `PORT` lain tanpa menghentikan aplikasi yang tidak terkait |
| Halaman meminta menjalankan build / HTTP 503 | Jalankan `npm run build`; pastikan `client/dist/index.html` ada, lalu restart service jika sebelumnya dimulai tanpa hasil build |
| Nginx `502 Bad Gateway` | Periksa status service, log, path Node, dan kesesuaian port 3002 |
| Halaman tampil tetapi multiplayer gagal | Periksa `/socket.io/`, header upgrade, domain/origin yang sama, proxy/CDN, serta timeout |
| Ruangan tidak ditemukan setelah restart | State ada di RAM; buat ruangan baru |
| Pemain baru tidak bisa masuk | Periksa kode tujuh angka dan kapasitas empat pemain, termasuk slot reconnect; jika pertandingan sudah berakhir, tunggu host memilih Main lagi |
| HP tidak bisa membuka alamat LAN | Gunakan IP komputer, bukan localhost; periksa Wi-Fi, isolasi perangkat, dan firewall |
| Soal baru belum tampil | Validasi file yang benar pada server, lalu restart; pemilihan soal juga acak |
| Server gagal mulai setelah edit soal | Periksa JSON, ID unik, tepat tiga opsi, indeks jawaban, dan kesesuaian poin |
| Musik tidak langsung berbunyi | Ketuk tombol untuk mengaktifkan audio browser; periksa mute dan volume perangkat |
| Service gagal menemukan Node/tsx | Periksa `ExecStart`, izin user service, Node system-wide, dan dependensi development |

## 8. Status verifikasi dokumentasi

Path, perintah npm, struktur data, port, event, dan kebijakan penyimpanan pada dokumen ini diperiksa terhadap source proyek. Konfigurasi VPS, Nginx, systemd, firewall, dan HTTPS merupakan contoh deployment yang perlu diterapkan serta diuji pada server tujuan; dokumentasi ini tidak berarti server publik sudah dibuat atau deployment telah dijalankan.
