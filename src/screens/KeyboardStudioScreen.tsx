import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  ClipboardCopy,
  Delete,
  Globe,
  Image as ImageIcon,
  Keyboard,
  Palette,
  RotateCcw,
  Save,
  Smile,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import { useApp } from '../store/AppContext';

export const KEYBOARD_STUDIO_STORAGE_KEY = 'themat_keyboard_studio_v1';

type KeyShape = 'ROUNDED' | 'PILL' | 'SHARP' | 'CIRCLE';
type KeyStyle = 'FLAT' | 'OUTLINE' | 'RAISED_3D' | 'NEON';
type SoundStyle = 'OFF' | 'CLICK' | 'SOFT_POP' | 'MECHANICAL';
type LayoutLang = 'AR' | 'EN' | 'SYM' | 'EMOJI';

interface KeyboardTheme {
  id: string;
  nameAr: string;
  bg: string;
  keyBg: string;
  keySpecialBg: string;
  keyText: string;
  accent: string;
  border: string;
  keyStyle: KeyStyle;
}

const KEYBOARD_THEMES: KeyboardTheme[] = [
  {
    id: 'dark_classic',
    nameAr: 'داكن كلاسيك',
    bg: '#111318',
    keyBg: '#232630',
    keySpecialBg: '#191C24',
    keyText: '#FFFFFF',
    accent: '#2563EB',
    border: 'rgba(255,255,255,0.08)',
    keyStyle: 'RAISED_3D',
  },
  {
    id: 'liquid_glass',
    nameAr: 'زجاج سائل',
    bg: 'linear-gradient(135deg,#0C4A6E,#1E3A8A,#312E81)',
    keyBg: 'rgba(255,255,255,0.18)',
    keySpecialBg: 'rgba(255,255,255,0.1)',
    keyText: '#FFFFFF',
    accent: '#38BDF8',
    border: 'rgba(255,255,255,0.32)',
    keyStyle: 'OUTLINE',
  },
  {
    id: 'neon_cyber',
    nameAr: 'نيون سيبراني',
    bg: 'linear-gradient(160deg,#090418,#0F172A,#082F49)',
    keyBg: '#0F172A',
    keySpecialBg: '#1E1B4B',
    keyText: '#22D3EE',
    accent: '#22D3EE',
    border: 'rgba(34,211,238,0.65)',
    keyStyle: 'NEON',
  },
  {
    id: 'cute_pink',
    nameAr: 'وردي لطيف',
    bg: 'linear-gradient(160deg,#FCE7F3,#FBCFE8,#F9A8D4)',
    keyBg: 'rgba(255,255,255,0.88)',
    keySpecialBg: 'rgba(244,114,182,0.38)',
    keyText: '#831843',
    accent: '#EC4899',
    border: 'rgba(244,114,182,0.45)',
    keyStyle: 'RAISED_3D',
  },
  {
    id: 'cool_metal',
    nameAr: 'معدني مصقول',
    bg: 'linear-gradient(160deg,#1E293B,#0F172A,#334155)',
    keyBg: 'linear-gradient(180deg,#475569,#334155)',
    keySpecialBg: '#1E293B',
    keyText: '#F1F5F9',
    accent: '#94A3B8',
    border: 'rgba(226,232,240,0.25)',
    keyStyle: 'RAISED_3D',
  },
  {
    id: 'emerald',
    nameAr: 'زمردي أنيق',
    bg: 'linear-gradient(160deg,#022C22,#064E3B,#090D16)',
    keyBg: 'rgba(16,185,129,0.18)',
    keySpecialBg: 'rgba(6,78,59,0.9)',
    keyText: '#ECFDF5',
    accent: '#10B981',
    border: 'rgba(52,211,153,0.4)',
    keyStyle: 'OUTLINE',
  },
  {
    id: 'golden_dark',
    nameAr: 'ذهبي فاخر',
    bg: 'linear-gradient(160deg,#0C0A09,#1C1917,#451A03)',
    keyBg: '#292524',
    keySpecialBg: '#1C1917',
    keyText: '#FDE68A',
    accent: '#F59E0B',
    border: 'rgba(251,191,36,0.42)',
    keyStyle: 'OUTLINE',
  },
  {
    id: 'purple_glow',
    nameAr: 'بنفسجي متوهج',
    bg: 'linear-gradient(160deg,#1E1B4B,#4C1D95,#2E1065)',
    keyBg: 'rgba(192,132,252,0.18)',
    keySpecialBg: 'rgba(88,28,135,0.65)',
    keyText: '#FAF5FF',
    accent: '#C084FC',
    border: 'rgba(192,132,252,0.5)',
    keyStyle: 'NEON',
  },
  {
    id: 'minimal_white',
    nameAr: 'أبيض نقي',
    bg: '#E2E8F0',
    keyBg: '#FFFFFF',
    keySpecialBg: '#CBD5E1',
    keyText: '#0F172A',
    accent: '#2563EB',
    border: 'rgba(15,23,42,0.12)',
    keyStyle: 'RAISED_3D',
  },
  {
    id: 'ocean_blue',
    nameAr: 'أزرق المحيط',
    bg: 'linear-gradient(160deg,#0369A1,#0284C7,#0891B2)',
    keyBg: 'rgba(255,255,255,0.22)',
    keySpecialBg: 'rgba(12,74,110,0.45)',
    keyText: '#FFFFFF',
    accent: '#38BDF8',
    border: 'rgba(255,255,255,0.35)',
    keyStyle: 'FLAT',
  },
  {
    id: 'sunset_gradient',
    nameAr: 'غروب دافئ',
    bg: 'linear-gradient(160deg,#7F1D1D,#9A3412,#7C2D12)',
    keyBg: 'rgba(255,255,255,0.16)',
    keySpecialBg: 'rgba(0,0,0,0.3)',
    keyText: '#FFF7ED',
    accent: '#FB923C',
    border: 'rgba(253,186,116,0.35)',
    keyStyle: 'OUTLINE',
  },
  {
    id: 'retro_mono',
    nameAr: 'ريترو أحادي',
    bg: '#18181B',
    keyBg: '#27272A',
    keySpecialBg: '#09090B',
    keyText: '#4ADE80',
    accent: '#4ADE80',
    border: 'rgba(74,222,128,0.32)',
    keyStyle: 'OUTLINE',
  },
];

