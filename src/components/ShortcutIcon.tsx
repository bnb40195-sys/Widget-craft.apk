import React from 'react';
import {
  AlarmClock,
  ArrowDownUp,
  Bluetooth,
  Bookmark,
  Calculator,
  Calendar,
  Camera,
  FileText,
  Flashlight,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Languages,
  LayoutGrid,
  MessageSquare,
  Music,
  Phone,
  Plane,
  Play,
  Settings,
  Shield,
  Smartphone,
  Terminal,
  Wifi,
  Wrench,
} from 'lucide-react';
import { IconShape } from '../types/models';

export const SHORTCUT_FRAME_STYLES = [
  { id: 'APP_LOGO', labelAr: 'شعار التطبيق' },
  { id: 'SOLID_WHITE', labelAr: 'تعبئة صلبة' },
  { id: 'WHITE_BOX', labelAr: 'مربع أبيض' },
  { id: 'CIRCLE_BADGE', labelAr: 'دائرة متدرجة' },
  { id: 'OUTLINE_ROUNDED', labelAr: 'إطار أنيق' },
  { id: 'THICK_ROUNDED', labelAr: 'إطار سميك' },
  { id: 'DOUBLE_ROUNDED', labelAr: 'إطار مزدوج' },
  { id: 'BARE_LARGE', labelAr: 'أيقونة حرة' },
] as const;

export const BRAND_APP_LOGO_LIST: {
  symbol: string;
  labelAr: string;
  defaultColor: string;
  bg: string;
}[] = [
  { symbol: 'WhatsApp', labelAr: 'واتساب', defaultColor: '#25D366', bg: '#25D366' },
  { symbol: 'Telegram', labelAr: 'تليجرام', defaultColor: '#2AABEE', bg: 'linear-gradient(135deg,#37AEE2,#1E96C8)' },
  { symbol: 'YouTube', labelAr: 'يوتيوب', defaultColor: '#FF0000', bg: '#FF0000' },
  { symbol: 'Instagram', labelAr: 'إنستغرام', defaultColor: '#E1306C', bg: 'linear-gradient(45deg,#FEDA75,#FA7E1E,#D62976,#962FBF,#4F5BD5)' },
  { symbol: 'Facebook', labelAr: 'فيسبوك', defaultColor: '#1877F2', bg: '#1877F2' },
  { symbol: 'Messenger', labelAr: 'ماسنجر', defaultColor: '#0084FF', bg: 'linear-gradient(135deg,#00B2FF,#006AFF,#A033FF,#FF5280)' },
  { symbol: 'TikTok', labelAr: 'تيك توك', defaultColor: '#111111', bg: '#0A0A0A' },
  { symbol: 'Snapchat', labelAr: 'سناب شات', defaultColor: '#FFFC00', bg: '#FFFC00' },
  { symbol: 'X', labelAr: 'إكس', defaultColor: '#0F172A', bg: '#09090B' },
  { symbol: 'Discord', labelAr: 'ديسكورد', defaultColor: '#5865F2', bg: '#5865F2' },
  { symbol: 'Spotify', labelAr: 'سبوتيفاي', defaultColor: '#1DB954', bg: '#191414' },
  { symbol: 'Netflix', labelAr: 'نتفليكس', defaultColor: '#E50914', bg: '#0B0B0D' },
  { symbol: 'Reddit', labelAr: 'ريديت', defaultColor: '#FF4500', bg: '#FF4500' },
  { symbol: 'LinkedIn', labelAr: 'لينكدإن', defaultColor: '#0A66C2', bg: '#0A66C2' },
  { symbol: 'GitHub', labelAr: 'جيت هب', defaultColor: '#181717', bg: '#181717' },
  { symbol: 'Chrome', labelAr: 'كروم', defaultColor: '#4285F4', bg: '#FFFFFF' },
  { symbol: 'Gmail', labelAr: 'جيميل', defaultColor: '#EA4335', bg: '#FFFFFF' },
  { symbol: 'GoogleMaps', labelAr: 'خرائط', defaultColor: '#34A853', bg: '#FFFFFF' },
  { symbol: 'GoogleTranslate', labelAr: 'الترجمة', defaultColor: '#4285F4', bg: '#4285F4' },
  { symbol: 'GooglePlay', labelAr: 'Play Store', defaultColor: '#01875F', bg: '#FFFFFF' },
  { symbol: 'GoogleDrive', labelAr: 'Drive', defaultColor: '#34A853', bg: '#FFFFFF' },
  { symbol: 'VLC', labelAr: 'VLC', defaultColor: '#FF8800', bg: '#1F1F23' },
  { symbol: 'Termux', labelAr: 'Termux', defaultColor: '#10B981', bg: '#0B0F14' },
  { symbol: 'Quran', labelAr: 'القرآن', defaultColor: '#059669', bg: 'linear-gradient(135deg,#047857,#064E3B)' },
  { symbol: 'Prayer', labelAr: 'الصلاة', defaultColor: '#047857', bg: 'linear-gradient(135deg,#0F766E,#064E3B)' },
  { symbol: 'Phone', labelAr: 'الهاتف', defaultColor: '#10B981', bg: 'linear-gradient(135deg,#34D399,#059669)' },
  { symbol: 'Messages', labelAr: 'الرسائل', defaultColor: '#2563EB', bg: 'linear-gradient(135deg,#60A5FA,#2563EB)' },
  { symbol: 'Camera', labelAr: 'الكاميرا', defaultColor: '#374151', bg: 'linear-gradient(135deg,#4B5563,#1F2937)' },
  { symbol: 'Gallery', labelAr: 'الصور', defaultColor: '#0EA5E9', bg: 'linear-gradient(135deg,#38BDF8,#6366F1)' },
  { symbol: 'Calculator', labelAr: 'الحاسبة', defaultColor: '#4F46E5', bg: 'linear-gradient(135deg,#6366F1,#3730A3)' },
  { symbol: 'Files', labelAr: 'الملفات', defaultColor: '#0284C7', bg: 'linear-gradient(135deg,#38BDF8,#0369A1)' },
  { symbol: 'Settings', labelAr: 'الإعدادات', defaultColor: '#64748B', bg: 'linear-gradient(135deg,#64748B,#334155)' },
  { symbol: 'Calendar', labelAr: 'التقويم', defaultColor: '#2563EB', bg: '#FFFFFF' },
  { symbol: 'Notes', labelAr: 'الملاحظات', defaultColor: '#F59E0B', bg: 'linear-gradient(135deg,#FCD34D,#F59E0B)' },
  { symbol: 'Wifi', labelAr: 'واي فاي', defaultColor: '#0A84FF', bg: '#0A84FF' },
  { symbol: 'Bluetooth', labelAr: 'بلوتوث', defaultColor: '#2563EB', bg: '#2563EB' },
  { symbol: 'Flashlight', labelAr: 'كشاف', defaultColor: '#F59E0B', bg: '#35363A' },
  { symbol: 'Airplane', labelAr: 'طيران', defaultColor: '#475569', bg: '#35363A' },
  { symbol: 'MobileData', labelAr: 'بيانات', defaultColor: '#10B981', bg: '#10B981' },
];

