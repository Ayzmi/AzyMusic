import {
  AlertCircle,
  ListMusic,
  Mic2,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { CSSProperties } from "react";
import { formatTime } from "../lib/format";
import { usePlayer } from "../lib/player";
import { useUi } from "../lib/ui";
import { Cover } from "./Cover";
import { PlayerControls } from "./PlayerControls";
import { SeekBar } from "./SeekBar";

export function PlayerBar() {
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const current = index >= 0 ? queue[index] : undefined;
  const currentTime = usePlayer((s) => s.currentTime);
  const duration = usePlayer((s) => s.duration);
  const volume = usePlayer((s) => s.volume);
  const muted = usePlayer((s) => s.muted);
  const error = usePlayer((s) => s.error);
  const seek = usePlayer((s) => s.seek);
  const setVolume = usePlayer((s) => s.setVolume);
  const toggleMute = usePlayer((s) => s.toggleMute);
  const clearError = usePlayer((s) => s.clearError);
  const nowPlayingOpen = useUi((s) => s.nowPlayingOpen);
  const setNowPlayingOpen = useUi((s) => s.setNowPlayingOpen);
  const queueOpen = useUi((s) => s.queueOpen);
  const setQueueOpen = useUi((s) => s.setQueueOpen);

  const totalDuration = duration || current?.duration || 0;
  const volumePercent = Math.round((muted ? 0 : volume) * 100);

  return (
    <footer className="playerbar">
      <div className="pb-track">
        {current ? (
          <button
            type="button"
            className="pb-cover"
            onClick={() => setNowPlayingOpen(true)}
            title="Open Now Playing"
          >
            <Cover src={current.artwork} alt={current.title} size={52} />
          </button>
        ) : (
          <div className="pb-cover placeholder">
            <span>♪</span>
          </div>
        )}
        <div className="pb-meta">
          {current ? (
            <>
              <button
                type="button"
                className="pb-title"
                onClick={() => setNowPlayingOpen(true)}
              >
                {current.title}
              </button>
              <div className="pb-artist">{current.artist}</div>
            </>
          ) : (
            <>
              <div className="pb-title muted">Nothing playing</div>
              <div className="pb-artist">
                Add a folder, explore Audius, or search YouTube
              </div>
            </>
          )}
        </div>
        {current && (
          <span className={`source-badge ${current.source}`}>
            {current.source === "local"
              ? "Local"
              : current.source === "audius"
                ? "Audius"
                : current.source === "youtube"
                  ? "YouTube"
                  : "Preview"}
          </span>
        )}
      </div>

      <div className="pb-center">
        <PlayerControls />
        <div className="pb-progress">
          <span className="time">{formatTime(currentTime)}</span>
          <SeekBar value={currentTime} max={totalDuration} onSeek={seek} />
          <span className="time">{formatTime(totalDuration)}</span>
        </div>
      </div>

      <div className="pb-side">
        {error && (
          <button
            type="button"
            className="icon-btn error-btn"
            onClick={clearError}
            title={error}
          >
            <AlertCircle size={17} />
          </button>
        )}
        <button
          type="button"
          className={`icon-btn ${queueOpen ? "active" : ""}`}
          onClick={() => setQueueOpen(!queueOpen)}
          title="Queue"
        >
          <ListMusic size={18} />
        </button>
        <button
          type="button"
          className={`icon-btn ${nowPlayingOpen ? "active" : ""}`}
          onClick={() => setNowPlayingOpen(!nowPlayingOpen)}
          title="Now playing & lyrics"
        >
          <Mic2 size={18} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={toggleMute}
          title={muted ? "Unmute" : "Mute"}
        >
          {muted || volume === 0 ? (
            <VolumeX size={18} />
          ) : volume < 0.5 ? (
            <Volume1 size={18} />
          ) : (
            <Volume2 size={18} />
          )}
        </button>
        <input
          type="range"
          className="slider volume"
          min={0}
          max={1}
          step={0.01}
          value={muted ? 0 : volume}
          onChange={(event) => setVolume(Number(event.target.value))}
          style={{ "--pct": `${volumePercent}%` } as CSSProperties}
          aria-label="Volume"
        />
      </div>
    </footer>
  );
}
