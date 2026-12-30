import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCopy,
  FileSearch,
  Globe,
  History,
  Image as ImageIcon,
  Info,
  Link2,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import { useApp } from '../store/AppContext';
import { formatNumerals } from '../utils/numeralFormatter';
import {
  formatBytes,
  getScanKindLabel,
  loadSecurityScanHistory,
  saveSecurityScanHistory,
  scanLocalFile,
  scanUrlOnServer,
  SecurityFindingSeverity,
  SecurityScanKind,
  SecurityScanResult,
} from '../utils/securityScanner';

const MODE_TABS: {
  id: SecurityScanKind;
  label: string;
  placeholder: string;
  hint: string;
  icon: React.FC<{ className?: string }>;
  accept?: string;
}[] = [
  {
    id: 'WEBSITE',
    label: 'مواقع الاختراق',
    placeholder: 'https://example.com',
    hint: 'يفحص شهادة التشفير، انتحال العلامات التجارية، ترويسات الحماية، والتحويلات المخفية.',
    icon: Globe,
  },
  {
    id: 'LINK',
    label: 'روابط ملغمة',
    placeholder: 'https://short.link/...',
    hint: 'يتتبع الروابط المختصرة والتحويلات، ويكشف الامتدادات المموهة وكلمات التصيد.',
    icon: Link2,
  },
  {
    id: 'VIDEO',
    label: 'فيديوهات',
    placeholder: '',
    hint: 'يتحقق محلياً على جهازك من توقيع الفيديو الحقيقي، والأبعاد، وعدم وجود برامج مخفية.',
    icon: Video,
    accept: 'video/*,.mp4,.mov,.webm,.mkv,.avi,.flv,.m4v,.3gp',
  },
  {
    id: 'IMAGE',
    label: 'صور',
    placeholder: '',
    hint: 'يكشف التلاعب في نوع الصورة، الشيفرات النشطة داخل SVG، والبيانات المخفية بعد نهاية الصورة.',
    icon: ImageIcon,
    accept: 'image/*,.jpg,.jpeg,.png,.gif,.webp,.bmp,.svg,.avif',
  },
  {
    id: 'FILE',
    label: 'ملفات',
    placeholder: '',
    hint: 'يفحص البصمة SHA-256، الامتداد المزدوج، التوقيع الحقيقي، وملفات PDF والنصوص المريبة محلياً.',
    icon: FileSearch,
    accept: '*/*',
  },
];

