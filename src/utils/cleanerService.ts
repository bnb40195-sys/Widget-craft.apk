export type CleanerCategoryId =
  | 'football_cache'
  | 'football_media_cache'
  | 'browser_junk'
  | 'wallpaper_recent'
  | 'security_history'
  | 'orphan_blobs'
  | 'legacy_keys'
  | 'web_cache_api';

export interface CleanerCategoryReport {
  id: CleanerCategoryId;
  title: string;
  description: string;
  itemCount: number;
  sizeBytes: number;
  defaultSelected: boolean;
  safeTag: string;
  keys: string[];
}

export interface CleanerScanSummary {
  categories: CleanerCategoryReport[];
  totalJunkBytes: number;
  totalJunkItems: number;
  storageUsedBytes: number | null;
  storageQuotaBytes: number | null;
  localStorageTotalBytes: number;
  indexedDbTotalBytes: number;
  indexedDbCount: number;
  protectedCount: number;
  scannedAt: number;
}

export interface CleanerLastRun {
  freedBytes: number;
  removedItems: number;
  cleanedAt: number;
}

const DB_NAME = 'themat_studio_blobs_db';
const STORE_NAME = 'blobs';
const LAST_CLEAN_KEY = 'themat_cleaner_last_v1';

// Active non-cache keys that must never be flagged as legacy junk
const PROTECTED_LOCAL_KEYS = new Set<string>([
  'themat_widgets_v3',
  'themat_wallpaper_v1',
  'themat_wallpaper_favs_v1',
  'themat_wallpaper_saved_v1',
  'themat_shortcuts_v1',
  'themat_alerts_v1',
  'themat_vault_pin_v1',
  'themat_vault_items_v1',
  'themat_downloads_v1',
  'themat_notif_shortcuts_enabled_v1',
  'themat_pinned_notif_shortcuts_v1',
  'themat_is_24h_v1',
  'themat_arabic_numerals_v1',
  'themat_app_language_v1',
  'themat_quick_controls_v1',
  'themat_browser_v2_bookmarks',
  'themat_browser_v2_groups',
  'themat_browser_v2_settings',
  'themat_audio_library_v1',
  'themat_floating_prefs_v1',
  'themat_app_converter_v1',
  'themat_control_center_v1',
  'themat_keyboard_studio_v1',
  LAST_CLEAN_KEY,
]);

function byteSizeOfString(str: string): number {
  try {
    return new Blob([str]).size;
  } catch {
    return str.length * 2;
  }
}

export function formatCleanerBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 بايت';
  if (bytes < 1024) return `${Math.round(bytes)} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} ك.ب`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} م.ب`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} ج.ب`;
}

export function getLastCleanRun(): CleanerLastRun | null {
  try {
    const raw = localStorage.getItem(LAST_CLEAN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CleanerLastRun>;
    if (typeof parsed.freedBytes !== 'number' || typeof parsed.cleanedAt !== 'number') return null;
    return {
      freedBytes: parsed.freedBytes,
      removedItems: typeof parsed.removedItems === 'number' ? parsed.removedItems : 0,
      cleanedAt: parsed.cleanedAt,
    };
  } catch {
    return null;
  }
}

function saveLastCleanRun(run: CleanerLastRun) {
  try {
    localStorage.setItem(LAST_CLEAN_KEY, JSON.stringify(run));
  } catch {
    // ignore
  }
}

function collectReferencedBlobKeys(): Set<string> {
  const refs = new Set<string>();
  const addFromJson = (storageKey: string, field: string) => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item[field] === 'string' && item[field]) {
            refs.add(item[field]);
          }
        }
      } else if (parsed && Array.isArray(parsed.tracks)) {
        for (const track of parsed.tracks) {
          if (track && typeof track[field] === 'string' && track[field]) {
            refs.add(track[field]);
          }
        }
      }
    } catch {
      // ignore malformed JSON
    }
  };

  addFromJson('themat_vault_items_v1', 'blobKey');
  addFromJson('themat_downloads_v1', 'blobKey');
  addFromJson('themat_audio_library_v1', 'idbKey');
  return refs;
}

async function openBlobsDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return null;
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function inspectIndexedDbBlobs(): Promise<{
  totalBytes: number;
  totalCount: number;
  orphanKeys: string[];
  orphanBytes: number;
}> {
  const db = await openBlobsDb();
  if (!db) return { totalBytes: 0, totalCount: 0, orphanKeys: [], orphanBytes: 0 };

  const activeRefs = collectReferencedBlobKeys();

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.openCursor();
      let totalBytes = 0;
      let totalCount = 0;
      const orphanKeys: string[] = [];
      let orphanBytes = 0;

      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          db.close();
          resolve({ totalBytes, totalCount, orphanKeys, orphanBytes });
          return;
        }
        const key = String(cursor.key);
        const val = cursor.value as Blob | undefined;
        const size = val && typeof val.size === 'number' ? val.size : 0;
        totalBytes += size;
        totalCount += 1;
        if (!activeRefs.has(key)) {
          orphanKeys.push(key);
          orphanBytes += size;
        }
        cursor.continue();
      };
      req.onerror = () => {
        db.close();
        resolve({ totalBytes: 0, totalCount: 0, orphanKeys: [], orphanBytes: 0 });
      };
    } catch {
      db.close();
      resolve({ totalBytes: 0, totalCount: 0, orphanKeys: [], orphanBytes: 0 });
    }
  });
}

