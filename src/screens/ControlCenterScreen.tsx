import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  ArrowRight,
  BatteryCharging,
  Bell,
  BellOff,
  Bluetooth,
  Calculator,
  Camera,
  Check,
  ChevronDown,
  CircleDot,
  Contrast,
  Flashlight,
  Hourglass,
  Image as ImageIcon,
  LayoutGrid,
  MapPin,
  Moon,
  Music,
  Palette,
  Pause,
  Plane,
  Play,
  RotateCcw,
  RotateCw,
  ScanLine,
  Settings,
  Signal,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import { useApp } from '../store/AppContext';
import { audioManager } from '../utils/audioManager';

export const CONTROL_CENTER_STORAGE_KEY = 'themat_control_center_v1';

export type ControlCenterLayoutType =
  | 'CLASSIC_IOS'
  | 'WIDE_PILLS'
  | 'COMPACT_ANDROID'
  | 'SPLIT_SMART';

export type ControlTileShape = 'SQUIRCLE' | 'ROUND' | 'ROUNDED' | 'PILL';

export interface ControlCenterTheme {
  id: string;
  nameAr: string;
  nameEn: string;
  backdrop: string;
  panelBg: string;
  tileBg: string;
  tileActiveBg: string;
  tileText: string;
  tileActiveText: string;
  sliderTrackBg: string;
  sliderFillBg: string;
  accent: string;
  borderStyle: string;
  decorative?: 'lace' | 'metal' | 'paint' | 'glass' | 'neon' | 'none';
}

