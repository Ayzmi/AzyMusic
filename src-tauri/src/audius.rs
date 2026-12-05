use crate::models::AudiusTrack;
use serde_json::Value;
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();
static HOSTS: OnceLock<Mutex<Option<(Instant, Vec<String>)>>> = OnceLock::new();

fn client() -> &'static reqwest::Client {
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .user_agent("AzyMusic/0.1.0 (desktop music player)")
            .timeout(Duration::from_secs(15))
            .build()
            .expect("gagal membuat HTTP client")
    })
}

fn host_cache() -> &'static Mutex<Option<(Instant, Vec<String>)>> {
    HOSTS.get_or_init(|| Mutex::new(None))
}

async fn api_host() -> Result<String, String> {
    let cached = {
        let guard = host_cache()
            .lock()
            .map_err(|_| "Cache server Audius rusak.".to_string())?;
        guard.as_ref().and_then(|(at, hosts)| {
            if at.elapsed() < Duration::from_secs(600) && !hosts.is_empty() {
                Some(hosts[0].clone())
            } else {
                None
            }
        })
    };

    if let Some(host) = cached {
        return Ok(host);
    }

    let res = client()
        .get("https://api.audius.co")
        .send()
        .await
        .map_err(|e| format!("Tidak dapat terhubung ke Audius: {e}"))?;

    if !res.status().is_success() {
        return Err(format!("Audius menolak koneksi (HTTP {})", res.status()));
    }

    let body: Value = res
        .json()
        .await
        .map_err(|e| format!("Respons Audius tidak valid: {e}"))?;

    let hosts: Vec<String> = body
        .get("data")
        .and_then(Value::as_array)
        .map(|arr| {
            arr.iter()
                .filter_map(|v| v.as_str().map(str::to_string))
                .collect()
        })
        .unwrap_or_default();

    if hosts.is_empty() {
        return Err("Audius tidak mengembalikan server yang tersedia.".into());
    }

    let first = hosts[0].clone();
    let mut guard = host_cache()
        .lock()
        .map_err(|_| "Cache server Audius rusak.".to_string())?;
    *guard = Some((Instant::now(), hosts));
    Ok(first)
}

fn parse_track(value: &Value, host: &str) -> Option<AudiusTrack> {
    let id = value.get("id")?.as_str()?.to_string();
    let title = value
        .get("title")
        .and_then(Value::as_str)
        .unwrap_or("Tanpa Judul")
        .to_string();
    let artist = value
        .pointer("/user/name")
        .and_then(Value::as_str)
        .unwrap_or("Artis Tidak Dikenal")
        .to_string();
    let artwork = value
        .pointer("/artwork/480x480")
        .and_then(Value::as_str)
        .or_else(|| value.pointer("/artwork/150x150").and_then(Value::as_str))
        .map(str::to_string);
    let duration = value
        .get("duration")
        .and_then(Value::as_f64)
        .unwrap_or(0.0);
    let genre = value
        .get("genre")
        .and_then(Value::as_str)
        .filter(|g| !g.is_empty())
        .map(str::to_string);
    let permalink = value
        .get("permalink")
        .and_then(Value::as_str)
        .map(|p| format!("https://audius.co{p}"));
    let play_count = value
        .get("play_count")
        .and_then(Value::as_u64)
        .unwrap_or(0);

    Some(AudiusTrack {
        id: id.clone(),
        title,
        artist,
        artwork,
        duration,
        genre,
        permalink,
        play_count,
        stream_url: format!("{host}/v1/tracks/{id}/stream"),
    })
}

async fn fetch_tracks(url: &str, host: &str) -> Result<Vec<AudiusTrack>, String> {
    let res = client()
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Gagal memuat Audius: {e}"))?;

    let status = res.status();
    if !status.is_success() {
        return Err(format!("Audius error (HTTP {status})"));
    }

    let body: Value = res
        .json()
        .await
        .map_err(|e| format!("Respons Audius tidak valid: {e}"))?;

    let items = body
        .get("data")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    Ok(items
        .iter()
        .filter_map(|v| parse_track(v, host))
        .collect())
}

#[tauri::command]
pub async fn audius_trending() -> Result<Vec<AudiusTrack>, String> {
    let host = api_host().await?;
    let url = format!("{host}/v1/tracks/trending?limit=30&time=week");
    fetch_tracks(&url, &host).await
}

#[tauri::command]
pub async fn audius_search(query: String) -> Result<Vec<AudiusTrack>, String> {
    let query = query.trim();
    if query.is_empty() {
        return Ok(Vec::new());
    }
    if query.len() > 160 {
        return Err("Kata pencarian terlalu panjang.".into());
    }
    let host = api_host().await?;
    let url = format!(
        "{host}/v1/tracks/search?query={}&limit=30",
        urlencoding::encode(query)
    );
    fetch_tracks(&url, &host).await
}
