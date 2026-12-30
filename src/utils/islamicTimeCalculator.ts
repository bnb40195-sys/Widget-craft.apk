export interface CityLocation {
  name: string;
  country: string;
  latitude: number;
  longitude: number;
  timeZoneOffsetHours: number;
}

export interface PrayerSchedule {
  cityName: string;
  dateGregorianFormatted: string;
  dayNameArabic: string;
  dateHijriFormatted: string;
  hijriDay: number;
  hijriMonthNumber: number;
  hijriMonthNameArabic: StringValue;
  hijriYear: number;
  gregorianDay: number;
  gregorianMonthNameArabic: string;
  gregorianYear: number;
  fajr: string;
  shurooq: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  nextPrayerName: string;
  nextPrayerTime: string;
  timeRemainingFormatted: string;
  currentPrayerActive: string;
}

type StringValue = string;

export const POPULAR_CITIES: CityLocation[] = [
  { name: 'وهران (Oran)', country: 'الجزائر', latitude: 35.6976, longitude: -0.6337, timeZoneOffsetHours: 1.0 },
  { name: 'الجزائر العاصمة (Algiers)', country: 'الجزائر', latitude: 36.7538, longitude: 3.0588, timeZoneOffsetHours: 1.0 },
  { name: 'قسنطينة (Constantine)', country: 'الجزائر', latitude: 36.365, longitude: 6.6147, timeZoneOffsetHours: 1.0 },
  { name: 'عنابة (Annaba)', country: 'الجزائر', latitude: 36.9, longitude: 7.7667, timeZoneOffsetHours: 1.0 },
  { name: 'الرياض (Riyadh)', country: 'السعودية', latitude: 24.7136, longitude: 46.6753, timeZoneOffsetHours: 3.0 },
  { name: 'مكة المكرمة (Makkah)', country: 'السعودية', latitude: 21.3891, longitude: 39.8579, timeZoneOffsetHours: 3.0 },
  { name: 'المدينة المنورة (Madinah)', country: 'السعودية', latitude: 24.5247, longitude: 39.5692, timeZoneOffsetHours: 3.0 },
  { name: 'القاهرة (Cairo)', country: 'مصر', latitude: 30.0444, longitude: 31.2357, timeZoneOffsetHours: 2.0 },
  { name: 'الدار البيضاء (Casablanca)', country: 'المغرب', latitude: 33.5731, longitude: -7.5898, timeZoneOffsetHours: 1.0 },
  { name: 'تونس (Tunis)', country: 'تونس', latitude: 36.8065, longitude: 10.1815, timeZoneOffsetHours: 1.0 },
  { name: 'دبي (Dubai)', country: 'الإمارات', latitude: 25.2048, longitude: 55.2708, timeZoneOffsetHours: 4.0 },
  { name: 'الدوحة (Doha)', country: 'قطر', latitude: 25.2854, longitude: 51.531, timeZoneOffsetHours: 3.0 },
  { name: 'الكويت (Kuwait City)', country: 'الكويت', latitude: 29.3759, longitude: 47.9774, timeZoneOffsetHours: 3.0 },
  { name: 'عَمّان (Amman)', country: 'الأردن', latitude: 31.9454, longitude: 35.9284, timeZoneOffsetHours: 3.0 },
  { name: 'القدس الشريف (Jerusalem)', country: 'فلسطين', latitude: 31.7683, longitude: 35.2137, timeZoneOffsetHours: 2.0 },
  { name: 'بغداد (Baghdad)', country: 'العراق', latitude: 33.3152, longitude: 44.3661, timeZoneOffsetHours: 3.0 },
  { name: 'مسقط (Muscat)', country: 'عمان', latitude: 23.588, longitude: 58.3829, timeZoneOffsetHours: 4.0 },
];

const HIJRI_MONTHS = [
  'محرم',
  'صفر',
  'ربيع الأول',
  'ربيع الثاني',
  'جمادى الأولى',
  'جمادى الآخرة',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذو القعدة',
  'ذو الحجة',
];

