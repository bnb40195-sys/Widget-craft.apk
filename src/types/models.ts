export type WidgetTypeId =
  | 'DIGITAL_CLOCK'
  | 'ANALOG_CLOCK'
  | 'PRAYER_TIMES'
  | 'ISLAMIC_CALENDAR_CARD'
  | 'TV_QURAN_PLAYER'
  | 'WEATHER_FORECAST_PRO'
  | 'DAILY_QURAN_AYAH'
  | 'TODAY_IN_HISTORY'
  | 'APP_SHORTCUTS'
  | 'BATTERY_DEVICE'
  | 'QUICK_NOTES'
  | 'DAILY_QUOTE'
  | 'HABIT_COUNTER'
  | 'CALENDAR_MINI'
  | 'MINIMAL_STAT';

export interface WidgetTypeInfo {
  type: WidgetTypeId;
  id: string;
  titleAr: string;
  titleEn: string;
  iconName: string;
}

export const WIDGET_TYPES: WidgetTypeInfo[] = [
  { type: 'DIGITAL_CLOCK', id: 'digital_clock', titleAr: 'ساعة رقمية وتاريخ', titleEn: 'Digital Clock & Date', iconName: 'Schedule' },
  { type: 'ANALOG_CLOCK', id: 'analog_clock', titleAr: 'ساعة عقارب (رقاص)', titleEn: 'Analog Clock Face', iconName: 'WatchLater' },
  { type: 'PRAYER_TIMES', id: 'prayer_times', titleAr: 'مواقيت الصلاة وموعد الأذان', titleEn: 'Prayer Times Gadget', iconName: 'Mosque' },
  { type: 'ISLAMIC_CALENDAR_CARD', id: 'islamic_calendar_card', titleAr: 'التقويم الهجري ومواقيت الصلاة', titleEn: 'Hijri Calendar & Salah Card', iconName: 'CalendarToday' },
  { type: 'TV_QURAN_PLAYER', id: 'tv_quran_player', titleAr: 'مشغل القرآن tvQuran', titleEn: 'tvQuran Player Widget', iconName: 'VolumeUp' },
  { type: 'WEATHER_FORECAST_PRO', id: 'weather_forecast_pro', titleAr: 'الطقس والتوقعات اليومية', titleEn: 'Daily Weather Forecast', iconName: 'WbSunny' },
  { type: 'DAILY_QURAN_AYAH', id: 'daily_quran_ayah', titleAr: 'آية قرآنية يومية (كل يوم آية)', titleEn: 'Daily Quran Ayah', iconName: 'MenuBook' },
  { type: 'TODAY_IN_HISTORY', id: 'today_in_history', titleAr: 'حدث اليوم (تاريخ وإسلاميات)', titleEn: 'Today in History', iconName: 'History' },
  { type: 'APP_SHORTCUTS', id: 'app_shortcuts', titleAr: 'إختصارات التطبيقات', titleEn: 'App Shortcuts Bar', iconName: 'Apps' },
  { type: 'BATTERY_DEVICE', id: 'battery_device', titleAr: 'مؤشر البطارية وحالة الجهاز', titleEn: 'Battery & Device Status', iconName: 'BatteryChargingFull' },
  { type: 'QUICK_NOTES', id: 'quick_notes', titleAr: 'مفكرة وملاحظة سريعة', titleEn: 'Quick Note & Memo', iconName: 'EditNote' },
  { type: 'DAILY_QUOTE', id: 'daily_quote', titleAr: 'حكمة وعبارة اليوم', titleEn: 'Daily Quote & Wisdom', iconName: 'FormatQuote' },
  { type: 'HABIT_COUNTER', id: 'habit_counter', titleAr: 'عداد الإنجاز والتسبيح', titleEn: 'Habit & Tally Counter', iconName: 'AddCircle' },
  { type: 'CALENDAR_MINI', id: 'calendar_mini', titleAr: 'تقويم شهري مصغر', titleEn: 'Mini Calendar', iconName: 'CalendarMonth' },
  { type: 'MINIMAL_STAT', id: 'minimal_stat', titleAr: 'إحصائية وعنوان مخصص', titleEn: 'Custom Stat Banner', iconName: 'AutoAwesome' },
];

