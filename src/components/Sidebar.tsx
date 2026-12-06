import {
  Compass,
  Home,
  LibraryBig,
  ListMusic,
  Plus,
  Search,
  Youtube,
} from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import type { LucideIcon } from "lucide-react";
import { pluralize } from "../lib/format";
import { useLibrary } from "../lib/library";
import type { View } from "../lib/ui";
import { useUi } from "../lib/ui";
import { Logo } from "./Logo";

const NAV_ITEMS: { view: View; label: string; icon: LucideIcon }[] = [
  { view: { name: "home" }, label: "Home", icon: Home },
  { view: { name: "search" }, label: "Search", icon: Search },
  { view: { name: "youtube" }, label: "YouTube", icon: Youtube },
  { view: { name: "explore" }, label: "Explore", icon: Compass },
  { view: { name: "library" }, label: "Library", icon: LibraryBig },
];

export function Sidebar() {
  const view = useUi((s) => s.view);
  const setView = useUi((s) => s.setView);
  const playlists = useLibrary((s) => s.playlists);
  const trackCount = useLibrary((s) => s.tracks.length);
  const createPlaylist = useLibrary((s) => s.createPlaylist);
  const scanning = useLibrary((s) => s.scanning);

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const playlist = await createPlaylist(trimmed);
    if (playlist) {
      setName("");
      setCreating(false);
      setView({ name: "playlist", id: playlist.id, title: playlist.name });
    }
  };

  return (
    <aside className="sidebar">
      <button
        type="button"
        className="brand"
        onClick={() => setView({ name: "home" })}
      >
        <Logo size={40} />
        <span className="brand-text">
          <span className="brand-name">
            Azy<span>Music</span>
          </span>
          <span className="brand-sub">Rust powered</span>
        </span>
      </button>

      <nav className="nav">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.view.name}
            type="button"
            className={`nav-item ${view.name === item.view.name ? "active" : ""}`}
            onClick={() => setView(item.view)}
          >
            <item.icon size={19} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="side-section">
        <div className="side-head">
          <span className="side-label">
            <ListMusic size={15} /> Playlist
          </span>
          <button
            type="button"
            className="mini-btn"
            onClick={() => setCreating((value) => !value)}
            title="New playlist"
          >
            <Plus size={16} />
          </button>
        </div>

        {creating && (
          <form className="playlist-form" onSubmit={submit}>
            <input
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Playlist name"
              maxLength={120}
            />
            <button type="submit" className="mini-btn confirm" title="Save">
              <Plus size={16} />
            </button>
          </form>
        )}

        <div className="playlist-list">
          {playlists.map((playlist) => (
            <button
              key={playlist.id}
              type="button"
              className={`playlist-item ${
                view.name === "playlist" && view.id === playlist.id
                  ? "active"
                  : ""
              }`}
              onClick={() =>
                setView({
                  name: "playlist",
                  id: playlist.id,
                  title: playlist.name,
                })
              }
            >
              <MusicNote />
              <span className="playlist-name">{playlist.name}</span>
              <span className="playlist-count">{playlist.trackCount}</span>
            </button>
          ))}
          {playlists.length === 0 && (
            <p className="side-empty">No playlists yet. Create one with the + button.</p>
          )}
        </div>
      </div>

      <div className="side-foot">
        <span className={`status-dot ${scanning ? "busy" : ""}`} />
        <span>
          {scanning
            ? "Scanning folders..."
            : `${pluralize(trackCount, "track")} in library`}
        </span>
      </div>
    </aside>
  );
}

function MusicNote() {
  return (
    <span className="playlist-note" aria-hidden="true">
      ♪
    </span>
  );
}
