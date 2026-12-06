# AGENTS.md

Guide for AI agents or developers continuing this project. Read this before changing code.

## Overview

AzyMusic is a Windows desktop music player. Playback sources: the user's local files, the Audius catalog through its public API, full songs through YouTube's official embedded player, and lyrics from LRCLIB. The backend uses Rust with Tauri 2; the UI uses React 18, TypeScript, Vite, and Zustand. There is no backend server of our own — the Audius, YouTube Data API, and LRCLIB APIs are called directly from Rust, while Audius audio, YouTube playback, and cover art are loaded by the WebView.

## Commands

Run from the project root.

| Command | Purpose |
| --- | --- |
| `npm install` | install frontend dependencies |
| `npm run dev` | run the app (Vite + Tauri) |
| `npm run dev:vite` | run Vite only on port 1420 |
| `npm run build:vite` | typecheck TypeScript + build the frontend to `dist/` |
| `npm run build` | release build + Tauri installers |
| `cargo check` | check the backend (run inside `src-tauri/`) |
| `cargo test --lib` | unit tests for the lyrics parser, preview dedupe, and YouTube helpers (6 tests) |

Cargo is often not on PATH. Use `C:\Users\algi_\.cargo\bin\cargo.exe` or add `%USERPROFILE%\.cargo\bin` to PATH.

## Structure

### Backend (`src-tauri/src/`)

- `lib.rs` — entrypoint, `AppState`, database initialization, Tauri command list.
- `db.rs` — SQLite schema: `tracks`, `playlists`, `playlist_tracks`. WAL and foreign keys enabled.
- `library.rs` — folder scanning (walkdir + lofty), cover extraction to the artwork folder, playlist CRUD, `scan-progress` event.
- `audius.rs` — Audius API host discovery (10-minute cache), trending, search, stream URLs.
- `lyrics.rs` — LRCLIB `get` with `search` fallback, LRC parser, unit tests.
- `previews.rs` — official 30-second preview search from iTunes (country=ID) and Deezer, deduped by title + artist, unit test.
- `youtube.rs` — YouTube Data API v3 search with the user's key, oEmbed metadata for pasted links, ISO-8601 duration parser, unit tests. Never fetches audio streams.
- `models.rs` — serde structs for Track, Playlist, AudiusTrack, PreviewTrack, YouTubeTrack, and Lyrics.

All commands are registered in `generate_handler!` in `lib.rs`. When adding a command, also add a wrapper in `src/lib/api.ts`.

### Frontend (`src/`)

- `App.tsx` — shell, view switching, `scan-progress` listener, keyboard shortcuts.
- `views/` — Home, Search, YouTube, Library, Explore, Playlist.
- `components/` — Sidebar, PlayerBar, NowPlaying (lyrics), QueuePanel, YouTubeDock (official iframe player), PlaylistPicker, TrackList, Cover, etc.
- `lib/api.ts` — `invoke` wrappers and track conversion to `PlayableTrack`.
- `lib/player.ts` — singleton `HTMLAudioElement`, queue, shuffle, repeat, volume. Routes YouTube tracks to the iframe bridge. Do not create new Audio elements in components.
- `lib/youtube.ts` — loads the YouTube IFrame API and bridges play/pause/seek/volume between the player store and the iframe.
- `lib/library.ts` — Zustand store for library, playlists, and scanning.
- `lib/ui.ts` — Zustand store for views, overlays, and toasts.
- `styles/` — hand-written CSS (`base`, `layout`, `views`), imported from `styles.css`.

Track sources live in `PlayableTrack.source`: `local`, `audius`, `preview`, or `youtube`. Previews are always 30 seconds and carry an `externalUrl` to the official store. YouTube tracks carry a video ID in `streamUrl`, a watch URL in `externalUrl`, and optional `lyricsTitle`/`lyricsArtist` cleaned for LRCLIB. External links open through `@tauri-apps/plugin-opener` (`openUrl`), not `window.open`.

## Conventions

- UI text is in English; variable and function names are in English too.
- No CSS framework. Use existing classes and the color variables in `styles/base.css`.
- Icons come from `lucide-react`.
- Local file paths are played through `convertFileSrc` (Tauri asset protocol), not `file://`.
- Local and remote cover art must have a fallback; see `components/Cover.tsx`.
- Do not add large dependencies without a clear reason.
- YouTube playback must stay in the official IFrame Player. Never block, skip, or hide ads, and keep the video visible while it plays.

