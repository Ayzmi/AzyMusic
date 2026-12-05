use crate::db;
use crate::models::{Playlist, ScanResult, Track};
use crate::{open_db, AppState};
use lofty::prelude::*;
use rusqlite::{params, OptionalExtension};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, State};
use walkdir::WalkDir;

fn now_ts() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

fn to_err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

fn map_track(row: &rusqlite::Row<'_>) -> rusqlite::Result<Track> {
    Ok(Track {
        id: row.get(0)?,
        path: row.get(1)?,
        title: row.get(2)?,
        artist: row.get(3)?,
        album: row.get(4)?,
        genre: row.get(5)?,
        year: row.get::<_, Option<i64>>(6)?.map(|v| v as u32),
        track_no: row.get::<_, Option<i64>>(7)?.map(|v| v as u32),
        duration: row.get(8)?,
        artwork_path: row.get(9)?,
        added_at: row.get(10)?,
    })
}

fn map_playlist(row: &rusqlite::Row<'_>) -> rusqlite::Result<Playlist> {
    Ok(Playlist {
        id: row.get(0)?,
        name: row.get(1)?,
        created_at: row.get(2)?,
        track_count: row.get(3)?,
    })
}

const TRACK_COLUMNS: &str = "id, path, title, artist, album, genre, year, track_no, duration, artwork_path, added_at";

#[tauri::command]
pub fn get_tracks(state: State<'_, AppState>) -> Result<Vec<Track>, String> {
    let conn = open_db(&state)?;
    let mut stmt = conn
        .prepare(&format!(
            "SELECT {TRACK_COLUMNS} FROM tracks ORDER BY added_at DESC, id DESC"
        ))
        .map_err(to_err)?;
    let rows = stmt.query_map([], map_track).map_err(to_err)?;
    rows.collect::<rusqlite::Result<Vec<_>>>().map_err(to_err)
}

#[tauri::command]
pub async fn scan_folder(
    app: AppHandle,
    state: State<'_, AppState>,
    folder: String,
) -> Result<ScanResult, String> {
    let db_path = state.db_path.clone();
    let artwork_dir = state.artwork_dir.clone();
    tauri::async_runtime::spawn_blocking(move || {
        scan_impl(&app, &db_path, &artwork_dir, Path::new(&folder))
    })
    .await
    .map_err(|e| format!("Scan gagal: {e}"))?
}

struct ParsedTrack {
    title: String,
    artist: String,
    album: String,
    genre: Option<String>,
    year: Option<u32>,
    track_no: Option<u32>,
    duration: f64,
    artwork: Option<(Vec<u8>, String)>,
}

fn is_audio(path: &Path) -> bool {
    matches!(
        path.extension()
            .and_then(|e| e.to_str())
            .map(|e| e.to_ascii_lowercase())
            .as_deref(),
        Some("mp3" | "flac" | "m4a" | "aac" | "ogg" | "opus" | "wav" | "wma")
    )
}

fn should_enter(entry: &walkdir::DirEntry) -> bool {
    if entry.depth() == 0 {
        return true;
    }
    let name = entry.file_name().to_string_lossy();
    if name.starts_with('.') {
        return false;
    }
    !name.eq_ignore_ascii_case("$RECYCLE.BIN")
        && !name.eq_ignore_ascii_case("System Volume Information")
}

