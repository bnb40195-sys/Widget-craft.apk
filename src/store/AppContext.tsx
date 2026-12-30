import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  AppLanguage,
  AppScreen,
  AppShortcut,
  MediaDownloadCategory,
  RealDownloadRecord,
  VaultMediaItem,
  VaultMediaType,
  WadigetCategoryId,
  WallpaperConfig,
  WidgetAlert,
  WidgetConfig,
  WidgetTypeId,
  widgetFromJsonString,
  widgetToJsonString,
} from '../types/models';
import { POPULAR_APP_PRESETS } from '../data/offlineData';
import { WADIGET_CATALOG } from '../data/wadigetCatalog';
import { DEFAULT_REAL_WALLPAPER_URI } from '../data/wallpapersCatalog';
import { audioManager, resolveSoundAssetUrl } from '../utils/audioManager';
import { deleteBlobFromDb, getBlobFromDb, saveBlobToDb } from '../utils/indexedDbStorage';
import { formatNumerals } from '../utils/numeralFormatter';
import { buildPdfBlobFromText } from '../utils/pdfBuilder';

const STORAGE_KEYS = {
  WIDGETS: 'themat_widgets_v3',
  WALLPAPER: 'themat_wallpaper_v1',
  WALLPAPER_FAVS: 'themat_wallpaper_favs_v1',
  WALLPAPER_SAVED: 'themat_wallpaper_saved_v1',
  WALLPAPER_RECENT: 'themat_wallpaper_recent_v1',
  SHORTCUTS: 'themat_shortcuts_v1',
  ALERTS: 'themat_alerts_v1',
  VAULT_PIN: 'themat_vault_pin_v1',
  VAULT_ITEMS: 'themat_vault_items_v1',
  DOWNLOADS: 'themat_downloads_v1',
  NOTIF_SHORTCUTS_ENABLED: 'themat_notif_shortcuts_enabled_v1',
  PINNED_NOTIF_SHORTCUTS: 'themat_pinned_notif_shortcuts_v1',
  IS_24H: 'themat_is_24h_v1',
  ARABIC_NUMERALS: 'themat_arabic_numerals_v1',
  APP_LANGUAGE: 'themat_app_language_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function createInitialShortcuts(): AppShortcut[] {
  const pick = (symbol: string, fallbackIdx: number) =>
    POPULAR_APP_PRESETS.find((p) => p.iconSymbol === symbol) ?? POPULAR_APP_PRESETS[fallbackIdx] ?? POPULAR_APP_PRESETS[0];
  return [
    { ...pick('WhatsApp', 0), id: 'shortcut_whatsapp', isActive: true, layerIndex: 1, sortOrder: 0 },
    { ...pick('Telegram', 2), id: 'shortcut_telegram', isActive: true, layerIndex: 2, sortOrder: 1 },
    { ...pick('YouTube', 4), id: 'shortcut_youtube', isActive: true, layerIndex: 3, sortOrder: 2 },
    { ...pick('Quran', 9), id: 'shortcut_quran', isActive: true, layerIndex: 4, sortOrder: 3 },
    { ...pick('Camera', 14), id: 'shortcut_camera', isActive: false, layerIndex: 5, sortOrder: 4 },
  ];
}

function detectCategory(url: string, mime?: string, fileName?: string): MediaDownloadCategory {
  const m = (mime || '').toLowerCase();
  const cand = `${url.split('?')[0].toLowerCase()} ${(fileName || '').toLowerCase()}`;
  if (m === 'application/vnd.android.package-archive' || /\.(apk|xapk|apks|aab|ipa)(\b|$)/.test(cand)) return 'APP_APK';
  if (m.startsWith('video/') || /\.(mp4|mkv|webm|mov|m4v|avi|m3u8)(\b|$)/.test(cand)) return 'VIDEO';
  if (m.startsWith('audio/') || /\.(mp3|m4a|wav|aac|ogg|opus|flac)(\b|$)/.test(cand)) return 'AUDIO';
  if (m.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|tiff|tif|svg|bmp|heic)(\b|$)/.test(cand)) return 'IMAGE';
  if (m.includes('text/html') || /\.(html|htm|mhtml)(\b|$)/.test(cand)) return 'WEB_PAGE';
  return 'DOCUMENT';
}

function resolveTargetExtension(
  category: MediaDownloadCategory,
  qualityLabel: string,
  urlPathName: string,
  mime?: string,
  explicitExt?: string | null
): string {
  if (explicitExt && /^[a-z0-9]{2,5}$/i.test(explicitExt.trim())) {
    return explicitExt.trim().toLowerCase();
  }
  const q = qualityLabel.toLowerCase();
  const u = urlPathName.toLowerCase();
  const m = (mime || '').toLowerCase();

  const urlExtMatch = u.match(/\.([a-z0-9]{2,5})$/i);
  if (urlExtMatch) {
    const ext = urlExtMatch[1].toLowerCase();
    if (
      /^(mp4|webm|mkv|mov|m4v|mp3|flac|wav|aac|m4a|ogg|opus|jpg|jpeg|png|webp|gif|tiff|tif|svg|pdf|doc|docx|txt|rtf|odt|epub|mobi|zip|rar|7z|apk|xapk|apks|aab|ipa|html|mhtml|md|json|csv|xml|sql|js|css|py)$/.test(
        ext
      )
    ) {
      return ext === 'jpeg' ? 'jpg' : ext;
    }
  }

  if (q.includes('mhtml')) return 'mhtml';
  if (q.includes('html')) return 'html';
  if (q.includes('markdown') || q.includes(' md')) return 'md';
  if (q.includes('json')) return 'json';
  if (q.includes('csv')) return 'csv';
  if (q.includes('xml')) return 'xml';
  if (q.includes('ipa')) return 'ipa';
  if (q.includes('xapk')) return 'xapk';
  if (q.includes('apks')) return 'apks';
  if (q.includes('aab')) return 'aab';
  if (q.includes('apk')) return 'apk';
  if (q.includes('webm')) return 'webm';
  if (q.includes('flac')) return 'flac';
  if (q.includes('wav')) return 'wav';
  if (q.includes('aac') || q.includes('m4a')) return 'm4a';
  if (q.includes('mp3')) return 'mp3';
  if (q.includes('png')) return 'png';
  if (q.includes('tiff')) return 'tiff';
  if (q.includes('gif')) return 'gif';
  if (q.includes('webp')) return 'webp';
  if (q.includes('svg')) return 'svg';
  if (q.includes('pdf')) return 'pdf';
  if (q.includes('docx') || q.includes('word')) return 'doc';
  if (q.includes('txt')) return 'txt';
  if (q.includes('rtf')) return 'rtf';
  if (q.includes('odt')) return 'odt';
  if (q.includes('epub')) return 'epub';
  if (q.includes('zip')) return 'zip';

  if (m.includes('png')) return 'png';
  if (m.includes('webp')) return 'webp';
  if (m.includes('gif')) return 'gif';
  if (m.includes('jpeg') || m.includes('jpg')) return 'jpg';
  if (m.includes('pdf')) return 'pdf';
  if (m.includes('json')) return 'json';
  if (m.includes('csv')) return 'csv';
  if (m.includes('xml')) return 'xml';
  if (m.includes('text/html')) return 'txt';
  if (m.includes('text/plain')) return 'txt';
  if (m.includes('android.package-archive')) return 'apk';
  if (m.includes('mpeg') && category === 'AUDIO') return 'mp3';
  if (m.includes('flac')) return 'flac';
  if (m.includes('wav')) return 'wav';
  if (m.includes('mp4') && category === 'VIDEO') return 'mp4';

  const fallbackMap: Record<MediaDownloadCategory, string> = {
    WEB_PAGE: 'txt',
    VIDEO: 'mp4',
    AUDIO: 'mp3',
    IMAGE: 'jpg',
    APP_APK: 'apk',
    DOCUMENT: 'txt',
  };
  return fallbackMap[category];
}

