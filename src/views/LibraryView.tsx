import { FolderPlus, Loader2, Play, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { TrackList } from "../components/TrackList";
import { api } from "../lib/api";
import { useLibrary } from "../lib/library";
import { usePlayer } from "../lib/player";

type SortKey = "recent" | "title" | "artist" | "album";

export function LibraryView() {
  const tracks = useLibrary((s) => s.tracks);
  const scanning = useLibrary((s) => s.scanning);
  const scan = useLibrary((s) => s.scan);
  const playTracks = usePlayer((s) => s.playTracks);

  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const result = q
      ? tracks.filter((track) =>
          [track.title, track.artist, track.album].some((value) =>
            value.toLowerCase().includes(q),
          ),
        )
      : [...tracks];

    result.sort((a, b) => {
      switch (sort) {
        case "title":
          return a.title.localeCompare(b.title, "id");
        case "artist":
          return a.artist.localeCompare(b.artist, "id");
        case "album":
          return a.album.localeCompare(b.album, "id");
        default:
          return b.addedAt - a.addedAt;
      }
    });

    return result;
  }, [tracks, query, sort]);

  const playables = useMemo(
    () => filtered.map(api.toLocalPlayable),
    [filtered],
  );

  const albumCount = useMemo(
    () => new Set(tracks.map((t) => `${t.album}::${t.artist}`)).size,
    [tracks],
  );

  return (
    <div className="view">
      <header className="page-head">
        <div>
          <span className="eyebrow">Koleksi kamu</span>
          <h1>Library</h1>
          <p className="page-sub">
            {tracks.length} lagu · {albumCount} album
          </p>
        </div>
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
          {scanning ? "Memindai..." : "Tambah folder"}
        </button>
      </header>

      <div className="toolbar">
        <label className="filter-box">
          <Search size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter lagu, artis, atau album..."
          />
          {query && (
            <button
              type="button"
              className="clear-btn"
              onClick={() => setQuery("")}
              title="Bersihkan"
            >
              <X size={14} />
            </button>
          )}
        </label>

        <div className="toolbar-right">
          <label className="sort-control">
            <span>Urutkan</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
            >
              <option value="recent">Terbaru</option>
              <option value="title">Judul</option>
              <option value="artist">Artis</option>
              <option value="album">Album</option>
            </select>
          </label>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => playTracks(playables)}
            disabled={playables.length === 0}
          >
            <Play size={15} fill="currentColor" /> Putar semua
          </button>
        </div>
      </div>

      {tracks.length === 0 ? (
        <div className="empty-panel">
          <div className="empty-icon">
            <FolderPlus size={30} />
          </div>
          <h2>Library masih kosong</h2>
          <p>
            Pilih folder berisi file MP3, FLAC, M4A, OGG, atau WAV. AzyMusic akan
            membaca metadata dan album art secara otomatis.
          </p>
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
            Pilih folder musik
          </button>
        </div>
      ) : (
        <TrackList
          tracks={playables}
          emptyMessage="Tidak ada lagu yang cocok dengan filter."
        />
      )}
    </div>
  );
}