interface KeyboardConfig {
  themeId: string;
  keyShape: KeyShape;
  keyStyle: KeyStyle;
  soundStyle: SoundStyle;
  hapticEnabled: boolean;
  showNumberRow: boolean;
  showEmojiBar: boolean;
  fontSizePx: number;
  keyHeightPx: number;
  customBgUri: string | null;
  bgDim: number;
  snippets: string[];
}

const DEFAULT_KB_CONFIG: KeyboardConfig = {
  themeId: 'dark_classic',
  keyShape: 'ROUNDED',
  keyStyle: 'RAISED_3D',
  soundStyle: 'SOFT_POP',
  hapticEnabled: true,
  showNumberRow: true,
  showEmojiBar: true,
  fontSizePx: 15,
  keyHeightPx: 42,
  customBgUri: null,
  bgDim: 0.35,
  snippets: ['السلام عليكم ورحمة الله وبركاته', 'شكراً جزيلاً على تواصلك'],
};

function loadKbConfig(): KeyboardConfig {
  try {
    const raw = localStorage.getItem(KEYBOARD_STUDIO_STORAGE_KEY);
    if (!raw) return DEFAULT_KB_CONFIG;
    const parsed = JSON.parse(raw) as Partial<KeyboardConfig>;
    return {
      ...DEFAULT_KB_CONFIG,
      ...parsed,
      snippets: Array.isArray(parsed.snippets) ? parsed.snippets : DEFAULT_KB_CONFIG.snippets,
    };
  } catch {
    return DEFAULT_KB_CONFIG;
  }
}

