export interface Track {
  id: number;
  path: string;
  title: string;
  artist: string;
  album: string;
  genre: string | null;
  year: number | null;
  trackNo: number | null;
  duration: number;
  artworkPath: string | null;
  addedAt: number;
}

export interface Playlist {
  id: number;
  name: string;
  createdAt: number;
  trackCount: number;
}

export interface ScanResult {
  added: number;
  skipped: number;
  total: number;
}

export interface AudiusTrack {
  id: string;
  title: string;
  artist: string;
  artwork: string | null;
  duration: number;
  genre: string | null;
  permalink: string | null;
  playCount: number;
  streamUrl: string;
}

export interface PreviewTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  artwork: string | null;
  previewUrl: string;
  storeUrl: string;
  store: string;
  genre: string | null;
}

export interface YouTubeTrack {
  id: string;
  title: string;
  artist: string;
  artwork: string | null;
  duration: number;
  externalUrl: string;
}

export interface LyricLine {
  time: number;
  text: string;
}

export interface Lyrics {
  synced: boolean;
  lines: LyricLine[];
  plain: string | null;
}

export type SourceKind = "local" | "audius" | "preview" | "youtube";

export interface PlayableTrack {
  key: string;
  source: SourceKind;
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  artwork: string | null;
  streamUrl: string;
  externalUrl?: string;
  store?: string;
  lyricsTitle?: string;
  lyricsArtist?: string;
}
