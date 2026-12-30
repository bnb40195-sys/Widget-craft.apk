import { useEffect, useState } from 'react';
import { audioManager } from './audioManager';
import { deleteBlobFromDb, getBlobObjectUrl, saveBlobToDb } from './indexedDbStorage';

export type AudioSourceType = 'DEVICE' | 'URL' | 'BUILTIN';
export type AudioRepeatMode = 'OFF' | 'ALL' | 'ONE';

export interface AudioTrackItem {
  id: string;
  title: string;
  artist: string;
  sourceType: AudioSourceType;
  /** Used for URL and BUILTIN tracks */
  src?: string;
  /** IndexedDB key for DEVICE audio files */
  idbKey?: string;
  mimeType?: string;
  sizeBytes?: number;
  durationSec: number;
  isFavorite: boolean;
  addedAt: number;
}

export interface AudioLibrarySnapshot {
  tracks: AudioTrackItem[];
  currentTrackId: string | null;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  volume: number;
  isMuted: boolean;
  repeat: AudioRepeatMode;
  shuffle: boolean;
}

const STORAGE_KEY = 'themat_audio_library_v1';

export const BUILTIN_AUDIO_TRACKS: AudioTrackItem[] = [
  {
    id: 'builtin_nahawand',
    title: 'مقام نهاوند هادئ',
    artist: 'مقطوعة شرقية مدمجة',
    sourceType: 'BUILTIN',
    src: 'synth://1',
    durationSec: 240,
    isFavorite: false,
    addedAt: 1,
  },
  {
    id: 'builtin_hijaz',
    title: 'مقام حجاز التأملي',
    artist: 'أنغام شرقية نقية',
    sourceType: 'BUILTIN',
    src: 'synth://2',
    durationSec: 240,
    isFavorite: false,
    addedAt: 2,
  },
  {
    id: 'builtin_rast',
    title: 'مقام راست الصباحي',
    artist: 'تأملات صوتية',
    sourceType: 'BUILTIN',
    src: 'synth://3',
    durationSec: 240,
    isFavorite: false,
    addedAt: 3,
  },
  {
    id: 'builtin_rain',
    title: 'مطر هادئ',
    artist: 'صوت طبيعي مدمج',
    sourceType: 'BUILTIN',
    src: 'synth://rain',
    durationSec: 600,
    isFavorite: false,
    addedAt: 4,
  },
  {
    id: 'builtin_ocean',
    title: 'أمواج البحر',
    artist: 'صوت طبيعي مدمج',
    sourceType: 'BUILTIN',
    src: 'synth://ocean',
    durationSec: 600,
    isFavorite: false,
    addedAt: 5,
  },
  {
    id: 'builtin_white',
    title: 'ضوضاء بيضاء للنوم',
    artist: 'تركيز واسترخاء',
    sourceType: 'BUILTIN',
    src: 'synth://white',
    durationSec: 600,
    isFavorite: false,
    addedAt: 6,
  },
  {
    id: 'builtin_wind',
    title: 'نسيم الليل',
    artist: 'صوت طبيعي مدمج',
    sourceType: 'BUILTIN',
    src: 'synth://wind',
    durationSec: 600,
    isFavorite: false,
    addedAt: 7,
  },
  {
    id: 'builtin_fan',
    title: 'صوت المروحة',
    artist: 'تركيز واسترخاء',
    sourceType: 'BUILTIN',
    src: 'synth://fan',
    durationSec: 600,
    isFavorite: false,
    addedAt: 8,
  },
  {
    id: 'builtin_fire',
    title: 'نار دافئة',
    artist: 'صوت طبيعي مدمج',
    sourceType: 'BUILTIN',
    src: 'synth://fire',
    durationSec: 600,
    isFavorite: false,
    addedAt: 9,
  },
];

interface PersistedState {
  tracks: AudioTrackItem[];
  currentTrackId: string | null;
  volume: number;
  isMuted: boolean;
  repeat: AudioRepeatMode;
  shuffle: boolean;
}

