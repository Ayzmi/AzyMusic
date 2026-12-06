use crate::models::YouTubeTrack;
use serde_json::Value;
use std::collections::HashMap;
use std::sync::OnceLock;
use std::time::Duration;

static CLIENT: OnceLock<reqwest::Client> = OnceLock::new();

fn client() -> &'static reqwest::Client {
    CLIENT.get_or_init(|| {
        reqwest::Client::builder()
            .user_agent("AzyMusic/0.1.0 (desktop music player)")
            .timeout(Duration::from_secs(15))
            .build()
            .expect("failed to create HTTP client")
    })
}

fn text(value: &Value, pointer: &str) -> Option<String> {
    value
        .pointer(pointer)
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
}

fn valid_video_id(id: &str) -> bool {
    id.len() == 11
        && id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
}

fn parse_iso_duration(value: &str) -> f64 {
    let mut total = 0.0;
    let mut number = String::new();

    for ch in value.chars() {
        if ch.is_ascii_digit() {
            number.push(ch);
            continue;
        }
        if let Ok(amount) = number.parse::<f64>() {
            match ch {
                'H' => total += amount * 3600.0,
                'M' => total += amount * 60.0,
                'S' => total += amount,
                _ => {}
            }
        }
        number.clear();
    }

    total
}

fn api_error(body: &Value, status: u16) -> String {
    let reason = body
        .pointer("/error/errors/0/reason")
        .and_then(Value::as_str)
        .unwrap_or("");
    let message = body
        .pointer("/error/message")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_lowercase();

    match reason {
        "quotaExceeded" | "dailyLimitExceeded" => {
            "YouTube search quota reached for today. Try again tomorrow, or paste a video link instead.".into()
        }
        "keyInvalid" | "badRequest" => {
            "YouTube rejected the API key. Check it in the search setup.".into()
        }
        "ipRefererBlocked" | "forbidden" => {
            "This API key is restricted and cannot be used here. Check its API restrictions in Google Cloud.".into()
        }
        _ if message.contains("api key") => {
            "YouTube rejected the API key. Check it in the search setup.".into()
        }
        _ => format!("YouTube search failed (HTTP {status}). Check the API key and try again."),
    }
}

async fn get_json(url: &str) -> Result<Value, String> {
    let response = client().get(url).send().await.map_err(|_| {
        "Could not connect to YouTube. Check your internet connection.".to_string()
    })?;

    let status = response.status();
    let body: Value = response
        .json()
        .await
        .map_err(|_| "YouTube returned an invalid response.".to_string())?;

    if !status.is_success() {
        return Err(api_error(&body, status.as_u16()));
    }

    Ok(body)
}

#[tauri::command]
pub async fn youtube_search(
    query: String,
    api_key: String,
) -> Result<Vec<YouTubeTrack>, String> {
    let query = query.trim();
    if query.is_empty() {
        return Ok(Vec::new());
    }
    if query.chars().count() > 160 {
        return Err("Search query is too long.".into());
    }

    let api_key = api_key.trim();
    if api_key.is_empty() {
        return Err("Add a YouTube Data API key first.".into());
    }

    let url = format!(
        "https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=25&videoEmbeddable=true&q={}&key={}",
        urlencoding::encode(query),
        urlencoding::encode(api_key)
    );
    let body = get_json(&url).await?;

    let items = body
        .get("items")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    let mut tracks: Vec<YouTubeTrack> = items
        .iter()
        .filter_map(|item| {
            let id = item.pointer("/id/videoId").and_then(Value::as_str)?;
            if !valid_video_id(id) {
                return None;
            }

            Some(YouTubeTrack {
                id: id.to_string(),
                title: text(item, "/snippet/title").unwrap_or_else(|| "Untitled".into()),
                artist: text(item, "/snippet/channelTitle")
                    .unwrap_or_else(|| "Unknown Artist".into()),
                artwork: text(item, "/snippet/thumbnails/high/url")
                    .or_else(|| text(item, "/snippet/thumbnails/medium/url")),
                duration: 0.0,
                external_url: format!("https://www.youtube.com/watch?v={id}"),
            })
        })
        .collect();

    if tracks.is_empty() {
        return Ok(tracks);
    }

    let ids = tracks
        .iter()
        .map(|track| track.id.clone())
        .collect::<Vec<_>>()
        .join(",");
    let durations_url = format!(
        "https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id={ids}&key={}",
        urlencoding::encode(api_key)
    );

    if let Ok(details) = get_json(&durations_url).await {
        let durations: HashMap<String, f64> = details
            .get("items")
            .and_then(Value::as_array)
            .map(|items| {
                items
                    .iter()
                    .filter_map(|item| {
                        let id = item.get("id").and_then(Value::as_str)?;
                        let duration = item
                            .pointer("/contentDetails/duration")
                            .and_then(Value::as_str)?;
                        Some((id.to_string(), parse_iso_duration(duration)))
                    })
                    .collect()
            })
            .unwrap_or_default();

        for track in &mut tracks {
            if let Some(duration) = durations.get(&track.id) {
                track.duration = *duration;
            }
        }
    }

    Ok(tracks)
}

#[tauri::command]
pub async fn youtube_video(video_id: String) -> Result<YouTubeTrack, String> {
    let video_id = video_id.trim();
    if !valid_video_id(video_id) {
        return Err("That does not look like a YouTube video ID.".into());
    }

    let url = format!(
        "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v={}&format=json",
        urlencoding::encode(video_id)
    );
    let body = get_json(&url)
        .await
        .map_err(|_| "Could not load this video. It may be private or unavailable.".to_string())?;

    Ok(YouTubeTrack {
        id: video_id.to_string(),
        title: text(&body, "/title").unwrap_or_else(|| "YouTube video".into()),
        artist: text(&body, "/author_name").unwrap_or_else(|| "YouTube".into()),
        artwork: text(&body, "/thumbnail_url"),
        duration: 0.0,
        external_url: format!("https://www.youtube.com/watch?v={video_id}"),
    })
}

#[cfg(test)]
mod tests {
    use super::{parse_iso_duration, valid_video_id};

    #[test]
    fn parses_iso_durations() {
        assert!((parse_iso_duration("PT3M33S") - 213.0).abs() < 0.001);
        assert!((parse_iso_duration("PT1H2M3S") - 3723.0).abs() < 0.001);
        assert!((parse_iso_duration("PT45S") - 45.0).abs() < 0.001);
    }

    #[test]
    fn validates_video_ids() {
        assert!(valid_video_id("dQw4w9WgXcQ"));
        assert!(!valid_video_id("too-short"));
        assert!(!valid_video_id("dQw4w9WgXc!"));
    }
}
