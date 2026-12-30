import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Copy,
  ExternalLink,
  Globe,
  Headphones,
  Layers,
  Maximize2,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import { useApp } from '../store/AppContext';
import { AppShortcut } from '../types/models';
import {
  appConverterStore,
  ConvertedAppConfig,
  useAppConverter,
} from '../utils/appConverterStore';
import { formatNumerals } from '../utils/numeralFormatter';

interface PopularPreset {
  id: string;
  name: string;
  url: string;
  color: string;
  symbol: string;
  packageName: string;
}

const CONVERTER_PRESETS: PopularPreset[] = [
  {
    id: 'preset_youtube',
    name: 'يوتيوب',
    url: 'https://m.youtube.com',
    color: '#EF4444',
    symbol: 'YouTube',
    packageName: 'com.google.android.youtube',
  },
  {
    id: 'preset_facebook',
    name: 'فيسبوك',
    url: 'https://m.facebook.com',
    color: '#1877F2',
    symbol: 'Facebook',
    packageName: 'com.facebook.katana',
  },
  {
    id: 'preset_whatsapp',
    name: 'واتساب',
    url: 'https://web.whatsapp.com',
    color: '#22C55E',
    symbol: 'WhatsApp',
    packageName: 'com.whatsapp',
  },
  {
    id: 'preset_telegram',
    name: 'تيليجرام',
    url: 'https://web.telegram.org',
    color: '#0EA5E9',
    symbol: 'Telegram',
    packageName: 'org.telegram.messenger',
  },
  {
    id: 'preset_tiktok',
    name: 'تيك توك',
    url: 'https://www.tiktok.com',
    color: '#EC4899',
    symbol: 'TikTok',
    packageName: 'com.zhiliaoapp.musically',
  },
  {
    id: 'preset_instagram',
    name: 'إنستغرام',
    url: 'https://www.instagram.com',
    color: '#E1306C',
    symbol: 'Instagram',
    packageName: 'com.instagram.android',
  },
  {
    id: 'preset_snapchat',
    name: 'سناب شات',
    url: 'https://web.snapchat.com',
    color: '#EAB308',
    symbol: 'Snapchat',
    packageName: 'com.snapchat.android',
  },
  {
    id: 'preset_x',
    name: 'إكس',
    url: 'https://x.com',
    color: '#64748B',
    symbol: 'X',
    packageName: 'com.twitter.android',
  },
];

const COLOR_CHOICES = ['#8B5CF6', '#2563EB', '#22C55E', '#EF4444', '#0EA5E9', '#EC4899', '#F59E0B', '#14B8A6'];

function normalizeUrl(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  return `https://${s}`;
}

function isValidHttpUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return (u.protocol === 'http:' || u.protocol === 'https:') && Boolean(u.hostname);
  } catch {
    return false;
  }
}

