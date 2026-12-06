import { openUrl } from "@tauri-apps/plugin-opener";
import { ChevronDown, ExternalLink, Loader2, Music2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../lib/api";
import { formatTime } from "../lib/format";
import { usePlayer } from "../lib/player";
import type { Lyrics } from "../lib/types";
import { useUi } from "../lib/ui";
import { Cover } from "./Cover";
import { PlayerControls } from "./PlayerControls";
import { SeekBar } from "./SeekBar";

const lyricsCache = new Map<string, Lyrics | null>();

export function NowPlaying() {
  const open = useUi((s) => s.nowPlayingOpen);
  const setOpen = useUi((s) => s.setNowPlayingOpen);
  const toast = useUi((s) => s.toast);
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const current = index >= 0 ? queue[index] : undefined;
  const currentTime = usePlayer((s) => s.currentTime);
  const duration = usePlayer((s) => s.duration);
  const seek = usePlayer((s) => s.seek);

  const [lyrics, setLyrics] = useState<Lyrics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const activeRef = useRef<HTMLDivElement | null>(null);

  const trackKey = current?.key ?? "";

  useEffect(() => {
    if (!open || !current) return;
    const key = current.key;

    if (lyricsCache.has(key)) {
      setLyrics(lyricsCache.get(key) ?? null);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setLyrics(null);

    api
      .fetchLyrics(
        current.lyricsTitle ?? current.title,
        current.lyricsArtist ?? current.artist,
        current.album,
        current.duration,
      )
      .then((result) => {
        if (cancelled) return;
        lyricsCache.set(key, result);
        setLyrics(result);
      })
      .catch((err) => {
        if (cancelled) return;
        lyricsCache.set(key, null);
        setError(String(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, trackKey]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  const activeIndex = useMemo(() => {
    if (!lyrics?.synced) return -1;
    let active = -1;
    for (let i = 0; i < lyrics.lines.length; i += 1) {
      if (lyrics.lines[i].time <= currentTime + 0.2) active = i;
      else break;
    }
    return active;
  }, [lyrics, currentTime]);

  useEffect(() => {
    if (activeIndex >= 0) {
      activeRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [activeIndex]);

  if (!open || !current) return null;

  const totalDuration = duration || current.duration || 0;

  return (
    <div className="np-overlay">
      <div
        className="np-bg"
        style={
          current.artwork
            ? { backgroundImage: `url("${current.artwork}")` }
            : undefined
        }
      />
      <div className="np-shade" />

      <div className="np-inner">
        <header className="np-head">
          <div className="np-head-left">
            <span className="eyebrow">Now playing</span>
            <span className={`source-badge ${current.source}`}>
              {current.source === "local"
                ? "Local"
                : current.source === "audius"
                  ? "Audius"
                  : current.source === "youtube"
                    ? "YouTube"
                    : "Preview"}
            </span>
            {current.externalUrl &&
              (current.source === "preview" ||
                current.source === "youtube") && (
                <button
                  type="button"
                  className={`np-open ${
                    current.source === "youtube" ? "youtube" : ""
                  }`}
                  onClick={() => {
                    openUrl(current.externalUrl!).catch(() => {
                      toast("Could not open the link in your browser.", "error");
                    });
                  }}
                >
                  <ExternalLink size={13} />
                  {current.source === "youtube"
                    ? "Open on YouTube"
                    : "Open full song"}
                </button>
              )}
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setOpen(false)}
            title="Close"
          >
            <ChevronDown />
          </button>
        </header>

        <div className="np-body">
          <section className="np-left">
            <Cover
              src={current.artwork}
              alt={current.title}
              size={300}
              className="np-cover"
            />
            <h1>{current.title}</h1>
            <p className="np-artist">
              {current.artist} <span>·</span> {current.album}
            </p>
            {current.source === "preview" && (
              <p className="np-preview-note">
                30-second preview from {current.store ?? "the official service"}.
              </p>
            )}
            {current.source === "youtube" && (
              <p className="np-preview-note youtube">
                Playing from YouTube's official player. Ads support creators.
              </p>
            )}

            <PlayerControls large />

            <div className="np-progress">
              <span>{formatTime(currentTime)}</span>
              <SeekBar value={currentTime} max={totalDuration} onSeek={seek} />
              <span>{formatTime(totalDuration)}</span>
            </div>
          </section>

          <section className="np-lyrics">
            <div className="np-lyrics-head">
              <h2>Lyrics</h2>
              {loading && <Loader2 className="spin" size={18} />}
            </div>

            <div className="lyrics-scroll">
              {error ? (
                <p className="lyrics-note">{error}</p>
              ) : loading ? (
                <div className="lyrics-skeleton">
                  {Array.from({ length: 7 }).map((_, i) => (
                    <span key={i} style={{ width: `${45 + ((i * 17) % 45)}%` }} />
                  ))}
                </div>
              ) : !lyrics || lyrics.lines.length === 0 ? (
                <div className="lyrics-empty">
                  <Music2 size={34} />
                  <p>No lyrics available for this song.</p>
                  <span>Synced lyrics provided by LRCLIB.</span>
                </div>
              ) : lyrics.synced ? (
                lyrics.lines.map((line, i) => (
                  <div
                    key={`${line.time}-${i}`}
                    ref={(el) => {
                      if (i === activeIndex) activeRef.current = el;
                    }}
                    className={`lyric-line ${i === activeIndex ? "active" : ""}`}
                  >
                    {line.text || "♪"}
                  </div>
                ))
              ) : (
                <p className="lyrics-plain">{lyrics.plain}</p>
              )}
            </div>

            {lyrics && lyrics.synced && (
              <div className="lyrics-credit">Lyrics from LRCLIB</div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