export const SHORTCUT_SYMBOLS_PALETTE = [
  ...BRAND_APP_LOGO_LIST.map((b) => b.symbol),
  'Ayah',
  'Tools',
  'PlayArrow',
  'Tiles',
  'Clock',
  'Translate',
  'Chat',
  'Browser',
  'Music',
  'Bookmark',
  'Shield',
  'App',
] as const;

export const SHORTCUT_COLOR_PALETTE = [
  '#25D366',
  '#2AABEE',
  '#FF0000',
  '#E1306C',
  '#1877F2',
  '#0A84FF',
  '#5865F2',
  '#10B981',
  '#F59E0B',
  '#EA580C',
  '#A855F7',
  '#0F172A',
];

const BRAND_SET = new Set(BRAND_APP_LOGO_LIST.map((b) => b.symbol));

export function isBrandAppLogo(symbol: string): boolean {
  return BRAND_SET.has(symbol);
}

export function resolveShortcutBrandSymbol(
  symbol: string,
  name?: string,
  pkg?: string,
  url?: string
): string {
  if (symbol && BRAND_SET.has(symbol)) return symbol;
  const hay = `${name || ''} ${pkg || ''} ${url || ''}`.toLowerCase();
  if (hay.includes('whatsapp') || hay.includes('واتس')) return 'WhatsApp';
  if (hay.includes('telegram') || hay.includes('تليجر') || hay.includes('تلجر')) return 'Telegram';
  if (hay.includes('youtube') || hay.includes('يوتيوب')) return 'YouTube';
  if (hay.includes('instagram') || hay.includes('انست') || hay.includes('إنست')) return 'Instagram';
  if (hay.includes('messenger') || hay.includes('ماسنجر')) return 'Messenger';
  if (hay.includes('facebook') || hay.includes('فيسبوك')) return 'Facebook';
  if (hay.includes('tiktok') || hay.includes('تيك توك') || hay.includes('musically')) return 'TikTok';
  if (hay.includes('snapchat') || hay.includes('سناب')) return 'Snapchat';
  if (hay.includes('twitter') || hay.includes('x.com') || hay.includes('تويتر')) return 'X';
  if (hay.includes('discord') || hay.includes('ديسكورد')) return 'Discord';
  if (hay.includes('spotify') || hay.includes('سبوتيفاي')) return 'Spotify';
  if (hay.includes('netflix') || hay.includes('نتفليكس')) return 'Netflix';
  if (hay.includes('reddit') || hay.includes('ريديت')) return 'Reddit';
  if (hay.includes('linkedin') || hay.includes('لينكد')) return 'LinkedIn';
  if (hay.includes('github') || hay.includes('جيت هب')) return 'GitHub';
  if (hay.includes('chrome') || hay.includes('كروم')) return 'Chrome';
  if (hay.includes('gmail') || hay.includes('mail.google') || hay.includes('جيميل')) return 'Gmail';
  if (hay.includes('maps.google') || hay.includes('خرائط')) return 'GoogleMaps';
  if (hay.includes('translate.google') || hay.includes('ترجمة')) return 'GoogleTranslate';
  if (hay.includes('play.google') || hay.includes('vending')) return 'GooglePlay';
  if (hay.includes('drive.google')) return 'GoogleDrive';
  if (hay.includes('vlc') || hay.includes('videolan')) return 'VLC';
  if (hay.includes('termux')) return 'Termux';
  if (hay.includes('quran') || hay.includes('قرآن') || hay.includes('قران')) return 'Quran';
  if (hay.includes('athan') || hay.includes('صلاة') || hay.includes('prayer')) return 'Prayer';
  if (hay.includes('dialer') || hay.includes('هاتف') || hay.includes('اتصال')) return 'Phone';
  if (hay.includes('messaging') || hay.includes('رسائل')) return 'Messages';
  if (hay.includes('camera') || hay.includes('كاميرا')) return 'Camera';
  if (hay.includes('photos') || hay.includes('معرض') || hay.includes('صور')) return 'Gallery';
  if (hay.includes('calculator') || hay.includes('حاسبة')) return 'Calculator';
  if (hay.includes('calendar') || hay.includes('تقويم')) return 'Calendar';
  if (hay.includes('files') || hay.includes('ملفات')) return 'Files';
  if (hay.includes('keep') || hay.includes('ملاحظ')) return 'Notes';
  if (hay.includes('settings.wifi') || hay.includes('واي فاي') || hay.includes('wi-fi')) return 'Wifi';
  if (hay.includes('bluetooth') || hay.includes('بلوتوث')) return 'Bluetooth';
  if (hay.includes('flashlight') || hay.includes('كشاف') || hay.includes('فلاش')) return 'Flashlight';
  if (hay.includes('airplane') || hay.includes('طيران')) return 'Airplane';
  if (hay.includes('mobiledata') || hay.includes('بيانات')) return 'MobileData';
  if (hay.includes('settings') || hay.includes('إعدادات')) return 'Settings';
  return symbol || 'App';
}