async function deleteIndexedDbKeys(keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const db = await openBlobsDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const k of keys) {
        store.delete(k);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

async function inspectWebCacheApi(): Promise<{ names: string[]; count: number; approxBytes: number }> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { names: [], count: 0, approxBytes: 0 };
  }
  try {
    const names = await window.caches.keys();
    let count = 0;
    let approxBytes = 0;
    for (const name of names) {
      const cache = await window.caches.open(name);
      const reqs = await cache.keys();
      count += reqs.length;
      for (const req of reqs.slice(0, 60)) {
        const res = await cache.match(req);
        if (!res) continue;
        const len = Number(res.headers.get('content-length') || 0);
        if (len > 0) {
          approxBytes += len;
        } else {
          const blob = await res.clone().blob().catch(() => null);
          approxBytes += blob?.size ?? 0;
        }
      }
    }
    return { names, count, approxBytes };
  } catch {
    return { names: [], count: 0, approxBytes: 0 };
  }
}

export async function scanAppJunk(): Promise<CleanerScanSummary> {
  const footballKeys: string[] = [];
  let footballBytes = 0;

  const mediaKeys: string[] = [];
  let mediaBytes = 0;

  const browserKeys: string[] = [];
  let browserItems = 0;
  let browserBytes = 0;

  const wallpaperRecentKeys: string[] = [];
  let wallpaperRecentItems = 0;
  let wallpaperRecentBytes = 0;

  const securityHistoryKeys: string[] = [];
  let securityHistoryItems = 0;
  let securityHistoryBytes = 0;

  const legacyKeys: string[] = [];
  let legacyBytes = 0;

  let localStorageTotalBytes = 0;
  let protectedCount = 0;

  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (!key) continue;
    const raw = localStorage.getItem(key) || '';
    const size = byteSizeOfString(key) + byteSizeOfString(raw);
    localStorageTotalBytes += size;

    if (
      key.startsWith('themat_matches_day_') ||
      key.startsWith('themat_standings_') ||
      key.startsWith('themat_match_details_') ||
      key.startsWith('themat_championships_catalog_')
    ) {
      footballKeys.push(key);
      footballBytes += size;
    } else if (key.startsWith('themat_fm2_') || key.startsWith('themat_fm_')) {
      mediaKeys.push(key);
      mediaBytes += size;
    } else if (key === 'themat_browser_v2_history' || key === 'themat_browser_v2_recent_closed') {
      browserKeys.push(key);
      browserBytes += size;
      try {
        const parsed = JSON.parse(raw);
        browserItems += Array.isArray(parsed) ? parsed.length : 1;
      } catch {
        browserItems += 1;
      }
    } else if (key === 'themat_wallpaper_recent_v1') {
      wallpaperRecentKeys.push(key);
      wallpaperRecentBytes += size;
      try {
        const parsed = JSON.parse(raw);
        wallpaperRecentItems += Array.isArray(parsed) ? parsed.length : 1;
      } catch {
        wallpaperRecentItems += 1;
      }
    } else if (key === 'themat_security_scans_v1') {
      securityHistoryKeys.push(key);
      securityHistoryBytes += size;
      try {
        const parsed = JSON.parse(raw);
        securityHistoryItems += Array.isArray(parsed) ? parsed.length : 1;
      } catch {
        securityHistoryItems += 1;
      }
    } else if (PROTECTED_LOCAL_KEYS.has(key)) {
      protectedCount += 1;
    } else if (key.startsWith('themat_')) {
      legacyKeys.push(key);
      legacyBytes += size;
    }
  }

  const [idbInfo, cacheInfo, estimate] = await Promise.all([
    inspectIndexedDbBlobs(),
    inspectWebCacheApi(),
    navigator.storage?.estimate ? navigator.storage.estimate().catch(() => null) : Promise.resolve(null),
  ]);

  const categories: CleanerCategoryReport[] = [
    {
      id: 'football_cache',
      title: 'ذاكرة المباريات المؤقتة',
      description: 'نتائج الأيام السابقة وجداول الترتيب والتشكيلات المخزّنة مؤقتاً (يتم تحديثها تلقائياً عند الفتح).',
      itemCount: footballKeys.length,
      sizeBytes: footballBytes,
      defaultSelected: true,
      safeTag: 'آمن تماماً',
      keys: footballKeys,
    },
    {
      id: 'football_media_cache',
      title: 'ذاكرة صور اللاعبين والشعارات',
      description: 'روابط صور اللاعبين وشعارات الأندية المحفوظة لتسريع العرض (تُجلب مجدداً عند الحاجة).',
      itemCount: mediaKeys.length,
      sizeBytes: mediaBytes,
      defaultSelected: true,
      safeTag: 'آمن تماماً',
      keys: mediaKeys,
    },
    {
      id: 'browser_junk',
      title: 'سجل المتصفح والتبويبات المغلقة',
      description: 'سجل الصفحات التي تمت زيارتها والتبويبات المغلقة مؤخراً (دون مساس بالإشارات المرجعية).',
      itemCount: browserItems,
      sizeBytes: browserBytes,
      defaultSelected: true,
      safeTag: 'آمن',
      keys: browserKeys,
    },
    {
      id: 'orphan_blobs',
      title: 'ملفات يتيمة غير مستخدمة',
      description: 'ملفات مؤقتة باقية في قاعدة البيانات ولم تعد مرتبطة بالخزنة أو التنزيلات أو مشغل الأصوات.',
      itemCount: idbInfo.orphanKeys.length,
      sizeBytes: idbInfo.orphanBytes,
      defaultSelected: true,
      safeTag: 'تنظيف عميق',
      keys: idbInfo.orphanKeys,
    },
    {
      id: 'wallpaper_recent',
      title: 'الخلفيات المشاهدة مؤخراً',
      description: 'قائمة الخلفيات التي تمت معاينتها مؤخراً (دون حذف المفضلة أو الخلفية الحالية).',
      itemCount: wallpaperRecentItems,
      sizeBytes: wallpaperRecentBytes,
      defaultSelected: true,
      safeTag: 'آمن تماماً',
      keys: wallpaperRecentKeys,
    },
    {
      id: 'legacy_keys',
      title: 'بقايا نسخ سابقة من التطبيق',
      description: 'مفاتيح تخزين قديمة لم تعد مستخدمة من الإصدار الحالي.',
      itemCount: legacyKeys.length,
      sizeBytes: legacyBytes,
      defaultSelected: true,
      safeTag: 'آمن تماماً',
      keys: legacyKeys,
    },
    {
      id: 'web_cache_api',
      title: 'الذاكرة المؤقتة للمتصفح (Cache)',
      description: 'ملفات التخزين المؤقت المحفوظة في ذاكرة المتصفح لتسريع التحميل.',
      itemCount: cacheInfo.count,
      sizeBytes: cacheInfo.approxBytes,
      defaultSelected: true,
      safeTag: 'آمن تماماً',
      keys: cacheInfo.names,
    },
    {
      id: 'security_history',
      title: 'سجل تقارير الفحص الأمني',
      description: 'نتائج الفحوصات الأمنية السابقة المخزنة محلياً.',
      itemCount: securityHistoryItems,
      sizeBytes: securityHistoryBytes,
      defaultSelected: false,
      safeTag: 'اختياري',
      keys: securityHistoryKeys,
    },
  ];

  const totalJunkBytes = categories.reduce((sum, c) => sum + c.sizeBytes, 0);
  const totalJunkItems = categories.reduce((sum, c) => sum + c.itemCount, 0);

  return {
    categories,
    totalJunkBytes,
    totalJunkItems,
    storageUsedBytes: typeof estimate?.usage === 'number' ? estimate.usage : null,
    storageQuotaBytes: typeof estimate?.quota === 'number' ? estimate.quota : null,
    localStorageTotalBytes,
    indexedDbTotalBytes: idbInfo.totalBytes,
    indexedDbCount: idbInfo.totalCount,
    protectedCount,
    scannedAt: Date.now(),
  };
}

export async function cleanSelectedCategories(
  summary: CleanerScanSummary,
  selectedIds: Set<CleanerCategoryId>
): Promise<{ freedBytes: number; removedItems: number }> {
  let freedBytes = 0;
  let removedItems = 0;

  for (const cat of summary.categories) {
    if (!selectedIds.has(cat.id) || (cat.itemCount === 0 && cat.keys.length === 0)) {
      continue;
    }

    if (cat.id === 'orphan_blobs') {
      await deleteIndexedDbKeys(cat.keys);
    } else if (cat.id === 'web_cache_api') {
      if (typeof window !== 'undefined' && 'caches' in window) {
        for (const name of cat.keys) {
          await window.caches.delete(name).catch(() => {});
        }
      }
    } else {
      for (const k of cat.keys) {
        try {
          localStorage.removeItem(k);
        } catch {
          // ignore
        }
      }
    }

    freedBytes += cat.sizeBytes;
    removedItems += cat.itemCount;
  }

  if (freedBytes > 0 || removedItems > 0) {
    saveLastCleanRun({
      freedBytes,
      removedItems,
      cleanedAt: Date.now(),
    });
  }

  return { freedBytes, removedItems };
}
