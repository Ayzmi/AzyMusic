import { openUrl } from "@tauri-apps/plugin-opener";
import {
  Compass,
  ExternalLink,
  Loader2,
  Search,
  X,
  Youtube,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { TrackList } from "../components/TrackList";
import { api } from "../lib/api";
import { pluralize } from "../lib/format";
import { useLibrary } from "../lib/library";
import { useUi } from "../lib/ui";
import type { AudiusTrack, PreviewTrack } from "../lib/types";

export function SearchView() {
  const tracks = useLibrary((s) => s.tracks);
  const setView = useUi((s) => s.setView);
  const toast = useUi((s) => s.toast);

  const [query, setQuery] = useState("");
  const [audius, setAudius] = useState<AudiusTrack[]>([]);
  const [previews, setPreviews] = useState<PreviewTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const localResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return tracks
      .filter((track) =>
        [track.title, track.artist, track.album].some((value) =>
          value.toLowerCase().includes(q),
        ),
      )
      .slice(0, 40);
  }, [tracks, query]);

  const recent = useMemo(() => tracks.slice(0, 8), [tracks]);

  useEffect(() => {
    const q = query.trim();
    setError(null);
    setPreviewError(null);
    if (q.length < 2) {
      setAudius([]);
      setPreviews([]);
      setLoading(false);
      setPreviewLoading(false);
      return;
    }

    let alive = true;
    setLoading(true);
    setPreviewLoading(true);
    const timer = window.setTimeout(() => {
      api
        .audiusSearch(q)
        .then((result) => {
          if (alive) setAudius(result);
        })
        .catch((err) => {
          if (alive) {
            setAudius([]);
            setError(String(err));
          }
        })
        .finally(() => {
          if (alive) setLoading(false);
        });

      api
        .previewSearch(q)
        .then((result) => {
          if (alive) setPreviews(result);
        })
        .catch((err) => {
          if (alive) {
            setPreviews([]);
            setPreviewError(String(err));
          }
        })
        .finally(() => {
          if (alive) setPreviewLoading(false);
        });
    }, 450);

    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  const localPlayables = useMemo(
    () => localResults.map(api.toLocalPlayable),
    [localResults],
  );
  const audiusPlayables = useMemo(
    () => audius.map(api.toAudiusPlayable),
    [audius],
  );
  const previewPlayables = useMemo(
    () => previews.map(api.toPreviewPlayable),
    [previews],
  );
  const recentPlayables = useMemo(
    () => recent.map(api.toLocalPlayable),
    [recent],
  );

  const q = query.trim();
  const busy = loading || previewLoading;

  const openExternal = (url: string) => {
    openUrl(url).catch(() => {
      toast("Could not open the link in your browser.", "error");
    });
  };

  return (
    <div className="view">
      <header className="page-head">
        <div>
          <span className="eyebrow">Discover new sounds</span>
          <h1>Search</h1>
          <p className="page-sub">
            Search your local library, Audius, and official previews.
          </p>
        </div>
      </header>

      <div className="search-big">
        <Search size={20} />
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search songs, artists, or albums..."
        />
        {busy && <Loader2 size={18} className="spin" />}
        {query && !busy && (
          <button
            type="button"
            className="clear-btn"
            onClick={() => setQuery("")}
            title="Clear"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {!q ? (
        <>
          <section className="section">
            <div className="section-head">
              <div>
                <h2>Recently added</h2>
                <p>Play directly from your library</p>
              </div>
            </div>
            <TrackList
              tracks={recentPlayables}
              emptyMessage="Your library is empty. Add a music folder first."
            />
          </section>

          <section className="explore-teaser">
            <span className="explore-teaser-icon">
              <Compass size={26} />
            </span>
            <div>
              <h3>Looking for a song you don't own?</h3>
              <p>
                Explore Audius trending — full-length legal streaming, right in
                the app.
              </p>
            </div>
            <button
              type="button"
              className="btn primary small"
              onClick={() => setView({ name: "explore" })}
            >
              Explore
            </button>
          </section>
        </>
      ) : (
        <>
          <section className="section">
            <div className="section-head">
              <div>
                <h2>In your library</h2>
                <p>{pluralize(localResults.length, "local result")}</p>
              </div>
            </div>
            <TrackList
              tracks={localPlayables}
              emptyMessage="No matching local tracks."
            />
          </section>

          <section className="section">
            <div className="section-head">
              <div>
                <h2>Audius</h2>
                <p>
                  {loading
                    ? "Searching..."
                    : pluralize(audius.length, "streaming result")}
                </p>
              </div>
            </div>

            {error ? (
              <div className="notice">
                <p>{error}</p>
              </div>
            ) : loading ? (
              <div className="row-skeleton">
                {Array.from({ length: 5 }).map((_, i) => (
                  <span key={i} />
                ))}
              </div>
            ) : (
              <TrackList
                tracks={audiusPlayables}
                emptyMessage="No Audius results for that search."
              />
            )}
          </section>

          <section className="section">
            <div className="section-head">
              <div>
                <h2>30-second previews</h2>
                <p>
                  {previewLoading
                    ? "Searching iTunes and Deezer..."
                    : `${pluralize(previews.length, "result")} from iTunes and Deezer`}
                </p>
              </div>
            </div>

            {previewError ? (
              <div className="notice">
                <p>{previewError}</p>
              </div>
            ) : previewLoading ? (
              <div className="row-skeleton">
                {Array.from({ length: 4 }).map((_, i) => (
                  <span key={i} />
                ))}
              </div>
            ) : (
              <TrackList
                tracks={previewPlayables}
                emptyMessage="No previews for that search."
              />
            )}

            {previews.length > 0 && (
              <p className="preview-note">
                Official 30-second previews. Click the link icon on any track to
                open the full version on the official service.
              </p>
            )}
          </section>

          <section className="platform-search">
            <div className="platform-copy">
              <span className="eyebrow">Full songs</span>
              <h3>Open “{q}” on official services</h3>
              <p>
                The previews above are only 30 seconds. Full songs can be played
                in each official app.
              </p>
            </div>
            <div className="platform-links">
              <button
                type="button"
                className="btn primary small"
                onClick={() => setView({ name: "youtube", query: q })}
              >
                <Youtube size={15} /> Play full songs on YouTube
              </button>
              <button
                type="button"
                className="platform-btn spotify"
                onClick={() =>
                  openExternal(
                    `https://open.spotify.com/search/${encodeURIComponent(q)}`,
                  )
                }
              >
                <ExternalLink size={14} />
                Spotify
              </button>
              <button
                type="button"
                className="platform-btn youtube"
                onClick={() =>
                  openExternal(
                    `https://music.youtube.com/search?q=${encodeURIComponent(q)}`,
                  )
                }
              >
                <ExternalLink size={14} />
                YouTube Music
              </button>
              <button
                type="button"
                className="platform-btn apple"
                onClick={() =>
                  openExternal(
                    `https://music.apple.com/id/search?term=${encodeURIComponent(q)}`,
                  )
                }
              >
                <ExternalLink size={14} />
                Apple Music
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