export const AppConverterScreen: React.FC = () => {
  const {
    shortcuts,
    addShortcut,
    deleteShortcut,
    navigateBack,
    navigateTo,
    showToast,
    useArabicNumerals,
  } = useApp();
  const { items } = useAppConverter();
  const fmt = (v: string | number) => formatNumerals(v, useArabicNumerals);

  const [nameInput, setNameInput] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [colorInput, setColorInput] = useState(COLOR_CHOICES[0]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [pendingOverlayItem, setPendingOverlayItem] = useState<ConvertedAppConfig | null>(null);
  const [pendingDualItem, setPendingDualItem] = useState<ConvertedAppConfig | null>(null);
  const [pendingDualLabel, setPendingDualLabel] = useState('');
  const [showSystemGuide, setShowSystemGuide] = useState(false);

  const importableShortcuts = useMemo(
    () =>
      shortcuts.filter(
        (s) =>
          !s.isDualApp &&
          Boolean(s.externalUrl && /^https?:\/\//i.test(s.externalUrl)) &&
          !items.some((item) => item.shortcutId === s.id)
      ),
    [shortcuts, items]
  );

  const activeStats = useMemo(() => {
    return {
      background: items.filter((x) => x.backgroundEnabled).length,
      popup: items.filter((x) => x.popupEnabled).length,
      overlay: items.filter((x) => x.overlayEnabled).length,
      dual: items.filter((x) => x.dualEnabled).length,
    };
  }, [items]);

  const createDualShortcutFor = (item: {
    name: string;
    url: string;
    color: string;
    dualLabel: string;
    symbol?: string;
    packageName?: string;
  }): string => {
    const id = `dual_${crypto.randomUUID()}`;
    const shortcut: AppShortcut = {
      id,
      name: item.name,
      customLabel: item.dualLabel,
      packageName: item.packageName || `dual.app.${id.slice(-6)}`,
      externalUrl: item.url,
      iconShape: 'SQUIRCLE',
      iconColor: item.color,
      iconSymbol: item.symbol || 'Globe',
      iconStyle: 'NEON',
      shortcutType: 'WEBSITE',
      isDualApp: true,
      dualLabel: item.dualLabel,
      isHidden: false,
      isActive: true,
      layerIndex: shortcuts.length + 1,
      sortOrder: shortcuts.length,
    };
    addShortcut(shortcut);
    return id;
  };

  const handleAddPreset = (preset: PopularPreset) => {
    const existing = items.find((x) => x.url === preset.url);
    if (existing) {
      appConverterStore.openPopup({
        id: existing.id,
        name: existing.name,
        url: existing.url,
        color: existing.color,
      });
      return;
    }

    const config: ConvertedAppConfig = {
      id: `conv_${crypto.randomUUID()}`,
      name: preset.name,
      url: preset.url,
      color: preset.color,
      shortcutId: null,
      dualShortcutId: null,
      dualLabel: `${preset.name} 2`,
      backgroundEnabled: true,
      popupEnabled: true,
      overlayEnabled: true,
      dualEnabled: false,
      updatedAt: Date.now(),
    };
    appConverterStore.upsertItem(config);
    showToast(`تمت إضافة «${preset.name}» إلى محوّل التطبيقات`);
  };

  const handleImportShortcut = (shortcut: AppShortcut) => {
    const config: ConvertedAppConfig = {
      id: `conv_${crypto.randomUUID()}`,
      name: shortcut.customLabel || shortcut.name,
      url: shortcut.externalUrl,
      color: shortcut.iconColor || '#8B5CF6',
      shortcutId: shortcut.id,
      dualShortcutId: null,
      dualLabel: `${shortcut.customLabel || shortcut.name} 2`,
      backgroundEnabled: true,
      popupEnabled: true,
      overlayEnabled: false,
      dualEnabled: false,
      updatedAt: Date.now(),
    };
    appConverterStore.upsertItem(config);
    showToast(`تم استيراد «${config.name}» بنجاح`);
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = nameInput.trim();
    const normalized = normalizeUrl(urlInput);
    if (!cleanedName) {
      showToast('أدخل اسم التطبيق أو الموقع أولاً');
      return;
    }
    if (!isValidHttpUrl(normalized)) {
      showToast('أدخل رابطاً صحيحاً مثل https://example.com');
      return;
    }
    const config: ConvertedAppConfig = {
      id: `conv_${crypto.randomUUID()}`,
      name: cleanedName,
      url: normalized,
      color: colorInput,
      shortcutId: null,
      dualShortcutId: null,
      dualLabel: `${cleanedName} 2`,
      backgroundEnabled: true,
      popupEnabled: true,
      overlayEnabled: true,
      dualEnabled: false,
      updatedAt: Date.now(),
    };
    appConverterStore.upsertItem(config);
    setNameInput('');
    setUrlInput('');
    setShowAddForm(false);
    showToast(`تم تحويل «${cleanedName}» وإضافته`);
  };

  const toggleMode = (
    item: ConvertedAppConfig,
    mode: 'backgroundEnabled' | 'popupEnabled' | 'overlayEnabled' | 'dualEnabled'
  ) => {
    const nextVal = !item[mode];
    if (mode === 'dualEnabled') {
      if (nextVal) {
        setPendingDualItem(item);
        setPendingDualLabel(item.dualLabel || `${item.name} 2`);
      } else {
        if (item.dualShortcutId) {
          deleteShortcut(item.dualShortcutId);
        }
        appConverterStore.updateItem(item.id, {
          dualEnabled: false,
          dualShortcutId: null,
        });
        showToast(`تم تعطيل وإزالة النسخة المزدوجة لـ «${item.name}»`);
      }
      return;
    }

    if (mode === 'overlayEnabled') {
      if (nextVal) {
        setPendingOverlayItem(item);
      } else {
        appConverterStore.updateItem(item.id, { overlayEnabled: false });
        appConverterStore.closePopup();
        showToast(`تم إيقاف الظهور فوق التطبيقات لـ «${item.name}»`);
      }
      return;
    }

    appConverterStore.updateItem(item.id, { [mode]: nextVal });
    const modeNames: Record<string, string> = {
      backgroundEnabled: 'التشغيل في الخلفية',
      popupEnabled: 'التصغير السريع',
    };
    showToast(`${nextVal ? 'تم تفعيل' : 'تم إيقاف'} ${modeNames[mode]} لـ «${item.name}»`);
  };

  const confirmOverlayPermission = async () => {
    const item = pendingOverlayItem;
    if (!item) return;
    setPendingOverlayItem(null);

    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // ignore if unsupported in iframe
      }
    }

    appConverterStore.updateItem(item.id, { overlayEnabled: true, popupEnabled: true });
    appConverterStore.openPopup({
      id: item.id,
      name: item.name,
      url: item.url,
      color: item.color,
    });
    showToast(`تم منح إذن الظهور فوق الشاشة — اسحب نافذة «${item.name}» لتحريكها بحرية`);
  };

  const confirmDualClonePermission = () => {
    const item = pendingDualItem;
    if (!item) return;
    const finalLabel = pendingDualLabel.trim() || `${item.name} 2`;
    setPendingDualItem(null);

    const matchedPreset = CONVERTER_PRESETS.find((p) => p.url === item.url);
    const dualId =
      item.dualShortcutId && shortcuts.some((s) => s.id === item.dualShortcutId)
        ? item.dualShortcutId
        : createDualShortcutFor({
            name: item.name,
            url: item.url,
            color: item.color,
            dualLabel: finalLabel,
            symbol: matchedPreset?.symbol,
            packageName: matchedPreset?.packageName,
          });
    appConverterStore.updateItem(item.id, {
      dualEnabled: true,
      dualLabel: finalLabel,
      dualShortcutId: dualId,
    });
    showToast(`تم أخذ الإذن وإنشاء نسخة مزدوجة باسم «${finalLabel}»`);
  };

  const handleRemove = (item: ConvertedAppConfig) => {
    if (item.dualShortcutId) {
      deleteShortcut(item.dualShortcutId);
    }
    appConverterStore.removeItem(item.id);
    showToast(`تم حذف «${item.name}» من المحوّل`);
  };

  return (
    <div dir="rtl" className="min-h-screen w-full bg-[#090B14] text-white flex flex-col">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#0C0F1C]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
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
              <h1 className="text-base sm:text-lg font-black text-white truncate">
                محوّل التطبيقات والنسخ المزدوجة
              </h1>
              <p className="text-[11px] text-slate-400 truncate">
                الخلفية · فوق التطبيقات (مثل يوتيوب) · نسخ مزدوجة
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="h-10 px-3.5 rounded-full bg-violet-600 hover:bg-violet-500 text-xs font-black text-white flex items-center gap-1.5 shrink-0 cursor-pointer transition"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة رابط</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-5 space-y-5 pb-16">
        {/* Summary Stats */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: 'في الخلفية', value: activeStats.background, icon: Headphones, color: '#22C55E' },
            { label: 'نوافذ منبثقة', value: activeStats.popup, icon: Maximize2, color: '#8B5CF6' },
            { label: 'فوق التطبيقات', value: activeStats.overlay, icon: Layers, color: '#38BDF8' },
            { label: 'نسخ مزدوجة', value: activeStats.dual, icon: Copy, color: '#F59E0B' },
          ].map((stat) => {
            const IconComp = stat.icon;
            return (
              <div
                key={stat.label}
                className="rounded-2xl bg-[#121626] border border-white/10 p-3 flex items-center gap-2.5"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${stat.color}22`, color: stat.color }}
                >
                  <IconComp className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-lg font-black leading-none text-white">{fmt(stat.value)}</div>
                  <div className="text-[11px] text-slate-400 truncate mt-1">{stat.label}</div>
                </div>
              </div>
            );
          })}
        </section>

        {/* Honest Capability Note */}
        <section className="rounded-2xl bg-[#131829] border border-violet-400/25 p-3.5 flex items-start justify-between gap-3">
          <div className="text-xs text-slate-300 leading-relaxed">
            عند تفعيل <strong className="text-sky-300">الظهور فوق التطبيقات</strong> أو <strong className="text-amber-300">تطبيق مزدوج</strong> سيطلب منك التطبيق الإذن أولاً قبل التشغيل أو النسخ، مع نافذة عائمة قابلة للتحريك مثل يوتيوب.
          </div>
          <button
            type="button"
            onClick={() => setShowSystemGuide(true)}
            className="shrink-0 h-9 px-3 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-[11px] font-bold text-sky-200 flex items-center gap-1.5 cursor-pointer transition"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>الأذونات</span>
          </button>
        </section>

        {/* Custom App / URL Add Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddCustom}
            className="rounded-2xl bg-[#151A2C] border border-violet-400/30 p-4 space-y-3"
          >
            <div className="text-sm font-black text-white">تحويل موقع أو تطبيق مخصص</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="اسم التطبيق أو الموقع (مثال: يوتيوب)"
                className="h-11 rounded-xl bg-[#0B0E18] border border-white/15 px-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-400"
              />
              <input
                type="text"
                dir="ltr"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com"
                className="h-11 rounded-xl bg-[#0B0E18] border border-white/15 px-3 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-violet-400 text-left"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {COLOR_CHOICES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColorInput(c)}
                    className={`w-6 h-6 rounded-full cursor-pointer transition ${
                      colorInput === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#151A2C]' : 'opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c }}
                    aria-label="اختيار لون"
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="h-9 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-300 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-black text-white cursor-pointer"
                >
                  حفظ وتحويل
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Quick Popular Presets */}
        <section className="space-y-2.5">
          <h2 className="text-sm font-black text-white px-0.5">إضافة سريعة للتطبيقات الشائعة</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {CONVERTER_PRESETS.map((preset) => {
              const alreadyAdded = items.some((x) => x.url === preset.url);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleAddPreset(preset)}
                  className={`h-11 px-3 rounded-xl border flex items-center justify-between gap-2 text-xs font-bold cursor-pointer transition ${
                    alreadyAdded
                      ? 'bg-white/10 border-emerald-400/35 text-emerald-200'
                      : 'bg-[#121626] hover:bg-[#1A2036] border-white/10 text-white'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: preset.color }}
                    />
                    <span className="truncate">{preset.name}</span>
                  </span>
                  <span className="text-[10px] shrink-0 opacity-80">
                    {alreadyAdded ? 'فتح' : '+ إضافة'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Import from Existing Shortcuts */}
        {importableShortcuts.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-sm font-black text-white px-0.5">استيراد من اختصاراتك</h2>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {importableShortcuts.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleImportShortcut(s)}
                  className="shrink-0 h-9 px-3 rounded-xl bg-[#121626] hover:bg-[#1B223B] border border-white/10 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Globe className="w-3.5 h-3.5 text-sky-400" />
                  <span>{s.customLabel || s.name}</span>
                  <Plus className="w-3.5 h-3.5 text-violet-300" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Converted Apps List */}
        <section className="space-y-3">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-sm font-black text-white">
              التطبيقات المحوّلة ({fmt(items.length)})
            </h2>
            {items.length > 0 && (
              <button
                type="button"
                onClick={() => navigateTo({ name: 'ShortcutsStudio' })}
                className="text-xs font-bold text-amber-300 hover:text-amber-200 cursor-pointer"
              >
                عرض الاختصارات والنسخ المزدوجة
              </button>
            )}
          </div>

          {items.length === 0 ? (
            <div className="rounded-3xl bg-[#121626] border border-white/10 p-8 text-center space-y-2">
              <Copy className="w-8 h-8 text-slate-500 mx-auto" />
              <div className="text-sm font-black text-slate-200">لا توجد تطبيقات محوّلة بعد</div>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                اضغط على أي تطبيق شائع أعلاه أو أضف رابطاً مخصصاً لتفعيل الخلفية والنوافذ المنبثقة والإظهار فوق التطبيقات والنسخة المزدوجة.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl bg-[#121626] border border-white/10 p-4 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-black text-base shrink-0 shadow-lg"
                        style={{ backgroundColor: item.color }}
                      >
                        {item.name.slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-black text-white truncate">{item.name}</h3>
                          {item.dualEnabled && (
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-black shrink-0">
                              نسخة مزدوجة: {item.dualLabel}
                            </span>
                          )}
                        </div>
                        <p dir="ltr" className="text-[11px] text-slate-400 truncate text-left mt-0.5">
                          {item.url}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemove(item)}
                      className="w-8 h-8 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 flex items-center justify-center shrink-0 cursor-pointer transition"
                      aria-label={`حذف ${item.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* 4 Mode Toggles */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      {
                        key: 'backgroundEnabled' as const,
                        label: 'تشغيل في الخلفية',
                        icon: Headphones,
                        activeColor: 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200',
                      },
                      {
                        key: 'popupEnabled' as const,
                        label: 'نوافذ منبثقة',
                        icon: Maximize2,
                        activeColor: 'bg-violet-500/20 border-violet-400/45 text-violet-200',
                      },
                      {
                        key: 'overlayEnabled' as const,
                        label: 'فوق التطبيقات',
                        icon: Layers,
                        activeColor: 'bg-sky-500/20 border-sky-400/45 text-sky-200',
                      },
                      {
                        key: 'dualEnabled' as const,
                        label: 'تطبيق مزدوج',
                        icon: Copy,
                        activeColor: 'bg-amber-500/20 border-amber-400/45 text-amber-200',
                      },
                    ].map((mode) => {
                      const IconComp = mode.icon;
                      const active = item[mode.key];
                      return (
                        <button
                          key={mode.key}
                          type="button"
                          onClick={() => toggleMode(item, mode.key)}
                          className={`rounded-xl border px-2.5 py-2.5 text-start flex flex-col gap-1.5 cursor-pointer transition ${
                            active
                              ? mode.activeColor
                              : 'bg-white/4 border-white/10 text-slate-400 hover:bg-white/8'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <IconComp className="w-4 h-4 shrink-0" />
                            <span
                              className={`w-2 h-2 rounded-full ${
                                active ? 'bg-current' : 'bg-slate-600'
                              }`}
                            />
                          </div>
                          <span className="text-[11px] font-bold leading-tight">{mode.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick Launch Actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (!item.overlayEnabled) {
                          setPendingOverlayItem(item);
                          return;
                        }
                        appConverterStore.openPopup({
                          id: item.id,
                          name: item.name,
                          url: item.url,
                          color: item.color,
                        });
                      }}
                      className="flex-1 min-w-[150px] h-10 rounded-xl bg-sky-600 hover:bg-sky-500 text-xs font-black text-white flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>تشغيل عائم فوق الشاشة</span>
                    </button>

                    {item.dualEnabled && (
                      <button
                        type="button"
                        onClick={() => {
                          appConverterStore.openPopup({
                            id: `${item.id}_dual`,
                            name: item.dualLabel,
                            url: item.url,
                            color: '#D97706',
                          });
                        }}
                        className="flex-1 min-w-[140px] h-10 rounded-xl bg-amber-600 hover:bg-amber-500 text-xs font-black text-white flex items-center justify-center gap-1.5 cursor-pointer transition"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>فتح النسخة المزدوجة</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        navigateTo({
                          name: 'InAppBrowser',
                          initialUrl: item.url,
                          title: item.name,
                        })
                      }
                      className="h-10 px-3.5 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>المتصفح</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Permission Modal: Display Over Other Apps (Movable YouTube-style overlay) */}
      {pendingOverlayItem && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[98] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPendingOverlayItem(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#141826] border border-sky-400/35 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">إذن الظهور فوق التطبيقات الأخرى</h3>
                  <p className="text-[11px] text-sky-300">{pendingOverlayItem.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingOverlayItem(null)}
                className="w-8 h-8 rounded-full hover:bg-white/10 text-slate-400 flex items-center justify-center cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              هل تسمح للتطبيق بإظهار <strong className="text-white">«{pendingOverlayItem.name}»</strong> كنافذة عائمة قابلة للتحريك وتغيير الحجم فوق جميع الشاشات مثل يوتيوب؟
            </p>

            <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-3 text-[11px] text-slate-400 leading-relaxed space-y-1">
              <div className="font-bold text-slate-200 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5 text-sky-400" />
                <span>لظهوره خارج المتصفح على أندرويد:</span>
              </div>
              <div>إعدادات الهاتف ← التطبيقات ← اختر المتصفح ← فعّل «الظهور فوق التطبيقات الأخرى».</div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPendingOverlayItem(null)}
                className="h-11 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-bold text-slate-300 cursor-pointer"
              >
                رفض
              </button>
              <button
                type="button"
                onClick={() => void confirmOverlayPermission()}
                className="h-11 rounded-xl bg-sky-500 hover:bg-sky-400 text-[#041B29] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>سماح وتشغيل</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Permission Modal: Dual App Clone */}
      {pendingDualItem && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[98] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPendingDualItem(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#141826] border border-amber-400/35 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0">
                  <Copy className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">إذن نسخ التطبيق (تطبيق مزدوج)</h3>
                  <p className="text-[11px] text-amber-300">{pendingDualItem.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingDualItem(null)}
                className="w-8 h-8 rounded-full hover:bg-white/10 text-slate-400 flex items-center justify-center cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              هل تسمح بإنشاء نسخة مزدوجة مستقلة من <strong className="text-white">«{pendingDualItem.name}»</strong> وإضافتها إلى اختصاراتك؟
            </p>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-300">اسم النسخة المزدوجة</label>
              <input
                type="text"
                value={pendingDualLabel}
                onChange={(e) => setPendingDualLabel(e.target.value)}
                className="w-full h-11 rounded-xl bg-[#0D101B] border border-white/15 focus:border-amber-400 px-3 text-sm text-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPendingDualItem(null)}
                className="h-11 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-bold text-slate-300 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmDualClonePermission}
                className="h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1F1400] text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>سماح ونسخ</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* System Permissions Guide Modal */}
      {showSystemGuide && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[98] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowSystemGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#141826] border border-white/15 p-5 shadow-2xl space-y-3.5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-white">أذونات أندرويد المطلوبة</h3>
              <button
                type="button"
                onClick={() => setShowSystemGuide(false)}
                className="w-8 h-8 rounded-full hover:bg-white/10 text-slate-400 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="list-decimal list-inside text-xs text-slate-300 space-y-2 leading-relaxed">
              <li><strong>الظهور فوق التطبيقات الأخرى:</strong> إعدادات أندرويد ← التطبيقات ← اختر المتصفح ← فعّل «الظهور فوق التطبيقات الأخرى» وصورة داخل صورة.</li>
              <li><strong>التطبيقات المزدوجة:</strong> داخل التطبيق تُنشأ نسخة اختصار مستقلة فوراً، ولنسخ تطبيقات النظام الأصلية استخدم خيار «التطبيقات المزدوجة» في إعدادات الهاتف.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowSystemGuide(false)}
              className="w-full h-10 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