export function getWidgetTypeInfo(type: WidgetTypeId): WidgetTypeInfo {
  return WIDGET_TYPES.find((t) => t.type === type) ?? WIDGET_TYPES[0];
}

export type WidgetThemeId =
  | 'CYBER_NEON'
  | 'SUNSET_BLAZE'
  | 'EMERALD_MINT'
  | 'OLED_MIDNIGHT'
  | 'ROSE_GOLD'
  | 'COSMIC_VIOLET'
  | 'FROSTED_GLASS'
  | 'MINIMAL_WHITE'
  | 'ROYAL_AMBER';

export interface WidgetThemeInfo {
  theme: WidgetThemeId;
  id: string;
  titleAr: string;
  titleEn: string;
  primaryColor: string;
  secondaryColor: string;
  textColor: string;
  accentColor: string;
}

export const WIDGET_THEMES: WidgetThemeInfo[] = [
  { theme: 'CYBER_NEON', id: 'cyber_neon', titleAr: 'سايبر نيون', titleEn: 'Cyber Neon', primaryColor: '#0F172A', secondaryColor: '#1E1B4B', textColor: '#38BDF8', accentColor: '#F43F5E' },
  { theme: 'SUNSET_BLAZE', id: 'sunset_blaze', titleAr: 'غروب الشفق', titleEn: 'Sunset Blaze', primaryColor: '#431407', secondaryColor: '#7C2D12', textColor: '#FDBA74', accentColor: '#F97316' },
  { theme: 'EMERALD_MINT', id: 'emerald_mint', titleAr: 'زمرد الغابة', titleEn: 'Emerald Mint', primaryColor: '#064E3B', secondaryColor: '#065F46', textColor: '#6EE7B7', accentColor: '#10B981' },
  { theme: 'OLED_MIDNIGHT', id: 'oled_midnight', titleAr: 'أسود داكن OLED', titleEn: 'OLED Midnight', primaryColor: '#050505', secondaryColor: '#171717', textColor: '#FAFAFA', accentColor: '#6366F1' },
  { theme: 'ROSE_GOLD', id: 'rose_gold', titleAr: 'وردي ذهبي أنيق', titleEn: 'Rose Gold', primaryColor: '#4C0519', secondaryColor: '#881337', textColor: '#FDA4AF', accentColor: '#FB7185' },
  { theme: 'COSMIC_VIOLET', id: 'cosmic_violet', titleAr: 'بنفسجي كوني', titleEn: 'Cosmic Violet', primaryColor: '#2E1065', secondaryColor: '#4C1D95', textColor: '#C4B5FD', accentColor: '#A855F7' },
  { theme: 'FROSTED_GLASS', id: 'frosted_glass', titleAr: 'زجاج معتم شبه شفاف', titleEn: 'Frosted Glass', primaryColor: '#1E293B', secondaryColor: '#334155', textColor: '#E2E8F0', accentColor: '#0EA5E9' },
  { theme: 'MINIMAL_WHITE', id: 'minimal_white', titleAr: 'أبيض ناصع مينيمال', titleEn: 'Minimal White', primaryColor: '#F8FAFC', secondaryColor: '#E2E8F0', textColor: '#0F172A', accentColor: '#2563EB' },
  { theme: 'ROYAL_AMBER', id: 'royal_amber', titleAr: 'عنبر ملكي', titleEn: 'Royal Amber', primaryColor: '#451A03', secondaryColor: '#78350F', textColor: '#FDE68A', accentColor: '#D97706' },
];

export function getWidgetThemeInfo(theme: WidgetThemeId): WidgetThemeInfo {
  return WIDGET_THEMES.find((t) => t.theme === theme) ?? WIDGET_THEMES[0];
}

export type WidgetSizeId = 'SMALL_2x2' | 'MEDIUM_4x2' | 'WIDE_4x1' | 'LARGE_4x4';

export interface WidgetSizeInfo {
  size: WidgetSizeId;
  label: string;
  cells: string;
  widthSpan: number;
  heightSpan: number;
}