function triggerBrowserFileSave(blob: Blob, fileName: string) {
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
}

function detectAutoQuality(category: MediaDownloadCategory, url: string): string {
  const lower = url.toLowerCase();
  if (category === 'WEB_PAGE') return 'TXT - نص الموقع الكامل';
  if (category === 'VIDEO') {
    if (lower.includes('6480') || lower.includes('12k')) return '12K تلقائي';
    if (lower.includes('4320') || lower.includes('8k')) return '8K تلقائي';
    if (lower.includes('2160') || lower.includes('4k')) return '4K تلقائي';
    if (lower.includes('1440') || lower.includes('2k')) return '2K تلقائي';
    if (lower.includes('1080')) return '1080p FHD تلقائي';
    if (lower.includes('720')) return '720p HD تلقائي';
    if (lower.includes('480')) return '480p تلقائي';
    if (lower.includes('360')) return '360p تلقائي';
    return 'أعلى جودة تلقائياً';
  }
  if (category === 'AUDIO') {
    if (lower.includes('320')) return '320kbps تلقائي';
    if (lower.includes('192')) return '192kbps تلقائي';
    return 'نقاء صوتي تلقائي';
  }
  if (category === 'IMAGE') return 'الدقة الأصلية';
  if (category === 'APP_APK') return 'الحزمة الأصلية';
  return 'الملف الأصلي';
}

interface AppContextValue {
  screenStack: AppScreen[];
  currentScreen: AppScreen;
  navigateTo: (screen: AppScreen) => void;
  navigateBack: () => void;
  isSideNavOpen: boolean;
  openSideNav: () => void;
  closeSideNav: () => void;
  toggleSideNav: () => void;

  allWidgets: WidgetConfig[];
  activeLauncherWidget: WidgetConfig | null;
  searchQuery: string;
  selectedFilterType: WidgetTypeId | null;
  selectedCategoryFilter: WadigetCategoryId;
  setSearchQuery: (q: string) => void;
  setFilterType: (t: WidgetTypeId | null) => void;
  setCategoryFilter: (c: WadigetCategoryId) => void;
  saveWidget: (config: WidgetConfig, navigateAfter?: boolean) => void;
  setActiveForLauncher: (widgetId: string) => void;
  pinToHomeScreen: (config: WidgetConfig) => void;
  incrementCounter: (widgetId: string) => void;
  toggleFavoriteWidget: (widgetId: string) => void;
  toggleShoppingItemDone: (widgetId: string, itemId: string) => void;
  clearCompletedShoppingItems: (widgetId: string) => void;
  toggleReminderItemDone: (widgetId: string, itemId: string) => void;
  toggleHabitItemDone: (widgetId: string, itemId: string) => void;
  resetWidgetsToCatalog: () => void;
  deleteWidget: (widgetId: string) => void;
  duplicateWidget: (widgetId: string) => void;
  importWidgetFromJson: (jsonString: string) => WidgetConfig | null;
  copyWidgetJsonToClipboard: (config: WidgetConfig) => void;
  exportWidgetJsonFile: (config: WidgetConfig) => void;

  wallpaper: WallpaperConfig;
  favoriteWallpaperIds: string[];
  savedWallpaperIds: string[];
  recentWallpaperIds: string[];
  toggleFavoriteWallpaper: (id: string) => void;
  toggleSavedWallpaper: (id: string) => void;
  recordRecentWallpaper: (id: string) => void;
  updateWallpaper: (config: WallpaperConfig) => void;
  setExternalWallpaperUri: (uri: string) => void;

  shortcuts: AppShortcut[];
  notificationShortcutsEnabled: boolean;
  pinnedNotificationShortcuts: string[];
  addShortcut: (shortcut: AppShortcut) => void;
  updateShortcut: (shortcut: AppShortcut) => void;
  deleteShortcut: (id: string) => void;
  toggleShortcutActive: (id: string) => void;
  setShortcutLayer: (id: string, newLayer: number) => void;
  toggleHideShortcut: (id: string) => void;
  launchAppShortcut: (shortcut: AppShortcut) => void;
  toggleNotificationShortcuts: (enabled: boolean) => void;
  togglePinnedNotificationShortcut: (id: string) => void;

  alerts: WidgetAlert[];
  addOrUpdateAlert: (alert: WidgetAlert) => void;
  deleteAlert: (id: string) => void;
  toggleAlert: (id: string) => void;
  testTriggerAlert: (alert: WidgetAlert) => void;

  vaultPin: string;
  setVaultPin: (pin: string) => void;
  vaultItems: VaultMediaItem[];
  importVaultFile: (file: File, type: VaultMediaType) => Promise<boolean>;
  importExistingBlobToVault: (blob: Blob, title: string, type: VaultMediaType, mimeType: string) => Promise<boolean>;
  deleteVaultItem: (item: VaultMediaItem) => Promise<void>;

  downloads: RealDownloadRecord[];
  startRealDownload: (
    url: string,
    category?: MediaDownloadCategory | null,
    qualityLabel?: string | null,
    options?: {
      customFileName?: string | null;
      thumbnailUrl?: string | null;
      exportFormat?: string | null;
      isWebPage?: boolean;
      extractAudioFromVideo?: boolean;
      audioBitrate?: string | null;
    }
  ) => Promise<void>;
  saveDownloadToDevice: (record: RealDownloadRecord) => Promise<void>;
  removeDownloadRecord: (record: RealDownloadRecord) => Promise<void>;

