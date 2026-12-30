import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  Copy,
  Cpu,
  Download,
  Eye,
  FileText,
  Globe,
  History,
  Image as ImageIcon,
  Link2,
  Loader2,
  Lock,
  Music,
  Package,
  Play,
  ShieldCheck,
  Smartphone,
  Square,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import { useApp } from '../store/AppContext';
import { MediaDownloadCategory, RealDownloadRecord, VaultMediaType } from '../types/models';
import { audioManager } from '../utils/audioManager';
import { getBlobFromDb, getBlobObjectUrl } from '../utils/indexedDbStorage';
import { formatBytesCompact, formatNumerals } from '../utils/numeralFormatter';

type FormatGroupId = 'website' | 'video' | 'audio' | 'image' | 'document' | 'app';

interface FormatOption {
  id: string;
  group: FormatGroupId;
  category: MediaDownloadCategory;
  exportExt?: string;
  shortLabel: string;
  label: string;
  description: string;
}

const FORMAT_GROUPS: {
  id: FormatGroupId;
  titleAr: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'website', titleAr: 'مواقع ونصوص', subtitle: 'TXT · HTML · PDF · JSON · MD · CSV', icon: Globe },
  { id: 'video', titleAr: 'الفيديو', subtitle: '12K · 8K · 4K · HD', icon: Video },
  { id: 'audio', titleAr: 'الصوتيات', subtitle: 'FLAC · WAV · MP3', icon: Music },
  { id: 'image', titleAr: 'الصور', subtitle: 'JPEG · PNG · TIFF', icon: ImageIcon },
  { id: 'document', titleAr: 'المستندات', subtitle: 'PDF · DOCX · TXT · ZIP', icon: FileText },
  { id: 'app', titleAr: 'التطبيقات', subtitle: 'APK · XAPK · IPA', icon: Smartphone },
];

