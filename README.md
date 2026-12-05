# AzyMusic

Ad-free desktop music player for Windows 10/11 64-bit. No account required.

Rust backend (Tauri 2), React + TypeScript UI.

![AzyMusic](docs/screenshot.png)

## Download

Get the latest version from the [Releases](../../releases) page.

| File | Description |
| --- | --- |
| `AzyMusic_0.1.0_portable.zip` | Portable. Extract and run `AzyMusic.exe`. No install. |
| `AzyMusic_0.1.0_x64-setup.exe` | NSIS installer. Creates a shortcut and an uninstall entry. |
| `AzyMusic_0.1.0_x64_en-US.msi` | MSI installer. |

Requires Microsoft Edge WebView2 Runtime. Up-to-date Windows 10/11 usually includes it.

## Features

- Scan music folders: MP3, FLAC, M4A, AAC, OGG, Opus, WAV, WMA.
- Metadata and cover art are read directly from file tags.
- Full-length streaming from Audius.
- Official 30-second previews from iTunes and Deezer, with links to Spotify, YouTube Music, and Apple Music.
- Synced lyrics from LRCLIB that follow playback.
- Playlists, queue, shuffle, repeat, and search.
- Local database in `%APPDATA%\dev.azy.music`. No telemetry.

## Build

Requirements:

- Node.js 22+
- Rust stable
- Visual Studio Build Tools 2022 with the C++ workload
- WebView2 Runtime

```bash
npm install
npm run dev
```

Release build:

```bash
npm run build
```

Output:

- `src-tauri/target/release/azymusic.exe` — run directly
- `src-tauri/target/release/bundle/nsis/` — `.exe` installer
- `src-tauri/target/release/bundle/msi/` — `.msi` installer

The first build can take 10–20 minutes because it compiles all Rust dependencies.

## Project structure

```
src/              React UI
  components/     layout and player components
  views/          app pages
  lib/            API wrapper, state, player
  styles/         CSS
src-tauri/        Rust backend
  src/db.rs       SQLite schema
  src/library.rs  folder scanning and playlists
  src/audius.rs   Audius API
  src/lyrics.rs   LRCLIB API and LRC parser
  src/previews.rs iTunes and Deezer preview search
```

## Notes

AzyMusic does not extract audio from Spotify, YouTube, or subscription services. Playback is limited to the user's own files, the Audius catalog through its public API, official 30-second previews from iTunes/Deezer, and lyrics from LRCLIB. Full songs from paid catalogs open in their official apps.

## License

MIT
