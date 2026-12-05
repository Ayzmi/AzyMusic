import { open } from "@tauri-apps/plugin-dialog";
import { create } from "zustand";
import { api } from "./api";
import { pluralize } from "./format";
import type { Playlist, Track } from "./types";
import { useUi } from "./ui";

interface ScanProgress {
  scanned: number;
  total: number;
  added: number;
}

interface LibraryState {
  tracks: Track[];
  playlists: Playlist[];
  loaded: boolean;
  loading: boolean;
  scanning: boolean;
  scanProgress: ScanProgress | null;
  dataVersion: number;

  load: () => Promise<void>;
  refreshPlaylists: () => Promise<void>;
  scan: (folder?: string) => Promise<void>;
  setScanProgress: (progress: ScanProgress | null) => void;

  createPlaylist: (name: string) => Promise<Playlist | null>;
  deletePlaylist: (id: number) => Promise<void>;
  addToPlaylist: (playlistId: number, trackId: number) => Promise<boolean>;
  removeFromPlaylist: (playlistId: number, trackId: number) => Promise<void>;
}

export const useLibrary = create<LibraryState>((set, get) => ({
  tracks: [],
  playlists: [],
  loaded: false,
  loading: false,
  scanning: false,
  scanProgress: null,
  dataVersion: 0,

  load: async () => {
    if (get().loading) return;
    set({ loading: true });
    try {
      const [tracks, playlists] = await Promise.all([
        api.getTracks(),
        api.listPlaylists(),
      ]);
      set({ tracks, playlists, loaded: true });
    } catch (error) {
      useUi.getState().toast(`Failed to load library: ${String(error)}`, "error");
    } finally {
      set({ loading: false });
    }
  },

  refreshPlaylists: async () => {
    try {
      const playlists = await api.listPlaylists();
      set({ playlists });
    } catch (error) {
      useUi.getState().toast(`Failed to load playlists: ${String(error)}`, "error");
    }
  },

  scan: async (folder) => {
    if (get().scanning) return;

    let target = folder;
    if (!target) {
      const selected = await open({
        directory: true,
        multiple: false,
        title: "Choose music folder",
      });
      if (typeof selected !== "string") return;
      target = selected;
    }

    set({ scanning: true, scanProgress: { scanned: 0, total: 0, added: 0 } });
    try {
      const result = await api.scanFolder(target);
      const [tracks, playlists] = await Promise.all([
        api.getTracks(),
        api.listPlaylists(),
      ]);
      set({ tracks, playlists, dataVersion: get().dataVersion + 1 });

      if (result.total === 0) {
        useUi
          .getState()
          .toast("No audio files found in that folder.", "info");
      } else if (result.added === 0) {
        useUi
          .getState()
          .toast("All tracks in that folder are already in your library.", "info");
      } else {
        useUi
          .getState()
          .toast(
            `${pluralize(result.added, "new track")} added to your library.`,
            "success",
          );
      }
    } catch (error) {
      useUi.getState().toast(`Failed to scan folder: ${String(error)}`, "error");
    } finally {
      set({ scanning: false, scanProgress: null });
    }
  },

  setScanProgress: (scanProgress) => set({ scanProgress }),

  createPlaylist: async (name) => {
    try {
      const playlist = await api.createPlaylist(name);
      await get().refreshPlaylists();
      useUi.getState().toast(`Playlist "${playlist.name}" created.`, "success");
      return playlist;
    } catch (error) {
      useUi.getState().toast(`Failed to create playlist: ${String(error)}`, "error");
      return null;
    }
  },

  deletePlaylist: async (id) => {
    try {
      await api.deletePlaylist(id);
      await get().refreshPlaylists();
      set({ dataVersion: get().dataVersion + 1 });
      useUi.getState().toast("Playlist deleted.", "success");
    } catch (error) {
      useUi.getState().toast(`Failed to delete playlist: ${String(error)}`, "error");
    }
  },

  addToPlaylist: async (playlistId, trackId) => {
    try {
      await api.addToPlaylist(playlistId, trackId);
      await get().refreshPlaylists();
      set({ dataVersion: get().dataVersion + 1 });
      useUi.getState().toast("Track added to playlist.", "success");
      return true;
    } catch (error) {
      useUi
        .getState()
        .toast(`Failed to add track: ${String(error)}`, "error");
      return false;
    }
  },

  removeFromPlaylist: async (playlistId, trackId) => {
    try {
      await api.removeFromPlaylist(playlistId, trackId);
      await get().refreshPlaylists();
      set({ dataVersion: get().dataVersion + 1 });
      useUi.getState().toast("Track removed from playlist.", "info");
    } catch (error) {
      useUi.getState().toast(`Failed to remove track: ${String(error)}`, "error");
    }
  },
}));
