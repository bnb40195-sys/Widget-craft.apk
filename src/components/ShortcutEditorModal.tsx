import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  CornerUpRight,
  Folder,
  Globe,
  ImagePlus,
  Layers,
  LayoutGrid,
  Link2,
  Palette,
  Search,
  Settings2,
  Smartphone,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { POPULAR_APP_PRESETS } from '../data/offlineData';
import { useApp } from '../store/AppContext';
import { AppShortcut, ShortcutTargetType } from '../types/models';
import { formatNumerals } from '../utils/numeralFormatter';
import {
  BRAND_APP_LOGO_LIST,
  BrandLogoGlyph,
  isBrandAppLogo,
  resolveShortcutBrandSymbol,
  SHORTCUT_COLOR_PALETTE,
  SHORTCUT_SYMBOLS_PALETTE,
  ShortcutSymbolRender,
} from './ShortcutIcon';

async function resizeImageToDataUrl(file: File, maxSize = 192): Promise<string> {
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

function cleanApkAppName(fileName: string): string {
  return fileName
    .replace(/\.(apk|xapk|apks)$/i, '')
    .replace(/[_.-]+(v?\d+(\.\d+)*|arm64|armeabi|universal|release|debug).*$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
}

type ActiveSubSheet =
  | null
  | 'APP_PICKER'
  | 'SHORTCUT_PICKER'
  | 'WEBSITE_INPUT'
  | 'FOLDER_PICKER'
  | 'INTENT_INPUT'
  | 'SYSTEM_PICKER'
  | 'ICON_ADVANCED'
  | 'ICON_PACK'
  | 'ICON_PRESETS';

const TYPE_META: {
  id: ShortcutTargetType;
  label: string;
  Icon: React.FC<{ className?: string }>;
  sheet: ActiveSubSheet;
}[] = [
  { id: 'APP', label: 'تطبيق', Icon: LayoutGrid, sheet: 'APP_PICKER' },
  { id: 'WEBSITE', label: 'موقع', Icon: Link2, sheet: 'WEBSITE_INPUT' },
  { id: 'SHORTCUT', label: 'اختصار', Icon: CornerUpRight, sheet: 'SHORTCUT_PICKER' },
  { id: 'FOLDER', label: 'مجلد', Icon: Folder, sheet: 'FOLDER_PICKER' },
  { id: 'SYSTEM', label: 'نظام', Icon: Settings2, sheet: 'SYSTEM_PICKER' },
  { id: 'INTENT', label: 'نية', Icon: Smartphone, sheet: 'INTENT_INPUT' },
];

const QUICK_SHORTCUT_ACTIONS: {
  label: string;
  symbol: string;
  pkg: string;
  url?: string;
  color: string;
}[] = [
  { label: 'الواي فاي', symbol: 'Wifi', pkg: 'settings.wifi', color: '#0A84FF' },
  { label: 'البلوتوث', symbol: 'Bluetooth', pkg: 'settings.bluetooth', color: '#2563EB' },
  { label: 'الكشاف', symbol: 'Flashlight', pkg: 'settings.flashlight', color: '#F59E0B' },
  { label: 'وضع الطيران', symbol: 'Airplane', pkg: 'settings.airplane', color: '#475569' },
  { label: 'بيانات الهاتف', symbol: 'MobileData', pkg: 'settings.mobiledata', color: '#10B981' },
  { label: 'المتصفح الداخلي', symbol: 'Browser', pkg: 'app.browser', url: 'https://ar.wikipedia.org', color: '#0284C7' },
  { label: 'القرآن الكريم', symbol: 'Quran', pkg: 'com.quran.labs.androidquran', url: 'https://quran.com', color: '#059669' },
  { label: 'مواقيت الصلاة', symbol: 'Prayer', pkg: 'com.athan', color: '#047857' },
];

const SYSTEM_SHORTCUTS: {
  label: string;
  symbol: string;
  pkg: string;
  color: string;
}[] = [
  { label: 'الإعدادات', symbol: 'Settings', pkg: 'com.android.settings', color: '#64748B' },
  { label: 'الكاميرا', symbol: 'Camera', pkg: 'com.google.android.GoogleCamera', color: '#374151' },
  { label: 'الهاتف', symbol: 'Phone', pkg: 'com.google.android.dialer', color: '#10B981' },
  { label: 'الرسائل', symbol: 'Messages', pkg: 'com.google.android.apps.messaging', color: '#2563EB' },
  { label: 'الصور', symbol: 'Gallery', pkg: 'com.google.android.apps.photos', color: '#0EA5E9' },
  { label: 'الحاسبة', symbol: 'Calculator', pkg: 'com.google.android.calculator', color: '#4F46E5' },
  { label: 'الملفات', symbol: 'Files', pkg: 'com.google.android.apps.nbu.files', color: '#0284C7' },
  { label: 'التقويم', symbol: 'Calendar', pkg: 'com.google.android.calendar', color: '#2563EB' },
];

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: (next: boolean) => void;
  accent?: string;
}> = ({ checked, onChange, accent = '#0A84FF' }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="relative w-11 h-6 rounded-full transition-colors duration-200 cursor-pointer shrink-0"
    style={{ backgroundColor: checked ? accent : '#32353D' }}
  >
    <span
      className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all duration-200 ${
        checked ? 'end-0.5' : 'start-0.5'
      }`}
    />
  </button>
);

export const ShortcutEditorModal: React.FC<{
  shortcut: AppShortcut;
  isNew: boolean;
  onDismiss: () => void;
  onSave: (updated: AppShortcut) => void;
  onDelete: (id: string) => void;
}> = ({ shortcut, isNew, onDismiss, onSave, onDelete }) => {
  const { shortcuts, useArabicNumerals, showToast } = useApp();

  const [label, setLabel] = useState(isNew ? '' : shortcut.customLabel || shortcut.name);
  const [pkg, setPkg] = useState(shortcut.packageName || '');
  const [extUrl, setExtUrl] = useState(shortcut.externalUrl || '');
  const [intentAction, setIntentAction] = useState(shortcut.intentAction || '');
  const [shortcutType, setShortcutType] = useState<ShortcutTargetType>(shortcut.shortcutType || 'APP');
  const [folderItemIds, setFolderItemIds] = useState<string[]>(shortcut.folderItemIds || []);

  const [iconColor, setIconColor] = useState(shortcut.iconColor || '#0A84FF');
  const [iconSymbol, setIconSymbol] = useState(isNew && !shortcut.customIconUri ? '' : shortcut.iconSymbol || 'App');
  const [customIconUri, setCustomIconUri] = useState<string | null>(shortcut.customIconUri || null);
  const [iconScale, setIconScale] = useState<number>(shortcut.iconScale || 100);

  const [layerIndex, setLayerIndex] = useState(Math.max(1, shortcut.layerIndex || 1));
  const [isActive, setIsActive] = useState(shortcut.isActive);
  const [isDualApp, setIsDualApp] = useState(shortcut.isDualApp);
  const [isHidden, setIsHidden] = useState(shortcut.isHidden);
  const [vibrateOnTap, setVibrateOnTap] = useState(Boolean(shortcut.vibrateOnTap));
  const [useColoredIcon, setUseColoredIcon] = useState(
    shortcut.useColoredIcon !== undefined ? shortcut.useColoredIcon : true
  );
  const [closeQuickSettingsOnOpen, setCloseQuickSettingsOnOpen] = useState(
    shortcut.closeQuickSettingsOnOpen !== undefined ? shortcut.closeQuickSettingsOnOpen : true
  );

  const [subSheet, setSubSheet] = useState<ActiveSubSheet>(null);
  const [pickerSearch, setPickerSearch] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const phoneApkRef = useRef<HTMLInputElement | null>(null);

  const effectiveSymbol = useMemo(() => {
    if (!iconSymbol) return '';
    return resolveShortcutBrandSymbol(iconSymbol, label, pkg, extUrl);
  }, [iconSymbol, label, pkg, extUrl]);

  const brandMeta = BRAND_APP_LOGO_LIST.find((b) => b.symbol === effectiveSymbol);
  const showColoredPreview = Boolean(useColoredIcon && brandMeta && !customIconUri);
  const activeTypeMeta = TYPE_META.find((t) => t.id === shortcutType) ?? TYPE_META[0];

  const handlePhoneIconPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.type.startsWith('image/')) {
      try {
        const dataUrl = await resizeImageToDataUrl(file, 192);
        setCustomIconUri(dataUrl);
        showToast('تم تحميل الأيقونة المخصصة من الهاتف');
      } catch {
        showToast('تعذر قراءة الصورة المختارة');
      }
      return;
    }

    if (/\.(apk|xapk|apks)$/i.test(file.name)) {
      const guessed = cleanApkAppName(file.name);
      if (guessed) {
        setLabel(guessed);
        setPkg(file.name);
        setShortcutType('APP');
        const matched = resolveShortcutBrandSymbol('App', guessed, guessed, '');
        if (isBrandAppLogo(matched)) {
          const meta = BRAND_APP_LOGO_LIST.find((b) => b.symbol === matched);
          setIconSymbol(matched);
          if (meta) setIconColor(meta.defaultColor);
          setCustomIconUri(null);
        }
        showToast(`تم اختيار تطبيق "${guessed}" من الهاتف`);
      }
    }
  };

  const handleFetchFavicon = () => {
    const raw = extUrl.trim();
    if (!raw) {
      showToast('أدخل رابط الموقع أولاً');
      return;
    }
    try {
      const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      const host = new URL(normalized).hostname;
      if (!host) throw new Error('no_host');
      setCustomIconUri(`https://www.google.com/s2/favicons?sz=128&domain=${encodeURIComponent(host)}`);
      showToast(`تم جلب شعار (${host})`);
    } catch {
      showToast('رابط الموقع غير صالح');
    }
  };

  const handleSave = () => {
    const cleanName = label.trim() || 'اختصار جديد';
    const finalSym = effectiveSymbol || resolveShortcutBrandSymbol('App', cleanName, pkg, extUrl) || 'App';
    onSave({
      ...shortcut,
      name: cleanName,
      customLabel: cleanName,
      packageName: pkg.trim(),
      externalUrl: extUrl.trim(),
      shortcutType,
      intentAction: intentAction.trim(),
      folderItemIds,
      iconColor,
      iconSymbol: finalSym,
      iconStyle: 'APP_LOGO',
      iconShape: 'ROUND',
      customIconUri,
      iconScale,
      vibrateOnTap,
      useColoredIcon,
      closeQuickSettingsOnOpen,
      layerIndex,
      isActive,
      isDualApp,
      isHidden,
    });
  };

  const filteredApps = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return POPULAR_APP_PRESETS;
    return POPULAR_APP_PRESETS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.customLabel.toLowerCase().includes(q) ||
        p.packageName.toLowerCase().includes(q)
    );
  }, [pickerSearch]);

  const filteredBrands = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return BRAND_APP_LOGO_LIST;
    return BRAND_APP_LOGO_LIST.filter(
      (b) => b.labelAr.toLowerCase().includes(q) || b.symbol.toLowerCase().includes(q)
    );
  }, [pickerSearch]);

  return (
    <div className="fixed inset-0 z-50 bg-[#0B0D12] text-white flex flex-col overflow-hidden">
      {/* Hidden pickers */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.apk,.xapk,.apks"
        className="hidden"
        onChange={handlePhoneIconPick}
      />
      <input
        ref={phoneApkRef}
        type="file"
        accept=".apk,.xapk,.apks,image/*"
        className="hidden"
        onChange={handlePhoneIconPick}
      />

      {/* Modern Sticky Top Bar with Clear Save Button */}
      <header className="shrink-0 bg-[#11141C]/95 backdrop-blur-md border-b border-white/[0.08] px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onDismiss}
              className="w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/15 flex items-center justify-center text-slate-200 cursor-pointer transition"
              aria-label="إغلاق"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-sm sm:text-base font-bold text-white truncate">
              {isNew ? 'اختصار جديد' : 'تعديل الاختصار'}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isNew && (
              <button
                type="button"
                onClick={() => onDelete(shortcut.id)}
                className="w-9 h-9 rounded-full bg-slate-700/60 hover:bg-slate-600/80 text-slate-200 flex items-center justify-center cursor-pointer transition"
                aria-label="حذف"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-full bg-[#0A84FF] hover:bg-[#1E90FF] active:scale-95 text-white font-bold text-xs shadow-lg shadow-[#0A84FF]/25 cursor-pointer transition"
            >
              <Check className="w-4 h-4" strokeWidth={2.5} />
              <span>حفظ</span>
            </button>
          </div>
        </div>
      </header>

      {/* Scrollable Studio Body */}
      <main className="flex-1 overflow-y-auto px-4 py-5 pb-12 w-full max-w-2xl mx-auto space-y-4">
        {/* Hero Live Preview Card with Soft Glow */}
        <section
          className="relative rounded-3xl border border-white/[0.08] p-5 flex items-center gap-4 overflow-hidden"
          style={{
            background: `linear-gradient(135deg, ${iconColor}24 0%, #141821 55%, #11141C 100%)`,
          }}
        >
          <div
            className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl overflow-hidden flex items-center justify-center shrink-0 shadow-xl ring-1 ring-white/15"
            style={{
              background: customIconUri
                ? '#1A1D26'
                : showColoredPreview && brandMeta
                ? brandMeta.bg
                : iconColor || '#0A84FF',
            }}
          >
            {customIconUri ? (
              <img src={customIconUri} alt={label} className="w-full h-full object-cover" />
            ) : effectiveSymbol ? (
              <BrandLogoGlyph
                symbol={effectiveSymbol}
                size={Math.round(36 * (iconScale / 100))}
                monochromeColor={showColoredPreview ? undefined : '#FFFFFF'}
              />
            ) : (
              <Sparkles className="w-7 h-7 text-white/80" />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-base sm:text-lg font-extrabold text-white truncate">
              {label.trim() || 'اسم الاختصار'}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-300/80">
              <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-white">
                {activeTypeMeta.label}
              </span>
              <span className="truncate text-[11px] text-slate-400">
                {extUrl || pkg || intentAction || (isActive ? 'نشط وجاهز' : 'معطل حالياً')}
              </span>
            </div>
          </div>
        </section>

        {/* Name Input Card */}
        <section className="rounded-2xl bg-[#141821] border border-white/[0.07] p-4 space-y-2">
          <label className="block text-[11px] font-bold text-slate-400">اسم الاختصار</label>
          <input
            type="text"
            value={label}
            onChange={(e) => {
              const val = e.target.value;
              setLabel(val);
              if (!customIconUri) {
                const matched = resolveShortcutBrandSymbol('App', val, pkg, extUrl);
                if (isBrandAppLogo(matched)) {
                  const meta = BRAND_APP_LOGO_LIST.find((b) => b.symbol === matched);
                  setIconSymbol(matched);
                  if (meta) setIconColor(meta.defaultColor);
                }
              }
            }}
            placeholder="مثال: واتساب، تليجرام، ويكيبيديا..."
            className="w-full rounded-xl bg-[#0B0D12] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#0A84FF] transition"
          />
        </section>

        {/* Segmented Target Type Selector */}
        <section className="rounded-2xl bg-[#141821] border border-white/[0.07] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400">نوع الاختصار والمصدر</span>
            <span className="text-[11px] text-[#0A84FF] font-semibold">{activeTypeMeta.label}</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {TYPE_META.map(({ id, label: tLabel, Icon, sheet }) => {
              const selected = shortcutType === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setPickerSearch('');
                    setSubSheet(sheet);
                  }}
                  className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    selected
                      ? 'bg-[#0A84FF]/15 border-[#0A84FF] text-sky-200'
                      : 'bg-[#0B0D12] border-white/[0.06] text-slate-300 hover:border-white/20 hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${selected ? 'text-[#0A84FF]' : 'text-slate-400'}`} />
                  <span>{tLabel}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Clean Icon Actions Row */}
        <section className="rounded-2xl bg-[#141821] border border-white/[0.07] p-4 space-y-2.5">
          <div className="text-[11px] font-bold text-slate-400">الأيقونة والشعار</div>

          <div className="divide-y divide-white/[0.06] rounded-xl bg-[#0B0D12] border border-white/[0.06] overflow-hidden">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full px-3.5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition cursor-pointer text-start"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#0A84FF]/15 text-[#0A84FF] flex items-center justify-center shrink-0">
                  <ImagePlus className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-100">اختيار صورة أو تطبيق (APK) من الهاتف</span>
              </div>
              <ChevronLeft className="w-4 h-4 text-slate-500 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                setPickerSearch('');
                setSubSheet('ICON_PACK');
              }}
              className="w-full px-3.5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition cursor-pointer text-start"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-100">حزمة شعارات التطبيقات الأصلية</span>
              </div>
              <ChevronLeft className="w-4 h-4 text-slate-500 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setSubSheet('ICON_ADVANCED')}
              className="w-full px-3.5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition cursor-pointer text-start"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                  <Palette className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-100">تعديل اللون والحجم والطبقة</span>
              </div>
              <ChevronLeft className="w-4 h-4 text-slate-500 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => setSubSheet('ICON_PRESETS')}
              className="w-full px-3.5 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition cursor-pointer text-start"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-purple-500/15 text-purple-400 flex items-center justify-center shrink-0">
                  <LayoutGrid className="w-4 h-4" />
                </div>
                <span className="text-xs font-semibold text-slate-100">رموز وأيقونات معدة مسبقاً</span>
              </div>
              <ChevronLeft className="w-4 h-4 text-slate-500 shrink-0" />
            </button>
          </div>
        </section>

        {/* Modern Switches Preferences Card */}
        <section className="rounded-2xl bg-[#141821] border border-white/[0.07] p-4 space-y-3.5">
          <div className="text-[11px] font-bold text-slate-400">الخيارات والسلوك</div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs sm:text-sm text-slate-100">تفعيل الاختصار (إظهار ما تم تمكينه)</span>
            <ToggleSwitch checked={isActive} onChange={setIsActive} accent="#10B981" />
          </div>

          <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-white/[0.06]">
            <span className="text-xs sm:text-sm text-slate-100">استخدام الأيقونات الملونة</span>
            <ToggleSwitch checked={useColoredIcon} onChange={setUseColoredIcon} accent="#0A84FF" />
          </div>

          <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-white/[0.06]">
            <span className="text-xs sm:text-sm text-slate-100">الاهتزاز عند الضغط</span>
            <ToggleSwitch checked={vibrateOnTap} onChange={setVibrateOnTap} accent="#F59E0B" />
          </div>

          <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-white/[0.06]">
            <span className="text-xs sm:text-sm text-slate-100 leading-snug">
              إغلاق لوحة الإعدادات السريعة عند الفتح
            </span>
            <ToggleSwitch
              checked={closeQuickSettingsOnOpen}
              onChange={setCloseQuickSettingsOnOpen}
              accent="#0A84FF"
            />
          </div>
        </section>
      </main>

      {/* Sub-Modals / Sheets */}
      {subSheet && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSubSheet(null)}
        >
          <div
            className="w-full sm:max-w-md max-h-[82vh] bg-[#141821] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 flex flex-col gap-3.5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.08]">
              <h3 className="font-bold text-sm text-white">
                {subSheet === 'APP_PICKER' && 'اختيار التطبيق'}
                {subSheet === 'SHORTCUT_PICKER' && 'اختيار اختصار سريع'}
                {subSheet === 'WEBSITE_INPUT' && 'رابط الموقع الإلكتروني'}
                {subSheet === 'FOLDER_PICKER' && 'مجلد الاختصار'}
                {subSheet === 'INTENT_INPUT' && 'نية / Intent متقدمة'}
                {subSheet === 'SYSTEM_PICKER' && 'اختصارات النظام'}
                {subSheet === 'ICON_ADVANCED' && 'تعديل اللون والحجم والطبقة'}
                {subSheet === 'ICON_PACK' && 'حزمة شعارات التطبيقات'}
                {subSheet === 'ICON_PRESETS' && 'أيقونات معدة مسبقاً'}
              </h3>
              <button
                type="button"
                onClick={() => setSubSheet(null)}
                className="w-8 h-8 rounded-full bg-white/[0.06] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {subSheet === 'APP_PICKER' && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    phoneApkRef.current?.click();
                    setSubSheet(null);
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#0A84FF]/15 border border-[#0A84FF]/40 text-sky-300 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>اختيار تطبيق (APK) أو صورة من الهاتف</span>
                </button>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
                  <input
                    type="text"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="ابحث عن تطبيق..."
                    className="w-full rounded-xl bg-[#0B0D12] border border-white/10 ps-9 pe-3 py-2 text-xs text-white focus:outline-none focus:border-[#0A84FF]"
                  />
                </div>
                <div className="overflow-y-auto space-y-1.5 flex-1">
                  {filteredApps.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => {
                        setShortcutType('APP');
                        setLabel(app.customLabel || app.name);
                        setPkg(app.packageName);
                        setExtUrl(app.externalUrl);
                        setIconSymbol(app.iconSymbol);
                        setIconColor(app.iconColor);
                        setCustomIconUri(null);
                        setSubSheet(null);
                      }}
                      className="w-full p-2.5 rounded-xl bg-[#0B0D12] hover:bg-white/[0.06] flex items-center gap-3 text-start cursor-pointer transition"
                    >
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{ backgroundColor: app.iconColor }}
                      >
                        <BrandLogoGlyph symbol={app.iconSymbol} size={20} monochromeColor="#FFFFFF" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-white truncate">{app.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">{app.packageName || app.externalUrl}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {(subSheet === 'SHORTCUT_PICKER' || subSheet === 'SYSTEM_PICKER') && (
              <div className="grid grid-cols-2 gap-2 overflow-y-auto">
                {(subSheet === 'SHORTCUT_PICKER' ? QUICK_SHORTCUT_ACTIONS : SYSTEM_SHORTCUTS).map((item) => (
                  <button
                    key={item.pkg}
                    type="button"
                    onClick={() => {
                      setShortcutType(subSheet === 'SHORTCUT_PICKER' ? 'SHORTCUT' : 'SYSTEM');
                      setLabel(item.label);
                      setPkg(item.pkg);
                      setExtUrl('url' in item && typeof item.url === 'string' ? item.url : '');
                      setIconSymbol(item.symbol);
                      setIconColor(item.color);
                      setCustomIconUri(null);
                      setSubSheet(null);
                    }}
                    className="p-3 rounded-xl bg-[#0B0D12] hover:bg-white/[0.06] flex items-center gap-2.5 text-start cursor-pointer transition"
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: item.color }}
                    >
                      <BrandLogoGlyph symbol={item.symbol} size={18} monochromeColor="#FFFFFF" />
                    </div>
                    <span className="text-xs font-bold text-white truncate">{item.label}</span>
                  </button>
                ))}
              </div>
            )}

            {subSheet === 'WEBSITE_INPUT' && (
              <div className="space-y-3">
                <input
                  type="url"
                  dir="ltr"
                  value={extUrl}
                  onChange={(e) => {
                    setExtUrl(e.target.value);
                    setShortcutType('WEBSITE');
                  }}
                  placeholder="https://example.com"
                  className="w-full rounded-xl bg-[#0B0D12] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#0A84FF]"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleFetchFavicon}
                    className="flex-1 py-2.5 rounded-xl bg-[#0B0D12] border border-white/10 text-emerald-400 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Globe className="w-4 h-4" />
                    <span>جلب شعار الموقع</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShortcutType('WEBSITE');
                      if (!iconSymbol) setIconSymbol('Browser');
                      setSubSheet(null);
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-[#0A84FF] text-white text-xs font-bold cursor-pointer"
                  >
                    تأكيد
                  </button>
                </div>
              </div>
            )}

            {subSheet === 'FOLDER_PICKER' && (
              <>
                <p className="text-[11px] text-slate-400">
                  اختر الاختصارات التي تريد تجميعها ({formatNumerals(folderItemIds.length, useArabicNumerals)} محدد):
                </p>
                <div className="overflow-y-auto space-y-1.5 flex-1">
                  {shortcuts
                    .filter((s) => s.id !== shortcut.id)
                    .map((s) => {
                      const checked = folderItemIds.includes(s.id);
                      return (
                        <label
                          key={s.id}
                          className="w-full p-2.5 rounded-xl bg-[#0B0D12] flex items-center justify-between gap-3 cursor-pointer"
                        >
                          <span className="text-xs font-bold text-white truncate">{s.customLabel || s.name}</span>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setFolderItemIds((prev) =>
                                checked ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                              )
                            }
                            className="w-4 h-4 accent-[#0A84FF]"
                          />
                        </label>
                      );
                    })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setShortcutType('FOLDER');
                    if (!iconSymbol) setIconSymbol('Files');
                    setSubSheet(null);
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#0A84FF] text-white text-xs font-bold cursor-pointer"
                >
                  حفظ المجلد
                </button>
              </>
            )}

            {subSheet === 'INTENT_INPUT' && (
              <div className="space-y-3">
                <input
                  type="text"
                  dir="ltr"
                  value={intentAction}
                  onChange={(e) => setIntentAction(e.target.value)}
                  placeholder="android.settings.WIFI_SETTINGS"
                  className="w-full rounded-xl bg-[#0B0D12] border border-white/15 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#0A84FF]"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={pkg}
                  onChange={(e) => setPkg(e.target.value)}
                  placeholder="com.example.app"
                  className="w-full rounded-xl bg-[#0B0D12] border border-white/15 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#0A84FF]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setShortcutType('INTENT');
                    setSubSheet(null);
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#0A84FF] text-white text-xs font-bold cursor-pointer"
                >
                  تطبيق
                </button>
              </div>
            )}

            {subSheet === 'ICON_ADVANCED' && (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-300 mb-1.5">
                    <span>حجم الأيقونة</span>
                    <span>{formatNumerals(`${iconScale}%`, useArabicNumerals)}</span>
                  </div>
                  <input
                    type="range"
                    min={65}
                    max={125}
                    value={iconScale}
                    onChange={(e) => setIconScale(Number(e.target.value))}
                    className="w-full accent-[#0A84FF]"
                  />
                </div>

                <div>
                  <div className="text-xs text-slate-300 mb-2">لون الخلفية</div>
                  <div className="flex flex-wrap gap-2.5">
                    {SHORTCUT_COLOR_PALETTE.map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setIconColor(col)}
                        className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                        style={{
                          backgroundColor: col,
                          border:
                            iconColor.toUpperCase() === col.toUpperCase()
                              ? '2px solid #fff'
                              : '1px solid rgba(255,255,255,0.15)',
                        }}
                      >
                        {iconColor.toUpperCase() === col.toUpperCase() && (
                          <Check className="w-3.5 h-3.5 text-white" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <div className="flex items-center gap-2 text-xs text-white">
                    <Layers className="w-4 h-4 text-[#0A84FF]" />
                    <span>رقم الطبقة</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setLayerIndex((v) => Math.max(1, v - 1))}
                      className="w-7 h-7 rounded-lg bg-[#0B0D12] text-white cursor-pointer"
                    >
                      -
                    </button>
                    <span className="w-6 text-center text-xs font-bold">
                      {formatNumerals(layerIndex, useArabicNumerals)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLayerIndex((v) => v + 1)}
                      className="w-7 h-7 rounded-lg bg-[#0B0D12] text-white cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-200">
                  <span>تطبيق مزدوج (Dual App)</span>
                  <ToggleSwitch checked={isDualApp} onChange={setIsDualApp} accent="#F59E0B" />
                </div>

                <div className="flex items-center justify-between text-xs text-slate-200">
                  <span>إخفاء في الخزنة السرية</span>
                  <ToggleSwitch checked={isHidden} onChange={setIsHidden} accent="#6366F1" />
                </div>

                {customIconUri && (
                  <button
                    type="button"
                    onClick={() => setCustomIconUri(null)}
                    className="w-full py-2 rounded-xl bg-slate-700/50 hover:bg-slate-700/80 text-slate-200 text-xs font-bold cursor-pointer transition"
                  >
                    إزالة الأيقونة المخصصة
                  </button>
                )}
              </div>
            )}

            {subSheet === 'ICON_PACK' && (
              <>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute top-2.5 start-3" />
                  <input
                    type="text"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="ابحث في حزمة الأيقونات..."
                    className="w-full rounded-xl bg-[#0B0D12] border border-white/10 ps-9 pe-3 py-2 text-xs text-white focus:outline-none focus:border-[#0A84FF]"
                  />
                </div>
                <div className="grid grid-cols-4 gap-2 overflow-y-auto flex-1">
                  {filteredBrands.map((brand) => (
                    <button
                      key={brand.symbol}
                      type="button"
                      onClick={() => {
                        setCustomIconUri(null);
                        setIconSymbol(brand.symbol);
                        setIconColor(brand.defaultColor);
                        setSubSheet(null);
                      }}
                      className="p-2 rounded-xl bg-[#0B0D12] hover:bg-white/[0.06] flex flex-col items-center gap-1.5 cursor-pointer"
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          brand.bg.toUpperCase() === '#FFFFFF' ? 'border border-slate-300/60' : ''
                        }`}
                        style={{ background: brand.bg }}
                      >
                        <BrandLogoGlyph symbol={brand.symbol} size={22} />
                      </div>
                      <span className="text-[10px] text-slate-300 truncate w-full text-center">
                        {brand.labelAr}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {subSheet === 'ICON_PRESETS' && (
              <div className="grid grid-cols-5 gap-2 overflow-y-auto">
                {SHORTCUT_SYMBOLS_PALETTE.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => {
                      setCustomIconUri(null);
                      setIconSymbol(sym);
                      setSubSheet(null);
                    }}
                    className={`p-3 rounded-xl bg-[#0B0D12] hover:bg-white/[0.06] flex items-center justify-center cursor-pointer ${
                      iconSymbol === sym ? 'ring-2 ring-[#0A84FF]' : ''
                    }`}
                  >
                    <ShortcutSymbolRender symbol={sym} color="#FFFFFF" size={22} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
