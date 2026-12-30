import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  FolderPlus,
  Globe,
  Heart,
  Link2,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Smartphone,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import { useApp } from '../store/AppContext';
import {
  audioLibrary,
  AudioSourceType,
  formatAudioTime,
  getAudioSourceBadge,
  useAudioLibrary,
} from '../utils/audioLibrary';
import { formatNumerals } from '../utils/numeralFormatter';

type FilterTab = 'ALL' | AudioSourceType | 'FAVORITES';

export const AudioPlayerScreen: React.FC = () => {
  const { navigateBack, showToast, useArabicNumerals } = useApp();
  const lib = useAudioLibrary();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeFilter, setActiveFilter] = useState<FilterTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [urlFormOpen, setUrlFormOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [urlTitle, setUrlTitle] = useState('');
  const [isAdding, setIsAdding] = useState(false);

  const fmt = (v: string | number) => formatNumerals(v, useArabicNumerals);

  const currentTrack = useMemo(
    () => lib.tracks.find((t) => t.id === lib.currentTrackId) ?? lib.tracks[0] ?? null,
    [lib.tracks, lib.currentTrackId]
  );

  const counts = useMemo(() => {
    let device = 0;
    let url = 0;
    let builtin = 0;
    let fav = 0;
    for (const t of lib.tracks) {
      if (t.sourceType === 'DEVICE') device += 1;
      if (t.sourceType === 'URL') url += 1;
      if (t.sourceType === 'BUILTIN') builtin += 1;
      if (t.isFavorite) fav += 1;
    }
    return { all: lib.tracks.length, device, url, builtin, fav };
  }, [lib.tracks]);

  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lib.tracks.filter((t) => {
      if (activeFilter === 'FAVORITES' && !t.isFavorite) return false;
      if (activeFilter !== 'ALL' && activeFilter !== 'FAVORITES' && t.sourceType !== activeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        getAudioSourceBadge(t.sourceType).includes(q)
      );
    });
  }, [lib.tracks, activeFilter, searchQuery]);

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsAdding(true);
    try {
      const count = await audioLibrary.addDeviceFiles(files);
      if (count > 0) {
        showToast(
          count === 1
            ? 'تمت إضافة الصوت وتشغيله ومزامنته مع الويدجت'
            : `تمت إضافة ${fmt(count)} ملفات صوتية من الهاتف بنجاح`
        );
      }
    } catch {
      showToast('تعذر قراءة الملف الصوتي المحدد');
    } finally {
      setIsAdding(false);
      e.target.value = '';
    }
  };

  const handleAddUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!/^https?:\/\//i.test(cleaned)) {
      showToast('أدخل رابطاً صوتياً صحيحاً يبدأ بـ http أو https');
      return;
    }
    setIsAdding(true);
    try {
      const created = await audioLibrary.addUrlTrack(cleaned, urlTitle.trim() || undefined);
      if (created) {
        setUrlInput('');
        setUrlTitle('');
        setUrlFormOpen(false);
        showToast(`تمت إضافة "${created.title}" ومزامنته مع ويدجت الأصوات`);
      } else {
        showToast('تعذر إضافة الرابط الصوتي');
      }
    } finally {
      setIsAdding(false);
    }
  };

  const safeDuration = lib.duration > 0 ? lib.duration : currentTrack?.durationSec ?? 0;
  const progressPct = safeDuration > 0 ? Math.min(100, Math.max(0, (lib.currentTime / safeDuration) * 100)) : 0;

  const filterTabs: { id: FilterTab; label: string; count: number }[] = [
    { id: 'ALL', label: 'الكل', count: counts.all },
    { id: 'DEVICE', label: 'ملفات الهاتف', count: counts.device },
    { id: 'URL', label: 'روابط خارجية', count: counts.url },
    { id: 'BUILTIN', label: 'أصوات مدمجة', count: counts.builtin },
    { id: 'FAVORITES', label: 'المفضلة', count: counts.fav },
  ];

  const sourceIcon = (type: AudioSourceType) => {
    if (type === 'DEVICE') return <Smartphone className="w-3.5 h-3.5" />;
    if (type === 'URL') return <Globe className="w-3.5 h-3.5" />;
    return <Sparkles className="w-3.5 h-3.5" />;
  };

  return (
    <div dir="rtl" className="min-h-screen w-full bg-[#090B12] text-white flex flex-col">
      {/* Sticky Header */}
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
              <h1 className="text-base sm:text-lg font-black text-white truncate">مشغل الأصوات</h1>
              <p className="text-[11px] text-slate-400 truncate">
                أصوات الهاتف والروابط الخارجية والأصوات المدمجة · متزامن مع الويدجت
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.opus,.webm"
              multiple
              className="hidden"
              onChange={handleFilesSelected}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isAdding}
              className="h-10 px-3.5 rounded-full bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-[#042420] font-black text-xs flex items-center gap-1.5 cursor-pointer transition shrink-0"
            >
              <FolderPlus className="w-4 h-4" />
              <span className="hidden sm:inline">إضافة من الهاتف</span>
              <span className="sm:hidden">هاتف</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-5 space-y-5 pb-12">
        {/* Now-Playing Hero Card */}
        {currentTrack && (
          <section className="rounded-3xl bg-gradient-to-br from-[#161B2B] via-[#131726] to-[#0E1821] border border-white/10 p-5 sm:p-6 shadow-2xl space-y-5">
            <div className="flex items-center gap-4">
              {/* Vinyl / Wave Badge */}
              <div
                className={`relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl shrink-0 flex items-center justify-center border border-teal-400/30 shadow-lg ${
                  currentTrack.sourceType === 'DEVICE'
                    ? 'bg-gradient-to-br from-emerald-500/30 to-teal-700/40'
                    : currentTrack.sourceType === 'URL'
                    ? 'bg-gradient-to-br from-sky-500/30 to-indigo-700/40'
                    : 'bg-gradient-to-br from-purple-500/30 to-fuchsia-700/40'
                }`}
              >
                {lib.isPlaying ? (
                  <div className="flex items-end gap-1 h-7">
                    <span className="w-1.5 bg-white rounded-full animate-pulse h-4" />
                    <span className="w-1.5 bg-teal-300 rounded-full animate-pulse h-7" />
                    <span className="w-1.5 bg-white rounded-full animate-pulse h-5" />
                    <span className="w-1.5 bg-teal-200 rounded-full animate-pulse h-6" />
                  </div>
                ) : (
                  <Music className="w-8 h-8 text-white/90" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-teal-200">
                    {sourceIcon(currentTrack.sourceType)}
                    <span>{getAudioSourceBadge(currentTrack.sourceType)}</span>
                  </span>
                  {lib.isPlaying && (
                    <span className="text-[10px] font-bold text-emerald-300">يعمل الآن · متزامن مع الويدجت</span>
                  )}
                </div>
                <h2 className="text-lg sm:text-xl font-black text-white truncate">{currentTrack.title}</h2>
                <p className="text-xs text-slate-300/80 truncate">{currentTrack.artist}</p>
              </div>

              <button
                type="button"
                onClick={() => audioLibrary.toggleFavorite(currentTrack.id)}
                className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition ${
                  currentTrack.isFavorite
                    ? 'bg-rose-500/20 border-rose-400/50 text-rose-400'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
                aria-label="المفضلة"
              >
                <Heart className={`w-4 h-4 ${currentTrack.isFavorite ? 'fill-rose-400' : ''}`} />
              </button>
            </div>

            {/* Seek Slider */}
            <div className="space-y-1.5">
              <input
                type="range"
                min={0}
                max={Math.max(1, Math.floor(safeDuration))}
                value={Math.min(Math.floor(lib.currentTime), Math.max(1, Math.floor(safeDuration)))}
                onChange={(e) => audioLibrary.seekTo(Number(e.target.value))}
                aria-label="شريط التقدم"
                className="w-full accent-teal-400 h-2 bg-white/15 rounded-full cursor-pointer"
                style={{
                  background: `linear-gradient(to left, #2dd4bf ${progressPct}%, rgba(255,255,255,0.14) ${progressPct}%)`,
                }}
              />
              <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                <span>{fmt(formatAudioTime(lib.currentTime))}</span>
                <span>{safeDuration > 0 ? fmt(formatAudioTime(safeDuration)) : '--:--'}</span>
              </div>
            </div>

            {/* Transport Controls */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => audioLibrary.toggleShuffle()}
                  className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition ${
                    lib.shuffle ? 'bg-teal-500/25 text-teal-300' : 'text-slate-400 hover:bg-white/10 hover:text-white'
                  }`}
                  title="تشغيل عشوائي"
                  aria-label="تشغيل عشوائي"
                >
                  <Shuffle className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void audioLibrary.playNext()}
                  className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer transition"
                  title="التالي"
                  aria-label="التالي"
                >
                  <SkipForward className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => void audioLibrary.togglePlayPause(currentTrack.id)}
                  className="w-14 h-14 rounded-full bg-teal-400 hover:bg-teal-300 text-[#042420] flex items-center justify-center shadow-lg shadow-teal-500/25 cursor-pointer transition active:scale-95"
                  aria-label={lib.isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                >
                  {lib.isPlaying ? (
                    <Pause className="w-6 h-6 fill-current" />
                  ) : (
                    <Play className="w-6 h-6 fill-current ms-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void audioLibrary.playPrev()}
                  className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer transition"
                  title="السابق"
                  aria-label="السابق"
                >
                  <SkipBack className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => audioLibrary.cycleRepeat()}
                  className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition ${
                    lib.repeat !== 'OFF'
                      ? 'bg-teal-500/25 text-teal-300'
                      : 'text-slate-400 hover:bg-white/10 hover:text-white'
                  }`}
                  title={
                    lib.repeat === 'ONE'
                      ? 'تكرار المقطع الحالي'
                      : lib.repeat === 'ALL'
                      ? 'تكرار القائمة'
                      : 'بدون تكرار'
                  }
                  aria-label="التكرار"
                >
                  {lib.repeat === 'ONE' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
                </button>
              </div>

              {/* Volume */}
              <div className="flex items-center gap-2 min-w-[140px]">
                <button
                  type="button"
                  onClick={() => audioLibrary.toggleMute()}
                  className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer shrink-0"
                  aria-label="كتم الصوت"
                >
                  {lib.isMuted || lib.volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-rose-300" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={lib.isMuted ? 0 : Math.round(lib.volume * 100)}
                  onChange={(e) => audioLibrary.setVolume(Number(e.target.value) / 100)}
                  aria-label="مستوى الصوت"
                  className="w-24 sm:w-28 accent-teal-400 h-1.5 cursor-pointer"
                />
              </div>
            </div>
          </section>
        )}

        {/* Quick Add Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isAdding}
            className="rounded-2xl bg-[#141824] hover:bg-[#1B2030] border border-white/10 p-4 flex items-center gap-3 text-start cursor-pointer transition"
          >
            <div className="w-11 h-11 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-black text-white">إضافة أصوات من الهاتف</div>
              <div className="text-[11px] text-slate-400 truncate">MP3 · WAV · M4A · OGG · FLAC · AAC</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setUrlFormOpen((o) => !o)}
            className={`rounded-2xl border p-4 flex items-center gap-3 text-start cursor-pointer transition ${
              urlFormOpen
                ? 'bg-sky-500/15 border-sky-400/40'
                : 'bg-[#141824] hover:bg-[#1B2030] border-white/10'
            }`}
          >
            <div className="w-11 h-11 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
              <Link2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-black text-white">إضافة رابط صوتي خارجي</div>
              <div className="text-[11px] text-slate-400 truncate">رابط مباشر لملف صوت أو بث صوتي</div>
            </div>
          </button>
        </div>

        {/* Inline Add URL Form */}
        {urlFormOpen && (
          <form
            onSubmit={handleAddUrl}
            className="rounded-2xl bg-[#151926] border border-sky-400/30 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">رابط صوتي جديد</h3>
              <button
                type="button"
                onClick={() => setUrlFormOpen(false)}
                className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-slate-400 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="url"
                dir="ltr"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com/audio.mp3"
                required
                className="rounded-xl bg-[#0C0F18] border border-white/15 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-400 text-left"
              />
              <input
                type="text"
                value={urlTitle}
                onChange={(e) => setUrlTitle(e.target.value)}
                placeholder="اسم الصوت (اختياري)"
                className="rounded-xl bg-[#0C0F18] border border-white/15 px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isAdding}
                className="px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-[#041B29] font-black text-xs cursor-pointer transition"
              >
                إضافة وتشغيل
              </button>
            </div>
          </form>
        )}

        {/* Search & Filter Tabs */}
        <section className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث في الأصوات والملفات المضافة..."
              className="w-full rounded-2xl bg-[#141824] border border-white/10 pr-10 pl-9 py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-400/60"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="w-6 h-6 rounded-full hover:bg-white/10 flex items-center justify-center text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                aria-label="مسح البحث"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {filterTabs.map((tab) => {
              const active = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 flex items-center gap-1.5 border cursor-pointer transition ${
                    active
                      ? 'bg-teal-500/20 border-teal-400/50 text-teal-200'
                      : 'bg-[#141824] border-white/10 text-slate-300 hover:bg-white/5'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="text-[10px] opacity-75 tabular-nums">({fmt(tab.count)})</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Track List */}
        <section className="space-y-2">
          {filteredTracks.length === 0 ? (
            <div className="rounded-2xl bg-[#141824] border border-white/10 p-8 text-center space-y-2">
              <Music className="w-8 h-8 text-slate-500 mx-auto" />
              <div className="text-sm font-bold text-slate-300">لا توجد أصوات مطابقة حالياً</div>
              <p className="text-xs text-slate-500">
                {activeFilter === 'DEVICE'
                  ? 'اضغط على "إضافة أصوات من الهاتف" لاختيار ملفاتك الصوتية.'
                  : activeFilter === 'URL'
                  ? 'اضغط على "إضافة رابط صوتي خارجي" لإضافة رابط مباشر.'
                  : 'جرّب تغيير البحث أو اختيار تصنيف آخر.'}
              </p>
            </div>
          ) : (
            filteredTracks.map((track) => {
              const isCurrent = currentTrack?.id === track.id;
              const isRowPlaying = isCurrent && lib.isPlaying;
              return (
                <div
                  key={track.id}
                  onClick={() => void audioLibrary.togglePlayPause(track.id)}
                  className={`rounded-2xl p-3 sm:p-3.5 border flex items-center gap-3 cursor-pointer transition ${
                    isCurrent
                      ? 'bg-teal-500/12 border-teal-400/40'
                      : 'bg-[#141824]/90 border-white/8 hover:bg-[#1B2030]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void audioLibrary.togglePlayPause(track.id);
                    }}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition ${
                      isRowPlaying
                        ? 'bg-teal-400 text-[#042420]'
                        : isCurrent
                        ? 'bg-teal-500/25 text-teal-200'
                        : 'bg-white/8 text-white'
                    }`}
                    aria-label={isRowPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                  >
                    {isRowPlaying ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current ms-0.5" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-sm font-bold text-white truncate">{track.title}</div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1 text-teal-300/90 shrink-0">
                        {sourceIcon(track.sourceType)}
                        <span>{getAudioSourceBadge(track.sourceType)}</span>
                      </span>
                      <span className="truncate">{track.artist}</span>
                    </div>
                  </div>

                  <span className="text-[11px] text-slate-400 tabular-nums shrink-0 hidden sm:inline">
                    {track.durationSec > 0 ? fmt(formatAudioTime(track.durationSec)) : '--:--'}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      audioLibrary.toggleFavorite(track.id);
                    }}
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition ${
                      track.isFavorite ? 'text-rose-400' : 'text-slate-500 hover:text-white'
                    }`}
                    aria-label="المفضلة"
                  >
                    <Heart className={`w-4 h-4 ${track.isFavorite ? 'fill-rose-400' : ''}`} />
                  </button>

                  {track.sourceType !== 'BUILTIN' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void audioLibrary.deleteTrack(track.id);
                        showToast('تم حذف المقطع الصوتي');
                      }}
                      className="w-8 h-8 rounded-full hover:bg-rose-500/20 text-slate-500 hover:text-rose-300 flex items-center justify-center shrink-0 cursor-pointer transition"
                      aria-label="حذف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </section>
      </main>
    </div>
  );
};