const FORMAT_OPTIONS: FormatOption[] = [
  // 0. Website & Tool Export Formats (TXT, HTML, MHTML, MD, JSON, CSV, XML, PDF, DOC, RTF)
  { id: 'web_txt', group: 'website', category: 'WEB_PAGE', exportExt: 'txt', shortLabel: 'TXT', label: 'TXT - ملف نصي كامل للموقع (.txt)', description: 'استخراج النصوص، العناوين، تحليل الأدوات، والروابط في ملف TXT' },
  { id: 'web_html', group: 'website', category: 'WEB_PAGE', exportExt: 'html', shortLabel: 'HTML', label: 'HTML - صفحة ويب كاملة (.html)', description: 'حفظ كود الصفحة الكامل للفتح والعرض دون إنترنت' },
  { id: 'web_pdf', group: 'website', category: 'WEB_PAGE', exportExt: 'pdf', shortLabel: 'PDF', label: 'PDF - مستند PDF عربي وإنجليزي (.pdf)', description: 'تحويل محتوى الموقع وتحليله إلى مستند PDF جاهز للقراءة' },
  { id: 'web_md', group: 'website', category: 'WEB_PAGE', exportExt: 'md', shortLabel: 'MD', label: 'Markdown - نص منسق (.md)', description: 'تصدير منظم بالعناوين والروابط وقائمة الأدوات المكتشفة' },
  { id: 'web_json', group: 'website', category: 'WEB_PAGE', exportExt: 'json', shortLabel: 'JSON', label: 'JSON - بيانات وتحليل الأداة (.json)', description: 'ملف بيانات منظم يحتوي النصوص والروابط والتحليل البرمجي' },
  { id: 'web_csv', group: 'website', category: 'WEB_PAGE', exportExt: 'csv', shortLabel: 'CSV', label: 'CSV - جدول الروابط والموارد (.csv)', description: 'تصدير الروابط والأدوات المستخرجة كجدول متوافق مع Excel' },
  { id: 'web_xml', group: 'website', category: 'WEB_PAGE', exportExt: 'xml', shortLabel: 'XML', label: 'XML - مستند هيكلي (.xml)', description: 'تصدير شامل بصيغة XML القياسية للبيانات والتكامل' },
  { id: 'web_doc', group: 'website', category: 'WEB_PAGE', exportExt: 'doc', shortLabel: 'DOC', label: 'DOC - مستند Word للموقع (.doc)', description: 'تنسيق نص الموقع لفتحه وتعديله عبر برامج Word' },
  { id: 'web_rtf', group: 'website', category: 'WEB_PAGE', exportExt: 'rtf', shortLabel: 'RTF', label: 'RTF - نص منسق قياسي (.rtf)', description: 'ملف نصي منسق متوافق مع جميع محررات المستندات' },
  { id: 'web_mhtml', group: 'website', category: 'WEB_PAGE', exportExt: 'mhtml', shortLabel: 'MHTML', label: 'MHTML - أرشيف صفحة ويب (.mhtml)', description: 'حفظ نسخة أرشيفية موحدة من صفحة الويب' },

  // 1. Video qualities (144p -> 12K + Auto + WebM)
  { id: 'mp4_auto', group: 'video', category: 'VIDEO', shortLabel: 'Auto', label: 'MP4 - تلقائي (Auto)', description: 'اختيار أفضل جودة متاحة تلقائياً' },
  { id: 'mp4_6480', group: 'video', category: 'VIDEO', shortLabel: '12K', label: 'MP4 - 6480p (12K)', description: 'أعلى دقة فائقة الوضوح 12K' },
  { id: 'mp4_4320', group: 'video', category: 'VIDEO', shortLabel: '8K', label: 'MP4 - 4320p (8K)', description: 'دقة سينمائية فائقة 8K' },
  { id: 'mp4_2160', group: 'video', category: 'VIDEO', shortLabel: '4K', label: 'MP4 - 2160p (4K)', description: 'فيديو فائق الدقة 4K UHD' },
  { id: 'mp4_1440', group: 'video', category: 'VIDEO', shortLabel: '2K', label: 'MP4 - 1440p (2K)', description: 'جودة عالية جداً QHD' },
  { id: 'mp4_1080', group: 'video', category: 'VIDEO', shortLabel: '1080p', label: 'MP4 - 1080p (Full HD)', description: 'دقة كاملة متوازنة بالحجم' },
  { id: 'mp4_720', group: 'video', category: 'VIDEO', shortLabel: '720p', label: 'MP4 - 720p (HD)', description: 'عالية الدقة ومناسبة للسرعات المتوسطة' },
  { id: 'mp4_480', group: 'video', category: 'VIDEO', shortLabel: '480p', label: 'MP4 - 480p', description: 'جودة قياسية سريعة التنزيل' },
  { id: 'mp4_360', group: 'video', category: 'VIDEO', shortLabel: '360p', label: 'MP4 - 360p', description: 'توفير البيانات على الجوال' },
  { id: 'mp4_240', group: 'video', category: 'VIDEO', shortLabel: '240p', label: 'MP4 - 240p', description: 'حجم خفيف للاتصال البطيء' },
  { id: 'mp4_144', group: 'video', category: 'VIDEO', shortLabel: '144p', label: 'MP4 - 144p', description: 'أقل حجم ممكن للمعاينة السريعة' },
  { id: 'webm_orig', group: 'video', category: 'VIDEO', shortLabel: 'WEBM', label: 'WEBM / MKV - جودة أصلية', description: 'حفظ التدفق الأصلي بدون إعادة ضغط' },

  // 2. Audio qualities (Lossless FLAC / WAV + AAC + MP3 bitrates)
  { id: 'audio_flac', group: 'audio', category: 'AUDIO', shortLabel: 'FLAC', label: 'FLAC - بدون فقدان (Lossless)', description: 'أعلى نقاء صوتي بدون فقدان للبيانات' },
  { id: 'audio_wav', group: 'audio', category: 'AUDIO', shortLabel: 'WAV', label: 'WAV - صوت استوديو غير مضغوط', description: 'صوت خام مناسب للتحرير والمونتاج' },
  { id: 'audio_aac', group: 'audio', category: 'AUDIO', shortLabel: 'AAC', label: 'AAC / M4A - جودة عالية 256 kbps', description: 'كفاءة عالية وجودة ممتازة للموبايل' },
  { id: 'mp3_320', group: 'audio', category: 'AUDIO', shortLabel: '320k', label: 'MP3 - 320 كيلوبت في الثانية', description: 'أعلى جودة قياسية بصيغة MP3' },
  { id: 'mp3_256', group: 'audio', category: 'AUDIO', shortLabel: '256k', label: 'MP3 - 256 كيلوبت في الثانية', description: 'نقاء صوتي ممتاز وحجم معتدل' },
  { id: 'mp3_192', group: 'audio', category: 'AUDIO', shortLabel: '192k', label: 'MP3 - 192 كيلوبت في الثانية', description: 'توازن مثالي للاستماع اليومي' },
  { id: 'mp3_128', group: 'audio', category: 'AUDIO', shortLabel: '128k', label: 'MP3 - 128 كيلوبت في الثانية', description: 'حجم خفيف وسريع التحميل' },
  { id: 'mp3_64', group: 'audio', category: 'AUDIO', shortLabel: '64k', label: 'MP3 - 64 كيلوبت في الثانية', description: 'مناسب للمحاضرات والكتب الصوتية' },

  // 3. Image formats (JPEG, PNG, TIFF, GIF, WebP, SVG/RAW)
  { id: 'img_jpeg', group: 'image', category: 'IMAGE', shortLabel: 'JPEG', label: 'JPEG (JPG) - صور فوتوغرافية', description: 'الأكثر شيوعاً للمشاركة بحجم مضغوط متوازن' },
  { id: 'img_png', group: 'image', category: 'IMAGE', shortLabel: 'PNG', label: 'PNG - بدون فقدان مع شفافية', description: 'جودة عالية جداً للرسومات والشعارات والخلفيات الشفافة' },
  { id: 'img_tiff', group: 'image', category: 'IMAGE', shortLabel: 'TIFF', label: 'TIFF - جودة احترافية وأرشيفية', description: 'يحافظ على كامل تفاصيل الألوان للطباعة والتصميم' },
  { id: 'img_gif', group: 'image', category: 'IMAGE', shortLabel: 'GIF', label: 'GIF - صور متحركة (256 لوناً)', description: 'مناسب للرسوم التعبيرية والصور المتحركة' },
  { id: 'img_webp', group: 'image', category: 'IMAGE', shortLabel: 'WebP', label: 'WebP - جودة ويب حديثة', description: 'أصغر حجماً من JPEG/PNG مع دعم الشفافية' },
  { id: 'img_raw', group: 'image', category: 'IMAGE', shortLabel: 'SVG/RAW', label: 'SVG / RAW - دقة أصلية كاملة', description: 'ملف مصدر متجهي أو خام بدون ضغط' },

  // 4. Documents & Archives (PDF, DOC/DOCX, TXT, RTF, ODT, EPUB/MOBI, ZIP)
  { id: 'doc_pdf', group: 'document', category: 'DOCUMENT', exportExt: 'pdf', shortLabel: 'PDF', label: 'PDF - مستند محمول (.pdf)', description: 'يحافظ على التنسيق الأصلي، مناسب للطباعة والمشاركة' },
  { id: 'doc_docx', group: 'document', category: 'DOCUMENT', exportExt: 'doc', shortLabel: 'DOCX', label: 'DOC / DOCX - مستندات Word', description: 'مستندات Microsoft Word بالنصوص والجداول والصور' },
  { id: 'doc_txt', group: 'document', category: 'DOCUMENT', exportExt: 'txt', shortLabel: 'TXT', label: 'TXT - نص بسيط (.txt)', description: 'بدون تنسيق، متوافق مع جميع الأنظمة والأجهزة' },
  { id: 'doc_rtf', group: 'document', category: 'DOCUMENT', exportExt: 'rtf', shortLabel: 'RTF', label: 'RTF - نص منسق (.rtf)', description: 'متوافق مع معظم برامج تحرير النصوص' },
  { id: 'doc_odt', group: 'document', category: 'DOCUMENT', shortLabel: 'ODT', label: 'ODT - مستند مفتوح المصدر', description: 'متوافق مع LibreOffice و OpenOffice' },
  { id: 'doc_epub', group: 'document', category: 'DOCUMENT', shortLabel: 'EPUB', label: 'EPUB / MOBI - كتب إلكترونية', description: 'مخصص لأجهزة القراءة وتطبيقات الكتب الرقمية' },
  { id: 'doc_zip', group: 'document', category: 'DOCUMENT', shortLabel: 'ZIP/RAR', label: 'ZIP / RAR - أرشيف مضغوط', description: 'تنزيل حزمة الملفات المضغوطة كما هي' },

  // 5. App Packages (Android APK / XAPK / APKS / AAB + iPhone iOS IPA)
  { id: 'app_apk', group: 'app', category: 'APP_APK', shortLabel: 'APK', label: 'APK - حزمة تطبيق أندرويد', description: 'ملف تثبيت أندرويد القياسي (.apk)' },
  { id: 'app_xapk', group: 'app', category: 'APP_APK', shortLabel: 'XAPK', label: 'XAPK - تطبيق أندرويد مع البيانات', description: 'ملف حزمة شاملة تتضمن ملفات OBB (.xapk)' },
  { id: 'app_apks', group: 'app', category: 'APP_APK', shortLabel: 'APKS', label: 'APKS - حزمة تطبيقات مقسمة', description: 'مجموعة ملفات التثبيت المقسمة للأندرويد (.apks)' },
  { id: 'app_aab', group: 'app', category: 'APP_APK', shortLabel: 'AAB', label: 'AAB - Android App Bundle', description: 'حزمة النشر القياسية لتطبيقات أندرويد (.aab)' },
  { id: 'app_ipa', group: 'app', category: 'APP_APK', shortLabel: 'IPA (iPhone)', label: 'IPA - ملف تطبيق الآيفون (iOS)', description: 'حزمة تثبيت تطبيقات iPhone و iPad (.ipa)' },
];