function severityBadgeMeta(sev: SecurityFindingSeverity) {
  switch (sev) {
    case 'HIGH':
      return { label: 'خطر عالٍ', cls: 'bg-rose-500/20 text-rose-300 border-rose-400/40' };
    case 'MEDIUM':
      return { label: 'تحذير متوسط', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/40' };
    case 'LOW':
      return { label: 'ملاحظة', cls: 'bg-sky-500/20 text-sky-300 border-sky-400/40' };
    default:
      return { label: 'معلومة', cls: 'bg-white/10 text-slate-300 border-white/15' };
  }
}

export const SecurityScannerScreen: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { navigateBack, navigateTo, showToast, useArabicNumerals } = useApp();
  const fmt = (v: string | number) => formatNumerals(v, useArabicNumerals);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<SecurityScanKind>('WEBSITE');
  const [urlInput, setUrlInput] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [history, setHistory] = useState<SecurityScanResult[]>(() => loadSecurityScanHistory());
  const [activeResult, setActiveResult] = useState<SecurityScanResult | null>(() => {
    const h = loadSecurityScanHistory();
    return h[0] ?? null;
  });

  const currentMode = MODE_TABS.find((t) => t.id === activeTab) ?? MODE_TABS[0];
  const isUrlMode = activeTab === 'WEBSITE' || activeTab === 'LINK';

  const recordResult = (result: SecurityScanResult) => {
    setActiveResult(result);
    setHistory((prev) => {
      const next = [result, ...prev].slice(0, 30);
      saveSecurityScanHistory(next);
      return next;
    });
  };

  const handleScanUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!cleaned) {
      setErrorMsg('أدخل رابط موقع أو رابطاً مشبوهاً للفحص');
      return;
    }
    setErrorMsg(null);
    setIsScanning(true);
    try {
      const res = await scanUrlOnServer(cleaned, activeTab === 'LINK' ? 'LINK' : 'WEBSITE');
      if (!res.ok) {
        setErrorMsg(res.error);
        return;
      }
      recordResult(res.result);
    } catch {
      setErrorMsg('تعذر الاتصال بخدمة الفحص حالياً');
    } finally {
      setIsScanning(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setIsScanning(true);
    try {
      const kind: 'VIDEO' | 'IMAGE' | 'FILE' =
        activeTab === 'VIDEO' || activeTab === 'IMAGE' ? activeTab : 'FILE';
      const result = await scanLocalFile(file, kind);
      recordResult(result);
    } catch {
      setErrorMsg('تعذر قراءة الملف المحدد للفحص');
    } finally {
      setIsScanning(false);
    }
  };

  const handleCopyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      showToast('تم نسخ البصمة الرقمية SHA-256');
    } catch {
      showToast('تعذر نسخ البصمة تلقائياً');
    }
  };

  const clearHistory = () => {
    setHistory([]);
    saveSecurityScanHistory([]);
    setActiveResult(null);
    showToast('تم مسح سجل الفحوصات');
  };

  return (
    <div dir="rtl" className={embedded ? 'w-full text-white space-y-5' : 'min-h-screen w-full bg-[#090B12] text-white flex flex-col'}>
      {/* Sticky Header (hidden when embedded in CleanerScreen) */}
      {!embedded && (
        <header className="sticky top-0 z-30 bg-[#0D101A]/95 backdrop-blur-md border-b border-white/10">
          <div className="max-w-5xl mx-auto px-4 h-16 flex items-center gap-2.5">
            <SideMenuTrigger />
            <button
              type="button"
              onClick={navigateBack}
              className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-white shrink-0 cursor-pointer transition"
              aria-label="رجوع"
            >
              <ArrowRight className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="text-base sm:text-lg font-black text-white truncate">الفحص الأمني</h1>
              <p className="text-[11px] text-slate-400 truncate">
                فحص مواقع الاختراق والروابط الملغمة والفيديوهات والصور والملفات
              </p>
            </div>
          </div>
        </header>
      )}

      <main className={embedded ? 'w-full space-y-5' : 'flex-1 max-w-5xl w-full mx-auto px-4 py-5 space-y-5 pb-12'}>
        {/* Mode Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {MODE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setErrorMsg(null);
                }}
                className={`px-3.5 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-2 border cursor-pointer transition ${
                  active
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                    : 'bg-[#141824] border-white/10 text-slate-300 hover:bg-white/5'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scanner Input Card */}
        <section className="rounded-3xl bg-[#131724] border border-white/10 p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm sm:text-base font-black text-white">فحص {currentMode.label}</h2>
            <p className="text-xs text-slate-400 leading-relaxed">{currentMode.hint}</p>
          </div>

          {isUrlMode ? (
            <form onSubmit={handleScanUrl} className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1 min-w-0">
                <input
                  type="text"
                  dir="ltr"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder={currentMode.placeholder}
                  className="w-full h-12 rounded-2xl bg-[#0B0E17] border border-white/15 pl-4 pr-10 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 text-left"
                />
                {urlInput && (
                  <button
                    type="button"
                    onClick={() => setUrlInput('')}
                    className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                    aria-label="مسح"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={isScanning}
                className="h-12 px-6 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#05251A] font-black text-sm flex items-center justify-center gap-2 shrink-0 cursor-pointer transition"
              >
                {isScanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>{isScanning ? 'جارٍ الفحص...' : 'فحص الآن'}</span>
              </button>
            </form>
          ) : (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept={currentMode.accept}
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                type="button"
                disabled={isScanning}
                onClick={() => fileInputRef.current?.click()}
                className="w-full rounded-2xl border-2 border-dashed border-emerald-400/35 bg-[#0C101A] hover:bg-emerald-500/5 hover:border-emerald-400/60 p-7 flex flex-col items-center justify-center gap-2.5 cursor-pointer transition"
              >
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-300 flex items-center justify-center">
                  {isScanning ? <Loader2 className="w-6 h-6 animate-spin" /> : <Upload className="w-6 h-6" />}
                </div>
                <div className="text-sm font-black text-white">
                  {isScanning ? 'جارٍ تحليل الملف...' : `اختر ${currentMode.label} من الجهاز للفحص`}
                </div>
                <div className="text-[11px] text-slate-400">
                  يتم الفحص محلياً بالكامل داخل المتصفح دون رفع ملفاتك لأي خادم
                </div>
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-2xl bg-rose-500/15 border border-rose-400/35 px-4 py-3 text-xs font-bold text-rose-200 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
        </section>

        {/* Active Scan Report */}
        {activeResult && (
          <section className="rounded-3xl bg-[#131724] border border-white/10 overflow-hidden shadow-2xl">
            {/* Risk Banner */}
            <div
              className={`p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 ${
                activeResult.riskLevel === 'DANGER'
                  ? 'bg-gradient-to-l from-rose-500/20 to-rose-950/30'
                  : activeResult.riskLevel === 'CAUTION'
                  ? 'bg-gradient-to-l from-amber-500/20 to-amber-950/30'
                  : 'bg-gradient-to-l from-emerald-500/20 to-emerald-950/30'
              }`}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                    activeResult.riskLevel === 'DANGER'
                      ? 'bg-rose-500/25 text-rose-300'
                      : activeResult.riskLevel === 'CAUTION'
                      ? 'bg-amber-500/25 text-amber-300'
                      : 'bg-emerald-500/25 text-emerald-300'
                  }`}
                >
                  {activeResult.riskLevel === 'DANGER' ? (
                    <ShieldAlert className="w-6 h-6" />
                  ) : activeResult.riskLevel === 'CAUTION' ? (
                    <AlertTriangle className="w-6 h-6" />
                  ) : (
                    <ShieldCheck className="w-6 h-6" />
                  )}
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-black/30 text-white">
                      {getScanKindLabel(activeResult.kind)}
                    </span>
                    <span
                      className={`text-xs font-black ${
                        activeResult.riskLevel === 'DANGER'
                          ? 'text-rose-300'
                          : activeResult.riskLevel === 'CAUTION'
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                      }`}
                    >
                      {activeResult.riskLevel === 'DANGER'
                        ? 'خطر مرتفع'
                        : activeResult.riskLevel === 'CAUTION'
                        ? 'يحتاج حذر'
                        : 'آمن مبدئياً'}
                    </span>
                  </div>
                  <h3 className="text-base font-black text-white truncate">{activeResult.targetName}</h3>
                  <p className="text-xs text-slate-200/90 leading-relaxed">{activeResult.summaryAr}</p>
                </div>
              </div>

              <div className="shrink-0 flex sm:flex-col items-center justify-between gap-1 bg-black/25 rounded-2xl px-4 py-2.5 border border-white/10">
                <span className="text-[10px] font-bold text-slate-300">مؤشر السلامة</span>
                <span
                  className={`text-2xl font-black tabular-nums ${
                    activeResult.riskLevel === 'DANGER'
                      ? 'text-rose-300'
                      : activeResult.riskLevel === 'CAUTION'
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                  }`}
                >
                  {fmt(activeResult.score)}/١٠٠
                </span>
              </div>
            </div>

            <div className="p-5 space-y-5">
              {/* Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                <InfoTile label="التوقيع الفعلي للمحتوى" value={activeResult.detectedSignature || 'غير محدد'} />
                <InfoTile label="النوع المُصرّح به" value={activeResult.contentType || 'غير معروف'} />
                <InfoTile
                  label={activeResult.mediaDimensions ? 'الأبعاد / الحجم' : 'الحجم'}
                  value={
                    activeResult.mediaDimensions
                      ? `${activeResult.mediaDimensions} · ${formatBytes(activeResult.sizeBytes)}`
                      : formatBytes(activeResult.sizeBytes)
                  }
                />
                {typeof activeResult.statusCode === 'number' && (
                  <InfoTile label="استجابة الخادم" value={`HTTP ${fmt(activeResult.statusCode)}`} />
                )}
                {typeof activeResult.entropy === 'number' && (
                  <InfoTile label="مؤشر العشوائية (Entropy)" value={`${fmt(activeResult.entropy)} / 8`} />
                )}
              </div>

              {/* SHA-256 Hash */}
              {activeResult.sha256 && (
                <div className="rounded-2xl bg-[#0B0E17] border border-white/10 p-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold text-slate-400">البصمة الرقمية (SHA-256)</div>
                    <div dir="ltr" className="text-[11px] font-mono text-slate-200 truncate text-left mt-0.5">
                      {activeResult.sha256}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyHash(activeResult.sha256!)}
                    className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center text-white shrink-0 cursor-pointer"
                    title="نسخ البصمة"
                    aria-label="نسخ البصمة"
                  >
                    <ClipboardCopy className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Security Headers (URLs only) */}
              {activeResult.securityHeaders && (
                <div className="space-y-2">
                  <div className="text-xs font-black text-slate-200">ترويسات حماية الموقع</div>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { k: 'HSTS', ok: activeResult.securityHeaders.hsts },
                      { k: 'CSP', ok: activeResult.securityHeaders.csp },
                      { k: 'X-Frame-Options', ok: activeResult.securityHeaders.xFrameOptions },
                      { k: 'X-Content-Type-Options', ok: activeResult.securityHeaders.xContentTypeOptions },
                      { k: 'Referrer-Policy', ok: activeResult.securityHeaders.referrerPolicy },
                    ].map((h) => (
                      <span
                        key={h.k}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border inline-flex items-center gap-1 ${
                          h.ok
                            ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                            : 'bg-white/5 border-white/10 text-slate-400'
                        }`}
                      >
                        {h.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Info className="w-3.5 h-3.5" />}
                        <span dir="ltr">{h.k}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Redirect Chain */}
              {activeResult.redirectChain && activeResult.redirectChain.length > 1 && (
                <div className="space-y-2">
                  <div className="text-xs font-black text-slate-200">
                    مسار التحويلات ({fmt(activeResult.redirectChain.length)})
                  </div>
                  <div className="space-y-1.5">
                    {activeResult.redirectChain.map((hop, idx) => (
                      <div
                        key={`${hop.url}_${idx}`}
                        className="rounded-xl bg-[#0B0E17] border border-white/8 px-3 py-2 flex items-center gap-2.5 text-[11px]"
                      >
                        <span className="px-2 py-0.5 rounded-lg bg-white/10 text-slate-200 font-bold tabular-nums shrink-0">
                          {fmt(hop.status)}
                        </span>
                        <span dir="ltr" className="text-slate-300 truncate text-left flex-1">
                          {hop.url}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Detailed Findings */}
              <div className="space-y-2">
                <div className="text-xs font-black text-slate-200">
                  نتائج التحليل ({fmt(activeResult.findings.length)})
                </div>
                {activeResult.findings.length === 0 ? (
                  <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/25 p-4 flex items-center gap-2.5 text-xs font-bold text-emerald-200">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span>لم يتم العثور على مؤشرات مشبوهة في الفحوصات المنفّذة.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {activeResult.findings.map((f) => {
                      const badge = severityBadgeMeta(f.severity);
                      return (
                        <div
                          key={f.id}
                          className="rounded-2xl bg-[#0C101A] border border-white/10 p-3.5 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs sm:text-sm font-bold text-white">{f.title}</span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 leading-relaxed">{f.detail}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Safe In-App Browser open action for non-dangerous URLs */}
              {activeResult.finalUrl && activeResult.riskLevel !== 'DANGER' && (
                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      navigateTo({
                        name: 'InAppBrowser',
                        initialUrl: activeResult.finalUrl,
                        title: activeResult.targetName,
                      })
                    }
                    className="px-4 py-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-sky-200 text-xs font-bold flex items-center gap-2 cursor-pointer transition"
                  >
                    <Globe className="w-4 h-4" />
                    <span>فتح في المتصفح الداخلي</span>
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Recent Scan History */}
        {history.length > 0 && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-black text-slate-300">
                <History className="w-4 h-4" />
                <span>سجل الفحوصات السابقة ({fmt(history.length)})</span>
              </div>
              <button
                type="button"
                onClick={clearHistory}
                className="text-[11px] font-bold text-rose-300 hover:text-rose-200 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>مسح السجل</span>
              </button>
            </div>
            <div className="space-y-2">
              {history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveResult(item)}
                  className={`w-full rounded-2xl p-3 border flex items-center justify-between gap-3 text-start cursor-pointer transition ${
                    activeResult?.id === item.id
                      ? 'bg-white/10 border-white/25'
                      : 'bg-[#131724] border-white/8 hover:bg-[#191F30]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-white truncate">{item.targetName}</div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">
                      {getScanKindLabel(item.kind)} · {item.targetSubtitle}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-black tabular-nums px-2.5 py-1 rounded-xl shrink-0 ${
                      item.riskLevel === 'DANGER'
                        ? 'bg-rose-500/20 text-rose-300'
                        : item.riskLevel === 'CAUTION'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {fmt(item.score)}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        <p className="text-[11px] text-slate-500 text-center leading-relaxed px-2">
          ملاحظة: يعتمد الفحص على تحليل البنية والتوقيعات الرقمية وترويسات الحماية والأنماط النصية المعروفة؛ ولا يُغني عن برامج الحماية المتقدمة على النظام.
        </p>
      </main>
    </div>
  );
};

const InfoTile: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="rounded-2xl bg-[#0B0E17] border border-white/8 p-3">
    <div className="text-[10px] font-bold text-slate-400">{label}</div>
    <div className="text-xs font-bold text-slate-100 truncate mt-0.5">{value}</div>
  </div>
);
