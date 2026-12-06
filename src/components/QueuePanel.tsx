import { Trash2, X } from "lucide-react";
import { formatTime, pluralize } from "../lib/format";
import { usePlayer } from "../lib/player";
import { useUi } from "../lib/ui";
import { Cover } from "./Cover";

export function QueuePanel() {
  const open = useUi((s) => s.queueOpen);
  const setOpen = useUi((s) => s.setQueueOpen);
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const jumpTo = usePlayer((s) => s.jumpTo);
  const clearQueue = usePlayer((s) => s.clearQueue);

  if (!open) return null;

  return (
    <aside className="queue-panel">
      <div className="queue-head">
        <div>
          <h2>Queue</h2>
          <span>{pluralize(queue.length, "track")}</span>
        </div>
        <div className="queue-head-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={clearQueue}
            title="Clear queue"
          >
            <Trash2 size={17} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setOpen(false)}
            title="Close"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="queue-list">
        {queue.length === 0 && (
          <p className="queue-empty">
            Queue is empty. Play a track from your library, Audius, or YouTube.
          </p>
        )}
        {queue.map((track, i) => (
          <button
            key={`${track.key}-${i}`}
            type="button"
            className={`queue-item ${i === index ? "active" : ""}`}
            onClick={() => jumpTo(i)}
          >
            <Cover src={track.artwork} alt={track.title} size={40} />
            <span className="queue-meta">
              <span className="queue-title">
                {i === index && isPlaying && <span className="playing-dot" />}
                {track.title}
              </span>
              <span className="queue-artist">{track.artist}</span>
            </span>
            <span className="queue-time">{formatTime(track.duration)}</span>
          </button>
        ))}
      </div>
    </aside>
  );
}
