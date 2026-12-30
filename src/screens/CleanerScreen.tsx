import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Cpu,
  Database,
  Gauge,
  Globe,
  HardDrive,
  History,
  Image as ImageIcon,
  Layers,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  Wifi,
  Zap,
} from 'lucide-react';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import { useApp } from '../store/AppContext';
import {
  CleanerCategoryId,
  CleanerLastRun,
  CleanerScanSummary,
  cleanSelectedCategories,
  formatCleanerBytes,
  getLastCleanRun,
  scanAppJunk,
} from '../utils/cleanerService';
import { formatNumerals } from '../utils/numeralFormatter';
import { SecurityScannerScreen } from './SecurityScannerScreen';

export type CleanerHubTab = 'clean' | 'security' | 'boost';

interface QuickVirusIssue {
  id: string;
  title: string;
  detail: string;
  severity: 'HIGH' | 'MEDIUM' | 'INFO';
}

interface QuickVirusReport {
  checkedAt: number;
  downloadsChecked: number;
  bookmarksChecked: number;
  storageKeysChecked: number;
  score: number;
  issues: QuickVirusIssue[];
}

interface PerformanceSnapshot {
  jsHeapUsedBytes: number | null;
  jsHeapLimitBytes: number | null;
  cpuCores: number | null;
  deviceMemoryGb: number | null;
  connectionType: string | null;
  activeWidgets: number;
  activeShortcuts: number;
  junkBytes: number;
  junkItems: number;
}

function getCategoryIcon(id: CleanerCategoryId) {
  switch (id) {
    case 'football_cache':
      return Trophy;
    case 'football_media_cache':
      return ImageIcon;
    case 'browser_junk':
      return Globe;
    case 'orphan_blobs':
      return Database;
    case 'wallpaper_recent':
      return Sparkles;
    case 'legacy_keys':
      return Layers;
    case 'web_cache_api':
      return HardDrive;
    case 'security_history':
      return History;
  }
}

const RISKY_EXT_RE = /\.(exe|bat|cmd|msi|scr|vbs|js|jar|ps1|hta|pif|com|reg|apk|xapk)$/i;
const DOUBLE_EXT_RE = /\.(pdf|jpg|jpeg|png|mp4|doc|docx|txt)\.(exe|bat|cmd|scr|vbs|js|apk)$/i;

function readBrowserPerfMetrics(): {
  jsHeapUsedBytes: number | null;
  jsHeapLimitBytes: number | null;
  cpuCores: number | null;
  deviceMemoryGb: number | null;
  connectionType: string | null;
} {
  const perf = performance as Performance & {
    memory?: { usedJSHeapSize?: number; jsHeapSizeLimit?: number };
  };
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { effectiveType?: string };
  };
  return {
    jsHeapUsedBytes:
      typeof perf?.memory?.usedJSHeapSize === 'number' ? perf.memory.usedJSHeapSize : null,
    jsHeapLimitBytes:
      typeof perf?.memory?.jsHeapSizeLimit === 'number' ? perf.memory.jsHeapSizeLimit : null,
    cpuCores:
      typeof nav?.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null,
    deviceMemoryGb: typeof nav?.deviceMemory === 'number' ? nav.deviceMemory : null,
    connectionType:
      typeof nav?.connection?.effectiveType === 'string'
        ? nav.connection.effectiveType.toUpperCase()
        : null,
  };
}

