import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AppWindow,
  ArrowRight,
  Camera,
  Check,
  ClipboardCopy,
  ClipboardPaste,
  Download,
  FileJson,
  Image as ImageIcon,
  Layers,
  Palette,
  RotateCcw,
  Search,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import {
  BRAND_APP_LOGO_LIST,
  SHORTCUT_COLOR_PALETTE,
  SHORTCUT_FRAME_STYLES,
  ShortcutStyledCircleAvatar,
} from '../components/ShortcutIcon';
import { WALLPAPER_PRESET_GRADIENTS } from '../data/offlineData';
import { useApp } from '../store/AppContext';
import { AppShortcut, ICON_SHAPES, IconShape } from '../types/models';

type EditorTab = 'packs' | 'apps' | 'photo' | 'style' | 'filters';

type IconFilterId =
  | 'none'
  | 'vintage'
  | 'mono'
  | 'invert'
  | 'warm'
  | 'cool'
  | 'neon'
  | 'contrast';

interface IconRecipe {
  version: 1;
  iconShape: IconShape;
  iconStyle: string;
  iconColor: string;
  iconSymbol: string;
  iconScale: number;
  opacity: number;
  filter: IconFilterId;
  customLabel?: string;
}

interface IconPackPreset {
  id: string;
  titleAr: string;
  subtitleAr: string;
  iconShape: IconShape;
  iconStyle: string;
  forceColor?: string;
  filter: IconFilterId;
  scale: number;
  bgPreview: string;
}

const ICON_PACK_PRESETS: IconPackPreset[] = [
  {
    id: 'brand_glyph',
    titleAr: 'شعارات أصلية',
    subtitleAr: 'Brand Glyph',
    iconShape: 'SQUIRCLE',
    iconStyle: 'APP_LOGO',
    filter: 'none',
    scale: 1,
    bgPreview: 'linear-gradient(135deg,#1E293B,#0F172A)',
  },
  {
    id: 'white_glyph',
    titleAr: 'أبيض نقي',
    subtitleAr: 'White Glyph',
    iconShape: 'SQUIRCLE',
    iconStyle: 'WHITE_BOX',
    forceColor: '#0F172A',
    filter: 'none',
    scale: 0.96,
    bgPreview: 'linear-gradient(135deg,#334155,#0F172A)',
  },
  {
    id: 'black_glyph',
    titleAr: 'داكن صلب',
    subtitleAr: 'Black Glyph',
    iconShape: 'ROUNDED_SQUARE',
    iconStyle: 'SOLID_WHITE',
    forceColor: '#111827',
    filter: 'contrast',
    scale: 0.96,
    bgPreview: 'linear-gradient(135deg,#09090B,#18181B)',
  },
  {
    id: 'neon_glow',
    titleAr: 'نيون متوهج',
    subtitleAr: 'Neon Glow',
    iconShape: 'NEON_GLOW',
    iconStyle: 'OUTLINE_ROUNDED',
    forceColor: '#38BDF8',
    filter: 'neon',
    scale: 0.94,
    bgPreview: 'linear-gradient(135deg,#082F49,#0C4A6E)',
  },
  {
    id: 'glass_3d',
    titleAr: 'زجاج ثلاثي الأبعاد',
    subtitleAr: 'Glass 3D',
    iconShape: 'SQUIRCLE',
    iconStyle: 'DOUBLE_ROUNDED',
    forceColor: '#A855F7',
    filter: 'cool',
    scale: 0.98,
    bgPreview: 'linear-gradient(135deg,#3B0764,#1E1B4B)',
  },
  {
    id: 'minimal_circle',
    titleAr: 'دائري بسيط',
    subtitleAr: 'Minimal',
    iconShape: 'ROUND',
    iconStyle: 'CIRCLE_BADGE',
    forceColor: '#10B981',
    filter: 'none',
    scale: 0.95,
    bgPreview: 'linear-gradient(135deg,#064E3B,#022C22)',
  },
  {
    id: 'dark_gold',
    titleAr: 'ذهبي فاخر',
    subtitleAr: 'Dark Gold',
    iconShape: 'HEXAGON',
    iconStyle: 'THICK_ROUNDED',
    forceColor: '#F59E0B',
    filter: 'warm',
    scale: 0.92,
    bgPreview: 'linear-gradient(135deg,#451A03,#1C1917)',
  },
  {
    id: 'candy_pop',
    titleAr: 'ألوان حلوى',
    subtitleAr: 'Candy',
    iconShape: 'ROUND',
    iconStyle: 'SOLID_WHITE',
    forceColor: '#EC4899',
    filter: 'vintage',
    scale: 1,
    bgPreview: 'linear-gradient(135deg,#831843,#4C0519)',
  },
];

const ICON_FILTERS: { id: IconFilterId; labelAr: string; css: string }[] = [
  { id: 'none', labelAr: 'الأصلي', css: 'none' },
  { id: 'vintage', labelAr: 'فينتاج', css: 'sepia(0.55) contrast(1.08) saturate(0.9)' },
  { id: 'mono', labelAr: 'أبيض وأسود', css: 'grayscale(1) contrast(1.15)' },
  { id: 'invert', labelAr: 'عكس الألوان', css: 'invert(1) hue-rotate(180deg)' },
  { id: 'warm', labelAr: 'دافئ', css: 'sepia(0.32) saturate(1.35) brightness(1.04)' },
  { id: 'cool', labelAr: 'بارد', css: 'hue-rotate(190deg) saturate(1.15) contrast(1.05)' },
  { id: 'neon', labelAr: 'نيون', css: 'saturate(1.9) contrast(1.22) brightness(1.08)' },
  { id: 'contrast', labelAr: 'تباين عالي', css: 'contrast(1.45) brightness(0.96)' },
];

