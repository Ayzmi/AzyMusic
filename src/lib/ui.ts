import { create } from "zustand";

export type View =
  | { name: "home" }
  | { name: "search" }
  | { name: "youtube"; query?: string }
  | { name: "library" }
  | { name: "explore" }
  | { name: "playlist"; id: number; title: string };

export type ToastKind = "success" | "error" | "info";

export interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
}

export interface PickerTrack {
  id: number;
  title: string;
}

interface UiState {
  view: View;
  setView: (view: View) => void;

  nowPlayingOpen: boolean;
  setNowPlayingOpen: (open: boolean) => void;

  queueOpen: boolean;
  setQueueOpen: (open: boolean) => void;

  pickerTrack: PickerTrack | null;
  openPicker: (track: PickerTrack) => void;
  closePicker: () => void;

  toasts: Toast[];
  toast: (message: string, kind?: ToastKind) => void;
  dismissToast: (id: number) => void;
}

let toastCounter = 0;

export const useUi = create<UiState>((set, get) => ({
  view: { name: "home" },
  setView: (view) => set({ view }),

  nowPlayingOpen: false,
  setNowPlayingOpen: (nowPlayingOpen) => set({ nowPlayingOpen }),

  queueOpen: false,
  setQueueOpen: (queueOpen) => set({ queueOpen }),

  pickerTrack: null,
  openPicker: (pickerTrack) => set({ pickerTrack }),
  closePicker: () => set({ pickerTrack: null }),

  toasts: [],
  toast: (message, kind = "info") => {
    const id = ++toastCounter;
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { id, message, kind }],
    }));
    window.setTimeout(() => get().dismissToast(id), 4500);
  },
  dismissToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));
