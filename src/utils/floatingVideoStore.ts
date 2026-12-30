import { useEffect, useState } from 'react';

export type FloatingPlayerMode = 'CLOSED' | 'FLOATING' | 'BACKGROUND';
export type FloatingCornerPreset = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
export type VideoPlatformId = 'youtube' | 'facebook' | 'tiktok' | 'telegram' | 'whatsapp' | 'snapchat' | 'direct' | 'web';

export interface VideoPlatformInfo {
  id: VideoPlatformId;
  labelAr: string;
  color: string;
  supportsOfflineAfterSave: boolean;
}

export interface FloatingPlayerPrefs {
  backgroundEnabled: boolean;
  autoFloatOnSwitch: boolean;
  windowWidth: number;
  windowOpacity: number;
  corner: FloatingCornerPreset;
  preferOfflineOnly: boolean;
  mediaSessionEnabled: boolean;
}

export interface FloatingVideoItem {
  id: string;
  title: string;
  src: string;
  originalUrl?: string;
  thumbnailUrl?: string | null;
  sourceKind: 'URL' | 'DEVICE' | 'DOWNLOAD';
  platform?: VideoPlatformId;
  blobKey?: string | null;
  useProxy?: boolean;
  addedAt: number;
}

export interface FloatingVideoSnapshot {
  activeVideo: FloatingVideoItem | null;
  mode: FloatingPlayerMode;
  savedVideos: FloatingVideoItem[];
  prefs: FloatingPlayerPrefs;
  pipTriggerNonce: number;
}

const SAVED_VIDEOS_KEY = 'themat_floating_videos_v1';
const PREFS_KEY = 'themat_floating_prefs_v1';

const DEFAULT_PREFS: FloatingPlayerPrefs = {
  backgroundEnabled: true,
  autoFloatOnSwitch: true,
  windowWidth: 320,
  windowOpacity: 98,
  corner: 'top-left',
  preferOfflineOnly: false,
  mediaSessionEnabled: true,
};

export const SUPPORTED_PLATFORMS: VideoPlatformInfo[] = [
  { id: 'youtube', labelAr: 'يوتيوب', color: '#EF4444', supportsOfflineAfterSave: true },
  { id: 'facebook', labelAr: 'فيسبوك', color: '#2563EB', supportsOfflineAfterSave: true },
  { id: 'tiktok', labelAr: 'تيك توك', color: '#E2E8F0', supportsOfflineAfterSave: true },
  { id: 'telegram', labelAr: 'تيليجرام', color: '#38BDF8', supportsOfflineAfterSave: true },
  { id: 'whatsapp', labelAr: 'واتساب', color: '#22C55E', supportsOfflineAfterSave: true },
  { id: 'snapchat', labelAr: 'سناب شات', color: '#FACC15', supportsOfflineAfterSave: true },
];