export const CleanerScreen: React.FC<{ initialTab?: CleanerHubTab }> = ({
  initialTab = 'clean',
}) => {
  const {
    downloads,
    allWidgets,
    shortcuts,
    navigateBack,
    showToast,
    useArabicNumerals,
  } = useApp();
  const fmt = (v: string | number) => formatNumerals(v, useArabicNumerals);

  const [activeTab, setActiveTab] = useState<CleanerHubTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // --- Cleaner State ---
  const [summary, setSummary] = useState<CleanerScanSummary | null>(null);
  const [selected, setSelected] = useState<Set<CleanerCategoryId>>(new Set());
  const [isScanning, setIsScanning] = useState(true);
  const [isCleaning, setIsCleaning] = useState(false);
  const [lastRun, setLastRun] = useState<CleanerLastRun | null>(() => getLastCleanRun());
  const [justCleanedBanner, setJustCleanedBanner] = useState<{
    freedBytes: number;
    removedItems: number;
  } | null>(null);

  // --- Antivirus Quick Audit State ---
  const [isVirusScanning, setIsVirusScanning] = useState(false);
  const [virusReport, setVirusReport] = useState<QuickVirusReport | null>(null);

  // --- Speed Boost State ---
  const [isBoosting, setIsBoosting] = useState(false);
  const [boostResult, setBoostResult] = useState<{
    freedBytes: number;
    removedItems: number;
    durationMs: number;
    beforeHeap: number | null;
    afterHeap: number | null;
  } | null>(null);
  const [perfSnap, setPerfSnap] = useState<PerformanceSnapshot>(() => {
    const m = readBrowserPerfMetrics();
    return {
      ...m,
      activeWidgets: allWidgets.length,
      activeShortcuts: shortcuts.length,
      junkBytes: 0,
      junkItems: 0,
    };
  });

  const runScan = useCallback(async () => {
    setIsScanning(true);
    try {
      const result = await scanAppJunk();
      setSummary(result);
      setSelected(
        new Set(
          result.categories
            .filter((c) => c.defaultSelected && c.itemCount > 0)
            .map((c) => c.id)
        )
      );
      const m = readBrowserPerfMetrics();
      setPerfSnap({
        ...m,
        activeWidgets: allWidgets.length,
        activeShortcuts: shortcuts.length,
        junkBytes: result.totalJunkBytes,
        junkItems: result.totalJunkItems,
      });
    } finally {
      setIsScanning(false);
    }
  }, [allWidgets.length, shortcuts.length]);

  useEffect(() => {
    void runScan();
  }, [runScan]);

  const selectedStats = useMemo(() => {
    if (!summary) return { bytes: 0, items: 0, countCats: 0 };
    let bytes = 0;
    let items = 0;
    let countCats = 0;
    for (const c of summary.categories) {
      if (selected.has(c.id)) {
        bytes += c.sizeBytes;
        items += c.itemCount;
        countCats += 1;
      }
    }
    return { bytes, items, countCats };
  }, [summary, selected]);

  const toggleCategory = (id: CleanerCategoryId) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllAvailable = () => {
    if (!summary) return;
    const allIds = summary.categories.filter((c) => c.itemCount > 0).map((c) => c.id);
    if (selected.size === allIds.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(allIds));
    }
  };

  const handleCleanNow = async () => {
    if (!summary || selected.size === 0 || isCleaning) return;
    setIsCleaning(true);
    setJustCleanedBanner(null);
    try {
      const result = await cleanSelectedCategories(summary, selected);
      setJustCleanedBanner(result);
      setLastRun(getLastCleanRun());
      showToast(
        result.removedItems > 0
          ? `تم تنظيف ${fmt(result.removedItems)} عنصر وتحرير ${formatCleanerBytes(result.freedBytes)}`
          : 'المساحة نظيفة بالفعل'
      );
      await runScan();
    } finally {
      setIsCleaning(false);
    }
  };

  const handleQuickVirusScan = async () => {
    setIsVirusScanning(true);
    try {
      // Brief pause so user sees real audit progress cleanly
      await new Promise((r) => setTimeout(r, 450));

      const issues: QuickVirusIssue[] = [];
      let score = 100;

      // 1. Audit downloaded files for risky/double extensions or unencrypted HTTP sources
      for (const dl of downloads) {
        const name = (dl.fileName || '').trim();
        if (DOUBLE_EXT_RE.test(name)) {
          score -= 25;
          issues.push({
            id: `dbl_${dl.id}`,
            title: `امتداد مزدوج مشبوه: ${name}`,
            detail: 'قد يُستخدم هذا الأسلوب لتمويه ملف تنفيذي كصورة أو مستند. يُنصح بحذفه أو فحصه يدوياً.',
            severity: 'HIGH',
          });
        } else if (RISKY_EXT_RE.test(name)) {
          score -= 10;
          issues.push({
            id: `ext_${dl.id}`,
            title: `ملف تنفيذي أو حزمة تثبيت: ${name}`,
            detail: 'تأكد من موثوقية المصدر قبل فتح أو تثبيت هذا النوع من الملفات.',
            severity: 'MEDIUM',
          });
        }
        if (dl.originalUrl && dl.originalUrl.startsWith('http://')) {
          score -= 4;
          issues.push({
            id: `http_${dl.id}`,
            title: `رابط غير مشفر (HTTP): ${name}`,
            detail: 'تم تنزيل هذا العنصر عبر اتصال غير مشفر؛ يُفضّل استخدام روابط HTTPS.',
            severity: 'INFO',
          });
        }
      }

      // 2. Audit browser bookmarks stored in localStorage
      let bookmarksChecked = 0;
      try {
        const rawBookmarks = localStorage.getItem('themat_browser_v2_bookmarks');
        if (rawBookmarks) {
          const parsed = JSON.parse(rawBookmarks) as { url?: string; title?: string }[];
          if (Array.isArray(parsed)) {
            bookmarksChecked = parsed.length;
            for (const bm of parsed) {
              const u = (bm?.url || '').toLowerCase();
              if (u.startsWith('javascript:') || u.startsWith('data:')) {
                score -= 20;
                issues.push({
                  id: `bm_js_${bm.title || u}`,
                  title: `إشارة مرجعية غير آمنة: ${bm.title || 'رابط'}`,
                  detail: 'تحتوي على شيفرة مباشرة بدل رابط موقع قياسي.',
                  severity: 'HIGH',
                });
              } else if (u.startsWith('http://')) {
                score -= 3;
                issues.push({
                  id: `bm_http_${bm.title || u}`,
                  title: `موقع محفوظ بدون تشفير: ${bm.title || bm.url}`,
                  detail: 'يستخدم HTTP غير المشفر بدلاً من HTTPS.',
                  severity: 'INFO',
                });
              }
            }
          }
        }
      } catch {
        // ignore invalid json
      }

      // 3. Audit localStorage health (corrupted/oversized keys)
      const storageKeysChecked = localStorage.length;
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (!key) continue;
        const val = localStorage.getItem(key) || '';
        if (val.length > 1_500_000) {
          score -= 5;
          issues.push({
            id: `big_${key}`,
            title: 'بيانات مخزنة كبيرة الحجم',
            detail: `المفتاح (${key}) يستهلك نحو ${formatCleanerBytes(val.length)} مما قد يبطئ فتح التطبيق.`,
            severity: 'INFO',
          });
        }
      }

      const finalScore = Math.max(0, Math.min(100, score));
      setVirusReport({
        checkedAt: Date.now(),
        downloadsChecked: downloads.length,
        bookmarksChecked,
        storageKeysChecked,
        score: finalScore,
        issues,
      });

      showToast(
        issues.some((i) => i.severity === 'HIGH')
          ? `اكتمل الفحص — تم رصد ${fmt(issues.length)} ملاحظات تحتاج مراجعة`
          : 'اكتمل فحص الفيروسات والأمان — التطبيق سليم'
      );
    } finally {
      setIsVirusScanning(false);
    }
  };

  const handleSpeedBoost = async () => {
    if (isBoosting) return;
    setIsBoosting(true);
    setBoostResult(null);
    const started = performance.now();
    const beforeHeap = readBrowserPerfMetrics().jsHeapUsedBytes;
    try {
      const scanRes = await scanAppJunk();
      const autoIds = new Set<CleanerCategoryId>(
        scanRes.categories
          .filter((c) => c.defaultSelected && c.itemCount > 0)
          .map((c) => c.id)
      );
      let freedBytes = 0;
      let removedItems = 0;
      if (autoIds.size > 0) {
        const cleaned = await cleanSelectedCategories(scanRes, autoIds);
        freedBytes = cleaned.freedBytes;
        removedItems = cleaned.removedItems;
        setLastRun(getLastCleanRun());
      }

      // Refresh scan & performance snapshot
      await runScan();
      const afterMetrics = readBrowserPerfMetrics();
      const durationMs = Math.max(120, Math.round(performance.now() - started));

      setBoostResult({
        freedBytes,
        removedItems,
        durationMs,
        beforeHeap,
        afterHeap: afterMetrics.jsHeapUsedBytes,
      });

      showToast(
        freedBytes > 0
          ? `تم التسريع وتحرير ${formatCleanerBytes(freedBytes)} بنجاح`
          : 'الأداء ممتاز بالفعل ولا توجد ذاكرة مؤقتة معلّقة'
      );
    } finally {
      setIsBoosting(false);
    }
  };

  const storagePct = useMemo(() => {
    if (!summary?.storageUsedBytes || !summary?.storageQuotaBytes || summary.storageQuotaBytes <= 0) {
      return 0;
    }
    return Math.min(100, Math.max(1, Math.round((summary.storageUsedBytes / summary.storageQuotaBytes) * 100)));
  }, [summary]);

  const availableCatsCount = summary ? summary.categories.filter((c) => c.itemCount > 0).length : 0;

  const perfScore = useMemo(() => {
    let score = 100;
    if (perfSnap.junkBytes > 10 * 1024 * 1024) score -= 20;
    else if (perfSnap.junkBytes > 2 * 1024 * 1024) score -= 10;
    else if (perfSnap.junkBytes > 200 * 1024) score -= 4;
    if (perfSnap.jsHeapUsedBytes && perfSnap.jsHeapLimitBytes && perfSnap.jsHeapLimitBytes > 0) {
      const ratio = perfSnap.jsHeapUsedBytes / perfSnap.jsHeapLimitBytes;
      if (ratio > 0.7) score -= 20;
      else if (ratio > 0.45) score -= 10;
    }
    return Math.max(40, Math.min(100, score));
  }, [perfSnap]);

  return (
    <div dir="rtl" className="min-h-screen w-full bg-[#090B12] text-white flex flex-col">
      {/* Unified Header */}
      <header className="sticky top-0 z-30 bg-[#0D101A]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <SideMenuTrigger />
            <button
              type="button"
              onClick={navigateBack}
              className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-white shrink-0 cursor-pointer transition"
              aria-label="رجوع"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-black text-white truncate">
                المنظف والحماية والتسريع
              </h1>
              <p className="text-[11px] text-slate-400 truncate">
                تنظيف المهملات · فحص الفيروسات والأمان · تسريع الهاتف والأداء
              </p>
            </div>
          </div>

          {activeTab === 'clean' && (
            <button
              type="button"
              onClick={() => {
                setJustCleanedBanner(null);
                void runScan();
              }}
              disabled={isScanning || isCleaning}
              className="h-10 px-3.5 rounded-full bg-white/8 hover:bg-white/12 border border-white/10 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0 transition"
            >
              <RefreshCw className={`w-4 h-4 ${isScanning ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">إعادة الفحص</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-5 space-y-5 pb-12">
        {/* Top Unified Hub Tabs */}
        <div className="grid grid-cols-3 gap-2 p-1.5 rounded-2xl bg-[#131724] border border-white/10">
          {(
            [
              { id: 'clean', label: 'تنظيف المهملات', Icon: Trash2, activeCls: 'bg-cyan-400 text-[#04242E]' },
              { id: 'security', label: 'الفيروسات والأمان', Icon: ShieldCheck, activeCls: 'bg-emerald-400 text-[#042419]' },
              { id: 'boost', label: 'تسريع الهاتف', Icon: Zap, activeCls: 'bg-amber-400 text-[#261702]' },
            ] as {
              id: CleanerHubTab;
              label: string;
              Icon: React.ComponentType<{ className?: string }>;
              activeCls: string;
            }[]
          ).map(({ id, label, Icon, activeCls }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`py-2.5 px-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  active ? activeCls : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: JUNK CLEANER */}
        {activeTab === 'clean' && (
          <div className="space-y-5">
            <section className="rounded-3xl bg-gradient-to-br from-[#131C2B] via-[#121725] to-[#0E1E22] border border-white/10 p-6 shadow-2xl">
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div className="relative w-36 h-36 rounded-full flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                    <circle cx="60" cy="60" r="50" fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="10" />
                    <circle
                      cx="60"
                      cy="60"
                      r="50"
                      fill="none"
                      stroke={selectedStats.bytes > 0 ? '#06B6D4' : '#10B981'}
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={314.159}
                      strokeDashoffset={
                        summary && summary.totalJunkBytes > 0
                          ? 314.159 * (1 - Math.min(1, selectedStats.bytes / Math.max(1, summary.totalJunkBytes)))
                          : 0
                      }
                      className="transition-all duration-500"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                    {isScanning ? (
                      <Loader2 className="w-7 h-7 text-cyan-300 animate-spin" />
                    ) : selectedStats.items === 0 && (summary?.totalJunkItems ?? 0) === 0 ? (
                      <>
                        <CheckCircle2 className="w-7 h-7 text-emerald-400 mb-0.5" />
                        <span className="text-xs font-black text-emerald-300">نظيف تماماً</span>
                      </>
                    ) : (
                      <>
                        <span className="text-lg font-black text-white tabular-nums leading-tight">
                          {formatCleanerBytes(selectedStats.bytes)}
                        </span>
                        <span className="text-[10px] text-cyan-200/80 mt-0.5 tabular-nums">
                          {fmt(selectedStats.items)} عنصر محدد
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex-1 min-w-0 text-center sm:text-start space-y-3 w-full">
                  <div className="space-y-1">
                    <h2 className="text-xl sm:text-2xl font-black text-white">
                      {isScanning
                        ? 'جارٍ فحص المهملات...'
                        : (summary?.totalJunkItems ?? 0) === 0
                        ? 'التطبيق نظيف وخفيف'
                        : `تم العثور على ${formatCleanerBytes(summary?.totalJunkBytes ?? 0)}`}
                    </h2>
                    <p className="text-xs text-slate-300/85 leading-relaxed">
                      {lastRun
                        ? `آخر تنظيف: تم تحرير ${formatCleanerBytes(lastRun.freedBytes)} (${fmt(lastRun.removedItems)} عنصر) · ${new Date(lastRun.cleanedAt).toLocaleDateString('ar')}`
                        : 'اختر العناصر التي ترغب في تنظيفها دون التأثير على الخزنة السرية أو الويدجات أو الاختصارات.'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleCleanNow()}
                      disabled={isScanning || isCleaning || selectedStats.items === 0}
                      className="h-11 px-6 rounded-2xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-45 text-[#04242E] font-black text-sm flex items-center gap-2 cursor-pointer transition shadow-lg shadow-cyan-500/20"
                    >
                      {isCleaning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                      <span>
                        {isCleaning
                          ? 'جارٍ التنظيف...'
                          : selectedStats.items > 0
                          ? `تنظيف الآن (${formatCleanerBytes(selectedStats.bytes)})`
                          : 'لا توجد مهملات محددة'}
                      </span>
                    </button>

                    {availableCatsCount > 0 && (
                      <button
                        type="button"
                        onClick={selectAllAvailable}
                        className="h-11 px-4 rounded-2xl bg-white/8 hover:bg-white/12 border border-white/10 text-xs font-bold text-slate-200 cursor-pointer transition"
                      >
                        {selected.size === availableCatsCount ? 'إلغاء التحديد' : 'تحديد الكل'}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {summary && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-6 pt-5 border-t border-white/10">
                  <MiniStat label="التخزين السريع (Local)" value={formatCleanerBytes(summary.localStorageTotalBytes)} />
                  <MiniStat
                    label="ملفات قاعدة البيانات"
                    value={`${formatCleanerBytes(summary.indexedDbTotalBytes)} (${fmt(summary.indexedDbCount)})`}
                  />
                  <MiniStat
                    label="المستخدم من مساحة المتصفح"
                    value={summary.storageUsedBytes !== null ? formatCleanerBytes(summary.storageUsedBytes) : 'غير متاح'}
                  />
                  <MiniStat
                    label="السعة المتاحة للموقع"
                    value={
                      summary.storageQuotaBytes !== null
                        ? `${formatCleanerBytes(summary.storageQuotaBytes)}${storagePct > 0 ? ` (${fmt(storagePct)}%)` : ''}`
                        : 'غير متاح'
                    }
                  />
                </div>
              )}
            </section>

            {justCleanedBanner && (
              <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/35 px-4 py-3.5 flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                <div className="text-xs sm:text-sm font-bold text-emerald-100">
                  اكتمل التنظيف بنجاح — تم حذف {fmt(justCleanedBanner.removedItems)} عنصر وتحرير{' '}
                  {formatCleanerBytes(justCleanedBanner.freedBytes)}.
                </div>
              </div>
            )}

            <section className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-black text-slate-300">تفاصيل المهملات والذاكرة المؤقتة</h3>
                {summary && (
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {fmt(summary.totalJunkItems)} عنصر · {formatCleanerBytes(summary.totalJunkBytes)}
                  </span>
                )}
              </div>

              {isScanning && !summary ? (
                <div className="rounded-2xl bg-[#131724] border border-white/10 p-10 flex flex-col items-center gap-2 text-slate-400">
                  <Loader2 className="w-6 h-6 animate-spin text-cyan-300" />
                  <span className="text-xs font-bold">جارٍ قياس المساحة المستخدمة...</span>
                </div>
              ) : (
                summary?.categories.map((cat) => {
                  const Icon = getCategoryIcon(cat.id);
                  const isSelected = selected.has(cat.id);
                  const isEmpty = cat.itemCount === 0;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      disabled={isEmpty}
                      onClick={() => toggleCategory(cat.id)}
                      className={`w-full rounded-2xl p-4 border flex items-center gap-3.5 text-start transition ${
                        isEmpty
                          ? 'bg-[#111520]/60 border-white/5 opacity-60 cursor-default'
                          : isSelected
                          ? 'bg-cyan-500/10 border-cyan-400/40 cursor-pointer'
                          : 'bg-[#131724] border-white/10 hover:bg-[#191F30] cursor-pointer'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition ${
                          isEmpty
                            ? 'border-white/15 bg-white/5'
                            : isSelected
                            ? 'bg-cyan-400 border-cyan-400 text-[#04242E]'
                            : 'border-white/25 bg-transparent'
                        }`}
                      >
                        {isSelected && !isEmpty && <Check className="w-4 h-4 stroke-[3]" />}
                      </span>

                      <div className="w-10 h-10 rounded-xl bg-white/8 text-cyan-300 flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>

                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-white">{cat.title}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/8 text-slate-300">
                            {cat.safeTag}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-relaxed">{cat.description}</p>
                      </div>

                      <div className="text-end shrink-0 tabular-nums">
                        <div className={`text-xs sm:text-sm font-black ${isEmpty ? 'text-emerald-400' : 'text-white'}`}>
                          {isEmpty ? 'نظيف' : formatCleanerBytes(cat.sizeBytes)}
                        </div>
                        {!isEmpty && (
                          <div className="text-[10px] text-slate-400">{fmt(cat.itemCount)} عنصر</div>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </section>

            <section className="rounded-2xl bg-emerald-500/8 border border-emerald-400/20 p-4 flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-300 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="text-xs font-black text-emerald-200">
                  بياناتك المهمة محمية ولا يتم حذفها ({fmt(summary?.protectedCount ?? 0)} قسم نشط)
                </div>
                <p className="text-[11px] text-slate-300/85 leading-relaxed">
                  تبقى الويدجات، الاختصارات، الخزنة السرية ورمز PIN، الإعدادات، لوحة المفاتيح، مركز الإشعارات، ملفات الصوت، والمفضلة محفوظة بالكامل أثناء التنظيف.
                </p>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: ANTIVIRUS & EMBEDDED SECURITY SCANNER */}
        {activeTab === 'security' && (
          <div className="space-y-5">
            {/* Quick In-App Antivirus Audit Card */}
            <section className="rounded-3xl bg-gradient-to-br from-[#0E241C] via-[#121A24] to-[#131724] border border-emerald-500/25 p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
                    {isVirusScanning ? (
                      <Loader2 className="w-6 h-6 animate-spin" />
                    ) : virusReport && virusReport.issues.some((i) => i.severity === 'HIGH') ? (
                      <ShieldAlert className="w-6 h-6 text-rose-300" />
                    ) : (
                      <ShieldCheck className="w-6 h-6" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h2 className="text-base font-black text-white">فحص سريع من الفيروسات والملفات المشبوهة</h2>
                    <p className="text-xs text-slate-300/85 leading-relaxed">
                      يراجع تنزيلاتك، الإشارات المرجعية، وسلامة التخزين الداخلي لرصد الامتدادات المزدوجة أو الروابط غير الآمنة.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleQuickVirusScan()}
                  disabled={isVirusScanning}
                  className="h-11 px-5 rounded-2xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-60 text-[#042419] font-black text-xs sm:text-sm flex items-center justify-center gap-2 shrink-0 cursor-pointer transition"
                >
                  {isVirusScanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  <span>{isVirusScanning ? 'جارٍ الفحص...' : 'بدء فحص الفيروسات'}</span>
                </button>
              </div>

              {virusReport && (
                <div className="space-y-3 pt-3 border-t border-white/10">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <MiniStat label="مؤشر السلامة" value={`${fmt(virusReport.score)} / ١٠٠`} />
                    <MiniStat label="التنزيلات المفحوصة" value={`${fmt(virusReport.downloadsChecked)} ملف`} />
                    <MiniStat label="المواقع المحفوظة" value={`${fmt(virusReport.bookmarksChecked)} رابط`} />
                    <MiniStat label="أقسام التخزين" value={`${fmt(virusReport.storageKeysChecked)} قسم`} />
                  </div>

                  {virusReport.issues.length === 0 ? (
                    <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/30 p-3.5 flex items-center gap-2.5 text-xs font-bold text-emerald-200">
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                      <span>لم يتم العثور على ملفات أو روابط مشبوهة داخل بيانات التطبيق.</span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {virusReport.issues.map((issue) => (
                        <div
                          key={issue.id}
                          className={`rounded-2xl p-3 border flex items-start gap-2.5 ${
                            issue.severity === 'HIGH'
                              ? 'bg-rose-500/12 border-rose-400/35'
                              : issue.severity === 'MEDIUM'
                              ? 'bg-amber-500/12 border-amber-400/35'
                              : 'bg-white/5 border-white/10'
                          }`}
                        >
                          {issue.severity === 'HIGH' ? (
                            <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white">{issue.title}</div>
                            <div className="text-[11px] text-slate-300 mt-0.5">{issue.detail}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Full Embedded Security Scanner (URLs, Links, Videos, Images, Files) */}
            <div className="space-y-2">
              <div className="px-1 text-xs font-black text-slate-300">
                الفحص الأمني المتقدم (مواقع الاختراق، الروابط الملغمة، الفيديوهات، الصور والملفات)
              </div>
              <SecurityScannerScreen embedded />
            </div>
          </div>
        )}

        {/* TAB 3: PHONE & APP SPEED BOOST */}
        {activeTab === 'boost' && (
          <div className="space-y-5">
            <section className="rounded-3xl bg-gradient-to-br from-[#261D0D] via-[#151724] to-[#111827] border border-amber-400/25 p-6 shadow-2xl">
              <div className="flex flex-col sm:flex-row items-center gap-6">
                <div className="relative w-36 h-36 rounded-full flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                    <circle cx="60" cy="60" r="50" fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="10" />
                    <circle
                      cx="60"
                      cy="60"
                      r="50"
                      fill="none"
                      stroke={perfScore >= 85 ? '#10B981' : perfScore >= 65 ? '#F59E0B' : '#EF4444'}
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={314.159}
                      strokeDashoffset={314.159 * (1 - perfScore / 100)}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                    {isBoosting ? (
                      <Loader2 className="w-7 h-7 text-amber-300 animate-spin" />
                    ) : (
                      <>
                        <Gauge className="w-5 h-5 text-amber-300 mb-0.5" />
                        <span className="text-2xl font-black text-white tabular-nums">{fmt(perfScore)}%</span>
                        <span className="text-[10px] text-amber-200/80">كفاءة الأداء</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex-1 min-w-0 text-center sm:text-start space-y-3 w-full">
                  <div className="space-y-1">
                    <h2 className="text-xl sm:text-2xl font-black text-white">تسريع الهاتف وتحسين أداء التطبيق</h2>
                    <p className="text-xs text-slate-300/85 leading-relaxed">
                      ينظّف الذاكرة المؤقتة والملفات اليتيمة ومفاتيح التخزين القديمة تلقائياً لتسريع استجابة التطبيق وتقليل استهلاك المساحة.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleSpeedBoost()}
                      disabled={isBoosting}
                      className="h-11 px-6 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-[#261702] font-black text-sm flex items-center gap-2 cursor-pointer transition shadow-lg shadow-amber-500/20"
                    >
                      {isBoosting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                      <span>{isBoosting ? 'جارٍ التسريع والتحسين...' : 'تسريع وتحسين الآن'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {boostResult && (
                <div className="mt-5 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 px-4 py-3 flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                  <div className="text-xs font-bold text-emerald-100 leading-relaxed">
                    اكتمل التحسين في {fmt(boostResult.durationMs)} مللي ثانية — تم تحرير{' '}
                    {formatCleanerBytes(boostResult.freedBytes)} ({fmt(boostResult.removedItems)} عنصر مؤقت).
                  </div>
                </div>
              )}
            </section>

            {/* Real Device & Runtime Metrics */}
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl bg-[#131724] border border-white/10 p-4 space-y-1.5">
                <Cpu className="w-4 h-4 text-sky-400" />
                <div className="text-[10px] font-bold text-slate-400">أنوية المعالج</div>
                <div className="text-sm font-black text-white tabular-nums">
                  {perfSnap.cpuCores !== null ? `${fmt(perfSnap.cpuCores)} أنوية` : 'غير متاح'}
                </div>
              </div>

              <div className="rounded-2xl bg-[#131724] border border-white/10 p-4 space-y-1.5">
                <Activity className="w-4 h-4 text-emerald-400" />
                <div className="text-[10px] font-bold text-slate-400">ذاكرة الجهاز التقريبية</div>
                <div className="text-sm font-black text-white tabular-nums">
                  {perfSnap.deviceMemoryGb !== null ? `${fmt(perfSnap.deviceMemoryGb)} GB` : 'غير متاح'}
                </div>
              </div>

              <div className="rounded-2xl bg-[#131724] border border-white/10 p-4 space-y-1.5">
                <HardDrive className="w-4 h-4 text-amber-400" />
                <div className="text-[10px] font-bold text-slate-400">ذاكرة الجلسة (JS Heap)</div>
                <div className="text-sm font-black text-white tabular-nums">
                  {perfSnap.jsHeapUsedBytes !== null ? formatCleanerBytes(perfSnap.jsHeapUsedBytes) : 'غير متاح'}
                </div>
              </div>

              <div className="rounded-2xl bg-[#131724] border border-white/10 p-4 space-y-1.5">
                <Wifi className="w-4 h-4 text-purple-400" />
                <div className="text-[10px] font-bold text-slate-400">جودة الشبكة</div>
                <div className="text-sm font-black text-white">
                  {perfSnap.connectionType || 'متصل'}
                </div>
              </div>
            </section>

            <section className="rounded-2xl bg-[#131724] border border-white/10 p-4 space-y-2.5">
              <div className="text-xs font-black text-white">ملخص الموارد النشطة داخل التطبيق</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <MiniStat label="الذاكرة المؤقتة القابلة للتنظيف" value={`${formatCleanerBytes(perfSnap.junkBytes)} (${fmt(perfSnap.junkItems)})`} />
                <MiniStat label="الويدجات النشطة" value={`${fmt(perfSnap.activeWidgets)} ويدجت`} />
                <MiniStat label="الاختصارات النشطة" value={`${fmt(perfSnap.activeShortcuts)} اختصار`} />
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed pt-1">
                ملاحظة: يتم تسريع التطبيق عبر تنظيف الذاكرة المؤقتة والملفات غير المستخدمة فعلياً داخل المتصفح. لا تسمح متصفحات الويب بإغلاق تطبيقات أندرويد الأخرى أو تفريغ ذاكرة RAM الخاصة بالنظام مباشرةً.
              </p>
            </section>
          </div>
        )}
      </main>
    </div>
  );
};

const MiniStat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-2xl bg-black/25 border border-white/8 p-3">
    <div className="text-[10px] font-bold text-slate-400">{label}</div>
    <div className="text-xs font-black text-white mt-0.5 tabular-nums truncate">{value}</div>
  </div>
);
