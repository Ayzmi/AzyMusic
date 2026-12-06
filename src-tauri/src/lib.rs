mod audius;
mod db;
mod library;
mod lyrics;
mod models;
mod previews;
mod youtube;

use std::path::PathBuf;
use tauri::Manager;

pub struct AppState {
    pub db_path: PathBuf,
    pub artwork_dir: PathBuf,
}

pub fn open_db(state: &AppState) -> Result<rusqlite::Connection, String> {
    db::open(&state.db_path).map_err(|e| format!("Failed to open database: {e}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            let artwork_dir = data_dir.join("artwork");
            std::fs::create_dir_all(&artwork_dir)?;
            let db_path = data_dir.join("azymusic.db");
            db::init(&db_path)?;
            app.manage(AppState {
                db_path,
                artwork_dir,
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            library::get_tracks,
            library::scan_folder,
            library::list_playlists,
            library::create_playlist,
            library::rename_playlist,
            library::delete_playlist,
            library::playlist_tracks,
            library::add_to_playlist,
            library::remove_from_playlist,
            audius::audius_trending,
            audius::audius_search,
            previews::preview_search,
            youtube::youtube_search,
            youtube::youtube_video,
            lyrics::fetch_lyrics,
        ])
        .run(tauri::generate_context!())
        .expect("failed to start AzyMusic");
}
