import {
  AppShortcut,
  MediaQualitySpec,
  WidgetConfig,
} from '../types/models';
import { WADIGET_CATALOG } from './wadigetCatalog';

export interface OfflineQuote {
  arabic: string;
  english: string;
  author: string;
}

export interface OfflineAyah {
  ayahText: string;
  surahName: string;
  ayahNumber: number;
  themeNote: string;
}

export interface OfflineHistoryEvent {
  title: string;
  date: string;
  year: string;
  description: string;
  category: string;
}

export const OFFLINE_QUOTES: OfflineQuote[] = [
  {
    arabic: 'لا تحسبن المجد تمراً أنت آكله، لن تبلغ المجد حتى تلعق الصبرا.',
    english: 'Great triumphs require great perseverance.',
    author: 'أبو تمام',
  },
  {
    arabic: 'وما نيل المطالب بالتمني، ولكن تؤخذ الدنيا غلاباً.',
    english: 'Aspirations are achieved by bold effort, not wishing.',
    author: 'أحمد شوقي',
  },
  {
    arabic: 'تفاءل بما تهوى يكن، فالعين ترى ما في القلب.',
    english: 'Optimism shapes the path to reality.',
    author: 'حكمة عربية',
  },
  {
    arabic: 'الوقت كالسيف إن لم تقطعه قطعك.',
    english: 'Time is a sword; master it before it cuts.',
    author: 'مثل عربي',
  },
  {
    arabic: 'من جدّ وجد، ومن زرع حصد، ومن سار على الدرب وصل.',
    english: 'He who strives succeeds, and he who persists arrives.',
    author: 'مثل عربي',
  },
  {
    arabic: 'ابدأ من حيث أنت، واستخدم ما لديك، وافعل ما تستطيع.',
    english: 'Start where you are, use what you have, do what you can.',
    author: 'آرثر آش',
  },
  {
    arabic: 'التركيز سر الإنجاز، ودقيقة انتباه تعادل ساعة تشتت.',
    english: 'Deep focus multiplies your daily output exponentially.',
    author: 'رواد الإنتاجية',
  },
];

