import { openUrl } from "@tauri-apps/plugin-opener";
import { Compass, ExternalLink, Loader2, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { TrackList } from "../components/TrackList";
import { api } from "../lib/api";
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
      toast("Tidak bisa membuka tautan di browser.", "error");
    });
  };

  return (
    <div className="view">
      <header className="page-head">
        <div>
          <span className="eyebrow">Temukan suara baru</span>
          <h1>Cari</h1>
          <p className="page-sub">
            Cari di library lokal, Audius, dan preview resmi.
          </p>
        </div>
      </header>

      <div className="search-big">
        <Search size={20} />
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Cari lagu, artis, atau album..."
        />
        {busy && <Loader2 size={18} className="spin" />}
        {query && !busy && (
          <button
            type="button"
            className="clear-btn"
            onClick={() => setQuery("")}
            title="Bersihkan"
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
                <h2>Terakhir ditambahkan</h2>
                <p>Langsung putar dari library kamu</p>
              </div>
            </div>
            <TrackList
              tracks={recentPlayables}
              emptyMessage="Library masih kosong. Tambahkan folder musik dulu."
            />
          </section>

          <section className="explore-teaser">
            <span className="explore-teaser-icon">
              <Compass size={26} />
            </span>
            <div>
              <h3>Mau lagu yang belum kamu punya?</h3>
              <p>
                Jelajahi trending Audius — streaming lagu penuh yang legal dan
                gratis, langsung dari aplikasi.
              </p>
            </div>
            <button
              type="button"
              className="btn primary small"
              onClick={() => setView({ name: "explore" })}
            >
              Jelajahi
            </button>
          </section>
        </>
      ) : (
        <>
          <section className="section">
            <div className="section-head">
              <div>
                <h2>Di library kamu</h2>
                <p>{localResults.length} hasil lokal</p>
              </div>
            </div>
            <TrackList
              tracks={localPlayables}
              emptyMessage="Tidak ada lagu lokal yang cocok."
            />
          </section>

          <section className="section">
            <div className="section-head">
              <div>
                <h2>Audius</h2>
                <p>{loading ? "Mencari..." : `${audius.length} hasil streaming`}</p>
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
                emptyMessage="Tidak ada hasil Audius untuk kata kunci itu."
              />
            )}
          </section>

          <section className="section">
            <div className="section-head">
              <div>
                <h2>Preview 30 detik</h2>
                <p>
                  {previewLoading
                    ? "Mencari di iTunes dan Deezer..."
                    : `${previews.length} hasil dari iTunes dan Deezer`}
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
                emptyMessage="Tidak ada preview untuk kata kunci itu."
              />
            )}

            {previews.length > 0 && (
              <p className="preview-note">
                Preview resmi 30 detik. Klik ikon tautan di setiap lagu untuk
                membuka versi penuh di layanan resmi.
              </p>
            )}
          </section>

          <section className="platform-search">
            <div className="platform-copy">
              <span className="eyebrow">Lagu penuh</span>
              <h3>Buka “{q}” di layanan resmi</h3>
              <p>
                Preview di atas hanya 30 detik. Lagu penuh bisa diputar lewat
                aplikasi resmi masing-masing.
              </p>
            </div>
            <div className="platform-links">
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