function getFilterCss(filterId: IconFilterId): string {
  return ICON_FILTERS.find((f) => f.id === filterId)?.css ?? 'none';
}

function getSafeImageUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('data:image/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return trimmed;
  } catch {
    return null;
  }
  return null;
}

async function bakeImageToDataUrl(
  sourceDataUrl: string,
  filterCss: string,
  opacity: number,
  scale: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas unavailable'));
        return;
      }
      ctx.clearRect(0, 0, size, size);
      ctx.globalAlpha = Math.max(0.2, Math.min(1, opacity));
      ctx.filter = filterCss === 'none' ? 'none' : filterCss;

      const drawSize = size * Math.max(0.5, Math.min(1.4, scale));
      const offset = (size - drawSize) / 2;

      // Center-crop image into a square
      const minSide = Math.min(img.naturalWidth || size, img.naturalHeight || size);
      const sx = ((img.naturalWidth || size) - minSide) / 2;
      const sy = ((img.naturalHeight || size) - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, offset, offset, drawSize, drawSize);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('تعذر تحميل الصورة'));
    img.src = sourceDataUrl;
  });
}

function readFileAsResizedDataUrl(file: File, maxSize = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result.startsWith('data:image/')) {
        reject(new Error('الملف المختار ليس صورة صالحة'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ratio = Math.min(maxSize / img.naturalWidth, maxSize / img.naturalHeight, 1);
        const w = Math.max(1, Math.round(img.naturalWidth * ratio));
        const h = Math.max(1, Math.round(img.naturalHeight * ratio));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('تعذر قراءة الصورة'));
      img.src = result;
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف'));
    reader.readAsDataURL(file);
  });
}

