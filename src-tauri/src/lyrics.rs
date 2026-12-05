use crate::models::{LyricLine, Lyrics};
use serde_json::Value;
use std::sync::OnceLock;
use std::time::Duration;

static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();

fn client() -> &'static reqwest::Client {
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .user_agent("AzyMusic/0.1.0 (https://github.com/Ayzmi/AzyMusic)")
            .timeout(Duration::from_secs(12))
            .build()
            .expect("failed to create HTTP client")
    })
}

fn enc(value: &str) -> String {
    urlencoding::encode(value).into_owned()
}

async fn get_json(url: &str) -> Result<Option<Value>, String> {
    let res = client()
        .get(url)
        .header("Accept", "application/json")
        .send()
        .await
        .map_err(|e| format!("Could not reach LRCLIB: {e}"))?;

    let status = res.status();
    if status == reqwest::StatusCode::NOT_FOUND {
        return Ok(None);
    }
    if !status.is_success() {
        return Err(format!("LRCLIB error (HTTP {status})"));
    }

    let body = res
        .json::<Value>()
        .await
        .map_err(|e| format!("Invalid lyrics response: {e}"))?;
    Ok(Some(body))
}

fn lyrics_from_value(value: &Value) -> Option<Lyrics> {
    let synced = value
        .get("syncedLyrics")
        .and_then(Value::as_str)
        .unwrap_or("")
        .trim()
        .to_string();
    let plain = value
        .get("plainLyrics")
        .and_then(Value::as_str)
        .map(str::to_string)
        .filter(|p| !p.trim().is_empty());

    if !synced.is_empty() {
        let lines = parse_lrc(&synced);
        if !lines.is_empty() {
            return Some(Lyrics {
                synced: true,
                lines,
                plain,
            });
        }
    }

    let text = plain?;
    let lines = text
        .lines()
        .map(|line| LyricLine {
            time: -1.0,
            text: line.to_string(),
        })
        .collect();
    Some(Lyrics {
        synced: false,
        lines,
        plain: Some(text),
    })
}

fn parse_timestamp(tag: &str) -> Option<f64> {
    let mut parts = tag.split(':');
    let minutes: f64 = parts.next()?.trim().parse().ok()?;
    let seconds: f64 = parts.next()?.trim().parse().ok()?;
    if parts.next().is_some() {
        return None;
    }
    if !(0.0..1_000_000.0).contains(&minutes) || !(0.0..60.0).contains(&seconds) {
        return None;
    }
    Some(minutes * 60.0 + seconds)
}

fn parse_lrc(lrc: &str) -> Vec<LyricLine> {
    let mut lines = Vec::new();

    for raw in lrc.lines() {
        let mut rest = raw.trim();
        let mut stamps = Vec::new();

        while let Some(stripped) = rest.strip_prefix('[') {
            let Some(end) = stripped.find(']') else { break };
            let tag = &stripped[..end];
            if let Some(time) = parse_timestamp(tag) {
                stamps.push(time);
            }
            rest = stripped[end + 1..].trim_start();
        }

        if !stamps.is_empty() {
            let text = rest.trim().to_string();
            for time in stamps {
                lines.push(LyricLine {
                    time,
                    text: text.clone(),
                });
            }
        }
    }

    lines.sort_by(|a, b| a.time.partial_cmp(&b.time).unwrap_or(std::cmp::Ordering::Equal));
    lines
}

#[tauri::command]
pub async fn fetch_lyrics(
    track_name: String,
    artist_name: String,
    album_name: String,
    duration: f64,
) -> Result<Option<Lyrics>, String> {
    let track_name = track_name.trim().to_string();
    let artist_name = artist_name.trim().to_string();
    if track_name.is_empty() {
        return Ok(None);
    }

    let mut get_url = format!(
        "https://lrclib.net/api/get?artist_name={}&track_name={}",
        enc(&artist_name),
        enc(&track_name)
    );
    if !album_name.trim().is_empty()
        && album_name != "Unknown Album"
        && album_name != "Album Tidak Dikenal"
    {
        get_url.push_str(&format!("&album_name={}", enc(album_name.trim())));
    }
    if duration > 0.0 {
        get_url.push_str(&format!("&duration={:.0}", duration));
    }

    if let Some(value) = get_json(&get_url).await? {
        if let Some(lyrics) = lyrics_from_value(&value) {
            return Ok(Some(lyrics));
        }
    }

    let search_url = format!(
        "https://lrclib.net/api/search?q={}",
        enc(&format!("{artist_name} {track_name}"))
    );

    if let Some(value) = get_json(&search_url).await? {
        if let Some(items) = value.as_array() {
            for item in items {
                if let Some(lyrics) = lyrics_from_value(item) {
                    if lyrics.synced {
                        return Ok(Some(lyrics));
                    }
                }
            }
            for item in items {
                if let Some(lyrics) = lyrics_from_value(item) {
                    return Ok(Some(lyrics));
                }
            }
        }
    }

    Ok(None)
}

#[cfg(test)]
mod tests {
    use super::lyrics_from_value;
    use super::parse_lrc;
    use serde_json::json;

    #[test]
    fn parses_lrc_with_multiple_timestamps() {
        let lines = parse_lrc("[00:10.00]Hello\n[00:12.5][01:00.0]World\n[ar:Artist]\n");
        assert_eq!(lines.len(), 3);
        assert!((lines[0].time - 10.0).abs() < 0.001);
        assert_eq!(lines[0].text, "Hello");
        assert!((lines[1].time - 12.5).abs() < 0.001);
        assert!((lines[2].time - 60.0).abs() < 0.001);
    }

    #[test]
    fn falls_back_to_plain_lyrics() {
        let value = json!({
            "plainLyrics": "First line\nSecond line",
            "syncedLyrics": null
        });
        let lyrics = lyrics_from_value(&value).expect("lyrics");
        assert!(!lyrics.synced);
        assert_eq!(lyrics.lines.len(), 2);
        assert_eq!(lyrics.lines[0].text, "First line");
    }

    #[test]
    fn prefers_synced_lyrics() {
        let value = json!({
            "plainLyrics": "Hello",
            "syncedLyrics": "[00:01.00]Hello"
        });
        let lyrics = lyrics_from_value(&value).expect("lyrics");
        assert!(lyrics.synced);
        assert_eq!(lyrics.lines.len(), 1);
    }
}
