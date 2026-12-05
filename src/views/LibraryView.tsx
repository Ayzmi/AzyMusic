import { FolderPlus, Loader2, Play, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { TrackList } from "../components/TrackList";
import { api } from "../lib/api";
import { pluralize } from "../lib/format";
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
          return a.title.localeCompare(b.title, "en");
        case "artist":
          return a.artist.localeCompare(b.artist, "en");
        case "album":
          return a.album.localeCompare(b.album, "en");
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
          <span className="eyebrow">Your collection</span>
          <h1>Library</h1>
          <p className="page-sub">
            {pluralize(tracks.length, "track")} ·{" "}
            {pluralize(albumCount, "album")}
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
          {scanning ? "Scanning..." : "Add folder"}
        </button>
      </header>

      <div className="toolbar">
        <label className="filter-box">
          <Search size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter tracks, artists, or albums..."
          />
          {query && (
            <button
              type="button"
              className="clear-btn"
              onClick={() => setQuery("")}
              title="Clear"
            >
              <X size={14} />
            </button>
          )}
        </label>

        <div className="toolbar-right">
          <label className="sort-control">
            <span>Sort</span>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
            >
              <option value="recent">Recent</option>
              <option value="title">Title</option>
              <option value="artist">Artist</option>
              <option value="album">Album</option>
            </select>
          </label>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => playTracks(playables)}
            disabled={playables.length === 0}
          >
            <Play size={15} fill="currentColor" /> Play all
          </button>
        </div>
      </div>

      {tracks.length === 0 ? (
        <div className="empty-panel">
          <div className="empty-icon">
            <FolderPlus size={30} />
          </div>
          <h2>Your library is empty</h2>
          <p>
            Choose a folder with MP3, FLAC, M4A, OGG, or WAV files. AzyMusic will
            read metadata and album art automatically.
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
            Choose music folder
          </button>
        </div>
      ) : (
        <TrackList
          tracks={playables}
          emptyMessage="No tracks match your filter."
        />
      )}
    </div>
  );
}