const GREGORIAN_MONTHS_AR = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const DAYS_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const degToRad = (deg: number) => (deg * Math.PI) / 180;
const radToDeg = (rad: number) => (rad * 180) / Math.PI;
const fixAngle = (angle: number) => ((angle % 360) + 360) % 360;
const fixHour = (hour: number) => ((hour % 24) + 24) % 24;

function sunAngleDiff(lat: number, dec: number, angle: number): number {
  const cosH =
    (Math.sin(degToRad(angle)) - Math.sin(degToRad(lat)) * Math.sin(degToRad(dec))) /
    (Math.cos(degToRad(lat)) * Math.cos(degToRad(dec)));
  const clamped = Math.max(-1, Math.min(1, cosH));
  return radToDeg(Math.acos(clamped)) / 15;
}

function formatHourDec(hourDec: number): string {
  const normalized = fixHour(hourDec);
  const h = Math.floor(normalized);
  const m = Math.floor((normalized - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function calculateHijriDate(year: number, month: number, day: number, offsetDays: number) {
  let m = month;
  let y = year;
  if (m < 3) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5 + offsetDays;

  const z = jd - 1948440.0 + 10632.0;
  const n = Math.floor((z - 1) / 10631.0);
  const zPrime = z - 10631.0 * n + 354.0;
  const j =
    Math.floor((10985.0 - zPrime) / 5316.0) * Math.floor((50.0 * zPrime) / 17719.0) +
    Math.floor(zPrime / 5670.0) * Math.floor((43.0 * zPrime) / 15238.0);
  const zDoublePrime =
    zPrime -
    Math.floor((30.0 - j) / 15.0) * Math.floor((17719.0 * j) / 50.0) -
    Math.floor(j / 16.0) * Math.floor((15238.0 * j) / 43.0) +
    29;
  const mPrime = Math.floor((24.0 * zDoublePrime) / 709.0);
  const hDay = Math.floor(zDoublePrime - Math.floor((709.0 * mPrime) / 24.0));
  const hMonth = mPrime;
  const hYear = Math.floor(30 * n + j - 30);

  const safeMonthIdx = Math.max(0, Math.min(11, hMonth - 1));
  return {
    day: Math.max(1, Math.min(30, hDay)),
    monthNumber: safeMonthIdx + 1,
    monthName: HIJRI_MONTHS[safeMonthIdx],
    year: hYear,
  };
}

export function calculatePrayerTimes(
  date: Date = new Date(),
  city: CityLocation = POPULAR_CITIES[0],
  hijriOffsetDays = 0
): PrayerSchedule {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();

  const lat = city.latitude;
  const lng = city.longitude;
  const tz = city.timeZoneOffsetHours;

  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  const jd =
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32045;

  const d = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * d);
  const q = fixAngle(280.459 + 0.98564736 * d);
  const l = fixAngle(q + 1.915 * Math.sin(degToRad(g)) + 0.02 * Math.sin(degToRad(2 * g)));

  const e = 23.439 - 0.00000036 * d;
  const ra = fixAngle(radToDeg(Math.atan(Math.cos(degToRad(e)) * Math.tan(degToRad(l))))) / 15.0;
  const dec = radToDeg(Math.asin(Math.sin(degToRad(e)) * Math.sin(degToRad(l))));
  const eqt = q / 15.0 - ra;

  const noon = fixHour(12.0 + tz - lng / 15.0 - eqt);

  const fajrDiff = sunAngleDiff(lat, dec, -18.0);
  const sunriseDiff = sunAngleDiff(lat, dec, -0.833);
  const ishaDiff = sunAngleDiff(lat, dec, -17.5);
  const asrAngle = radToDeg(Math.atan(1.0 / (1.0 + Math.tan(degToRad(Math.abs(lat - dec))))));
  const asrDiff = sunAngleDiff(lat, dec, asrAngle);

  const fajrTime = fixHour(noon - fajrDiff);
  const shurooqTime = fixHour(noon - sunriseDiff);
  const dhuhrTime = noon + 2.0 / 60.0;
  const asrTime = fixHour(noon + asrDiff);
  const maghribTime = fixHour(noon + sunriseDiff + 2.0 / 60.0);
  const ishaTime = fixHour(noon + ishaDiff);

  const fajrStr = formatHourDec(fajrTime);
  const shurooqStr = formatHourDec(shurooqTime);
  const dhuhrStr = formatHourDec(dhuhrTime);
  const asrStr = formatHourDec(asrTime);
  const maghribStr = formatHourDec(maghribTime);
  const ishaStr = formatHourDec(ishaTime);

  const hijriDate = calculateHijriDate(year, month, day, hijriOffsetDays);
  const currentHourDec = date.getHours() + date.getMinutes() / 60.0;

  let nextName = 'الفجر';
  let nextTimeDec = fajrTime;
  let nextTimeStr = fajrStr;
  let activeName = 'العشاء';

  if (currentHourDec < fajrTime) {
    nextName = 'الفجر';
    nextTimeDec = fajrTime;
    nextTimeStr = fajrStr;
    activeName = 'العشاء';
  } else if (currentHourDec < shurooqTime) {
    nextName = 'الشروق';
    nextTimeDec = shurooqTime;
    nextTimeStr = shurooqStr;
    activeName = 'الفجر';
  } else if (currentHourDec < dhuhrTime) {
    nextName = 'الظهر';
    nextTimeDec = dhuhrTime;
    nextTimeStr = dhuhrStr;
    activeName = 'الشروق';
  } else if (currentHourDec < asrTime) {
    nextName = 'العصر';
    nextTimeDec = asrTime;
    nextTimeStr = asrStr;
    activeName = 'الظهر';
  } else if (currentHourDec < maghribTime) {
    nextName = 'المغرب';
    nextTimeDec = maghribTime;
    nextTimeStr = maghribStr;
    activeName = 'العصر';
  } else if (currentHourDec < ishaTime) {
    nextName = 'العشاء';
    nextTimeDec = ishaTime;
    nextTimeStr = ishaStr;
    activeName = 'المغرب';
  } else {
    nextName = 'الفجر';
    nextTimeDec = fajrTime + 24.0;
    nextTimeStr = fajrStr;
    activeName = 'العشاء';
  }

  const diffMinutesTotal = Math.floor(((nextTimeDec - currentHourDec) * 60.0 + 1440.0) % 1440);
  const remHours = Math.floor(diffMinutesTotal / 60);
  const remMins = diffMinutesTotal % 60;
  const remainingFormatted = `${remHours} س ${remMins} دقيقة حتى ${nextName} @ ${nextTimeStr}`;

  const dayNameArabic = DAYS_AR[date.getDay()] ?? 'اليوم';
  const gregorianMonthNameArabic = GREGORIAN_MONTHS_AR[date.getMonth()] ?? '';
  const cityShort = city.name.split(' (')[0];

  return {
    cityName: city.country ? `${cityShort}, ${city.country}` : cityShort,
    dateGregorianFormatted: `${day} ${gregorianMonthNameArabic} ${year}`,
    dayNameArabic,
    dateHijriFormatted: `${hijriDate.day} ${hijriDate.monthName} ${hijriDate.year}`,
    hijriDay: hijriDate.day,
    hijriMonthNumber: hijriDate.monthNumber,
    hijriMonthNameArabic: hijriDate.monthName,
    hijriYear: hijriDate.year,
    gregorianDay: day,
    gregorianMonthNameArabic,
    gregorianYear: year,
    fajr: fajrStr,
    shurooq: shurooqStr,
    dhuhr: dhuhrStr,
    asr: asrStr,
    maghrib: maghribStr,
    isha: ishaStr,
    nextPrayerName: nextName,
    nextPrayerTime: nextTimeStr,
    timeRemainingFormatted: remainingFormatted,
    currentPrayerActive: activeName,
  };
}