export const WIDGET_SIZES: WidgetSizeInfo[] = [
  { size: 'SMALL_2x2', label: 'صغير (2x2)', cells: '2x2', widthSpan: 2, heightSpan: 2 },
  { size: 'MEDIUM_4x2', label: 'متوسط (4x2)', cells: '4x2', widthSpan: 4, heightSpan: 2 },
  { size: 'WIDE_4x1', label: 'شريطي عريض (4x1)', cells: '4x1', widthSpan: 4, heightSpan: 1 },
  { size: 'LARGE_4x4', label: 'كبير كامل (4x4)', cells: '4x4', widthSpan: 4, heightSpan: 4 },
];

export function getWidgetSizeInfo(size: WidgetSizeId): WidgetSizeInfo {
  return WIDGET_SIZES.find((s) => s.size === size) ?? WIDGET_SIZES[1];
}

export type WadigetCategoryId =
  | 'ALL'
  | 'ISLAMIC'
  | 'THULUTH'
  | 'FOOTBALL'
  | 'CLOCKS'
  | 'TALL_CLOCKS'
  | 'WEATHER'
  | 'HIJRI'
  | 'CIVILIZATIONS'
  | 'CALENDAR'
  | 'DEVICE'
  | 'TASBEEH'
  | 'OCCASIONS'
  | 'FOCUS'
  | 'SHOPPING'
  | 'REMINDERS'
  | 'MUSIC'
  | 'PRAYER'
  | 'HABITS';

export interface WadigetCategoryMeta {
  id: WadigetCategoryId;
  titleAr: string;
  titleEn: string;
}

export const WADIGET_CATEGORIES: WadigetCategoryMeta[] = [
  { id: 'ALL', titleAr: 'الكل', titleEn: 'All' },
  { id: 'ISLAMIC', titleAr: 'إسلامي', titleEn: 'Islamic' },
  { id: 'THULUTH', titleAr: 'خط الثلث', titleEn: 'Thuluth' },
  { id: 'CLOCKS', titleAr: 'الساعات', titleEn: 'Clocks' },
  { id: 'TALL_CLOCKS', titleAr: 'ساعات رقمية طويلة', titleEn: 'Tall Clocks' },
  { id: 'PRAYER', titleAr: 'الصلاة', titleEn: 'Prayer' },
  { id: 'HIJRI', titleAr: 'التقويم الهجري', titleEn: 'Hijri' },
  { id: 'CIVILIZATIONS', titleAr: 'حضارات', titleEn: 'Civilizations' },
  { id: 'WEATHER', titleAr: 'الطقس', titleEn: 'Weather' },
  { id: 'CALENDAR', titleAr: 'التقويم', titleEn: 'Calendar' },
  { id: 'DEVICE', titleAr: 'الجهاز', titleEn: 'Device' },
  { id: 'FOCUS', titleAr: 'التركيز', titleEn: 'Focus' },
  { id: 'HABITS', titleAr: 'العادات', titleEn: 'Habits' },
  { id: 'SHOPPING', titleAr: 'التسوق', titleEn: 'Shopping' },
  { id: 'REMINDERS', titleAr: 'التذكيرات', titleEn: 'Reminders' },
  { id: 'OCCASIONS', titleAr: 'المناسبات', titleEn: 'Occasions' },
  { id: 'MUSIC', titleAr: 'الموسيقى', titleEn: 'Music' },
  { id: 'FOOTBALL', titleAr: 'كرة القدم', titleEn: 'Football' },
  { id: 'TASBEEH', titleAr: 'السبحة الإلكترونية', titleEn: 'Tasbeeh' },
];

export interface ShoppingItem {
  id: string;
  text: string;
  qty: string;
  done: boolean;
}

export interface ReminderItem {
  id: string;
  title: string;
  time: string;
  done: boolean;
}

export interface HabitItem {
  id: string;
  title: string;
  streak: string;
  done: boolean;
  dots: boolean[];
}

export type WidgetBgStyle = 'SOLID' | 'GRADIENT' | 'GLASS';
export type WidgetTempUnit = 'C' | 'F';
export type WidgetDateFormatMode = 'DESIGN' | 'FULL' | 'SHORT';
export type WidgetArabicFont = 'Amiri' | 'Aref Ruqaa' | 'Reem Kufi' | 'Cairo';
export type WidgetLatinFont = 'Inter' | 'Montserrat' | 'Poppins' | 'Anton';
export type WidgetTouchAction = 'WIDGET' | 'WADIGET' | 'REFRESH' | 'APP' | 'URL' | 'NONE' | 'QUICK_EDIT';