function loadPersisted(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const savedTracks = Array.isArray(parsed.tracks) ? parsed.tracks : [];
      const savedById = new Map(savedTracks.map((t) => [t.id, t]));
      // Keep user DEVICE/URL tracks and merge updated BUILTIN metadata while preserving favorite status
      const userTracks = savedTracks.filter((t) => t.sourceType !== 'BUILTIN');
      const builtins = BUILTIN_AUDIO_TRACKS.map((b) => ({
        ...b,
        isFavorite: savedById.get(b.id)?.isFavorite ?? b.isFavorite,
      }));
      const tracks = [...userTracks, ...builtins];
      return {
        tracks,
        currentTrackId: parsed.currentTrackId && tracks.some((t) => t.id === parsed.currentTrackId)
          ? parsed.currentTrackId
          : tracks[0]?.id ?? null,
        volume: typeof parsed.volume === 'number' ? Math.max(0, Math.min(1, parsed.volume)) : 0.85,
        isMuted: Boolean(parsed.isMuted),
        repeat: parsed.repeat === 'ALL' || parsed.repeat === 'ONE' ? parsed.repeat : 'ALL',
        shuffle: Boolean(parsed.shuffle),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    tracks: [...BUILTIN_AUDIO_TRACKS],
    currentTrackId: BUILTIN_AUDIO_TRACKS[0].id,
    volume: 0.85,
    isMuted: false,
    repeat: 'ALL',
    shuffle: false,
  };
}

function probeAudioDuration(fileOrUrl: File | string): Promise<number> {
  return new Promise((resolve) => {
    const audio = document.createElement('audio');
    let objUrl: string | null = null;
    audio.preload = 'metadata';

    const finish = (sec: number) => {
      if (objUrl) {
        try {
          URL.revokeObjectURL(objUrl);
        } catch {
          // ignore
        }
      }
      audio.src = '';
      resolve(Number.isFinite(sec) && sec > 0 ? Math.round(sec) : 0);
    };

    const timer = window.setTimeout(() => finish(0), 2500);
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer);
      finish(audio.duration);
    };
    audio.onerror = () => {
      window.clearTimeout(timer);
      finish(0);
    };

    if (typeof fileOrUrl === 'string') {
      audio.src = fileOrUrl;
    } else {
      objUrl = URL.createObjectURL(fileOrUrl);
      audio.src = objUrl;
    }
  });
}

function cleanFileTitle(name: string): string {
  return name.replace(/\.(mp3|wav|m4a|ogg|flac|aac|opus|webm|wma)$/i, '').trim() || name;
}

class AudioLibraryStore {
  private tracks: AudioTrackItem[] = [];
  private currentTrackId: string | null = null;
  private activeObjectUrlByTrackId = new Map<string, string>();
  private activeSourceUrl: string | null = null;
  private repeat: AudioRepeatMode = 'ALL';
  private shuffle = false;
  private currentTime = 0;
  private duration = 0;
  private isPlaying = false;
  private listeners = new Set<(snap: AudioLibrarySnapshot) => void>();

  constructor() {
    const initial = loadPersisted();
    this.tracks = initial.tracks;
    this.currentTrackId = initial.currentTrackId;
    this.repeat = initial.repeat;
    this.shuffle = initial.shuffle;
    audioManager.setVolume(initial.volume);
    audioManager.setMuted(initial.isMuted);

    audioManager.subscribeProgress((time, dur, playing, source) => {
      const matchesCurrent = Boolean(source && this.activeSourceUrl && source === this.activeSourceUrl);
      if (matchesCurrent) {
        this.currentTime = time;
        this.duration = dur > 0 ? dur : this.getCurrentTrack()?.durationSec ?? 0;
        this.isPlaying = playing;
      } else {
        this.isPlaying = false;
      }
      this.emit();
    });

    audioManager.subscribeEnded((endedSource) => {
      if (!this.activeSourceUrl || endedSource !== this.activeSourceUrl) return;
      if (this.repeat === 'ONE') {
        const current = this.getCurrentTrack();
        if (current) void this.playTrack(current.id);
        return;
      }
      if (this.repeat === 'ALL' || this.shuffle) {
        void this.playNext();
      } else {
        this.isPlaying = false;
        this.currentTime = 0;
        this.emit();
      }
    });
  }

