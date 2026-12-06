import { openUrl } from "@tauri-apps/plugin-opener";
import { Clock3, ExternalLink, Play, Plus, X } from "lucide-react";
import { usePlayer } from "../lib/player";
import { formatTime } from "../lib/format";
import type { PlayableTrack } from "../lib/types";
import { useUi } from "../lib/ui";
import { Cover } from "./Cover";

interface TrackListProps {
  tracks: PlayableTrack[];
  onRemove?: (index: number) => void;
  emptyMessage?: string;
}

export function TrackList({
  tracks,
  onRemove,
  emptyMessage = "No tracks here yet.",
}: TrackListProps) {
  const playTracks = usePlayer((s) => s.playTracks);
  const queue = usePlayer((s) => s.queue);
  const currentIndex = usePlayer((s) => s.index);
  const isPlaying = usePlayer((s) => s.isPlaying);
  const openPicker = useUi((s) => s.openPicker);
  const toast = useUi((s) => s.toast);

  const currentKey =
    currentIndex >= 0 ? queue[currentIndex]?.key : undefined;

  if (tracks.length === 0) {
    return <div className="empty-list">{emptyMessage}</div>;
  }

  return (
    <div className="track-table">
      <div className="track-head">
        <span>#</span>
        <span>Title</span>
        <span className="col-artist">Artist</span>
        <span className="col-album">Album</span>
        <span className="col-dur">
          <Clock3 size={14} />
        </span>
        <span />
      </div>

      {tracks.map((track, index) => {
        const isCurrent = track.key === currentKey;
        return (
          <div
            key={`${track.key}-${index}`}
            className={`track-row ${isCurrent ? "is-current" : ""}`}
            role="button"
            tabIndex={0}
            onClick={() => playTracks(tracks, index)}
            onKeyDown={(event) => {
              if (event.key === "Enter") playTracks(tracks, index);
            }}
          >
            <div className="tr-index">
              {isCurrent && isPlaying ? (
                <span className="eq" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
              ) : (
                <span className="tr-num">{index + 1}</span>
              )}
              <button
                type="button"
                className="tr-play-btn"
                title="Play"
                onClick={(event) => {
                  event.stopPropagation();
                  playTracks(tracks, index);
                }}
              >
                <Play size={14} fill="currentColor" />
              </button>
            </div>

            <div className="tr-main">
              <Cover src={track.artwork} alt={track.title} size={40} />
              <div className="tr-titles">
                <div className="tr-title">
                  {track.title}
                  {track.source === "preview" && (
                    <span className="preview-tag">Preview</span>
                  )}
                  {track.source === "youtube" && (
                    <span className="youtube-tag">YouTube</span>
                  )}
                </div>
                <div className="tr-sub">{track.artist}</div>
              </div>
            </div>

            <div className="tr-artist col-artist">{track.artist}</div>
            <div className="tr-album col-album">{track.album}</div>
            <div className="tr-dur col-dur">{formatTime(track.duration)}</div>

            <div className="tr-actions">
              {track.source === "local" && (
                <button
                  type="button"
                  className="row-action"
                  title="Add to playlist"
                  onClick={(event) => {
                    event.stopPropagation();
                    openPicker({
                      id: Number(track.id),
                      title: track.title,
                    });
                  }}
                >
                  <Plus size={16} />
                </button>
              )}
              {track.externalUrl &&
                (track.source === "preview" || track.source === "youtube") && (
                  <button
                    type="button"
                    className="row-action"
                    title={
                      track.source === "youtube"
                        ? "Open on YouTube"
                        : `Open in ${track.store ?? "the official service"}`
                    }
                    onClick={(event) => {
                      event.stopPropagation();
                      openUrl(track.externalUrl!).catch(() => {
                        toast(
                          "Could not open the link in your browser.",
                          "error",
                        );
                      });
                    }}
                  >
                    <ExternalLink size={15} />
                  </button>
                )}
              {onRemove && (
                <button
                  type="button"
                  className="row-action"
                  title="Remove from playlist"
                  onClick={(event) => {
                    event.stopPropagation();
                    onRemove(index);
                  }}
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
