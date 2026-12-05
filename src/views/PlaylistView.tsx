import { ListMusic, Loader2, Play, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { TrackList } from "../components/TrackList";
import { api } from "../lib/api";
import { coverGradient, formatTime } from "../lib/format";
import { useLibrary } from "../lib/library";
import { usePlayer } from "../lib/player";
import type { Track } from "../lib/types";
import { useUi } from "../lib/ui";

interface PlaylistViewProps {
  id: number;
  title: string;
}

export function PlaylistView({ id, title }: PlaylistViewProps) {
  const playTracks = usePlayer((s) => s.playTracks);
  const deletePlaylist = useLibrary((s) => s.deletePlaylist);
  const removeFromPlaylist = useLibrary((s) => s.removeFromPlaylist);
  const dataVersion = useLibrary((s) => s.dataVersion);
  const toast = useUi((s) => s.toast);
  const setView = useUi((s) => s.setView);

  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .playlistTracks(id)
      .then((result) => {
        if (alive) setTracks(result);
      })
      .catch((error) => {
        if (alive) {
          setTracks([]);
          toast(`Gagal memuat playlist: ${String(error)}`, "error");
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [id, dataVersion, toast]);

  const playables = useMemo(
    () => tracks.map(api.toLocalPlayable),
    [tracks],
  );

  const totalDuration = useMemo(
    () => tracks.reduce((sum, track) => sum + track.duration, 0),
    [tracks],
  );

  const handleRemove = (index: number) => {
    const track = tracks[index];
    if (track) void removeFromPlaylist(id, track.id);
  };

  const handleDelete = async () => {
    setDeleting(true);
    await deletePlaylist(id);
    setDeleting(false);
    setConfirming(false);
    setView({ name: "library" });
  };

  return (
    <div className="view">
      <header className="playlist-hero">
        <div
          className="playlist-hero-icon"
          style={{ background: coverGradient(title) }}
        >
          <ListMusic size={46} />
        </div>
        <div className="playlist-hero-info">
          <span className="eyebrow">Playlist</span>
          <h1>{title}</h1>
          <p>
            {tracks.length} lagu
            {totalDuration > 0 && ` · ${formatTime(totalDuration)}`}
          </p>
          <div className="playlist-actions">
            <button
              type="button"
              className="btn primary"
              onClick={() => playTracks(playables)}
              disabled={playables.length === 0}
            >
              <Play size={16} fill="currentColor" /> Putar semua
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={() => setConfirming(true)}
            >
              <Trash2 size={16} /> Hapus playlist
            </button>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="row-skeleton">
          {Array.from({ length: 6 }).map((_, i) => (
            <span key={i} />
          ))}
        </div>
      ) : tracks.length === 0 ? (
        <div className="empty-panel">
          <div className="empty-icon">
            <ListMusic size={30} />
          </div>
          <h2>Playlist ini masih kosong</h2>
          <p>
            Buka library atau hasil pencarian, lalu klik tombol + pada lagu
            untuk menambahkannya ke playlist ini.
          </p>
          <button
            type="button"
            className="btn primary"
            onClick={() => setView({ name: "library" })}
          >
            Buka library
          </button>
        </div>
      ) : (
        <TrackList tracks={playables} onRemove={handleRemove} />
      )}

      {confirming && (
        <div className="modal-backdrop" onClick={() => setConfirming(false)}>
          <div
            className="modal confirm"
            role="dialog"
            aria-modal="true"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <h3>Hapus playlist?</h3>
                <p className="modal-sub">
                  Playlist "{title}" akan dihapus. File lagu tetap aman di
                  library kamu.
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setConfirming(false)}
                title="Tutup"
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn ghost"
                onClick={() => setConfirming(false)}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn danger"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? <Loader2 size={16} className="spin" /> : <Trash2 size={16} />}
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
