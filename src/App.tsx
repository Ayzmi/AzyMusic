import { listen } from "@tauri-apps/api/event";
import { useEffect, useRef } from "react";
import { NowPlaying } from "./components/NowPlaying";
import { PlayerBar } from "./components/PlayerBar";
import { PlaylistPicker } from "./components/PlaylistPicker";
import { QueuePanel } from "./components/QueuePanel";
import { Sidebar } from "./components/Sidebar";
import { Toasts } from "./components/Toasts";
import { YouTubeDock } from "./components/YouTubeDock";
import { pluralize } from "./lib/format";
import { useLibrary } from "./lib/library";
import { usePlayer } from "./lib/player";
import { useUi } from "./lib/ui";
import { ExploreView } from "./views/ExploreView";
import { HomeView } from "./views/HomeView";
import { LibraryView } from "./views/LibraryView";
import { PlaylistView } from "./views/PlaylistView";
import { SearchView } from "./views/SearchView";
import { YouTubeView } from "./views/YouTubeView";

interface ScanPayload {
  scanned: number;
  total: number;
  added: number;
}

export default function App() {
  const view = useUi((s) => s.view);
  const scanning = useLibrary((s) => s.scanning);
  const scanProgress = useLibrary((s) => s.scanProgress);
  const loadLibrary = useLibrary((s) => s.load);
  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    listen<ScanPayload>("scan-progress", (event) => {
      useLibrary.getState().setScanProgress(event.payload);
    })
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {
        // Optional event; ignore failures.
      });
    return () => {
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [view]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      const player = usePlayer.getState();
      if (event.code === "Space") {
        event.preventDefault();
        player.togglePlay();
      } else if (event.shiftKey && event.key === "ArrowRight") {
        event.preventDefault();
        player.next();
      } else if (event.shiftKey && event.key === "ArrowLeft") {
        event.preventDefault();
        player.prev();
      } else if (event.key === "Escape") {
        useUi.getState().setNowPlayingOpen(false);
        useUi.getState().setQueueOpen(false);
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const playlistView = view.name === "playlist" ? view : null;
  const percent =
    scanning && scanProgress && scanProgress.total > 0
      ? Math.min(100, Math.round((scanProgress.scanned / scanProgress.total) * 100))
      : 0;
  const added = scanProgress?.added ?? 0;

  return (
    <div className="app">
      <Sidebar />

      <main className="main" ref={mainRef}>
        {scanning && (
          <div className="scan-banner">
            <div className="scan-info">
              <span className="scan-pulse" />
              <span>
                {scanProgress && scanProgress.total > 0
                  ? `Scanning ${scanProgress.scanned} of ${scanProgress.total} files...`
                  : "Preparing scan..."}
              </span>
              <strong>
                {pluralize(added, "new track")}
                {scanProgress && scanProgress.total > 0 ? ` · ${percent}%` : ""}
              </strong>
            </div>
            <div className="scan-bar">
              <div className="scan-fill" style={{ width: `${percent}%` }} />
            </div>
          </div>
        )}

        {view.name === "home" && <HomeView />}
        {view.name === "search" && <SearchView />}
        {view.name === "youtube" && <YouTubeView initialQuery={view.query} />}
        {view.name === "library" && <LibraryView />}
        {view.name === "explore" && <ExploreView />}
        {playlistView && (
          <PlaylistView id={playlistView.id} title={playlistView.title} />
        )}
      </main>

      <PlayerBar />
      <QueuePanel />
      <NowPlaying />
      <YouTubeDock />
      <PlaylistPicker />
      <Toasts />
    </div>
  );
}