## Data and build

- App identifier: `dev.azy.music`.
- Database: `%APPDATA%\dev.azy.music\azymusic.db`.
- Scanned cover art: `%APPDATA%\dev.azy.music\artwork\`.
- YouTube API key: browser `localStorage` key `azymusic.youtubeApiKey`. It is only sent to `googleapis.com`; there is no default key in the repo.
- Portable exe: `src-tauri/target/release/azymusic.exe`.
- Installers: `src-tauri/target/release/bundle/nsis/` and `bundle/msi/`.
- The version must match in `package.json`, `src-tauri/Cargo.toml`, and `src-tauri/tauri.conf.json`.
- The `release/`, `dist/`, `node_modules/`, and `src-tauri/target/` folders are not committed.
- The icon source is `assets/app-icon.png`. Regenerate with `npm run tauri icon assets/app-icon.png`, then keep only the Windows icons used by the build (`32x32.png`, `128x128.png`, `128x128@2x.png`, `icon.ico`). Android/iOS/Store icons are ignored through `.gitignore`.

## Boundaries to preserve

- Only play the user's local files, the Audius catalog through its public API, official 30-second previews from iTunes/Deezer, full songs through YouTube's official embedded player, and lyrics from LRCLIB.
- Do not add audio extraction or stream scraping from Spotify, YouTube, or paid services. YouTube playback must use the official embed; Spotify integration must use the official SDK and the user's account.
- Previews must stay clearly labeled and always include a link to the full song on an official service. YouTube tracks must include an "Open on YouTube" link.
- YouTube ads are part of the official player and must never be blocked. The video dock must stay visible during playback; users may hide it only by pausing.
- Do not modify or delete the user's music files. The app only reads files and writes to the database and cover cache.

## Easy things to break

- `tauri.conf.json`: `assetProtocol.scope` must be `["**"]` so files from any folder can play. CSP is currently `null` because Audius cover art is loaded from dynamic domains and the YouTube IFrame API needs to load its script and iframe.
- YouTube embeds require a valid HTTP origin. On Windows, Tauri serves the app from `http://tauri.localhost`, so the embed works. On macOS/Linux the origin is `tauri://localhost` and YouTube returns error 153; do not switch platforms without testing this.
- Do not add ad-blocking, request interception, or audio extraction for YouTube. The backend only calls the Data API and oEmbed.
- `capabilities/default.json` includes `opener:default` so preview links can open in the browser. Without that permission, `openUrl` will fail.
- `scan-progress` is the only backend event used by the UI. Payload: `{ scanned, total, added }`.
- Scanning uses `INSERT OR IGNORE` on a unique path; rescanning does not duplicate tracks.
- The player is a module-level singleton. All audio events are attached once in `lib/player.ts`.
- `npm run build` runs `build:vite` first through `beforeBuildCommand`.

## Manual testing

After major changes, at minimum check:

1. `npm run build:vite` and `cargo check` pass.
2. Scan a folder with audio files; metadata and cover art appear.
3. Play a local file, seek, change volume, next/prev.
4. Search for and play an Audius track.
5. Search for an Indonesian song (e.g. “Bertaut”), play the 30-second preview, and make sure the link button opens the browser.
6. Paste a YouTube link (e.g. `https://www.youtube.com/watch?v=dQw4w9WgXcQ`) and confirm the video plays in the dock, with ads intact and the video visible.
7. With a YouTube Data API key, search and play a result; check the duration, next/prev, seek, volume, and the "Open on YouTube" link.
8. Open NowPlaying; lyrics appear and the active line follows the song, including a YouTube track when LRCLIB has a match.
9. Create a playlist, add/remove tracks, delete the playlist.
10. `npm run build`, then run the portable exe without installing.

## Environment notes

- WebView2 Runtime is required. Modern Windows 10/11 usually has it.
- If Git or the GitHub API fails with `Connection was reset`, the connection is probably going over IPv6. Force IPv4 with `git -c http.curloptResolve=github.com:443:<ipv4> ...` or `curl -4`.
- `gh` CLI is not installed on this development machine. Releases are created through the GitHub API using stored Git credentials.