export const IconChangerScreen: React.FC = () => {
  const {
    shortcuts,
    wallpaper,
    appLanguage,
    navigateBack,
    updateShortcut,
    showToast,
  } = useApp();

  const isEn = appLanguage === 'en';
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);

  const visibleShortcuts = useMemo(
    () => shortcuts.filter((s) => !s.isHidden),
    [shortcuts]
  );

  const [selectedId, setSelectedId] = useState<string>(
    () => visibleShortcuts[0]?.id || shortcuts[0]?.id || ''
  );

  const selectedShortcut = useMemo<AppShortcut | null>(() => {
    return (
      shortcuts.find((s) => s.id === selectedId) ||
      visibleShortcuts[0] ||
      shortcuts[0] ||
      null
    );
  }, [shortcuts, visibleShortcuts, selectedId]);

  const [activeTab, setActiveTab] = useState<EditorTab>('packs');
  const [showWallpaperBg, setShowWallpaperBg] = useState(true);
  const [showBeforeCompare, setShowBeforeCompare] = useState(false);
  const [appSearch, setAppSearch] = useState('');
  const [showBorrowModal, setShowBorrowModal] = useState(false);
  const [copiedRecipe, setCopiedRecipe] = useState<IconRecipe | null>(null);

  // Draft icon editing state
  const [draftLabel, setDraftLabel] = useState('');
  const [draftShape, setDraftShape] = useState<IconShape>('SQUIRCLE');
  const [draftStyle, setDraftStyle] = useState('APP_LOGO');
  const [draftColor, setDraftColor] = useState('#2563EB');
  const [draftHexInput, setDraftHexInput] = useState('#2563EB');
  const [draftSymbol, setDraftSymbol] = useState('App');
  const [draftScale, setDraftScale] = useState(1);
  const [draftOpacity, setDraftOpacity] = useState(1);
  const [draftFilter, setDraftFilter] = useState<IconFilterId>('none');
  const [rawPhotoUri, setRawPhotoUri] = useState<string | null>(null);
  const [bakedPhotoUri, setBakedPhotoUri] = useState<string | null>(null);
  const [isApplying, setIsApplying] = useState(false);

  // Sync draft when switching selected shortcut
  useEffect(() => {
    if (!selectedShortcut) return;
    setDraftLabel(selectedShortcut.customLabel || selectedShortcut.name);
    setDraftShape(selectedShortcut.iconShape || 'SQUIRCLE');
    setDraftStyle(selectedShortcut.iconStyle || 'APP_LOGO');
    const col = selectedShortcut.iconColor || '#2563EB';
    setDraftColor(col);
    setDraftHexInput(col);
    setDraftSymbol(selectedShortcut.iconSymbol || 'App');
    setDraftScale(selectedShortcut.iconScale ?? 1);
    setDraftOpacity(1);
    setDraftFilter('none');
    const safeCustom = getSafeImageUrl(selectedShortcut.customIconUri);
    setRawPhotoUri(safeCustom);
    setBakedPhotoUri(safeCustom);
    setShowBeforeCompare(false);
  }, [selectedShortcut?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-bake custom image preview whenever filter / opacity / scale change
  useEffect(() => {
    let active = true;
    if (!rawPhotoUri) {
      setBakedPhotoUri(null);
      return;
    }
    if (draftFilter === 'none' && draftOpacity === 1 && Math.abs(draftScale - 1) < 0.01) {
      setBakedPhotoUri(rawPhotoUri);
      return;
    }
    bakeImageToDataUrl(rawPhotoUri, getFilterCss(draftFilter), draftOpacity, draftScale)
      .then((baked) => {
        if (active) setBakedPhotoUri(baked);
      })
      .catch(() => {
        if (active) setBakedPhotoUri(rawPhotoUri);
      });
    return () => {
      active = false;
    };
  }, [rawPhotoUri, draftFilter, draftOpacity, draftScale]);

  const gradientPreset =
    WALLPAPER_PRESET_GRADIENTS[wallpaper.presetIndex] ?? WALLPAPER_PRESET_GRADIENTS[0];

  const filteredBrands = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    if (!q) return BRAND_APP_LOGO_LIST;
    return BRAND_APP_LOGO_LIST.filter(
      (b) =>
        b.labelAr.toLowerCase().includes(q) ||
        b.symbol.toLowerCase().includes(q)
    );
  }, [appSearch]);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await readFileAsResizedDataUrl(file, 320);
      setRawPhotoUri(dataUrl);
      setBakedPhotoUri(dataUrl);
      setActiveTab('filters');
      showToast('تم استيراد الصورة — يمكنك تعديل الفلتر والشكل ثم الضغط على تطبيق الأيقونة');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر قراءة الصورة');
    }
  };

  const handleHexChange = (val: string) => {
    setDraftHexInput(val);
    if (/^#[0-9a-fA-F]{6}$/.test(val.trim())) {
      setDraftColor(val.trim().toUpperCase());
    }
  };

  const handleApplyToSelected = async () => {
    if (!selectedShortcut) return;
    setIsApplying(true);
    try {
      let finalCustomUri: string | null = null;
      if (rawPhotoUri) {
        finalCustomUri =
          draftFilter === 'none' && draftOpacity === 1 && Math.abs(draftScale - 1) < 0.01
            ? rawPhotoUri
            : await bakeImageToDataUrl(
                rawPhotoUri,
                getFilterCss(draftFilter),
                draftOpacity,
                draftScale
              );
      }

      updateShortcut({
        ...selectedShortcut,
        customLabel: draftLabel.trim() || selectedShortcut.name,
        iconShape: draftShape,
        iconStyle: draftStyle,
        iconColor: draftColor,
        iconSymbol: draftSymbol,
        iconScale: draftScale,
        customIconUri: finalCustomUri,
      });
      showToast(`تم تغيير أيقونة "${draftLabel.trim() || selectedShortcut.name}" بنجاح`);
    } catch {
      showToast('تعذر حفظ الأيقونة المخصصة');
    } finally {
      setIsApplying(false);
    }
  };

  const handleApplyPackToSingle = (pack: IconPackPreset) => {
    setDraftShape(pack.iconShape);
    setDraftStyle(pack.iconStyle);
    setDraftFilter(pack.filter);
    setDraftScale(pack.scale);
    if (pack.forceColor) {
      setDraftColor(pack.forceColor);
      setDraftHexInput(pack.forceColor);
    }
    setRawPhotoUri(null);
    setBakedPhotoUri(null);
    showToast(`تمت معاينة حزمة "${pack.titleAr}" — اضغط تطبيق الأيقونة للحفظ`);
  };

  const handleApplyPackToAll = (pack: IconPackPreset) => {
    if (shortcuts.length === 0) return;
    shortcuts.forEach((s) => {
      updateShortcut({
        ...s,
        iconShape: pack.iconShape,
        iconStyle: pack.iconStyle,
        iconColor: pack.forceColor || s.iconColor,
        iconScale: pack.scale,
        customIconUri: null,
      });
    });
    setDraftShape(pack.iconShape);
    setDraftStyle(pack.iconStyle);
    setDraftFilter(pack.filter);
    setDraftScale(pack.scale);
    if (pack.forceColor) {
      setDraftColor(pack.forceColor);
      setDraftHexInput(pack.forceColor);
    }
    setRawPhotoUri(null);
    setBakedPhotoUri(null);
    showToast(`تم تطبيق حزمة "${pack.titleAr}" على جميع التطبيقات (${shortcuts.length})`);
  };

  const buildRecipe = (): IconRecipe => ({
    version: 1,
    iconShape: draftShape,
    iconStyle: draftStyle,
    iconColor: draftColor,
    iconSymbol: draftSymbol,
    iconScale: draftScale,
    opacity: draftOpacity,
    filter: draftFilter,
    customLabel: draftLabel.trim(),
  });

  const handleCopyStyle = async () => {
    const recipe = buildRecipe();
    setCopiedRecipe(recipe);
    try {
      await navigator.clipboard.writeText(JSON.stringify(recipe, null, 2));
    } catch {
      // Clipboard may be blocked in some browsers; in-app copy still works
    }
    showToast('تم نسخ نمط الأيقونة');
  };

  const handlePasteStyle = () => {
    if (!copiedRecipe) {
      showToast('انسخ نمط أيقونة أولاً');
      return;
    }
    setDraftShape(copiedRecipe.iconShape);
    setDraftStyle(copiedRecipe.iconStyle);
    setDraftColor(copiedRecipe.iconColor);
    setDraftHexInput(copiedRecipe.iconColor);
    setDraftSymbol(copiedRecipe.iconSymbol);
    setDraftScale(copiedRecipe.iconScale);
    setDraftOpacity(copiedRecipe.opacity);
    setDraftFilter(copiedRecipe.filter);
    showToast('تم لصق نمط الأيقونة');
  };

  const handleReset = () => {
    if (!selectedShortcut) return;
    setDraftShape('SQUIRCLE');
    setDraftStyle('APP_LOGO');
    setDraftColor('#2563EB');
    setDraftHexInput('#2563EB');
    setDraftScale(1);
    setDraftOpacity(1);
    setDraftFilter('none');
    setRawPhotoUri(null);
    setBakedPhotoUri(null);
    setDraftLabel(selectedShortcut.name);
    showToast('تمت إعادة ضبط المعاينة إلى الشكل الافتراضي');
  };

  const handleExportJson = () => {
    const json = JSON.stringify(buildRecipe(), null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `icon-recipe-${(draftLabel || 'app').replace(/\s+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('تم تصدير وصفة الأيقونة JSON');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt) as Partial<IconRecipe>;
      if (parsed.iconShape && ICON_SHAPES.some((s) => s.id === parsed.iconShape)) {
        setDraftShape(parsed.iconShape);
      }
      if (typeof parsed.iconStyle === 'string') setDraftStyle(parsed.iconStyle);
      if (typeof parsed.iconColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.iconColor)) {
        setDraftColor(parsed.iconColor);
        setDraftHexInput(parsed.iconColor);
      }
      if (typeof parsed.iconSymbol === 'string') setDraftSymbol(parsed.iconSymbol);
      if (typeof parsed.iconScale === 'number') {
        setDraftScale(Math.max(0.5, Math.min(1.4, parsed.iconScale)));
      }
      if (typeof parsed.opacity === 'number') {
        setDraftOpacity(Math.max(0.2, Math.min(1, parsed.opacity)));
      }
      if (parsed.filter && ICON_FILTERS.some((f) => f.id === parsed.filter)) {
        setDraftFilter(parsed.filter);
      }
      if (typeof parsed.customLabel === 'string' && parsed.customLabel.trim()) {
        setDraftLabel(parsed.customLabel.trim());
      }
      showToast('تم استيراد وصفة JSON بنجاح');
    } catch {
      showToast('ملف JSON غير صالح');
    }
  };

  const handleDownloadPng = () => {
    const targetUri = bakedPhotoUri || rawPhotoUri;
    if (!targetUri) {
      showToast('اختر صورة من المعرض أو الكاميرا أولاً لتنزيلها بصيغة PNG');
      return;
    }
    const a = document.createElement('a');
    a.href = targetUri;
    a.download = `icon-${(draftLabel || 'custom').replace(/\s+/g, '_')}.png`;
    a.click();
    showToast('تم تنزيل الأيقونة بصيغة PNG');
  };

  const handleCopyIconToAnotherShortcut = (target: AppShortcut) => {
    updateShortcut({
      ...target,
      iconShape: draftShape,
      iconStyle: draftStyle,
      iconColor: draftColor,
      iconSymbol: draftSymbol,
      iconScale: draftScale,
      customIconUri: bakedPhotoUri || rawPhotoUri || null,
    });
    setShowBorrowModal(false);
    showToast(`تم نسخ تصميم الأيقونة إلى "${target.customLabel || target.name}"`);
  };

  const activeFilterCss = rawPhotoUri ? 'none' : getFilterCss(draftFilter);

  const tabs: { id: EditorTab; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'packs', label: 'الحزم', Icon: Layers },
    { id: 'apps', label: 'تطبيقات', Icon: AppWindow },
    { id: 'photo', label: 'صورة', Icon: ImageIcon },
    { id: 'style', label: 'الشكل واللون', Icon: Palette },
    { id: 'filters', label: 'الفلاتر', Icon: Wand2 },
  ];

  return (
    <div className="min-h-screen w-full bg-[#090B10] text-white flex flex-col">
      {/* Hidden inputs for Gallery, Camera & JSON import */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoSelect}
        className="hidden"
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handlePhotoSelect}
        className="hidden"
      />
      <input
        ref={jsonInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleImportJson}
        className="hidden"
      />

      {/* Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#090B10]/95 backdrop-blur-md border-b border-white/10">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <SideMenuTrigger />
            <button
              type="button"
              onClick={navigateBack}
              className="w-9 h-9 rounded-full bg-[#171820] border border-white/10 flex items-center justify-center text-white hover:bg-white/10 cursor-pointer shrink-0"
              aria-label="رجوع"
            >
              <ArrowRight className={`w-4 h-4 ${isEn ? 'rotate-180' : ''}`} />
            </button>
            <div className="min-w-0">
              <h1 className="font-black text-base sm:text-lg text-white truncate flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <span>تغيير أيقونات التطبيقات</span>
              </h1>
              <p className="text-[11px] text-slate-400 truncate">
                حزم جاهزة · استيراد صور · أشكال وفلاتر · نسخ النمط وتصدير JSON
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleApplyToSelected}
            disabled={!selectedShortcut || isApplying}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-xs font-black text-white cursor-pointer shrink-0 whitespace-nowrap transition"
          >
            <Check className="w-4 h-4" />
            <span>حفظ الأيقونة</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-5 space-y-5 pb-12 max-w-6xl mx-auto">
        {shortcuts.length === 0 ? (
          <div className="rounded-3xl bg-[#131620] border border-white/10 p-8 text-center space-y-3">
            <AppWindow className="w-10 h-10 text-slate-500 mx-auto" />
            <h2 className="font-black text-base">لا توجد اختصارات تطبيقات بعد</h2>
            <p className="text-xs text-slate-400">
              أضف تطبيقات من قسم اختصارات التطبيقات أو محوّل التطبيقات لتخصيص أيقوناتها هنا.
            </p>
          </div>
        ) : (
          <>
            {/* Shortcut Selector Strip */}
            <section className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">
                  اختر التطبيق المراد تغيير أيقونته ({shortcuts.length})
                </span>
                <span className="text-[11px] text-slate-500">تُحدّث الأيقونة داخل التطبيق فوراً</span>
              </div>
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                {shortcuts.map((s) => {
                  const active = selectedShortcut?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedId(s.id)}
                      className={`shrink-0 rounded-2xl px-3 py-2.5 flex flex-col items-center gap-1.5 border transition cursor-pointer min-w-[78px] ${
                        active
                          ? 'bg-[#1A2438] border-[#3B82F6] shadow-lg shadow-blue-900/20'
                          : 'bg-[#131620] border-white/10 hover:bg-[#1B1F2D]'
                      }`}
                    >
                      <ShortcutStyledCircleAvatar
                        iconColor={s.iconColor}
                        iconSymbol={s.iconSymbol}
                        iconStyle={s.iconStyle}
                        iconShape={s.iconShape}
                        customIconUri={s.customIconUri}
                        shortcutName={s.customLabel || s.name}
                        packageName={s.packageName}
                        externalUrl={s.externalUrl}
                        size={42}
                        isDualApp={s.isDualApp}
                      />
                      <span className="text-[11px] font-bold text-white truncate max-w-[72px]">
                        {s.customLabel || s.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Live Icon Studio Card (One4Icons-inspired) */}
            {selectedShortcut && (
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left: Preview & Primary Controls */}
                <div className="lg:col-span-5 rounded-3xl bg-[#131620] border border-white/10 overflow-hidden">
                  {/* Backdrop Preview Area */}
                  <div
                    className="relative p-6 flex flex-col items-center justify-center gap-3 min-h-[210px]"
                    style={{
                      background: showWallpaperBg
                        ? `linear-gradient(160deg, ${gradientPreset.colors.join(', ')})`
                        : '#0D1018',
                    }}
                  >
                    <div className="absolute top-3 inset-x-3 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setShowWallpaperBg((v) => !v)}
                        className="px-2.5 py-1 rounded-full bg-black/50 border border-white/15 text-[10px] font-bold text-slate-200 cursor-pointer hover:bg-black/70"
                      >
                        {showWallpaperBg ? 'خلفية الجوال' : 'خلفية داكنة'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowBeforeCompare((v) => !v)}
                        className="px-2.5 py-1 rounded-full bg-black/50 border border-white/15 text-[10px] font-bold text-slate-200 cursor-pointer hover:bg-black/70"
                      >
                        {showBeforeCompare ? 'بعد التعديل' : 'قبل التعديل'}
                      </button>
                    </div>

                    <div
                      className="transition-transform duration-200"
                      style={{
                        transform: showBeforeCompare ? 'scale(1)' : `scale(${draftScale})`,
                        opacity: showBeforeCompare ? 1 : rawPhotoUri ? 1 : draftOpacity,
                        filter: showBeforeCompare ? 'none' : activeFilterCss,
                      }}
                    >
                      {showBeforeCompare ? (
                        <ShortcutStyledCircleAvatar
                          iconColor={selectedShortcut.iconColor}
                          iconSymbol={selectedShortcut.iconSymbol}
                          iconStyle={selectedShortcut.iconStyle}
                          iconShape={selectedShortcut.iconShape}
                          customIconUri={selectedShortcut.customIconUri}
                          shortcutName={selectedShortcut.customLabel || selectedShortcut.name}
                          packageName={selectedShortcut.packageName}
                          externalUrl={selectedShortcut.externalUrl}
                          size={96}
                          isDualApp={selectedShortcut.isDualApp}
                        />
                      ) : (
                        <ShortcutStyledCircleAvatar
                          iconColor={draftColor}
                          iconSymbol={draftSymbol}
                          iconStyle={draftStyle}
                          iconShape={draftShape}
                          customIconUri={bakedPhotoUri}
                          shortcutName={draftLabel || selectedShortcut.name}
                          packageName={selectedShortcut.packageName}
                          externalUrl={selectedShortcut.externalUrl}
                          size={96}
                          isDualApp={selectedShortcut.isDualApp}
                        />
                      )}
                    </div>

                    <span className="text-xs font-black text-white drop-shadow-md">
                      {draftLabel || selectedShortcut.name}
                    </span>
                  </div>

                  {/* Rename + Primary Apply Button + Quick Actions */}
                  <div className="p-4 space-y-3.5">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-slate-400">
                        اسم التطبيق المخصص
                      </label>
                      <input
                        type="text"
                        value={draftLabel}
                        onChange={(e) => setDraftLabel(e.target.value)}
                        placeholder={selectedShortcut.name}
                        className="w-full rounded-xl bg-[#090B10] border border-white/10 focus:border-[#3B82F6] px-3 py-2.5 text-sm font-bold text-white outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleApplyToSelected}
                      disabled={isApplying}
                      className="w-full py-3 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white font-black text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-lg shadow-blue-900/30"
                    >
                      <Check className="w-4 h-4" />
                      <span>تطبيق الأيقونة</span>
                    </button>

                    {/* 4 Action Shortcuts: Gallery, Copy, Paste, Reset */}
                    <div className="grid grid-cols-4 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => galleryInputRef.current?.click()}
                        className="rounded-xl bg-[#090B10] hover:bg-white/10 border border-white/10 py-2.5 flex flex-col items-center gap-1 text-[10px] font-bold text-slate-200 cursor-pointer"
                      >
                        <ImageIcon className="w-4 h-4 text-sky-400" />
                        <span>المعرض</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyStyle}
                        className="rounded-xl bg-[#090B10] hover:bg-white/10 border border-white/10 py-2.5 flex flex-col items-center gap-1 text-[10px] font-bold text-slate-200 cursor-pointer"
                      >
                        <ClipboardCopy className="w-4 h-4 text-emerald-400" />
                        <span>نسخ النمط</span>
                      </button>
                      <button
                        type="button"
                        onClick={handlePasteStyle}
                        className="rounded-xl bg-[#090B10] hover:bg-white/10 border border-white/10 py-2.5 flex flex-col items-center gap-1 text-[10px] font-bold text-slate-200 cursor-pointer"
                      >
                        <ClipboardPaste className="w-4 h-4 text-amber-400" />
                        <span>لصق</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleReset}
                        className="rounded-xl bg-[#090B10] hover:bg-white/10 border border-white/10 py-2.5 flex flex-col items-center gap-1 text-[10px] font-bold text-slate-200 cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4 text-rose-400" />
                        <span>إعادة</span>
                      </button>
                    </div>

                    {/* Secondary Utilities */}
                    <div className="space-y-2 pt-2 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => setShowBorrowModal(true)}
                        className="w-full rounded-xl bg-[#090B10] hover:bg-white/5 border border-white/10 px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-200 cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <Layers className="w-4 h-4 text-[#38BDF8]" />
                          استخدام هذه الأيقونة لتطبيق آخر
                        </span>
                        <span className="text-slate-500">←</span>
                      </button>

                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={handleExportJson}
                          className="rounded-xl bg-[#090B10] hover:bg-white/5 border border-white/10 py-2 px-2 flex items-center justify-center gap-1 text-[11px] font-bold text-slate-300 cursor-pointer"
                        >
                          <FileJson className="w-3.5 h-3.5 text-emerald-400" />
                          <span>تصدير</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => jsonInputRef.current?.click()}
                          className="rounded-xl bg-[#090B10] hover:bg-white/5 border border-white/10 py-2 px-2 flex items-center justify-center gap-1 text-[11px] font-bold text-slate-300 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5 text-sky-400" />
                          <span>استيراد</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleDownloadPng}
                          className="rounded-xl bg-[#090B10] hover:bg-white/5 border border-white/10 py-2 px-2 flex items-center justify-center gap-1 text-[11px] font-bold text-slate-300 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-purple-400" />
                          <span>PNG</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: 5 Customization Tabs */}
                <div className="lg:col-span-7 rounded-3xl bg-[#131620] border border-white/10 overflow-hidden flex flex-col">
                  {/* Tab Bar */}
                  <div className="flex items-center gap-1.5 p-2.5 border-b border-white/10 overflow-x-auto bg-[#0D1018]">
                    {tabs.map(({ id, label, Icon }) => {
                      const active = activeTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setActiveTab(id)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer transition whitespace-nowrap ${
                            active
                              ? 'bg-[#2563EB] text-white'
                              : 'text-slate-400 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Tab Content */}
                  <div className="p-4 sm:p-5 space-y-5">
                    {activeTab === 'packs' && (
                      <div className="space-y-4">
                        <div>
                          <h2 className="font-black text-sm text-white">حزم الأيقونات الجاهزة</h2>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            اضغط على أي حزمة للمعاينة الفورية أو طبّقها على جميع اختصاراتك بنقرة واحدة
                          </p>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {ICON_PACK_PRESETS.map((pack) => (
                            <div
                              key={pack.id}
                              className="rounded-2xl border border-white/10 overflow-hidden bg-[#090B10] flex flex-col"
                            >
                              <button
                                type="button"
                                onClick={() => handleApplyPackToSingle(pack)}
                                className="p-3 flex flex-col items-center gap-2 cursor-pointer hover:opacity-90 transition"
                                style={{ background: pack.bgPreview }}
                              >
                                <div className="grid grid-cols-2 gap-1.5">
                                  {['YouTube', 'WhatsApp', 'Telegram', 'Chrome'].map((sym) => (
                                    <ShortcutStyledCircleAvatar
                                      key={sym}
                                      iconColor={pack.forceColor || '#2563EB'}
                                      iconSymbol={sym}
                                      iconStyle={pack.iconStyle}
                                      iconShape={pack.iconShape}
                                      size={28}
                                    />
                                  ))}
                                </div>
                                <div className="text-center">
                                  <div className="text-xs font-black text-white">{pack.titleAr}</div>
                                  <div className="text-[10px] text-slate-300/80">{pack.subtitleAr}</div>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleApplyPackToAll(pack)}
                                className="py-1.5 text-[10px] font-bold text-[#38BDF8] hover:bg-white/5 border-t border-white/10 cursor-pointer"
                              >
                                تطبيق على الكل
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {activeTab === 'apps' && (
                      <div className="space-y-4">
                        <div className="flex items-center gap-2 rounded-xl bg-[#090B10] border border-white/10 px-3 py-2">
                          <Search className="w-4 h-4 text-slate-500 shrink-0" />
                          <input
                            type="text"
                            value={appSearch}
                            onChange={(e) => setAppSearch(e.target.value)}
                            placeholder="ابحث عن أيقونة تطبيق آخر (يوتيوب، واتساب، كروم...)"
                            className="flex-1 bg-transparent text-xs text-white outline-none placeholder-slate-500"
                          />
                          {appSearch && (
                            <button
                              type="button"
                              onClick={() => setAppSearch('')}
                              className="text-slate-400 hover:text-white cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5 max-h-[320px] overflow-y-auto pe-1">
                          {filteredBrands.map((brand) => {
                            const active = !rawPhotoUri && draftSymbol === brand.symbol;
                            return (
                              <button
                                key={brand.symbol}
                                type="button"
                                onClick={() => {
                                  setRawPhotoUri(null);
                                  setBakedPhotoUri(null);
                                  setDraftSymbol(brand.symbol);
                                  setDraftColor(brand.defaultColor);
                                  setDraftHexInput(brand.defaultColor);
                                  setDraftStyle('APP_LOGO');
                                }}
                                className={`rounded-2xl p-2 flex flex-col items-center gap-1.5 border cursor-pointer transition ${
                                  active
                                    ? 'bg-[#1A2438] border-[#3B82F6]'
                                    : 'bg-[#090B10] border-white/10 hover:bg-white/5'
                                }`}
                              >
                                <ShortcutStyledCircleAvatar
                                  iconColor={brand.defaultColor}
                                  iconSymbol={brand.symbol}
                                  iconStyle="APP_LOGO"
                                  iconShape={draftShape}
                                  size={40}
                                />
                                <span className="text-[10px] font-bold text-slate-200 truncate w-full text-center">
                                  {brand.labelAr}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {activeTab === 'photo' && (
                      <div className="space-y-4">
                        <div>
                          <h2 className="font-black text-sm text-white">استخدام صورة من الهاتف</h2>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            اختر صورة من المعرض أو التقط صورة بالكاميرا لتحويلها إلى أيقونة مربعة نظيفة
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => galleryInputRef.current?.click()}
                            className="rounded-2xl bg-[#090B10] hover:bg-white/5 border border-dashed border-sky-400/50 p-6 flex flex-col items-center gap-2.5 cursor-pointer transition"
                          >
                            <ImageIcon className="w-8 h-8 text-sky-400" />
                            <span className="font-black text-sm">اختيار من المعرض</span>
                            <span className="text-[11px] text-slate-400">PNG · JPG · WebP</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => cameraInputRef.current?.click()}
                            className="rounded-2xl bg-[#090B10] hover:bg-white/5 border border-dashed border-emerald-400/50 p-6 flex flex-col items-center gap-2.5 cursor-pointer transition"
                          >
                            <Camera className="w-8 h-8 text-emerald-400" />
                            <span className="font-black text-sm">التقاط بالكاميرا</span>
                            <span className="text-[11px] text-slate-400">تصوير فوري للأيقونة</span>
                          </button>
                        </div>

                        {rawPhotoUri && (
                          <div className="rounded-2xl bg-[#090B10] border border-white/10 p-3 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={bakedPhotoUri || rawPhotoUri}
                                alt=""
                                className="w-12 h-12 rounded-xl object-cover border border-white/10"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white">صورة مخصصة نشطة</div>
                                <div className="text-[11px] text-slate-400">
                                  يمكنك قص الشكل وإضافة فلتر من تبويبي الشكل واللون والفلاتر
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setRawPhotoUri(null);
                                setBakedPhotoUri(null);
                              }}
                              className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-bold cursor-pointer shrink-0"
                            >
                              إزالة
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {activeTab === 'style' && (
                      <div className="space-y-5">
                        {/* Shapes */}
                        <div className="space-y-2">
                          <span className="text-xs font-bold text-slate-300">شكل الأيقونة</span>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {ICON_SHAPES.map((shape) => {
                              const active = draftShape === shape.id;
                              return (
                                <button
                                  key={shape.id}
                                  type="button"
                                  onClick={() => setDraftShape(shape.id)}
                                  className={`rounded-xl px-3 py-2.5 text-xs font-bold border cursor-pointer transition ${
                                    active
                                      ? 'bg-[#2563EB]/20 border-[#3B82F6] text-white'
                                      : 'bg-[#090B10] border-white/10 text-slate-300 hover:bg-white/5'
                                  }`}
                                >
                                  {shape.labelAr}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Frame Style */}
                        <div className="space-y-2">
                          <span className="text-xs font-bold text-slate-300">نمط الإطار</span>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {SHORTCUT_FRAME_STYLES.map((st) => {
                              const active = draftStyle === st.id;
                              return (
                                <button
                                  key={st.id}
                                  type="button"
                                  onClick={() => setDraftStyle(st.id)}
                                  className={`rounded-xl px-2.5 py-2 text-[11px] font-bold border cursor-pointer transition ${
                                    active
                                      ? 'bg-[#2563EB]/20 border-[#3B82F6] text-white'
                                      : 'bg-[#090B10] border-white/10 text-slate-300 hover:bg-white/5'
                                  }`}
                                >
                                  {st.labelAr}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Color Picker + HEX */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-300">اللون الرئيسي</span>
                            <input
                              type="text"
                              value={draftHexInput}
                              onChange={(e) => handleHexChange(e.target.value)}
                              dir="ltr"
                              maxLength={7}
                              className="w-24 rounded-lg bg-[#090B10] border border-white/15 px-2.5 py-1 text-xs font-mono text-white text-center outline-none focus:border-[#3B82F6]"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {SHORTCUT_COLOR_PALETTE.map((hex) => (
                              <button
                                key={hex}
                                type="button"
                                onClick={() => {
                                  setDraftColor(hex);
                                  setDraftHexInput(hex);
                                }}
                                className={`w-8 h-8 rounded-full border-2 cursor-pointer transition ${
                                  draftColor.toUpperCase() === hex.toUpperCase()
                                    ? 'border-white scale-110'
                                    : 'border-white/15'
                                }`}
                                style={{ backgroundColor: hex }}
                                aria-label={hex}
                              />
                            ))}
                            <input
                              type="color"
                              value={draftColor}
                              onChange={(e) => {
                                setDraftColor(e.target.value.toUpperCase());
                                setDraftHexInput(e.target.value.toUpperCase());
                              }}
                              className="w-8 h-8 rounded-full bg-transparent cursor-pointer border-0"
                              title="لون مخصص"
                            />
                          </div>
                        </div>

                        {/* Sliders: Artwork Scale & Opacity */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-slate-300">حجم الشعار</span>
                              <span className="text-[#38BDF8] font-bold tabular-nums">
                                {Math.round(draftScale * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.55}
                              max={1.3}
                              step={0.05}
                              value={draftScale}
                              onChange={(e) => setDraftScale(Number(e.target.value))}
                              className="w-full accent-[#2563EB]"
                            />
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-slate-300">الشفافية</span>
                              <span className="text-[#38BDF8] font-bold tabular-nums">
                                {Math.round(draftOpacity * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0.25}
                              max={1}
                              step={0.05}
                              value={draftOpacity}
                              onChange={(e) => setDraftOpacity(Number(e.target.value))}
                              className="w-full accent-[#2563EB]"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {activeTab === 'filters' && (
                      <div className="space-y-4">
                        <div>
                          <h2 className="font-black text-sm text-white">الفلاتر والتأثيرات اللونية</h2>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            تُدمج الفلاتر تلقائياً داخل الصورة عند الحفظ أو التنزيل بصيغة PNG
                          </p>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {ICON_FILTERS.map((f) => {
                            const active = draftFilter === f.id;
                            return (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => setDraftFilter(f.id)}
                                className={`rounded-2xl p-3 flex flex-col items-center gap-2 border cursor-pointer transition ${
                                  active
                                    ? 'bg-[#1A2438] border-[#3B82F6]'
                                    : 'bg-[#090B10] border-white/10 hover:bg-white/5'
                                }`}
                              >
                                <div style={{ filter: f.css }}>
                                  <ShortcutStyledCircleAvatar
                                    iconColor={draftColor}
                                    iconSymbol={draftSymbol}
                                    iconStyle={draftStyle}
                                    iconShape={draftShape}
                                    customIconUri={rawPhotoUri}
                                    size={44}
                                  />
                                </div>
                                <span className="text-[11px] font-bold text-white">{f.labelAr}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Honest Platform Note */}
            <section className="rounded-2xl bg-[#131620] border border-white/10 p-4 text-xs text-slate-400 leading-relaxed">
              تظهر الأيقونات الجديدة فوراً على اختصارات الشاشة الرئيسية والشريط السريع داخل التطبيق. ملاحظة: أنظمة المتصفح لا تسمح بتغيير أيقونات التطبيقات الأصلية على مشغّل أندرويد خارج التطبيق مباشرةً.
            </section>
          </>
        )}
      </main>

      {/* Copy Icon To Another App Modal */}
      {showBorrowModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowBorrowModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-[#131620] border border-white/15 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base text-white">اختر التطبيق المستهدف</h3>
              <button
                type="button"
                onClick={() => setShowBorrowModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto space-y-2">
              {shortcuts.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleCopyIconToAnotherShortcut(s)}
                  className="w-full rounded-2xl bg-[#090B10] hover:bg-white/5 border border-white/10 p-3 flex items-center gap-3 text-start cursor-pointer"
                >
                  <ShortcutStyledCircleAvatar
                    iconColor={s.iconColor}
                    iconSymbol={s.iconSymbol}
                    iconStyle={s.iconStyle}
                    iconShape={s.iconShape}
                    customIconUri={s.customIconUri}
                    size={36}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-white truncate">
                      {s.customLabel || s.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {s.packageName || s.externalUrl || 'اختصار'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