const RubElHizbSvg: React.FC<{ color: string; size: number }> = ({ color, size }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path
      d="M5.5 9.5C9 8 12.8 8.4 16 10.6C19.2 8.4 23 8 26.5 9.5V23.5C23 22 19.2 22.4 16 24.6C12.8 22.4 9 22 5.5 23.5V9.5Z"
      stroke={color}
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path d="M16 10.6V24.6" stroke={color} strokeWidth="2.1" strokeLinecap="round" />
    <path d="M9 13.8H13M9 17.4H13M19 13.8H23M19 17.4H23" stroke={color} strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);

export const BrandLogoGlyph: React.FC<{
  symbol: string;
  size: number;
  monochromeColor?: string;
}> = ({ symbol, size, monochromeColor }) => {
  const c = monochromeColor;
  switch (symbol) {
    case 'WhatsApp':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path
            d="M16 5C9.93 5 5 9.85 5 15.83c0 2.08.6 4.02 1.63 5.67L5.2 26.8l5.5-1.42A11.1 11.1 0 0 0 16 26.67c6.07 0 11-4.85 11-10.84C27 9.85 22.07 5 16 5Z"
            stroke={c || '#FFFFFF'}
            strokeWidth="2.3"
            strokeLinejoin="round"
            fill="none"
          />
          <path
            d="M12.6 11.4c-.3-.6-.6-.62-.9-.63h-.75c-.26 0-.68.1-1.03.48-.35.38-1.35 1.3-1.35 3.16s1.38 3.66 1.57 3.92c.2.26 2.66 4.2 6.57 5.72 3.25 1.27 3.91 1.02 4.62.95.7-.06 2.28-.92 2.6-1.82.32-.9.32-1.66.22-1.82-.1-.16-.36-.25-.74-.44-.39-.2-2.28-1.11-2.63-1.24-.35-.13-.61-.2-.87.2-.26.38-1 1.24-1.22 1.49-.23.26-.45.29-.84.1-.39-.2-1.63-.6-3.1-1.89-1.14-1.01-1.92-2.26-2.14-2.64-.22-.38-.02-.59.17-.78.17-.17.39-.44.58-.67.2-.22.26-.38.39-.63.13-.26.06-.48-.03-.67-.1-.2-.85-2.06-1.19-2.83Z"
            fill={c || '#FFFFFF'}
            transform="translate(1,0) scale(0.92)"
            style={{ transformOrigin: '16px 16px' }}
          />
        </svg>
      );
    case 'Telegram':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path
            d="M26.2 7.2L4.8 15.5c-.9.35-.86 1.65.06 1.94l5.42 1.7 2.08 6.4c.28.86 1.37 1.06 1.93.36l3.02-3.7 5.5 4.02c.78.57 1.88.14 2.08-.8l3.18-16.4c.2-.99-.74-1.8-1.87-1.42Z"
            fill={c || '#FFFFFF'}
          />
          {!c && <path d="M10.3 19.1l11.2-7.3-8.4 9.5-.8 4.1-2-6.3Z" fill="#BFE7FB" opacity="0.65" />}
        </svg>
      );
    case 'YouTube':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <rect x="3.5" y="7.5" width="25" height="17" rx="5.2" fill={c || '#FFFFFF'} />
          <path d="M13.5 12.2l7.2 3.8-7.2 3.8v-7.6Z" fill={c ? '#0A0B0F' : '#FF0000'} />
        </svg>
      );
    case 'Instagram':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <rect x="6" y="6" width="20" height="20" rx="6" stroke={c || '#FFFFFF'} strokeWidth="2.4" />
          <circle cx="16" cy="16" r="4.6" stroke={c || '#FFFFFF'} strokeWidth="2.4" />
          <circle cx="21.8" cy="10.2" r="1.5" fill={c || '#FFFFFF'} />
        </svg>
      );
    case 'Facebook':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path
            d="M18.3 27V17.4h3.2l.5-3.8h-3.7v-2.4c0-1.1.3-1.8 1.9-1.8h2V6c-.4-.05-1.6-.15-3-.15-3 0-5 1.82-5 5.15v2.6H11v3.8h3.2V27h4.1Z"
            fill={c || '#FFFFFF'}
          />
        </svg>
      );
    case 'Messenger':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path
            d="M16 5.5C9.9 5.5 5 10 5 15.6c0 3.2 1.6 6 4.1 7.8v3.8l3.7-2c1 .3 2.1.4 3.2.4 6.1 0 11-4.5 11-10.1S22.1 5.5 16 5.5Z"
            fill={c || '#FFFFFF'}
          />
          <path
            d="M9.6 18.6l4.6-4.9 3 2.4 5.2-2.4-4.7 5-2.9-2.4-5.2 2.3Z"
            fill={c ? '#0A0B0F' : '#0084FF'}
          />
        </svg>
      );
    case 'TikTok':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path
            d="M18.7 6v12.8a3.8 3.8 0 1 1-2.8-3.65v-3.2a7 7 0 1 0 6 6.9V12.5a8.6 8.6 0 0 0 4.6 1.35v-3.2a5.5 5.5 0 0 1-4.6-4.65h-3.2Z"
            fill={c || '#25F4EE'}
            transform="translate(-1,-0.6)"
          />
          {!c && (
            <path
              d="M18.7 6v12.8a3.8 3.8 0 1 1-2.8-3.65v-3.2a7 7 0 1 0 6 6.9V12.5a8.6 8.6 0 0 0 4.6 1.35v-3.2a5.5 5.5 0 0 1-4.6-4.65h-3.2Z"
              fill="#FE2C55"
              transform="translate(1,0.6)"
            />
          )}
          <path
            d="M18.7 6v12.8a3.8 3.8 0 1 1-2.8-3.65v-3.2a7 7 0 1 0 6 6.9V12.5a8.6 8.6 0 0 0 4.6 1.35v-3.2a5.5 5.5 0 0 1-4.6-4.65h-3.2Z"
            fill={c || '#FFFFFF'}
          />
        </svg>
      );
    case 'Snapchat':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path
            d="M16 6c-3.6 0-5.8 2.5-5.8 5.9 0 1.4.2 2.4.2 2.8-.6.3-1.4.2-1.8.6-.3.3-.1.9.4 1.1.7.3 1.4.5 1.3 1.1-.2 1.2-1.6 3.1-4.2 3.8-.5.1-.5.8.1 1 .9.3 2 .4 2.4.7.3.2.2 1 .6 1.2.6.2 1.8-.3 3.2.2 1.1.4 2.2 1.6 3.6 1.6s2.5-1.2 3.6-1.6c1.4-.5 2.6 0 3.2-.2.4-.2.3-1 .6-1.2.4-.3 1.5-.4 2.4-.7.6-.2.6-.9.1-1-2.6-.7-4-2.6-4.2-3.8-.1-.6.6-.8 1.3-1.1.5-.2.7-.8.4-1.1-.4-.4-1.2-.3-1.8-.6 0-.4.2-1.4.2-2.8C21.8 8.5 19.6 6 16 6Z"
            fill={c || '#FFFFFF'}
            stroke={c || '#000000'}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'X':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path
            d="M6.5 6.5h4.9l5.2 7.2 6.1-7.2h2.7l-7.6 8.9 8.1 10.1H21l-5.6-7.7-6.6 7.7H6.1l8-9.3-7.6-9.7Zm4 2l11.2 15h1.5L12 8.5h-1.5Z"
            fill={c || '#FFFFFF'}
          />
        </svg>
      );
    case 'Discord':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path
            d="M23.6 9.5a15.8 15.8 0 0 0-3.9-1.2l-.5 1a14 14 0 0 0-6.4 0l-.5-1A15.8 15.8 0 0 0 8.4 9.5C5.9 13.2 5.2 16.8 5.6 20.4a16 16 0 0 0 4.8 2.4l1-1.6a10.4 10.4 0 0 1-1.6-.8l.4-.3c3.1 1.4 6.5 1.4 9.6 0l.4.3c-.5.3-1 .6-1.6.8l1 1.6a16 16 0 0 0 4.8-2.4c.4-4.2-.7-7.7-2.8-10.9ZM12.7 18.2c-.9 0-1.7-.9-1.7-1.9s.7-1.9 1.7-1.9c.9 0 1.7.9 1.7 1.9 0 1-.7 1.9-1.7 1.9Zm6.6 0c-.9 0-1.7-.9-1.7-1.9s.7-1.9 1.7-1.9c.9 0 1.7.9 1.7 1.9 0 1-.7 1.9-1.7 1.9Z"
            fill={c || '#FFFFFF'}
          />
        </svg>
      );
    case 'Spotify':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <circle cx="16" cy="16" r="11" fill={c ? 'none' : '#1DB954'} stroke={c || 'none'} strokeWidth="2" />
          <path d="M10.2 12.6c4.2-1.2 8.7-.9 12.1 1" stroke={c || '#121212'} strokeWidth="2.3" strokeLinecap="round" />
          <path d="M11 16.2c3.5-1 7.2-.7 10 .9" stroke={c || '#121212'} strokeWidth="2.1" strokeLinecap="round" />
          <path d="M11.8 19.6c2.8-.7 5.7-.5 8 .8" stroke={c || '#121212'} strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'Netflix':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path d="M10 6h4v20h-4V6Z" fill={c || '#B20710'} />
          <path d="M18 6h4v20h-4V6Z" fill={c || '#B20710'} />
          <path d="M10 6h4l8 20h-4L10 6Z" fill={c || '#E50914'} />
        </svg>
      );
    case 'Reddit':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <ellipse cx="16" cy="18.2" rx="8.5" ry="6" fill={c || '#FFFFFF'} />
          <circle cx="12.7" cy="17.5" r="1.4" fill={c ? '#0A0B0F' : '#FF4500'} />
          <circle cx="19.3" cy="17.5" r="1.4" fill={c ? '#0A0B0F' : '#FF4500'} />
          <path d="M13 21.2c1.8 1.2 4.2 1.2 6 0" stroke={c ? '#0A0B0F' : '#FF4500'} strokeWidth="1.7" strokeLinecap="round" />
          <path d="M16 12.2l1.8-4.5 4.2 1" stroke={c || '#FFFFFF'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="22.8" cy="8.9" r="1.6" fill={c || '#FFFFFF'} />
          <circle cx="7.8" cy="15.2" r="2.2" fill={c || '#FFFFFF'} />
          <circle cx="24.2" cy="15.2" r="2.2" fill={c || '#FFFFFF'} />
        </svg>
      );
    case 'LinkedIn':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <circle cx="10.2" cy="10.2" r="2.1" fill={c || '#FFFFFF'} />
          <rect x="8.3" y="13.8" width="3.8" height="11" rx="0.8" fill={c || '#FFFFFF'} />
          <path
            d="M14.8 13.8h3.6v1.6c.7-1.1 2-1.9 3.7-1.9 3 0 4.3 2 4.3 5.2v6.1h-3.8v-5.3c0-1.6-.6-2.7-2-2.7-1.4 0-2 1-2 2.7v5.3h-3.8v-11Z"
            fill={c || '#FFFFFF'}
          />
        </svg>
      );
    case 'GitHub':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path
            d="M16 5.5c-5.8 0-10.5 4.7-10.5 10.5 0 4.6 3 8.6 7.2 10 .5.1.7-.2.7-.5v-1.8c-2.9.6-3.5-1.2-3.5-1.2-.5-1.2-1.2-1.5-1.2-1.5-1-.7.1-.7.1-.7 1.1.1 1.6 1.1 1.6 1.1.9 1.6 2.5 1.1 3.1.9.1-.7.4-1.1.7-1.4-2.3-.3-4.8-1.2-4.8-5.2 0-1.1.4-2.1 1.1-2.8-.1-.3-.5-1.3.1-2.7 0 0 .9-.3 2.9 1.1a10 10 0 0 1 5.2 0c2-1.4 2.9-1.1 2.9-1.1.6 1.4.2 2.4.1 2.7.7.7 1.1 1.7 1.1 2.8 0 4-2.5 4.9-4.8 5.2.4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5 4.2-1.4 7.2-5.4 7.2-10C26.5 10.2 21.8 5.5 16 5.5Z"
            fill={c || '#FFFFFF'}
          />
        </svg>
      );
    case 'Chrome':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <circle cx="16" cy="16" r="11" fill={c ? 'none' : '#FBBC05'} stroke={c || 'none'} strokeWidth="2" />
          {!c && (
            <>
              <path d="M6.4 10.6A11 11 0 0 1 25.5 10.5H16l-4.7 8.1-4.9-8Z" fill="#EA4335" />
              <path d="M6.4 10.6A11 11 0 0 0 15.8 27l4.9-8.5-4.7-2.5-4.7 2.6-4.9-8Z" fill="#34A853" />
              <path d="M16 10.5h9.5A11 11 0 0 1 15.8 27l4.9-8.5L16 10.5Z" fill="#FBBC05" />
            </>
          )}
          <circle cx="16" cy="16" r="4.8" fill={c || '#4285F4'} stroke={c ? 'none' : '#FFFFFF'} strokeWidth="2" />
        </svg>
      );
    case 'Gmail':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path d="M6 10.5v12.5a1.5 1.5 0 0 0 1.5 1.5H10V15l6 4.5 6-4.5v9.5h2.5A1.5 1.5 0 0 0 26 23V10.5l-10 7.5-10-7.5Z" fill={c || '#EA4335'} />
          {!c && (
            <>
              <path d="M6 10.5v12.5a1.5 1.5 0 0 0 1.5 1.5H10V15l-4-4.5Z" fill="#4285F4" />
              <path d="M26 10.5v12.5a1.5 1.5 0 0 1-1.5 1.5H22V15l4-4.5Z" fill="#34A853" />
              <path d="M6 10.5a2 2 0 0 1 3.2-1.6L16 14l6.8-5.1A2 2 0 0 1 26 10.5l-10 7.5-10-7.5Z" fill="#EA4335" />
            </>
          )}
        </svg>
      );
    case 'GoogleMaps':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path
            d="M16 5c-4.97 0-9 3.92-9 8.75 0 6.56 9 13.75 9 13.75s9-7.19 9-13.75C25 8.92 20.97 5 16 5Z"
            fill={c || '#EA4335'}
          />
          {!c && (
            <path
              d="M16 5c4.97 0 9 3.92 9 8.75 0 6.56-9 13.75-9 13.75V5Z"
              fill="#34A853"
              opacity="0.92"
            />
          )}
          <circle cx="16" cy="13.5" r="3.6" fill={c ? '#0A0B0F' : '#FFFFFF'} />
        </svg>
      );
    case 'GoogleTranslate':
      return <Languages size={size * 0.72} color={c || '#FFFFFF'} strokeWidth={2.2} />;
    case 'GooglePlay':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path d="M8 6.5v19l11-9.5L8 6.5Z" fill={c || '#4285F4'} />
          <path d="M8 6.5L19 16l4-3.5L10.3 5.2A1.6 1.6 0 0 0 8 6.5Z" fill={c || '#34A853'} />
          <path d="M8 25.5L19 16l4 3.5-12.7 7.3A1.6 1.6 0 0 1 8 25.5Z" fill={c || '#EA4335'} />
          <path d="M19 16l4-3.5 3.1 1.8a2 2 0 0 1 0 3.4L23 19.5 19 16Z" fill={c || '#FBBC05'} />
        </svg>
      );
    case 'GoogleDrive':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path d="M12.5 7h7l7 12h-7l-7-12Z" fill={c || '#FBBC05'} />
          <path d="M12.5 7L5.5 19l3.5 6 7-12L12.5 7Z" fill={c || '#34A853'} />
          <path d="M9 25h14l3.5-6h-14L9 25Z" fill={c || '#4285F4'} />
        </svg>
      );
    case 'VLC':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path d="M16 5l5.5 16h-11L16 5Z" fill={c || '#FF8800'} />
          <path d="M13.5 12h5l1.1 3.3h-7.2L13.5 12Z" fill={c ? '#0A0B0F' : '#FFFFFF'} />
          <path d="M7.5 21h17l1.8 4.5H5.7L7.5 21Z" fill={c || '#FF6600'} />
        </svg>
      );
    case 'Termux':
      return <Terminal size={size * 0.72} color={c || '#10B981'} strokeWidth={2.4} />;
    case 'Quran':
      return <RubElHizbSvg color={c || '#FDE68A'} size={size * 0.85} />;
    case 'Prayer':
      return (
        <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <path d="M16 6c-3 4-7 6-7 11v8h14v-8c0-5-4-7-7-11Z" fill={c || '#FDE68A'} />
          <path d="M13 25v-5a3 3 0 0 1 6 0v5h-6Z" fill={c ? '#0A0B0F' : '#064E3B'} />
          <circle cx="16" cy="4.8" r="1.2" fill={c || '#FDE68A'} />
        </svg>
      );
    case 'Ayah':
      return <RubElHizbSvg color={c || '#FFFFFF'} size={size * 0.85} />;
    case 'Phone':
      return <Phone size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.2} />;
    case 'Messages':
      return <MessageSquare size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.2} />;
    case 'Camera':
      return <Camera size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.2} />;
    case 'Gallery':
      return <ImageIcon size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.2} />;
    case 'Calculator':
      return <Calculator size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.2} />;
    case 'Files':
      return <FolderOpen size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.2} />;
    case 'Settings':
      return <Settings size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.2} />;
    case 'Calendar':
      return <Calendar size={size * 0.68} color={c || '#2563EB'} strokeWidth={2.2} />;
    case 'Notes':
      return <FileText size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.2} />;
    case 'Wifi':
      return <Wifi size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.3} />;
    case 'Bluetooth':
      return <Bluetooth size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.3} />;
    case 'Flashlight':
      return <Flashlight size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.2} />;
    case 'Airplane':
      return <Plane size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.2} />;
    case 'MobileData':
      return <ArrowDownUp size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.3} />;
    case 'Tools':
      return <Wrench size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.1} />;
    case 'PlayArrow':
      return <Play size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.1} />;
    case 'Tiles':
      return <LayoutGrid size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.1} />;
    case 'Clock':
      return <AlarmClock size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.1} />;
    case 'Translate':
      return <Languages size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.1} />;
    case 'Chat':
      return <MessageSquare size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.1} />;
    case 'Browser':
      return <Globe size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.1} />;
    case 'Music':
      return <Music size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.1} />;
    case 'Bookmark':
      return <Bookmark size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.1} />;
    case 'Shield':
      return <Shield size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.1} />;
    default:
      return <Smartphone size={size * 0.68} color={c || '#FFFFFF'} strokeWidth={2.1} />;
  }
};

