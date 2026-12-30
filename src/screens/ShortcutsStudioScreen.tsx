import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BellRing,
  Folder,
  Globe,
  LayoutGrid,
  List,
  Lock,
  Play,
  Plus,
  Power,
  Search,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { ShortcutEditorModal } from '../components/ShortcutEditorModal';
import {
  BRAND_APP_LOGO_LIST,
  BrandLogoGlyph,
  isBrandAppLogo,
  resolveShortcutBrandSymbol,
} from '../components/ShortcutIcon';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import { POPULAR_APP_PRESETS } from '../data/offlineData';
import { useApp } from '../store/AppContext';
import { AppShortcut } from '../types/models';
import { formatNumerals } from '../utils/numeralFormatter';

async function fileToResizedDataUrl(file: File, maxSize = 192): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round((img.width || maxSize) * scale));
        const h = Math.max(1, Math.round((img.height || maxSize) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        try {
          resolve(canvas.toDataURL('image/png'));
        } catch {
          resolve(String(reader.result));
        }
      };
      img.onerror = () => reject(new Error('invalid_image'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('read_failed'));
    reader.readAsDataURL(file);
  });
}

function cleanPhoneFileName(name: string): string {
  return name
    .replace(/\.(apk|xapk|apks|png|jpg|jpeg|webp|svg)$/i, '')
    .replace(/[_.-]+(v?\d+(\.\d+)*|arm64|armeabi|universal|release|debug).*$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
}

type StudioFilter = 'ALL' | 'ACTIVE' | 'INACTIVE' | 'FOLDERS';
type StudioViewMode = 'GRID' | 'LIST';

const ShortcutSquircleIcon: React.FC<{
  shortcut: AppShortcut;
  size?: number;
}> = ({ shortcut, size = 56 }) => {
  const sym = resolveShortcutBrandSymbol(
    shortcut.iconSymbol,
    shortcut.customLabel || shortcut.name,
    shortcut.packageName,
    shortcut.externalUrl
  );
  const brandMeta = BRAND_APP_LOGO_LIST.find((b) => b.symbol === sym);
  const showColored = Boolean(shortcut.useColoredIcon && brandMeta && !shortcut.customIconUri);
  const scaleFactor = Math.max(0.7, Math.min(1.25, (shortcut.iconScale || 100) / 100));

  return (
    <div
      className={`relative rounded-[28%] overflow-hidden flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 border border-white/10 ${
        showColored ? 'shadow-lg' : 'bg-gradient-to-br from-[#1E2B45] to-[#131C30]'
      }`}
      style={{
        width: size,
        height: size,
        ...(showColored && brandMeta ? { background: brandMeta.bg } : {}),
      }}
    >
      {shortcut.customIconUri && shortcut.customIconUri.trim() ? (
        <img
          src={shortcut.customIconUri}
          alt={shortcut.customLabel || shortcut.name}
          className="w-full h-full object-cover"
        />
      ) : (
        <BrandLogoGlyph
          symbol={sym}
          size={Math.round(size * 0.5 * scaleFactor)}
          monochromeColor={showColored ? undefined : '#E2E8F0'}
        />
      )}

      {shortcut.isDualApp && (
        <span className="absolute bottom-0.5 end-0.5 w-4 h-4 rounded-full bg-cyan-400 text-[#052230] text-[9px] font-black flex items-center justify-center border border-[#0B1120]">
          2
        </span>
      )}
    </div>
  );
};

const ShortcutTileCard: React.FC<{
  shortcut: AppShortcut;
  useArabicNumerals: boolean;
  viewMode: StudioViewMode;
  onEdit: () => void;
  onLaunch: () => void;
  onToggleActive: () => void;
}> = ({ shortcut, useArabicNumerals, viewMode, onEdit, onLaunch, onToggleActive }) => {
  const isInactive = !shortcut.isActive || shortcut.isHidden;
  const statusLabel = shortcut.isHidden
    ? 'في الخزنة'
    : shortcut.shortcutType === 'FOLDER'
    ? `${formatNumerals(shortcut.folderItemIds?.length || 0, useArabicNumerals)} عنصر`
    : shortcut.shortcutType === 'WEBSITE' || shortcut.externalUrl
    ? 'موقع ويب'
    : shortcut.isActive
    ? 'نشط'
    : 'معطّل';

  if (viewMode === 'LIST') {
    return (
      <div
        className={`group rounded-2xl bg-[#101828]/90 hover:bg-[#141F35] border border-sky-200/[0.08] hover:border-sky-400/35 px-3.5 py-3 flex items-center gap-3.5 transition-all ${
          isInactive ? 'opacity-70 hover:opacity-100' : ''
        }`}
      >
        <button
          type="button"
          onClick={onEdit}
          className="flex items-center gap-3.5 flex-1 min-w-0 text-start cursor-pointer"
        >
          <ShortcutSquircleIcon shortcut={shortcut} size={46} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white truncate">
                {shortcut.customLabel || shortcut.name}
              </span>
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  shortcut.isHidden
                    ? 'bg-indigo-400'
                    : shortcut.isActive
                    ? 'bg-emerald-400'
                    : 'bg-slate-500'
                }`}
              />
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1.5 truncate">
              {shortcut.isHidden ? (
                <Lock className="w-3 h-3 text-indigo-300 shrink-0" />
              ) : shortcut.shortcutType === 'FOLDER' ? (
                <Folder className="w-3 h-3 text-cyan-300 shrink-0" />
              ) : shortcut.externalUrl ? (
                <Globe className="w-3 h-3 text-sky-300 shrink-0" />
              ) : null}
              <span className={shortcut.isHidden ? 'text-indigo-300' : ''}>{statusLabel}</span>
              <span className="text-slate-600">·</span>
              <span className="tabular-nums">
                طبقة {formatNumerals(shortcut.layerIndex, useArabicNumerals)}
              </span>
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleActive}
            aria-label={shortcut.isActive ? 'تعطيل' : 'تفعيل'}
            title={shortcut.isActive ? 'تعطيل' : 'تفعيل'}
            className={`w-9 h-9 rounded-xl border flex items-center justify-center transition cursor-pointer ${
              shortcut.isActive
                ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-white/[0.04] border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            <Power className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onLaunch}
            aria-label="تشغيل"
            title="تشغيل"
            className="w-9 h-9 rounded-xl bg-sky-500/20 hover:bg-sky-500 border border-sky-400/35 text-sky-200 hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`group relative rounded-3xl bg-gradient-to-b from-[#131D31] to-[#0D1525] border border-sky-200/[0.08] hover:border-sky-400/40 p-3.5 flex flex-col gap-3 transition-all shadow-lg shadow-black/25 ${
        isInactive ? 'opacity-65 hover:opacity-100' : ''
      }`}
    >
      {/* Top row: layer badge + status + quick controls */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.06]">
          <span
            className={`w-2 h-2 rounded-full ${
              shortcut.isHidden
                ? 'bg-indigo-400'
                : shortcut.isActive
                ? 'bg-emerald-400'
                : 'bg-slate-500'
            }`}
          />
          <span className="text-[10px] font-bold text-slate-300 tabular-nums">
            {formatNumerals(shortcut.layerIndex, useArabicNumerals)}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleActive();
            }}
            aria-label={shortcut.isActive ? 'تعطيل' : 'تفعيل'}
            title={shortcut.isActive ? 'تعطيل' : 'تفعيل'}
            className={`w-7 h-7 rounded-xl flex items-center justify-center transition cursor-pointer ${
              shortcut.isActive
                ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-white/[0.05] text-slate-400 hover:text-white'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onLaunch();
            }}
            aria-label="تشغيل"
            title="تشغيل"
            className="w-7 h-7 rounded-xl bg-sky-500/15 hover:bg-sky-500 text-sky-300 hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <Play className="w-3 h-3 fill-current" />
          </button>
        </div>
      </div>

      {/* Main tap target: Squircle Icon + Label */}
      <button
        type="button"
        onClick={onEdit}
        className="flex flex-col items-center gap-2.5 pt-1 pb-0.5 text-center cursor-pointer w-full"
      >
        <ShortcutSquircleIcon shortcut={shortcut} size={56} />

        <div className="w-full min-w-0">
          <div className="text-xs sm:text-[13px] font-bold text-white truncate">
            {shortcut.customLabel || shortcut.name}
          </div>
          <div className="mt-1 flex items-center justify-center gap-1 text-[10px] text-slate-400">
            {shortcut.isHidden ? (
              <>
                <Lock className="w-3 h-3 text-indigo-300" />
                <span className="text-indigo-300">{statusLabel}</span>
              </>
            ) : shortcut.shortcutType === 'FOLDER' ? (
              <>
                <Folder className="w-3 h-3 text-cyan-300" />
                <span>{statusLabel}</span>
              </>
            ) : shortcut.shortcutType === 'WEBSITE' || shortcut.externalUrl ? (
              <>
                <Globe className="w-3 h-3 text-sky-300" />
                <span>{statusLabel}</span>
              </>
            ) : (
              <span className={shortcut.isActive ? 'text-emerald-300' : 'text-slate-400'}>
                {statusLabel}
              </span>
            )}
          </div>
        </div>
      </button>
    </div>
  );
};

