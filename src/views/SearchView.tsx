import { Compass, Loader2, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { TrackList } from "../components/TrackList";
import { api } from "../lib/api";
import { useLibrary } from "../lib/library";
import { useUi } from "../lib/ui";
import type { AudiusTrack } from "../lib/types";

export function SearchView() {
  const tracks = useLibrary((s) => s.tracks);
  const setView = useUi((s) => s.setView);

  const [query, setQuery] = useState("");
  const [audius, setAudius] = useState<AudiusTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    if (q.length < 2) {
      setAudius([]);
      setLoading(false);
      return;
    }

    let alive = true;
    setLoading(true);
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
  const recentPlayables = useMemo(
    () => recent.map(api.toLocalPlayable),
    [recent],
  );

  const q = query.trim();

  return (
    <div className="view">
      <header className="page-head">
        <div>
          <span className="eyebrow">Temukan suara baru</span>
          <h1>Cari</h1>
          <p className="page-sub">Cari di library lokal dan katalog Audius.</p>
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
        {loading && <Loader2 size={18} className="spin" />}
        {query && !loading && (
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
        </>
      )}
    </div>
  );
}
