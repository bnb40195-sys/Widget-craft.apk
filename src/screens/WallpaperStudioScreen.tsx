import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  Clock,
  Download,
  FolderOpen,
  Heart,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import {
  resolveWallpaperUri,
  WALLPAPER_CATEGORIES,
  WALLPAPERS_CATALOG,
  WallpaperCatalogItem,
  WallpaperCategoryId,
} from '../data/wallpapersCatalog';
import { useApp } from '../store/AppContext';
import { fileToDataUrl } from '../utils/indexedDbStorage';
import { calculatePrayerTimes, POPULAR_CITIES } from '../utils/islamicTimeCalculator';
import { formatNumerals } from '../utils/numeralFormatter';

async function calculateBrightnessDim(dataUrl: string): Promise<number> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 48;
        canvas.height = 48;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(0.26);
        ctx.drawImage(img, 0, 0, 48, 48);
        const d = ctx.getImageData(0, 0, 48, 48).data;
        let lum = 0;
        for (let i = 0; i < d.length; i += 4) {
          lum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
        }
        const avg = lum / (d.length / 4);
        resolve(Number(Math.min(0.55, Math.max(0.15, (avg / 255) * 0.6)).toFixed(2)));
      } catch {
        resolve(0.26);
      }
    };
    img.onerror = () => resolve(0.26);
    img.src = dataUrl;
  });
}