export const CONTROL_CENTER_THEMES: ControlCenterTheme[] = [
  {
    id: 'liquid_glass',
    nameAr: 'زجاج سائل',
    nameEn: 'OS Liquid Glass',
    backdrop: 'linear-gradient(160deg,#1E3A8A,#2563EB,#38BDF8,#1E1B4B)',
    panelBg: 'rgba(255,255,255,0.16)',
    tileBg: 'rgba(255,255,255,0.22)',
    tileActiveBg: 'rgba(255,255,255,0.92)',
    tileText: '#FFFFFF',
    tileActiveText: '#0F172A',
    sliderTrackBg: 'rgba(255,255,255,0.22)',
    sliderFillBg: 'rgba(255,255,255,0.95)',
    accent: '#38BDF8',
    borderStyle: '1px solid rgba(255,255,255,0.35)',
    decorative: 'glass',
  },
  {
    id: 'cute_doll',
    nameAr: 'وردي لطيف',
    nameEn: 'Cute Doll Vibe',
    backdrop: 'linear-gradient(160deg,#FCE7F3,#FBCFE8,#F9A8D4,#E0F2FE)',
    panelBg: 'rgba(190,115,145,0.62)',
    tileBg: 'rgba(168,96,126,0.58)',
    tileActiveBg: '#FFFFFF',
    tileText: '#FFFFFF',
    tileActiveText: '#EC4899',
    sliderTrackBg: 'rgba(168,96,126,0.5)',
    sliderFillBg: '#FFFFFF',
    accent: '#F472B6',
    borderStyle: '2px dashed rgba(255,255,255,0.85)',
    decorative: 'lace',
  },
  {
    id: 'cool_metal',
    nameAr: 'معدني مصقول',
    nameEn: 'Cool Metal',
    backdrop: 'linear-gradient(160deg,#0F172A,#1E293B,#334155,#0B1120)',
    panelBg: 'rgba(42,58,82,0.84)',
    tileBg: 'rgba(51,65,85,0.88)',
    tileActiveBg: 'linear-gradient(145deg,#F1F5F9,#94A3B8)',
    tileText: '#E2E8F0',
    tileActiveText: '#0F172A',
    sliderTrackBg: 'rgba(30,41,59,0.9)',
    sliderFillBg: 'linear-gradient(180deg,#E2E8F0,#CBD5E1)',
    accent: '#94A3B8',
    borderStyle: '1px solid rgba(226,232,240,0.28)',
    decorative: 'metal',
  },
  {
    id: 'classic_bw',
    nameAr: 'أبيض وأسود كلاسيك',
    nameEn: 'Classic Black White',
    backdrop: 'linear-gradient(160deg,#374151,#1F2937,#111827,#030712)',
    panelBg: 'rgba(38,38,42,0.88)',
    tileBg: 'rgba(63,63,70,0.85)',
    tileActiveBg: '#FFFFFF',
    tileText: '#F4F4F5',
    tileActiveText: '#111827',
    sliderTrackBg: 'rgba(39,39,42,0.92)',
    sliderFillBg: '#FFFFFF',
    accent: '#F4F4F5',
    borderStyle: '1px solid rgba(255,255,255,0.16)',
    decorative: 'none',
  },
  {
    id: 'textured_paint',
    nameAr: 'ألوان فنية',
    nameEn: 'Textured Paint',
    backdrop: 'linear-gradient(160deg,#C4B5FD,#DDD6FE,#FEF3C7,#FDE68A)',
    panelBg: 'rgba(139,92,246,0.72)',
    tileBg: 'rgba(124,58,237,0.68)',
    tileActiveBg: '#FEF3C7',
    tileText: '#FFFFFF',
    tileActiveText: '#6D28D9',
    sliderTrackBg: 'rgba(124,58,237,0.55)',
    sliderFillBg: '#FEF3C7',
    accent: '#A78BFA',
    borderStyle: '2px solid rgba(254,243,199,0.55)',
    decorative: 'paint',
  },
  {
    id: 'natural_aesthetic',
    nameAr: 'طبيعي سماوي',
    nameEn: 'Natural Aesthetic',
    backdrop: 'linear-gradient(160deg,#0EA5E9,#38BDF8,#15803D,#064E3B)',
    panelBg: 'rgba(15,66,92,0.68)',
    tileBg: 'rgba(20,83,109,0.72)',
    tileActiveBg: '#FFFFFF',
    tileText: '#F0F9FF',
    tileActiveText: '#0284C7',
    sliderTrackBg: 'rgba(15,66,92,0.65)',
    sliderFillBg: '#FFFFFF',
    accent: '#F59E0B',
    borderStyle: '1px solid rgba(255,255,255,0.25)',
    decorative: 'glass',
  },
  {
    id: 'smart_style',
    nameAr: 'ستايل ذكي أبيض',
    nameEn: 'Smart Style',
    backdrop: 'linear-gradient(160deg,#E0F2FE,#BAE6FD,#F8FAFC,#CBD5E1)',
    panelBg: 'rgba(255,255,255,0.72)',
    tileBg: 'rgba(241,245,249,0.92)',
    tileActiveBg: '#2563EB',
    tileText: '#0F172A',
    tileActiveText: '#FFFFFF',
    sliderTrackBg: 'rgba(226,232,240,0.9)',
    sliderFillBg: '#FFFFFF',
    accent: '#2563EB',
    borderStyle: '1px solid rgba(15,23,42,0.1)',
    decorative: 'none',
  },
  {
    id: 'crimson_sunset',
    nameAr: 'غروب أحمر',
    nameEn: 'Crimson Sunset',
    backdrop: 'linear-gradient(160deg,#1E1B4B,#7F1D1D,#991B1B,#0F172A)',
    panelBg: 'rgba(30,27,75,0.65)',
    tileBg: 'rgba(255,255,255,0.16)',
    tileActiveBg: '#EF4444',
    tileText: '#FFFFFF',
    tileActiveText: '#FFFFFF',
    sliderTrackBg: 'rgba(255,255,255,0.18)',
    sliderFillBg: '#FFFFFF',
    accent: '#EF4444',
    borderStyle: '1px solid rgba(255,255,255,0.2)',
    decorative: 'glass',
  },
  {
    id: 'emerald_dark',
    nameAr: 'زمردي داكن',
    nameEn: 'Emerald Dark',
    backdrop: 'linear-gradient(160deg,#022C22,#064E3B,#065F46,#090D16)',
    panelBg: 'rgba(6,78,59,0.55)',
    tileBg: 'rgba(16,185,129,0.18)',
    tileActiveBg: '#10B981',
    tileText: '#ECFDF5',
    tileActiveText: '#022C22',
    sliderTrackBg: 'rgba(255,255,255,0.14)',
    sliderFillBg: '#34D399',
    accent: '#10B981',
    borderStyle: '1px solid rgba(52,211,153,0.32)',
    decorative: 'glass',
  },
  {
    id: 'cyber_neon',
    nameAr: 'سيبراني نيون',
    nameEn: 'Cyber Neon',
    backdrop: 'linear-gradient(160deg,#090418,#1E1B4B,#0C4A6E,#090D16)',
    panelBg: 'rgba(15,23,42,0.72)',
    tileBg: 'rgba(15,23,42,0.85)',
    tileActiveBg: '#22D3EE',
    tileText: '#E0F2FE',
    tileActiveText: '#082F49',
    sliderTrackBg: 'rgba(30,41,59,0.88)',
    sliderFillBg: 'linear-gradient(180deg,#22D3EE,#A855F7)',
    accent: '#22D3EE',
    borderStyle: '1px solid rgba(34,211,238,0.55)',
    decorative: 'neon',
  },
  {
    id: 'golden_luxury',
    nameAr: 'ذهبي فاخر',
    nameEn: 'Golden Luxury',
    backdrop: 'linear-gradient(160deg,#0C0A09,#1C1917,#451A03,#0C0A09)',
    panelBg: 'rgba(28,25,23,0.82)',
    tileBg: 'rgba(41,37,36,0.9)',
    tileActiveBg: 'linear-gradient(135deg,#FCD34D,#D97706)',
    tileText: '#FEF3C7',
    tileActiveText: '#1C1917',
    sliderTrackBg: 'rgba(41,37,36,0.9)',
    sliderFillBg: '#F59E0B',
    accent: '#F59E0B',
    borderStyle: '1px solid rgba(251,191,36,0.4)',
    decorative: 'metal',
  },
  {
    id: 'purple_velvet',
    nameAr: 'بنفسجي مخملي',
    nameEn: 'Purple Velvet',
    backdrop: 'linear-gradient(160deg,#2E1065,#4C1D95,#1E1B4B,#090D16)',
    panelBg: 'rgba(76,29,149,0.45)',
    tileBg: 'rgba(139,92,246,0.22)',
    tileActiveBg: '#C084FC',
    tileText: '#F5F3FF',
    tileActiveText: '#2E1065',
    sliderTrackBg: 'rgba(255,255,255,0.16)',
    sliderFillBg: '#E9D5FF',
    accent: '#A855F7',
    borderStyle: '1px solid rgba(192,132,252,0.38)',
    decorative: 'glass',
  },
  {
    id: 'ocean_breeze',
    nameAr: 'نسيم المحيط',
    nameEn: 'Ocean Breeze',
    backdrop: 'linear-gradient(160deg,#0369A1,#0284C7,#0891B2,#0F172A)',
    panelBg: 'rgba(255,255,255,0.2)',
    tileBg: 'rgba(255,255,255,0.25)',
    tileActiveBg: '#0EA5E9',
    tileText: '#FFFFFF',
    tileActiveText: '#FFFFFF',
    sliderTrackBg: 'rgba(255,255,255,0.24)',
    sliderFillBg: '#FFFFFF',
    accent: '#38BDF8',
    borderStyle: '1px solid rgba(255,255,255,0.32)',
    decorative: 'glass',
  },
  {
    id: 'minimal_frost',
    nameAr: 'ضبابي ثلجي',
    nameEn: 'Minimal Frost',
    backdrop: 'linear-gradient(160deg,#F1F5F9,#E2E8F0,#CBD5E1,#94A3B8)',
    panelBg: 'rgba(255,255,255,0.58)',
    tileBg: 'rgba(255,255,255,0.75)',
    tileActiveBg: '#0F172A',
    tileText: '#0F172A',
    tileActiveText: '#FFFFFF',
    sliderTrackBg: 'rgba(15,23,42,0.14)',
    sliderFillBg: '#0F172A',
    accent: '#0F172A',
    borderStyle: '1px solid rgba(255,255,255,0.85)',
    decorative: 'glass',
  },
];

