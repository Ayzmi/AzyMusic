use crate::models::PreviewTrack;
use serde_json::Value;
use std::collections::HashSet;
use std::sync::OnceLock;
use std::time::Duration;

static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();

fn client() -> &'static reqwest::Client {
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .user_agent("AzyMusic/0.1.0 (desktop music player)")
            .timeout(Duration::from_secs(12))
            .build()
            .expect("gagal membuat HTTP client")
    })
}

async fn get_json(url: &str) -> Result<Value, String> {
    let res = client()
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Tidak dapat terhubung: {e}"))?;

    let status = res.status();
    if !status.is_success() {
        return Err(format!("HTTP {status}"));
    }

    res.json()
        .await
        .map_err(|e| format!("Respons tidak valid: {e}"))
}

fn text(value: &Value, key: &str) -> Option<String> {
    value
        .get(key)
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

fn text_at(value: &Value, pointer: &str) -> Option<String> {
    value
        .pointer(pointer)
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

async fn search_itunes(query: &str) -> Result<Vec<PreviewTrack>, String> {
    let url = format!(
        "https://itunes.apple.com/search?term={}&country=ID&media=music&entity=song&limit=20",
        urlencoding::encode(query)
    );
    let body = get_json(&url).await?;
    let items = body
        .get("results")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    Ok(items
        .iter()
        .filter_map(|item| {
            let preview = item.get("previewUrl").and_then(Value::as_str)?;
            if preview.is_empty() {
                return None;
            }
            let id = item.get("trackId").and_then(Value::as_i64)?;
            let artwork = item
                .get("artworkUrl100")
                .and_then(Value::as_str)
                .map(|url| url.replace("100x100bb", "600x600bb"));

            Some(PreviewTrack {
                id: format!("itunes:{id}"),
                title: text(item, "trackName").unwrap_or_else(|| "Tanpa Judul".into()),
                artist: text(item, "artistName")
                    .unwrap_or_else(|| "Artis Tidak Dikenal".into()),
                album: text(item, "collectionName")
                    .unwrap_or_else(|| "Album Tidak Dikenal".into()),
                duration: item
                    .get("trackTimeMillis")
                    .and_then(Value::as_f64)
                    .unwrap_or(0.0)
                    / 1000.0,
                artwork,
                preview_url: preview.to_string(),
                store_url: text(item, "trackViewUrl")
                    .unwrap_or_else(|| "https://music.apple.com/id".into()),
                store: "Apple Music".into(),
                genre: text(item, "primaryGenreName"),
            })
        })
        .collect())
}

async fn search_deezer(query: &str) -> Result<Vec<PreviewTrack>, String> {
    let url = format!(
        "https://api.deezer.com/search?q={}&limit=20",
        urlencoding::encode(query)
    );
    let body = get_json(&url).await?;
    let items = body
        .get("data")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    Ok(items
        .iter()
        .filter_map(|item| {
            let preview = item.get("preview").and_then(Value::as_str)?;
            if preview.is_empty() {
                return None;
            }
            let id = item.get("id").and_then(Value::as_i64)?;
            let artwork = item
                .pointer("/album/cover_xl")
                .and_then(Value::as_str)
                .or_else(|| item.pointer("/album/cover_big").and_then(Value::as_str))
                .map(str::to_string);

            Some(PreviewTrack {
                id: format!("deezer:{id}"),
                title: text(item, "title").unwrap_or_else(|| "Tanpa Judul".into()),
                artist: text_at(item, "/artist/name")
                    .unwrap_or_else(|| "Artis Tidak Dikenal".into()),
                album: text_at(item, "/album/title")
                    .unwrap_or_else(|| "Album Tidak Dikenal".into()),
                duration: item.get("duration").and_then(Value::as_f64).unwrap_or(0.0),
                artwork,
                preview_url: preview.to_string(),
                store_url: text(item, "link")
                    .unwrap_or_else(|| "https://www.deezer.com".into()),
                store: "Deezer".into(),
                genre: None,
            })
        })
        .collect())
}

fn normalize(value: &str) -> String {
    value
        .to_lowercase()
        .chars()
        .filter(|c| c.is_alphanumeric())
        .collect()
}

fn dedupe_key(title: &str, artist: &str) -> String {
    format!("{}|{}", normalize(title), normalize(artist))
}

#[tauri::command]
pub async fn preview_search(query: String) -> Result<Vec<PreviewTrack>, String> {
    let query = query.trim();
    if query.is_empty() {
        return Ok(Vec::new());
    }
    if query.chars().count() > 160 {
        return Err("Kata pencarian terlalu panjang.".into());
    }

    let itunes = search_itunes(query).await;
    let deezer = search_deezer(query).await;

    let mut errors = Vec::new();
    let mut tracks = Vec::new();

    match itunes {
        Ok(items) => tracks.extend(items),
        Err(error) => errors.push(format!("Apple Music: {error}")),
    }
    match deezer {
        Ok(items) => tracks.extend(items),
        Err(error) => errors.push(format!("Deezer: {error}")),
    }

    if tracks.is_empty() && errors.len() == 2 {
        return Err(errors.join(" · "));
    }

    let mut seen = HashSet::new();
    tracks.retain(|track| seen.insert(dedupe_key(&track.title, &track.artist)));
    tracks.truncate(30);
    Ok(tracks)
}

#[cfg(test)]
mod tests {
    use super::dedupe_key;

    #[test]
    fn dedupe_key_ignores_case_and_punctuation() {
        assert_eq!(
            dedupe_key("Hati-Hati di Jalan", "Tulus"),
            dedupe_key("hati hati di jalan", "TULUS")
        );
    }
}
