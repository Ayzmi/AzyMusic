import {
  Compass,
  FolderPlus,
  Loader2,
  Play,
  RefreshCw,
  Sparkles,
  Youtube,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { MediaCard } from "../components/MediaCard";
import { TrackList } from "../components/TrackList";
import { api } from "../lib/api";
import { greeting, pickRandom, pluralize } from "../lib/format";
import { useLibrary } from "../lib/library";
import { usePlayer } from "../lib/player";
import type { AudiusTrack, Track } from "../lib/types";
import { useUi } from "../lib/ui";

interface AlbumGroup {
  key: string;
  title: string;
  artist: string;
  artwork: string | null;
  tracks: Track[];
}

export function HomeView() {
  const tracks = useLibrary((s) => s.tracks);
  const scanning = useLibrary((s) => s.scanning);
  const scan = useLibrary((s) => s.scan);
  const playTracks = usePlayer((s) => s.playTracks);
  const setView = useUi((s) => s.setView);

  const [trending, setTrending] = useState<AudiusTrack[] | null>(null);
  const [trendingError, setTrendingError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    setTrendingError(null);
    api
      .audiusTrending()
      .then((result) => {
        if (alive) setTrending(result);
      })
      .catch((error) => {
        if (alive) {
          setTrending([]);
          setTrendingError(String(error));
        }
      });
    return () => {
      alive = false;
    };
  }, [reload]);

  const localTracks = useMemo(() => tracks.map(api.toLocalPlayable), [tracks]);
  const quickPicks = useMemo(
    () => pickRandom(localTracks, Math.min(8, localTracks.length)),
    [localTracks],
  );
  const recent = useMemo(() => tracks.slice(0, 6), [tracks]);

  const albums = useMemo<AlbumGroup[]>(() => {
    const groups = new Map<string, AlbumGroup>();
    for (const track of tracks) {
      const key = `${track.album}::${track.artist}`;
      const entry = groups.get(key);
      if (entry) {
        entry.tracks.push(track);
        if (!entry.artwork && track.artworkPath) {
          entry.artwork = api.toLocalPlayable(track).artwork;
        }
      } else {
        groups.set(key, {
          key,
          title: track.album,
          artist: track.artist,
          artwork: api.toLocalPlayable(track).artwork,
          tracks: [track],
        });
      }
    }
    return [...groups.values()].slice(0, 8);
  }, [tracks]);

  const playAlbum = (album: AlbumGroup) => {
    const ordered = [...album.tracks].sort(
      (a, b) => (a.trackNo ?? 999) - (b.trackNo ?? 999),
    );
    playTracks(ordered.map(api.toLocalPlayable));
  };

  const playTrending = (index: number) => {
    if (!trending) return;
    playTracks(trending.map(api.toAudiusPlayable), index);
  };

  return (
    <div className="view home-view">
      <section className="hero">
        <div className="hero-text">
          <span className="pill">
            <Sparkles size={14} /> Local-first · Lightweight · Rust
          </span>
          <h1>
            {greeting()}.
            <br />
            <em>Your music, your way.</em>
          </h1>
          <p>
            Local library, legal streaming from Audius, full songs from YouTube,
            and synced lyrics — one fast, distraction-free desktop app.
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className="btn primary"
              onClick={() => scan()}
              disabled={scanning}
            >
              {scanning ? (
                <Loader2 size={17} className="spin" />
              ) : (
                <FolderPlus size={17} />
              )}
              {scanning ? "Scanning..." : "Add music folder"}
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => setView({ name: "youtube" })}
            >
              <Youtube size={17} /> Search YouTube
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => setView({ name: "explore" })}
            >
              <Compass size={17} /> Explore Audius
            </button>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="vinyl">
            <div className="vinyl-label">
              <span>A</span>
            </div>
            <div className="vinyl-hole" />
          </div>
        </div>
      </section>

      {tracks.length === 0 ? (
        <section className="onboarding">
          <div className="onboard-head">
            <Zap size={20} />
            <h2>Get started in 3 steps</h2>
          </div>
          <div className="onboard-grid">
            <div className="onboard-step">
              <span className="step-num">1</span>
              <h3>Choose a folder</h3>
              <p>Click "Add music folder" and pick a folder with MP3, FLAC, M4A, or OGG files.</p>
            </div>
            <div className="onboard-step">
              <span className="step-num">2</span>
              <h3>Automatic scan</h3>
              <p>Rust reads metadata, album art, and duration directly from your files.</p>
            </div>
            <div className="onboard-step">
              <span className="step-num">3</span>
              <h3>Play & lyrics</h3>
              <p>Create playlists, follow synced lyrics, and choose your source.</p>
            </div>
          </div>
        </section>
      ) : (
        <>
          <Section
            title="Quick picks"
            subtitle="A random mix from your library"
          >
            <TrackList tracks={quickPicks} />
          </Section>

          {recent.length > 0 && (
            <Section title="Recently added" subtitle="Latest additions to your library">
              <div className="card-grid">
                {recent.map((track, i) => {
                  const playable = api.toLocalPlayable(track);
                  return (
                    <MediaCard
                      key={track.id}
                      artwork={playable.artwork}
                      title={track.title}
                      subtitle={track.artist}
                      seed={track.title}
                      onPlay={() => playTracks(recent.map(api.toLocalPlayable), i)}
                    />
                  );
                })}
              </div>
            </Section>
          )}

          {albums.length > 0 && (
            <Section title="Albums in your library" subtitle="From your local collection">
              <div className="card-grid">
                {albums.map((album) => (
                  <MediaCard
                    key={album.key}
                    artwork={album.artwork}
                    title={album.title}
                    subtitle={`${album.artist} · ${pluralize(album.tracks.length, "track")}`}
                    seed={album.title}
                    onPlay={() => playAlbum(album)}
                  />
                ))}
              </div>
            </Section>
          )}
        </>
      )}

      <Section
        title="Trending on Audius"
        subtitle="Full-length, legal, and free streaming"
        action={
          <button
            type="button"
            className="text-btn"
            onClick={() => setReload((value) => value + 1)}
          >
            <RefreshCw size={14} /> Refresh
          </button>
        }
      >
        {trending === null ? (
          <div className="card-grid">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="card-skeleton" />
            ))}
          </div>
        ) : trendingError ? (
          <div className="notice">
            <p>{trendingError}</p>
            <button
              type="button"
              className="btn ghost small"
              onClick={() => setReload((value) => value + 1)}
            >
              <RefreshCw size={14} /> Try again
            </button>
          </div>
        ) : (
          <div className="card-grid">
            {trending.slice(0, 12).map((track, i) => (
              <MediaCard
                key={track.id}
                artwork={track.artwork}
                title={track.title}
                subtitle={track.artist}
                seed={track.title}
                onPlay={() => playTrending(i)}
              />
            ))}
          </div>
        )}
      </Section>

      <Section title="Play all" subtitle="Your local library">
        <button
          type="button"
          className="btn primary"
          onClick={() => playTracks(localTracks)}
          disabled={localTracks.length === 0}
        >
          <Play size={17} fill="currentColor" /> Play{" "}
          {pluralize(tracks.length, "track")}
        </button>
      </Section>
    </div>
  );
}

function Section({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="section">
      <div className="section-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
