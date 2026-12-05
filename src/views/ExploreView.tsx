import { Play, RefreshCw, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { MediaCard } from "../components/MediaCard";
import { api } from "../lib/api";
import { formatCount, pluralize } from "../lib/format";
import { usePlayer } from "../lib/player";
import type { AudiusTrack } from "../lib/types";

export function ExploreView() {
  const playTracks = usePlayer((s) => s.playTracks);

  const [tracks, setTracks] = useState<AudiusTrack[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    setError(null);
    setTracks(null);
    api
      .audiusTrending()
      .then((result) => {
        if (alive) setTracks(result);
      })
      .catch((err) => {
        if (alive) {
          setTracks([]);
          setError(String(err));
        }
      });
    return () => {
      alive = false;
    };
  }, [reload]);

  const playables = useMemo(
    () => (tracks ?? []).map(api.toAudiusPlayable),
    [tracks],
  );

  return (
    <div className="view">
      <header className="page-head">
        <div>
          <span className="eyebrow">Legal & free streaming</span>
          <h1>Explore</h1>
          <p className="page-sub">
            Trending tracks from Audius, streamed directly without ads.
          </p>
        </div>
        <div className="head-actions">
          <button
            type="button"
            className="btn ghost small"
            onClick={() => setReload((value) => value + 1)}
          >
            <RefreshCw size={15} /> Refresh
          </button>
          <button
            type="button"
            className="btn primary small"
            onClick={() => playTracks(playables)}
            disabled={playables.length === 0}
          >
            <Play size={15} fill="currentColor" /> Play all
          </button>
        </div>
      </header>

      <div className="legal-banner">
        <span className="legal-icon">
          <ShieldCheck size={24} />
        </span>
        <div>
          <h3>Why Audius?</h3>
          <p>
            Audius is an open music platform with a public API. AzyMusic streams
            its catalog through that API — no audio is extracted from Spotify or
            YouTube.
          </p>
        </div>
      </div>

      {error ? (
        <div className="notice">
          <p>{error}</p>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => setReload((value) => value + 1)}
          >
            <RefreshCw size={14} /> Try again
          </button>
        </div>
      ) : tracks === null ? (
        <div className="card-grid">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="card-skeleton" />
          ))}
        </div>
      ) : tracks.length === 0 ? (
        <div className="notice">
          <p>No trending tracks to show right now.</p>
        </div>
      ) : (
        <section className="section">
          <div className="section-head">
            <div>
              <h2>Trending this week</h2>
              <p>{pluralize(tracks.length, "track")} from the Audius community</p>
            </div>
          </div>
          <div className="card-grid">
            {tracks.map((track, index) => (
              <MediaCard
                key={track.id}
                artwork={track.artwork}
                title={track.title}
                subtitle={`${track.artist} · ${formatCount(track.playCount)} plays`}
                seed={track.title}
                onPlay={() => playTracks(playables, index)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
