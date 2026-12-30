import React, { useRef } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Bell,
  Check,
  Hash,
  Image as ImageIcon,
  Info,
  Languages,
  Palette,
} from 'lucide-react';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import { useApp } from '../store/AppContext';
import { fileToDataUrl } from '../utils/indexedDbStorage';
import { formatNumerals } from '../utils/numeralFormatter';

export const SettingsScreen: React.FC = () => {
  const {
    appLanguage,
    useArabicNumerals,
    is24HourFormat,
    wallpaper,
    notificationShortcutsEnabled,
    navigateBack,
    navigateTo,
    setAppLanguage,
    toggleArabicNumerals,
    toggle24HourFormat,
    updateWallpaper,
    setExternalWallpaperUri,
    toggleNotificationShortcuts,
  } = useApp();

  const isEn = appLanguage === 'en';
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    setExternalWallpaperUri(dataUrl);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 bg-[#1A1C26]/95 backdrop-blur-md border-b border-white/10">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-3">
          <SideMenuTrigger />
          <button
            type="button"
            onClick={navigateBack}
            className="p-2 rounded-xl hover:bg-white/10 text-white cursor-pointer"
          >
            <ArrowRight className={`w-5 h-5 ${isEn ? 'rotate-180' : ''}`} />
          </button>
          <div className="min-w-0">
            <h1 className="font-bold text-base sm:text-lg text-white truncate">
              {isEn ? 'App Settings ⚙️' : 'إعدادات التطبيق ⚙️'}
            </h1>
            <p className="text-[11px] text-slate-400 truncate">
              {isEn
                ? 'Language, numerals, appearance and wallpapers'
                : 'تخصيص اللغة، تنسيق الأرقام، المظهر والخلفيات'}
            </p>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-5 space-y-4 pb-20">
        {/* 1. Language */}
        <section className="rounded-2xl bg-[#1E202B] border border-[#334155] p-4 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center">
              <Languages className="w-4 h-4" />
            </div>
            <h2 className="font-bold text-sm text-white">
              {isEn ? 'Language & Direction' : 'اللغة والترجمة (Language)'}
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setAppLanguage('ar')}
              className={`rounded-xl p-3 border flex items-center justify-between text-start cursor-pointer transition ${
                appLanguage === 'ar'
                  ? 'bg-blue-600/25 border-[#38BDF8]'
                  : 'bg-[#13151D] border-[#334155]'
              }`}
            >
              <div>
                <div className={`font-bold text-xs ${appLanguage === 'ar' ? 'text-[#38BDF8]' : 'text-white'}`}>
                  العربية (Arabic)
                </div>
                <div className="text-[10px] text-slate-400">{isEn ? 'Arabic' : 'افتراضي'}</div>
              </div>
              {appLanguage === 'ar' && <Check className="w-4 h-4 text-[#38BDF8]" />}
            </button>

            <button
              type="button"
              onClick={() => setAppLanguage('en')}
              className={`rounded-xl p-3 border flex items-center justify-between text-start cursor-pointer transition ${
                appLanguage === 'en'
                  ? 'bg-blue-600/25 border-[#38BDF8]'
                  : 'bg-[#13151D] border-[#334155]'
              }`}
            >
              <div>
                <div className={`font-bold text-xs ${appLanguage === 'en' ? 'text-[#38BDF8]' : 'text-white'}`}>
                  English
                </div>
                <div className="text-[10px] text-slate-400">Global</div>
              </div>
              {appLanguage === 'en' && <Check className="w-4 h-4 text-[#38BDF8]" />}
            </button>
          </div>
        </section>

        {/* 2. Numerals & Clock Format */}
        <section className="rounded-2xl bg-[#1E202B] border border-[#334155] p-4 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-amber-500/15 text-amber-400 flex items-center justify-center">
              <Hash className="w-4 h-4" />
            </div>
            <h2 className="font-bold text-sm text-white">
              {isEn ? 'Numerals & Clock Format' : 'تنسيق الأرقام والساعة'}
            </h2>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="font-bold text-xs sm:text-sm text-white">
                {isEn ? 'App Numerals Format:' : 'صيغة الأرقام في كامل التطبيق:'}
              </div>
              <div className={`text-[11px] ${useArabicNumerals ? 'text-[#38BDF8]' : 'text-slate-400'}`}>
                {useArabicNumerals
                  ? 'الأرقام العربية (١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩ ٠)'
                  : 'الأرقام الإنجليزية (1 2 3 4 5 6 7 8 9 0)'}
              </div>
            </div>
            <button
              type="button"
              onClick={toggleArabicNumerals}
              className="px-3 py-2 rounded-xl bg-[#262938] border border-blue-500/40 flex items-center gap-1.5 text-xs font-bold cursor-pointer shrink-0"
            >
              <span className="text-[#38BDF8]">{useArabicNumerals ? '١٢٣٤' : '1234'}</span>
              <ArrowLeftRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-slate-400">{useArabicNumerals ? '1234' : '١٢٣٤'}</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10">
            <div className="min-w-0 flex-1">
              <div className="font-bold text-xs sm:text-sm text-white">
                {isEn ? 'Clock Display Format:' : 'نظام عرض التوقيت والساعة:'}
              </div>
              <div className={`text-[11px] ${is24HourFormat ? 'text-emerald-400' : 'text-slate-400'}`}>
                {formatNumerals(
                  is24HourFormat ? 'نظام 24 ساعة (00:00 - 23:59)' : 'نظام 12 ساعة (ص / م)',
                  useArabicNumerals
                )}
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={is24HourFormat}
                onChange={(e) => toggle24HourFormat(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-700 rounded-full peer peer-checked:bg-emerald-500 after:content-[''] after:absolute after:top-0.5 after:start-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full" />
            </label>
          </div>
        </section>

        {/* 3. Wallpapers & Appearance */}
        <section className="rounded-2xl bg-[#1E202B] border border-[#334155] p-4 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-purple-500/15 text-purple-400 flex items-center justify-center">
              <Palette className="w-4 h-4" />
            </div>
            <h2 className="font-bold text-sm text-white">
              {isEn ? 'Wallpapers & Appearance' : 'تخصيص الخلفيات والمظهر'}
            </h2>
          </div>

          <p className="text-xs text-slate-400">
            {isEn ? 'Choose wallpaper style or customize background:' : 'اختر من معرض الخلفيات الجاهزة أو أضف صورة من جهازك:'}
          </p>

          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handlePhotoUpload}
          />

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => navigateTo({ name: 'WallpaperStudio' })}
              className="py-2.5 px-3 rounded-xl bg-purple-500/20 border border-purple-500/50 text-purple-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Palette className="w-4 h-4" />
              <span>{isEn ? 'Wallpaper Studio' : 'قسم الخلفيات'}</span>
            </button>
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="py-2.5 px-3 rounded-xl bg-blue-600/20 border border-[#38BDF8]/50 text-sky-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ImageIcon className="w-4 h-4" />
              <span>{isEn ? 'Pick Photo' : 'رفع صورة من الجهاز'}</span>
            </button>
          </div>

          <div className="pt-2">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-slate-400">{isEn ? 'Background Dim Level:' : 'مستوى تعتيم الخلفية:'}</span>
              <span className="font-bold text-[#38BDF8] tabular-nums">
                {formatNumerals(Math.round(wallpaper.dimLevel * 100), useArabicNumerals)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={0.8}
              step={0.02}
              value={wallpaper.dimLevel}
              onChange={(e) => updateWallpaper({ ...wallpaper, dimLevel: Number(e.target.value) })}
              className="w-full accent-[#38BDF8]"
            />
          </div>
        </section>

        {/* 4. Quick Launch Bar */}
        <section className="rounded-2xl bg-[#1E202B] border border-[#334155] p-4 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-blue-500/15 text-blue-400 flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <h2 className="font-bold text-sm text-white">
              {isEn ? 'Quick Launch Shortcuts Bar' : 'شريط الاختصارات السريع'}
            </h2>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="font-bold text-xs sm:text-sm text-white">
                {isEn ? 'Persistent Quick Shortcuts Bar:' : 'تفعيل شريط الاختصارات السريع في الأعلى:'}
              </div>
              <div className={`text-[11px] ${notificationShortcutsEnabled ? 'text-emerald-400' : 'text-slate-400'}`}>
                {notificationShortcutsEnabled ? 'نشط ويعرض التطبيقات بلمسة واحدة' : 'متوقف حالياً'}
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={notificationShortcutsEnabled}
                onChange={(e) => toggleNotificationShortcuts(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-700 rounded-full peer peer-checked:bg-blue-600 after:content-[''] after:absolute after:top-0.5 after:start-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full" />
            </label>
          </div>
        </section>

        {/* 5. About & Privacy */}
        <section className="rounded-2xl bg-[#1E202B] border border-[#334155] p-4 space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <Info className="w-4 h-4" />
            </div>
            <h2 className="font-bold text-sm text-white">
              {isEn ? 'About & Privacy' : 'حول التطبيق والأمان'}
            </h2>
          </div>
          <div className="font-bold text-xs sm:text-sm text-white pt-1">
            {formatNumerals(isEn ? 'Themes Studio - v1.0.0' : 'استوديو ثيمات - الإصدار 1.0.0', useArabicNumerals)}
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            {isEn
              ? 'Built with high privacy, local storage, and geometric-only visuals.'
              : 'مصمم بخصوصية عالية مع حفظ محلي آمن للبيانات، وخالٍ من أي صور لذوات الأرواح.'}
          </p>
        </section>
      </main>
    </div>
  );
};
