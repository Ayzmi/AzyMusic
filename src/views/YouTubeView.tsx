import { openUrl } from "@tauri-apps/plugin-opener";
import {
  ExternalLink,
  KeyRound,
  Link2,
  Loader2,
  Play,
  Search,
  ShieldCheck,
  X,
  Youtube,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { FormEvent } from "react";
import { TrackList } from "../components/TrackList";
import { api } from "../lib/api";
import { pluralize } from "../lib/format";
import { usePlayer } from "../lib/player";
import type { YouTubeTrack } from "../lib/types";
import { useUi } from "../lib/ui";

const KEY_STORAGE = "azymusic.youtubeApiKey";
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

function readKey(): string {
  try {
    return window.localStorage.getItem(KEY_STORAGE) ?? "";
  } catch {
    return "";
  }
}

function parseVideoId(input: string): string | null {
  const text = input.trim();
  if (VIDEO_ID.test(text)) return text;

  try {
    const url = new URL(text);
    const host = url.hostname.replace(/^www\./, "");

    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id && VIDEO_ID.test(id) ? id : null;
    }

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com"
    ) {
      if (url.pathname === "/watch") {
        const id = url.searchParams.get("v");
        return id && VIDEO_ID.test(id) ? id : null;
      }

      const parts = url.pathname.split("/").filter(Boolean);
      if (["shorts", "embed", "live"].includes(parts[0] ?? "")) {
        const id = parts[1];
        return id && VIDEO_ID.test(id) ? id : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

interface YouTubeViewProps {
  initialQuery?: string;
}

export function YouTubeView({ initialQuery }: YouTubeViewProps) {
  const playTracks = usePlayer((s) => s.playTracks);
  const toast = useUi((s) => s.toast);

  const [apiKey, setApiKey] = useState(readKey);
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [showKey, setShowKey] = useState(() => !apiKey);
  const [query, setQuery] = useState(initialQuery ?? "");
  const [results, setResults] = useState<YouTubeTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [linkLoading, setLinkLoading] = useState(false);
  const autoRan = useRef(false);

  const runSearch = useCallback(
    async (value: string, key: string) => {
      const trimmed = value.trim();
      if (!trimmed) return;

      if (!key.trim()) {
        setShowKey(true);
        toast("Add a YouTube Data API key to search.", "info");
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const found = await api.youtubeSearch(trimmed, key.trim());
        setResults(found);
      } catch (reason) {
        setResults([]);
        setError(String(reason));
      } finally {
        setLoading(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    if (autoRan.current) return;
    const initial = initialQuery?.trim();
    if (!initial) return;
    autoRan.current = true;
    setQuery(initial);
    void runSearch(initial, apiKey);
  }, [apiKey, initialQuery, runSearch]);

  const playables = useMemo(
    () => results.map(api.toYouTubePlayable),
    [results],
  );

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    void runSearch(query, apiKey);
  };

  const saveKey = (event: FormEvent) => {
    event.preventDefault();
    const value = keyDraft.trim();
    if (!value) return;

    try {
      window.localStorage.setItem(KEY_STORAGE, value);
    } catch {
      toast("Could not save the key on this device.", "error");
      return;
    }

    setApiKey(value);
    setShowKey(false);
    toast("YouTube API key saved.", "success");
    if (query.trim()) void runSearch(query, value);
  };

  const clearKey = () => {
    try {
      window.localStorage.removeItem(KEY_STORAGE);
    } catch {
      // Ignore storage failures; clearing the in-memory key still works.
    }
    setApiKey("");
    setKeyDraft("");
    setShowKey(true);
    setResults([]);
    setError(null);
    toast("YouTube API key removed.", "info");
  };

  const playLink = async (event: FormEvent) => {
    event.preventDefault();
    const videoId = parseVideoId(link);
    if (!videoId) {
      toast("Paste a valid YouTube link or 11-character video ID.", "error");
      return;
    }

    setLinkLoading(true);
    try {
      const track = await api.youtubeVideo(videoId);
      playTracks([api.toYouTubePlayable(track)]);
      setLink("");
    } catch (reason) {
      const fallback: YouTubeTrack = {
        id: videoId,
        title: "YouTube video",
        artist: "YouTube",
        artwork: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        duration: 0,
        externalUrl: `https://www.youtube.com/watch?v=${videoId}`,
      };
      playTracks([api.toYouTubePlayable(fallback)]);
      toast(`Could not load video details: ${String(reason)}`, "info");
    } finally {
      setLinkLoading(false);
    }
  };

  const openExternal = (url: string) => {
    openUrl(url).catch(() => {
      toast("Could not open the link in your browser.", "error");
    });
  };

  return (
    <div className="view">
      <header className="page-head">
        <div>
          <span className="eyebrow">Full songs, officially embedded</span>
          <h1>YouTube</h1>
          <p className="page-sub">
            Search YouTube's catalog and play full songs through its official
            player. Ads support the creators.
          </p>
        </div>
        <div className="head-actions">
          <button
            type="button"
            className="btn ghost small"
            onClick={() =>
              openExternal(
                "https://console.cloud.google.com/apis/library/youtube.googleapis.com",
              )
            }
          >
            <ExternalLink size={15} /> Get an API key
          </button>
        </div>
      </header>

      <div className="yt-legal">
        <span className="yt-legal-icon">
          <ShieldCheck size={22} />
        </span>
        <div>
          <h3>Official YouTube playback</h3>
          <p>
            AzyMusic uses YouTube's embedded player and never extracts audio.
            Ads cannot be blocked, and the video stays visible while it plays.
            Embedding may be disabled by the uploader or unavailable in your
            region.
          </p>
        </div>
      </div>

      <form className="search-big" onSubmit={submitSearch}>
        <Search size={20} />
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search YouTube for songs, artists, or videos..."
        />
        {loading && <Loader2 size={18} className="spin" />}
        {query && !loading && (
          <button
            type="button"
            className="clear-btn"
            onClick={() => setQuery("")}
            title="Clear"
          >
            <X size={16} />
          </button>
        )}
      </form>

      <section className={`yt-setup ${apiKey ? "is-connected" : ""}`}>
        <div className="yt-setup-head">
          <span className="yt-setup-icon">
            <KeyRound size={20} />
          </span>
          <div>
            <h2>
              {apiKey
                ? "YouTube search is connected"
                : "Connect YouTube search"}
            </h2>
            <p>
              {apiKey
                ? "Your API key is stored on this device and only sent to Google."
                : "Search uses the official YouTube Data API v3. Add your own key to start."}
            </p>
          </div>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => setShowKey((value) => !value)}
          >
            {apiKey ? (showKey ? "Hide" : "Change key") : showKey ? "Hide" : "Set up"}
          </button>
        </div>

        {showKey && (
          <>
            <form className="yt-key-form" onSubmit={saveKey}>
              <input
                type="password"
                value={keyDraft}
                onChange={(event) => setKeyDraft(event.target.value)}
                placeholder="Paste your YouTube Data API v3 key"
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="submit"
                className="btn primary small"
                disabled={!keyDraft.trim()}
              >
                Save key
              </button>
              {apiKey && (
                <button
                  type="button"
                  className="btn ghost small"
                  onClick={clearKey}
                >
                  Remove
                </button>
              )}
            </form>

            <div className="yt-help">
              <ol>
                <li>Create or open a project in Google Cloud Console.</li>
                <li>Enable the YouTube Data API v3.</li>
                <li>Create an API key and paste it above.</li>
              </ol>
              <div className="yt-help-links">
                <button
                  type="button"
                  onClick={() =>
                    openExternal(
                      "https://console.cloud.google.com/apis/library/youtube.googleapis.com",
                    )
                  }
                >
                  Enable YouTube Data API v3
                </button>
                <button
                  type="button"
                  onClick={() =>
                    openExternal(
                      "https://console.cloud.google.com/apis/credentials",
                    )
                  }
                >
                  Create an API key
                </button>
              </div>
              <p>
                The free quota is about 100 searches per day. The key stays in
                this app's local storage and is only used for requests to
                Google.
              </p>
            </div>
          </>
        )}
      </section>

      <section className="yt-link">
        <div className="yt-link-copy">
          <span className="eyebrow">No API key needed</span>
          <h3>Paste a YouTube link</h3>
          <p>
            Play a specific video or YouTube Music link through the official
            player.
          </p>
        </div>
        <form className="yt-link-form" onSubmit={playLink}>
          <Link2 size={17} />
          <input
            value={link}
            onChange={(event) => setLink(event.target.value)}
            placeholder="https://youtube.com/watch?v=..."
            spellCheck={false}
          />
          <button
            type="submit"
            className="btn primary small"
            disabled={linkLoading || !link.trim()}
          >
            {linkLoading ? (
              <Loader2 size={15} className="spin" />
            ) : (
              <Play size={15} fill="currentColor" />
            )}
            Play
          </button>
        </form>
      </section>

      {error ? (
        <div className="notice yt-notice">
          <p>{error}</p>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => setShowKey(true)}
          >
            <KeyRound size={14} /> Check API key
          </button>
        </div>
      ) : loading ? (
        <div className="row-skeleton yt-results-loading">
          {Array.from({ length: 6 }).map((_, i) => (
            <span key={i} />
          ))}
        </div>
      ) : results.length > 0 ? (
        <section className="section">
          <div className="section-head">
            <div>
              <h2>YouTube results</h2>
              <p>
                {pluralize(results.length, "video")} · official YouTube Data
                API
              </p>
            </div>
          </div>
          <TrackList
            tracks={playables}
            emptyMessage="No playable YouTube results for that search."
          />
        </section>
      ) : query ? (
        <div className="empty-list">
          No playable YouTube results for “{query.trim()}”.
        </div>
      ) : (
        <div className="yt-empty">
          <span className="yt-empty-icon">
            <Youtube size={42} />
          </span>
          <h2>Search YouTube's full catalog</h2>
          <p>
            Find almost any song, then play it here through YouTube's official
            embedded player.
          </p>
        </div>
      )}
    </div>
  );
}