export interface WidgetConfig {
  id: string;
  name: string;
  tagline: string;
  category: WadigetCategoryId;
  variantId: string;
  badgeLabel?: string | null;
  showCrown?: boolean;
  isWideCard?: boolean;
  type: WidgetTypeId;
  theme: WidgetThemeId;
  customPrimaryColor?: string | null;
  customSecondaryColor?: string | null;
  customTextColor?: string | null;
  customBackgroundUri?: string | null;
  backgroundDimLevel: number;
  cornerRadiusDp: number;
  size: WidgetSizeId;
  gridSizeLabel: string;
  bgStyle: WidgetBgStyle;
  showBackground: boolean;
  backgroundOpacity: number;
  showBorder: boolean;
  use24Hour?: boolean | null;
  tempUnit: WidgetTempUnit;
  dateFormatMode: WidgetDateFormatMode;
  dateFontScale: number;
  arabicFont: WidgetArabicFont;
  latinFont: WidgetLatinFont;
  numeralMode?: 'ARABIC' | 'WESTERN' | null;
  thuluthScale: number;
  touchAction: WidgetTouchAction;
  homeScreenQuickEdit: boolean;
  showDate: boolean;
  showBattery: boolean;
  showSeconds: boolean;
  noteContent: string;
  counterValue: number;
  counterStep: number;
  counterLabel: string;
  quoteArabic: string;
  quoteEnglish: string;
  quoteAuthor: string;
  cityName: string;
  cityLatitude: number;
  cityLongitude: number;
  cityTimeZone: number;
  temperatureCelsius: number;
  weatherCondition: string;
  analogStyle: string;
  hijriDayOffset: number;
  quranSurahName: string;
  quranReciterName: string;
  quranAyahText: string;
  quranAyahSurah: string;
  quranAyahNumber: number;
  historyEventTitle: string;
  historyEventDate: string;
  historyEventYear: string;
  historyEventDescription: string;
  focusMinutes: number;
  shoppingItems: ShoppingItem[];
  reminderItems: ReminderItem[];
  habitItems: HabitItem[];
  occasionTitle: string;
  occasionDate: string;
  occasionDaysLeft: number;
  footballHome: string;
  footballAway: string;
  footballScore: string;
  footballStatus: string;
  isActiveOnLauncher: boolean;
  isFavorite: boolean;
  source: string;
  createdAt: number;
  updatedAt: number;
}