  is24HourFormat: boolean;
  useArabicNumerals: boolean;
  appLanguage: AppLanguage;
  toggle24HourFormat: (enabled: boolean) => void;
  toggleArabicNumerals: () => void;
  setAppLanguage: (lang: AppLanguage) => void;

  toastMessage: string | null;
  showToast: (msg: string) => void;
  clearToast: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [screenStack, setScreenStack] = useState<AppScreen[]>([{ name: 'Home' }]);

  const [allWidgets, setAllWidgets] = useState<WidgetConfig[]>(() => {
    const stored = readStorage<WidgetConfig[]>(STORAGE_KEYS.WIDGETS, []);
    if (stored.length === 0) return WADIGET_CATALOG;
    const migratedKey = 'themat_numerals_migrated_v1';
    const shouldClearNumerals = !readStorage<boolean>(migratedKey, false);
    if (shouldClearNumerals) {
      writeStorage(migratedKey, true);
    }
    const existingIds = new Set(stored.map((w) => w.id));
    const missingFromCatalog = WADIGET_CATALOG.filter((catW) => !existingIds.has(catW.id));
    const merged = [...stored, ...missingFromCatalog];
    return shouldClearNumerals ? merged.map((w) => ({ ...w, numeralMode: null })) : merged;
  });

  const [wallpaper, setWallpaper] = useState<WallpaperConfig>(() => {
    const defaultReal: WallpaperConfig = {
      id: 'wp_alpine_peaks',
      type: 'EXTERNAL_IMAGE',
      presetIndex: 0,
      customImageUri: DEFAULT_REAL_WALLPAPER_URI,
      dimLevel: 0.22,
      blurRadius: 0,
      tintOverlayColor: 'transparent',
    };
    const stored = readStorage<WallpaperConfig | null>(STORAGE_KEYS.WALLPAPER, null);
    if (!stored || stored.id === 'default_wallpaper' || (stored.type === 'PRESET_GRADIENT' && !stored.customImageUri)) {
      return defaultReal;
    }
    return stored;
  });

