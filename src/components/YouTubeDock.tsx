import { openUrl } from "@tauri-apps/plugin-opener";
import { ExternalLink, Youtube, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePlayer } from "../lib/player";
import { useUi } from "../lib/ui";
import {
  loadYouTubeApi,
  registerYouTubeBridge,
  YOUTUBE_STATE,
  youtube,
  type YouTubePlayer,
} from "../lib/youtube";

function errorMessage(code: number): string {
  switch (code) {
    case 2:
      return "This YouTube video ID is invalid.";
    case 5:
      return "The YouTube player could not play this video. Try another one.";
    case 100:
      return "This video is private, removed, or unavailable in your region.";
    case 101:
    case 150:
      return "The uploader disabled playback on other sites. Open it on YouTube instead.";
    case 153:
      return "YouTube blocked this embed in this player. Open the video on YouTube instead.";
    default:
      return "YouTube could not play this video. Try another one.";
  }
}

export function YouTubeDock() {
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const current = index >= 0 ? queue[index] : undefined;
  const isPlaying = usePlayer((s) => s.isPlaying);
  const error = usePlayer((s) => s.error);
  const nowPlayingOpen = useUi((s) => s.nowPlayingOpen);
  const queueOpen = useUi((s) => s.queueOpen);

  const [dismissed, setDismissed] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const timerRef = useRef<number | null>(null);

  const isYouTube = current?.source === "youtube";
  const visible = Boolean(isYouTube && !dismissed);

  const stopTimer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    if (!isYouTube) return;
    setDismissed(false);
  }, [current?.key, isYouTube]);

  useEffect(() => {
    if (isYouTube && isPlaying) setDismissed(false);
  }, [isYouTube, isPlaying]);

  useEffect(() => {
    let cancelled = false;

    const startTimer = (player: YouTubePlayer) => {
      stopTimer();
      timerRef.current = window.setInterval(() => {
        const state = usePlayer.getState();
        const track = state.queue[state.index];
        if (track?.source !== "youtube") return;
        const duration = player.getDuration();
        usePlayer.setState({
          currentTime: player.getCurrentTime(),
          duration: duration > 0 ? duration : state.duration,
        });
      }, 500);
    };

    loadYouTubeApi()
      .then((loaded) => {
        if (cancelled || !hostRef.current || playerRef.current) return;

        const player = new loaded.Player(hostRef.current, {
          width: "100%",
          height: "100%",
          playerVars: {
            autoplay: 0,
            controls: 1,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            ...(window.location.origin.startsWith("http")
              ? { origin: window.location.origin }
              : {}),
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              playerRef.current = event.target;
              setLoadError(null);

              const state = usePlayer.getState();
              const track = state.queue[state.index];
              if (track?.source === "youtube") {
                usePlayer.setState({
                  duration: event.target.getDuration() || track.duration,
                  loading: false,
                });
              }

              event.target.setVolume(Math.round(state.volume * 100));
              if (state.muted) event.target.mute();

              registerYouTubeBridge({
                load: (videoId, autoplay) => {
                  if (autoplay) {
                    event.target.loadVideoById({ videoId });
                  } else {
                    event.target.cueVideoById({ videoId });
                  }
                },
                play: () => event.target.playVideo(),
                pause: () => event.target.pauseVideo(),
                stop: () => event.target.stopVideo(),
                seek: (seconds) => event.target.seekTo(seconds, true),
                setVolume: (volume) =>
                  event.target.setVolume(Math.round(volume * 100)),
                setMuted: (muted) => {
                  if (muted) event.target.mute();
                  else event.target.unMute();
                },
              });
            },

            onStateChange: (event) => {
              if (cancelled) return;
              const state = usePlayer.getState();
              const track = state.queue[state.index];
              if (track?.source !== "youtube") return;

              const playerState = event.data;

              if (playerState === YOUTUBE_STATE.PLAYING) {
                usePlayer.setState({
                  isPlaying: true,
                  loading: false,
                  error: null,
                });
                startTimer(event.target);
              } else if (playerState === YOUTUBE_STATE.PAUSED) {
                usePlayer.setState({
                  isPlaying: false,
                  loading: false,
                  currentTime: event.target.getCurrentTime(),
                });
                stopTimer();
              } else if (playerState === YOUTUBE_STATE.BUFFERING) {
                usePlayer.setState({ loading: true });
              } else if (playerState === YOUTUBE_STATE.ENDED) {
                stopTimer();
                usePlayer.getState().next(true);
              } else if (playerState === YOUTUBE_STATE.CUED) {
                const duration = event.target.getDuration();
                usePlayer.setState({
                  loading: false,
                  duration: duration > 0 ? duration : track.duration,
                });
              }
            },

            onError: (event) => {
              if (cancelled) return;
              stopTimer();
              usePlayer.setState({
                isPlaying: false,
                loading: false,
                error: errorMessage(event.data),
              });
            },
          },
        });

        playerRef.current = player;
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        const message =
          reason instanceof Error
            ? reason.message
            : "Could not load the YouTube player.";
        setLoadError(message);
        usePlayer.setState({
          isPlaying: false,
          loading: false,
          error: message,
        });
      });

    return () => {
      cancelled = true;
      stopTimer();
      registerYouTubeBridge(null);
      playerRef.current?.destroy();
      playerRef.current = null;
    };
    // The player is created once; track changes are routed through the bridge.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openExternal = () => {
    if (!current?.externalUrl) return;
    openUrl(current.externalUrl).catch(() => {
      // The player bar already reports link failures; keep this quiet.
    });
  };

  return (
    <>
      <aside
        className={`yt-dock ${visible ? "" : "is-hidden"} ${
          nowPlayingOpen ? "over-now-playing" : ""
        } ${queueOpen ? "queue-open" : ""}`}
        aria-hidden={!visible}
      >
        <div className="yt-dock-head">
          <span className="yt-badge">
            <Youtube size={14} /> YouTube
          </span>
          <span className="yt-dock-title">{current?.title ?? "YouTube"}</span>
          {current?.externalUrl && (
            <button
              type="button"
              className="yt-dock-action"
              onClick={openExternal}
              title="Open on YouTube"
            >
              <ExternalLink size={14} />
            </button>
          )}
          {isYouTube && (
            <button
              type="button"
              className="yt-dock-action"
              onClick={() => {
                youtube.pause();
                setDismissed(true);
              }}
              title="Hide video"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="yt-frame">
          <div ref={hostRef} className="yt-player-host" />
        </div>

        <div className="yt-dock-foot">
          {loadError || error ? (
            <span className="yt-dock-error">{loadError ?? error}</span>
          ) : (
            <span>Official YouTube player · ads support creators</span>
          )}
        </div>
      </aside>

      {isYouTube && dismissed && !isPlaying && (
        <button
          type="button"
          className="yt-restore"
          onClick={() => setDismissed(false)}
        >
          <Youtube size={16} /> Show YouTube video
        </button>
      )}
    </>
  );
}