function saveKbConfig(cfg: KeyboardConfig) {
  try {
    localStorage.setItem(KEYBOARD_STUDIO_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

let sharedAudioCtx: AudioContext | null = null;
function playKeySound(style: SoundStyle) {
  if (style === 'OFF') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    const ctx = sharedAudioCtx;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    if (style === 'MECHANICAL') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.045);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
    } else if (style === 'CLICK') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.025);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.032);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    }
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  } catch {
    // ignore audio errors
  }
}

const AR_ROWS = [
  ['ض', 'ص', 'ث', 'ق', 'ف', 'غ', 'ع', 'ه', 'خ', 'ح', 'ج', 'د'],
  ['ش', 'س', 'ي', 'ب', 'ل', 'ا', 'ت', 'ن', 'م', 'ك', 'ط'],
  ['ئ', 'ء', 'ؤ', 'ر', 'لا', 'ى', 'ة', 'و', 'ز', 'ظ'],
];

const EN_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
];

const SYM_ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['@', '#', '$', '%', '&', '*', '-', '+', '(', ')'],
  ['!', '"', "'", ':', ';', '/', '?', '،', '؛', '.'],
];

const QUICK_EMOJIS = ['😀', '😂', '❤️', '🔥', '👍', '🤲', '🌙', '⭐', '🎉', '✨', '😎', '🙏'];

const EMOJI_GRID = [
  '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂',
  '🙂', '😉', '😊', '😍', '😘', '😎', '🤩', '🥳',
  '🤔', '🤗', '😴', '😭', '😡', '🤯', '👍', '👎',
  '👏', '🙌', '🤝', '🙏', '🤲', '💪', '❤️', '💙',
  '💚', '💛', '💜', '🖤', '🔥', '⭐', '✨', '💫',
  '🌙', '☀️', '🌹', '🎉', '🎁', '✅', '🚀', '📱',
];

const NUM_ROW = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

function keyShapeClass(shape: KeyShape): string {
  switch (shape) {
    case 'PILL':
      return 'rounded-full';
    case 'SHARP':
      return 'rounded-sm';
    case 'CIRCLE':
      return 'rounded-2xl';
    case 'ROUNDED':
    default:
      return 'rounded-lg';
  }
}

