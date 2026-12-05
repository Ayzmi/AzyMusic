import {
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { usePlayer } from "../lib/player";

export function PlayerControls({ large = false }: { large?: boolean }) {
  const isPlaying = usePlayer((s) => s.isPlaying);
  const loading = usePlayer((s) => s.loading);
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const togglePlay = usePlayer((s) => s.togglePlay);
  const next = usePlayer((s) => s.next);
  const prev = usePlayer((s) => s.prev);
  const toggleShuffle = usePlayer((s) => s.toggleShuffle);
  const cycleRepeat = usePlayer((s) => s.cycleRepeat);

  return (
    <div className={`controls ${large ? "controls-large" : ""}`}>
      <button
        type="button"
        className={`icon-btn ${shuffle ? "active" : ""}`}
        onClick={toggleShuffle}
        title={shuffle ? "Acak aktif" : "Acak"}
      >
        <Shuffle />
      </button>
      <button type="button" className="icon-btn" onClick={prev} title="Sebelumnya">
        <SkipBack fill="currentColor" />
      </button>
      <button
        type="button"
        className="play-btn"
        onClick={togglePlay}
        title={isPlaying ? "Jeda" : "Putar"}
      >
        {loading ? (
          <Loader2 className="spin" />
        ) : isPlaying ? (
          <Pause fill="currentColor" />
        ) : (
          <Play fill="currentColor" />
        )}
      </button>
      <button type="button" className="icon-btn" onClick={() => next()} title="Berikutnya">
        <SkipForward fill="currentColor" />
      </button>
      <button
        type="button"
        className={`icon-btn ${repeat !== "off" ? "active" : ""}`}
        onClick={cycleRepeat}
        title={
          repeat === "one"
            ? "Ulangi satu lagu"
            : repeat === "all"
              ? "Ulangi semua"
              : "Ulangi"
        }
      >
        {repeat === "one" ? <Repeat1 /> : <Repeat />}
      </button>
    </div>
  );
}