function detectMediaGroupFromUrl(raw: string): { group: FormatGroupId; formatId: string } | null {
  const clean = raw.trim().toLowerCase();
  if (!clean || clean.length < 4) return null;

  const cleanNoQuery = clean.split('?')[0].split('#')[0];

  if (/\.(ipa)$/.test(cleanNoQuery) || /apps\.apple\.com/.test(clean)) {
    return { group: 'app', formatId: 'app_ipa' };
  }
  if (/\.(xapk)$/.test(cleanNoQuery)) return { group: 'app', formatId: 'app_xapk' };
  if (/\.(apks)$/.test(cleanNoQuery)) return { group: 'app', formatId: 'app_apks' };
  if (/\.(aab)$/.test(cleanNoQuery)) return { group: 'app', formatId: 'app_aab' };
  if (/\.(apk)$/.test(cleanNoQuery) || /(apkmirror|apkpure|uptodown|apkcombo)/.test(clean)) {
    return { group: 'app', formatId: 'app_apk' };
  }

  if (/\.(flac)$/.test(cleanNoQuery)) return { group: 'audio', formatId: 'audio_flac' };
  if (/\.(wav)$/.test(cleanNoQuery)) return { group: 'audio', formatId: 'audio_wav' };
  if (/\.(aac|m4a)$/.test(cleanNoQuery)) return { group: 'audio', formatId: 'audio_aac' };
  if (
    /\.(mp3|ogg|opus)$/.test(cleanNoQuery) ||
    /(soundcloud\.com|anghami\.com|open\.spotify\.com|audiomack\.com)/.test(clean)
  ) {
    return { group: 'audio', formatId: 'mp3_320' };
  }

  if (/\.(png)$/.test(cleanNoQuery)) return { group: 'image', formatId: 'img_png' };
  if (/\.(tiff|tif)$/.test(cleanNoQuery)) return { group: 'image', formatId: 'img_tiff' };
  if (/\.(gif)$/.test(cleanNoQuery)) return { group: 'image', formatId: 'img_gif' };
  if (/\.(webp)$/.test(cleanNoQuery)) return { group: 'image', formatId: 'img_webp' };
  if (/\.(svg|raw|dng)$/.test(cleanNoQuery)) return { group: 'image', formatId: 'img_raw' };
  if (
    /\.(jpg|jpeg|bmp|heic)$/.test(cleanNoQuery) ||
    /(unsplash\.com|pexels\.com|imgur\.com|pinterest\.com)/.test(clean)
  ) {
    return { group: 'image', formatId: 'img_jpeg' };
  }

  if (/\.(pdf)$/.test(cleanNoQuery)) return { group: 'document', formatId: 'doc_pdf' };
  if (/\.(doc|docx)$/.test(cleanNoQuery) || /docs\.google\.com/.test(clean)) {
    return { group: 'document', formatId: 'doc_docx' };
  }
  if (/\.(txt)$/.test(cleanNoQuery)) return { group: 'website', formatId: 'web_txt' };
  if (/\.(json)$/.test(cleanNoQuery)) return { group: 'website', formatId: 'web_json' };
  if (/\.(csv)$/.test(cleanNoQuery)) return { group: 'website', formatId: 'web_csv' };
  if (/\.(xml)$/.test(cleanNoQuery)) return { group: 'website', formatId: 'web_xml' };
  if (/\.(md)$/.test(cleanNoQuery)) return { group: 'website', formatId: 'web_md' };
  if (/\.(rtf)$/.test(cleanNoQuery)) return { group: 'document', formatId: 'doc_rtf' };
  if (/\.(odt)$/.test(cleanNoQuery)) return { group: 'document', formatId: 'doc_odt' };
  if (/\.(epub|mobi)$/.test(cleanNoQuery)) return { group: 'document', formatId: 'doc_epub' };
  if (/\.(zip|rar|7z)$/.test(cleanNoQuery)) return { group: 'document', formatId: 'doc_zip' };

  if (/\.(webm|mkv)$/.test(cleanNoQuery)) return { group: 'video', formatId: 'webm_orig' };
  if (/facebook\.com/.test(clean)) {
    if (/\/(share\/v|share\/r|reel|reels|watch|videos?)\b/.test(cleanNoQuery) || /[?&]v=/.test(clean)) {
      return { group: 'video', formatId: 'mp4_1080' };
    }
    if (/\/(photo|photos)\b/.test(cleanNoQuery)) {
      return { group: 'image', formatId: 'img_jpeg' };
    }
    return { group: 'website', formatId: 'web_txt' };
  }
  if (
    /\.(mp4|mov|m4v|avi|m3u8)$/.test(cleanNoQuery) ||
    /(youtube\.com|youtu\.be|tiktok\.com|instagram\.com|vimeo\.com|fb\.watch|x\.com|twitter\.com)/.test(
      clean
    )
  ) {
    return { group: 'video', formatId: 'mp4_1080' };
  }

  return { group: 'website', formatId: 'web_txt' };
}

function isSafePublicHttpUrl(raw: string): { ok: boolean; parsed?: URL; reason?: string } {
  const clean = raw.trim();
  if (!clean) return { ok: false, reason: 'أدخل رابطاً أولاً' };
  const lower = clean.toLowerCase();
  if (/^(javascript|data|file|vbscript|blob):/.test(lower)) {
    return { ok: false, reason: 'هذا النوع من الروابط غير مدعوم أو غير آمن للفحص' };
  }
  const normalized = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return { ok: false, reason: 'صيغة الرابط غير صالحة — تأكد من كتابة اسم النطاق بشكل صحيح' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, reason: 'يدعم الفحص روابط HTTP و HTTPS فقط' };
  }
  const host = parsed.hostname.toLowerCase();
  if (!host.includes('.') && host !== 'localhost') {
    return { ok: false, reason: 'أدخل اسم موقع كامل مثل example.com' };
  }
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^0\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host === '::1' ||
    host.startsWith('[::1]')
  ) {
    return { ok: false, reason: 'لا يمكن فحص العناوين المحلية أو الشبكات الخاصة' };
  }
  return { ok: true, parsed };
}

function extractExtensionFromUrl(url: URL): string {
  const match = url.pathname.toLowerCase().match(/\.([a-z0-9]{1,8})$/i);
  return match ? match[1].toUpperCase() : '';
}

function getGroupArabicLabel(group: FormatGroupId): string {
  switch (group) {
    case 'video':
      return 'فيديو';
    case 'audio':
      return 'ملف صوتي';
    case 'image':
      return 'صورة';
    case 'document':
      return 'مستند / ملف';
    case 'app':
      return 'حزمة تطبيق';
    case 'website':
    default:
      return 'موقع ويب / أداة';
  }
}

