import React, { useEffect } from 'react';
import {
  AlarmClock,
  Blocks,
  ChevronLeft,
  Copy,
  Download,
  Globe,
  Home,
  Keyboard,
  Lock,
  Menu,
  Music,
  Palette,
  Settings,
  Sliders,
  Sparkles,
  Trash2,
  Video,
  X,
  Zap,
} from 'lucide-react';
import { WALLPAPERS_CATALOG } from '../data/wallpapersCatalog';
import { useApp } from '../store/AppContext';
import { formatNumerals } from '../utils/numeralFormatter';

export const SideMenuTrigger: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { openSideNav } = useApp();
  return (
    <button
      type="button"
      onClick={openSideNav}
      className={`w-10 h-10 rounded-full bg-[#171820] border border-white/10 text-white flex items-center justify-center hover:bg-white/10 cursor-pointer shrink-0 transition ${className}`}
      aria-label="فتح قائمة الأقسام الجانبية"
      title="الأقسام"
    >
      <Menu className="w-5 h-5" />
    </button>
  );
};

export const SideNavDrawer: React.FC = () => {
  const {
    isSideNavOpen,
    closeSideNav,
    currentScreen,
    allWidgets,
    downloads,
    useArabicNumerals,
    appLanguage,
    navigateTo,
  } = useApp();

  const fmt = (v: string | number) => formatNumerals(v, useArabicNumerals);
  const isEn = appLanguage === 'en';

  useEffect(() => {
    if (!isSideNavOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeSideNav();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSideNavOpen, closeSideNav]);

  if (!isSideNavOpen) return null;

  const drawerItems = [
    {
      id: 'Home',
      title: 'الشاشة الرئيسية',
      subtitle: 'الواجهة النشطة والاختصارات السريعة',
      icon: Home,
      color: '#F59E0B',
      onClick: () => navigateTo({ name: 'Home' }),
    },
    {
      id: 'InAppBrowser',
      title: 'المتصفح الداخلي',
      subtitle: 'فتح وتصفح المواقع داخل التطبيق فقط',
      icon: Globe,
      color: '#0EA5E9',
      onClick: () => navigateTo({ name: 'InAppBrowser' }),
    },
    {
      id: 'MediaDownloader',
      title: `مركز التنزيلات (${fmt(downloads.length)})`,
      subtitle: 'تنزيل المواقع بـ TXT وPDF والوسائط وتحليل الأدوات',
      icon: Download,
      color: '#10B981',
      onClick: () => navigateTo({ name: 'MediaDownloader' }),
    },
    {
      id: 'AllWidgets',
      title: `الويدجات (${fmt(allWidgets.length)})`,
      subtitle: 'معرض الويدجات الكامل، التخصيص، واستيراد JSON',
      icon: Blocks,
      color: '#38BDF8',
      onClick: () => navigateTo({ name: 'AllWidgets' }),
    },
    {
      id: 'WallpaperStudio',
      title: `الخلفيات (${fmt(WALLPAPERS_CATALOG.length)})`,
      subtitle: 'معرض الخلفيات الحقيقية ومعاينة شاشة القفل',
      icon: Palette,
      color: '#A855F7',
      onClick: () => navigateTo({ name: 'WallpaperStudio' }),
    },
    {
      id: 'AlertsStudio',
      title: 'التنبيهات',
      subtitle: 'أوقات الصلاة، الأذكار، السحور والتنبيهات اليومية',
      icon: AlarmClock,
      color: '#EAB308',
      onClick: () => navigateTo({ name: 'AlertsStudio' }),
    },
    {
      id: 'ShortcutsStudio',
      title: 'إختصارات التطبيقات',
      subtitle: 'الاختصارات النشطة وشريط الوصول السريع',
      icon: Zap,
      color: '#2D6FE4',
      onClick: () => navigateTo({ name: 'ShortcutsStudio' }),
    },
    {
      id: 'AudioPlayer',
      title: 'مشغل الأصوات',
      subtitle: 'أصوات الهاتف والروابط والأصوات المدمجة مع الويدجت',
      icon: Music,
      color: '#14B8A6',
      onClick: () => navigateTo({ name: 'AudioPlayer' }),
    },
    {
      id: 'IconChanger',
      title: 'تغيير أيقونات التطبيقات',
      subtitle: 'حزم جاهزة، صور المعرض، أشكال، ألوان وفلاتر',
      icon: Sparkles,
      color: '#3B82F6',
      onClick: () => navigateTo({ name: 'IconChanger' }),
    },
    {
      id: 'ControlCenter',
      title: 'تغيير مركز الإشعارات',
      subtitle: '14 ثيماً (زجاج سائل، لطيف، معدني...) و4 تخطيطات',
      icon: Sliders,
      color: '#06B6D4',
      onClick: () => navigateTo({ name: 'ControlCenter' }),
    },
    {
      id: 'KeyboardStudio',
      title: 'لوحة المفاتيح',
      subtitle: 'ثيمات، خلفيات، أصوات وكتابة عربية وإنجليزية',
      icon: Keyboard,
      color: '#8B5CF6',
      onClick: () => navigateTo({ name: 'KeyboardStudio' }),
    },
    {
      id: 'AppConverter',
      title: 'محوّل التطبيقات والنسخ المزدوجة',
      subtitle: 'الخلفية، نوافذ منبثقة، فوق التطبيقات وتطبيقات مزدوجة',
      icon: Copy,
      color: '#F59E0B',
      onClick: () => navigateTo({ name: 'AppConverter' }),
    },
    {
      id: 'VideoPlayer',
      title: 'مشغل الفيديوهات',
      subtitle: 'تشغيل الملفات المحلية وروابط الفيديو',
      icon: Video,
      color: '#EF4444',
      onClick: () => navigateTo({ name: 'VideoPlayer' }),
    },
    {
      id: 'Cleaner',
      title: 'المنظف والحماية والتسريع',
      subtitle: 'تنظيف المهملات · فحص الفيروسات والأمان · تسريع الهاتف',
      icon: Trash2,
      color: '#06B6D4',
      onClick: () => navigateTo({ name: 'Cleaner' }),
    },
    {
      id: 'HiddenAppsVault',
      title: 'الخزنة السرية',
      subtitle: 'ملفات، صور وفيديوهات محمية برمز PIN',
      icon: Lock,
      color: '#F43F5E',
      onClick: () => navigateTo({ name: 'HiddenAppsVault' }),
    },
    {
      id: 'Settings',
      title: 'الإعدادات',
      subtitle: 'اللغة، الأرقام، نظام الوقت والمظهر',
      icon: Settings,
      color: '#94A3B8',
      onClick: () => navigateTo({ name: 'Settings' }),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex justify-start"
      onClick={closeSideNav}
    >
      <aside
        className="w-[84vw] max-w-xs sm:w-80 h-full bg-[#111319] border-e border-white/10 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        aria-label="قائمة الأقسام الجانبية"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 shrink-0">
          <div>
            <h3 className="font-black text-base text-white">الأقسام</h3>
            <p className="text-[11px] text-slate-400">تفتح جميعها بملء الشاشة</p>
          </div>
          <button
            type="button"
            onClick={closeSideNav}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center text-white cursor-pointer"
            aria-label="إغلاق القائمة"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 overflow-y-auto space-y-1.5">
          {drawerItems.map((item) => {
            const IconComp = item.icon;
            const isActive = currentScreen.name === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  closeSideNav();
                  item.onClick();
                }}
                className={`w-full rounded-2xl p-3 flex items-center gap-3 text-start cursor-pointer transition border ${
                  isActive
                    ? 'bg-white/10 border-white/25'
                    : 'bg-[#191B23]/85 hover:bg-[#23252E] border-white/5'
                }`}
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${item.color}24`, color: item.color }}
                >
                  <IconComp className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm text-white truncate">{item.title}</div>
                  <div className="text-[11px] text-slate-400 truncate">{item.subtitle}</div>
                </div>
                <ChevronLeft
                  className={`w-4 h-4 shrink-0 ${isEn ? 'rotate-180' : ''} ${
                    isActive ? 'text-white' : 'text-slate-500'
                  }`}
                />
              </button>
            );
          })}
        </nav>
      </aside>
    </div>
  );
};