export const KeyboardStudioScreen: React.FC = () => {
  const { appLanguage, navigateBack, showToast } = useApp();
  const isEn = appLanguage === 'en';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [config, setConfig] = useState<KeyboardConfig>(() => loadKbConfig());
  const [activeTab, setActiveTab] = useState<'themes' | 'style' | 'sound'>('themes');
  const [layoutLang, setLayoutLang] = useState<LayoutLang>('AR');
  const [caps, setCaps] = useState(false);
  const [text, setText] = useState('');

  const theme = useMemo(
    () => KEYBOARD_THEMES.find((t) => t.id === config.themeId) ?? KEYBOARD_THEMES[0],
    [config.themeId]
  );

  const updateConfig = (partial: Partial<KeyboardConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...partial };
      saveKbConfig(next);
      return next;
    });
  };

  const triggerFeedback = () => {
    playKeySound(config.soundStyle);
    if (config.hapticEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(10);
      } catch {
        // ignore vibrate errors
      }
    }
  };

  const handleKeyPress = (val: string) => {
    triggerFeedback();
    if (val === 'BACKSPACE') {
      setText((prev) => Array.from(prev).slice(0, -1).join(''));
      return;
    }
    if (val === 'ENTER') {
      setText((prev) => `${prev}\n`);
      return;
    }
    if (val === 'SPACE') {
      setText((prev) => `${prev} `);
      return;
    }
    setText((prev) => prev + val);
    if (caps && layoutLang === 'EN') setCaps(false);
  };

  const handleCopyText = async () => {
    if (!text.trim()) {
      showToast('اكتب نصاً أولاً لنسخه');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast('تم نسخ النص إلى الحافظة');
    } catch {
      showToast('تعذر النسخ التلقائي — حدّد النص وانسخه يدوياً');
    }
  };

  const handleSaveSnippet = () => {
    const trimmed = text.trim();
    if (!trimmed) {
      showToast('اكتب عبارة لحفظها في الاختصارات');
      return;
    }
    const next = [trimmed, ...config.snippets.filter((s) => s !== trimmed)].slice(0, 10);
    updateConfig({ snippets: next });
    showToast('تم حفظ العبارة في شريط الحافظة السريعة');
  };

  const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      if (!res.startsWith('data:image/')) {
        showToast('اختر ملف صورة صالح');
        return;
      }
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxSide = 720;
        const ratio = Math.min(maxSide / img.naturalWidth, maxSide / img.naturalHeight, 1);
        canvas.width = Math.max(1, Math.round(img.naturalWidth * ratio));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * ratio));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          updateConfig({ customBgUri: canvas.toDataURL('image/jpeg', 0.8) });
          showToast('تم تعيين خلفية لوحة المفاتيح');
        }
      };
      img.src = res;
    };
    reader.readAsDataURL(file);
  };

  const keyCssStyle = (special = false): React.CSSProperties => {
    const base: React.CSSProperties = {
      background: special ? theme.keySpecialBg : theme.keyBg,
      color: theme.keyText,
      height: `${config.keyHeightPx}px`,
      fontSize: `${config.fontSizePx}px`,
    };
    if (config.keyStyle === 'OUTLINE') {
      base.border = `1px solid ${theme.border}`;
    } else if (config.keyStyle === 'NEON') {
      base.border = `1px solid ${theme.accent}`;
      base.boxShadow = `0 0 8px ${theme.accent}55`;
    } else if (config.keyStyle === 'RAISED_3D') {
      base.border = `1px solid ${theme.border}`;
      base.boxShadow = '0 3px 0 rgba(0,0,0,0.42)';
    }
    return base;
  };

  const shapeCls = keyShapeClass(config.keyShape);
  const currentRows = layoutLang === 'AR' ? AR_ROWS : layoutLang === 'EN' ? EN_ROWS : SYM_ROWS;
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="min-h-screen w-full bg-[#090B10] text-white flex flex-col">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleBgUpload}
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
                <Keyboard className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <span>استوديو لوحة المفاتيح</span>
              </h1>
              <p className="text-[11px] text-slate-400 truncate">
                {KEYBOARD_THEMES.length} ثيماً · عربية / English / رموز / إيموجي · أصوات واهتزاز حقيقي
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              saveKbConfig(DEFAULT_KB_CONFIG);
              setConfig(DEFAULT_KB_CONFIG);
              showToast('تمت إعادة ضبط لوحة المفاتيح');
            }}
            className="px-3 py-2 rounded-xl bg-[#171820] border border-white/10 hover:bg-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>افتراضي</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-5 max-w-5xl mx-auto space-y-5 pb-12">
        {/* Live Typing Editor */}
        <section className="rounded-3xl bg-[#131620] border border-white/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-300">
              جرّب لوحة المفاتيح مباشرةً ({text.length} حرف · {wordCount} كلمة)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSaveSnippet}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-bold text-amber-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>حفظ</span>
              </button>
              <button
                type="button"
                onClick={handleCopyText}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-[11px] font-bold text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <ClipboardCopy className="w-3.5 h-3.5" />
                <span>نسخ</span>
              </button>
              <button
                type="button"
                onClick={() => setText('')}
                className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-[11px] font-bold text-rose-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>مسح</span>
              </button>
            </div>
          </div>

          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            placeholder="اضغط على مفاتيح اللوحة بالأسفل أو اكتب مباشرةً هنا..."
            className="w-full rounded-2xl bg-[#090B10] border border-white/10 focus:border-[#3B82F6] p-3 text-sm text-white placeholder-slate-500 outline-none resize-none"
          />

          {/* Saved Snippets Quick Insert */}
          {config.snippets.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <Bookmark className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              {config.snippets.map((snip) => (
                <button
                  key={snip}
                  type="button"
                  onClick={() => handleKeyPress(snip)}
                  className="shrink-0 px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold text-slate-200 cursor-pointer max-w-[200px] truncate"
                >
                  {snip}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Interactive Custom Keyboard Preview */}
        <section
          className="relative rounded-3xl overflow-hidden border border-white/15 shadow-2xl select-none"
          dir="ltr"
        >
          <div
            className="absolute inset-0 -z-10"
            style={{
              background: config.customBgUri
                ? `url(${config.customBgUri}) center/cover no-repeat`
                : theme.bg,
            }}
          />
          {config.customBgUri && (
            <div
              className="absolute inset-0 -z-10 bg-black"
              style={{ opacity: config.bgDim }}
            />
          )}

          <div className="p-2 sm:p-3 space-y-1.5">
            {/* Quick Emoji Bar */}
            {config.showEmojiBar && layoutLang !== 'EMOJI' && (
              <div className="flex items-center justify-between gap-1 overflow-x-auto px-1 pb-1">
                {QUICK_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => handleKeyPress(em)}
                    className="text-lg sm:text-xl px-1.5 py-0.5 rounded-lg hover:bg-white/15 cursor-pointer shrink-0 active:scale-90 transition"
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}

            {layoutLang === 'EMOJI' ? (
              <div className="grid grid-cols-8 sm:grid-cols-12 gap-1.5 p-1 max-h-[210px] overflow-y-auto">
                {EMOJI_GRID.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => handleKeyPress(em)}
                    className="text-xl py-1.5 rounded-xl hover:bg-white/15 cursor-pointer active:scale-90 transition"
                  >
                    {em}
                  </button>
                ))}
              </div>
            ) : (
              <>
                {/* Optional Number Row */}
                {config.showNumberRow && layoutLang !== 'SYM' && (
                  <div className="grid grid-cols-10 gap-1">
                    {NUM_ROW.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => handleKeyPress(n)}
                        style={{ ...keyCssStyle(true), height: `${Math.max(30, config.keyHeightPx - 10)}px` }}
                        className={`${shapeCls} font-bold flex items-center justify-center cursor-pointer active:scale-95 transition`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                )}

                {currentRows.map((row, rowIdx) => (
                  <div
                    key={`${layoutLang}_${rowIdx}`}
                    className="flex items-center justify-center gap-1"
                  >
                    {rowIdx === 2 && layoutLang === 'EN' && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerFeedback();
                          setCaps((c) => !c);
                        }}
                        style={keyCssStyle(true)}
                        className={`${shapeCls} px-2.5 sm:px-3.5 font-black text-xs cursor-pointer active:scale-95 transition shrink-0 ${
                          caps ? 'ring-2 ring-white/80' : ''
                        }`}
                      >
                        ⇧
                      </button>
                    )}

                    {row.map((key) => {
                      const display = layoutLang === 'EN' && caps ? key.toUpperCase() : key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleKeyPress(display)}
                          style={keyCssStyle(false)}
                          className={`${shapeCls} flex-1 min-w-0 font-bold flex items-center justify-center cursor-pointer active:scale-95 transition`}
                        >
                          {display}
                        </button>
                      );
                    })}

                    {rowIdx === 2 && (
                      <button
                        type="button"
                        onClick={() => handleKeyPress('BACKSPACE')}
                        style={keyCssStyle(true)}
                        className={`${shapeCls} px-2.5 sm:px-3.5 flex items-center justify-center cursor-pointer active:scale-95 transition shrink-0`}
                        aria-label="حذف"
                      >
                        <Delete className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </>
            )}

            {/* Bottom Control Row */}
            <div className="flex items-center gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  triggerFeedback();
                  setLayoutLang((prev) => (prev === 'SYM' ? 'AR' : 'SYM'));
                }}
                style={keyCssStyle(true)}
                className={`${shapeCls} px-3 text-xs font-black cursor-pointer shrink-0`}
              >
                {layoutLang === 'SYM' ? 'عربي' : '123#'}
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerFeedback();
                  setLayoutLang((prev) => (prev === 'AR' ? 'EN' : 'AR'));
                }}
                style={keyCssStyle(true)}
                className={`${shapeCls} px-2.5 flex items-center justify-center cursor-pointer shrink-0`}
                aria-label="تبديل اللغة"
              >
                <Globe className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerFeedback();
                  setLayoutLang((prev) => (prev === 'EMOJI' ? 'AR' : 'EMOJI'));
                }}
                style={keyCssStyle(true)}
                className={`${shapeCls} px-2.5 flex items-center justify-center cursor-pointer shrink-0`}
                aria-label="إيموجي"
              >
                <Smile className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => handleKeyPress('SPACE')}
                style={keyCssStyle(false)}
                className={`${shapeCls} flex-1 text-xs font-bold flex items-center justify-center cursor-pointer active:scale-[0.98] transition`}
              >
                {layoutLang === 'EN' ? 'English' : 'العربية'}
              </button>

              <button
                type="button"
                onClick={() => handleKeyPress('ENTER')}
                style={{
                  background: theme.accent,
                  color: '#FFFFFF',
                  height: `${config.keyHeightPx}px`,
                }}
                className={`${shapeCls} px-4 text-xs font-black flex items-center justify-center cursor-pointer active:scale-95 transition shrink-0`}
              >
                ↵
              </button>
            </div>
          </div>
        </section>

        {/* Customization Tabs */}
        <section className="rounded-3xl bg-[#131620] border border-white/10 overflow-hidden">
          <div className="flex items-center gap-1.5 p-2.5 border-b border-white/10 bg-[#0D1018]">
            {[
              { id: 'themes' as const, label: 'الثيمات', Icon: Sparkles },
              { id: 'style' as const, label: 'الشكل والخلفية', Icon: Palette },
              { id: 'sound' as const, label: 'الصوت والتخطيط', Icon: Volume2 },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                  activeTab === id
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="p-4 sm:p-5 space-y-5">
            {activeTab === 'themes' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {KEYBOARD_THEMES.map((t) => {
                  const active = config.themeId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        updateConfig({ themeId: t.id, keyStyle: t.keyStyle });
                        showToast(`تم تطبيق ثيم "${t.nameAr}"`);
                      }}
                      className={`rounded-2xl overflow-hidden border text-start cursor-pointer transition ${
                        active
                          ? 'border-[#38BDF8] ring-2 ring-[#38BDF8]/30 scale-[1.02]'
                          : 'border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div className="p-2.5 space-y-1" style={{ background: t.bg }}>
                        <div className="grid grid-cols-5 gap-1">
                          {[0, 1, 2, 3, 4].map((i) => (
                            <span
                              key={i}
                              className="h-3.5 rounded-sm"
                              style={{ background: t.keyBg, border: `1px solid ${t.border}` }}
                            />
                          ))}
                        </div>
                        <div className="flex gap-1">
                          <span className="h-3 w-6 rounded-sm" style={{ background: t.keySpecialBg }} />
                          <span className="h-3 flex-1 rounded-sm" style={{ background: t.keyBg }} />
                          <span className="h-3 w-6 rounded-sm" style={{ background: t.accent }} />
                        </div>
                      </div>
                      <div className="px-2.5 py-2 bg-[#090B10] text-[11px] font-black text-white truncate">
                        {t.nameAr}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {activeTab === 'style' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-300">شكل الأزرار</span>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'ROUNDED', label: 'مستدير' },
                          { id: 'PILL', label: 'كبسولي' },
                          { id: 'SHARP', label: 'حاد' },
                          { id: 'CIRCLE', label: 'ناعم' },
                        ] as { id: KeyShape; label: string }[]
                      ).map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => updateConfig({ keyShape: s.id })}
                          className={`rounded-xl py-2 text-xs font-bold border cursor-pointer ${
                            config.keyShape === s.id
                              ? 'bg-[#2563EB]/20 border-[#3B82F6] text-white'
                              : 'bg-[#090B10] border-white/10 text-slate-300'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-300">بروز وإطار الأزرار</span>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'RAISED_3D', label: 'بارز 3D' },
                          { id: 'OUTLINE', label: 'إطار خفيف' },
                          { id: 'NEON', label: 'نيون متوهج' },
                          { id: 'FLAT', label: 'مسطّح' },
                        ] as { id: KeyStyle; label: string }[]
                      ).map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => updateConfig({ keyStyle: st.id })}
                          className={`rounded-xl py-2 text-xs font-bold border cursor-pointer ${
                            config.keyStyle === st.id
                              ? 'bg-[#2563EB]/20 border-[#3B82F6] text-white'
                              : 'bg-[#090B10] border-white/10 text-slate-300'
                          }`}
                        >
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <span className="text-xs font-bold text-slate-300">صورة خلفية مخصصة</span>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 rounded-xl bg-[#090B10] hover:bg-white/10 border border-dashed border-sky-400/50 text-xs font-bold text-sky-300 inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      اختيار صورة من المعرض
                    </button>
                    {config.customBgUri && (
                      <button
                        type="button"
                        onClick={() => updateConfig({ customBgUri: null })}
                        className="px-3.5 py-2 rounded-xl bg-rose-500/15 text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <ImageIcon className="w-4 h-4" />
                        إزالة
                      </button>
                    )}
                  </div>
                  {config.customBgUri && (
                    <div className="space-y-1 max-w-xs pt-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300">تعتيم الخلفية</span>
                        <span className="text-[#38BDF8] font-bold">{Math.round(config.bgDim * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.8}
                        step={0.05}
                        value={config.bgDim}
                        onChange={(e) => updateConfig({ bgDim: Number(e.target.value) })}
                        className="w-full accent-[#2563EB]"
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'sound' && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <span className="text-xs font-bold text-slate-300">صوت الضغط على المفاتيح</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { id: 'OFF', label: 'بدون صوت' },
                        { id: 'SOFT_POP', label: 'ناعم' },
                        { id: 'CLICK', label: 'نقرة كلاسيك' },
                        { id: 'MECHANICAL', label: 'ميكانيكي' },
                      ] as { id: SoundStyle; label: string }[]
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          updateConfig({ soundStyle: s.id });
                          if (s.id !== 'OFF') playKeySound(s.id);
                        }}
                        className={`rounded-xl py-2.5 text-xs font-bold border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                          config.soundStyle === s.id
                            ? 'bg-[#2563EB]/20 border-[#3B82F6] text-white'
                            : 'bg-[#090B10] border-white/10 text-slate-300'
                        }`}
                      >
                        {s.id === 'OFF' ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                        <span>{s.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { key: 'hapticEnabled' as const, label: 'اهتزاز عند الضغط' },
                    { key: 'showNumberRow' as const, label: 'صف الأرقام العلوي' },
                    { key: 'showEmojiBar' as const, label: 'شريط الإيموجي السريع' },
                  ].map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => updateConfig({ [item.key]: !config[item.key] })}
                      className={`rounded-xl px-3 py-2.5 text-xs font-bold border flex items-center justify-between cursor-pointer ${
                        config[item.key]
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-[#090B10] border-white/10 text-slate-400'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span>{config[item.key] ? 'مفعّل' : 'مخفي'}</span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold text-slate-300">حجم الخط</span>
                      <span className="text-[#38BDF8] font-bold">{config.fontSizePx}px</span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={22}
                      value={config.fontSizePx}
                      onChange={(e) => updateConfig({ fontSizePx: Number(e.target.value) })}
                      className="w-full accent-[#2563EB]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-bold text-slate-300">ارتفاع المفتاح</span>
                      <span className="text-[#38BDF8] font-bold">{config.keyHeightPx}px</span>
                    </div>
                    <input
                      type="range"
                      min={34}
                      max={56}
                      value={config.keyHeightPx}
                      onChange={(e) => updateConfig({ keyHeightPx: Number(e.target.value) })}
                      className="w-full accent-[#2563EB]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl bg-[#131620] border border-white/10 p-4 text-xs text-slate-400 leading-relaxed">
          تعمل لوحة المفاتيح المخصصة بالكامل داخل هذا التطبيق مع حفظ الثيمات والعبارات والأصوات تلقائياً. ملاحظة: لتعيين لوحة مفاتيح افتراضية لكل تطبيقات الهاتف على أندرويد، يتطلب الأمر تفعيل تطبيق لوحة مفاتيح أصلي (IME) من إعدادات النظام.
        </section>
      </main>
    </div>
  );
};