fn parse_file(path: &Path) -> Option<ParsedTrack> {
    let fallback_title = path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("Tanpa Judul")
        .to_string();

    let Ok(tagged) = lofty::read_from_path(path) else {
        // Tetap masukkan file yang tag-nya tidak terbaca agar bisa diputar.
        return Some(ParsedTrack {
            title: fallback_title,
            artist: "Artis Tidak Dikenal".into(),
            album: "Album Tidak Dikenal".into(),
            genre: None,
            year: None,
            track_no: None,
            duration: 0.0,
            artwork: None,
        });
    };

    let mut parsed = ParsedTrack {
        title: fallback_title,
        artist: "Artis Tidak Dikenal".into(),
        album: "Album Tidak Dikenal".into(),
        genre: None,
        year: None,
        track_no: None,
        duration: tagged.properties().duration().as_secs_f64(),
        artwork: None,
    };

    if let Some(tag) = tagged.primary_tag().or_else(|| tagged.first_tag()) {
        if let Some(v) = tag
            .title()
            .map(|v| v.trim().to_string())
            .filter(|v| !v.is_empty())
        {
            parsed.title = v;
        }
        if let Some(v) = tag
            .artist()
            .map(|v| v.trim().to_string())
            .filter(|v| !v.is_empty())
        {
            parsed.artist = v;
        }
        if let Some(v) = tag
            .album()
            .map(|v| v.trim().to_string())
            .filter(|v| !v.is_empty())
        {
            parsed.album = v;
        }
        parsed.genre = tag
            .genre()
            .map(|v| v.trim().to_string())
            .filter(|v| !v.is_empty());
        parsed.year = tag.year();
        parsed.track_no = tag.track();

        if let Some(pic) = tag.pictures().first() {
            let data = pic.data();
            if !data.is_empty() && data.len() <= 20 * 1024 * 1024 {
                let mime = pic
                    .mime_type()
                    .map(|m| format!("{m:?}").to_lowercase())
                    .unwrap_or_default();
                let ext = if mime.contains("png") {
                    "png"
                } else if mime.contains("webp") {
                    "webp"
                } else if mime.contains("gif") {
                    "gif"
                } else if mime.contains("bmp") {
                    "bmp"
                } else {
                    "jpg"
                };
                parsed.artwork = Some((data.to_vec(), ext.to_string()));
            }
        }
    }

    Some(parsed)
}