export const DAILY_AYAHS: OfflineAyah[] = [
  { ayahText: 'يَا أَيُّهَا النَّاسُ أَنتُمُ الْفُقَرَاءُ إِلَى اللَّهِ ۖ وَاللَّهُ هُوَ الْغَنِيُّ الْحَمِيدُ', surahName: 'سورة فاطر', ayahNumber: 15, themeNote: 'تذكير بافتقار العبد الدائم إلى الله الغني الحميد' },
  { ayahText: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا', surahName: 'سورة الشرح', ayahNumber: 6, themeNote: 'بشرى وتطمين بأن مع كل ضيق فرجاً قريباً' },
  { ayahText: 'وَقُل رَّبِّ زِدْنِي عِلْمًا', surahName: 'سورة طه', ayahNumber: 114, themeNote: 'دعاء مبارك لطلب العلم والتوفيق' },
  { ayahText: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ', surahName: 'سورة الرعد', ayahNumber: 28, themeNote: 'سكينة النفس وراحة الفؤاد بذكر الله' },
  { ayahText: 'وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ', surahName: 'سورة الطلاق', ayahNumber: 3, themeNote: 'كفاية الله لمن وكل أمره إليه بصدق' },
  { ayahText: 'وَاصْبِرْ لِحُكْمِ رَبِّكَ فَإِنَّكَ بِأَعْيُنِنَا', surahName: 'سورة الطور', ayahNumber: 48, themeNote: 'معية الله وحفظه ورعايته للصابرين' },
  { ayahText: 'فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ', surahName: 'سورة البقرة', ayahNumber: 152, themeNote: 'شرف عظيم أن يذكرك الله تعالى في ملأ خير منهم' },
  { ayahText: 'وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ ۖ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ', surahName: 'سورة البقرة', ayahNumber: 186, themeNote: 'قرب الله وإجابته لدعاء عباده' },
];

export interface QuranSurahTrack {
  id: string;
  surahName: string;
  reciterName: string;
  audioUrl: string;
}

export const QURAN_SURAH_PLAYLIST: QuranSurahTrack[] = [
  { id: 'yaseen', surahName: 'سورة يس', reciterName: 'مشاري راشد العفاسي', audioUrl: 'https://server8.mp3quran.net/afs/036.mp3' },
  { id: 'fatihah', surahName: 'سورة الفاتحة', reciterName: 'مشاري راشد العفاسي', audioUrl: 'https://server8.mp3quran.net/afs/001.mp3' },
  { id: 'mulk', surahName: 'سورة الملك', reciterName: 'مشاري راشد العفاسي', audioUrl: 'https://server8.mp3quran.net/afs/067.mp3' },
  { id: 'rahman', surahName: 'سورة الرحمن', reciterName: 'مشاري راشد العفاسي', audioUrl: 'https://server8.mp3quran.net/afs/055.mp3' },
  { id: 'kahf', surahName: 'سورة الكهف', reciterName: 'مشاري راشد العفاسي', audioUrl: 'https://server8.mp3quran.net/afs/018.mp3' },
  { id: 'waqiah', surahName: 'سورة الواقعة', reciterName: 'مشاري راشد العفاسي', audioUrl: 'https://server8.mp3quran.net/afs/056.mp3' },
  { id: 'ikhlas', surahName: 'سورة الإخلاص', reciterName: 'مشاري راشد العفاسي', audioUrl: 'https://server8.mp3quran.net/afs/112.mp3' },
];

export const HISTORICAL_EVENTS: OfflineHistoryEvent[] = [
  {
    title: 'فتح مكة المكرمة',
    date: '20 رمضان 8 هـ',
    year: '630 م',
    description: 'أعظم انتصارات المسلمين بقيادة رسول الله ﷺ، وتطهير البيت الحرام وإعلان العفو العام: اذهبوا فأنتم الطلقاء.',
    category: 'غزوات وبطولات إسلامية',
  },
  {
    title: 'معركة حطين وتحرير القدس',
    date: '26 ربيع الثاني 583 هـ',
    year: '1187 م',
    description: 'انتصار القائد العظيم صلاح الدين الأيوبي في معركة حطين الخالدة وتحرير بيت المقدس والمسجد الأقصى المبارك.',
    category: 'تاريخ إسلامي مجيد',
  },
  {
    title: 'معركة عين جالوت',
    date: '25 رمضان 658 هـ',
    year: '1260 م',
    description: 'انتصار جيش المسلمين بقيادة سيف الدين قطز والظاهر بيبرس على التتار وإنقاذ العالم الإسلامي والحضارة الإنسانية.',
    category: 'انتصارات حاسمة',
  },
  {
    title: 'فتح القسطنطينية',
    date: '20 جمادى الأولى 857 هـ',
    year: '1453 م',
    description: 'تحقق بشارة النبي ﷺ بفتح القسطنطينية على يد السلطان العثماني محمد الفاتح رحمه الله.',
    category: 'فتوحات كبرى',
  },
  {
    title: 'تأسيس جامع الأزهر الشريف',
    date: '7 رمضان 361 هـ',
    year: '972 م',
    description: 'افتتاح الجامع الأزهر في القاهرة ليصبح منارة للعلم الشرعي واللغة العربية وحصناً للأمة الإسلامية عبر القرون.',
    category: 'حضارة وعمارة إسلامية',
  },
  {
    title: 'معركة اليرموك الخالدة',
    date: '5 رجب 15 هـ',
    year: '636 م',
    description: 'انتصار خالد لجيش المسلمين بقيادة سيف الله المسلول خالد بن الوليد على الروم وفتح بلاد الشام المباركة.',
    category: 'فتوحات إسلامية',
  },
];

export const PREINSTALLED_TEMPLATES: WidgetConfig[] = WADIGET_CATALOG;

function makePresetShortcut(partial: Partial<AppShortcut> & { name: string }): AppShortcut {
  return {
    id: `preset_${partial.name}_${partial.customLabel || ''}`,
    customLabel: partial.customLabel ?? partial.name,
    packageName: '',
    externalUrl: '',
    iconShape: 'ROUND',
    iconColor: '#2D6FE4',
    iconSymbol: 'App',
    iconStyle: 'APP_LOGO',
    customIconUri: null,
    isDualApp: false,
    dualLabel: 'نسخة 2',
    isHidden: false,
    isActive: true,
    layerIndex: 1,
    sortOrder: 0,
    ...partial,
  };
}

export const POPULAR_APP_PRESETS: AppShortcut[] = [
  makePresetShortcut({ name: 'واتساب', customLabel: 'WhatsApp', packageName: 'com.whatsapp', externalUrl: 'https://web.whatsapp.com', iconShape: 'SQUIRCLE', iconColor: '#25D366', iconSymbol: 'WhatsApp' }),
  makePresetShortcut({ name: 'واتساب مزدوج', customLabel: 'واتساب 2', packageName: 'com.whatsapp', externalUrl: 'https://web.whatsapp.com', iconShape: 'SQUIRCLE', iconColor: '#25D366', iconSymbol: 'WhatsApp', isDualApp: true, dualLabel: 'مزدوج' }),
  makePresetShortcut({ name: 'تليجرام', customLabel: 'Telegram', packageName: 'org.telegram.messenger', externalUrl: 'https://web.telegram.org', iconShape: 'ROUND', iconColor: '#2AABEE', iconSymbol: 'Telegram' }),
  makePresetShortcut({ name: 'تليجرام للعمل', customLabel: 'تليجرام 2', packageName: 'org.telegram.messenger', externalUrl: 'https://web.telegram.org', iconShape: 'ROUND', iconColor: '#2AABEE', iconSymbol: 'Telegram', isDualApp: true, dualLabel: 'عمل' }),
  makePresetShortcut({ name: 'يوتيوب', customLabel: 'YouTube', packageName: 'com.google.android.youtube', externalUrl: 'https://www.youtube.com', iconShape: 'SQUIRCLE', iconColor: '#FF0000', iconSymbol: 'YouTube' }),
  makePresetShortcut({ name: 'إنستغرام', customLabel: 'Instagram', packageName: 'com.instagram.android', externalUrl: 'https://www.instagram.com', iconShape: 'SQUIRCLE', iconColor: '#E1306C', iconSymbol: 'Instagram' }),
  makePresetShortcut({ name: 'فيسبوك', customLabel: 'Facebook', packageName: 'com.facebook.katana', externalUrl: 'https://www.facebook.com', iconShape: 'ROUND', iconColor: '#1877F2', iconSymbol: 'Facebook' }),
  makePresetShortcut({ name: 'ماسنجر', customLabel: 'Messenger', packageName: 'com.facebook.orca', externalUrl: 'https://www.messenger.com', iconShape: 'ROUND', iconColor: '#0084FF', iconSymbol: 'Messenger' }),
  makePresetShortcut({ name: 'تيك توك', customLabel: 'TikTok', packageName: 'com.zhiliaoapp.musically', externalUrl: 'https://www.tiktok.com', iconShape: 'SQUIRCLE', iconColor: '#111111', iconSymbol: 'TikTok' }),
  makePresetShortcut({ name: 'القرآن الكريم والأذكار', customLabel: 'القرآن', packageName: 'com.quran.labs.androidquran', externalUrl: 'https://quran.com', iconShape: 'SQUIRCLE', iconColor: '#059669', iconSymbol: 'Quran' }),
  makePresetShortcut({ name: 'سناب شات', customLabel: 'Snapchat', packageName: 'com.snapchat.android', externalUrl: 'https://web.snapchat.com', iconShape: 'SQUIRCLE', iconColor: '#FFFC00', iconSymbol: 'Snapchat' }),
  makePresetShortcut({ name: 'إكس (تويتر)', customLabel: 'X', packageName: 'com.twitter.android', externalUrl: 'https://x.com', iconShape: 'ROUND', iconColor: '#0F172A', iconSymbol: 'X' }),
  makePresetShortcut({ name: 'ديسكورد', customLabel: 'Discord', packageName: 'com.discord', externalUrl: 'https://discord.com/app', iconShape: 'SQUIRCLE', iconColor: '#5865F2', iconSymbol: 'Discord' }),
  makePresetShortcut({ name: 'سبوتيفاي', customLabel: 'Spotify', packageName: 'com.spotify.music', externalUrl: 'https://open.spotify.com', iconShape: 'ROUND', iconColor: '#1DB954', iconSymbol: 'Spotify' }),
  makePresetShortcut({ name: 'الكاميرا', customLabel: 'الكاميرا', packageName: 'com.google.android.GoogleCamera', iconShape: 'SQUIRCLE', iconColor: '#374151', iconSymbol: 'Camera' }),
  makePresetShortcut({ name: 'نتفليكس', customLabel: 'Netflix', packageName: 'com.netflix.mediaclient', externalUrl: 'https://www.netflix.com', iconShape: 'SQUIRCLE', iconColor: '#E50914', iconSymbol: 'Netflix' }),
  makePresetShortcut({ name: 'ريديت', customLabel: 'Reddit', packageName: 'com.reddit.frontpage', externalUrl: 'https://www.reddit.com', iconShape: 'ROUND', iconColor: '#FF4500', iconSymbol: 'Reddit' }),
  makePresetShortcut({ name: 'لينكدإن', customLabel: 'LinkedIn', packageName: 'com.linkedin.android', externalUrl: 'https://www.linkedin.com', iconShape: 'SQUIRCLE', iconColor: '#0A66C2', iconSymbol: 'LinkedIn' }),
  makePresetShortcut({ name: 'جيت هب', customLabel: 'GitHub', packageName: 'com.github.android', externalUrl: 'https://github.com', iconShape: 'ROUND', iconColor: '#181717', iconSymbol: 'GitHub' }),
  makePresetShortcut({ name: 'كروم', customLabel: 'Chrome', packageName: 'com.android.chrome', externalUrl: 'https://www.google.com', iconShape: 'ROUND', iconColor: '#4285F4', iconSymbol: 'Chrome' }),
  makePresetShortcut({ name: 'جيميل', customLabel: 'Gmail', packageName: 'com.google.android.gm', externalUrl: 'https://mail.google.com', iconShape: 'SQUIRCLE', iconColor: '#EA4335', iconSymbol: 'Gmail' }),
  makePresetShortcut({ name: 'خرائط جوجل', customLabel: 'الخرائط', packageName: 'com.google.android.apps.maps', externalUrl: 'https://maps.google.com', iconShape: 'SQUIRCLE', iconColor: '#34A853', iconSymbol: 'GoogleMaps' }),
  makePresetShortcut({ name: 'ترجمة جوجل', customLabel: 'الترجمة', packageName: 'com.google.android.apps.translate', externalUrl: 'https://translate.google.com', iconShape: 'SQUIRCLE', iconColor: '#4285F4', iconSymbol: 'GoogleTranslate' }),
  makePresetShortcut({ name: 'متجر Google Play', customLabel: 'Play Store', packageName: 'com.android.vending', externalUrl: 'https://play.google.com', iconShape: 'SQUIRCLE', iconColor: '#01875F', iconSymbol: 'GooglePlay' }),
  makePresetShortcut({ name: 'جوجل درايف', customLabel: 'Drive', packageName: 'com.google.android.apps.docs', externalUrl: 'https://drive.google.com', iconShape: 'SQUIRCLE', iconColor: '#34A853', iconSymbol: 'GoogleDrive' }),
  makePresetShortcut({ name: 'مشغل VLC', customLabel: 'VLC', packageName: 'org.videolan.vlc', iconShape: 'ROUNDED_SQUARE', iconColor: '#FF8800', iconSymbol: 'VLC' }),
  makePresetShortcut({ name: 'تيرمكس (Termux)', customLabel: 'Termux', packageName: 'com.termux', iconShape: 'SQUIRCLE', iconColor: '#111827', iconSymbol: 'Termux' }),
  makePresetShortcut({ name: 'الهاتف', customLabel: 'الهاتف', packageName: 'com.google.android.dialer', iconShape: 'ROUND', iconColor: '#10B981', iconSymbol: 'Phone' }),
  makePresetShortcut({ name: 'الرسائل', customLabel: 'الرسائل', packageName: 'com.google.android.apps.messaging', iconShape: 'ROUND', iconColor: '#2563EB', iconSymbol: 'Messages' }),
  makePresetShortcut({ name: 'المعرض / الصور', customLabel: 'الصور', packageName: 'com.google.android.apps.photos', iconShape: 'SQUIRCLE', iconColor: '#0EA5E9', iconSymbol: 'Gallery' }),
  makePresetShortcut({ name: 'الإعدادات', customLabel: 'الإعدادات', packageName: 'com.android.settings', iconShape: 'SQUIRCLE', iconColor: '#64748B', iconSymbol: 'Settings' }),
  makePresetShortcut({ name: 'الملاحظات', customLabel: 'ملاحظاتي', packageName: 'com.google.android.keep', iconShape: 'SQUIRCLE', iconColor: '#F59E0B', iconSymbol: 'Notes' }),
  makePresetShortcut({ name: 'الآلة الحاسبة', customLabel: 'حاسبة', packageName: 'com.google.android.calculator', iconShape: 'SQUIRCLE', iconColor: '#4F46E5', iconSymbol: 'Calculator' }),
  makePresetShortcut({ name: 'التقويم', customLabel: 'التقويم', packageName: 'com.google.android.calendar', iconShape: 'SQUIRCLE', iconColor: '#2563EB', iconSymbol: 'Calendar' }),
  makePresetShortcut({ name: 'مدير الملفات', customLabel: 'الملفات', packageName: 'com.google.android.apps.nbu.files', iconShape: 'SQUIRCLE', iconColor: '#0284C7', iconSymbol: 'Files' }),
  makePresetShortcut({ name: 'مواقيت الصلاة', customLabel: 'الصلاة', packageName: 'com.athan', iconShape: 'SQUIRCLE', iconColor: '#047857', iconSymbol: 'Prayer' }),
  makePresetShortcut({ name: 'رابط ويب مخصص', customLabel: 'ويكيبيديا', externalUrl: 'https://ar.wikipedia.org', iconShape: 'ROUND', iconColor: '#06B6D4', iconSymbol: 'Browser' }),
  makePresetShortcut({ name: 'واي فاي', customLabel: 'Wi-Fi', packageName: 'settings.wifi', iconShape: 'ROUND', iconColor: '#0A84FF', iconSymbol: 'Wifi' }),
  makePresetShortcut({ name: 'بلوتوث', customLabel: 'بلوتوث', packageName: 'settings.bluetooth', iconShape: 'ROUND', iconColor: '#2563EB', iconSymbol: 'Bluetooth' }),
  makePresetShortcut({ name: 'الفلاش', customLabel: 'كشاف', packageName: 'settings.flashlight', iconShape: 'ROUND', iconColor: '#F59E0B', iconSymbol: 'Flashlight' }),
  makePresetShortcut({ name: 'وضع الطيران', customLabel: 'طيران', packageName: 'settings.airplane', iconShape: 'ROUND', iconColor: '#475569', iconSymbol: 'Airplane' }),
  makePresetShortcut({ name: 'بيانات الهاتف', customLabel: 'بيانات', packageName: 'settings.mobiledata', iconShape: 'ROUND', iconColor: '#10B981', iconSymbol: 'MobileData' }),
];

export const ALL_VIDEO_QUALITIES: MediaQualitySpec[] = [
  { id: 'auto', title: 'Auto (تلقائي)', subtitle: 'تكيف تلقائي ذكي', maxWidth: 99999, maxHeight: 99999 },
  { id: '144p', title: '144p', subtitle: 'توفير فائق (256×144)', maxWidth: 256, maxHeight: 144 },
  { id: '240p', title: '240p', subtitle: 'منخفضة (426×240)', maxWidth: 426, maxHeight: 240 },
  { id: '360p', title: '360p', subtitle: 'اقتصادية (640×360)', maxWidth: 640, maxHeight: 360 },
  { id: '480p', title: '480p SD', subtitle: 'قياسية (854×480)', maxWidth: 854, maxHeight: 480 },
  { id: '720p', title: '720p HD', subtitle: 'عالية الوضوح', maxWidth: 1280, maxHeight: 720 },
  { id: '1080p', title: '1080p FHD', subtitle: 'دقة كاملة', maxWidth: 1920, maxHeight: 1080 },
  { id: '1440p', title: '1440p 2K', subtitle: 'QHD فائقة', maxWidth: 2560, maxHeight: 1440 },
  { id: '2160p', title: '2160p 4K', subtitle: 'Ultra HD 4K', maxWidth: 3840, maxHeight: 2160 },
  { id: '4320p', title: '4320p 8K', subtitle: '8K FUHD', maxWidth: 7680, maxHeight: 4320 },
  { id: '6480p', title: '6480p 12K', subtitle: '12K فائقة جداً', maxWidth: 12288, maxHeight: 6480 },
];

export const WALLPAPER_PRESET_GRADIENTS = [
  { name: 'نيون سايبر العميق', colors: ['#060B19', '#0F172A', '#1E1B4B'] },
  { name: 'أورورا الزمردية', colors: ['#022C22', '#064E3B', '#0F172A'] },
  { name: 'غروب الصحراء الفاخر', colors: ['#2A0800', '#7C2D12', '#1C1917'] },
  { name: 'بنفسجي مجرة السديم', colors: ['#1E0B36', '#4C1D95', '#090D16'] },
  { name: 'أسود OLED نقي', colors: ['#000000', '#0A0D14', '#000000'] },
  { name: 'ذهبي ملكي إسلامي', colors: ['#1C1206', '#451A03', '#090D16'] },
];
