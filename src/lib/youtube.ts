const API_SRC = "https://www.youtube.com/iframe_api";

export interface YouTubePlayer {
  loadVideoById(options: { videoId: string; startSeconds?: number }): void;
  cueVideoById(options: { videoId: string; startSeconds?: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(volume: number): void;
  getVolume(): number;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  destroy(): void;
}

export interface YouTubeApi {
  Player: new (
    element: HTMLElement,
    options: {
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YouTubePlayer }) => void;
        onStateChange?: (event: { data: number; target: YouTubePlayer }) => void;
        onError?: (event: { data: number; target: YouTubePlayer }) => void;
      };
    },
  ) => YouTubePlayer;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YouTubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

export const YOUTUBE_STATE = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const;

let apiPromise: Promise<YouTubeApi> | null = null;

export function loadYouTubeApi(): Promise<YouTubeApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    const script = document.querySelector<HTMLScriptElement>(
      `script[src="${API_SRC}"]`,
    );

    const timeout = window.setTimeout(() => {
      apiPromise = null;
      reject(
        new Error("The YouTube player did not load. Check your connection."),
      );
    }, 15_000);

    const finish = () => {
      window.clearTimeout(timeout);
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        apiPromise = null;
        reject(new Error("The YouTube player is unavailable."));
      }
    };

    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      finish();
    };

    if (script) return;

    const element = document.createElement("script");
    element.src = API_SRC;
    element.async = true;
    element.addEventListener("error", () => {
      window.clearTimeout(timeout);
      apiPromise = null;
      reject(new Error("Could not load the YouTube player."));
    });
    document.head.appendChild(element);
  });

  return apiPromise;
}

export interface YouTubeBridge {
  load(videoId: string, autoplay: boolean): void;
  play(): void;
  pause(): void;
  stop(): void;
  seek(seconds: number): void;
  setVolume(volume: number): void;
  setMuted(muted: boolean): void;
}

let bridge: YouTubeBridge | null = null;
let pendingLoad: { videoId: string; autoplay: boolean } | null = null;
let pendingVolume: number | null = null;
let pendingMuted: boolean | null = null;

export function registerYouTubeBridge(next: YouTubeBridge | null): void {
  bridge = next;
  if (!bridge) return;

  if (pendingVolume !== null) bridge.setVolume(pendingVolume);
  if (pendingMuted !== null) bridge.setMuted(pendingMuted);

  if (pendingLoad) {
    const request = pendingLoad;
    pendingLoad = null;
    bridge.load(request.videoId, request.autoplay);
  }
}

export const youtube = {
  load(videoId: string, autoplay = true): void {
    if (bridge) {
      bridge.load(videoId, autoplay);
    } else {
      pendingLoad = { videoId, autoplay };
    }
  },

  play(): void {
    bridge?.play();
  },

  pause(): void {
    bridge?.pause();
  },

  stop(): void {
    pendingLoad = null;
    bridge?.stop();
  },

  seek(seconds: number): void {
    bridge?.seek(seconds);
  },

  setVolume(volume: number): void {
    pendingVolume = volume;
    bridge?.setVolume(volume);
  },

  setMuted(muted: boolean): void {
    pendingMuted = muted;
    bridge?.setMuted(muted);
  },

  isReady(): boolean {
    return bridge !== null;
  },
};
