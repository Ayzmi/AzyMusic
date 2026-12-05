import { ListMusic, Loader2, Plus, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useLibrary } from "../lib/library";
import { useUi } from "../lib/ui";

export function PlaylistPicker() {
  const track = useUi((s) => s.pickerTrack);
  const closePicker = useUi((s) => s.closePicker);
  const playlists = useLibrary((s) => s.playlists);
  const createPlaylist = useLibrary((s) => s.createPlaylist);
  const addToPlaylist = useLibrary((s) => s.addToPlaylist);

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setCreating(false);
    setName("");
    setBusy(false);
  }, [track?.id]);

  if (!track) return null;

  const choose = async (playlistId: number) => {
    if (busy) return;
    setBusy(true);
    const ok = await addToPlaylist(playlistId, track.id);
    setBusy(false);
    if (ok) closePicker();
  };

  const createAndAdd = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    const playlist = await createPlaylist(trimmed);
    if (playlist) {
      const ok = await addToPlaylist(playlist.id, track.id);
      if (ok) closePicker();
    }
    setBusy(false);
  };

  return (
    <div className="modal-backdrop" onClick={closePicker}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <h3>Tambahkan ke playlist</h3>
            <p className="modal-sub">{track.title}</p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={closePicker}
            title="Tutup"
          >
            <X size={18} />
          </button>
        </div>

        <div className="pick-list">
          {playlists.map((playlist) => (
            <button
              key={playlist.id}
              type="button"
              className="pick-item"
              onClick={() => choose(playlist.id)}
              disabled={busy}
            >
              <span className="pick-icon">
                <ListMusic size={17} />
              </span>
              <span className="pick-name">{playlist.name}</span>
              <span className="pick-count">{playlist.trackCount}</span>
            </button>
          ))}
          {playlists.length === 0 && !creating && (
            <p className="pick-empty">Belum ada playlist.</p>
          )}
        </div>

        {creating ? (
          <form className="pick-create" onSubmit={createAndAdd}>
            <input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Nama playlist baru"
              maxLength={120}
            />
            <button type="submit" className="btn primary small" disabled={busy}>
              {busy ? <Loader2 size={15} className="spin" /> : "Buat & tambah"}
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="btn ghost wide"
            onClick={() => setCreating(true)}
          >
            <Plus size={16} /> Playlist baru
          </button>
        )}
      </div>
    </div>
  );
}