export interface ControlCenterConfig {
  themeId: string;
  layoutType: ControlCenterLayoutType;
  tileShape: ControlTileShape;
  accentOverride: string | null;
  blurPx: number;
  opacity: number;
  customBgUri: string | null;
  floatingEnabled: boolean;
  showMediaPlayer: boolean;
  showSliders: boolean;
  showNotificationsSection: boolean;
  activeTiles: Record<string, boolean>;
  brightness: number;
}

const DEFAULT_CONFIG: ControlCenterConfig = {
  themeId: 'liquid_glass',
  layoutType: 'CLASSIC_IOS',
  tileShape: 'SQUIRCLE',
  accentOverride: null,
  blurPx: 18,
  opacity: 0.92,
  customBgUri: null,
  floatingEnabled: false,
  showMediaPlayer: true,
  showSliders: true,
  showNotificationsSection: true,
  activeTiles: {
    wifi: true,
    data: false,
    airplane: false,
    bluetooth: true,
    dnd: false,
    rotation: true,
    flashlight: false,
    darkMode: true,
    batterySaver: false,
    location: true,
    silent: false,
    record: false,
  },
  brightness: 82,
};

export function loadControlCenterConfig(): ControlCenterConfig {
  try {
    const raw = localStorage.getItem(CONTROL_CENTER_STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<ControlCenterConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      activeTiles: { ...DEFAULT_CONFIG.activeTiles, ...(parsed.activeTiles || {}) },
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveControlCenterConfig(cfg: ControlCenterConfig) {
  try {
    localStorage.setItem(CONTROL_CENTER_STORAGE_KEY, JSON.stringify(cfg));
    queueMicrotask(() => {
      window.dispatchEvent(new CustomEvent('themat:cc-updated'));
    });
  } catch {
    // ignore storage quota errors
  }
}

const QUICK_TILES: {
  id: string;
  labelAr: string;
  Icon: React.ComponentType<{ className?: string }>;
  activeColor?: string;
}[] = [
  { id: 'flashlight', labelAr: 'الكشاف', Icon: Flashlight, activeColor: '#F59E0B' },
  { id: 'rotation', labelAr: 'التدوير', Icon: RotateCw },
  { id: 'dnd', labelAr: 'عدم الإزعاج', Icon: Moon, activeColor: '#8B5CF6' },
  { id: 'batterySaver', labelAr: 'البطارية', Icon: BatteryCharging, activeColor: '#10B981' },
  { id: 'darkMode', labelAr: 'الوضع الداكن', Icon: Contrast },
  { id: 'location', labelAr: 'الموقع', Icon: MapPin, activeColor: '#0EA5E9' },
  { id: 'silent', labelAr: 'صامت', Icon: BellOff, activeColor: '#EF4444' },
  { id: 'record', labelAr: 'تسجيل الشاشة', Icon: CircleDot, activeColor: '#EF4444' },
  { id: 'screenshot', labelAr: 'لقطة شاشة', Icon: ScanLine },
  { id: 'calculator', labelAr: 'الحاسبة', Icon: Calculator },
  { id: 'camera', labelAr: 'الكاميرا', Icon: Camera },
  { id: 'alarm', labelAr: 'المنبه', Icon: AlarmClock },
  { id: 'timer', labelAr: 'المؤقت', Icon: Hourglass },
  { id: 'cleaner', labelAr: 'تنظيف', Icon: Trash2 },
  { id: 'settings', labelAr: 'الإعدادات', Icon: Settings },
];

function tileRadiusClass(shape: ControlTileShape): string {
  switch (shape) {
    case 'ROUND':
      return 'rounded-full';
    case 'PILL':
      return 'rounded-3xl';
    case 'ROUNDED':
      return 'rounded-xl';
    case 'SQUIRCLE':
    default:
      return 'rounded-2xl';
  }
}

interface PanelPreviewProps {
  config: ControlCenterConfig;
  onToggleTile: (id: string) => void;
  onChangeBrightness: (v: number) => void;
  onChangeVolume: (v: number) => void;
  volume: number;
  isMuted: boolean;
  isPlaying: boolean;
  onToggleMedia: () => void;
  onToggleMute: () => void;
  compact?: boolean;
  onClose?: () => void;
}

const ControlCenterPanelView: React.FC<PanelPreviewProps> = ({
  config,
  onToggleTile,
  onChangeBrightness,
  onChangeVolume,
  volume,
  isMuted,
  isPlaying,
  onToggleMedia,
  onToggleMute,
  compact = false,
  onClose,
}) => {
  const { downloads, alerts, navigateTo } = useApp();
  const [paneTab, setPaneTab] = useState<'controls' | 'notifications'>('controls');
  const [dismissedNotifs, setDismissedNotifs] = useState<string[]>([]);

  const theme = useMemo(
    () =>
      CONTROL_CENTER_THEMES.find((t) => t.id === config.themeId) ?? CONTROL_CENTER_THEMES[0],
    [config.themeId]
  );

  const effectiveAccent = config.accentOverride || theme.accent;
  const radius = tileRadiusClass(config.tileShape);
  const nowStr = new Date().toLocaleTimeString('ar-DZ', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const sampleNotifs = useMemo(() => {
    const items = [
      {
        id: 'n1',
        title: 'تنبيهات اليوم',
        body: `${alerts.filter((a) => a.isEnabled).length} تنبيهات مفعّلة (الصلاة والأذكار)`,
        time: 'الآن',
        color: '#F59E0B',
      },
      {
        id: 'n2',
        title: 'مركز التنزيلات',
        body: `${downloads.length} ملف محفوظ داخل التطبيق وجاهز للعرض بدون نت`,
        time: 'منذ 5 د',
        color: '#10B981',
      },
      {
        id: 'n3',
        title: 'الأمان والخصوصية',
        body: 'لوحة الإشعارات المخصصة تعمل بسلاسة داخل التطبيق',
        time: 'منذ 12 د',
        color: '#38BDF8',
      },
    ];
    return items.filter((n) => !dismissedNotifs.includes(n.id));
  }, [alerts, downloads.length, dismissedNotifs]);

  const tileStyle = (active: boolean, customActiveBg?: string): React.CSSProperties => ({
    background: active ? customActiveBg || theme.tileActiveBg : theme.tileBg,
    color: active ? theme.tileActiveText : theme.tileText,
    border: theme.borderStyle,
    backdropFilter: `blur(${config.blurPx}px)`,
    boxShadow:
      theme.decorative === 'neon' && active
        ? `0 0 18px ${effectiveAccent}80`
        : theme.decorative === 'metal'
          ? 'inset 0 1px 0 rgba(255,255,255,0.28), 0 4px 10px rgba(0,0,0,0.3)'
          : '0 4px 12px rgba(0,0,0,0.14)',
  });

  const panelContainerStyle: React.CSSProperties = {
    background: theme.panelBg,
    border: theme.borderStyle,
    backdropFilter: `blur(${config.blurPx}px)`,
  };

  const renderTileButton = (
    id: string,
    label: string,
    Icon: React.ComponentType<{ className?: string }>,
    activeColor?: string,
    wide = false
  ) => {
    const active = Boolean(config.activeTiles[id]);
    const handleTap = () => {
      if (id === 'cleaner') {
        onClose?.();
        navigateTo({ name: 'Cleaner' });
        return;
      }
      if (id === 'settings') {
        onClose?.();
        navigateTo({ name: 'Settings' });
        return;
      }
      if (id === 'silent') {
        onToggleMute();
      }
      onToggleTile(id);
    };

    return (
      <button
        key={id}
        type="button"
        onClick={handleTap}
        style={tileStyle(active, activeColor ? activeColor : undefined)}
        className={`${radius} cursor-pointer transition active:scale-95 flex items-center ${
          wide ? 'gap-2.5 px-3 py-2.5 text-start' : 'flex-col justify-center aspect-square gap-1 p-1.5'
        }`}
      >
        <Icon className={wide ? 'w-4 h-4 shrink-0' : 'w-5 h-5 shrink-0'} />
        <span
          className={`${wide ? 'text-[11px]' : 'text-[9px]'} font-bold truncate ${
            wide ? 'flex-1' : 'max-w-full'
          }`}
        >
          {label}
        </span>
      </button>
    );
  };

  const renderMediaCard = () => (
    <div style={panelContainerStyle} className={`${radius} p-3 flex flex-col justify-between gap-2.5`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${effectiveAccent}33`, color: theme.tileText }}
          >
            <Music className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-black truncate" style={{ color: theme.tileText }}>
              {isPlaying ? 'قيد التشغيل الآن' : 'لا يوجد صوت نشط'}
            </div>
            <div className="text-[9px] opacity-75 truncate" style={{ color: theme.tileText }}>
              مشغل الأصوات الداخلي
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center gap-4" style={{ color: theme.tileText }}>
        <button
          type="button"
          onClick={() => navigateTo({ name: 'AudioPlayer' })}
          className="opacity-80 hover:opacity-100 cursor-pointer"
          aria-label="السابق"
        >
          <SkipBack className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onToggleMedia}
          className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition active:scale-95"
          style={{ background: theme.tileActiveBg, color: theme.tileActiveText }}
          aria-label={isPlaying ? 'إيقاف' : 'تشغيل'}
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ms-0.5" />}
        </button>
        <button
          type="button"
          onClick={() => navigateTo({ name: 'AudioPlayer' })}
          className="opacity-80 hover:opacity-100 cursor-pointer"
          aria-label="التالي"
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  const renderVerticalSliders = () => (
    <div className="grid grid-cols-2 gap-2.5 h-full min-h-[120px]">
      {/* Brightness */}
      <div
        className={`${radius} relative overflow-hidden flex flex-col justify-end items-center pb-2.5`}
        style={{ background: theme.sliderTrackBg, border: theme.borderStyle }}
      >
        <div
          className="absolute inset-x-0 bottom-0 transition-all"
          style={{
            height: `${config.brightness}%`,
            background: theme.sliderFillBg,
          }}
        />
        <Sun className="relative z-10 w-4 h-4" style={{ color: effectiveAccent }} />
        <input
          type="range"
          min={15}
          max={100}
          value={config.brightness}
          onChange={(e) => onChangeBrightness(Number(e.target.value))}
          aria-label="السطوع"
          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
          style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
        />
      </div>

      {/* Volume */}
      <div
        className={`${radius} relative overflow-hidden flex flex-col justify-end items-center pb-2.5`}
        style={{ background: theme.sliderTrackBg, border: theme.borderStyle }}
      >
        <div
          className="absolute inset-x-0 bottom-0 transition-all"
          style={{
            height: `${isMuted ? 0 : Math.round(volume * 100)}%`,
            background: theme.sliderFillBg,
          }}
        />
        {isMuted ? (
          <VolumeX className="relative z-10 w-4 h-4 text-rose-500" />
        ) : (
          <Volume2 className="relative z-10 w-4 h-4" style={{ color: effectiveAccent }} />
        )}
        <input
          type="range"
          min={0}
          max={100}
          value={isMuted ? 0 : Math.round(volume * 100)}
          onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
          aria-label="الصوت"
          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
          style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
        />
      </div>
    </div>
  );

  const renderHorizontalSliders = () => (
    <div className="space-y-2">
      <div
        className={`${radius} h-9 px-3 flex items-center gap-2.5 relative overflow-hidden`}
        style={{ background: theme.sliderTrackBg, border: theme.borderStyle }}
      >
        <Sun className="w-4 h-4 shrink-0" style={{ color: theme.tileText }} />
        <input
          type="range"
          min={15}
          max={100}
          value={config.brightness}
          onChange={(e) => onChangeBrightness(Number(e.target.value))}
          className="flex-1 accent-white cursor-pointer"
        />
        <span className="text-[10px] font-bold tabular-nums" style={{ color: theme.tileText }}>
          {config.brightness}%
        </span>
      </div>

      <div
        className={`${radius} h-9 px-3 flex items-center gap-2.5 relative overflow-hidden`}
        style={{ background: theme.sliderTrackBg, border: theme.borderStyle }}
      >
        <button type="button" onClick={onToggleMute} className="cursor-pointer" style={{ color: theme.tileText }}>
          {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
        </button>
        <input
          type="range"
          min={0}
          max={100}
          value={isMuted ? 0 : Math.round(volume * 100)}
          onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
          className="flex-1 accent-white cursor-pointer"
        />
        <span className="text-[10px] font-bold tabular-nums" style={{ color: theme.tileText }}>
          {isMuted ? 0 : Math.round(volume * 100)}%
        </span>
      </div>
    </div>
  );

  return (
    <div
      className={`relative rounded-[2.2rem] overflow-hidden shadow-2xl border border-white/20 ${
        compact ? 'max-w-[360px] w-full' : 'w-full max-w-[340px] mx-auto'
      }`}
      style={{
        opacity: Math.max(0.55, config.opacity),
        filter: `brightness(${Math.max(0.55, config.brightness / 85)})`,
      }}
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 -z-10"
        style={{
          background: config.customBgUri
            ? `url(${config.customBgUri}) center/cover no-repeat`
            : theme.backdrop,
        }}
      />
      {config.customBgUri && <div className="absolute inset-0 -z-10 bg-black/30" />}

      <div className="p-4 space-y-3">
        {/* Status Bar */}
        <div
          className="flex items-center justify-between text-[11px] font-bold px-1"
          style={{ color: theme.tileText }}
        >
          <span className="tabular-nums">{nowStr}</span>
          <div className="flex items-center gap-1.5">
            {config.showNotificationsSection && (
              <div className="flex items-center bg-black/25 rounded-full p-0.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => setPaneTab('controls')}
                  className={`px-2 py-0.5 rounded-full cursor-pointer transition ${
                    paneTab === 'controls' ? 'bg-white/90 text-black font-black' : 'text-white/80'
                  }`}
                >
                  التحكم
                </button>
                <button
                  type="button"
                  onClick={() => setPaneTab('notifications')}
                  className={`px-2 py-0.5 rounded-full cursor-pointer transition ${
                    paneTab === 'notifications' ? 'bg-white/90 text-black font-black' : 'text-white/80'
                  }`}
                >
                  الإشعارات ({sampleNotifs.length})
                </button>
              </div>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="w-6 h-6 rounded-full bg-black/35 text-white flex items-center justify-center cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {paneTab === 'notifications' ? (
          <div className="space-y-2 min-h-[340px]">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-black" style={{ color: theme.tileText }}>
                مركز الإشعارات
              </span>
              {sampleNotifs.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDismissedNotifs(sampleNotifs.map((n) => n.id))}
                  className="text-[10px] font-bold opacity-80 hover:opacity-100 cursor-pointer"
                  style={{ color: theme.tileText }}
                >
                  مسح الكل
                </button>
              )}
            </div>
            {sampleNotifs.length === 0 ? (
              <div
                style={panelContainerStyle}
                className={`${radius} p-8 text-center space-y-2`}
              >
                <Bell className="w-7 h-7 mx-auto opacity-60" style={{ color: theme.tileText }} />
                <div className="text-xs font-bold" style={{ color: theme.tileText }}>
                  لا توجد إشعارات جديدة
                </div>
                <button
                  type="button"
                  onClick={() => setDismissedNotifs([])}
                  className="text-[10px] underline opacity-80 cursor-pointer"
                  style={{ color: theme.tileText }}
                >
                  إعادة العرض
                </button>
              </div>
            ) : (
              sampleNotifs.map((n) => (
                <div
                  key={n.id}
                  style={panelContainerStyle}
                  className={`${radius} p-3 flex items-start gap-2.5`}
                >
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white"
                    style={{ backgroundColor: n.color }}
                  >
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black truncate" style={{ color: theme.tileText }}>
                        {n.title}
                      </span>
                      <span className="text-[9px] opacity-70 shrink-0" style={{ color: theme.tileText }}>
                        {n.time}
                      </span>
                    </div>
                    <p className="text-[10px] opacity-85 mt-0.5 leading-snug" style={{ color: theme.tileText }}>
                      {n.body}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDismissedNotifs((prev) => [...prev, n.id])}
                    className="opacity-60 hover:opacity-100 cursor-pointer"
                    style={{ color: theme.tileText }}
                    aria-label="إخفاء"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        ) : config.layoutType === 'WIDE_PILLS' ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              {renderTileButton('wifi', 'Wi-Fi', Wifi, '#0A84FF', true)}
              {renderTileButton('bluetooth', 'بلوتوث', Bluetooth, '#2563EB', true)}
              {renderTileButton('airplane', 'الطيران', Plane, '#F59E0B', true)}
              {renderTileButton('dnd', 'عدم الإزعاج', Moon, '#8B5CF6', true)}
            </div>
            {config.showMediaPlayer && renderMediaCard()}
            {config.showSliders && renderHorizontalSliders()}
            <div className="grid grid-cols-4 gap-2">
              {QUICK_TILES.slice(0, 8).map((t) =>
                renderTileButton(t.id, t.labelAr, t.Icon, t.activeColor)
              )}
            </div>
          </div>
        ) : config.layoutType === 'COMPACT_ANDROID' ? (
          <div className="space-y-2.5">
            {config.showSliders && renderHorizontalSliders()}
            <div style={panelContainerStyle} className={`${radius} p-2.5`}>
              <div className="grid grid-cols-4 gap-2">
                {renderTileButton('wifi', 'Wi-Fi', Wifi, '#0A84FF')}
                {renderTileButton('data', 'البيانات', Signal, '#10B981')}
                {renderTileButton('bluetooth', 'بلوتوث', Bluetooth, '#2563EB')}
                {renderTileButton('airplane', 'الطيران', Plane, '#F59E0B')}
                {QUICK_TILES.slice(0, 8).map((t) =>
                  renderTileButton(t.id, t.labelAr, t.Icon, t.activeColor)
                )}
              </div>
            </div>
            {config.showMediaPlayer && renderMediaCard()}
          </div>
        ) : config.layoutType === 'SPLIT_SMART' ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div style={panelContainerStyle} className={`${radius} p-2 grid grid-cols-2 gap-1.5`}>
                {renderTileButton('data', 'بيانات', Signal, '#10B981')}
                {renderTileButton('wifi', 'Wi-Fi', Wifi, '#0A84FF')}
                {renderTileButton('bluetooth', 'بلوتوث', Bluetooth, '#2563EB')}
                {renderTileButton('airplane', 'طيران', Plane, '#F59E0B')}
              </div>
              <div className="flex flex-col gap-2 justify-between">
                {renderTileButton('dnd', 'التركيز', Moon, '#8B5CF6', true)}
                {renderTileButton('flashlight', 'الكشاف', Flashlight, '#F59E0B', true)}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 items-stretch">
              {config.showMediaPlayer ? renderMediaCard() : <div />}
              {config.showSliders ? renderVerticalSliders() : <div />}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {QUICK_TILES.slice(3, 11).map((t) =>
                renderTileButton(t.id, t.labelAr, t.Icon, t.activeColor)
              )}
            </div>
          </div>
        ) : (
          /* CLASSIC_IOS */
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div style={panelContainerStyle} className={`${radius} p-2 grid grid-cols-2 gap-1.5`}>
                {renderTileButton('airplane', 'طيران', Plane, '#F59E0B')}
                {renderTileButton('data', 'بيانات', Signal, '#10B981')}
                {renderTileButton('wifi', 'Wi-Fi', Wifi, '#0A84FF')}
                {renderTileButton('bluetooth', 'بلوتوث', Bluetooth, '#2563EB')}
              </div>
              {config.showMediaPlayer ? renderMediaCard() : <div />}
            </div>

            <div className="grid grid-cols-2 gap-2.5 items-stretch">
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-2">
                  {renderTileButton('rotation', 'التدوير', RotateCw)}
                  {renderTileButton('dnd', 'التركيز', Moon, '#8B5CF6')}
                </div>
                {renderTileButton('timer', 'المؤقت · 30 د', Hourglass, '#F59E0B', true)}
              </div>
              {config.showSliders ? renderVerticalSliders() : <div />}
            </div>

            <div className="grid grid-cols-4 gap-2">
              {QUICK_TILES.slice(0, 12).map((t) =>
                renderTileButton(t.id, t.labelAr, t.Icon, t.activeColor)
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const ControlCenterFloatingOverlay: React.FC = () => {
  const [config, setConfig] = useState<ControlCenterConfig>(() => loadControlCenterConfig());
  const [isOpen, setIsOpen] = useState(false);
  const [volume, setVolume] = useState(() => audioManager.getVolume());
  const [isMuted, setIsMuted] = useState(() => audioManager.isMuted());
  const [isPlaying, setIsPlaying] = useState(() => audioManager.getIsPlaying());

  useEffect(() => {
    const onUpdate = () => setConfig(loadControlCenterConfig());
    window.addEventListener('themat:cc-updated', onUpdate);
    const unsubAudio = audioManager.subscribe((playing) => {
      setIsPlaying(playing);
      setVolume(audioManager.getVolume());
      setIsMuted(audioManager.isMuted());
    });
    return () => {
      window.removeEventListener('themat:cc-updated', onUpdate);
      unsubAudio();
    };
  }, []);

  if (!config.floatingEnabled) return null;

  const updateTile = (id: string) => {
    const next: ControlCenterConfig = {
      ...config,
      activeTiles: { ...config.activeTiles, [id]: !config.activeTiles[id] },
    };
    setConfig(next);
    saveControlCenterConfig(next);
  };

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed top-2 left-1/2 -translate-x-1/2 z-[80] px-4 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-[10px] font-bold text-white/90 hover:bg-black/75 flex items-center gap-1 cursor-pointer shadow-lg"
          aria-label="فتح مركز الإشعارات والتحكم"
        >
          <ChevronDown className="w-3 h-3" />
          <span>مركز التحكم</span>
        </button>
      )}

      {isOpen && (
        <div
          className="fixed inset-0 z-[92] bg-black/70 backdrop-blur-xs flex items-start justify-center p-4 pt-6 overflow-y-auto"
          onClick={() => setIsOpen(false)}
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[360px]">
            <ControlCenterPanelView
              config={config}
              onToggleTile={updateTile}
              onChangeBrightness={(b) => {
                const next = { ...config, brightness: b };
                setConfig(next);
                saveControlCenterConfig(next);
              }}
              onChangeVolume={(v) => {
                setVolume(v);
                setIsMuted(v <= 0.01);
                audioManager.setMuted(v <= 0.01);
                audioManager.setVolume(v);
              }}
              volume={volume}
              isMuted={isMuted}
              isPlaying={isPlaying}
              onToggleMute={() => {
                const next = !isMuted;
                setIsMuted(next);
                audioManager.setMuted(next);
              }}
              onToggleMedia={() => {
                const current = audioManager.getCurrentSource();
                if (current) {
                  audioManager.toggle(current, true);
                } else {
                  audioManager.play('synth://rain', true);
                }
              }}
              compact
              onClose={() => setIsOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
};

export const ControlCenterScreen: React.FC = () => {
  const { appLanguage, navigateBack, showToast } = useApp();
  const isEn = appLanguage === 'en';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [config, setConfig] = useState<ControlCenterConfig>(() => loadControlCenterConfig());
  const configRef = useRef<ControlCenterConfig>(config);
  configRef.current = config;
  const [activeTab, setActiveTab] = useState<'themes' | 'layouts' | 'customize'>('themes');
  const [volume, setVolume] = useState(() => audioManager.getVolume());
  const [isMuted, setIsMuted] = useState(() => audioManager.isMuted());
  const [isPlaying, setIsPlaying] = useState(() => audioManager.getIsPlaying());

  useEffect(() => {
    return audioManager.subscribe((playing) => {
      setIsPlaying(playing);
      setVolume(audioManager.getVolume());
      setIsMuted(audioManager.isMuted());
    });
  }, []);

  const updateConfig = (partial: Partial<ControlCenterConfig>) => {
    const next: ControlCenterConfig = { ...configRef.current, ...partial };
    configRef.current = next;
    setConfig(next);
    saveControlCenterConfig(next);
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
          updateConfig({ customBgUri: canvas.toDataURL('image/jpeg', 0.82) });
          showToast('تم تعيين خلفية مركز الإشعارات بنجاح');
        }
      };
      img.src = res;
    };
    reader.readAsDataURL(file);
  };

  const layouts: { id: ControlCenterLayoutType; titleAr: string; descAr: string }[] = [
    { id: 'CLASSIC_IOS', titleAr: 'كلاسيكي (شبكة 2×2 + منزلقات عمودية)', descAr: 'يشبه Liquid Glass و Cute Doll و Cool Metal' },
    { id: 'SPLIT_SMART', titleAr: 'ذكي مقسّم (Smart Style)', descAr: 'بطاقات Wi-Fi و Focus و Torch مع أشرطة جانبية' },
    { id: 'WIDE_PILLS', titleAr: 'بطاقات عريضة (Wide Pills)', descAr: 'أزرار أفقية كبيرة + منزلقات أفقية مريحة' },
    { id: 'COMPACT_ANDROID', titleAr: 'أندرويد مدمج (Compact Shade)', descAr: 'شريط سريع مدمج مع منزلقات أعلى الأزرار' },
  ];

  const shapes: { id: ControlTileShape; labelAr: string }[] = [
    { id: 'SQUIRCLE', labelAr: 'منحني ناعم' },
    { id: 'ROUND', labelAr: 'دائري' },
    { id: 'ROUNDED', labelAr: 'مربع مستدير' },
    { id: 'PILL', labelAr: 'كبسولي' },
  ];

  const accents = ['#38BDF8', '#2563EB', '#F472B6', '#10B981', '#F59E0B', '#EF4444', '#A855F7', '#F4F4F5'];

  return (
    <div className="min-h-screen w-full bg-[#090B10] text-white flex flex-col">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleBgUpload}
        className="hidden"
      />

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
                <Sliders className="w-4 h-4 text-[#38BDF8] shrink-0" />
                <span>تغيير مركز الإشعارات والتحكم</span>
              </h1>
              <p className="text-[11px] text-slate-400 truncate">
                {CONTROL_CENTER_THEMES.length} ثيماً · 4 أنماط تخطيط · معاينة تفاعلية حية
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !config.floatingEnabled;
              updateConfig({ floatingEnabled: next });
              showToast(
                next
                  ? 'تم تفعيل شريط مركز التحكم أعلى الشاشة داخل التطبيق'
                  : 'تم إيقاف شريط مركز التحكم العائم'
              );
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 transition whitespace-nowrap ${
              config.floatingEnabled
                ? 'bg-emerald-500 text-[#042419]'
                : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
            }`}
          >
            <Check className="w-4 h-4" />
            <span>{config.floatingEnabled ? 'مفعّل أعلى الشاشة' : 'تفعيل داخل التطبيق'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-5 max-w-6xl mx-auto space-y-5 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Live Interactive Phone Preview */}
          <section className="lg:col-span-5 space-y-3">
            <ControlCenterPanelView
              config={config}
              onToggleTile={(id) =>
                updateConfig({
                  activeTiles: { ...config.activeTiles, [id]: !config.activeTiles[id] },
                })
              }
              onChangeBrightness={(b) => updateConfig({ brightness: b })}
              onChangeVolume={(v) => {
                setVolume(v);
                setIsMuted(v <= 0.01);
                audioManager.setMuted(v <= 0.01);
                audioManager.setVolume(v);
              }}
              volume={volume}
              isMuted={isMuted}
              isPlaying={isPlaying}
              onToggleMute={() => {
                const next = !isMuted;
                setIsMuted(next);
                audioManager.setMuted(next);
              }}
              onToggleMedia={() => {
                const current = audioManager.getCurrentSource();
                if (current) {
                  audioManager.toggle(current, true);
                } else {
                  audioManager.play('synth://rain', true);
                }
              }}
            />
            <p className="text-[11px] text-center text-slate-400">
              اضغط على أي زر أو منزلق لتجربة اللوحة مباشرةً، أو انتقل إلى تبويب الإشعارات أعلى الهاتف.
            </p>
          </section>

          {/* Customization Controls */}
          <section className="lg:col-span-7 rounded-3xl bg-[#131620] border border-white/10 overflow-hidden">
            <div className="flex items-center gap-1.5 p-2.5 border-b border-white/10 bg-[#0D1018]">
              {[
                { id: 'themes' as const, label: 'الثيمات والأنواع', Icon: Sparkles },
                { id: 'layouts' as const, label: 'التخطيط والأشكال', Icon: LayoutGrid },
                { id: 'customize' as const, label: 'الخلفية والألوان', Icon: Palette },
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
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-black text-sm text-white">اختر تصميم مركز الإشعارات</h2>
                    <button
                      type="button"
                      onClick={() => {
                        saveControlCenterConfig(DEFAULT_CONFIG);
                        setConfig(DEFAULT_CONFIG);
                        showToast('تمت إعادة ضبط التصميم الافتراضي');
                      }}
                      className="text-[11px] font-bold text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      إعادة الضبط
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {CONTROL_CENTER_THEMES.map((t) => {
                      const active = config.themeId === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            updateConfig({ themeId: t.id, accentOverride: null });
                            showToast(`تم تطبيق ثيم "${t.nameAr}"`);
                          }}
                          className={`rounded-2xl overflow-hidden border text-start cursor-pointer transition ${
                            active
                              ? 'border-[#38BDF8] ring-2 ring-[#38BDF8]/30 scale-[1.02]'
                              : 'border-white/10 hover:border-white/30'
                          }`}
                        >
                          <div
                            className="h-20 p-2 flex flex-col justify-between relative"
                            style={{ background: t.backdrop }}
                          >
                            <div className="grid grid-cols-3 gap-1">
                              <span
                                className="h-4 rounded-md"
                                style={{ background: t.tileActiveBg }}
                              />
                              <span className="h-4 rounded-md" style={{ background: t.tileBg }} />
                              <span className="h-4 rounded-md" style={{ background: t.tileBg }} />
                            </div>
                            <div className="h-2 rounded-full w-3/4" style={{ background: t.sliderFillBg }} />
                            {active && (
                              <span className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-[#38BDF8] text-[#090D16] flex items-center justify-center">
                                <Check className="w-3 h-3" />
                              </span>
                            )}
                          </div>
                          <div className="p-2.5 bg-[#090B10]">
                            <div className="text-xs font-black text-white truncate">{t.nameAr}</div>
                            <div className="text-[10px] text-slate-400 truncate">{t.nameEn}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeTab === 'layouts' && (
                <div className="space-y-5">
                  <div className="space-y-2.5">
                    <h2 className="font-black text-sm text-white">أنماط التخطيط</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {layouts.map((l) => {
                        const active = config.layoutType === l.id;
                        return (
                          <button
                            key={l.id}
                            type="button"
                            onClick={() => updateConfig({ layoutType: l.id })}
                            className={`rounded-2xl p-3.5 text-start border cursor-pointer transition ${
                              active
                                ? 'bg-[#1A2438] border-[#3B82F6]'
                                : 'bg-[#090B10] border-white/10 hover:bg-white/5'
                            }`}
                          >
                            <div className="text-xs font-black text-white">{l.titleAr}</div>
                            <div className="text-[11px] text-slate-400 mt-1">{l.descAr}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <h2 className="font-black text-sm text-white">شكل الأزرار</h2>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {shapes.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => updateConfig({ tileShape: s.id })}
                          className={`rounded-xl py-2.5 text-xs font-bold border cursor-pointer transition ${
                            config.tileShape === s.id
                              ? 'bg-[#2563EB]/20 border-[#3B82F6] text-white'
                              : 'bg-[#090B10] border-white/10 text-slate-300'
                          }`}
                        >
                          {s.labelAr}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <h2 className="font-black text-sm text-white">العناصر الظاهرة</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {[
                        { key: 'showMediaPlayer' as const, label: 'مشغل الموسيقى' },
                        { key: 'showSliders' as const, label: 'أشرطة السطوع والصوت' },
                        { key: 'showNotificationsSection' as const, label: 'تبويب الإشعارات' },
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
                  </div>
                </div>
              )}

              {activeTab === 'customize' && (
                <div className="space-y-5">
                  <div className="space-y-2.5">
                    <h2 className="font-black text-sm text-white">خلفية مخصصة للوحة</h2>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-4 py-2.5 rounded-xl bg-[#090B10] hover:bg-white/10 border border-dashed border-sky-400/50 text-xs font-bold text-sky-300 inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        رفع صورة من الهاتف
                      </button>
                      {config.customBgUri && (
                        <button
                          type="button"
                          onClick={() => updateConfig({ customBgUri: null })}
                          className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 text-rose-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <ImageIcon className="w-4 h-4" />
                          إزالة الصورة
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-300">لون التمييز</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateConfig({ accentOverride: null })}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold border cursor-pointer ${
                          !config.accentOverride
                            ? 'bg-white text-black border-white'
                            : 'bg-[#090B10] text-slate-300 border-white/15'
                        }`}
                      >
                        لون الثيم
                      </button>
                      {accents.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateConfig({ accentOverride: hex })}
                          className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                            config.accentOverride === hex ? 'border-white scale-110' : 'border-white/20'
                          }`}
                          style={{ backgroundColor: hex }}
                          aria-label={hex}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-bold text-slate-300">ضبابية الزجاج (Blur)</span>
                        <span className="text-[#38BDF8] font-bold tabular-nums">{config.blurPx}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={30}
                        value={config.blurPx}
                        onChange={(e) => updateConfig({ blurPx: Number(e.target.value) })}
                        className="w-full accent-[#2563EB]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="font-bold text-slate-300">شفافية اللوحة</span>
                        <span className="text-[#38BDF8] font-bold tabular-nums">
                          {Math.round(config.opacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.6}
                        max={1}
                        step={0.02}
                        value={config.opacity}
                        onChange={(e) => updateConfig({ opacity: Number(e.target.value) })}
                        className="w-full accent-[#2563EB]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        <section className="rounded-2xl bg-[#131620] border border-white/10 p-4 text-xs text-slate-400 leading-relaxed">
          يعمل مركز الإشعارات والتحكم المخصص بالكامل داخل التطبيق (ويمكن إظهار زر السحب أعلى الشاشة من زر «تفعيل داخل التطبيق»). ملاحظة: لا تسمح المتصفحات بتعديل لوحة إشعارات نظام أندرويد الأصلية خارج التطبيق بدون صلاحيات نظام أصلية.
        </section>
      </main>
    </div>
  );
};
