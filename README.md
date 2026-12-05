# AzyMusic

Pemutar musik desktop untuk Windows 10/11 64-bit. Tanpa iklan dan tanpa akun.

Backend Rust (Tauri 2), UI React + TypeScript.

![AzyMusic](docs/screenshot.png)

## Download

Ambil versi terbaru di halaman [Releases](../../releases).

| File | Keterangan |
| --- | --- |
| `AzyMusic_0.1.0_portable.zip` | Portable. Ekstrak, lalu jalankan `AzyMusic.exe`. Tanpa install. |
| `AzyMusic_0.1.0_x64-setup.exe` | Installer NSIS. Membuat shortcut dan entri uninstall. |
| `AzyMusic_0.1.0_x64_en-US.msi` | Installer MSI. |

Butuh Microsoft Edge WebView2 Runtime. Windows 10/11 yang sudah diperbarui biasanya sudah memilikinya.

## Fitur

- Scan folder musik: MP3, FLAC, M4A, AAC, OGG, Opus, WAV, WMA.
- Metadata dan cover dibaca langsung dari tag file.
- Streaming lagu penuh dari Audius.
- Preview resmi 30 detik dari iTunes dan Deezer, lengkap dengan tautan ke Spotify, YouTube Music, dan Apple Music.
- Lirik sinkron dari LRCLIB, mengikuti posisi lagu.
- Playlist, antrean, shuffle, repeat, dan pencarian.
- Database lokal di `%APPDATA%\dev.azy.music`. Tidak ada telemetri.

## Build sendiri

Prasyarat:

- Node.js 22+
- Rust stable
- Visual Studio Build Tools 2022 dengan workload C++
- WebView2 Runtime

```bash
npm install
npm run dev
```

Build release:

```bash
npm run build
```

Hasilnya:

- `src-tauri/target/release/azymusic.exe` — bisa langsung dijalankan
- `src-tauri/target/release/bundle/nsis/` — installer `.exe`
- `src-tauri/target/release/bundle/msi/` — installer `.msi`

Build pertama bisa 10–20 menit karena mengompilasi seluruh dependency Rust.

## Struktur

```
src/              UI React
  components/     komponen layout dan player
  views/          halaman aplikasi
  lib/            API wrapper, state, player
  styles/         CSS
src-tauri/        backend Rust
  src/db.rs       skema SQLite
  src/library.rs  scan folder dan playlist
  src/audius.rs   API Audius
  src/lyrics.rs   API LRCLIB dan parser LRC
scripts/          generator ikon
```

## Catatan

AzyMusic tidak mengambil audio dari Spotify, YouTube, atau layanan berlangganan. Yang diputar hanya file milik pengguna, katalog Audius melalui API publik, preview resmi 30 detik dari iTunes/Deezer, dan lirik dari LRCLIB. Lagu penuh dari katalog berbayar dibuka melalui aplikasi resmi masing-masing.

## Lisensi

MIT
