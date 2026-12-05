use rusqlite::Connection;
use std::path::Path;
use std::time::Duration;

const SCHEMA: &str = r#"
CREATE TABLE IF NOT EXISTS tracks (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    path         TEXT NOT NULL UNIQUE,
    title        TEXT NOT NULL,
    artist       TEXT NOT NULL DEFAULT 'Unknown Artist',
    album        TEXT NOT NULL DEFAULT 'Unknown Album',
    genre        TEXT,
    year         INTEGER,
    track_no     INTEGER,
    duration     REAL NOT NULL DEFAULT 0,
    artwork_path TEXT,
    added_at     INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tracks_added ON tracks(added_at DESC);

CREATE TABLE IF NOT EXISTS playlists (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       TEXT NOT NULL,
    created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS playlist_tracks (
    playlist_id INTEGER NOT NULL,
    track_id    INTEGER NOT NULL,
    position    INTEGER NOT NULL,
    PRIMARY KEY (playlist_id, track_id),
    FOREIGN KEY (playlist_id) REFERENCES playlists(id) ON DELETE CASCADE,
    FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
);
"#;

pub fn init(path: &Path) -> rusqlite::Result<()> {
    let conn = open(path)?;
    conn.execute_batch("PRAGMA journal_mode = WAL;")?;
    conn.execute_batch(SCHEMA)?;
    conn.execute_batch(
        "UPDATE tracks SET artist = 'Unknown Artist' WHERE artist = 'Artis Tidak Dikenal';
         UPDATE tracks SET album = 'Unknown Album' WHERE album = 'Album Tidak Dikenal';
         UPDATE tracks SET title = 'Untitled' WHERE title = 'Tanpa Judul';",
    )?;
    Ok(())
}

pub fn open(path: &Path) -> rusqlite::Result<Connection> {
    let conn = Connection::open(path)?;
    conn.busy_timeout(Duration::from_secs(5))?;
    conn.pragma_update(None, "foreign_keys", "ON")?;
    Ok(conn)
}