  private persist() {
    try {
      const payload: PersistedState = {
        tracks: this.tracks,
        currentTrackId: this.currentTrackId,
        volume: audioManager.getVolume(),
        isMuted: audioManager.isMuted(),
        repeat: this.repeat,
        shuffle: this.shuffle,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota errors
    }
  }

  getSnapshot(): AudioLibrarySnapshot {
    const current = this.getCurrentTrack();
    return {
      tracks: this.tracks,
      currentTrackId: this.currentTrackId,
      currentTime: this.currentTime,
      duration: this.duration > 0 ? this.duration : current?.durationSec ?? 0,
      isPlaying: this.isPlaying,
      volume: audioManager.getVolume(),
      isMuted: audioManager.isMuted(),
      repeat: this.repeat,
      shuffle: this.shuffle,
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((cb) => cb(snap));
  }

  subscribe(listener: (snap: AudioLibrarySnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getCurrentTrack(): AudioTrackItem | null {
    return this.tracks.find((t) => t.id === this.currentTrackId) ?? this.tracks[0] ?? null;
  }

  private async resolvePlayableUrl(track: AudioTrackItem): Promise<string | null> {
    if (track.sourceType === 'BUILTIN' || track.sourceType === 'URL') {
      return track.src || null;
    }
    if (track.sourceType === 'DEVICE' && track.idbKey) {
      const cached = this.activeObjectUrlByTrackId.get(track.id);
      if (cached) return cached;
      try {
        const freshUrl = await getBlobObjectUrl(track.idbKey);
        if (freshUrl) {
          this.activeObjectUrlByTrackId.set(track.id, freshUrl);
          return freshUrl;
        }
      } catch {
        return null;
      }
    }
    return null;
  }

  async playTrack(trackId: string): Promise<boolean> {
    const track = this.tracks.find((t) => t.id === trackId);
    if (!track) return false;

    const url = await this.resolvePlayableUrl(track);
    if (!url) return false;

    this.currentTrackId = track.id;
    this.activeSourceUrl = url;
    this.currentTime = 0;
    this.duration = track.durationSec || 0;
    this.persist();
    audioManager.play(url, this.repeat === 'ONE');
    this.emit();
    return true;
  }

  async togglePlayPause(trackId?: string): Promise<void> {
    const targetId = trackId ?? this.currentTrackId ?? this.tracks[0]?.id;
    if (!targetId) return;

    const activeSrc = audioManager.getCurrentSource();
    if (targetId === this.currentTrackId && activeSrc && activeSrc === this.activeSourceUrl) {
      if (audioManager.getIsPlaying()) {
        audioManager.pause();
      } else {
        audioManager.resume();
      }
      return;
    }
    await this.playTrack(targetId);
  }

  async playNext(): Promise<void> {
    if (this.tracks.length === 0) return;
    if (this.shuffle && this.tracks.length > 1) {
      const candidates = this.tracks.filter((t) => t.id !== this.currentTrackId);
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      await this.playTrack(next.id);
      return;
    }
    const idx = Math.max(0, this.tracks.findIndex((t) => t.id === this.currentTrackId));
    const nextIdx = (idx + 1) % this.tracks.length;
    await this.playTrack(this.tracks[nextIdx].id);
  }

  async playPrev(): Promise<void> {
    if (this.tracks.length === 0) return;
    if (this.currentTime > 4) {
      this.seekTo(0);
      return;
    }
    const idx = Math.max(0, this.tracks.findIndex((t) => t.id === this.currentTrackId));
    const prevIdx = (idx - 1 + this.tracks.length) % this.tracks.length;
    await this.playTrack(this.tracks[prevIdx].id);
  }

  seekTo(seconds: number) {
    if (this.activeSourceUrl && audioManager.getCurrentSource() === this.activeSourceUrl) {
      audioManager.seek(seconds);
    } else {
      this.currentTime = Math.max(0, Math.min(this.duration || 0, seconds));
      this.emit();
    }
  }

  setVolume(val: number) {
    audioManager.setVolume(val);
    if (val > 0 && audioManager.isMuted()) {
      audioManager.setMuted(false);
    }
    this.persist();
    this.emit();
  }

  toggleMute() {
    audioManager.setMuted(!audioManager.isMuted());
    this.persist();
    this.emit();
  }

  cycleRepeat() {
    this.repeat = this.repeat === 'OFF' ? 'ALL' : this.repeat === 'ALL' ? 'ONE' : 'OFF';
    this.persist();
    this.emit();
  }

  toggleShuffle() {
    this.shuffle = !this.shuffle;
    this.persist();
    this.emit();
  }

  async addDeviceFiles(files: FileList | File[]): Promise<number> {
    const list = Array.from(files);
    const added: AudioTrackItem[] = [];

    for (const file of list) {
      const id = `dev_${crypto.randomUUID()}`;
      const idbKey = `audio_${id}`;
      const objUrl = URL.createObjectURL(file);
      let durationSec = 0;

      try {
        await saveBlobToDb(idbKey, file);
      } catch {
        // If IndexedDB quota fails, keep object URL playable for current session
      }
      durationSec = await probeAudioDuration(file);
      this.activeObjectUrlByTrackId.set(id, objUrl);

      added.push({
        id,
        title: cleanFileTitle(file.name),
        artist: 'ملف من الهاتف',
        sourceType: 'DEVICE',
        idbKey,
        mimeType: file.type || 'audio/mpeg',
        sizeBytes: file.size,
        durationSec,
        isFavorite: false,
        addedAt: Date.now(),
      });
    }

    if (added.length > 0) {
      this.tracks = [...added, ...this.tracks];
      this.currentTrackId = added[0].id;
      this.persist();
      this.emit();
      await this.playTrack(added[0].id);
    }
    return added.length;
  }

  async addUrlTrack(rawUrl: string, title?: string, artist?: string): Promise<AudioTrackItem | null> {
    const url = rawUrl.trim();
    if (!/^https?:\/\//i.test(url)) return null;

    let defaultTitle = 'رابط صوتي خارجي';
    try {
      const u = new URL(url);
      const last = u.pathname.split('/').filter(Boolean).pop();
      defaultTitle = last ? cleanFileTitle(decodeURIComponent(last)) : u.hostname.replace(/^www\./, '');
    } catch {
      // keep default
    }

    const durationSec = await probeAudioDuration(url);
    const item: AudioTrackItem = {
      id: `url_${crypto.randomUUID()}`,
      title: (title || '').trim() || defaultTitle,
      artist: (artist || '').trim() || 'رابط خارجي',
      sourceType: 'URL',
      src: url,
      durationSec,
      isFavorite: false,
      addedAt: Date.now(),
    };

    this.tracks = [item, ...this.tracks];
    this.persist();
    this.emit();
    await this.playTrack(item.id);
    return item;
  }

  toggleFavorite(trackId: string) {
    this.tracks = this.tracks.map((t) =>
      t.id === trackId ? { ...t, isFavorite: !t.isFavorite } : t
    );
    this.persist();
    this.emit();
  }

  async deleteTrack(trackId: string) {
    const target = this.tracks.find((t) => t.id === trackId);
    if (!target || target.sourceType === 'BUILTIN') return;

    if (this.currentTrackId === trackId) {
      audioManager.stop();
      this.activeSourceUrl = null;
      this.isPlaying = false;
      this.currentTime = 0;
    }

    const objUrl = this.activeObjectUrlByTrackId.get(trackId);
    if (objUrl) {
      try {
        URL.revokeObjectURL(objUrl);
      } catch {
        // ignore
      }
      this.activeObjectUrlByTrackId.delete(trackId);
    }

    if (target.idbKey) {
      try {
        await deleteBlobFromDb(target.idbKey);
      } catch {
        // ignore
      }
    }

    this.tracks = this.tracks.filter((t) => t.id !== trackId);
    if (this.currentTrackId === trackId) {
      this.currentTrackId = this.tracks[0]?.id ?? null;
    }
    this.persist();
    this.emit();
  }
}

export const audioLibrary = new AudioLibraryStore();

export function useAudioLibrary(): AudioLibrarySnapshot {
  const [snap, setSnap] = useState<AudioLibrarySnapshot>(() => audioLibrary.getSnapshot());
  useEffect(() => audioLibrary.subscribe(setSnap), []);
  return snap;
}

export function formatAudioTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function getAudioSourceBadge(sourceType: AudioSourceType): string {
  switch (sourceType) {
    case 'DEVICE':
      return 'ملف هاتف';
    case 'URL':
      return 'رابط خارجي';
    case 'BUILTIN':
      return 'صوت مدمج';
  }
}
