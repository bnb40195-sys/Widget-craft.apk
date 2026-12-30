import React, { useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  Crown,
  ImagePlus,
  Maximize2,
  MousePointerClick,
  Palette,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Type,
  Clock,
  X,
} from 'lucide-react';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import { WidgetPreviewCard } from '../components/WidgetPreviewCard';
import { OFFLINE_QUOTES } from '../data/offlineData';
import { useApp } from '../store/AppContext';
import {
  createDefaultWidgetConfig,
  WidgetArabicFont,
  WidgetBgStyle,
  WidgetConfig,
  WidgetDateFormatMode,
  WidgetLatinFont,
  WidgetSizeId,
  WidgetTouchAction,
} from '../types/models';
import { fileToDataUrl } from '../utils/indexedDbStorage';
import { POPULAR_CITIES } from '../utils/islamicTimeCalculator';
import { formatNumerals } from '../utils/numeralFormatter';

const SIZE_CHOICES: { label: string; size: WidgetSizeId }[] = [
  { label: '2x1', size: 'WIDE_4x1' },
  { label: '4x1', size: 'WIDE_4x1' },
  { label: '3x1', size: 'WIDE_4x1' },
  { label: '5x2', size: 'MEDIUM_4x2' },
  { label: '4x2', size: 'MEDIUM_4x2' },
  { label: '4x4', size: 'LARGE_4x4' },
];

const BG_SWATCHES = ['#0E0F13', '#161922', '#0B1A16', '#18120B', '#140E26', '#1C0D16', '#091220', '#F4F4F5'];
const TEXT_SWATCHES = ['#FFFFFF', '#FDE68A', '#6EE7B7', '#38BDF8', '#FCA5A5', '#DDD6FE', '#18181B'];

const ARABIC_FONTS: { id: WidgetArabicFont; label: string }[] = [
  { id: 'Amiri', label: 'أميري' },
  { id: 'Aref Ruqaa', label: 'عارف رقعة' },
  { id: 'Reem Kufi', label: 'ريم كوفي' },
  { id: 'Cairo', label: 'القاهرة' },
];

const LATIN_FONTS: WidgetLatinFont[] = ['Inter', 'Montserrat', 'Poppins', 'Anton'];

const TOUCH_ACTIONS: { id: WidgetTouchAction; label: string; sub: string }[] = [
  { id: 'NONE', label: 'بدون إجراء', sub: 'عرض فقط' },
  { id: 'QUICK_EDIT', label: 'التعديل من الشاشة الرئيسية', sub: 'تبديل الخيارات سريعاً' },
  { id: 'WIDGET', label: 'فتح الويدجت', sub: 'توسيع في الشاشة' },
  { id: 'WADIGET', label: 'فتح الاستوديو', sub: 'عرض المحرر والتخصيص' },
  { id: 'REFRESH', label: 'تحديث البيانات', sub: 'تحديث الطقس والصلاة' },
  { id: 'APP', label: 'فتح تطبيق', sub: 'تشغيل اختصار مرتبط' },
  { id: 'URL', label: 'فتح رابط مخصص', sub: 'انتقال لصفحة خارجية' },
];

