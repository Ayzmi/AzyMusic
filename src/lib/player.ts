import { create } from "zustand";
import type { PlayableTrack } from "./types";
import { youtube } from "./youtube";

export type RepeatMode = "off" | "all" | "one";

const VOLUME_KEY = "azymusic.volume";

const initialVolume = (() => {
  const raw = window.localStorage.getItem(VOLUME_KEY);
  const value = raw ? Number(raw) : 0.75;
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0.75;
})();

let audio: HTMLAudioElement | null = null;

function player(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio();
    audio.preload = "auto";
    audio.volume = initialVolume;
  }
  return audio;
}

interface PlayerState {
  queue: PlayableTrack[];
  index: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  loading: boolean;
  error: string | null;

  playTracks: (tracks: PlayableTrack[], start?: number) => void;
  togglePlay: () => void;
  next: (auto?: boolean) => void;
  prev: () => void;
  seek: (time: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  jumpTo: (index: number) => void;
  clearQueue: () => void;
  clearError: () => void;
}

export const usePlayer = create<PlayerState>((set, get) => {
  const loadCurrent = (autoplay: boolean) => {
    const { queue, index } = get();
    const track = queue[index];
    if (!track) return;

    if (track.source === "youtube") {
      const el = player();
      el.pause();
      el.removeAttribute("src");
      el.load();
      set({
        currentTime: 0,
        duration: track.duration || 0,
        loading: autoplay,
        error: null,
      });
      youtube.load(track.streamUrl, autoplay);
      return;
    }

    youtube.stop();
    const el = player();
    el.src = track.streamUrl;
    el.load();
    set({
      currentTime: 0,
      duration: track.duration || 0,
      loading: autoplay,
      error: null,
    });

    if (autoplay) {
      el.play().catch(() => {
        set({
          isPlaying: false,
          loading: false,
          error: "Could not play this track. Check your internet connection.",
        });
      });
    }
  };

  return {
    queue: [],
    index: -1,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: initialVolume,
    muted: false,
    shuffle: false,
    repeat: "off",
    loading: false,
    error: null,

    playTracks: (tracks, start = 0) => {
      if (tracks.length === 0) return;
      const safeStart = Math.max(0, Math.min(start, tracks.length - 1));

      let queue = [...tracks];
      let index = safeStart;

      if (get().shuffle) {
        const first = queue[safeStart];
        const rest = queue.filter((_, i) => i !== safeStart);
        for (let i = rest.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [rest[i], rest[j]] = [rest[j], rest[i]];
        }
        queue = [first, ...rest];
        index = 0;
      }

      set({ queue, index });
      loadCurrent(true);
    },

    togglePlay: () => {
      const { isPlaying, queue, index } = get();
      if (queue.length === 0 || index < 0) return;
      const track = queue[index];

      if (track.source === "youtube") {
        if (isPlaying) {
          youtube.pause();
          set({ isPlaying: false });
        } else {
          youtube.play();
          set({ isPlaying: true, loading: true });
        }
        return;
      }

      const el = player();

      if (isPlaying) {
        el.pause();
        set({ isPlaying: false });
        return;
      }

      if (el.ended) el.currentTime = 0;
      el.play().catch(() => {
        set({
          isPlaying: false,
          loading: false,
          error: "Could not play this track. Check your internet connection.",
        });
      });
    },

    next: (auto = false) => {
      const { queue, index, shuffle, repeat, isPlaying } = get();
      if (queue.length === 0) return;

      if (auto && repeat === "one") {
        const track = queue[index];
        if (track?.source === "youtube") {
          loadCurrent(true);
          return;
        }
        const el = player();
        el.currentTime = 0;
        void el.play();
        return;
      }

      if (auto && repeat === "off" && !shuffle && index >= queue.length - 1) {
        set({ isPlaying: false });
        return;
      }

      let nextIndex = index;
      if (shuffle && queue.length > 1) {
        do {
          nextIndex = Math.floor(Math.random() * queue.length);
        } while (nextIndex === index);
      } else {
        nextIndex = (index + 1) % queue.length;
      }

      set({ index: nextIndex });
      loadCurrent(auto || isPlaying);
    },

    prev: () => {
      const { queue, index, currentTime } = get();
      if (queue.length === 0) return;
      const track = queue[index];

      if (track?.source === "youtube") {
        if (currentTime > 3) {
          youtube.seek(0);
          set({ currentTime: 0 });
          return;
        }
      } else {
        const el = player();
        if (el.currentTime > 3) {
          el.currentTime = 0;
          set({ currentTime: 0 });
          return;
        }
      }

      const prevIndex = (index - 1 + queue.length) % queue.length;
      set({ index: prevIndex });
      loadCurrent(true);
    },

    seek: (time) => {
      const { duration, queue, index } = get();
      if (!Number.isFinite(time)) return;
      const target = Math.min(Math.max(time, 0), duration || 0);
      const track = queue[index];

      if (track?.source === "youtube") {
        youtube.seek(target);
        set({ currentTime: target });
        return;
      }

      player().currentTime = target;
      set({ currentTime: target });
    },

    setVolume: (volume) => {
      const value = Math.min(1, Math.max(0, volume));
      const el = player();
      el.volume = value;
      el.muted = false;
      youtube.setVolume(value);
      youtube.setMuted(false);
      window.localStorage.setItem(VOLUME_KEY, String(value));
      set({ volume: value, muted: false });
    },

    toggleMute: () => {
      const muted = !get().muted;
      const el = player();
      el.muted = muted;
      youtube.setMuted(muted);
      set({ muted });
    },

    toggleShuffle: () => set((state) => ({ shuffle: !state.shuffle })),

    cycleRepeat: () =>
      set((state) => ({
        repeat:
          state.repeat === "off"
            ? "all"
            : state.repeat === "all"
              ? "one"
              : "off",
      })),

    jumpTo: (index) => {
      const { queue } = get();
      if (index < 0 || index >= queue.length) return;
      set({ index });
      loadCurrent(true);
    },

    clearQueue: () => {
      youtube.stop();
      const el = player();
      el.pause();
      el.removeAttribute("src");
      el.load();
      set({
        queue: [],
        index: -1,
        isPlaying: false,
        currentTime: 0,
        duration: 0,
        loading: false,
      });
    },

    clearError: () => set({ error: null }),
  };
});

const el = player();

el.addEventListener("timeupdate", () => {
  usePlayer.setState({ currentTime: el.currentTime });
});

el.addEventListener("loadedmetadata", () => {
  const duration = Number.isFinite(el.duration)
    ? el.duration
    : usePlayer.getState().duration;
  usePlayer.setState({ duration, loading: false });
});

el.addEventListener("durationchange", () => {
  if (Number.isFinite(el.duration) && el.duration > 0) {
    usePlayer.setState({ duration: el.duration });
  }
});

el.addEventListener("play", () => usePlayer.setState({ isPlaying: true }));

el.addEventListener("playing", () =>
  usePlayer.setState({ isPlaying: true, loading: false, error: null }),
);

el.addEventListener("pause", () => usePlayer.setState({ isPlaying: false }));

el.addEventListener("waiting", () => usePlayer.setState({ loading: true }));

el.addEventListener("canplay", () => usePlayer.setState({ loading: false }));

el.addEventListener("ended", () => usePlayer.getState().next(true));

el.addEventListener("error", () => {
  if (!el.getAttribute("src")) return;
  usePlayer.setState({
    isPlaying: false,
    loading: false,
    error: "Could not play this track. Try another one or check your connection.",
  });
});