export const WallpaperStudioScreen: React.FC = () => {
  const {
    wallpaper,
    favoriteWallpaperIds,
    savedWallpaperIds,
    recentWallpaperIds,
    useArabicNumerals,
    toggleFavoriteWallpaper,
    toggleSavedWallpaper,
    recordRecentWallpaper,
    updateWallpaper,
    navigateBack,
    showToast,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<WallpaperCategoryId>('ALL');
  const [filterMode, setFilterMode] = useState<'ALL' | 'SAVED' | 'FAVORITES' | 'RECENT'>('ALL');
  const [previewItem, setPreviewItem] = useState<WallpaperCatalogItem | null>(null);
  const [previewDim, setPreviewDim] = useState<number>(0.24);
  const [previewBlur, setPreviewBlur] = useState<number>(0);
  const [showCardsClock, setShowCardsClock] = useState(false);
  const [showLockOverlay, setShowLockOverlay] = useState(true);
  const [customUploadedUrl, setCustomUploadedUrl] = useState<string | null>(
    wallpaper.type === 'EXTERNAL_IMAGE' &&
      wallpaper.customImageUri &&
      !WALLPAPERS_CATALOG.some((w) => w.id === wallpaper.id)
      ? wallpaper.customImageUri
      : null
  );

  const { is24HourFormat } = useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const fmt = (v: string | number) => formatNumerals(v, useArabicNumerals);
  const now = new Date();
  const h24 = now.getHours();
  const displayHour = is24HourFormat ? h24 : h24 % 12 || 12;
  const liveClockStr = fmt(`${String(displayHour).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`);
  const sched = calculatePrayerTimes(now, POPULAR_CITIES[0], 0);
  const featuredToday = WALLPAPERS_CATALOG.find((w) => w.isFeaturedToday) || WALLPAPERS_CATALOG[0];

  const handleUploadFromDevice = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      const dim = await calculateBrightnessDim(dataUrl);
      setCustomUploadedUrl(dataUrl);
      updateWallpaper({
        id: crypto.randomUUID(),
        type: 'EXTERNAL_IMAGE',
        presetIndex: 0,
        customImageUri: dataUrl,
        dimLevel: dim,
        blurRadius: 0,
        tintOverlayColor: 'transparent',
      });
      showToast('تم تحميل الصورة وتطبيقها كخلفية');
    } catch {
      showToast('تعذر قراءة الصورة المختارة');
    }
  };

  const applyCatalogWallpaper = (item: WallpaperCatalogItem, dim?: number, blur?: number) => {
    const uri = resolveWallpaperUri(item);
    recordRecentWallpaper(item.id);
    updateWallpaper({
      id: item.id,
      type: 'EXTERNAL_IMAGE',
      presetIndex: 0,
      customImageUri: uri,
      dimLevel: dim ?? item.recommendedDim,
      blurRadius: blur ?? 0,
      tintOverlayColor: 'transparent',
    });
    setPreviewItem(null);
  };

  const openPreview = (item: WallpaperCatalogItem) => {
    recordRecentWallpaper(item.id);
    setPreviewDim(item.recommendedDim);
    setPreviewBlur(0);
    setPreviewItem(item);
  };

  const handleSaveWallpaperImage = (item: WallpaperCatalogItem) => {
    const uri = resolveWallpaperUri(item);
    const a = document.createElement('a');
    a.href = uri;
    a.download = `${item.id}.jpg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast(`تم تنزيل خلفية "${item.titleAr}" إلى جهازك 📥`);
  };

  const filteredCatalog = WALLPAPERS_CATALOG.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch = !q || item.titleAr.toLowerCase().includes(q);
    const matchesCategory = selectedCategory === 'ALL' || item.category === selectedCategory;
    const matchesTab =
      filterMode === 'ALL'
        ? true
        : filterMode === 'FAVORITES'
        ? favoriteWallpaperIds.includes(item.id)
        : filterMode === 'SAVED'
        ? savedWallpaperIds.includes(item.id)
        : recentWallpaperIds.includes(item.id);
    return matchesSearch && matchesCategory && matchesTab;
  });

  // Group into category shelves when viewing ALL & no search
  const showShelves = selectedCategory === 'ALL' && filterMode === 'ALL' && !searchQuery.trim();
  const shelfCategories = WALLPAPER_CATEGORIES.filter((c) => c.id !== 'ALL');

  const LockScreenCard = ({ item, wide = false }: { item: WallpaperCatalogItem; wide?: boolean }) => {
    const uri = resolveWallpaperUri(item);
    const isFav = favoriteWallpaperIds.includes(item.id);
    const isSaved = savedWallpaperIds.includes(item.id);
    const isApplied = wallpaper.id === item.id && wallpaper.type === 'EXTERNAL_IMAGE';

    return (
      <div
        onClick={() => openPreview(item)}
        className={`group relative rounded-3xl overflow-hidden bg-[#14151B] border transition cursor-pointer shrink-0 ${
          wide ? 'w-full aspect-[9/16]' : 'w-44 sm:w-48 aspect-[9/16]'
        } ${isApplied ? 'border-amber-400' : 'border-white/10 hover:border-white/25'}`}
        style={{ background: item.gradient }}
      >
        <img
          src={uri}
          alt={item.titleAr}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/75" />

        {/* Top Favorite & Save */}
        <div className="relative z-10 flex items-center justify-between p-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleFavoriteWallpaper(item.id);
            }}
            className="w-8 h-8 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
            aria-label="مفضلة"
          >
            <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleSavedWallpaper(item.id);
            }}
            className="w-8 h-8 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
            aria-label="حفظ"
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-amber-400 text-amber-400' : ''}`} />
          </button>
        </div>

        {/* Optional Lockscreen Clock Overlay (off by default so real photos shine unobstructed) */}
        {showCardsClock && (
          <div className="relative z-10 px-3 pt-2 text-center select-none pointer-events-none">
            <div className="text-[10px] font-bold text-white/80 tracking-wide">
              {fmt(sched.hijriDay)} {sched.hijriMonthNameArabic} • {sched.dayNameArabic}
            </div>
            <div
              className={`leading-none text-white/95 drop-shadow mt-1 ${
                item.clockVariant === 'STACKED'
                  ? 'text-5xl font-normal tracking-tight'
                  : item.clockVariant === 'THULUTH'
                  ? 'text-4xl font-extrabold'
                  : 'text-4xl font-black'
              }`}
              style={{
                fontFamily:
                  item.clockVariant === 'STACKED'
                    ? "'Anton', sans-serif"
                    : item.clockVariant === 'THULUTH'
                    ? "'Amiri', serif"
                    : "'Montserrat', sans-serif",
              }}
            >
              {liveClockStr}
            </div>
          </div>
        )}

        {/* Bottom Title & Applied Pill */}
        <div className="absolute inset-x-0 bottom-0 z-10 p-3 flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-white truncate drop-shadow">{item.titleAr}</span>
          {isApplied && (
            <span className="px-2 py-0.5 rounded-full bg-amber-400 text-black text-[10px] font-black shrink-0">
              مفعّلة
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#0A0B0F] text-white flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0A0B0F]/95 backdrop-blur-md border-b border-white/5">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-3 space-y-3">
          {/* Search + Fav Toggle + Device Picker */}
          <div className="flex items-center gap-2">
            <SideMenuTrigger />
            <button
              type="button"
              onClick={navigateBack}
              className="w-10 h-10 rounded-full bg-[#171820] border border-white/10 flex items-center justify-center text-white cursor-pointer shrink-0"
              aria-label="رجوع"
            >
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute top-3 start-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث في الخلفيات..."
                className="w-full rounded-full bg-[#171820] border border-white/10 ps-10 pe-4 py-2.5 text-xs text-white focus:outline-none focus:border-white/30"
              />
            </div>

            <button
              type="button"
              onClick={() => setFilterMode((m) => (m === 'FAVORITES' ? 'ALL' : 'FAVORITES'))}
              className={`w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer shrink-0 ${
                filterMode === 'FAVORITES'
                  ? 'bg-rose-500 border-rose-400 text-white'
                  : 'bg-[#171820] border-white/10 text-slate-300'
              }`}
              title="المفضلة"
            >
              <Heart className={`w-4 h-4 ${filterMode === 'FAVORITES' ? 'fill-white' : ''}`} />
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleUploadFromDevice}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-10 h-10 rounded-full bg-[#171820] border border-white/10 text-sky-400 flex items-center justify-center cursor-pointer shrink-0"
              title="اختيار صورة من الجهاز"
            >
              <FolderOpen className="w-4 h-4" />
            </button>
          </div>

          {/* Circular Story Categories */}
          <div className="flex items-center gap-3 overflow-x-auto pb-1 no-scrollbar">
            {WALLPAPER_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <div
                    className={`w-14 h-14 rounded-full p-0.5 transition ${
                      active ? 'ring-2 ring-white scale-105' : 'opacity-85 hover:opacity-100'
                    }`}
                    style={{ background: cat.thumbGradient }}
                  >
                    <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-black/20">
                      {cat.thumbImage ? (
                        <img
                          src={cat.thumbImage}
                          alt={cat.titleAr}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-[10px] font-black text-white">{cat.titleAr.slice(0, 4)}</span>
                      )}
                    </div>
                  </div>
                  <span className={`text-[11px] whitespace-nowrap ${active ? 'font-extrabold text-white' : 'text-slate-400'}`}>
                    {cat.titleAr}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Filter Pills: الكل / المحفوظة / المفضلة / الأخيرة */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {(
              [
                { id: 'ALL', label: 'الكل' },
                { id: 'SAVED', label: 'المحفوظة' },
                { id: 'FAVORITES', label: 'المفضلة' },
                { id: 'RECENT', label: 'الأخيرة' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterMode(f.id)}
                className={`px-4 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 cursor-pointer transition ${
                  filterMode === f.id
                    ? 'bg-white text-black font-extrabold'
                    : 'bg-[#171820] text-slate-300 border border-white/5'
                }`}
              >
                {f.label}
              </button>
            ))}

            <span className="px-3 py-1.5 rounded-full bg-[#171820] border border-white/10 text-[11px] font-bold text-emerald-300 whitespace-nowrap shrink-0 tabular-nums">
              {fmt(WALLPAPERS_CATALOG.length)} خلفية
            </span>

            <button
              type="button"
              onClick={() => setShowCardsClock((v) => !v)}
              className={`ms-auto px-3.5 py-1.5 rounded-full text-xs whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 transition ${
                showCardsClock
                  ? 'bg-amber-400 text-black font-extrabold'
                  : 'bg-[#171820] text-slate-300 border border-white/10'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>ساعة القفل</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-4 space-y-6 pb-8">
        {/* Custom Device Photo Banner if set */}
        {customUploadedUrl && (
          <div className="rounded-3xl bg-[#14151B] border border-white/10 p-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={customUploadedUrl}
                alt="صورة مخصصة"
                referrerPolicy="no-referrer"
                className="w-12 h-16 rounded-xl object-cover shrink-0 border border-white/15"
              />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-white truncate">صورتك المختارة من الجهاز</div>
                <div className="text-[11px] text-slate-400">مفعّلة كخلفية حالياً</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 rounded-full bg-white text-black text-xs font-extrabold shrink-0 cursor-pointer"
            >
              تغيير
            </button>
          </div>
        )}

        {/* Featured Hero Spotlight ("خلفية اليوم") */}
        {showShelves && (
          <section
            onClick={() => openPreview(featuredToday)}
            className="relative rounded-3xl overflow-hidden h-72 border border-white/10 cursor-pointer group"
            style={{ background: featuredToday.gradient }}
          >
            <img
              src={resolveWallpaperUri(featuredToday)}
              alt={featuredToday.titleAr}
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover transition duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/75" />

            <div className="relative z-10 h-full p-5 flex flex-col justify-between">
              <div className="flex items-start justify-between">
                <span className="px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-[11px] font-extrabold">
                  خلفية اليوم
                </span>
                <div className="text-end">
                  <div className="text-[11px] text-white/80 font-bold">
                    {sched.dayNameArabic} • {fmt(sched.hijriDay)} {sched.hijriMonthNameArabic}
                  </div>
                  <div className="text-5xl font-black text-white leading-none tabular-nums mt-1">
                    {liveClockStr}
                  </div>
                </div>
              </div>

              <div className="flex items-end justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black text-white">{featuredToday.titleAr}</h2>
                  <p className="text-xs text-white/75">تصوير طبيعي حقيقي عالي الدقة لشاشة القفل</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openPreview(featuredToday);
                  }}
                  className="px-5 py-2.5 rounded-full bg-white text-black font-black text-xs shadow-lg cursor-pointer shrink-0"
                >
                  معاينة
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Category Shelves or Filtered Grid */}
        {showShelves ? (
          <div className="space-y-6">
            {shelfCategories.map((cat) => {
              const items = WALLPAPERS_CATALOG.filter((w) => w.category === cat.id);
              if (items.length === 0) return null;
              return (
                <section key={cat.id} className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <h3 className="text-sm font-black text-white">{cat.titleAr}</h3>
                    <button
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className="text-xs font-bold text-slate-400 hover:text-white cursor-pointer"
                    >
                      عرض الكل
                    </button>
                  </div>
                  <div className="flex items-stretch gap-3 overflow-x-auto pb-2 no-scrollbar">
                    {items.map((item) => (
                      <LockScreenCard key={item.id} item={item} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs text-slate-400">
                النتائج: <strong className="text-white tabular-nums">{fmt(filteredCatalog.length)}</strong>
              </span>
              {(selectedCategory !== 'ALL' || filterMode !== 'ALL' || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('ALL');
                    setFilterMode('ALL');
                    setSearchQuery('');
                  }}
                  className="text-xs font-bold text-sky-400 cursor-pointer"
                >
                  عرض الكل
                </button>
              )}
            </div>
            {filteredCatalog.length === 0 ? (
              <div className="rounded-3xl bg-[#141418] border border-white/10 p-10 text-center text-xs text-slate-400">
                لا توجد خلفيات مطابقة في هذا القسم حالياً
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 justify-items-center">
                {filteredCatalog.map((item) => (
                  <div key={item.id} className="w-full flex justify-center">
                    <LockScreenCard item={item} wide />
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Fullscreen Preview & Apply Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="w-full h-full bg-[#121318] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Preview Canvas */}
            <div
              className="relative h-[420px] overflow-hidden"
              style={{ background: previewItem.gradient }}
            >
              <img
                src={resolveWallpaperUri(previewItem)}
                alt={previewItem.titleAr}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
                style={{ filter: previewBlur > 0 ? `blur(${previewBlur}px)` : undefined }}
              />
              <div className="absolute inset-0 bg-black" style={{ opacity: previewDim }} />

              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="absolute top-3 end-3 z-20 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              {showLockOverlay && (
                <div className="absolute inset-x-0 top-10 z-10 text-center pointer-events-none select-none">
                  <div className="text-xs font-bold text-white/85">
                    {sched.dayNameArabic} • {fmt(sched.hijriDay)} {sched.hijriMonthNameArabic}
                  </div>
                  <div className="text-6xl font-black text-white tabular-nums mt-1">
                    {liveClockStr}
                  </div>
                </div>
              )}
            </div>

            {/* Adjustment Controls */}
            <div className="p-4 space-y-3 overflow-y-auto">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-black text-base text-white">{previewItem.titleAr}</h3>
                  <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                    <SlidersHorizontal className="w-3 h-3" /> ضبط السطوع والضبابية
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLockOverlay((s) => !s)}
                  className="px-3 py-1 rounded-full bg-white/10 text-[11px] font-bold text-white cursor-pointer"
                >
                  {showLockOverlay ? 'إخفاء الساعة' : 'إظهار الساعة'}
                </button>
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>التعتيم</span>
                  <span className="tabular-nums">{fmt(Math.round(previewDim * 100))}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.7}
                  step={0.02}
                  value={previewDim}
                  onChange={(e) => setPreviewDim(Number(e.target.value))}
                  className="w-full accent-white"
                />
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                  <span>الضبابية</span>
                  <span className="tabular-nums">{fmt(previewBlur)} px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={16}
                  step={1}
                  value={previewBlur}
                  onChange={(e) => setPreviewBlur(Number(e.target.value))}
                  className="w-full accent-white"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => applyCatalogWallpaper(previewItem, previewDim, previewBlur)}
                  className="flex-1 py-3 rounded-2xl bg-white text-black font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>تطبيق الخلفية</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveWallpaperImage(previewItem)}
                  className="w-11 h-11 rounded-2xl bg-[#1D1E26] border border-white/10 flex items-center justify-center text-emerald-400 cursor-pointer"
                  title="تنزيل الصورة"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleSavedWallpaper(previewItem.id)}
                  className="w-11 h-11 rounded-2xl bg-[#1D1E26] border border-white/10 flex items-center justify-center text-white cursor-pointer"
                  title="حفظ"
                >
                  <Bookmark
                    className={`w-4 h-4 ${
                      savedWallpaperIds.includes(previewItem.id) ? 'fill-amber-400 text-amber-400' : ''
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => toggleFavoriteWallpaper(previewItem.id)}
                  className="w-11 h-11 rounded-2xl bg-[#1D1E26] border border-white/10 flex items-center justify-center text-white cursor-pointer"
                  title="مفضلة"
                >
                  <Heart
                    className={`w-4 h-4 ${
                      favoriteWallpaperIds.includes(previewItem.id) ? 'fill-rose-500 text-rose-500' : ''
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