export const WidgetEditorScreen: React.FC<{
  widgetId?: string | null;
  baseTemplate?: WidgetConfig | null;
}> = ({ widgetId, baseTemplate }) => {
  const { allWidgets, useArabicNumerals, saveWidget, pinToHomeScreen, navigateBack, showToast } = useApp();

  const initialWidget =
    baseTemplate ||
    allWidgets.find((w) => w.id === widgetId) ||
    createDefaultWidgetConfig({
      name: 'ويدجت جديد',
      tagline: 'الساعات',
    });

  const [draft, setDraft] = useState<WidgetConfig>({ ...initialWidget });
  const [activeTab, setActiveTab] = useState<'BASIC' | 'ADVANCED'>('BASIC');
  const [openSection, setOpenSection] = useState<'TEXT' | 'TIME' | 'STYLE' | 'ACTION' | null>('TEXT');
  const [darkStage, setDarkStage] = useState(false);
  const [showZoomModal, setShowZoomModal] = useState(false);
  const bgFileRef = useRef<HTMLInputElement | null>(null);

  const patch = (updates: Partial<WidgetConfig>) => {
    setDraft((prev) => ({ ...prev, ...updates }));
  };

  const fmt = (v: string | number) => formatNumerals(v, useArabicNumerals);

  const handleReset = () => {
    setDraft({ ...initialWidget });
    showToast('تمت استعادة الإعدادات الأصلية لهذا الويدجت');
  };

  const handleApplyAndPin = () => {
    const updated = { ...draft, isActiveOnLauncher: true, updatedAt: Date.now() };
    saveWidget(updated, false);
    pinToHomeScreen(updated);
    navigateBack();
  };

  const handleBgImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await fileToDataUrl(file);
      patch({ customBackgroundUri: url });
    } catch {
      showToast('تعذر قراءة الصورة');
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0B0F] text-white flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0A0B0F]/95 backdrop-blur-md px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <SideMenuTrigger />
          <button
            type="button"
            onClick={navigateBack}
            className="inline-flex items-center gap-1 text-sm font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 rotate-180" />
            <span>رجوع</span>
          </button>
        </div>

        <h1 className="font-extrabold text-base text-white">التخصيص</h1>

        <button
          type="button"
          onClick={() => saveWidget(draft)}
          className="text-sm font-extrabold text-amber-500 hover:text-amber-400 cursor-pointer"
        >
          حفظ
        </button>
      </header>

      <main className="flex-1 flex flex-col w-full px-4 sm:px-6 lg:px-8 pb-28 space-y-4">
        {/* Live Stage Preview */}
        <section
          className="relative rounded-3xl p-6 sm:p-8 flex flex-col items-center justify-center min-h-[250px] overflow-hidden border border-white/10"
          style={{
            background: darkStage
              ? 'linear-gradient(145deg, #0D0E13, #171923)'
              : 'radial-gradient(circle at 80% 15%, rgba(239,68,68,0.42), transparent 52%), radial-gradient(circle at 18% 20%, rgba(99,102,241,0.55), transparent 55%), radial-gradient(circle at 60% 85%, rgba(20,184,166,0.45), transparent 55%), #0D101B',
          }}
        >
          <div className="w-full max-w-[360px]">
            <WidgetPreviewCard config={draft} isInteractive />
          </div>

          <div className="mt-5 flex items-center gap-2 rounded-2xl bg-black/35 backdrop-blur-md p-1.5 border border-white/10">
            <button
              type="button"
              onClick={() => setDarkStage((d) => !d)}
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              title="تبديل الخلفية"
            >
              <ImagePlus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowZoomModal(true)}
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              title="تكبير المعاينة"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* Bottom Sheet Controls */}
        <section className="rounded-3xl bg-[#121318] border border-white/5 p-4 space-y-4">
          <div className="w-10 h-1 rounded-full bg-white/20 mx-auto" />

          {/* Tabs: الأساسيات / متقدم */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#1B1D24] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('BASIC')}
              className={`py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition cursor-pointer ${
                activeTab === 'BASIC' ? 'bg-white text-black shadow' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Settings2 className="w-4 h-4" />
              <span>الأساسيات</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ADVANCED')}
              className={`py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition cursor-pointer ${
                activeTab === 'ADVANCED' ? 'bg-white text-black shadow' : 'text-slate-300 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>متقدم</span>
            </button>
          </div>

          {activeTab === 'BASIC' ? (
            <div className="space-y-4">
              {/* Size Grid */}
              <div className="rounded-2xl bg-[#171920] p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-slate-300">الحجم</div>
                <div className="grid grid-cols-6 gap-1.5">
                  {SIZE_CHOICES.map((sc) => {
                    const selected = draft.gridSizeLabel === sc.label;
                    return (
                      <button
                        key={sc.label}
                        type="button"
                        onClick={() => patch({ gridSizeLabel: sc.label, size: sc.size })}
                        className={`py-2 rounded-xl text-xs font-bold tabular-nums border transition cursor-pointer ${
                          selected
                            ? 'bg-white text-black border-white'
                            : 'bg-[#101116] text-slate-300 border-white/10 hover:border-white/25'
                        }`}
                      >
                        {fmt(sc.label)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Background Controls */}
              <div className="rounded-2xl bg-[#171920] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">الخلفية</span>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <span>إظهار الخلفية</span>
                    <input
                      type="checkbox"
                      checked={draft.showBackground}
                      onChange={(e) => patch({ showBackground: e.target.checked })}
                      className="w-4 h-4 accent-white"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'SOLID', label: 'صلبة' },
                      { id: 'GRADIENT', label: 'متدرجة' },
                      { id: 'GLASS', label: 'زجاجية' },
                    ] as { id: WidgetBgStyle; label: string }[]
                  ).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => patch({ bgStyle: st.id })}
                      className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        draft.bgStyle === st.id
                          ? 'bg-white text-black border-white'
                          : 'bg-[#101116] text-slate-300 border-white/10'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>الشفافية</span>
                    <span className="tabular-nums">{fmt(draft.backgroundOpacity)}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={draft.backgroundOpacity}
                    onChange={(e) => patch({ backgroundOpacity: Number(e.target.value) })}
                    className="w-full accent-white"
                  />
                </div>
              </div>

              {/* Time & Temp */}
              <div className="rounded-2xl bg-[#171920] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.use24Hour)}
                    onChange={(e) => patch({ use24Hour: e.target.checked })}
                    className="w-4 h-4 accent-white"
                  />
                  <span>{fmt('الوقت بنظام 24 ساعة')}</span>
                </label>

                <div className="flex items-center gap-1 rounded-xl bg-[#101116] p-1">
                  {(['C', 'F'] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => patch({ tempUnit: u })}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                        draft.tempUnit === u ? 'bg-white text-black' : 'text-slate-400'
                      }`}
                    >
                      °{u}
                    </button>
                  ))}
                </div>
              </div>

              {/* Gregorian Date Format & Scale */}
              <div className="rounded-2xl bg-[#171920] p-3.5 space-y-3">
                <div className="text-xs font-bold text-slate-300">التاريخ الميلادي</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'DESIGN', label: 'التصميم' },
                      { id: 'FULL', label: 'كامل' },
                      { id: 'SHORT', label: 'مختصر' },
                    ] as { id: WidgetDateFormatMode; label: string }[]
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => patch({ dateFormatMode: m.id })}
                      className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                        draft.dateFormatMode === m.id
                          ? 'bg-white text-black border-white'
                          : 'bg-[#101116] text-slate-300 border-white/10'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>حجم خط التاريخ</span>
                    <span className="tabular-nums">{fmt(draft.dateFontScale)}%</span>
                  </div>
                  <input
                    type="range"
                    min={75}
                    max={140}
                    value={draft.dateFontScale}
                    onChange={(e) => patch({ dateFontScale: Number(e.target.value) })}
                    className="w-full accent-white"
                  />
                </div>
              </div>

              {/* Frame / Radius */}
              <div className="rounded-2xl bg-[#171920] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">الإطار</span>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <span>إظهار الحدود</span>
                    <input
                      type="checkbox"
                      checked={draft.showBorder}
                      onChange={(e) => patch({ showBorder: e.target.checked })}
                      className="w-4 h-4 accent-white"
                    />
                  </label>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                    <span>انحناء الزوايا</span>
                    <span className="tabular-nums">{fmt(draft.cornerRadiusDp)} px</span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={38}
                    value={draft.cornerRadiusDp}
                    onChange={(e) => patch({ cornerRadiusDp: Number(e.target.value) })}
                    className="w-full accent-white"
                  />
                </div>
              </div>

              {/* Colors */}
              <div className="rounded-2xl bg-[#171920] p-3.5 space-y-3">
                <div className="text-xs font-bold text-slate-300">الألوان</div>
                <div className="space-y-2">
                  <div className="text-[11px] text-slate-400">لون الخلفية</div>
                  <div className="flex flex-wrap items-center gap-2">
                    {BG_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => patch({ customPrimaryColor: c })}
                        className="w-8 h-8 rounded-full border-2 cursor-pointer"
                        style={{
                          backgroundColor: c,
                          borderColor: draft.customPrimaryColor === c ? '#FFFFFF' : 'rgba(255,255,255,0.2)',
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div className="space-y-2 pt-1">
                  <div className="text-[11px] text-slate-400">لون النص</div>
                  <div className="flex flex-wrap items-center gap-2">
                    {TEXT_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => patch({ customTextColor: c })}
                        className="w-8 h-8 rounded-full border-2 cursor-pointer"
                        style={{
                          backgroundColor: c,
                          borderColor: draft.customTextColor === c ? '#F59E0B' : 'rgba(255,255,255,0.2)',
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* ADVANCED TAB - Collapsible sections matching screenshot 5 */
            <div className="space-y-2.5">
              {/* 1. النص */}
              <div className="rounded-2xl bg-[#171920] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenSection(openSection === 'TEXT' ? null : 'TEXT')}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-sm font-bold text-white cursor-pointer"
                >
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition ${openSection === 'TEXT' ? 'rotate-180' : ''}`} />
                  <span className="inline-flex items-center gap-2.5">
                    <span>النص</span>
                    <Type className="w-4 h-4 text-slate-300" />
                  </span>
                </button>
                {openSection === 'TEXT' && (
                  <div className="px-4 pb-4 space-y-3 border-t border-white/5 pt-3">
                    <div>
                      <div className="text-[11px] text-slate-400 mb-1.5">الخط العربي</div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {ARABIC_FONTS.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => patch({ arabicFont: f.id })}
                            className={`py-2 px-2 rounded-xl text-xs font-bold border cursor-pointer ${
                              draft.arabicFont === f.id
                                ? 'bg-white text-black border-white'
                                : 'bg-[#101116] text-slate-300 border-white/10'
                            }`}
                            style={{ fontFamily: f.id }}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] text-slate-400 mb-1.5">الخط اللاتيني والأرقام</div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {LATIN_FONTS.map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => patch({ latinFont: f })}
                            className={`py-2 rounded-xl text-[11px] font-bold border cursor-pointer ${
                              draft.latinFont === f
                                ? 'bg-white text-black border-white'
                                : 'bg-[#101116] text-slate-300 border-white/10'
                            }`}
                            style={{ fontFamily: f }}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] text-slate-400 mb-1.5">شكل الأرقام</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(
                          [
                            { id: null, label: 'تلقائي' },
                            { id: 'ARABIC', label: '٣٢١' },
                            { id: 'WESTERN', label: '321' },
                          ] as const
                        ).map((n) => (
                          <button
                            key={String(n.id)}
                            type="button"
                            onClick={() => patch({ numeralMode: n.id })}
                            className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                              draft.numeralMode === n.id
                                ? 'bg-white text-black border-white'
                                : 'bg-[#101116] text-slate-300 border-white/10'
                            }`}
                          >
                            {n.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                        <span>حجم خط الثلث</span>
                        <span className="tabular-nums">{fmt(draft.thuluthScale)}%</span>
                      </div>
                      <input
                        type="range"
                        min={75}
                        max={135}
                        value={draft.thuluthScale}
                        onChange={(e) => patch({ thuluthScale: Number(e.target.value) })}
                        className="w-full accent-white"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* 2. الوقت */}
              <div className="rounded-2xl bg-[#171920] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenSection(openSection === 'TIME' ? null : 'TIME')}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-sm font-bold text-white cursor-pointer"
                >
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition ${openSection === 'TIME' ? 'rotate-180' : ''}`} />
                  <span className="inline-flex items-center gap-2.5">
                    <span>الوقت</span>
                    <Clock className="w-4 h-4 text-slate-300" />
                  </span>
                </button>
                {openSection === 'TIME' && (
                  <div className="px-4 pb-4 space-y-3 border-t border-white/5 pt-3">
                    <div className="text-[11px] text-slate-400">المدينة (الطقس والصلاة)</div>
                    <div className="flex flex-wrap gap-1.5">
                      {POPULAR_CITIES.slice(0, 10).map((c) => (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() =>
                            patch({
                              cityName: c.name,
                              cityLatitude: c.latitude,
                              cityLongitude: c.longitude,
                              cityTimeZone: c.timeZoneOffsetHours,
                            })
                          }
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] border cursor-pointer ${
                            draft.cityName === c.name
                              ? 'bg-white text-black border-white font-bold'
                              : 'bg-[#101116] text-slate-300 border-white/10'
                          }`}
                        >
                          {c.name.split(' (')[0]}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <label className="flex items-center justify-between rounded-xl bg-[#101116] px-3 py-2 text-xs cursor-pointer">
                        <span>إظهار التاريخ</span>
                        <input
                          type="checkbox"
                          checked={draft.showDate}
                          onChange={(e) => patch({ showDate: e.target.checked })}
                          className="accent-white"
                        />
                      </label>
                      <label className="flex items-center justify-between rounded-xl bg-[#101116] px-3 py-2 text-xs cursor-pointer">
                        <span>إظهار الثواني</span>
                        <input
                          type="checkbox"
                          checked={draft.showSeconds}
                          onChange={(e) => patch({ showSeconds: e.target.checked })}
                          className="accent-white"
                        />
                      </label>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-300">ضبط الهجري (أيام)</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => patch({ hijriDayOffset: draft.hijriDayOffset - 1 })}
                          className="w-8 h-8 rounded-xl bg-[#101116] border border-white/10 cursor-pointer"
                        >
                          -
                        </button>
                        <span className="w-8 text-center text-xs font-bold tabular-nums">{fmt(draft.hijriDayOffset)}</span>
                        <button
                          type="button"
                          onClick={() => patch({ hijriDayOffset: draft.hijriDayOffset + 1 })}
                          className="w-8 h-8 rounded-xl bg-[#101116] border border-white/10 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 3. النمط والمحتوى */}
              <div className="rounded-2xl bg-[#171920] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenSection(openSection === 'STYLE' ? null : 'STYLE')}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-sm font-bold text-white cursor-pointer"
                >
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition ${openSection === 'STYLE' ? 'rotate-180' : ''}`} />
                  <span className="inline-flex items-center gap-2.5">
                    <span>النمط</span>
                    <Palette className="w-4 h-4 text-slate-300" />
                  </span>
                </button>
                {openSection === 'STYLE' && (
                  <div className="px-4 pb-4 space-y-3 border-t border-white/5 pt-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">اسم الويدجت</label>
                      <input
                        type="text"
                        value={draft.name}
                        onChange={(e) => patch({ name: e.target.value })}
                        className="w-full rounded-xl bg-[#101116] border border-white/10 px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">النص الرئيسي / العبارة</label>
                      <input
                        type="text"
                        value={draft.quranAyahText || draft.noteContent}
                        onChange={(e) =>
                          patch({
                            quranAyahText: e.target.value,
                            noteContent: e.target.value,
                            quoteArabic: e.target.value,
                          })
                        }
                        className="w-full rounded-xl bg-[#101116] border border-white/10 px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <input ref={bgFileRef} type="file" accept="image/*" className="hidden" onChange={handleBgImage} />
                      <button
                        type="button"
                        onClick={() => bgFileRef.current?.click()}
                        className="px-3 py-2 rounded-xl bg-white/10 text-xs font-bold text-white cursor-pointer"
                      >
                        اختيار صورة خلفية للويدجت
                      </button>
                      {draft.customBackgroundUri && (
                        <button
                          type="button"
                          onClick={() => patch({ customBackgroundUri: null })}
                          className="px-3 py-2 rounded-xl bg-rose-500/20 text-xs font-bold text-rose-300 cursor-pointer"
                        >
                          إزالة الصورة
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const q = OFFLINE_QUOTES[Math.floor(Math.random() * OFFLINE_QUOTES.length)];
                          patch({ quoteArabic: q.arabic, quoteAuthor: q.author });
                        }}
                        className="px-3 py-2 rounded-xl bg-white/5 text-xs text-slate-300 cursor-pointer"
                      >
                        تغيير الحكمة
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 4. إجراء اللمس */}
              <div className="rounded-2xl bg-[#171920] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenSection(openSection === 'ACTION' ? null : 'ACTION')}
                  className="w-full px-4 py-3.5 flex items-center justify-between text-sm font-bold text-white cursor-pointer"
                >
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition ${openSection === 'ACTION' ? 'rotate-180' : ''}`} />
                  <span className="inline-flex items-center gap-2.5">
                    <span>إجراء</span>
                    <MousePointerClick className="w-4 h-4 text-slate-300" />
                  </span>
                </button>
                {openSection === 'ACTION' && (
                  <div className="px-4 pb-4 space-y-2.5 border-t border-white/5 pt-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {TOUCH_ACTIONS.map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => patch({ touchAction: act.id })}
                          className={`p-2.5 rounded-xl border text-start cursor-pointer ${
                            draft.touchAction === act.id
                              ? 'bg-white text-black border-white'
                              : 'bg-[#101116] text-slate-200 border-white/10'
                          }`}
                        >
                          <div className="text-xs font-bold">{act.label}</div>
                          <div className={`text-[10px] ${draft.touchAction === act.id ? 'text-black/70' : 'text-slate-400'}`}>
                            {act.sub}
                          </div>
                        </button>
                      ))}
                    </div>
                    <label className="flex items-center justify-between rounded-xl bg-[#101116] px-3 py-2.5 text-xs font-bold text-white cursor-pointer">
                      <span>التعديل من الشاشة الرئيسية</span>
                      <input
                        type="checkbox"
                        checked={draft.homeScreenQuickEdit}
                        onChange={(e) => patch({ homeScreenQuickEdit: e.target.checked })}
                        className="w-4 h-4 accent-white"
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Sticky Bottom Apply + Reset */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-[#0A0B0F]/95 backdrop-blur-md border-t border-white/10 px-4 sm:px-6 lg:px-8 py-3.5">
        <div className="w-full flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleApplyAndPin}
            className="flex-1 py-3.5 rounded-2xl bg-white text-black font-black text-sm hover:bg-slate-100 transition cursor-pointer"
          >
            تطبيق وإضافة
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="w-12 h-12 rounded-2xl bg-[#171920] border border-white/10 text-slate-200 flex items-center justify-center hover:bg-white/10 cursor-pointer shrink-0"
            title="إعادة تعيين"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Zoom Modal */}
      {showZoomModal && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowZoomModal(false)}
        >
          <div className="w-full max-w-md space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-400">
                <Crown className="w-4 h-4" /> معاينة مكبرة — {draft.name}
              </span>
              <button
                type="button"
                onClick={() => setShowZoomModal(false)}
                className="p-2 rounded-full bg-white/10 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <WidgetPreviewCard config={draft} isInteractive />
          </div>
        </div>
      )}
    </div>
  );
};