fn scan_impl(
    app: &AppHandle,
    db_path: &Path,
    artwork_dir: &Path,
    dir: &Path,
) -> Result<ScanResult, String> {
    if !dir.is_dir() {
        return Err("Folder tidak ditemukan atau tidak bisa dibaca.".into());
    }

    let mut files: Vec<PathBuf> = WalkDir::new(dir)
        .follow_links(false)
        .into_iter()
        .filter_entry(should_enter)
        .filter_map(Result::ok)
        .filter(|e| e.file_type().is_file())
        .map(|e| e.into_path())
        .filter(|p| is_audio(p))
        .collect();
    files.sort();

    let total = files.len();
    let mut scanned = 0usize;
    let mut added = 0usize;

    let mut conn = db::open(db_path).map_err(to_err)?;
    let tx = conn.transaction().map_err(to_err)?;

    for path in &files {
        scanned += 1;
        if let Some(parsed) = parse_file(path) {
            let inserted = tx
                .execute(
                    "INSERT OR IGNORE INTO tracks
                     (path, title, artist, album, genre, year, track_no, duration, added_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                    params![
                        path.to_string_lossy().to_string(),
                        parsed.title,
                        parsed.artist,
                        parsed.album,
                        parsed.genre,
                        parsed.year,
                        parsed.track_no,
                        parsed.duration,
                        now_ts()
                    ],
                )
                .map_err(|e| format!("Gagal menyimpan lagu: {e}"))?;

            if inserted > 0 {
                let id = tx.last_insert_rowid();
                if let Some((bytes, ext)) = parsed.artwork {
                    let art_path = artwork_dir.join(format!("{id}.{ext}"));
                    if fs::write(&art_path, bytes).is_ok() {
                        let _ = tx.execute(
                            "UPDATE tracks SET artwork_path = ?1 WHERE id = ?2",
                            params![art_path.to_string_lossy().to_string(), id],
                        );
                    }
                }
                added += 1;
            }
        }

        if scanned % 10 == 0 || scanned == total {
            let _ = app.emit(
                "scan-progress",
                serde_json::json!({
                    "scanned": scanned,
                    "total": total,
                    "added": added
                }),
            );
        }
    }

    tx.commit().map_err(to_err)?;

    Ok(ScanResult {
        added,
        skipped: total.saturating_sub(added),
        total,
    })
}

#[tauri::command]
pub fn list_playlists(state: State<'_, AppState>) -> Result<Vec<Playlist>, String> {
    let conn = open_db(&state)?;
    let mut stmt = conn
        .prepare(
            "SELECT p.id, p.name, p.created_at,
                    (SELECT COUNT(*) FROM playlist_tracks pt WHERE pt.playlist_id = p.id)
             FROM playlists p ORDER BY p.created_at DESC",
        )
        .map_err(to_err)?;
    let rows = stmt.query_map([], map_playlist).map_err(to_err)?;
    rows.collect::<rusqlite::Result<Vec<_>>>().map_err(to_err)
}

#[tauri::command]
pub fn create_playlist(state: State<'_, AppState>, name: String) -> Result<Playlist, String> {
    let name = name.trim().to_string();
    if name.is_empty() {
        return Err("Nama playlist tidak boleh kosong.".into());
    }
    if name.len() > 120 {
        return Err("Nama playlist terlalu panjang.".into());
    }
    let conn = open_db(&state)?;
    let now = now_ts();
    conn.execute(
        "INSERT INTO playlists (name, created_at) VALUES (?1, ?2)",
        params![name, now],
    )
    .map_err(to_err)?;
    Ok(Playlist {
        id: conn.last_insert_rowid(),
        name,
        created_at: now,
        track_count: 0,
    })
}

#[tauri::command]
pub fn rename_playlist(state: State<'_, AppState>, id: i64, name: String) -> Result<(), String> {
    let name = name.trim().to_string();
    if name.is_empty() {
        return Err("Nama playlist tidak boleh kosong.".into());
    }
    let conn = open_db(&state)?;
    conn.execute(
        "UPDATE playlists SET name = ?1 WHERE id = ?2",
        params![name, id],
    )
    .map_err(to_err)?;
    Ok(())
}

#[tauri::command]
pub fn delete_playlist(state: State<'_, AppState>, id: i64) -> Result<(), String> {
    let conn = open_db(&state)?;
    conn.execute("DELETE FROM playlists WHERE id = ?1", params![id])
        .map_err(to_err)?;
    Ok(())
}

#[tauri::command]
pub fn playlist_tracks(state: State<'_, AppState>, id: i64) -> Result<Vec<Track>, String> {
    let conn = open_db(&state)?;
    let mut stmt = conn
        .prepare(&format!(
            "SELECT {TRACK_COLUMNS}
             FROM tracks t JOIN playlist_tracks pt ON pt.track_id = t.id
             WHERE pt.playlist_id = ?1 ORDER BY pt.position ASC"
        ))
        .map_err(to_err)?;
    let rows = stmt.query_map(params![id], map_track).map_err(to_err)?;
    rows.collect::<rusqlite::Result<Vec<_>>>().map_err(to_err)
}

#[tauri::command]
pub fn add_to_playlist(
    state: State<'_, AppState>,
    playlist_id: i64,
    track_id: i64,
) -> Result<(), String> {
    let conn = open_db(&state)?;
    let exists: Option<i64> = conn
        .query_row(
            "SELECT id FROM playlists WHERE id = ?1",
            params![playlist_id],
            |r| r.get(0),
        )
        .optional()
        .map_err(to_err)?;
    if exists.is_none() {
        return Err("Playlist tidak ditemukan.".into());
    }
    let position: i64 = conn
        .query_row(
            "SELECT COALESCE(MAX(position), -1) + 1 FROM playlist_tracks WHERE playlist_id = ?1",
            params![playlist_id],
            |r| r.get(0),
        )
        .map_err(to_err)?;
    conn.execute(
        "INSERT OR IGNORE INTO playlist_tracks (playlist_id, track_id, position)
         VALUES (?1, ?2, ?3)",
        params![playlist_id, track_id, position],
    )
    .map_err(to_err)?;
    Ok(())
}

#[tauri::command]
pub fn remove_from_playlist(
    state: State<'_, AppState>,
    playlist_id: i64,
    track_id: i64,
) -> Result<(), String> {
    let conn = open_db(&state)?;
    conn.execute(
        "DELETE FROM playlist_tracks WHERE playlist_id = ?1 AND track_id = ?2",
        params![playlist_id, track_id],
    )
    .map_err(to_err)?;
    Ok(())
}
