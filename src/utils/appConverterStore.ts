import { useEffect, useState } from 'react';

export interface ConvertedAppConfig {
  id: string;
  name: string;
  url: string;
  color: string;
  shortcutId?: string | null;
  dualShortcutId?: string | null;
  dualLabel: string;
  backgroundEnabled: boolean;
  popupEnabled: boolean;
  overlayEnabled: boolean;
  dualEnabled: boolean;
  updatedAt: number;
}

export interface ActiveAppPopup {
  id: string;
  name: string;
  url: string;
  color: string;
  minimized: boolean;
}

export interface AppConverterSnapshot {
  items: ConvertedAppConfig[];
  activePopup: ActiveAppPopup | null;
}

const STORAGE_KEY = 'themat_app_converter_v1';

function isSafeHttpUrl(url: string): boolean {
  const s = url.trim().toLowerCase();
  return s.startsWith('https://') || s.startsWith('http://');
}

function loadItems(): ConvertedAppConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 60) : [];
  } catch {
    return [];
  }
}

function persistItems(items: ConvertedAppConfig[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 60)));
  } catch {
    // ignore storage quota errors
  }
}

class AppConverterStore {
  private items: ConvertedAppConfig[] = loadItems();
  private activePopup: ActiveAppPopup | null = null;
  private listeners = new Set<(snap: AppConverterSnapshot) => void>();

  getSnapshot(): AppConverterSnapshot {
    return {
      items: this.items,
      activePopup: this.activePopup,
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((cb) => cb(snap));
  }

  subscribe(listener: (snap: AppConverterSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  upsertItem(item: ConvertedAppConfig) {
    const next = [item, ...this.items.filter((x) => x.id !== item.id)];
    this.items = next;
    persistItems(this.items);
    this.emit();
  }

  updateItem(id: string, patch: Partial<ConvertedAppConfig>) {
    this.items = this.items.map((x) =>
      x.id === id ? { ...x, ...patch, updatedAt: Date.now() } : x
    );
    persistItems(this.items);
    this.emit();
  }

  removeItem(id: string) {
    this.items = this.items.filter((x) => x.id !== id);
    if (this.activePopup?.id === id) {
      this.activePopup = null;
    }
    persistItems(this.items);
    this.emit();
  }

  openPopup(item: { id: string; name: string; url: string; color: string }) {
    if (!isSafeHttpUrl(item.url)) return;
    this.activePopup = { ...item, minimized: false };
    this.emit();
  }

  setPopupMinimized(minimized: boolean) {
    if (!this.activePopup) return;
    this.activePopup = { ...this.activePopup, minimized };
    this.emit();
  }

  closePopup() {
    this.activePopup = null;
    this.emit();
  }
}

export const appConverterStore = new AppConverterStore();

export function useAppConverter(): AppConverterSnapshot {
  const [snap, setSnap] = useState<AppConverterSnapshot>(() => appConverterStore.getSnapshot());
  useEffect(() => appConverterStore.subscribe(setSnap), []);
  return snap;
}