export const ShortcutsStudioScreen: React.FC = () => {
  const {
    shortcuts,
    notificationShortcutsEnabled,
    useArabicNumerals,
    appLanguage,
    navigateBack,
    navigateTo,
    addShortcut,
    updateShortcut,
    deleteShortcut,
    toggleShortcutActive,
    launchAppShortcut,
    toggleNotificationShortcuts,
    showToast,
  } = useApp();

  const isEn = appLanguage === 'en';
  const [editingShortcut, setEditingShortcut] = useState<AppShortcut | null>(null);
  const [isNewModal, setIsNewModal] = useState(false);
  const [showPresetsModal, setShowPresetsModal] = useState(false);
  const [presetsSearch, setPresetsSearch] = useState('');
  const [filter, setFilter] = useState<StudioFilter>('ALL');
  const [viewMode, setViewMode] = useState<StudioViewMode>('GRID');
  const [searchQuery, setSearchQuery] = useState('');
  const phoneFilesInputRef = useRef<HTMLInputElement | null>(null);

  const activeShortcuts = useMemo(
    () =>
      shortcuts
        .filter((s) => s.isActive && !s.isHidden)
        .sort((a, b) => a.layerIndex - b.layerIndex),
    [shortcuts]
  );

  const inactiveShortcuts = useMemo(
    () => shortcuts.filter((s) => !s.isActive || s.isHidden),
    [shortcuts]
  );

  const foldersCount = useMemo(
    () => shortcuts.filter((s) => s.shortcutType === 'FOLDER').length,
    [shortcuts]
  );

  const visibleShortcuts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return shortcuts
      .filter((s) => {
        if (filter === 'ACTIVE') return s.isActive && !s.isHidden;
        if (filter === 'INACTIVE') return !s.isActive || s.isHidden;
        if (filter === 'FOLDERS') return s.shortcutType === 'FOLDER';
        return true;
      })
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          (s.customLabel || '').toLowerCase().includes(q) ||
          (s.packageName || '').toLowerCase().includes(q) ||
          (s.externalUrl || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
        return a.layerIndex - b.layerIndex;
      });
  }, [shortcuts, filter, searchQuery]);

  const filteredPresets = POPULAR_APP_PRESETS.filter(
    (p) =>
      !presetsSearch.trim() ||
      p.name.toLowerCase().includes(presetsSearch.toLowerCase()) ||
      p.customLabel.toLowerCase().includes(presetsSearch.toLowerCase()) ||
      p.packageName.toLowerCase().includes(presetsSearch.toLowerCase())
  );

  const maxLayer = activeShortcuts.reduce((acc, s) => Math.max(acc, s.layerIndex), 0);

  const fmt = (v: string | number) => formatNumerals(v, useArabicNumerals);

  const handleOpenNew = () => {
    setIsNewModal(true);
    setEditingShortcut({
      id: crypto.randomUUID(),
      name: '',
      customLabel: '',
      packageName: '',
      externalUrl: '',
      iconShape: 'SQUIRCLE',
      iconColor: '#0EA5E9',
      iconSymbol: '',
      iconStyle: 'APP_LOGO',
      customIconUri: null,
      shortcutType: 'APP',
      isDualApp: false,
      dualLabel: 'نسخة 2',
      isHidden: false,
      isActive: true,
      layerIndex: maxLayer + 1,
      sortOrder: 0,
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#080C14] text-white relative overflow-x-hidden">
      {/* Subtle cool blue/cyan ambient glow */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(14,165,233,0.12),transparent_55%)]" />

      {/* Hidden multi-file picker */}
      <input
        ref={phoneFilesInputRef}
        type="file"
        multiple
        accept="image/*,.apk,.xapk,.apks"
        className="hidden"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          if (files.length === 0) return;
          let addedCount = 0;
          for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const label = cleanPhoneFileName(file.name) || 'تطبيق من الهاتف';
            const matchedSym = resolveShortcutBrandSymbol('App', label, label, '');
            const meta = isBrandAppLogo(matchedSym)
              ? BRAND_APP_LOGO_LIST.find((b) => b.symbol === matchedSym)
              : undefined;
            let customIconUri: string | null = null;
            if (file.type.startsWith('image/')) {
              try {
                customIconUri = await fileToResizedDataUrl(file, 192);
              } catch {
                customIconUri = null;
              }
            }
            addShortcut({
              id: crypto.randomUUID(),
              name: label,
              customLabel: label,
              packageName: /\.(apk|xapk|apks)$/i.test(file.name) ? file.name : '',
              externalUrl: '',
              iconShape: 'SQUIRCLE',
              iconColor: meta?.defaultColor || '#0EA5E9',
              iconSymbol: meta ? matchedSym : 'App',
              iconStyle: 'APP_LOGO',
              customIconUri,
              shortcutType: 'APP',
              isDualApp: false,
              dualLabel: 'نسخة 2',
              isHidden: false,
              isActive: true,
              layerIndex: maxLayer + 1 + i,
              sortOrder: 0,
            });
            addedCount += 1;
          }
          showToast(`تمت إضافة ${addedCount} تطبيق من الهاتف إلى الاختصارات`);
        }}
      />

      {/* Sleek Cool-Tone Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#080C14]/90 backdrop-blur-xl border-b border-sky-200/[0.08]">
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <SideMenuTrigger />
            <button
              type="button"
              onClick={navigateBack}
              className="w-9 h-9 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 flex items-center justify-center text-slate-200 cursor-pointer shrink-0 transition"
              aria-label={isEn ? 'Back' : 'رجوع'}
            >
              <ArrowRight className={`w-4 h-4 ${isEn ? 'rotate-180' : ''}`} />
            </button>
            <div className="min-w-0">
              <h1 className="font-black text-base sm:text-lg text-white truncate">
                {isEn ? 'App Shortcuts' : 'إختصارات تطبيقات'}
              </h1>
              <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                تنظيم سريع لتطبيقاتك ومجلداتك وشريط الوصول الفوري
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => navigateTo({ name: 'IconChanger' })}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-500/15 border border-indigo-400/30 hover:bg-indigo-500/25 text-indigo-200 text-xs font-bold cursor-pointer transition"
              title="تغيير الأيقونات"
            >
              <Sparkles className="w-4 h-4" />
              <span className="hidden md:inline">الأيقونات</span>
            </button>
            <button
              type="button"
              onClick={() => phoneFilesInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#11192A] border border-sky-200/10 hover:border-sky-400/50 text-sky-300 text-xs font-bold cursor-pointer transition"
              title="إضافة تطبيق من الهاتف"
            >
              <Smartphone className="w-4 h-4" />
              <span className="hidden md:inline">من الهاتف</span>
            </button>
            <button
              type="button"
              onClick={() => toggleNotificationShortcuts(!notificationShortcutsEnabled)}
              className={`p-2 rounded-xl border transition cursor-pointer ${
                notificationShortcutsEnabled
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                  : 'bg-[#11192A] border-white/10 text-slate-400 hover:text-white'
              }`}
              title={isEn ? 'Quick Bar' : 'شريط الوصول السريع'}
            >
              {notificationShortcutsEnabled ? (
                <BellRing className="w-4 h-4" />
              ) : (
                <Bell className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowPresetsModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#11192A] border border-white/10 hover:border-sky-400/40 text-slate-200 text-xs font-bold cursor-pointer transition"
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden sm:inline">{isEn ? 'Presets' : 'الشائعة'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5 pb-28">
        {/* Compact Overview Summary Cards */}
        <section className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-gradient-to-br from-[#122038] to-[#0D1627] border border-sky-400/20 p-3.5 sm:p-4">
            <div className="text-[11px] font-bold text-sky-200/80">إجمالي الاختصارات</div>
            <div className="text-xl sm:text-2xl font-black text-white mt-0.5 tabular-nums">
              {fmt(shortcuts.length)}
            </div>
          </div>
          <div className="rounded-2xl bg-gradient-to-br from-[#0E2623] to-[#0C181C] border border-emerald-400/20 p-3.5 sm:p-4">
            <div className="text-[11px] font-bold text-emerald-200/80">النشطة الآن</div>
            <div className="text-xl sm:text-2xl font-black text-emerald-300 mt-0.5 tabular-nums">
              {fmt(activeShortcuts.length)}
            </div>
          </div>
          <div className="rounded-2xl bg-gradient-to-br from-[#181B36] to-[#101427] border border-indigo-400/20 p-3.5 sm:p-4">
            <div className="text-[11px] font-bold text-indigo-200/80">مجلدات ومخفية</div>
            <div className="text-xl sm:text-2xl font-black text-indigo-200 mt-0.5 tabular-nums">
              {fmt(foldersCount + shortcuts.filter((s) => s.isHidden).length)}
            </div>
          </div>
        </section>

        {/* Search + Filter Pills + View Switcher */}
        <section className="rounded-2xl bg-[#0F1727]/85 border border-sky-200/[0.08] p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'ALL', label: `الكل (${fmt(shortcuts.length)})` },
                { id: 'ACTIVE', label: `النشطة (${fmt(activeShortcuts.length)})` },
                { id: 'INACTIVE', label: `المعطلة (${fmt(inactiveShortcuts.length)})` },
                { id: 'FOLDERS', label: `مجلدات (${fmt(foldersCount)})` },
              ] as const
            ).map((tab) => {
              const selected = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                    selected
                      ? 'bg-gradient-to-l from-sky-500 to-blue-600 text-white shadow-md shadow-sky-500/20'
                      : 'bg-white/[0.04] text-slate-300 border border-white/[0.06] hover:bg-white/[0.08]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 md:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث في الاختصارات..."
                className="w-full rounded-xl bg-[#080C14] border border-white/10 ps-9 pe-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400/60"
              />
            </div>

            <div className="flex items-center rounded-xl bg-[#080C14] border border-white/10 p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setViewMode('GRID')}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === 'GRID'
                    ? 'bg-sky-500 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
                aria-label="عرض شبكي"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('LIST')}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === 'LIST'
                    ? 'bg-sky-500 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
                aria-label="عرض قائمة"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Refreshed Grid / List View */}
        {visibleShortcuts.length === 0 ? (
          <div className="rounded-3xl bg-[#0F1727] border border-sky-200/[0.08] py-14 px-6 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-sky-500/15 border border-sky-400/25 flex items-center justify-center text-sky-300">
              <LayoutGrid className="w-6 h-6" />
            </div>
            <div className="text-sm font-bold text-slate-200">لا توجد اختصارات في هذا العرض</div>
            <button
              type="button"
              onClick={handleOpenNew}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-l from-sky-500 to-blue-600 text-white text-xs font-bold cursor-pointer hover:brightness-110 transition shadow-lg shadow-sky-500/20"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة اختصار جديد</span>
            </button>
          </div>
        ) : viewMode === 'LIST' ? (
          <section className="space-y-2.5">
            {visibleShortcuts.map((shortcut) => (
              <ShortcutTileCard
                key={shortcut.id}
                shortcut={shortcut}
                useArabicNumerals={useArabicNumerals}
                viewMode="LIST"
                onEdit={() => {
                  setIsNewModal(false);
                  setEditingShortcut(shortcut);
                }}
                onLaunch={() => launchAppShortcut(shortcut)}
                onToggleActive={() => toggleShortcutActive(shortcut.id)}
              />
            ))}
          </section>
        ) : (
          <section className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
            {visibleShortcuts.map((shortcut) => (
              <ShortcutTileCard
                key={shortcut.id}
                shortcut={shortcut}
                useArabicNumerals={useArabicNumerals}
                viewMode="GRID"
                onEdit={() => {
                  setIsNewModal(false);
                  setEditingShortcut(shortcut);
                }}
                onLaunch={() => launchAppShortcut(shortcut)}
                onToggleActive={() => toggleShortcutActive(shortcut.id)}
              />
            ))}
          </section>
        )}
      </main>

      {/* Sleek Blue/Cyan Floating Action Pill */}
      <button
        type="button"
        onClick={handleOpenNew}
        className="fixed bottom-6 start-6 z-40 h-12 px-5 rounded-full bg-gradient-to-l from-sky-500 to-blue-600 text-white shadow-xl shadow-sky-500/30 flex items-center gap-2 font-black text-xs sm:text-sm hover:brightness-110 active:scale-95 transition cursor-pointer"
        aria-label={isEn ? 'Add Shortcut' : 'إضافة اختصار'}
      >
        <Plus className="w-5 h-5" strokeWidth={2.5} />
        <span>اختصار جديد</span>
      </button>

      {/* Presets Side Drawer */}
      {showPresetsModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex justify-end"
          onClick={() => setShowPresetsModal(false)}
        >
          <div
            className="w-full sm:w-[420px] h-full bg-[#0F1727] border-s border-sky-200/10 p-5 space-y-3 flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
              <h3 className="font-bold text-sm text-white">
                {isEn ? 'Popular Apps' : 'التطبيقات الشائعة'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPresetsModal(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
              <input
                type="text"
                value={presetsSearch}
                onChange={(e) => setPresetsSearch(e.target.value)}
                placeholder={isEn ? 'Search apps or URLs...' : 'ابحث عن تطبيق أو رابط...'}
                className="w-full rounded-xl bg-[#080C14] border border-white/10 ps-9 pe-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400/50"
              />
            </div>
            <div className="overflow-y-auto space-y-1.5 flex-1">
              {filteredPresets.map((preset) => {
                const sym = resolveShortcutBrandSymbol(
                  preset.iconSymbol,
                  preset.customLabel || preset.name,
                  preset.packageName,
                  preset.externalUrl
                );
                const meta = BRAND_APP_LOGO_LIST.find((b) => b.symbol === sym);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      addShortcut({
                        ...preset,
                        id: crypto.randomUUID(),
                        iconShape: 'SQUIRCLE',
                        iconStyle: 'APP_LOGO',
                        isActive: true,
                        layerIndex: maxLayer + 1,
                      });
                      setShowPresetsModal(false);
                    }}
                    className="w-full p-2.5 rounded-2xl bg-[#080C14]/80 hover:bg-sky-500/10 border border-white/[0.05] hover:border-sky-400/30 flex items-center gap-3 text-start cursor-pointer transition"
                  >
                    <div
                      className={`w-10 h-10 rounded-[28%] flex items-center justify-center shrink-0 ${
                        meta?.bg.toUpperCase() === '#FFFFFF' ? 'border border-slate-300/60' : ''
                      }`}
                      style={{ background: meta?.bg || preset.iconColor }}
                    >
                      <BrandLogoGlyph symbol={sym} size={22} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">{preset.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {preset.externalUrl || preset.packageName}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Full Shortcut Editor Modal */}
      {editingShortcut && (
        <ShortcutEditorModal
          shortcut={editingShortcut}
          isNew={isNewModal}
          onDismiss={() => setEditingShortcut(null)}
          onDelete={(id) => {
            if (!isNewModal) deleteShortcut(id);
            setEditingShortcut(null);
          }}
          onSave={(updated) => {
            if (isNewModal) addShortcut(updated);
            else updateShortcut(updated);
            setEditingShortcut(null);
          }}
        />
      )}
    </div>
  );
};