export function detectVideoPlatform(rawUrl: string): VideoPlatformInfo {
  const s = (rawUrl || '').toLowerCase();
  if (/youtube\.com|youtu\.be/.test(s)) return SUPPORTED_PLATFORMS[0];
  if (/facebook\.com|fb\.watch|fb\.com/.test(s)) return SUPPORTED_PLATFORMS[1];
  if (/tiktok\.com|vm\.tiktok/.test(s)) return SUPPORTED_PLATFORMS[2];
  if (/t\.me|telegram\.org|telegram\.me/.test(s)) return SUPPORTED_PLATFORMS[3];
  if (/whatsapp\.com|wa\.me|whatsapp\.net/.test(s)) return SUPPORTED_PLATFORMS[4];
  if (/snapchat\.com|snap\.com/.test(s)) return SUPPORTED_PLATFORMS[5];
  if (/\.(mp4|webm|mov|m4v|mkv|ogg|avi)(\?|#|$)/i.test(s)) {
    return { id: 'direct', labelAr: 'رابط مباشر', color: '#A855F7', supportsOfflineAfterSave: true };
  }
  return { id: 'web', labelAr: 'موقع ويب', color: '#94A3B8', supportsOfflineAfterSave: true };
}

function isSafeMediaUrl(url: string): boolean {
  const s = url.trim().toLowerCase();
  return s.startsWith('https://') || s.startsWith('http://') || s.startsWith('blob:') || s.startsWith('/api/media-proxy?');
}

function loadSavedVideos(): FloatingVideoItem[] {
  try {
    const raw = localStorage.getItem(SAVED_VIDEOS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.id === 'string' && typeof x.src === 'string' && x.sourceKind !== 'DEVICE' && isSafeMediaUrl(x.src))
      .slice(0, 24);
  } catch {
    return [];
  }
}

function loadPrefs(): FloatingPlayerPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<FloatingPlayerPrefs>;
    return {
      backgroundEnabled: typeof parsed.backgroundEnabled === 'boolean' ? parsed.backgroundEnabled : DEFAULT_PREFS.backgroundEnabled,
      autoFloatOnSwitch: typeof parsed.autoFloatOnSwitch === 'boolean' ? parsed.autoFloatOnSwitch : DEFAULT_PREFS.autoFloatOnSwitch,
      windowWidth: typeof parsed.windowWidth === 'number' ? Math.max(220, Math.min(480, parsed.windowWidth)) : DEFAULT_PREFS.windowWidth,
      windowOpacity: typeof parsed.windowOpacity === 'number' ? Math.max(55, Math.min(100, parsed.windowOpacity)) : DEFAULT_PREFS.windowOpacity,
      corner:
        parsed.corner === 'top-right' ||
        parsed.corner === 'top-left' ||
        parsed.corner === 'bottom-right' ||
        parsed.corner === 'bottom-left'
          ? parsed.corner
          : DEFAULT_PREFS.corner,
      preferOfflineOnly: typeof parsed.preferOfflineOnly === 'boolean' ? parsed.preferOfflineOnly : DEFAULT_PREFS.preferOfflineOnly,
      mediaSessionEnabled: typeof parsed.mediaSessionEnabled === 'boolean' ? parsed.mediaSessionEnabled : DEFAULT_PREFS.mediaSessionEnabled,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function persistSavedVideos(items: FloatingVideoItem[]) {
  try {
    const persistable = items.filter((i) => i.sourceKind === 'URL' && !i.src.startsWith('blob:')).slice(0, 24);
    localStorage.setItem(SAVED_VIDEOS_KEY, JSON.stringify(persistable));
  } catch {
    // ignore storage quota errors
  }
}

function persistPrefs(prefs: FloatingPlayerPrefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

class FloatingVideoStore {
  private activeVideo: FloatingVideoItem | null = null;
  private mode: FloatingPlayerMode = 'CLOSED';
  private savedVideos: FloatingVideoItem[] = loadSavedVideos();
  private prefs: FloatingPlayerPrefs = loadPrefs();
  private pipTriggerNonce = 0;
  private listeners = new Set<(snap: FloatingVideoSnapshot) => void>();

  getSnapshot(): FloatingVideoSnapshot {
    return {
      activeVideo: this.activeVideo,
      mode: this.mode,
      savedVideos: this.savedVideos,
      prefs: this.prefs,
      pipTriggerNonce: this.pipTriggerNonce,
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((cb) => cb(snap));
  }

  subscribe(listener: (snap: FloatingVideoSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  updatePrefs(partial: Partial<FloatingPlayerPrefs>) {
    this.prefs = { ...this.prefs, ...partial };
    persistPrefs(this.prefs);
    this.emit();
  }

  triggerSystemPiP() {
    this.pipTriggerNonce += 1;
    this.emit();
  }

  openFloating(item: FloatingVideoItem) {
    if (!isSafeMediaUrl(item.src)) return;
    this.activeVideo = item;
    this.mode = 'FLOATING';
    if (item.sourceKind === 'URL' && !item.src.startsWith('blob:')) {
      this.addSavedVideo(item, false);
    }
    this.emit();
  }

  openBackground(item: FloatingVideoItem) {
    if (!isSafeMediaUrl(item.src)) return;
    this.activeVideo = item;
    this.mode = this.prefs.backgroundEnabled ? 'BACKGROUND' : 'FLOATING';
    if (item.sourceKind === 'URL' && !item.src.startsWith('blob:')) {
      this.addSavedVideo(item, false);
    }
    this.emit();
  }

  setMode(mode: FloatingPlayerMode) {
    if (!this.activeVideo && mode !== 'CLOSED') return;
    this.mode = mode;
    this.emit();
  }

  close() {
    this.activeVideo = null;
    this.mode = 'CLOSED';
    this.emit();
  }

  addSavedVideo(item: FloatingVideoItem, shouldEmit = true) {
    if (item.sourceKind !== 'URL' || !isSafeMediaUrl(item.src)) return;
    const dedup = this.savedVideos.filter(
      (v) => v.src !== item.src && (!item.originalUrl || v.originalUrl !== item.originalUrl)
    );
    this.savedVideos = [item, ...dedup].slice(0, 24);
    persistSavedVideos(this.savedVideos);
    if (shouldEmit) this.emit();
  }

  removeSavedVideo(id: string) {
    this.savedVideos = this.savedVideos.filter((v) => v.id !== id);
    persistSavedVideos(this.savedVideos);
    if (this.activeVideo?.id === id) {
      this.activeVideo = null;
      this.mode = 'CLOSED';
    }
    this.emit();
  }
}

export const floatingVideoStore = new FloatingVideoStore();

export function useFloatingVideo(): FloatingVideoSnapshot {
  const [snap, setSnap] = useState<FloatingVideoSnapshot>(() => floatingVideoStore.getSnapshot());
  useEffect(() => floatingVideoStore.subscribe(setSnap), []);
  return snap;
}