  const [favoriteWallpaperIds, setFavoriteWallpaperIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.WALLPAPER_FAVS, ['wp_alpine_peaks', 'wp_kaaba_dawn'])
  );
  const [savedWallpaperIds, setSavedWallpaperIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.WALLPAPER_SAVED, ['wp_green_plains', 'wp_desert_arch'])
  );
  const [recentWallpaperIds, setRecentWallpaperIds] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.WALLPAPER_RECENT, ['wp_alpine_peaks', 'wp_sports_car_road'])
  );

  const [shortcuts, setShortcuts] = useState<AppShortcut[]>(() => {
    const stored = readStorage<AppShortcut[]>(STORAGE_KEYS.SHORTCUTS, []);
    return stored.length > 0 ? stored : createInitialShortcuts();
  });

  const [notificationShortcutsEnabled, setNotificationShortcutsEnabled] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.NOTIF_SHORTCUTS_ENABLED, false)
  );
  const [pinnedNotificationShortcuts, setPinnedNotificationShortcuts] = useState<string[]>(() =>
    readStorage<string[]>(STORAGE_KEYS.PINNED_NOTIF_SHORTCUTS, [])
  );

  const [alerts, setAlerts] = useState<WidgetAlert[]>(() => readStorage<WidgetAlert[]>(STORAGE_KEYS.ALERTS, []));
  const [vaultPin, setVaultPinState] = useState<string>(() => readStorage<string>(STORAGE_KEYS.VAULT_PIN, '1234'));
  const [vaultItems, setVaultItems] = useState<VaultMediaItem[]>(() =>
    readStorage<VaultMediaItem[]>(STORAGE_KEYS.VAULT_ITEMS, [])
  );
  const [downloads, setDownloads] = useState<RealDownloadRecord[]>(() =>
    readStorage<RealDownloadRecord[]>(STORAGE_KEYS.DOWNLOADS, [])
  );

  const [is24HourFormat, setIs24HourFormat] = useState<boolean>(() => readStorage<boolean>(STORAGE_KEYS.IS_24H, false));
  const [useArabicNumerals, setUseArabicNumerals] = useState<boolean>(() =>
    readStorage<boolean>(STORAGE_KEYS.ARABIC_NUMERALS, false)
  );
  const [appLanguage, setAppLanguageState] = useState<AppLanguage>(() =>
    readStorage<AppLanguage>(STORAGE_KEYS.APP_LANGUAGE, 'ar')
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilterType, setFilterType] = useState<WidgetTypeId | null>(null);
  const [selectedCategoryFilter, setCategoryFilter] = useState<WadigetCategoryId>('ALL');
  const [isSideNavOpen, setIsSideNavOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastTriggeredMinuteRef = useRef<string>('');

  const currentScreen = screenStack[screenStack.length - 1] ?? { name: 'Home' };

  const openSideNav = useCallback(() => setIsSideNavOpen(true), []);
  const closeSideNav = useCallback(() => setIsSideNavOpen(false), []);
  const toggleSideNav = useCallback(() => setIsSideNavOpen((p) => !p), []);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.WIDGETS, allWidgets);
  }, [allWidgets]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.WALLPAPER, wallpaper);
  }, [wallpaper]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.WALLPAPER_FAVS, favoriteWallpaperIds);
  }, [favoriteWallpaperIds]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.WALLPAPER_SAVED, savedWallpaperIds);
  }, [savedWallpaperIds]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.WALLPAPER_RECENT, recentWallpaperIds);
  }, [recentWallpaperIds]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.SHORTCUTS, shortcuts);
  }, [shortcuts]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.NOTIF_SHORTCUTS_ENABLED, notificationShortcutsEnabled);
  }, [notificationShortcutsEnabled]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.PINNED_NOTIF_SHORTCUTS, pinnedNotificationShortcuts);
  }, [pinnedNotificationShortcuts]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.ALERTS, alerts);
  }, [alerts]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.VAULT_PIN, vaultPin);
  }, [vaultPin]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.VAULT_ITEMS, vaultItems);
  }, [vaultItems]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.DOWNLOADS, downloads);
  }, [downloads]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.IS_24H, is24HourFormat);
  }, [is24HourFormat]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.ARABIC_NUMERALS, useArabicNumerals);
  }, [useArabicNumerals]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.APP_LANGUAGE, appLanguage);
    document.documentElement.lang = appLanguage;
    document.documentElement.dir = appLanguage === 'en' ? 'ltr' : 'rtl';
  }, [appLanguage]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3400);
  }, []);

  const clearToast = useCallback(() => setToastMessage(null), []);

  // Active Alert foreground scheduler
  useEffect(() => {
    const checkAlerts = () => {
      const now = new Date();
      const hour = now.getHours();
      const minute = now.getMinutes();
      const dayOfWeek = now.getDay() + 1; // 1=Sun..7=Sat
      const stamp = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${hour}-${minute}`;
      if (lastTriggeredMinuteRef.current === stamp) return;

      const matching = alerts.filter((a) => {
        if (!a.isEnabled) return false;
        if (a.hour !== hour || a.minute !== minute) return false;
        if (a.isDaily || a.selectedDays.length === 0 || a.selectedDays.includes(dayOfWeek)) return true;
        return false;
      });

      if (matching.length > 0) {
        lastTriggeredMinuteRef.current = stamp;
        const first = matching[0];
        if (first.soundEnabled) {
          const url = resolveSoundAssetUrl(first.soundId, first.customAudioUri);
          if (url) audioManager.play(url);
        }
        if (first.vibrateEnabled && navigator.vibrate) {
          navigator.vibrate([250, 120, 250]);
        }
        showToast(`⏰ تنبيه الآن: ${first.title}`);
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification('تنبيه الثيمات ⏰', { body: first.title });
          } catch {
            // ignore notification errors
          }
        }
      }
    };

    const id = window.setInterval(checkAlerts, 15000);
    return () => window.clearInterval(id);
  }, [alerts, showToast]);

  const navigateTo = useCallback((screen: AppScreen) => {
    setIsSideNavOpen(false);
    setScreenStack((prev) => [...prev, screen]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateBack = useCallback(() => {
    setIsSideNavOpen(false);
    setScreenStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  }, []);

  const activeLauncherWidget =
    allWidgets.find((w) => w.isActiveOnLauncher) ?? allWidgets[0] ?? WADIGET_CATALOG[0] ?? null;

  const saveWidget = useCallback(
    (config: WidgetConfig, navigateAfter = true) => {
      const updatedConfig: WidgetConfig = { ...config, updatedAt: Date.now() };
      setAllWidgets((prev) => {
        const exists = prev.some((w) => w.id === updatedConfig.id);
        if (exists) {
          return prev.map((w) => (w.id === updatedConfig.id ? updatedConfig : w));
        }
        return [updatedConfig, ...prev];
      });
      showToast('تم حفظ الويدجت بنجاح');
      if (navigateAfter) navigateBack();
    },
    [navigateBack, showToast]
  );

  const setActiveForLauncher = useCallback(
    (widgetId: string) => {
      setAllWidgets((prev) =>
        prev.map((w) => ({
          ...w,
          isActiveOnLauncher: w.id === widgetId,
        }))
      );
      showToast('تم تعيين الويدجت كنشط للشاشة الرئيسية 📌');
    },
    [showToast]
  );

  const pinToHomeScreen = useCallback(
    (config: WidgetConfig) => {
      setAllWidgets((prev) => {
        const exists = prev.some((w) => w.id === config.id);
        const list = exists ? prev : [config, ...prev];
        return list.map((w) => ({ ...w, isActiveOnLauncher: w.id === config.id }));
      });
      showToast(`تم تثبيت "${config.name}" على واجهة العرض المباشرة 📌`);
    },
    [showToast]
  );

  const incrementCounter = useCallback((widgetId: string) => {
    setAllWidgets((prev) =>
      prev.map((w) =>
        w.id === widgetId
          ? { ...w, counterValue: w.counterValue + Math.max(1, w.counterStep), updatedAt: Date.now() }
          : w
      )
    );
  }, []);

  const toggleFavoriteWidget = useCallback((widgetId: string) => {
    setAllWidgets((prev) =>
      prev.map((w) => (w.id === widgetId ? { ...w, isFavorite: !w.isFavorite } : w))
    );
  }, []);

  const toggleShoppingItemDone = useCallback((widgetId: string, itemId: string) => {
    setAllWidgets((prev) =>
      prev.map((w) =>
        w.id === widgetId
          ? {
              ...w,
              shoppingItems: w.shoppingItems.map((it) =>
                it.id === itemId ? { ...it, done: !it.done } : it
              ),
              updatedAt: Date.now(),
            }
          : w
      )
    );
  }, []);

  const clearCompletedShoppingItems = useCallback(
    (widgetId: string) => {
      setAllWidgets((prev) =>
        prev.map((w) =>
          w.id === widgetId
            ? {
                ...w,
                shoppingItems: w.shoppingItems.filter((it) => !it.done),
                updatedAt: Date.now(),
              }
            : w
        )
      );
      showToast('تم مسح العناصر المشتراة');
    },
    [showToast]
  );

  const toggleReminderItemDone = useCallback((widgetId: string, itemId: string) => {
    setAllWidgets((prev) =>
      prev.map((w) =>
        w.id === widgetId
          ? {
              ...w,
              reminderItems: w.reminderItems.map((it) =>
                it.id === itemId ? { ...it, done: !it.done } : it
              ),
              updatedAt: Date.now(),
            }
          : w
      )
    );
  }, []);

  const toggleHabitItemDone = useCallback((widgetId: string, itemId: string) => {
    setAllWidgets((prev) =>
      prev.map((w) =>
        w.id === widgetId
          ? {
              ...w,
              habitItems: w.habitItems.map((it) => {
                if (it.id !== itemId) return it;
                const nextDone = !it.done;
                const nextDots = [...it.dots.slice(0, -1), nextDone];
                return { ...it, done: nextDone, dots: nextDots };
              }),
              updatedAt: Date.now(),
            }
          : w
      )
    );
  }, []);

  const resetWidgetsToCatalog = useCallback(() => {
    setAllWidgets(WADIGET_CATALOG);
    showToast('تمت استعادة تشكيلة الويدجات الافتراضية');
  }, [showToast]);

  const deleteWidget = useCallback(
    (widgetId: string) => {
      setAllWidgets((prev) => prev.filter((w) => w.id !== widgetId));
      showToast('تم حذف الويدجت');
    },
    [showToast]
  );

  const duplicateWidget = useCallback(
    (widgetId: string) => {
      setAllWidgets((prev) => {
        const orig = prev.find((w) => w.id === widgetId);
        if (!orig) return prev;
        const copy: WidgetConfig = {
          ...orig,
          id: crypto.randomUUID(),
          name: `${orig.name} (نسخة)`,
          isActiveOnLauncher: false,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        return [copy, ...prev];
      });
      showToast('تم إنشاء نسخة جديدة من الويدجت');
    },
    [showToast]
  );

  const importWidgetFromJson = useCallback(
    (jsonString: string): WidgetConfig | null => {
      const res = widgetFromJsonString(jsonString);
      if (res.ok) {
        setAllWidgets((prev) => [res.value, ...prev]);
        showToast(`تم استيراد الويدجت بنجاح: ${res.value.name} 🎉`);
        return res.value;
      }
      showToast('فشل الاستيراد: تأكد من صحة كود JSON');
      return null;
    },
    [showToast]
  );

  const copyWidgetJsonToClipboard = useCallback(
    (config: WidgetConfig) => {
      const json = widgetToJsonString(config);
      navigator.clipboard
        ?.writeText(json)
        .then(() => showToast('تم نسخ كود الويدجت للحافظة! 📋'))
        .catch(() => showToast('تعذر النسخ التلقائي — يمكنك استخدام تصدير JSON'));
    },
    [showToast]
  );

  const exportWidgetJsonFile = useCallback(
    (config: WidgetConfig) => {
      const json = widgetToJsonString(config);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${config.name.replace(/\s+/g, '_') || 'widget'}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('تم تصدير ملف JSON بنجاح 📄');
    },
    [showToast]
  );

  const updateWallpaper = useCallback(
    (config: WallpaperConfig) => {
      setWallpaper(config);
      showToast('تم تطبيق الخلفية بنجاح 🎨');
    },
    [showToast]
  );

  const toggleFavoriteWallpaper = useCallback((id: string) => {
    setFavoriteWallpaperIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]));
  }, []);

  const toggleSavedWallpaper = useCallback(
    (id: string) => {
      setSavedWallpaperIds((prev) => {
        const exists = prev.includes(id);
        showToast(exists ? 'تمت الإزالة من المحفوظات' : 'تم حفظ الخلفية في المحفوظات');
        return exists ? prev.filter((x) => x !== id) : [id, ...prev];
      });
    },
    [showToast]
  );

  const recordRecentWallpaper = useCallback((id: string) => {
    setRecentWallpaperIds((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 12));
  }, []);

  const setExternalWallpaperUri = useCallback(
    (uri: string) => {
      setWallpaper((prev) => ({
        ...prev,
        type: 'EXTERNAL_IMAGE',
        customImageUri: uri,
      }));
      showToast('تم تطبيق الصورة المختارة كخلفية بنجاح 🖼️');
    },
    [showToast]
  );

  const addShortcut = useCallback(
    (shortcut: AppShortcut) => {
      setShortcuts((prev) => {
        const exists = prev.some((s) => s.id === shortcut.id);
        return exists ? prev.map((s) => (s.id === shortcut.id ? shortcut : s)) : [shortcut, ...prev];
      });
      showToast('تمت إضافة الاختصار بنجاح');
    },
    [showToast]
  );

  const updateShortcut = useCallback(
    (shortcut: AppShortcut) => {
      setShortcuts((prev) => {
        const exists = prev.some((s) => s.id === shortcut.id);
        return exists ? prev.map((s) => (s.id === shortcut.id ? shortcut : s)) : [shortcut, ...prev];
      });
      showToast('تم تحديث شكل الاختصار');
    },
    [showToast]
  );

  const deleteShortcut = useCallback(
    (id: string) => {
      setShortcuts((prev) => prev.filter((s) => s.id !== id));
      showToast('تم حذف الاختصار');
    },
    [showToast]
  );

  const toggleShortcutActive = useCallback(
    (id: string) => {
      setShortcuts((prev) => prev.map((s) => (s.id === id ? { ...s, isActive: !s.isActive } : s)));
      showToast('تم تحديث حالة تفعيل الاختصار ⚡');
    },
    [showToast]
  );

  const setShortcutLayer = useCallback(
    (id: string, newLayer: number) => {
      const clamped = Math.max(1, newLayer);
      setShortcuts((prev) => prev.map((s) => (s.id === id ? { ...s, layerIndex: clamped } : s)));
      showToast(formatNumerals(`تم تغيير رقم الطبقة إلى ${clamped}`, useArabicNumerals));
    },
    [showToast, useArabicNumerals]
  );

  const toggleHideShortcut = useCallback(
    (id: string) => {
      setShortcuts((prev) => prev.map((s) => (s.id === id ? { ...s, isHidden: !s.isHidden } : s)));
      showToast('تم تحديث حالة الخصوصية للاختصار 🔒');
    },
    [showToast]
  );

  const launchAppShortcut = useCallback(
    (shortcut: AppShortcut) => {
      if (shortcut.vibrateOnTap) {
        try {
          navigator.vibrate?.(35);
        } catch {
          // ignore vibration unsupported errors
        }
      }
      if (shortcut.shortcutType === 'FOLDER') {
        const count = shortcut.folderItemIds?.length || 0;
        showToast(`مجلد الاختصار: ${shortcut.customLabel || shortcut.name} (${count} عنصر)`);
        return;
      }
      if (shortcut.shortcutType === 'INTENT' && shortcut.intentAction?.trim()) {
        showToast(`تنفيذ نية النظام: ${shortcut.intentAction.trim()}`);
        return;
      }
      if (shortcut.externalUrl.trim()) {
        const raw = shortcut.externalUrl.trim();
        const normalizedUrl = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
        navigateTo({
          name: 'InAppBrowser',
          initialUrl: normalizedUrl,
          title: shortcut.customLabel || shortcut.name,
        });
        showToast(`فتح داخل متصفح التطبيق: ${shortcut.customLabel || shortcut.name} 🌐`);
        return;
      }
      if (shortcut.packageName.trim()) {
        showToast(`تم تشغيل اختصار الويب/الحزمة: ${shortcut.customLabel || shortcut.name} (${shortcut.packageName}) 🚀`);
        return;
      }
      showToast(`فتح: ${shortcut.customLabel || shortcut.name} 🚀`);
    },
    [navigateTo, showToast]
  );

  const toggleNotificationShortcuts = useCallback(
    (enabled: boolean) => {
      setNotificationShortcutsEnabled(enabled);
      showToast(
        enabled
          ? 'تم تفعيل شريط الاختصارات السريع في أعلى التطبيق ⚡'
          : 'تم إيقاف شريط الاختصارات السريع'
      );
    },
    [showToast]
  );

  const togglePinnedNotificationShortcut = useCallback(
    (id: string) => {
      setPinnedNotificationShortcuts((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
      showToast('تم تحديث اختصارات الشريط السريع 📌');
    },
    [showToast]
  );

  const addOrUpdateAlert = useCallback(
    (alert: WidgetAlert) => {
      setAlerts((prev) => {
        const exists = prev.some((a) => a.id === alert.id);
        return exists ? prev.map((a) => (a.id === alert.id ? alert : a)) : [alert, ...prev];
      });
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
      showToast(`تم حفظ وتفعيل التنبيه ⏰: ${alert.title}`);
    },
    [showToast]
  );

  const deleteAlert = useCallback(
    (id: string) => {
      setAlerts((prev) => prev.filter((a) => a.id !== id));
      showToast('تم حذف التنبيه');
    },
    [showToast]
  );

  const toggleAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.map((a) => (a.id === id ? { ...a, isEnabled: !a.isEnabled } : a)));
  }, []);

  const testTriggerAlert = useCallback(
    (alert: WidgetAlert) => {
      if (alert.soundEnabled) {
        const url = resolveSoundAssetUrl(alert.soundId, alert.customAudioUri);
        if (url) audioManager.play(url);
      }
      if (alert.vibrateEnabled && navigator.vibrate) {
        navigator.vibrate([200, 100, 200]);
      }
      showToast(`تم إطلاق التنبيه التجريبي الآن: ${alert.soundTitle}`);
    },
    [showToast]
  );

  const setVaultPin = useCallback(
    (pin: string) => {
      setVaultPinState(pin);
      showToast('تم تعيين رمز الخزنة السري بنجاح 🔒');
    },
    [showToast]
  );

  const importVaultFile = useCallback(
    async (file: File, type: VaultMediaType): Promise<boolean> => {
      try {
        const blobKey = `vault_${crypto.randomUUID()}`;
        await saveBlobToDb(blobKey, file);
        const item: VaultMediaItem = {
          id: crypto.randomUUID(),
          title: file.name,
          type,
          mimeType:
            file.type ||
            (type === 'PHOTO' ? 'image/jpeg' : type === 'VIDEO' ? 'video/mp4' : 'application/octet-stream'),
          blobKey,
          sizeBytes: file.size,
          addedAt: Date.now(),
        };
        setVaultItems((prev) => [item, ...prev]);
        showToast(`تم حفظ "${file.name}" في الخزنة 🔒`);
        return true;
      } catch {
        showToast('تعذر حفظ الملف داخل الخزنة');
        return false;
      }
    },
    [showToast]
  );

  const importExistingBlobToVault = useCallback(
    async (blob: Blob, title: string, type: VaultMediaType, mimeType: string): Promise<boolean> => {
      try {
        const blobKey = `vault_${crypto.randomUUID()}`;
        await saveBlobToDb(blobKey, blob);
        const item: VaultMediaItem = {
          id: crypto.randomUUID(),
          title,
          type,
          mimeType,
          blobKey,
          sizeBytes: blob.size,
          addedAt: Date.now(),
        };
        setVaultItems((prev) => [item, ...prev]);
        return true;
      } catch {
        return false;
      }
    },
    []
  );

  const deleteVaultItem = useCallback(
    async (item: VaultMediaItem) => {
      await deleteBlobFromDb(item.blobKey).catch(() => {});
      setVaultItems((prev) => prev.filter((i) => i.id !== item.id));
      showToast('تم حذف الملف من الخزنة');
    },
    [showToast]
  );

  const startRealDownload = useCallback(
    async (
      url: string,
      category?: MediaDownloadCategory | null,
      qualityLabel?: string | null,
      options?: {
        customFileName?: string | null;
        thumbnailUrl?: string | null;
        exportFormat?: string | null;
        isWebPage?: boolean;
        extractAudioFromVideo?: boolean;
        audioBitrate?: string | null;
      }
    ) => {
      const cleanUrl = url.trim();
      if (!/^https?:\/\//i.test(cleanUrl)) {
        showToast('يرجى إدخال رابط مباشر صالح يبدأ بـ http:// أو https://');
        return;
      }

      const explicitExt = options?.exportFormat?.trim().toLowerCase() || null;
      const isWebExportFormat =
        Boolean(explicitExt && /^(txt|html|mhtml|md|json|csv|xml|rtf|doc|docx|pdf)$/i.test(explicitExt));
      const resolvedCategory =
        category || (options?.isWebPage ? 'WEB_PAGE' : detectCategory(cleanUrl));
      const resolvedQuality = qualityLabel || detectAutoQuality(resolvedCategory, cleanUrl);
      const urlPathName = decodeURIComponent(cleanUrl.split('?')[0].split('/').pop() || '');
      const targetExt = resolveTargetExtension(
        resolvedCategory,
        resolvedQuality,
        urlPathName,
        undefined,
        explicitExt
      );
      const customBase = options?.customFileName?.trim();
      let fileName: string;
      if (customBase) {
        const sanitizedBase = customBase.replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim();
        const strippedBase = isWebExportFormat ? sanitizedBase.replace(/\.[a-z0-9]{2,5}$/i, '') : sanitizedBase;
        const hasExt = /\.[a-z0-9]{2,5}$/i.test(strippedBase);
        fileName = (hasExt ? strippedBase : `${strippedBase}.${targetExt}`).slice(0, 90);
      } else if (!isWebExportFormat && urlPathName && /\.[a-z0-9]{2,5}$/i.test(urlPathName)) {
        fileName = urlPathName.slice(0, 80);
      } else {
        const hostName = (() => {
          try {
            return new URL(cleanUrl).hostname.replace(/^www\./, '');
          } catch {
            return 'website';
          }
        })();
        fileName = `${hostName}_${Date.now() % 100000}.${targetExt}`;
      }

      const safeThumb =
        options?.thumbnailUrl && /^https?:\/\//i.test(options.thumbnailUrl) ? options.thumbnailUrl : null;

      const id = crypto.randomUUID();
      const initialRecord: RealDownloadRecord = {
        id,
        fileName,
        originalUrl: cleanUrl,
        category: resolvedCategory,
        quality: resolvedQuality,
        thumbnailUrl: safeThumb,
        downloadedBytes: 0,
        totalBytes: 0,
        state: 'RUNNING',
        statusText: 'جاري التحليل والتنزيل الفعلي...',
        timestamp: Date.now(),
      };

      setDownloads((prev) => [initialRecord, ...prev]);
      showToast(`بدأ التنزيل الفعلي: ${fileName} 📥`);

      const saveWebPageExport = async (fmtExt: string) => {
        const baseName = fileName.replace(/\.[a-z0-9]{2,5}$/i, '');
        if (fmtExt === 'pdf') {
          const jsonRes = await fetch(
            `/api/website-export?url=${encodeURIComponent(cleanUrl)}&format=json&filename=${encodeURIComponent(baseName)}`
          );
          if (!jsonRes.ok) {
            throw new Error(`HTTP ${jsonRes.status}`);
          }
          const exported = (await jsonRes.json()) as {
            title?: string;
            url?: string;
            analysis?: {
              kindLabelAr?: string;
              detectedTools?: string[];
              wordCount?: number;
              linksCount?: number;
            };
            text?: string;
          };
          const pdfBlob = buildPdfBlobFromText({
            title: exported.title || baseName,
            url: exported.url || cleanUrl,
            metaLines: [
              `النوع: ${exported.analysis?.kindLabelAr || 'موقع ويب'}`,
              `الأدوات: ${(exported.analysis?.detectedTools || []).join('، ')}`,
              `الكلمات: ${exported.analysis?.wordCount || 0} | الروابط: ${exported.analysis?.linksCount || 0}`,
            ],
            bodyText: exported.text || '',
          });
          const pdfFileName = `${baseName}.pdf`;
          const blobKey = `dl_${id}`;
          await saveBlobToDb(blobKey, pdfBlob);
          triggerBrowserFileSave(pdfBlob, pdfFileName);
          return {
            blob: pdfBlob,
            finalFileName: pdfFileName,
            finalCategory: 'WEB_PAGE' as MediaDownloadCategory,
            contentType: 'application/pdf',
            blobKey,
          };
        }

        const exportRes = await fetch(
          `/api/website-export?url=${encodeURIComponent(cleanUrl)}&format=${encodeURIComponent(fmtExt)}&filename=${encodeURIComponent(baseName)}&download=1`
        );
        if (!exportRes.ok) {
          throw new Error(`HTTP ${exportRes.status}`);
        }
        const exportBlob = await exportRes.blob();
        const serverName = exportRes.headers.get('X-Resolved-Filename');
        const resolvedName = serverName ? decodeURIComponent(serverName) : `${baseName}.${fmtExt}`;
        const blobKey = `dl_${id}`;
        await saveBlobToDb(blobKey, exportBlob);
        triggerBrowserFileSave(exportBlob, resolvedName);
        return {
          blob: exportBlob,
          finalFileName: resolvedName,
          finalCategory: (resolvedCategory === 'DOCUMENT' ? 'DOCUMENT' : 'WEB_PAGE') as MediaDownloadCategory,
          contentType: exportRes.headers.get('content-type') || exportBlob.type,
          blobKey,
        };
      };

      try {
        if (options?.isWebPage || resolvedCategory === 'WEB_PAGE') {
          const webFmt = explicitExt || targetExt || 'txt';
          const result = await saveWebPageExport(webFmt);
          setDownloads((prev) =>
            prev.map((r) =>
              r.id === id
                ? {
                    ...r,
                    fileName: result.finalFileName,
                    category: result.finalCategory,
                    downloadedBytes: result.blob.size,
                    totalBytes: result.blob.size,
                    state: 'COMPLETED',
                    statusText: 'تم تحليل وتنزيل الموقع بنجاح ✓',
                    blobKey: result.blobKey,
                    mimeType: result.contentType,
                  }
                : r
            )
          );
          showToast(`اكتمل تنزيل الموقع: ${result.finalFileName} ✓`);
          return;
        }

        if (options?.extractAudioFromVideo) {
          const audFmt =
            explicitExt && /^(mp3|m4a|aac|wav|flac)$/i.test(explicitExt)
              ? explicitExt.toLowerCase()
              : 'mp3';
          const audBitrate = options.audioBitrate || '192k';
          const baseName = fileName.replace(/\.[a-z0-9]{2,5}$/i, '');
          const extractUrl = `/api/extract-audio?url=${encodeURIComponent(cleanUrl)}&format=${encodeURIComponent(audFmt)}&bitrate=${encodeURIComponent(audBitrate)}&filename=${encodeURIComponent(baseName)}`;
          const extractRes = await fetch(extractUrl);
          if (!extractRes.ok) {
            const errPayload = await extractRes.json().catch(() => null);
            throw new Error(errPayload?.error || `تعذر استخراج الصوت (HTTP ${extractRes.status})`);
          }
          const audioBlob = await extractRes.blob();
          const serverName = extractRes.headers.get('X-Resolved-Filename');
          const resolvedName = serverName ? decodeURIComponent(serverName) : `${baseName}.${audFmt}`;
          const blobKey = `dl_${id}`;
          await saveBlobToDb(blobKey, audioBlob);
          triggerBrowserFileSave(audioBlob, resolvedName);
          setDownloads((prev) =>
            prev.map((r) =>
              r.id === id
                ? {
                    ...r,
                    fileName: resolvedName,
                    category: 'AUDIO',
                    quality: audFmt.toUpperCase(),
                    downloadedBytes: audioBlob.size,
                    totalBytes: audioBlob.size,
                    state: 'COMPLETED',
                    statusText: 'تم استخراج وتنزيل الصوت بنجاح ✓',
                    blobKey,
                    mimeType: extractRes.headers.get('content-type') || audioBlob.type || 'audio/mpeg',
                  }
                : r
            )
          );
          showToast(`تم استخراج وتنزيل الصوت: ${resolvedName} 🎵`);
          return;
        }

        let res: Response | null = null;
        let isHtmlFallback = false;
        try {
          res = await fetch(cleanUrl, { mode: 'cors' });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (ct.includes('text/html')) {
            isHtmlFallback = true;
          }
        } catch {
          const proxyUrl = `/api/media-proxy?url=${encodeURIComponent(cleanUrl)}&filename=${encodeURIComponent(fileName)}&download=1`;
          res = await fetch(proxyUrl);
          if (res.status === 422) {
            isHtmlFallback = true;
          } else if (!res.ok) {
            const errPayload = await res.json().catch(() => null);
            throw new Error(errPayload?.error || `HTTP ${res.status}`);
          }
        }

        if (isHtmlFallback || (res.headers.get('content-type') || '').toLowerCase().includes('text/html')) {
          const webFmt = isWebExportFormat && explicitExt ? explicitExt : 'txt';
          const result = await saveWebPageExport(webFmt);
          setDownloads((prev) =>
            prev.map((r) =>
              r.id === id
                ? {
                    ...r,
                    fileName: result.finalFileName,
                    category: 'WEB_PAGE',
                    quality: webFmt.toUpperCase(),
                    downloadedBytes: result.blob.size,
                    totalBytes: result.blob.size,
                    state: 'COMPLETED',
                    statusText: 'تم تنزيل الموقع بنجاح ✓',
                    blobKey: result.blobKey,
                    mimeType: result.contentType,
                  }
                : r
            )
          );
          showToast(`تم تنزيل صفحة الويب بصيغة ${webFmt.toUpperCase()}: ${result.finalFileName} ✓`);
          return;
        }

        const contentType = res.headers.get('content-type') || undefined;
        const contentLength = Number(res.headers.get('content-length') || '0');
        const finalCategory = category || detectCategory(cleanUrl, contentType, fileName);
        const resolvedExtAfterMime = resolveTargetExtension(
          finalCategory,
          resolvedQuality,
          urlPathName,
          contentType,
          explicitExt
        );
        const finalFileName = /\.[a-z0-9]{2,5}$/i.test(fileName)
          ? fileName
          : `${fileName}.${resolvedExtAfterMime}`;

        const reader = res.body?.getReader();
        let downloaded = 0;
        const chunks: BlobPart[] = [];
        if (reader) {
          let lastEmit = 0;
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              chunks.push(value);
              downloaded += value.byteLength;
              const now = Date.now();
              if (now - lastEmit > 250) {
                lastEmit = now;
                setDownloads((prev) =>
                  prev.map((r) =>
                    r.id === id
                      ? {
                          ...r,
                          downloadedBytes: downloaded,
                          totalBytes: contentLength,
                          statusText:
                            contentLength > 0
                              ? `جاري التحميل (${Math.round((downloaded * 100) / contentLength)}%)`
                              : 'جاري التنزيل...',
                        }
                      : r
                  )
                );
              }
            }
          }
        }
        const blob = chunks.length > 0 ? new Blob(chunks, { type: contentType }) : await res.blob();
        const blobKey = `dl_${id}`;
        await saveBlobToDb(blobKey, blob);
        triggerBrowserFileSave(blob, finalFileName);

        setDownloads((prev) =>
          prev.map((r) =>
            r.id === id
              ? {
                  ...r,
                  fileName: finalFileName,
                  category: finalCategory,
                  downloadedBytes: blob.size,
                  totalBytes: blob.size,
                  state: 'COMPLETED',
                  statusText: 'تم التنزيل والحفظ ✓',
                  blobKey,
                  mimeType: contentType || blob.type,
                }
              : r
          )
        );
        showToast(`اكتمل التنزيل: ${finalFileName} ✓`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'تعذر تنزيل الرابط';
        setDownloads((prev) =>
          prev.map((r) =>
            r.id === id
              ? {
                  ...r,
                  state: 'FAILED',
                  statusText: msg,
                  errorDetail: msg,
                }
              : r
          )
        );
        showToast(msg);
      }
    },
    [showToast]
  );

  const saveDownloadToDevice = useCallback(
    async (record: RealDownloadRecord) => {
      try {
        if (record.blobKey) {
          const blob = await getBlobFromDb(record.blobKey);
          if (blob) {
            triggerBrowserFileSave(blob, record.fileName);
            showToast(`تم حفظ "${record.fileName}" على الجهاز 📥`);
            return;
          }
        }
        const a = document.createElement('a');
        a.href = `/api/media-proxy?url=${encodeURIComponent(record.originalUrl)}&filename=${encodeURIComponent(record.fileName)}&download=1`;
        a.download = record.fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        showToast(`بدأ تنزيل "${record.fileName}" إلى الجهاز 📥`);
      } catch {
        showToast('تعذر حفظ الملف على الجهاز');
      }
    },
    [showToast]
  );

  const removeDownloadRecord = useCallback(
    async (record: RealDownloadRecord) => {
      if (record.blobKey) {
        await deleteBlobFromDb(record.blobKey).catch(() => {});
      }
      setDownloads((prev) => prev.filter((r) => r.id !== record.id));
      showToast('تم حذف العنصر من التنزيلات');
    },
    [showToast]
  );

  const toggle24HourFormat = useCallback(
    (enabled: boolean) => {
      setIs24HourFormat(enabled);
      const raw = enabled ? 'تم التبديل إلى نظام 24 ساعة (00:00 - 23:59) ⏰' : 'تم التبديل إلى نظام 12 ساعة (ص / م) ⏰';
      showToast(formatNumerals(raw, useArabicNumerals));
    },
    [showToast, useArabicNumerals]
  );

  const toggleArabicNumerals = useCallback(() => {
    setUseArabicNumerals((prev) => {
      const next = !prev;
      setAllWidgets((widgets) => widgets.map((w) => ({ ...w, numeralMode: null })));
      showToast(
        next ? 'تم تفعيل الأرقام العربية (١٢٣٤) في كامل التطبيق 🔢' : 'تم تفعيل الأرقام الإنجليزية (1234) في كامل التطبيق 🔢'
      );
      return next;
    });
  }, [showToast]);

  const setAppLanguage = useCallback(
    (lang: AppLanguage) => {
      setAppLanguageState(lang);
      showToast(lang === 'en' ? 'Language applied: English 🌐' : 'تم تطبيق اللغة العربية في التطبيق 🌐');
    },
    [showToast]
  );

  return (
    <AppContext.Provider
      value={{
        screenStack,
        currentScreen,
        navigateTo,
        navigateBack,
        isSideNavOpen,
        openSideNav,
        closeSideNav,
        toggleSideNav,
        allWidgets,
        activeLauncherWidget,
        searchQuery,
        selectedFilterType,
        selectedCategoryFilter,
        setSearchQuery,
        setFilterType,
        setCategoryFilter,
        saveWidget,
        setActiveForLauncher,
        pinToHomeScreen,
        incrementCounter,
        toggleFavoriteWidget,
        toggleShoppingItemDone,
        clearCompletedShoppingItems,
        toggleReminderItemDone,
        toggleHabitItemDone,
        resetWidgetsToCatalog,
        deleteWidget,
        duplicateWidget,
        importWidgetFromJson,
        copyWidgetJsonToClipboard,
        exportWidgetJsonFile,
        wallpaper,
        favoriteWallpaperIds,
        savedWallpaperIds,
        recentWallpaperIds,
        toggleFavoriteWallpaper,
        toggleSavedWallpaper,
        recordRecentWallpaper,
        updateWallpaper,
        setExternalWallpaperUri,
        shortcuts,
        notificationShortcutsEnabled,
        pinnedNotificationShortcuts,
        addShortcut,
        updateShortcut,
        deleteShortcut,
        toggleShortcutActive,
        setShortcutLayer,
        toggleHideShortcut,
        launchAppShortcut,
        toggleNotificationShortcuts,
        togglePinnedNotificationShortcut,
        alerts,
        addOrUpdateAlert,
        deleteAlert,
        toggleAlert,
        testTriggerAlert,
        vaultPin,
        setVaultPin,
        vaultItems,
        importVaultFile,
        importExistingBlobToVault,
        deleteVaultItem,
        downloads,
        startRealDownload,
        saveDownloadToDevice,
        removeDownloadRecord,
        is24HourFormat,
        useArabicNumerals,
        appLanguage,
        toggle24HourFormat,
        toggleArabicNumerals,
        setAppLanguage,
        toastMessage,
        showToast,
        clearToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
