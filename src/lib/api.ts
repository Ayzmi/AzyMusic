import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import type {
  AudiusTrack,
  Lyrics,
  Playlist,
  PlayableTrack,
  ScanResult,
  Track,
} from "./types";

export const api = {
  getTracks: () => invoke<Track[]>("get_tracks"),
  scanFolder: (folder: string) => invoke<ScanResult>("scan_folder", { folder }),

  listPlaylists: () => invoke<Playlist[]>("list_playlists"),
  createPlaylist: (name: string) => invoke<Playlist>("create_playlist", { name }),
  renamePlaylist: (id: number, name: string) =>
    invoke<void>("rename_playlist", { id, name }),
  deletePlaylist: (id: number) => invoke<void>("delete_playlist", { id }),
  playlistTracks: (id: number) => invoke<Track[]>("playlist_tracks", { id }),
  addToPlaylist: (playlistId: number, trackId: number) =>
    invoke<void>("add_to_playlist", { playlistId, trackId }),
  removeFromPlaylist: (playlistId: number, trackId: number) =>
    invoke<void>("remove_from_playlist", { playlistId, trackId }),

  audiusTrending: () => invoke<AudiusTrack[]>("audius_trending"),
  audiusSearch: (query: string) =>
    invoke<AudiusTrack[]>("audius_search", { query }),

  fetchLyrics: (
    trackName: string,
    artistName: string,
    albumName: string,
    duration: number,
  ) =>
    invoke<Lyrics | null>("fetch_lyrics", {
      trackName,
      artistName,
      albumName,
      duration,
    }),

  toLocalPlayable(track: Track): PlayableTrack {
    return {
      key: `local:${track.id}`,
      source: "local",
      id: String(track.id),
      title: track.title,
      artist: track.artist,
      album: track.album,
      duration: track.duration,
      artwork: track.artworkPath ? convertFileSrc(track.artworkPath) : null,
      streamUrl: convertFileSrc(track.path),
    };
  },

  toAudiusPlayable(track: AudiusTrack): PlayableTrack {
    return {
      key: `audius:${track.id}`,
      source: "audius",
      id: track.id,
      title: track.title,
      artist: track.artist,
      album: track.genre ?? "Audius",
      duration: track.duration,
      artwork: track.artwork,
      streamUrl: track.streamUrl,
    };
  },
};
