import React from 'react';
import {
  Edit3,
  FileUp,
  Globe,
  Menu,
  Pin,
  Settings,
} from 'lucide-react';
import { WidgetPreviewCard } from '../components/WidgetPreviewCard';
import { WADIGET_CATALOG } from '../data/wadigetCatalog';
import { useApp } from '../store/AppContext';
import { formatNumerals } from '../utils/numeralFormatter';

export const HomeScreen: React.FC = () => {
  const {
    allWidgets,
    activeLauncherWidget,
    useArabicNumerals,
    setCategoryFilter,
    navigateTo,
    openSideNav,
    pinToHomeScreen,
    incrementCounter,
  } = useApp();

  const featuredWidget = activeLauncherWidget || allWidgets[0] || WADIGET_CATALOG[0];
  const fmt = (v: string | number) => formatNumerals(v, useArabicNumerals);

  return (
    <div className="min-h-screen w-full text-white flex flex-col">
      {/* Full-Width Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0A0B0F]/65 backdrop-blur-md border-b border-white/10">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={openSideNav}
              className="w-10 h-10 rounded-full bg-[#171820] border border-white/10 text-white flex items-center justify-center hover:bg-white/10 cursor-pointer"
              aria-label="القائمة الجانبية"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-black text-base sm:text-lg text-white">الثيمات</h1>
              <p className="text-[11px] text-slate-400">استوديو الويدجات والخلفيات والمتصفح</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigateTo({ name: 'InAppBrowser' })}
              className="px-3.5 h-10 rounded-full bg-[#171820] border border-white/10 text-sky-300 hover:bg-white/10 flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Globe className="w-4 h-4" />
              <span className="hidden sm:inline">المتصفح</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo({ name: 'Settings' })}
              className="w-10 h-10 rounded-full bg-[#171820] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              aria-label="الإعدادات"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Full-Screen Responsive Workspace */}
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-10">
        {/* 1. Active Launcher Widget */}
        <section className="space-y-3 w-full">
          <div className="flex items-center justify-between">
            <span className="text-sm font-extrabold text-white">الويدجت النشط على الشاشة</span>
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('ALL');
                navigateTo({ name: 'AllWidgets' });
              }}
              className="text-xs font-bold text-amber-400 hover:underline cursor-pointer"
            >
              تصفح الكل ({fmt(allWidgets.length)} ويدجت حقيقية)
            </button>
          </div>

          <WidgetPreviewCard
            config={featuredWidget}
            isInteractive
            onCounterIncrement={(id) => incrementCounter(id)}
          />

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => pinToHomeScreen(featuredWidget)}
              className="py-2.5 rounded-2xl bg-white text-black font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Pin className="w-4 h-4" />
              <span>تثبيت</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo({ name: 'Editor', widgetId: featuredWidget.id })}
              className="py-2.5 rounded-2xl bg-[#171820] border border-white/10 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
              <span>التخصيص</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo({ name: 'Import' })}
              className="py-2.5 rounded-2xl bg-[#171820] border border-white/10 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileUp className="w-4 h-4 text-sky-400" />
              <span>استيراد JSON</span>
            </button>
          </div>
        </section>

        {/* 2. Real Widgets Quick Categories Strip */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-300">
              أقسام الويدجات الحقيقية ({fmt(allWidgets.length)})
            </span>
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('ALL');
                navigateTo({ name: 'AllWidgets' });
              }}
              className="text-[11px] font-bold text-sky-400 hover:underline cursor-pointer"
            >
              عرض الكل
            </button>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {(
              [
                { id: 'PRAYER', label: 'أوقات الصلاة' },
                { id: 'ISLAMIC', label: 'آية وإسلامي' },
                { id: 'CLOCKS', label: 'الساعات' },
                { id: 'HIJRI', label: 'التقويم الهجري' },
                { id: 'CALENDAR', label: 'التقويمات' },
                { id: 'CIVILIZATIONS', label: 'حضارات' },
                { id: 'WEATHER', label: 'الطقس' },
                { id: 'DEVICE', label: 'الجهاز' },
                { id: 'REMINDERS', label: 'التذكيرات' },
                { id: 'MUSIC', label: 'الموسيقى' },
                { id: 'OCCASIONS', label: 'المناسبات' },
                { id: 'FOOTBALL', label: 'كرة القدم' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat.id);
                  navigateTo({ name: 'AllWidgets' });
                }}
                className="px-3.5 py-2 rounded-2xl bg-[#171820]/90 hover:bg-[#222531] border border-white/10 text-xs font-bold text-slate-200 whitespace-nowrap shrink-0 cursor-pointer transition"
              >
                {cat.label}
              </button>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};