export const ShortcutSymbolRender: React.FC<{
  symbol: string;
  color?: string;
  size?: number;
}> = ({ symbol, color = '#FFFFFF', size = 24 }) => {
  return <BrandLogoGlyph symbol={symbol} size={size} monochromeColor={color} />;
};

function getShapeRadiusClass(iconShape?: IconShape): string {
  switch (iconShape) {
    case 'SQUIRCLE':
      return 'rounded-[26%]';
    case 'ROUNDED_SQUARE':
      return 'rounded-xl';
    case 'ROUND':
      return 'rounded-full';
    case 'NEON_GLOW':
      return 'rounded-2xl';
    case 'HEXAGON':
      return 'rounded-2xl';
    default:
      return 'rounded-[24%]';
  }
}

export const ShortcutStyledCircleAvatar: React.FC<{
  iconColor: string;
  iconSymbol: string;
  iconStyle: string;
  iconShape?: IconShape;
  customIconUri?: string | null;
  shortcutName?: string;
  packageName?: string;
  externalUrl?: string;
  size?: number;
  isDualApp?: boolean;
}> = ({
  iconColor,
  iconSymbol,
  iconStyle,
  iconShape,
  customIconUri,
  shortcutName,
  packageName,
  externalUrl,
  size = 54,
  isDualApp = false,
}) => {
  const effectiveSymbol = resolveShortcutBrandSymbol(iconSymbol, shortcutName, packageName, externalUrl);
  const brandMeta = BRAND_APP_LOGO_LIST.find((b) => b.symbol === effectiveSymbol);
  const shapeClass = getShapeRadiusClass(iconShape);

  const renderInner = () => {
    // 1. User's custom app logo image picked from phone or fetched URL
    if (customIconUri && customIconUri.trim()) {
      return (
        <div
          className={`w-full h-full ${shapeClass} overflow-hidden shadow-md border border-white/15 bg-[#1E202B]`}
          style={iconShape === 'HEXAGON' ? { clipPath: 'polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0% 50%)' } : undefined}
        >
          <img src={customIconUri} alt={shortcutName || ''} className="w-full h-full object-cover" />
        </div>
      );
    }

    // 2. Authentic full-color app logo badge (APP_LOGO style OR brand logo with default style)
    const shouldRenderOfficialLogo =
      (iconStyle === 'APP_LOGO' || (brandMeta && (iconStyle === 'BARE_LARGE' || iconStyle === 'SOLID_WHITE'))) &&
      brandMeta;

    if (shouldRenderOfficialLogo && brandMeta) {
      const isWhiteBg = brandMeta.bg.toUpperCase() === '#FFFFFF';
      return (
        <div
          className={`w-full h-full ${shapeClass} flex items-center justify-center shadow-lg ${
            isWhiteBg ? 'border border-slate-200/80' : 'border border-white/10'
          }`}
          style={{
            background: brandMeta.bg,
            ...(iconShape === 'HEXAGON'
              ? { clipPath: 'polygon(25% 5%, 75% 5%, 100% 50%, 75% 95%, 25% 95%, 0% 50%)' }
              : {}),
          }}
        >
          <BrandLogoGlyph symbol={effectiveSymbol} size={Math.round(size * 0.66)} />
        </div>
      );
    }

    const innerSize = Math.round(size * 0.52);
    switch (iconStyle) {
      case 'WHITE_BOX':
        return (
          <div
            className={`w-full h-full ${shapeClass} bg-white flex items-center justify-center shadow-md`}
            style={{ border: `2px solid ${iconColor}` }}
          >
            <ShortcutSymbolRender symbol={effectiveSymbol} color={iconColor} size={innerSize} />
          </div>
        );
      case 'SOLID_WHITE':
        return (
          <div
            className={`w-full h-full ${shapeClass} flex items-center justify-center shadow-md`}
            style={{ backgroundColor: iconColor }}
          >
            <ShortcutSymbolRender symbol={effectiveSymbol} color="#FFFFFF" size={innerSize} />
          </div>
        );
      case 'OUTLINE_ROUNDED':
        return (
          <div
            className={`w-full h-full ${shapeClass} flex items-center justify-center`}
            style={{
              backgroundColor: `${iconColor}1F`,
              border: `2px solid ${iconColor}`,
            }}
          >
            <ShortcutSymbolRender symbol={effectiveSymbol} color={iconColor} size={innerSize} />
          </div>
        );
      case 'THICK_ROUNDED':
        return (
          <div
            className={`w-full h-full ${shapeClass} flex items-center justify-center`}
            style={{
              backgroundColor: `${iconColor}2A`,
              border: `3.5px solid ${iconColor}`,
            }}
          >
            <ShortcutSymbolRender symbol={effectiveSymbol} color="#FFFFFF" size={innerSize} />
          </div>
        );
      case 'DOUBLE_ROUNDED':
        return (
          <div
            className={`w-full h-full ${shapeClass} p-1 flex items-center justify-center`}
            style={{
              border: `1.5px solid ${iconColor}`,
              backgroundColor: `${iconColor}14`,
            }}
          >
            <div
              className={`w-full h-full ${shapeClass} flex items-center justify-center`}
              style={{
                border: `1.5px solid ${iconColor}AA`,
                backgroundColor: `${iconColor}33`,
              }}
            >
              <ShortcutSymbolRender symbol={effectiveSymbol} color="#FFFFFF" size={Math.round(innerSize * 0.88)} />
            </div>
          </div>
        );
      case 'CIRCLE_BADGE':
        return (
          <div
            className="w-full h-full rounded-full flex items-center justify-center shadow-lg"
            style={{
              background: `linear-gradient(135deg, ${iconColor}, #0F172A)`,
              border: `2px solid ${iconColor}CC`,
            }}
          >
            <ShortcutSymbolRender symbol={effectiveSymbol} color="#FFFFFF" size={innerSize} />
          </div>
        );
      case 'BARE_SMALL':
        return (
          <div
            className="w-full h-full rounded-full flex items-center justify-center"
            style={{ backgroundColor: `${iconColor}24` }}
          >
            <ShortcutSymbolRender symbol={effectiveSymbol} color={iconColor} size={Math.round(size * 0.44)} />
          </div>
        );
      case 'APP_LOGO':
      case 'BARE_LARGE':
      default:
        return (
          <div
            className={`w-full h-full ${shapeClass} flex items-center justify-center`}
            style={{
              background: `radial-gradient(circle at 30% 30%, ${iconColor}50, ${iconColor}22)`,
              border: `1.5px solid ${iconColor}80`,
            }}
          >
            <ShortcutSymbolRender symbol={effectiveSymbol} color="#FFFFFF" size={Math.round(size * 0.54)} />
          </div>
        );
    }
  };

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {renderInner()}
      {isDualApp && (
        <span className="absolute -bottom-0.5 -end-0.5 w-4 h-4 rounded-full bg-amber-500 text-[#090D16] text-[9px] font-black flex items-center justify-center border border-[#090D16]">
          2
        </span>
      )}
    </div>
  );
};
