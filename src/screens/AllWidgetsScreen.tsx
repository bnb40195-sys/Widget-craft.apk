import React, { useState } from 'react';
import {
  ArrowRight,
  Blocks,
  Crown,
  FileUp,
  Heart,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import { WidgetPreviewCard } from '../components/WidgetPreviewCard';
import { useApp } from '../store/AppContext';
import { WADIGET_CATEGORIES, WidgetConfig } from '../types/models';
import { formatNumerals } from '../utils/numeralFormatter';

export const AllWidgetsScreen: React.FC = () => {
  const {
    allWidgets,
    searchQuery,
    selectedCategoryFilter,
    useArabicNumerals,
    setSearchQuery,
    setCategoryFilter,
    navigateBack,
    navigateTo,
    incrementCounter,
    toggleFavoriteWidget,
  } = useApp();

  const [showOnlyFavs, setShowOnlyFavs] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  const fmt = (v: string | number) => formatNumerals(v, useArabicNumerals);

  const filteredWidgets = allWidgets.filter((w) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q || w.name.toLowerCase().includes(q) || w.tagline.toLowerCase().includes(q);
    const matchesCategory =
      selectedCategoryFilter === 'ALL' || w.category === selectedCategoryFilter;
    const matchesFav = !showOnlyFavs || w.isFavorite;
    return matchesSearch && matchesCategory && matchesFav;
  });

  const renderCard = (widget: WidgetConfig) => {
    const isFullWidth = widget.isWideCard || widget.size === 'WIDE_4x1' || widget.size === 'LARGE_4x4';
    return (
      <div
        key={widget.id}
        onClick={() => navigateTo({ name: 'Editor', widgetId: widget.id })}
        className={`relative rounded-3xl bg-[#141418] border border-white/10 hover:border-white/25 overflow-hidden p-3 flex flex-col justify-between gap-3 transition cursor-pointer ${
          isFullWidth ? 'col-span-2' : 'col-span-2 sm:col-span-1'
        }`}
      >
        {/* Top-right decorative gold corner */}
        {widget.showCrown && (
          <div
            className="absolute top-0 end-0 w-10 h-10 bg-gradient-to-bl from-amber-300 via-amber-400 to-amber-500 flex items-start justify-end p-1.5 z-20 pointer-events-none"
            style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%)' }}
          >
            <Crown className="w-3.5 h-3.5 text-black fill-black" />
          </div>
        )}

        {/* Top-start status pill (جديد / شائع / إنترنت) */}
        {widget.badgeLabel && (
          <div className="absolute top-4 start-4 z-20 pointer-events-none">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                widget.badgeLabel === 'جديد'
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                  : widget.badgeLabel === 'إنترنت'
                  ? 'bg-sky-500/15 border-sky-400/50 text-sky-300'
                  : 'bg-amber-500/15 border-amber-400/50 text-amber-300'
              }`}
            >
              {widget.badgeLabel}
            </span>
          </div>
        )}

        <div className="w-full">
          <WidgetPreviewCard
            config={widget}
            compact={!isFullWidth}
            isInteractive
            onCounterIncrement={(id) => incrementCounter(id)}
          />
        </div>

        {/* Footer: Heart + Title/Category */}
        <div className="flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleFavoriteWidget(widget.id);
            }}
            className={`w-9 h-9 rounded-full flex items-center justify-center border transition cursor-pointer shrink-0 ${
              widget.isFavorite
                ? 'bg-rose-500/20 border-rose-500/50 text-rose-400'
                : 'bg-[#1C1D24] border-white/10 text-slate-400 hover:text-white'
            }`}
            aria-label="مفضلة"
          >
            <Heart className={`w-4 h-4 ${widget.isFavorite ? 'fill-rose-400' : ''}`} />
          </button>

          <div className="text-end min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-extrabold text-white truncate">{widget.name}</div>
            <div className="text-[11px] text-slate-400 truncate">{widget.tagline}</div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#0A0B0F] text-white flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0A0B0F]/95 backdrop-blur-md border-b border-white/5">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <SideMenuTrigger />
            <button
              type="button"
              onClick={navigateBack}
              className="w-9 h-9 rounded-full bg-[#171820] border border-white/10 flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
              aria-label="رجوع"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <h1 className="font-black text-base text-white">جميع الويدجات</h1>
              <span className="px-2 py-0.5 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-300 text-[11px] font-extrabold tabular-nums">
                {fmt(allWidgets.length)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowOnlyFavs((f) => !f)}
              className={`w-9 h-9 rounded-full flex items-center justify-center border transition cursor-pointer ${
                showOnlyFavs
                  ? 'bg-rose-500 border-rose-400 text-white'
                  : 'bg-[#171820] border-white/10 text-slate-300 hover:text-white'
              }`}
              title="المفضلة"
            >
              <Heart className={`w-4 h-4 ${showOnlyFavs ? 'fill-white' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setShowSearch((s) => !s)}
              className="w-9 h-9 rounded-full bg-[#171820] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              title="بحث"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigateTo({ name: 'Import' })}
              className="w-9 h-9 rounded-full bg-[#171820] border border-white/10 flex items-center justify-center text-sky-400 hover:bg-white/10 cursor-pointer"
              title="استيراد JSON"
            >
              <FileUp className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Optional Expandable Search */}
        {showSearch && (
          <div className="w-full px-4 sm:px-6 lg:px-8 pb-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute top-3 start-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث في الويدجات..."
                className="w-full rounded-2xl bg-[#141418] border border-white/10 ps-10 pe-10 py-2.5 text-xs text-white focus:outline-none focus:border-white/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute top-2.5 end-3 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Horizontal Category Bar */}
        <div className="w-full px-4 sm:px-6 lg:px-8 pb-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {WADIGET_CATEGORIES.map((cat) => {
              const active = selectedCategoryFilter === cat.id;
              const catCount =
                cat.id === 'ALL'
                  ? allWidgets.length
                  : allWidgets.filter((w) => w.category === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-4 py-2 rounded-full text-xs whitespace-nowrap shrink-0 transition cursor-pointer ${
                    active
                      ? 'bg-white text-black font-extrabold shadow-sm'
                      : 'bg-[#17181E] text-slate-300 border border-white/5 hover:border-white/20'
                  }`}
                >
                  {cat.titleAr} ({fmt(catCount)})
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Gallery Grid */}
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-4 pb-8">
        <div className="flex items-center justify-between mb-3 px-1">
          <span className="text-xs text-slate-400">
            عدد التصاميم: <strong className="text-white tabular-nums">{fmt(filteredWidgets.length)}</strong>
          </span>
          <button
            type="button"
            onClick={() => navigateTo({ name: 'Editor' })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white text-black text-xs font-extrabold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>تصميم جديد</span>
          </button>
        </div>

        {filteredWidgets.length === 0 ? (
          <div className="rounded-3xl bg-[#141418] border border-white/10 p-10 text-center space-y-3">
            <Blocks className="w-10 h-10 text-slate-500 mx-auto" />
            <div className="text-sm font-bold text-white">لا توجد ويدجات مطابقة</div>
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('ALL');
                setSearchQuery('');
                setShowOnlyFavs(false);
              }}
              className="px-4 py-2 rounded-full bg-white text-black text-xs font-extrabold cursor-pointer"
            >
              عرض الكل
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5">{filteredWidgets.map(renderCard)}</div>
        )}
      </main>
    </div>
  );
};
