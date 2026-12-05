# AGENTS.md

Panduan untuk agen AI atau developer yang melanjutkan proyek ini. Baca dulu sebelum mengubah kode.

## Gambaran

AzyMusic adalah pemutar musik desktop Windows tanpa iklan. Sumber pemutaran: file lokal pengguna, katalog Audius lewat API publik, dan lirik dari LRCLIB. Backend Rust memakai Tauri 2; UI memakai React 18, TypeScript, Vite, dan Zustand. Tidak ada backend server sendiri — API Audius dan LRCLIB dipanggil langsung dari Rust, sedangkan audio dan cover Audius dimuat oleh WebView.

## Perintah

Jalankan dari root proyek.

| Perintah | Fungsi |
| --- | --- |
| `npm install` | pasang dependency frontend |
| `npm run dev` | jalankan aplikasi (Vite + Tauri) |
| `npm run dev:vite` | jalankan Vite saja di port 1420 |
| `npm run build:vite` | typecheck TypeScript + build frontend ke `dist/` |
| `npm run build` | build release + installer Tauri |
| `cargo check` | cek backend (jalankan di `src-tauri/`) |
| `cargo test --lib` | unit test parser lirik dan dedupe preview (4 test) |

Cargo sering tidak ada di PATH. Pakai `C:\Users\algi_\.cargo\bin\cargo.exe` atau tambahkan `%USERPROFILE%\.cargo\bin` ke PATH.

## Struktur

### Backend (`src-tauri/src/`)

- `lib.rs` — entrypoint, `AppState`, inisialisasi database, daftar command Tauri.
- `db.rs` — skema SQLite: `tracks`, `playlists`, `playlist_tracks`. WAL dan foreign key aktif.
- `library.rs` — scan folder (walkdir + lofty), ekstraksi cover ke folder artwork, CRUD playlist, event `scan-progress`.
- `audius.rs` — host API Audius (cache 10 menit), trending, search, URL stream.
- `lyrics.rs` — LRCLIB `get` lalu fallback `search`, parser LRC, unit test.
- `previews.rs` — pencarian preview resmi 30 detik dari iTunes (country=ID) dan Deezer, dedupe berdasarkan judul + artis, unit test.
- `models.rs` — struct serde untuk Track, Playlist, AudiusTrack, PreviewTrack, Lyrics.

Semua command didaftarkan di `generate_handler!` pada `lib.rs`. Kalau menambah command, tambahkan juga wrapper di `src/lib/api.ts`.

### Frontend (`src/`)

- `App.tsx` — shell, perpindahan view, listener `scan-progress`, keyboard shortcut.
- `views/` — Home, Search, Library, Explore, Playlist.
- `components/` — Sidebar, PlayerBar, NowPlaying (lirik), QueuePanel, PlaylistPicker, TrackList, Cover, dll.
- `lib/api.ts` — wrapper `invoke` dan konversi track ke `PlayableTrack`.
- `lib/player.ts` — singleton `HTMLAudioElement`, queue, shuffle, repeat, volume. Jangan membuat elemen Audio baru di komponen.
- `lib/library.ts` — Zustand store library, playlist, scan.
- `lib/ui.ts` — Zustand store view, overlay, toast.
- `styles/` — CSS manual (`base`, `layout`, `views`), diimpor dari `styles.css`.

Sumber track ada di `PlayableTrack.source`: `local`, `audius`, atau `preview`. Preview selalu 30 detik dan membawa `externalUrl` ke toko resmi. Tautan eksternal dibuka lewat `@tauri-apps/plugin-opener` (`openUrl`), bukan `window.open`.

## Konvensi

- Teks UI berbahasa Indonesia; nama variabel dan fungsi dalam bahasa Inggris.
- Tidak memakai framework CSS. Pakai class yang sudah ada dan variabel warna di `styles/base.css`.
- Ikon dari `lucide-react`.
- Path file lokal diputar lewat `convertFileSrc` (Tauri asset protocol), bukan `file://`.
- Cover lokal dan remote harus punya fallback; lihat `components/Cover.tsx`.
- Jangan menambah dependency besar tanpa alasan yang jelas.

## Data dan build

- Identifier aplikasi: `dev.azy.music`.
- Database: `%APPDATA%\dev.azy.music\azymusic.db`.
- Cover hasil scan: `%APPDATA%\dev.azy.music\artwork\`.
- Portable exe: `src-tauri/target/release/azymusic.exe`.
- Installer: `src-tauri/target/release/bundle/nsis/` dan `bundle/msi/`.
- Versi harus sama di `package.json`, `src-tauri/Cargo.toml`, dan `src-tauri/tauri.conf.json`.
- Folder `release/`, `dist/`, `node_modules/`, dan `src-tauri/target/` tidak di-commit.
- Sumber ikon ada di `assets/app-icon.png`. Regenerate dengan `npm run tauri icon assets/app-icon.png`, lalu sisakan hanya ikon Windows yang dipakai (`32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.ico`). Ikon Android/iOS/Store diabaikan lewat `.gitignore`.

## Batasan yang harus dijaga

- Hanya boleh memutar file lokal pengguna, katalog Audius via API publik, preview resmi 30 detik dari iTunes/Deezer, dan lirik LRCLIB.
- Jangan menambahkan ekstraksi audio dari Spotify, YouTube, atau layanan berbayar. Integrasi Spotify harus lewat SDK resmi dan akun pengguna.
- Preview harus tetap diberi label jelas dan selalu menyertakan tautan ke lagu penuh di layanan resmi.
- Jangan mengubah atau menghapus file musik pengguna. Aplikasi hanya membaca file dan menulis database serta cover cache.

## Hal yang mudah bikin rusak

- `tauri.conf.json`: `assetProtocol.scope` harus `["**"]` agar file dari folder mana pun bisa diputar. CSP saat ini `null` karena cover Audius dimuat dari domain dinamis.
- `capabilities/default.json` memuat `opener:default` agar tautan preview bisa dibuka di browser. Tanpa izin itu `openUrl` akan gagal.
- `scan-progress` adalah satu-satunya event backend yang dipakai UI. Payload: `{ scanned, total, added }`.
- Scan memakai `INSERT OR IGNORE` berdasarkan path unik; scan ulang tidak menggandakan lagu.
- Player adalah singleton module-level. Semua event audio dipasang sekali di `lib/player.ts`.
- `npm run build` menjalankan `build:vite` lebih dulu lewat `beforeBuildCommand`.

## Pengujian manual

Setelah perubahan besar, minimal cek:

1. `npm run build:vite` dan `cargo check` lolos.
2. Scan folder berisi file audio; metadata dan cover muncul.
3. Putar file lokal, seek, volume, next/prev.
4. Cari dan putar lagu Audius.
5. Cari lagu Indonesia (mis. “Bertaut”), putar preview 30 detik, dan pastikan tombol tautan membuka browser.
6. Buka NowPlaying; lirik muncul dan baris aktif mengikuti lagu.
7. Buat playlist, tambah/hapus lagu, hapus playlist.
8. `npm run build`, lalu jalankan exe portable tanpa install.

## Catatan lingkungan

- WebView2 Runtime wajib. Windows 10/11 modern biasanya sudah punya.
- Jika Git atau GitHub API gagal dengan `Connection was reset`, koneksi kemungkinan lewat IPv6. Paksa IPv4 dengan `git -c http.curloptResolve=github.com:443:<ipv4> ...` atau `curl -4`.
- `gh` CLI tidak terpasang di mesin pengembangan ini. Rilis dibuat lewat GitHub API memakai kredensial Git yang tersimpan.