function isDirectVideoStream(url?: string | null, contentType?: string): boolean {
  if (contentType && /^video\//i.test(contentType)) return true;
  if (!url) return false;
  const clean = url.split('?')[0].split('#')[0].toLowerCase();
  return /\.(mp4|webm|mov|m4v|ogv)$/.test(clean);
}

function isDirectAudioStream(url?: string | null, contentType?: string): boolean {
  if (contentType && /^audio\//i.test(contentType)) return true;
  if (!url) return false;
  const clean = url.split('?')[0].split('#')[0].toLowerCase();
  return /\.(mp3|wav|ogg|m4a|aac|flac|opus)$/.test(clean);
}

function isDirectImageStream(url?: string | null, contentType?: string): boolean {
  if (contentType && /^image\//i.test(contentType)) return true;
  if (!url) return false;
  const clean = url.split('?')[0].split('#')[0].toLowerCase();
  return /\.(jpg|jpeg|png|webp|gif|bmp|svg|avif)$/.test(clean);
}

interface LinkAnalysisInfo {
  kindLabelAr: string;
  domain: string;
  protocol: string;
  extension: string;
  contentType: string;
  contentLength: number;
  isDirectLink: boolean;
  path: string;
  hasQuery: boolean;
  description: string;
}

interface InspectedMedia {
  sourceUrl: string;
  title: string;
  thumbnailUrl: string | null;
  directDownloadUrl: string | null;
  isDirectMedia: boolean;
  isWebPage: boolean;
  contentType?: string;
  contentLength?: number;
  linkInfo?: LinkAnalysisInfo;
}

function categoryMeta(cat: MediaDownloadCategory) {
  switch (cat) {
    case 'WEB_PAGE':
      return { label: 'موقع / نص ويب', color: '#0EA5E9', Icon: Globe };
    case 'VIDEO':
      return { label: 'فيديو', color: '#EF4444', Icon: Video };
    case 'AUDIO':
      return { label: 'صوتيات', color: '#10B981', Icon: Music };
    case 'IMAGE':
      return { label: 'صورة', color: '#A855F7', Icon: ImageIcon };
    case 'APP_APK':
      return { label: 'تطبيق (APK/IPA)', color: '#3B82F6', Icon: Package };
    case 'DOCUMENT':
    default:
      return { label: 'مستند / ملف', color: '#F59E0B', Icon: FileText };
  }
}

export const MediaDownloaderScreen: React.FC<{
  initialUrl?: string | null;
  autoInspect?: boolean;
}> = ({ initialUrl, autoInspect }) => {
  const {
    downloads,
    useArabicNumerals,
    appLanguage,
    navigateBack,
    navigateTo,
    startRealDownload,
    saveDownloadToDevice,
    removeDownloadRecord,
    importExistingBlobToVault,
    showToast,
  } = useApp();

  const isEn = appLanguage === 'en';
  const [inputUrl, setInputUrl] = useState(initialUrl || '');
  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [inspectedMedia, setInspectedMedia] = useState<InspectedMedia | null>(null);
  const [thumbFailed, setThumbFailed] = useState(false);

  const [detectedMediaGroup, setDetectedMediaGroup] = useState<FormatGroupId | null>(null);
  const [activeFormatGroup, setActiveFormatGroup] = useState<FormatGroupId>('website');
  const [selectedFormatId, setSelectedFormatId] = useState<string>('web_txt');
  const [isFormatModalOpen, setIsFormatModalOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [savedFilter, setSavedFilter] = useState<'ALL' | MediaDownloadCategory>('ALL');
  const [copiedLink, setCopiedLink] = useState(false);

  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [activeAudioSrc, setActiveAudioSrc] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{ title: string; url: string } | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{ title: string; meta: string; text?: string } | null>(null);

  useEffect(() => {
    return audioManager.subscribe((playing, src) => {
      setIsAudioPlaying(playing);
      setActiveAudioSrc(src);
    });
  }, []);

  const selectedFormat = FORMAT_OPTIONS.find((f) => f.id === selectedFormatId) ?? FORMAT_OPTIONS[0];
  const fmt = (v: string | number) => formatNumerals(v, useArabicNumerals);

  const urlCompatibility = useMemo(() => {
    const trimmed = inputUrl.trim();
    if (!trimmed) return null;
    const check = isSafePublicHttpUrl(trimmed);
    if (!check.ok || !check.parsed) {
      return { ok: false as const, message: check.reason || 'رابط غير صالح للتحليل' };
    }
    const detected = detectMediaGroupFromUrl(check.parsed.href);
    const group: FormatGroupId = detected?.group ?? 'website';
    const ext = extractExtensionFromUrl(check.parsed);
    return {
      ok: true as const,
      host: check.parsed.hostname,
      protocol: check.parsed.protocol === 'https:' ? 'HTTPS' : 'HTTP',
      extension: ext,
      group,
      typeLabel: getGroupArabicLabel(group),
      url: check.parsed.href,
    };
  }, [inputUrl]);

  const applyUrlAndDetect = (nextUrl: string) => {
    setInputUrl(nextUrl);
    if (inspectError) setInspectError(null);
    if (!nextUrl.trim()) {
      setDetectedMediaGroup(null);
      setInspectedMedia(null);
      return;
    }
    const detected = detectMediaGroupFromUrl(nextUrl);
    if (detected) {
      setDetectedMediaGroup(detected.group);
      setActiveFormatGroup(detected.group);
      setSelectedFormatId(detected.formatId);
    } else {
      setDetectedMediaGroup(null);
    }
  };

  const inspectSpecificUrl = async (targetRaw: string) => {
    const clean = targetRaw.trim();
    if (!clean) {
      showToast('أدخل أو الصق رابطاً أولاً');
      return;
    }
    const normalized = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
    const check = isSafePublicHttpUrl(normalized);
    if (!check.ok || !check.parsed) {
      const msg = check.reason || 'رابط غير صالح للتحليل';
      setInspectError(msg);
      showToast(msg);
      return;
    }
    applyUrlAndDetect(normalized);
    setIsInspecting(true);
    setInspectError(null);
    setThumbFailed(false);

    try {
      const res = await fetch('/api/media-inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: normalized }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data?.error || 'تعذر تحليل الرابط المحدد');
      }

      const inspected: InspectedMedia = {
        sourceUrl: data.sourceUrl || normalized,
        title: data.title || 'وسيط / رابط',
        thumbnailUrl: typeof data.thumbnailUrl === 'string' ? data.thumbnailUrl : null,
        directDownloadUrl: typeof data.directDownloadUrl === 'string' ? data.directDownloadUrl : null,
        isDirectMedia: Boolean(data.isDirectMedia),
        isWebPage: Boolean(data.isWebPage),
        contentType: data.contentType,
        contentLength: typeof data.contentLength === 'number' ? data.contentLength : undefined,
        linkInfo: data.linkInfo as LinkAnalysisInfo | undefined,
      };
      setInspectedMedia(inspected);

      const serverGroup = data.detectedGroup as FormatGroupId | undefined;
      if (serverGroup && FORMAT_GROUPS.some((g) => g.id === serverGroup)) {
        setDetectedMediaGroup(serverGroup);
        setActiveFormatGroup(serverGroup);
      }
      if (typeof data.defaultFormatId === 'string') {
        const matched = FORMAT_OPTIONS.find((f) => f.id === data.defaultFormatId);
        if (matched) {
          setSelectedFormatId(matched.id);
          setActiveFormatGroup(matched.group);
          setDetectedMediaGroup(matched.group);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذر تحليل الرابط';
      setInspectError(msg);
      showToast(msg);
    } finally {
      setIsInspecting(false);
    }
  };

  useEffect(() => {
    if (initialUrl && autoInspect) {
      inspectSpecificUrl(initialUrl);
    } else if (initialUrl) {
      applyUrlAndDetect(initialUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUrl, autoInspect]);

  const handleSelectFormat = (opt: FormatOption) => {
    setSelectedFormatId(opt.id);
    setActiveFormatGroup(opt.group);
    setIsFormatModalOpen(false);
  };

  const handlePaste = async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) {
        applyUrlAndDetect(txt.trim());
      }
    } catch {
      showToast('تعذر القراءة من الحافظة تلقائياً — الصق الرابط يدوياً');
    }
  };

  const resolveAudioExtractionParams = (formatId: string): { format: string; bitrate: string } => {
    switch (formatId) {
      case 'audio_flac':
        return { format: 'flac', bitrate: '320k' };
      case 'audio_wav':
        return { format: 'wav', bitrate: '320k' };
      case 'audio_aac':
        return { format: 'm4a', bitrate: '256k' };
      case 'mp3_320':
        return { format: 'mp3', bitrate: '320k' };
      case 'mp3_256':
        return { format: 'mp3', bitrate: '256k' };
      case 'mp3_128':
        return { format: 'mp3', bitrate: '128k' };
      case 'mp3_64':
        return { format: 'mp3', bitrate: '64k' };
      case 'mp3_192':
      default:
        return { format: 'mp3', bitrate: '192k' };
    }
  };

  const handleDownloadVideoAsAudio = async (
    rawTargetUrl: string,
    title?: string | null,
    thumb?: string | null,
    formatId = 'mp3_192'
  ) => {
    const clean = rawTargetUrl.trim();
    if (!/^https?:\/\//i.test(clean)) {
      showToast('أدخل رابط فيديو صالح أولاً');
      return;
    }
    const { format, bitrate } = resolveAudioExtractionParams(formatId);
    const label = `${format.toUpperCase()} (${bitrate})`;
    setIsHistoryOpen(true);
    await startRealDownload(clean, 'AUDIO', label, {
      customFileName: title || undefined,
      thumbnailUrl: thumb || null,
      exportFormat: format,
      extractAudioFromVideo: true,
      audioBitrate: bitrate,
    });
  };

  const handleGetLinkDownload = async () => {
    if (!inspectedMedia) return;
    const isWebsiteExport =
      selectedFormat.group === 'website' ||
      (inspectedMedia.isWebPage && Boolean(selectedFormat.exportExt));
    const targetUrl = isWebsiteExport
      ? inspectedMedia.sourceUrl
      : inspectedMedia.directDownloadUrl || inspectedMedia.sourceUrl;

    const wantsAudioFromVideo =
      selectedFormat.group === 'audio' &&
      (detectedMediaGroup === 'video' || isDirectVideoStream(targetUrl, inspectedMedia.contentType));

    if (wantsAudioFromVideo) {
      await handleDownloadVideoAsAudio(
        targetUrl,
        inspectedMedia.title,
        inspectedMedia.thumbnailUrl,
        selectedFormat.id
      );
      return;
    }

    setIsHistoryOpen(true);
    await startRealDownload(targetUrl, selectedFormat.category, selectedFormat.label, {
      customFileName: inspectedMedia.title,
      thumbnailUrl: inspectedMedia.thumbnailUrl,
      exportFormat: selectedFormat.exportExt || null,
      isWebPage: isWebsiteExport,
    });
  };

  const handleCopyInspectedLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      showToast('تم نسخ الرابط بنجاح');
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      showToast('تعذر نسخ الرابط تلقائياً');
    }
  };

  const handleOpenInApp = async (item: RealDownloadRecord) => {
    const localUrl = item.blobKey ? await getBlobObjectUrl(item.blobKey) : null;
    const playable = localUrl || item.originalUrl;

    if (item.category === 'VIDEO') {
      navigateTo({ name: 'VideoPlayer', videoUri: playable, videoTitle: item.fileName });
      return;
    }
    if (item.category === 'AUDIO') {
      if (isAudioPlaying && activeAudioSrc) {
        audioManager.stop();
      } else {
        audioManager.play(playable);
      }
      return;
    }
    if (item.category === 'IMAGE') {
      setPreviewImage({ title: item.fileName, url: playable });
      return;
    }

    let text: string | undefined;
    if (item.blobKey) {
      const blob = await getBlobFromDb(item.blobKey);
      if (blob) {
        const lower = item.fileName.toLowerCase();
        if (/\.(txt|json|html|htm|mhtml|xml|csv|md|rtf|doc)$/i.test(lower) || blob.type.startsWith('text/')) {
          text = (await blob.text()).slice(0, 40000);
        }
      }
    }
    setPreviewDoc({
      title: item.fileName,
      meta: `${categoryMeta(item.category).label} · ${formatBytesCompact(item.downloadedBytes, useArabicNumerals)}`,
      text,
    });
  };

  const handleMoveToVault = async (item: RealDownloadRecord) => {
    if (!item.blobKey) {
      showToast('هذا العنصر لا يحتوي على ملف محفوظ محلياً بعد');
      return;
    }
    const blob = await getBlobFromDb(item.blobKey);
    if (!blob) {
      showToast('تعذر العثور على بيانات الملف المحفوظ');
      return;
    }
    const vaultType: VaultMediaType =
      item.category === 'VIDEO' ? 'VIDEO' : item.category === 'IMAGE' ? 'PHOTO' : 'FILE';
    const ok = await importExistingBlobToVault(
      blob,
      item.fileName,
      vaultType,
      item.mimeType || blob.type || 'application/octet-stream'
    );
    showToast(ok ? 'تم نسخ الملف إلى الخزنة السرية 🔒' : 'تعذر النقل إلى الخزنة');
  };

  const filteredDownloads = downloads.filter(
    (d) => savedFilter === 'ALL' || d.category === savedFilter
  );

  const activeGroupMeta = FORMAT_GROUPS.find((g) => g.id === activeFormatGroup) ?? FORMAT_GROUPS[0];
  const activeGroupOptions = FORMAT_OPTIONS.filter((o) => o.group === activeFormatGroup);

  return (
    <div className="min-h-screen w-full bg-[#0A0B0F] text-white flex flex-col">
      {/* Full-Width Header */}
      <header className="sticky top-0 z-30 bg-[#0A0B0F]/95 backdrop-blur-md border-b border-white/10">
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
              <h1 className="font-black text-base sm:text-lg text-white truncate">مركز التنزيلات وتحليل الروابط</h1>
              <p className="text-[11px] text-slate-400 truncate">
                تحليل نوع الوسيط والرابط مباشرةً (فيديو، صوت، صور، مستندات، تطبيقات) واختيار الصيغة للتنزيل
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsHistoryOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#171820] border border-white/10 hover:border-emerald-400/50 text-xs font-extrabold text-white cursor-pointer shrink-0 transition whitespace-nowrap"
          >
            <History className="w-4 h-4 text-emerald-400" />
            <span>سجل التنزيلات</span>
            <span className="text-emerald-300 tabular-nums">{fmt(downloads.length)}</span>
          </button>
        </div>
      </header>

      {/* Full-Screen Responsive Workbench */}
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6 pb-12">
        {/* Link Input & Action Bar */}
        <section className="rounded-2xl bg-[#13141B] border border-white/10 p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex-1 rounded-xl bg-[#0A0B0F] border border-white/10 focus-within:border-emerald-500/60 px-3 py-1 flex items-center gap-2 transition">
              <Link2 className="w-4 h-4 text-slate-500 shrink-0" />
              <input
                type="url"
                value={inputUrl}
                onChange={(e) => applyUrlAndDetect(e.target.value)}
                onPaste={(e) => {
                  const pasted = e.clipboardData?.getData('text');
                  if (pasted) {
                    e.preventDefault();
                    applyUrlAndDetect(pasted.trim());
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    inspectSpecificUrl(inputUrl);
                  }
                }}
                placeholder="ألصق رابط فيديو، صوت، صورة، مستند، أو تطبيق لتحليله وتنزيله..."
                className="flex-1 min-w-0 bg-transparent py-2.5 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none"
                dir="ltr"
              />
              {inputUrl && (
                <button
                  type="button"
                  onClick={() => applyUrlAndDetect('')}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                  title="مسح"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={handlePaste}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-emerald-400 text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>لصق</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => inspectSpecificUrl(inputUrl)}
              disabled={isInspecting}
              className="py-3 px-6 rounded-xl bg-[#00B87C] hover:bg-[#059669] disabled:opacity-70 text-[#042419] font-black text-sm flex items-center justify-center gap-2 transition cursor-pointer shrink-0 whitespace-nowrap"
            >
              {isInspecting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جارٍ تجهيز الرابط والوسيط...</span>
                </>
              ) : (
                <>
                  <Cpu className="w-4 h-4" />
                  <span>الرابط والوسيط</span>
                </>
              )}
            </button>
          </div>

          {/* Live Link & Media Type Detection Banner */}
          {urlCompatibility && (
            urlCompatibility.ok ? (
              <div className="rounded-xl bg-emerald-500/12 border border-emerald-500/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-black text-emerald-300">
                      رابط متوافق — نوع الوسيط المكتشف: {urlCompatibility.typeLabel}
                    </div>
                    <div className="text-[11px] text-emerald-100/80 truncate flex flex-wrap items-center gap-1.5">
                      <span>البروتوكول: <strong dir="ltr" className="font-mono">{urlCompatibility.protocol}</strong></span>
                      {urlCompatibility.extension && (
                        <span>· الامتداد: <strong dir="ltr" className="font-mono">{urlCompatibility.extension}</strong></span>
                      )}
                      <span>· النطاق: <span dir="ltr" className="font-mono">{urlCompatibility.host}</span></span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {urlCompatibility.group === 'video' && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleDownloadVideoAsAudio(urlCompatibility.url, null, null, 'mp3_192')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Music className="w-3.5 h-3.5" />
                        <span>تنزيل كصوت MP3</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          navigateTo({
                            name: 'VideoPlayer',
                            videoUri: urlCompatibility.url,
                            videoTitle: urlCompatibility.host,
                          })
                        }
                        className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>تشغيل في المشغل</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => inspectSpecificUrl(urlCompatibility.url)}
                    disabled={isInspecting}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#042419] text-[11px] font-black cursor-pointer shrink-0 disabled:opacity-60"
                  >
                    معاينة الآن
                  </button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-amber-500/12 border border-amber-500/35 px-3.5 py-2.5 flex items-center gap-2 text-amber-200 text-xs font-semibold">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>{urlCompatibility.message}</span>
              </div>
            )
          )}

          {inspectError && (
            <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs font-medium px-3.5 py-2.5 text-center">
              {inspectError}
            </div>
          )}
        </section>

        {/* Full-Width Split Results & Deep Tool/Site Analyzer */}
        {inspectedMedia && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left / Main Column: Preview, Format Picker & Download Action */}
            <section className="lg:col-span-7 rounded-2xl bg-[#13141B] border border-emerald-500/30 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-emerald-400 font-bold">
                    {inspectedMedia.linkInfo?.kindLabelAr || getGroupArabicLabel(activeFormatGroup)}
                    {inspectedMedia.linkInfo?.domain ? ` · ${inspectedMedia.linkInfo.domain}` : ''}
                  </div>
                  <h2 className="text-base sm:text-lg font-black text-white truncate mt-0.5">
                    {inspectedMedia.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    navigateTo({
                      name: 'InAppBrowser',
                      initialUrl: inspectedMedia.sourceUrl,
                      title: inspectedMedia.title,
                    })
                  }
                  className="px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>فتح في المتصفح الداخلي</span>
                </button>
              </div>

              {/* Smart Type-Aware Media Preview */}
              {(() => {
                const candidateDirect = inspectedMedia.directDownloadUrl || inspectedMedia.sourceUrl;
                const safeDirect = isSafePublicHttpUrl(candidateDirect).ok ? candidateDirect : null;
                const isVideoDirect =
                  activeFormatGroup === 'video' &&
                  isDirectVideoStream(safeDirect, inspectedMedia.contentType);
                const isAudioDirect =
                  activeFormatGroup === 'audio' &&
                  isDirectAudioStream(safeDirect, inspectedMedia.contentType);
                const isImageType =
                  activeFormatGroup === 'image' ||
                  isDirectImageStream(inspectedMedia.directDownloadUrl, inspectedMedia.contentType);

                // 1. Direct Video -> Real video element showing start frame
                if (isVideoDirect && safeDirect) {
                  return (
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold text-rose-300 flex items-center gap-1.5">
                        <Video className="w-3.5 h-3.5" />
                        <span>معاينة بداية الفيديو الفعلية</span>
                      </div>
                      <video
                        controls
                        preload="metadata"
                        poster={inspectedMedia.thumbnailUrl || undefined}
                        src={safeDirect}
                        className="w-full max-h-72 rounded-xl bg-black border border-white/10"
                      />
                    </div>
                  );
                }

                // 2. Non-direct video (YouTube/FB/etc.) -> Poster + Play badge
                if (activeFormatGroup === 'video' && inspectedMedia.thumbnailUrl && !thumbFailed) {
                  return (
                    <div className="relative w-full aspect-video max-h-72 rounded-xl overflow-hidden bg-black border border-white/10 group">
                      <img
                        src={inspectedMedia.thumbnailUrl}
                        alt={inspectedMedia.title}
                        referrerPolicy="no-referrer"
                        onError={() => setThumbFailed(true)}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/35 flex flex-col items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            navigateTo({
                              name: 'VideoPlayer',
                              videoUri: inspectedMedia.directDownloadUrl || inspectedMedia.sourceUrl,
                              videoTitle: inspectedMedia.title,
                            })
                          }
                          className="w-14 h-14 rounded-full bg-rose-600/95 hover:bg-rose-500 text-white flex items-center justify-center shadow-xl cursor-pointer transition transform group-hover:scale-105"
                          aria-label="تشغيل الفيديو"
                        >
                          <Play className="w-6 h-6 fill-white ms-0.5" />
                        </button>
                        <span className="px-2.5 py-1 rounded-full bg-black/70 text-[10px] font-bold text-white">
                          شاشة بداية الفيديو
                        </span>
                      </div>
                    </div>
                  );
                }

                // 3. Direct Audio -> Native audio player card
                if (isAudioDirect && safeDirect) {
                  return (
                    <div className="rounded-xl bg-[#0A0B0F] border border-emerald-500/25 p-4 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                          <Music className="w-6 h-6" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] text-emerald-400 font-bold">معاينة ملف صوتي</div>
                          <div className="text-xs sm:text-sm font-black text-white truncate">
                            {inspectedMedia.title}
                          </div>
                        </div>
                      </div>
                      <audio controls preload="metadata" src={safeDirect} className="w-full" />
                    </div>
                  );
                }

                // 4. Image -> Full crisp contain preview
                if (isImageType) {
                  const imgSrc =
                    (inspectedMedia.directDownloadUrl && isSafePublicHttpUrl(inspectedMedia.directDownloadUrl).ok
                      ? inspectedMedia.directDownloadUrl
                      : null) ||
                    inspectedMedia.thumbnailUrl ||
                    safeDirect;
                  if (imgSrc && !thumbFailed) {
                    return (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold text-purple-300 flex items-center gap-1.5">
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>معاينة الصورة</span>
                        </div>
                        <div className="w-full max-h-80 rounded-xl overflow-hidden bg-black/60 border border-white/10 flex items-center justify-center">
                          <img
                            src={imgSrc}
                            alt={inspectedMedia.title}
                            referrerPolicy="no-referrer"
                            onError={() => setThumbFailed(true)}
                            className="w-full max-h-80 object-contain"
                          />
                        </div>
                      </div>
                    );
                  }
                }

                // 5. Web page / document / APK thumbnail + structured card
                if (inspectedMedia.thumbnailUrl && !thumbFailed) {
                  return (
                    <div className="relative w-full aspect-video max-h-72 rounded-xl overflow-hidden bg-[#0A0B0F] border border-white/5">
                      <img
                        src={inspectedMedia.thumbnailUrl}
                        alt={inspectedMedia.title}
                        referrerPolicy="no-referrer"
                        onError={() => setThumbFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  );
                }

                // 6. Fallback structured card when no image/media stream exists
                return (
                  <div className="rounded-xl bg-[#0A0B0F] border border-white/10 p-4 flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                      {activeFormatGroup === 'app' ? (
                        <Package className="w-6 h-6" />
                      ) : activeFormatGroup === 'document' ? (
                        <FileText className="w-6 h-6" />
                      ) : (
                        <Globe className="w-6 h-6" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-black text-white truncate">
                        {getGroupArabicLabel(activeFormatGroup)}
                        {inspectedMedia.linkInfo?.domain ? ` · ${inspectedMedia.linkInfo.domain}` : ''}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap gap-2">
                        {inspectedMedia.contentType && <span>{inspectedMedia.contentType}</span>}
                        {typeof inspectedMedia.contentLength === 'number' && inspectedMedia.contentLength > 0 && (
                          <span>
                            {formatBytesCompact(inspectedMedia.contentLength, useArabicNumerals)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {inspectedMedia.linkInfo?.description && (
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {inspectedMedia.linkInfo.description}
                </p>
              )}

              {/* Quick Format Chips for Immediate Selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">اختيار الصيغة السريعة</span>
                  <button
                    type="button"
                    onClick={() => setIsFormatModalOpen(true)}
                    className="text-xs font-bold text-emerald-400 hover:underline cursor-pointer"
                  >
                    عرض جميع الصيغ ({fmt(FORMAT_OPTIONS.length)})
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {FORMAT_OPTIONS.filter((o) => o.group === activeFormatGroup)
                    .slice(0, 8)
                    .map((opt) => {
                      const active = opt.id === selectedFormatId;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedFormatId(opt.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-emerald-500 border-emerald-400 text-[#042419]'
                              : 'bg-[#1A1C26] border-white/10 text-slate-300 hover:text-white'
                          }`}
                        >
                          {fmt(opt.shortLabel)}
                        </button>
                      );
                    })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsFormatModalOpen(true)}
                  className="w-full rounded-xl bg-[#1A1C26] hover:bg-[#222532] border border-white/10 px-4 py-3 flex items-center justify-between text-white font-bold text-xs transition cursor-pointer"
                >
                  <span className="truncate">{fmt(selectedFormat.label)}</span>
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={handleGetLinkDownload}
                  className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-200 text-black font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>تنزيل بصيغة {fmt(selectedFormat.shortLabel)}</span>
                </button>
              </div>

              {(detectedMediaGroup === 'video' ||
                activeFormatGroup === 'video' ||
                isDirectVideoStream(inspectedMedia.directDownloadUrl || inspectedMedia.sourceUrl, inspectedMedia.contentType)) && (
                <div className="rounded-xl bg-[#0A0B0F] border border-emerald-500/20 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-emerald-300 inline-flex items-center gap-1.5">
                      <Music className="w-3.5 h-3.5" />
                      <span>تنزيل رابط الفيديو على شكل صوت أو تشغيله</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        navigateTo({
                          name: 'VideoPlayer',
                          videoUri: inspectedMedia.directDownloadUrl || inspectedMedia.sourceUrl,
                          videoTitle: inspectedMedia.title,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-sky-200 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>تشغيل الفيديو في المشغل</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {[
                      { id: 'mp3_320', label: 'MP3 320k' },
                      { id: 'mp3_192', label: 'MP3 192k' },
                      { id: 'audio_aac', label: 'M4A / AAC' },
                      { id: 'audio_wav', label: 'WAV' },
                    ].map((aud) => (
                      <button
                        key={aud.id}
                        type="button"
                        onClick={() =>
                          void handleDownloadVideoAsAudio(
                            inspectedMedia.directDownloadUrl || inspectedMedia.sourceUrl,
                            inspectedMedia.title,
                            inspectedMedia.thumbnailUrl,
                            aud.id
                          )
                        }
                        className="py-2 px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-200 text-[11px] font-black inline-flex items-center justify-center gap-1 cursor-pointer transition"
                      >
                        <Music className="w-3 h-3" />
                        <span>{aud.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

            </section>

            {/* Right Column: Link & Media Type Analysis Card */}
            {inspectedMedia.linkInfo && (
              <aside className="lg:col-span-5 space-y-4">
                <div className="rounded-2xl bg-[#13141B] border border-white/10 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-black text-sm text-white">
                      <Cpu className="w-4 h-4 text-emerald-400" />
                      <span>تحليل الرابط ونوع الوسيط</span>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-bold text-emerald-300">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{inspectedMedia.linkInfo.protocol}</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-[#0A0B0F] border border-white/5 p-3">
                      <div className="text-[11px] text-slate-400">نوع الوسيط</div>
                      <div className="text-xs sm:text-sm font-black text-emerald-300 mt-0.5 truncate">
                        {inspectedMedia.linkInfo.kindLabelAr}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#0A0B0F] border border-white/5 p-3">
                      <div className="text-[11px] text-slate-400">الصيغة / الامتداد</div>
                      <div className="text-xs sm:text-sm font-black text-white mt-0.5 uppercase font-mono">
                        {inspectedMedia.linkInfo.extension || 'غير محدد'}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#0A0B0F] border border-white/5 p-3">
                      <div className="text-[11px] text-slate-400">حالة الرابط</div>
                      <div className="text-xs sm:text-sm font-black text-white mt-0.5">
                        {inspectedMedia.linkInfo.isDirectLink ? 'ملف / وسيط مباشر' : 'صفحة وسيط'}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#0A0B0F] border border-white/5 p-3">
                      <div className="text-[11px] text-slate-400">الحجم المعلن</div>
                      <div className="text-xs sm:text-sm font-black text-white mt-0.5 tabular-nums">
                        {inspectedMedia.linkInfo.contentLength > 0
                          ? formatBytesCompact(inspectedMedia.linkInfo.contentLength, useArabicNumerals)
                          : 'غير متاح'}
                      </div>
                    </div>
                    <div className="col-span-2 rounded-xl bg-[#0A0B0F] border border-white/5 p-3">
                      <div className="text-[11px] text-slate-400">النطاق (Domain)</div>
                      <div className="text-xs font-mono font-bold text-sky-300 mt-0.5 truncate" dir="ltr">
                        {inspectedMedia.linkInfo.domain}
                      </div>
                    </div>
                    <div className="col-span-2 rounded-xl bg-[#0A0B0F] border border-white/5 p-3">
                      <div className="text-[11px] text-slate-400">نوع المحتوى (MIME Type)</div>
                      <div className="text-xs font-mono text-slate-200 mt-0.5 truncate" dir="ltr">
                        {inspectedMedia.linkInfo.contentType}
                      </div>
                    </div>
                  </div>

                  {/* Full Analyzed Link with Copy Action */}
                  <div className="pt-2 border-t border-white/10 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-300">الرابط المحلل</span>
                      <button
                        type="button"
                        onClick={() => void handleCopyInspectedLink(inspectedMedia.directDownloadUrl || inspectedMedia.sourceUrl)}
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-emerald-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedLink ? 'تم النسخ' : 'نسخ الرابط'}</span>
                      </button>
                    </div>
                    <div
                      className="rounded-xl bg-[#0A0B0F] border border-white/5 p-3 text-[11px] font-mono text-slate-300 break-all max-h-24 overflow-y-auto"
                      dir="ltr"
                    >
                      {inspectedMedia.directDownloadUrl || inspectedMedia.sourceUrl}
                    </div>
                    {inspectedMedia.directDownloadUrl &&
                      inspectedMedia.directDownloadUrl !== inspectedMedia.sourceUrl && (
                        <div className="text-[11px] text-emerald-300/90">
                          تم العثور على رابط وسيط مباشر داخل هذا الرابط وجاهز للتنزيل.
                        </div>
                      )}
                  </div>
                </div>
              </aside>
            )}
          </div>
        )}
      </main>

      {/* Downloads History Side Panel (Opens on the side, not bottom) */}
      {isHistoryOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex justify-end"
          onClick={() => setIsHistoryOpen(false)}
        >
          <div
            className="w-full sm:w-[540px] max-w-full h-full bg-[#111218] border-s border-white/10 shadow-2xl text-white flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <History className="w-5 h-5 text-emerald-400" />
                <div>
                  <h3 className="font-black text-base text-white">سجل التنزيلات ({fmt(downloads.length)})</h3>
                  <p className="text-[11px] text-slate-400">جميع المواقع والملفات المحفوظة داخل التطبيق</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsHistoryOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-2.5 border-b border-white/5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'ALL', label: 'الكل' },
                  { id: 'WEB_PAGE', label: 'مواقع ويب' },
                  { id: 'VIDEO', label: 'فيديو' },
                  { id: 'AUDIO', label: 'صوت' },
                  { id: 'IMAGE', label: 'صور' },
                  { id: 'DOCUMENT', label: 'مستندات' },
                  { id: 'APP_APK', label: 'تطبيقات' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSavedFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer ${
                    savedFilter === tab.id
                      ? 'bg-white text-black'
                      : 'bg-[#191B23] text-slate-400 border border-white/5'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {filteredDownloads.length === 0 ? (
                <div className="rounded-2xl bg-[#171820] border border-white/5 p-10 text-center space-y-2">
                  <Download className="w-9 h-9 text-emerald-400 mx-auto" />
                  <div className="font-bold text-sm text-white">سجل التنزيلات فارغ حالياً</div>
                  <p className="text-xs text-slate-400">
                    قم بلصق رابط موقع أو ملف وفحصه ثم اضغط تنزيل ليظهر هنا تلقائياً.
                  </p>
                </div>
              ) : (
                filteredDownloads.map((item) => {
                  const meta = categoryMeta(item.category);
                  const IconComp = meta.Icon;
                  const progress =
                    item.totalBytes > 0 ? Math.min(100, Math.round((item.downloadedBytes * 100) / item.totalBytes)) : 0;
                  const stateColor =
                    item.state === 'COMPLETED' ? '#10B981' : item.state === 'FAILED' ? '#EF4444' : '#38BDF8';

                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-[#171820] border border-white/10 p-4 space-y-3"
                    >
                      <div className="flex items-center gap-3">
                        {item.thumbnailUrl ? (
                          <img
                            src={item.thumbnailUrl}
                            alt={item.fileName}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-xl object-cover shrink-0 border border-white/10"
                          />
                        ) : (
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: `${meta.color}22`, color: meta.color }}
                          >
                            <IconComp className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-sm text-white truncate">{item.fileName}</div>
                          <div className="text-[11px] mt-0.5 truncate" style={{ color: stateColor }}>
                            {[
                              meta.label,
                              item.quality ? fmt(item.quality) : null,
                              item.downloadedBytes > 0
                                ? formatBytesCompact(item.downloadedBytes, useArabicNumerals)
                                : null,
                              fmt(item.statusText),
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        </div>
                      </div>

                      {(item.state === 'RUNNING' || item.state === 'PENDING') && (
                        <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-emerald-400 transition-all"
                            style={{ width: `${item.totalBytes > 0 ? progress : 45}%` }}
                          />
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        {item.state === 'COMPLETED' && (
                          <button
                            type="button"
                            onClick={() => handleOpenInApp(item)}
                            className="flex-1 py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                            style={{
                              backgroundColor: `${meta.color}20`,
                              borderColor: `${meta.color}55`,
                              color: '#F1F5F9',
                            }}
                          >
                            {item.category === 'VIDEO' ? (
                              <>
                                <Play className="w-3.5 h-3.5" />
                                <span>تشغيل في المشغل</span>
                              </>
                            ) : item.category === 'AUDIO' ? (
                              <>
                                {isAudioPlaying ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                                <span>{isAudioPlaying ? 'إيقاف الصوت' : 'تشغيل داخل التطبيق'}</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                <span>عرض داخل التطبيق</span>
                              </>
                            )}
                          </button>
                        )}

                        {item.state === 'COMPLETED' && (
                          <button
                            type="button"
                            onClick={() => saveDownloadToDevice(item)}
                            className="p-2 rounded-xl bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                            title="تنزيل وحفظ على الجهاز"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        )}

                        {item.blobKey && (
                          <button
                            type="button"
                            onClick={() => handleMoveToVault(item)}
                            className="p-2 rounded-xl bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 cursor-pointer"
                            title="نسخ إلى الخزنة السرية"
                          >
                            <Lock className="w-4 h-4" />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => removeDownloadRecord(item)}
                          className="p-2 rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                          title="حذف"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Format & Quality Picker Side Panel (Includes ALL Format Groups) */}
      {isFormatModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex justify-end"
          onClick={() => setIsFormatModalOpen(false)}
        >
          <div
            className="w-full sm:w-[500px] max-w-full h-full bg-[#14151B] border-s border-white/10 shadow-2xl text-white flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div>
                <h3 className="font-black text-base text-white">كل الصيغ والجودات المتاحة</h3>
                <p className="text-[11px] text-slate-400">
                  {detectedMediaGroup
                    ? `الموصى به: ${activeGroupMeta.titleAr} · ويمكنك التبديل لأي صيغة`
                    : 'مواقع TXT/HTML/PDF · فيديو · صوتيات · صور · مستندات · تطبيقات'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormatModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-2.5 border-b border-white/5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {FORMAT_GROUPS.map((g) => {
                const IconComp = g.icon;
                const active = activeFormatGroup === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setActiveFormatGroup(g.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                      active ? 'bg-white text-black' : 'bg-[#1D1E26] text-slate-300 border border-white/5'
                    }`}
                  >
                    <IconComp className="w-3.5 h-3.5" />
                    <span>{g.titleAr}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-white/5">
              {activeGroupOptions.map((opt) => {
                const isSelected = opt.id === selectedFormatId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectFormat(opt)}
                    className={`w-full px-5 py-3.5 flex items-center justify-between gap-3 text-start transition cursor-pointer ${
                      isSelected ? 'bg-emerald-500/10' : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-extrabold text-white truncate">{fmt(opt.label)}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{fmt(opt.description)}</div>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-emerald-400 border-emerald-400 text-black' : 'border-slate-600'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen In-App Image Preview Modal */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex flex-col p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div className="flex items-center justify-between pb-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-sm text-white truncate">{previewImage.title}</h3>
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="w-9 h-9 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <img
              src={previewImage.url}
              alt={previewImage.title}
              className="max-w-full max-h-full object-contain rounded-xl"
            />
          </div>
        </div>
      )}

      {/* Full-Screen In-App Document / Website Text Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 bg-[#0A0B0F] flex flex-col p-4 sm:p-6"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="w-full h-full flex flex-col space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="min-w-0">
                <h3 className="font-black text-base text-white truncate">{previewDoc.title}</h3>
                <div className="text-xs font-bold text-emerald-400">{previewDoc.meta}</div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="w-9 h-9 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {previewDoc.text ? (
              <pre className="flex-1 overflow-y-auto rounded-2xl bg-[#13141B] border border-white/10 p-4 sm:p-6 text-xs sm:text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                {previewDoc.text}
              </pre>
            ) : (
              <p className="text-sm text-slate-400">محفوظ بأمان داخل التخزين الداخلي للتطبيق.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