export function createDefaultWidgetConfig(overrides: Partial<WidgetConfig> = {}): WidgetConfig {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    name: 'ويدجت جديد',
    tagline: 'الساعات',
    category: 'CLOCKS',
    variantId: 'clock_wallpaper',
    badgeLabel: null,
    showCrown: false,
    isWideCard: false,
    type: 'DIGITAL_CLOCK',
    theme: 'OLED_MIDNIGHT',
    customPrimaryColor: '#0E0F13',
    customSecondaryColor: '#161820',
    customTextColor: '#FFFFFF',
    customBackgroundUri: null,
    backgroundDimLevel: 0.35,
    cornerRadiusDp: 24,
    size: 'MEDIUM_4x2',
    gridSizeLabel: '4x2',
    bgStyle: 'SOLID',
    showBackground: true,
    backgroundOpacity: 100,
    showBorder: false,
    use24Hour: null,
    tempUnit: 'C',
    dateFormatMode: 'DESIGN',
    dateFontScale: 100,
    arabicFont: 'Amiri',
    latinFont: 'Montserrat',
    numeralMode: null,
    thuluthScale: 100,
    touchAction: 'NONE',
    homeScreenQuickEdit: false,
    showDate: true,
    showBattery: true,
    showSeconds: false,
    noteContent: 'أكمل مهامك اليومية بثقة ✨',
    counterValue: 33,
    counterStep: 1,
    counterLabel: 'سبحان الله وبحمده',
    quoteArabic: 'البدايات الصعبة تصنع النهايات العظيمة.',
    quoteEnglish: 'Great things never came from comfort zones.',
    quoteAuthor: 'حكمة اليوم',
    cityName: 'القاهرة',
    cityLatitude: 30.0444,
    cityLongitude: 31.2357,
    cityTimeZone: 2.0,
    temperatureCelsius: 28,
    weatherCondition: 'صافي',
    analogStyle: 'CLASSIC_DARK',
    hijriDayOffset: 0,
    quranSurahName: 'سورة الفاتحة',
    quranReciterName: 'مشاري راشد العفاسي',
    quranAyahText: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    quranAyahSurah: 'سورة الرعد',
    quranAyahNumber: 28,
    historyEventTitle: 'فتح مكة المكرمة',
    historyEventDate: '20 رمضان 8 هـ',
    historyEventYear: '630 م',
    historyEventDescription: 'أعظم انتصارات المسلمين وتطهير الكعبة المشرفة.',
    focusMinutes: 25,
    shoppingItems: [
      { id: 's1', text: 'حليب', qty: '2', done: false },
      { id: 's2', text: 'بيض', qty: '12', done: false },
      { id: 's3', text: 'طماطم', qty: '1 كجم', done: false },
      { id: 's4', text: 'أرز', qty: '2 كجم', done: false },
      { id: 's5', text: 'خبز', qty: '2', done: true },
      { id: 's6', text: 'قهوة', qty: '1', done: true },
    ],
    reminderItems: [
      { id: 'r1', title: 'طبيب الأسنان', time: 'اليوم 4:30 م', done: false },
      { id: 'r2', title: 'دفع الإيجار', time: 'غداً 10:00 ص', done: false },
      { id: 'r3', title: 'الاتصال بأمي', time: 'الجمعة 7:00 م', done: false },
    ],
    habitItems: [
      { id: 'h1', title: 'شرب الماء', streak: '12 يوم', done: true, dots: [true, true, true, true, true, true, true] },
      { id: 'h2', title: 'قراءة 20 صفحة', streak: '5 أيام', done: false, dots: [true, true, false, true, true, true, false] },
      { id: 'h3', title: 'المشي 30 دقيقة', streak: '3 أيام', done: false, dots: [false, true, true, false, true, false, false] },
    ],
    occasionTitle: 'عيد ميلاد سارة',
    occasionDate: '11 أكتوبر',
    occasionDaysLeft: 12,
    footballHome: 'الأهلي',
    footballAway: 'بيراميدز',
    footballScore: '2 - 1',
    footballStatus: "78'",
    isActiveOnLauncher: false,
    isFavorite: false,
    source: 'CREATED',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

export function resolveWidgetColors(config: WidgetConfig) {
  const theme = getWidgetThemeInfo(config.theme);
  return {
    primary: config.customPrimaryColor || theme.primaryColor,
    secondary: config.customSecondaryColor || theme.secondaryColor,
    text: config.customTextColor || theme.textColor,
    accent: theme.accentColor,
  };
}

export function argbNumberToCss(val: unknown, fallback?: string): string | null {
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return fallback ?? null;
    if (trimmed.startsWith('#')) return trimmed;
    const parsed = Number(trimmed);
    if (!Number.isNaN(parsed)) return argbNumberToCss(parsed, fallback);
    return fallback ?? null;
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    const unsigned = val >>> 0;
    const a = ((unsigned >>> 24) & 0xff) / 255;
    const r = (unsigned >>> 16) & 0xff;
    const g = (unsigned >>> 8) & 0xff;
    const b = unsigned & 0xff;
    if (a >= 0.999) {
      return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
    }
    return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(2))})`;
  }
  return fallback ?? null;
}

export function widgetToJsonString(config: WidgetConfig): string {
  const typeMeta = getWidgetTypeInfo(config.type);
  const themeMeta = getWidgetThemeInfo(config.theme);
  const payload: Record<string, unknown> = {
    schemaVersion: 2,
    app: 'WidgetCraft',
    id: config.id,
    name: config.name,
    tagline: config.tagline,
    type: typeMeta.id,
    theme: themeMeta.id,
    backgroundDimLevel: config.backgroundDimLevel,
    cornerRadiusDp: config.cornerRadiusDp,
    size: config.size,
    showDate: config.showDate,
    showBattery: config.showBattery,
    showSeconds: config.showSeconds,
    noteContent: config.noteContent,
    counterValue: config.counterValue,
    counterStep: config.counterStep,
    counterLabel: config.counterLabel,
    quoteArabic: config.quoteArabic,
    quoteEnglish: config.quoteEnglish,
    quoteAuthor: config.quoteAuthor,
    cityName: config.cityName,
    cityLatitude: config.cityLatitude,
    cityLongitude: config.cityLongitude,
    cityTimeZone: config.cityTimeZone,
    temperatureCelsius: config.temperatureCelsius,
    weatherCondition: config.weatherCondition,
    analogStyle: config.analogStyle,
    hijriDayOffset: config.hijriDayOffset,
    quranSurahName: config.quranSurahName,
    quranReciterName: config.quranReciterName,
    quranAyahText: config.quranAyahText,
    quranAyahSurah: config.quranAyahSurah,
    quranAyahNumber: config.quranAyahNumber,
    historyEventTitle: config.historyEventTitle,
    historyEventDate: config.historyEventDate,
    historyEventYear: config.historyEventYear,
    historyEventDescription: config.historyEventDescription,
    source: 'IMPORTED',
    exportedAt: Date.now(),
  };
  if (config.customPrimaryColor) payload.customPrimaryColor = config.customPrimaryColor;
  if (config.customSecondaryColor) payload.customSecondaryColor = config.customSecondaryColor;
  if (config.customTextColor) payload.customTextColor = config.customTextColor;
  if (config.customBackgroundUri) payload.customBackgroundUri = config.customBackgroundUri;
  return JSON.stringify(payload, null, 2);
}

export function widgetFromJsonString(jsonStr: string): { ok: true; value: WidgetConfig } | { ok: false; error: string } {
  try {
    const json = JSON.parse(jsonStr);
    if (!json || typeof json !== 'object' || Array.isArray(json)) {
      return { ok: false, error: 'صيغة JSON غير صالحة' };
    }
    const rawType = String(json.type ?? 'digital_clock');
    const lowerType = rawType.toLowerCase();
    let type: WidgetTypeId = 'DIGITAL_CLOCK';
    if (lowerType === 'weather_temp') {
      type = 'WEATHER_FORECAST_PRO';
    } else if (lowerType === 'quran_audio') {
      type = 'TV_QURAN_PLAYER';
    } else {
      const found = WIDGET_TYPES.find((t) => t.id === rawType || t.type === rawType);
      if (found) type = found.type;
    }

    const rawTheme = String(json.theme ?? 'cyber_neon');
    const themeFound = WIDGET_THEMES.find((t) => t.id === rawTheme || t.theme === rawTheme);
    const theme: WidgetThemeId = themeFound ? themeFound.theme : 'CYBER_NEON';

    const rawSize = String(json.size ?? 'MEDIUM_4x2');
    const sizeFound = WIDGET_SIZES.find((s) => s.size === rawSize);
    const size: WidgetSizeId = sizeFound ? sizeFound.size : 'MEDIUM_4x2';

    const config = createDefaultWidgetConfig({
      id: crypto.randomUUID(),
      name: typeof json.name === 'string' && json.name.trim() ? json.name : 'ويدجت مستورد',
      tagline: typeof json.tagline === 'string' ? json.tagline : 'تم استيراده من الخارج',
      type,
      theme,
      customPrimaryColor: json.customPrimaryColor !== undefined ? argbNumberToCss(json.customPrimaryColor) : null,
      customSecondaryColor: json.customSecondaryColor !== undefined ? argbNumberToCss(json.customSecondaryColor) : null,
      customTextColor: json.customTextColor !== undefined ? argbNumberToCss(json.customTextColor) : null,
      customBackgroundUri: typeof json.customBackgroundUri === 'string' && json.customBackgroundUri ? json.customBackgroundUri : null,
      backgroundDimLevel: typeof json.backgroundDimLevel === 'number' ? json.backgroundDimLevel : 0.35,
      cornerRadiusDp: typeof json.cornerRadiusDp === 'number' ? json.cornerRadiusDp : 22,
      size,
      showDate: typeof json.showDate === 'boolean' ? json.showDate : true,
      showBattery: typeof json.showBattery === 'boolean' ? json.showBattery : true,
      showSeconds: typeof json.showSeconds === 'boolean' ? json.showSeconds : false,
      noteContent: typeof json.noteContent === 'string' ? json.noteContent : 'ملاحظة جديدة',
      counterValue: typeof json.counterValue === 'number' ? json.counterValue : 0,
      counterStep: typeof json.counterStep === 'number' ? json.counterStep : 1,
      counterLabel: typeof json.counterLabel === 'string' ? json.counterLabel : 'العداد',
      quoteArabic: typeof json.quoteArabic === 'string' ? json.quoteArabic : 'العلم نور والعمل به نجاة.',
      quoteEnglish: typeof json.quoteEnglish === 'string' ? json.quoteEnglish : 'Knowledge is power.',
      quoteAuthor: typeof json.quoteAuthor === 'string' ? json.quoteAuthor : 'مأثورة',
      cityName: typeof json.cityName === 'string' ? json.cityName : 'وهران (Oran)',
      cityLatitude: typeof json.cityLatitude === 'number' ? json.cityLatitude : 35.6976,
      cityLongitude: typeof json.cityLongitude === 'number' ? json.cityLongitude : -0.6337,
      cityTimeZone: typeof json.cityTimeZone === 'number' ? json.cityTimeZone : 1.0,
      temperatureCelsius: typeof json.temperatureCelsius === 'number' ? json.temperatureCelsius : 24,
      weatherCondition: typeof json.weatherCondition === 'string' ? json.weatherCondition : 'مشمس ومعتدل',
      analogStyle: typeof json.analogStyle === 'string' ? json.analogStyle : 'ALG_DARK',
      hijriDayOffset: typeof json.hijriDayOffset === 'number' ? json.hijriDayOffset : 0,
      quranSurahName: typeof json.quranSurahName === 'string' ? json.quranSurahName : 'سورة الفاتحة',
      quranReciterName: typeof json.quranReciterName === 'string' ? json.quranReciterName : 'مشاري راشد العفاسي',
      quranAyahText: typeof json.quranAyahText === 'string' ? json.quranAyahText : 'إِنَّ مَعَ الْعُسْرِ يُسْرًا',
      quranAyahSurah: typeof json.quranAyahSurah === 'string' ? json.quranAyahSurah : 'سورة الشرح',
      quranAyahNumber: typeof json.quranAyahNumber === 'number' ? json.quranAyahNumber : 6,
      historyEventTitle: typeof json.historyEventTitle === 'string' ? json.historyEventTitle : 'فتح مكة المكرمة',
      historyEventDate: typeof json.historyEventDate === 'string' ? json.historyEventDate : '20 رمضان 8 هـ',
      historyEventYear: typeof json.historyEventYear === 'string' ? json.historyEventYear : '630 م',
      historyEventDescription: typeof json.historyEventDescription === 'string' ? json.historyEventDescription : 'أعظم انتصارات المسلمين ودخول الناس في دين الله أفواجاً وتطهير الكعبة المشرفة.',
      isActiveOnLauncher: false,
      isFavorite: false,
      source: 'IMPORTED',
    });

    return { ok: true, value: config };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON' };
  }
}

export type IconShape = 'ROUND' | 'SQUIRCLE' | 'ROUNDED_SQUARE' | 'HEXAGON' | 'NEON_GLOW';

export const ICON_SHAPES: { id: IconShape; labelAr: string }[] = [
  { id: 'ROUND', labelAr: 'دائري أنيق' },
  { id: 'SQUIRCLE', labelAr: 'مربع منحني (سكويركل)' },
  { id: 'ROUNDED_SQUARE', labelAr: 'مربع حواف ناعمة' },
  { id: 'HEXAGON', labelAr: 'سداسي تكنو' },
  { id: 'NEON_GLOW', labelAr: 'نيون متوهج بدون إطار' },
];

export type ShortcutTargetType = 'APP' | 'SHORTCUT' | 'WEBSITE' | 'FOLDER' | 'INTENT' | 'SYSTEM';

export interface AppShortcut {
  id: string;
  name: string;
  customLabel: string;
  packageName: string;
  externalUrl: string;
  iconShape: IconShape;
  iconColor: string;
  iconSymbol: string;
  iconStyle: string;
  customIconUri?: string | null;
  shortcutType?: ShortcutTargetType;
  intentAction?: string;
  folderItemIds?: string[];
  vibrateOnTap?: boolean;
  useColoredIcon?: boolean;
  closeQuickSettingsOnOpen?: boolean;
  iconScale?: number;
  isDualApp: boolean;
  dualLabel: string;
  isHidden: boolean;
  isActive: boolean;
  layerIndex: number;
  sortOrder: number;
}

export type WallpaperType = 'PRESET_GRADIENT' | 'EXTERNAL_IMAGE' | 'SOLID_DARK' | 'NEON_MESH';

export interface WallpaperConfig {
  id: string;
  type: WallpaperType;
  presetIndex: number;
  customImageUri?: string | null;
  dimLevel: number;
  blurRadius: number;
  tintOverlayColor: string;
}

export interface WidgetAlert {
  id: string;
  title: string;
  hour: number;
  minute: number;
  repeatMode: string;
  isDaily: boolean;
  selectedDays: number[];
  soundEnabled: boolean;
  soundId: string;
  soundTitle: string;
  customAudioUri?: string | null;
  vibrateEnabled: boolean;
  linkedWidgetId?: string | null;
  isEnabled: boolean;
  createdAt: number;
}

export function formatAlertTime(hour: number, minute: number, is24Hour: boolean = false): string {
  const mStr = String(minute).padStart(2, '0');
  if (is24Hour) {
    return `${String(hour).padStart(2, '0')}:${mStr}`;
  }
  const h = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
  const period = hour < 12 ? 'ص' : 'م';
  return `${String(h).padStart(2, '0')}:${mStr} ${period}`;
}

export function displayAlertRepeatLabel(alert: WidgetAlert): string {
  if (alert.isDaily || alert.selectedDays.length >= 7) return 'يومياً';
  if (alert.selectedDays.length === 0) return alert.repeatMode.trim() || 'مرة واحدة';
  const dayNames: Record<number, string> = {
    1: 'الأحد',
    2: 'الإثنين',
    3: 'الثلاثاء',
    4: 'الأربعاء',
    5: 'الخميس',
    6: 'الجمعة',
    7: 'السبت',
  };
  return [1, 2, 3, 4, 5, 6, 7]
    .filter((d) => alert.selectedDays.includes(d))
    .map((d) => dayNames[d])
    .join('، ');
}

export type AppLanguage = 'ar' | 'en';

export type MediaDownloadCategory = 'WEB_PAGE' | 'VIDEO' | 'AUDIO' | 'IMAGE' | 'APP_APK' | 'DOCUMENT';
export type RealDownloadState = 'PENDING' | 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'FAILED';

export interface MediaQualitySpec {
  id: string;
  title: string;
  subtitle: string;
  maxWidth: number;
  maxHeight: number;
}

export interface RealDownloadRecord {
  id: string;
  fileName: string;
  originalUrl: string;
  category: MediaDownloadCategory;
  quality: string;
  thumbnailUrl?: string | null;
  downloadedBytes: number;
  totalBytes: number;
  state: RealDownloadState;
  statusText: string;
  errorDetail?: string | null;
  blobKey?: string | null;
  mimeType?: string;
  timestamp: number;
}

export type VaultMediaType = 'FILE' | 'PHOTO' | 'VIDEO';

export interface VaultMediaItem {
  id: string;
  title: string;
  type: VaultMediaType;
  mimeType: string;
  blobKey: string;
  sizeBytes: number;
  addedAt: number;
}

export type AppScreen =
  | { name: 'Home' }
  | { name: 'Editor'; widgetId?: string | null; baseTemplate?: WidgetConfig | null }
  | { name: 'Import' }
  | { name: 'AllWidgets' }
  | { name: 'WallpaperStudio' }
  | { name: 'ShortcutsStudio' }
  | { name: 'HiddenAppsVault' }
  | { name: 'AlertsStudio' }
  | { name: 'MediaDownloader'; initialUrl?: string | null; autoInspect?: boolean }
  | { name: 'InAppBrowser'; initialUrl?: string | null; title?: string | null }
  | { name: 'VideoPlayer'; videoUri?: string | null; videoTitle?: string | null }
  | { name: 'AudioPlayer' }
  | { name: 'SecurityScanner' }
  | { name: 'Cleaner' }
  | { name: 'AppConverter' }
  | { name: 'IconChanger' }
  | { name: 'ControlCenter' }
  | { name: 'KeyboardStudio' }
  | { name: 'Settings' };
