import React, { useEffect, useState } from 'react';
import {
  BatteryCharging,
  Calendar,
  Check,
  CheckCircle2,
  Cloud,
  CloudRain,
  CloudSun,
  Copy,
  Droplets,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  SkipBack,
  SkipForward,
  Star,
  Sun,
  Thermometer,
  Umbrella,
  Volume2,
  Wind,
} from 'lucide-react';
import { DAILY_AYAHS, HISTORICAL_EVENTS, QURAN_SURAH_PLAYLIST } from '../data/offlineData';
import { QuickControlShortcutsBar } from './QuickControlShortcutsBar';
import { useApp } from '../store/AppContext';
import { resolveWidgetColors, WidgetConfig } from '../types/models';
import { audioLibrary, formatAudioTime, getAudioSourceBadge, useAudioLibrary } from '../utils/audioLibrary';
import { audioManager } from '../utils/audioManager';
import { useDeviceStats } from '../utils/deviceStats';
import { fetchAllFootballMatches, LiveFootballMatch } from '../utils/footballService';
import { calculatePrayerTimes, POPULAR_CITIES } from '../utils/islamicTimeCalculator';
import { formatNumerals } from '../utils/numeralFormatter';

interface WeatherForecastState {
  temp: number;
  conditionAr: string;
  high: number;
  low: number;
  windKmh: number;
  humidityPct: number;
  precipProb: number;
  hourly: { time: string; temp: number; kind: 'sun' | 'partly' | 'cloud' | 'rain' }[];
  daily: { label: string; min: number; max: number; kind: 'sun' | 'partly' | 'cloud' | 'rain' }[];
}

function wmoCodeToArabic(code: number): { text: string; icon: string; kind: 'sun' | 'partly' | 'cloud' | 'rain' } {
  if (code === 0) return { text: 'صافي', icon: '☀️', kind: 'sun' };
  if (code <= 3) return { text: 'غائم جزئياً', icon: '⛅', kind: 'partly' };
  if (code <= 48) return { text: 'ضباب خفيف', icon: '🌫️', kind: 'cloud' };
  if (code <= 67) return { text: 'أمطار متفرقة', icon: '🌧️', kind: 'rain' };
  if (code <= 77) return { text: 'تساقط ثلوج', icon: '❄️', kind: 'cloud' };
  if (code <= 82) return { text: 'زخات مطر', icon: '🌦️', kind: 'rain' };
  return { text: 'أجواء عاصفة', icon: '⛈️', kind: 'rain' };
}

function toDisplayTemp(tempC: number, unit: 'C' | 'F'): number {
  return unit === 'F' ? Math.round((tempC * 9) / 5 + 32) : Math.round(tempC);
}

function parseHmMinutes(hm: string): number {
  const clean = hm.replace(/[^\d:]/g, '');
  const [h, m] = clean.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

function computeMoonPhase(date: Date): { labelAr: string; ageRatio: number } {
  const synodic = 29.53058867;
  const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14, 0);
  const diffDays = (date.getTime() - knownNewMoon) / 86400000;
  const age = ((diffDays % synodic) + synodic) % synodic;
  const ratio = age / synodic;
  let labelAr = 'أحدب متزايد';
  if (ratio < 0.04 || ratio >= 0.96) labelAr = 'محاق';
  else if (ratio < 0.22) labelAr = 'هلال متزايد';
  else if (ratio < 0.28) labelAr = 'تربيع أول';
  else if (ratio < 0.47) labelAr = 'أحدب متزايد';
  else if (ratio < 0.53) labelAr = 'بدر مكتمل';
  else if (ratio < 0.72) labelAr = 'أحدب متناقص';
  else if (ratio < 0.78) labelAr = 'تربيع أخير';
  else labelAr = 'هلال متناقص';
  return { labelAr, ageRatio: ratio };
}

function computeDynamicHijriGrid(now: Date, curHijriDay: number): { num: number; outside: boolean; col: number }[] {
  const safeCur = Math.max(1, Math.min(30, curHijriDay));
  const todayCol = now.getDay(); // 0=Sun..6=Sat
  const startOffset = (((todayCol - (safeCur - 1)) % 7) + 7) % 7;
  const prevMonthLen = 30;
  const curMonthLen = 30;
  const totalCells = startOffset + curMonthLen > 35 ? 42 : 35;
  const cells: { num: number; outside: boolean; col: number }[] = [];
  for (let i = 0; i < totalCells; i++) {
    const col = i % 7;
    if (i < startOffset) {
      cells.push({ num: prevMonthLen - startOffset + i + 1, outside: true, col });
    } else if (i < startOffset + curMonthLen) {
      cells.push({ num: i - startOffset + 1, outside: false, col });
    } else {
      cells.push({ num: i - startOffset - curMonthLen + 1, outside: true, col });
    }
  }
  return cells;
}

function computeDynamicOccasionDays(
  title: string,
  dateStr: string,
  fallbackDays: number,
  hijriMonthNum: number,
  hijriDay: number,
  now: Date
): number {
  const text = `${title} ${dateStr}`;
  if (text.includes('رمضان')) {
    const targetMonth = 9;
    const targetDay = text.includes('21') || text.includes('٢١') ? 21 : 1;
    let delta = (targetMonth - hijriMonthNum) * 30 + (targetDay - hijriDay);
    if (delta < 0) delta += 354;
    return delta;
  }
  if (text.includes('الفطر')) {
    let delta = (10 - hijriMonthNum) * 30 + (1 - hijriDay);
    if (delta < 0) delta += 354;
    return delta;
  }
  if (text.includes('الأضحى') || text.includes('عرفة')) {
    const targetDay = text.includes('عرفة') ? 9 : 10;
    let delta = (12 - hijriMonthNum) * 30 + (targetDay - hijriDay);
    if (delta < 0) delta += 354;
    return delta;
  }
  const arMonths: Record<string, number> = {
    يناير: 0, فبراير: 1, مارس: 2, أبريل: 3, مايو: 4, يونيو: 5,
    يوليو: 6, أغسطس: 7, سبتمبر: 8, أكتوبر: 9, نوفمبر: 10, ديسمبر: 11,
  };
  for (const [mName, mIdx] of Object.entries(arMonths)) {
    if (text.includes(mName)) {
      const m = text.match(/(\d+|[\u0660-\u0669]+)/);
      const day = m ? Number(formatNumerals(m[1], false)) : 1;
      if (Number.isFinite(day) && day >= 1 && day <= 31) {
        let target = new Date(now.getFullYear(), mIdx, day);
        const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        if (target.getTime() < todayMidnight.getTime()) {
          target = new Date(now.getFullYear() + 1, mIdx, day);
        }
        return Math.max(0, Math.round((target.getTime() - todayMidnight.getTime()) / 86400000));
      }
    }
  }
  return fallbackDays;
}

const CIVILIZATION_LANDMARKS = [
  { name: 'الأهرامات الكبرى · الجيزة', era: '٢٥٦٠ ق.م', badge: 'حضارة مصرية' },
  { name: 'الجامع الأزهر · القاهرة', era: '٩٧٠ م', badge: 'عمارة إسلامية' },
  { name: 'معبد أبو سمبل · النوبة', era: '١٢٦٤ ق.م', badge: 'رمسيس الثاني' },
  { name: 'قصر الحمراء · غرناطة', era: '١٢٣٨ م', badge: 'تراث أندلسي' },
  { name: 'البتراء · الأردن', era: '٣١٢ ق.م', badge: 'حضارة الأنباط' },
];

export const WidgetPreviewCard: React.FC<{
  config: WidgetConfig;
  isInteractive?: boolean;
  compact?: boolean;
  onCounterIncrement?: (id: string) => void;
  onClick?: () => void;
}> = ({ config, isInteractive = true, compact = false, onCounterIncrement, onClick }) => {
  const {
    is24HourFormat,
    useArabicNumerals,
    showToast,
    navigateTo,
    toggleShoppingItemDone,
    clearCompletedShoppingItems,
    toggleReminderItemDone,
    toggleHabitItemDone,
  } = useApp();

  const resolved24h = config.use24Hour === null || config.use24Hour === undefined ? is24HourFormat : config.use24Hour;
  const resolvedArabicNums =
    config.numeralMode === 'ARABIC'
      ? true
      : config.numeralMode === 'WESTERN'
      ? false
      : useArabicNumerals;

  const stats = useDeviceStats(resolved24h, resolvedArabicNums);
  const colors = resolveWidgetColors(config);

  const [ayahIndex, setAyahIndex] = useState(0);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [civIndex, setCivIndex] = useState(0);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [activeAudioSrc, setActiveAudioSrc] = useState<string | null>(null);
  const [weatherData, setWeatherData] = useState<WeatherForecastState | null>(null);
  const [liveMatches, setLiveMatches] = useState<LiveFootballMatch[]>([]);
  const audioLib = useAudioLibrary();
  const [asmaIdx, setAsmaIdx] = useState(0);
  const [azkarIdx, setAzkarIdx] = useState(0);
  const [swSec, setSwSec] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [quranTrackIdx, setQuranTrackIdx] = useState(0);
  const [quranLoop, setQuranLoop] = useState(false);
  const [quranFav, setQuranFav] = useState(false);

  // Focus timer interactive state
  const initialFocusSec = Math.max(1, config.focusMinutes || 25) * 60;
  const [focusSecLeft, setFocusSecLeft] = useState<number>(initialFocusSec);
  const [focusRunning, setFocusRunning] = useState(false);

  useEffect(() => {
    setFocusSecLeft(Math.max(1, config.focusMinutes || 25) * 60);
    setFocusRunning(false);
  }, [config.focusMinutes, config.id]);

  useEffect(() => {
    if (!focusRunning) return;
    const t = window.setInterval(() => {
      setFocusSecLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [focusRunning]);

  useEffect(() => {
    if (!swRunning) return;
    const t = window.setInterval(() => {
      setSwSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(t);
  }, [swRunning]);

  useEffect(() => {
    return audioManager.subscribe((playing, source) => {
      setIsAudioPlaying(playing);
      setActiveAudioSrc(source);
    });
  }, []);

  // Fetch live football matches for all football widgets
  useEffect(() => {
    const v = config.variantId || '';
    const isFootball =
      config.category === 'FOOTBALL' ||
      v.startsWith('football_') ||
      v === 'thuluth_live_score' ||
      v === 'thuluth_next_league_match';
    if (!isFootball) return;
    let cancelled = false;
    fetchAllFootballMatches()
      .then((res) => {
        if (!cancelled && Array.isArray(res.matches)) {
          setLiveMatches(res.matches);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [config.category, config.variantId]);

  useEffect(() => {
    const isWeatherNeeded =
      config.type === 'WEATHER_FORECAST_PRO' ||
      config.variantId === 'thuluth_clock_weather' ||
      config.variantId === 'thuluth_hijri_month' ||
      Boolean(config.variantId?.startsWith('weather_'));
    if (!isWeatherNeeded) return;
    let cancelled = false;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${config.cityLatitude}&longitude=${config.cityLongitude}&current=temperature_2m,weather_code,wind_speed_10m,relative_humidity_2m&hourly=temperature_2m,weather_code,precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min&forecast_days=7&timezone=auto`;
    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data || !data.current) return;
        const curCode = Number(data.current.weather_code ?? 0);
        const wmo = wmoCodeToArabic(curCode);
        const hourlyTimes: string[] = data.hourly?.time ?? [];
        const hourlyTemps: number[] = data.hourly?.temperature_2m ?? [];
        const hourlyCodes: number[] = data.hourly?.weather_code ?? [];
        const hourlyPrecip: number[] = data.hourly?.precipitation_probability ?? [];
        const nowHour = new Date().getHours();

        const hourly = hourlyTimes.slice(nowHour, nowHour + 6).map((t, i) => ({
          time: t.slice(11, 16),
          temp: Math.round(hourlyTemps[nowHour + i] ?? config.temperatureCelsius),
          kind: wmoCodeToArabic(Number(hourlyCodes[nowHour + i] ?? curCode)).kind,
        }));

        const dailyTimes: string[] = data.daily?.time ?? [];
        const dailyMax: number[] = data.daily?.temperature_2m_max ?? [];
        const dailyMin: number[] = data.daily?.temperature_2m_min ?? [];
        const dailyCodes: number[] = data.daily?.weather_code ?? [];
        const daysAr = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

        const daily = dailyTimes.slice(0, 7).map((dStr, i) => {
          const dObj = new Date(dStr);
          return {
            label: i === 0 ? 'اليوم' : daysAr[dObj.getDay()] ?? dStr.slice(5),
            min: Math.round(dailyMin[i] ?? 14),
            max: Math.round(dailyMax[i] ?? 26),
            kind: wmoCodeToArabic(Number(dailyCodes[i] ?? curCode)).kind,
          };
        });

        setWeatherData({
          temp: Math.round(data.current.temperature_2m ?? config.temperatureCelsius),
          conditionAr: wmo.text,
          high: daily[0]?.max ?? config.temperatureCelsius + 4,
          low: daily[0]?.min ?? config.temperatureCelsius - 4,
          windKmh: Math.round(data.current.wind_speed_10m ?? 12),
          humidityPct: Math.round(data.current.relative_humidity_2m ?? 52),
          precipProb: Math.round(hourlyPrecip[nowHour] ?? 0),
          hourly,
          daily,
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [config.type, config.variantId, config.cityLatitude, config.cityLongitude, config.temperatureCelsius]);

  const fmt = (val: string | number) => formatNumerals(val, resolvedArabicNums);
  const arFont = `'${config.arabicFont || 'Amiri'}', 'Cairo', serif`;
  const latFont = `'${config.latinFont || 'Montserrat'}', 'Cairo', sans-serif`;
  const dateScale = (config.dateFontScale || 100) / 100;
  const thuluthScale = (config.thuluthScale || 100) / 100;

  const matchedCity =
    POPULAR_CITIES.find((c) => c.name === config.cityName) ?? {
      name: config.cityName || 'القاهرة (Cairo)',
      country: '',
      latitude: config.cityLatitude,
      longitude: config.cityLongitude,
      timeZoneOffsetHours: config.cityTimeZone,
    };

  const now = new Date();
  const sched = calculatePrayerTimes(now, matchedCity, config.hijriDayOffset);
  const dateLabel =
    config.dateFormatMode === 'SHORT'
      ? fmt(`${sched.gregorianDay}/${now.getMonth() + 1}/${now.getFullYear()}`)
      : config.dateFormatMode === 'FULL'
      ? fmt(`${sched.dayNameArabic}، ${sched.dateGregorianFormatted}`)
      : fmt(sched.dateGregorianFormatted);

  const renderByVariant = () => {
    const v = config.variantId;

    // 0a. Minimal Dark Quran Ayah Widget (Matches Reference Image 1)
    if (v === 'islamic_ayah_minimal_dark') {
      const currentAyah =
        ayahIndex === 0
          ? {
              ayahText:
                config.quranAyahText ||
                'يَا أَيُّهَا النَّاسُ أَنتُمُ الْفُقَرَاءُ إِلَى اللَّهِ ۖ وَاللَّهُ هُوَ الْغَنِيُّ الْحَمِيدُ',
              surahName: config.quranAyahSurah || 'سورة فاطر',
              ayahNumber: config.quranAyahNumber || 15,
            }
          : DAILY_AYAHS[ayahIndex % DAILY_AYAHS.length];
      return (
        <div
          dir="rtl"
          className="relative flex flex-col items-center justify-center text-center min-h-[146px] sm:min-h-[168px] px-4 py-6"
        >
          <p
            className="text-lg sm:text-[22px] font-normal leading-[1.85] text-white"
            style={{ fontFamily: "'Amiri', 'Cairo', serif" }}
          >
            {currentAyah.ayahText}
          </p>
          <div className="mt-2.5 text-xs sm:text-[13px] text-white/85 font-medium">
            {currentAyah.surahName}، الآية {fmt(currentAyah.ayahNumber)}
          </div>
          {isInteractive && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setAyahIndex((prev) => (prev + 1) % DAILY_AYAHS.length);
              }}
              aria-label="تحديث الآية"
              title="آية أخرى"
              className="absolute bottom-2 left-2 w-9 h-9 rounded-full flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition cursor-pointer"
            >
              <RefreshCw className="w-5 h-5" strokeWidth={2.2} />
            </button>
          )}
        </div>
      );
    }

    // 0b. Frosted Light-Gray tvQuran Player Bar (Matches Reference Image 2)
    if (v === 'islamic_tvquran_frosted_bar') {
      const playlist = QURAN_SURAH_PLAYLIST;
      const track = playlist[quranTrackIdx % playlist.length];
      const fallbackSrc = '/audio/quran_recitation.wav';
      const playingThis =
        isAudioPlaying && (activeAudioSrc === track.audioUrl || activeAudioSrc === fallbackSrc);

      const playTrackAt = (idx: number, loopFlag = quranLoop) => {
        const nextIdx = (idx + playlist.length) % playlist.length;
        setQuranTrackIdx(nextIdx);
        const nextTrack = playlist[nextIdx];
        audioManager.play(nextTrack.audioUrl, loopFlag, fallbackSrc);
      };

      return (
        <div
          dir="rtl"
          className="relative flex items-center justify-between gap-3 px-3 sm:px-4 py-3.5"
        >
          {/* Right (RTL start): White rounded-square tvQuran emblem */}
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white shadow-sm flex flex-col items-center justify-center shrink-0 select-none overflow-hidden px-1">
            <div className="flex items-center justify-center leading-none" dir="ltr">
              <span className="text-[11px] sm:text-xs font-black text-[#EA580C]">tv</span>
              <span className="text-[10px] sm:text-[11px] font-black text-[#1E3A8A] tracking-tight">Quran</span>
            </div>
            <span className="text-[6.5px] sm:text-[7px] font-bold text-[#1E3A8A]/80 mt-0.5 leading-none" dir="ltr">
              tvquran.com
            </span>
          </div>

          {/* Left: Surah Title + 5 White Controls Row */}
          <div className="flex-1 min-w-0 flex flex-col gap-2.5">
            <div className="text-start text-sm sm:text-base font-bold text-white drop-shadow-sm truncate pe-1">
              {track.surahName}
            </div>
            <div className="flex items-center justify-between gap-2 pe-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const nextLoop = !quranLoop;
                  setQuranLoop(nextLoop);
                  showToast(nextLoop ? 'تم تفعيل التكرار' : 'تم إيقاف التكرار');
                  if (playingThis) {
                    audioManager.play(track.audioUrl, nextLoop, fallbackSrc);
                  }
                }}
                aria-label="تكرار السورة"
                className={`p-1 rounded-full transition cursor-pointer ${
                  quranLoop ? 'text-amber-200 scale-110' : 'text-white/95 hover:text-white'
                }`}
              >
                <Repeat className="w-5 h-5" strokeWidth={2.2} />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  playTrackAt(quranTrackIdx + 1);
                }}
                aria-label="السورة التالية"
                className="p-1 rounded-full text-white hover:scale-105 transition cursor-pointer"
              >
                <SkipForward className="w-5 h-5 fill-current" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  audioManager.toggle(track.audioUrl, quranLoop, fallbackSrc);
                }}
                aria-label={playingThis ? 'إيقاف مؤقت' : 'تشغيل'}
                className="p-1 rounded-full text-white hover:scale-110 active:scale-95 transition cursor-pointer"
              >
                {playingThis ? (
                  <Pause className="w-6 h-6 fill-current" />
                ) : (
                  <Play className="w-6 h-6 fill-current" />
                )}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  playTrackAt(quranTrackIdx - 1);
                }}
                aria-label="السورة السابقة"
                className="p-1 rounded-full text-white hover:scale-105 transition cursor-pointer"
              >
                <SkipBack className="w-5 h-5 fill-current" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setQuranFav((prev) => {
                    const next = !prev;
                    showToast(next ? `تمت إضافة ${track.surahName} للمفضلة` : 'تمت الإزالة من المفضلة');
                    return next;
                  });
                }}
                aria-label="المفضلة"
                className="p-1 rounded-full text-white hover:scale-110 transition cursor-pointer"
              >
                <Star className={`w-5 h-5 ${quranFav ? 'fill-amber-300 text-amber-300' : ''}`} strokeWidth={2.1} />
              </button>
            </div>
          </div>
        </div>
      );
    }

    // 0c. Quick Controls Pill Widget (Matches Reference Image 3)
    if (v === 'quick_controls_bar') {
      return <QuickControlShortcutsBar compact={compact} />;
    }

    // 1. Thuluth Clock + Weather (matches screenshot 5)
    if (v === 'thuluth_clock_weather') {
      const tempVal = toDisplayTemp(weatherData?.temp ?? config.temperatureCelsius, config.tempUnit);
      const cond = weatherData?.conditionAr ?? config.weatherCondition;
      return (
        <div className="flex items-center justify-between gap-3 py-1">
          {/* Weather block (left in RTL / end in RTL) */}
          <div className="flex flex-col items-start gap-0.5 text-start">
            <div className="flex items-center gap-1.5">
              <Sun className="w-5 h-5 text-amber-400 fill-amber-400" />
              <span className="text-xl sm:text-2xl font-black tabular-nums" style={{ color: colors.text }}>
                {fmt(tempVal)}°
              </span>
            </div>
            <span className="text-[11px] opacity-80" style={{ color: colors.text }}>
              {cond}
            </span>
            <span className="text-[11px] opacity-65" style={{ color: colors.text }}>
              {config.cityName}
            </span>
          </div>

          {/* Time & Calligraphy Day */}
          <div className="flex flex-col items-end text-end">
            <div
              className="text-3xl sm:text-4xl font-black tabular-nums leading-none"
              style={{ color: colors.text, fontFamily: latFont }}
            >
              {stats.currentTimeFormatted}
            </div>
            <div
              className="text-xl sm:text-2xl font-bold leading-snug mt-0.5"
              style={{
                color: colors.text,
                fontFamily: arFont,
                transform: `scale(${thuluthScale})`,
                transformOrigin: 'right center',
              }}
            >
              {sched.dayNameArabic}
            </div>
            {config.showDate && (
              <div
                className="opacity-70"
                style={{ color: colors.text, fontSize: `${Math.round(11 * dateScale)}px` }}
              >
                {dateLabel}
              </div>
            )}
          </div>
        </div>
      );
    }

    // 2. Thuluth Calligraphy Quotes
    if (v === 'thuluth_salli' || v === 'thuluth_bismillah') {
      return (
        <div className="flex flex-col items-center justify-center text-center gap-1.5 py-2">
          <div
            className="text-2xl sm:text-3xl font-bold leading-relaxed"
            style={{
              color: colors.text,
              fontFamily: arFont,
              transform: `scale(${thuluthScale})`,
            }}
          >
            {config.quranAyahText}
          </div>
          <span className="text-[10px] opacity-60" style={{ color: colors.text }}>
            {config.quranAyahSurah}
          </span>
        </div>
      );
    }

    // 3. Hijri Split Cards (matches screenshot 4)
    if (v === 'hijri_split_calligraphy' || v === 'hijri_split_dual') {
      const isCalligraphy = v === 'hijri_split_calligraphy';
      return (
        <div className="grid grid-cols-2 -m-4 overflow-hidden min-h-[146px]">
          {/* Right side in RTL = light panel */}
          <div
            className="flex flex-col items-center justify-center p-4 text-center"
            style={{ backgroundColor: colors.secondary || '#B9BCC2', color: '#0A0B0F' }}
          >
            <div className="text-4xl sm:text-5xl font-black tabular-nums leading-none">
              {isCalligraphy ? fmt(sched.gregorianDay) : fmt(sched.hijriDay)}
            </div>
            <div className="text-sm font-bold mt-1.5">
              {isCalligraphy ? sched.gregorianMonthNameArabic : sched.hijriMonthNameArabic}
            </div>
            <div className="text-[11px] opacity-70 mt-1 tabular-nums">
              {isCalligraphy ? fmt(sched.gregorianYear) : `${fmt(sched.hijriYear)} هـ`}
            </div>
          </div>

          {/* Left side in RTL = dark panel */}
          <div
            className="flex flex-col items-center justify-center p-4 text-center"
            style={{ backgroundColor: colors.primary || '#090A0E', color: colors.text }}
          >
            {isCalligraphy ? (
              <div
                className="text-xl sm:text-2xl font-bold leading-snug"
                style={{ fontFamily: arFont }}
              >
                {config.quranAyahText || 'صَلِّ عَلَى النَّبِيِّ'}
              </div>
            ) : (
              <>
                <div className="text-4xl sm:text-5xl font-black tabular-nums leading-none">
                  {fmt(sched.gregorianDay)}
                </div>
                <div className="text-sm font-bold mt-1.5">{sched.gregorianMonthNameArabic}</div>
                <div className="text-[11px] opacity-65 mt-1 tabular-nums">{fmt(sched.gregorianYear)}</div>
              </>
            )}
          </div>
        </div>
      );
    }

    // 4. Calendar Variants (matches screenshot 8)
    if (v === 'cal_seven_days') {
      const today = now.getDate();
      const days = ['سبت', 'أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'];
      const start = Math.max(1, today - 4);
      const nums = Array.from({ length: 7 }, (_, i) => ((start + i - 1) % 30) + 1);
      return (
        <div className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <span className="text-xs opacity-70 tabular-nums" style={{ color: colors.text }}>
              {dateLabel}
            </span>
            <span
              className="text-2xl sm:text-3xl font-bold leading-none"
              style={{ color: colors.text, fontFamily: arFont }}
            >
              {sched.dayNameArabic}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center pt-1">
            {nums.map((d, i) => {
              const isToday = d === today;
              return (
                <div key={`${d}_${i}`} className="flex flex-col items-center gap-1">
                  <span className="text-[10px] opacity-60" style={{ color: colors.text }}>
                    {days[i % 7]}
                  </span>
                  <span
                    className={`text-xs sm:text-sm tabular-nums ${isToday ? 'font-black' : 'font-semibold opacity-80'}`}
                    style={{ color: colors.text }}
                  >
                    {fmt(d)}
                  </span>
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: isToday ? colors.text : 'transparent' }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (v === 'cal_year_progress') {
      const startOfYear = new Date(now.getFullYear(), 0, 1);
      const dayOfYear = Math.max(1, Math.ceil((now.getTime() - startOfYear.getTime()) / 86400000));
      const weekNum = Math.ceil(dayOfYear / 7);
      const monthDays = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
      const monthPct = Math.round((now.getDate() / monthDays) * 100);
      const yearPct = Math.round((dayOfYear / 365) * 100);

      return (
        <div className="flex flex-col gap-3">
          <div className="flex items-start justify-between">
            <span className="text-xs opacity-70 tabular-nums" style={{ color: colors.text }}>
              {dateLabel}
            </span>
            <div className="text-end">
              <div className="text-[11px] opacity-70" style={{ color: colors.text }}>
                الأسبوع
              </div>
              <div className="text-2xl font-black tabular-nums leading-none" style={{ color: colors.text }}>
                {fmt(weekNum)}
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <span className="text-sky-400 tabular-nums">{fmt(monthPct)}%</span>
                <span style={{ color: colors.text }}>{sched.gregorianMonthNameArabic}</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full rounded-full bg-sky-400" style={{ width: `${monthPct}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs font-bold mb-1">
                <span className="text-amber-400 tabular-nums">{fmt(yearPct)}%</span>
                <span className="tabular-nums" style={{ color: colors.text }}>
                  {fmt(now.getFullYear())}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full rounded-full bg-amber-400" style={{ width: `${yearPct}%` }} />
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (v === 'cal_week_span') {
      const startOfYear = new Date(now.getFullYear(), 0, 1);
      const dayOfYear = Math.max(1, Math.ceil((now.getTime() - startOfYear.getTime()) / 86400000));
      const weekNum = Math.ceil(dayOfYear / 7);
      const today = now.getDate();
      const days = ['سبت', 'أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'];
      const start = Math.max(1, today - 4);
      const nums = Array.from({ length: 7 }, (_, i) => ((start + i - 1) % 30) + 1);
      return (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-start justify-between">
            <span className="text-2xl font-black tabular-nums leading-none" style={{ color: colors.text }}>
              {stats.currentTimeFormatted}
            </span>
            <div className="text-end">
              <div className="text-xl font-bold leading-none" style={{ color: colors.text, fontFamily: arFont }}>
                {sched.dayNameArabic}
              </div>
              <div className="text-[10px] opacity-65 mt-1" style={{ color: colors.text }}>
                {dateLabel}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 text-[10px]">
            <span className="px-2 py-0.5 rounded-full bg-white/10 text-lime-300 font-bold">
              الأسبوع {fmt(weekNum)}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/10 text-lime-300 font-bold">
              اليوم {fmt(dayOfYear)}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center pt-1">
            {nums.map((d, i) => {
              const isToday = d === today;
              return (
                <div key={`${d}_${i}`} className="flex flex-col items-center gap-1">
                  <span className="text-[9px] opacity-60" style={{ color: colors.text }}>
                    {days[i % 7]}
                  </span>
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold tabular-nums ${
                      isToday ? 'bg-lime-400 text-black font-black' : 'opacity-80'
                    }`}
                    style={!isToday ? { color: colors.text } : undefined}
                  >
                    {fmt(d)}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="h-1 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-lime-400 rounded-full transition-all"
              style={{ width: `${Math.max(4, Math.min(100, Math.round((dayOfYear / 365) * 100)))}%` }}
            />
          </div>
        </div>
      );
    }

    // 5. Tall Digital Clocks (Liquid, Sand, Solar, Ecliptic, Modern, Orbit, Emerald)
    if (v?.startsWith('tall_')) {
      const [hh, mm] = stats.currentTimeFormatted.split(':');
      const accentMap: Record<string, string> = {
        tall_liquid: '#38BDF8',
        tall_sand: '#F3D299',
        tall_solar: '#FBBF24',
        tall_ecliptic: '#C4B5FD',
        tall_modern: '#FFFFFF',
        tall_orbit: '#7DD3FC',
        tall_emerald: '#34D399',
      };
      const digitColor = accentMap[v] || colors.text;
      return (
        <div className="relative flex flex-col items-center justify-center py-2 overflow-hidden">
          {(v === 'tall_orbit' || v === 'tall_ecliptic') && (
            <svg className="absolute inset-0 w-full h-full opacity-25 pointer-events-none" viewBox="0 0 160 120">
              <ellipse cx="80" cy="60" rx="68" ry="24" stroke={digitColor} strokeWidth="1.5" fill="none" transform="rotate(-18 80 60)" />
              <circle cx="132" cy="40" r="4" fill={digitColor} />
            </svg>
          )}
          {v === 'tall_solar' && (
            <div className="w-10 h-10 rounded-full bg-gradient-to-b from-amber-300 to-orange-500 blur-[1px] opacity-80 mb-1" />
          )}
          <div
            className="text-5xl sm:text-6xl leading-[0.88] tracking-tight tabular-nums font-normal select-none"
            style={{ color: digitColor, fontFamily: "'Anton', sans-serif" }}
          >
            {hh}:{mm}
          </div>
          <div className="text-[11px] opacity-75 mt-2 font-medium" style={{ color: colors.text }}>
            {sched.dayNameArabic} • {fmt(sched.gregorianDay)} {sched.gregorianMonthNameArabic}
          </div>
        </div>
      );
    }

    // 6. Civilizations (Golden Horizon, Pharaoh Profile, Ramses, Mashrabiya)
    if (v?.startsWith('civ_')) {
      const landmark = CIVILIZATION_LANDMARKS[civIndex % CIVILIZATION_LANDMARKS.length];
      return (
        <div className="relative overflow-hidden py-1 flex flex-col justify-between min-h-[116px]">
          {v === 'civ_golden_horizon' && (
            <svg className="absolute inset-x-0 bottom-0 w-full h-24 opacity-40 pointer-events-none" viewBox="0 0 280 90" preserveAspectRatio="none">
              <circle cx="210" cy="30" r="18" fill="#FBBF24" opacity="0.65" />
              <polygon points="10,90 75,28 140,90" fill="#D97706" />
              <polygon points="105,90 165,38 225,90" fill="#B45309" />
              <polygon points="185,90 230,52 275,90" fill="#92400E" />
            </svg>
          )}
          {v === 'civ_pharaoh_profile' && (
            <svg className="absolute end-1 bottom-0 w-24 h-24 opacity-30 pointer-events-none" viewBox="0 0 100 100">
              <path d="M55 14 C72 14 82 28 80 46 L88 85 L22 85 L34 52 C32 34 40 14 55 14 Z" fill="#F59E0B" />
              <circle cx="52" cy="36" r="4" fill="#14110B" />
            </svg>
          )}
          {v === 'civ_ramses' && (
            <svg className="absolute inset-x-0 bottom-0 w-full h-20 opacity-25 pointer-events-none" viewBox="0 0 200 70">
              <rect x="20" y="15" width="16" height="55" fill="#FCD34D" />
              <rect x="164" y="15" width="16" height="55" fill="#FCD34D" />
              <path d="M12 15 L188 15 L180 6 L20 6 Z" fill="#D97706" />
            </svg>
          )}
          {v === 'civ_mashrabiya' && (
            <svg className="absolute inset-0 w-full h-full opacity-20 pointer-events-none" viewBox="0 0 120 80">
              <pattern id="mashPat" width="24" height="24" patternUnits="userSpaceOnUse">
                <polygon points="12,1 23,12 12,23 1,12" fill="none" stroke="#FDE68A" strokeWidth="1" />
                <circle cx="12" cy="12" r="4" fill="none" stroke="#FDE68A" strokeWidth="0.8" />
              </pattern>
              <rect width="120" height="80" fill="url(#mashPat)" />
            </svg>
          )}
          {v === 'civ_andalusia' && (
            <svg className="absolute inset-x-0 bottom-0 w-full h-24 opacity-25 pointer-events-none" viewBox="0 0 240 80" preserveAspectRatio="none">
              <path d="M10,80 L10,36 Q35,8 60,36 L60,80 M85,80 L85,36 Q110,8 135,36 L135,80 M160,80 L160,36 Q185,8 210,36 L210,80" fill="none" stroke="#FDA4AF" strokeWidth="2.5" />
            </svg>
          )}
          {v === 'civ_babylon' && (
            <svg className="absolute inset-x-0 bottom-0 w-full h-20 opacity-25 pointer-events-none" viewBox="0 0 200 70">
              <rect x="25" y="18" width="24" height="52" fill="#60A5FA" />
              <rect x="151" y="18" width="24" height="52" fill="#60A5FA" />
              <path d="M70,70 L70,38 Q100,14 130,38 L130,70 Z" fill="#3B82F6" />
            </svg>
          )}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-wide truncate" style={{ color: colors.accent }}>
              {landmark.name}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] opacity-75" style={{ color: colors.text }}>
                {fmt(landmark.era)}
              </span>
              {isInteractive && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setCivIndex((c) => (c + 1) % CIVILIZATION_LANDMARKS.length);
                  }}
                  className="p-1 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
                  aria-label="تبديل المعلم"
                >
                  <RefreshCw className="w-2.5 h-2.5" style={{ color: colors.text }} />
                </button>
              )}
            </div>
          </div>
          <div className="relative z-10 text-3xl sm:text-4xl font-black tabular-nums mt-2" style={{ color: colors.text }}>
            {stats.currentTimeFormatted}
          </div>
          <div className="relative z-10 text-[11px] opacity-80 mt-1" style={{ color: colors.text }}>
            {sched.dayNameArabic} • {fmt(sched.dateHijriFormatted)}
          </div>
        </div>
      );
    }

    // 7. Shopping Variants (matches screenshot 6)
    if (v?.startsWith('shopping_')) {
      const items = config.shoppingItems || [];
      const unchecked = items.filter((i) => !i.done);
      const remainingCount = unchecked.length;
      const totalCount = Math.max(1, items.length);

      if (v === 'shopping_remaining') {
        const pct = Math.round(((totalCount - remainingCount) / totalCount) * 100);
        return (
          <div className="flex flex-col justify-between gap-2.5 h-full">
            <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: colors.text }}>
              <span className="w-2 h-2 rounded-full bg-sky-500" />
              <span>المتبقي</span>
            </div>
            <div>
              <div className="text-4xl font-black tabular-nums leading-none" style={{ color: colors.text }}>
                {fmt(remainingCount)}
              </div>
              <div className="text-[11px] opacity-65 mt-1" style={{ color: colors.text }}>
                من {fmt(totalCount)}
              </div>
            </div>
            <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full bg-sky-500 rounded-full transition-all" style={{ width: `${pct}%` }} />
            </div>
            <div className="text-[11px] opacity-70 truncate" style={{ color: colors.text }}>
              {unchecked.slice(0, 3).map((i) => i.text).join('، ') || 'تم شراء كل القائمة ✓'}
            </div>
          </div>
        );
      }

      const shown = v === 'shopping_column' ? items.slice(0, 3) : items.slice(0, 6);
      return (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between border-b border-sky-500/40 pb-1.5">
            <span className="text-xs font-extrabold" style={{ color: colors.text }}>
              {v === 'shopping_grid_card' ? 'التسوق' : 'قائمة التسوق'}
            </span>
            <span className="text-[10px] opacity-60" style={{ color: colors.text }}>
              المتبقي {fmt(remainingCount)}
            </span>
          </div>
          <div className={v === 'shopping_full_list' ? 'grid grid-cols-2 gap-x-3 gap-y-1.5' : 'space-y-1.5'}>
            {shown.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isInteractive) toggleShoppingItemDone(config.id, item.id);
                }}
                className="w-full flex items-center justify-between gap-2 text-start text-[11px] cursor-pointer hover:opacity-85"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                      item.done ? 'bg-sky-500 border-sky-500 text-white' : 'border-white/35'
                    }`}
                  >
                    {item.done && <Check className="w-2.5 h-2.5" />}
                  </span>
                  <span
                    className={`truncate ${item.done ? 'line-through opacity-45' : ''}`}
                    style={{ color: colors.text }}
                  >
                    {item.text}
                  </span>
                </div>
                <span className="text-[10px] opacity-55 shrink-0 tabular-nums" style={{ color: colors.text }}>
                  {fmt(item.qty)}
                </span>
              </button>
            ))}
          </div>
          {v === 'shopping_review_list' && isInteractive && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                clearCompletedShoppingItems(config.id);
              }}
              className="mt-1 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] font-bold text-slate-300 cursor-pointer"
            >
              مسح ما تم شراؤه
            </button>
          )}
        </div>
      );
    }

    // 8. Reminders Variants
    if (v?.startsWith('reminders_')) {
      const rems = config.reminderItems || [];
      const activeRems = rems.filter((r) => !r.done);
      const nextRem = activeRems[0] || rems[0];
      const remTimeDisplay = fmt(nextRem?.time || '4:30 م');

      if (v === 'reminders_today_count') {
        return (
          <div className="flex flex-col justify-between gap-2 h-full">
            <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: colors.text }}>
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              <span>التذكيرات</span>
            </div>
            <div className="text-4xl font-black tabular-nums leading-none" style={{ color: colors.text }}>
              {fmt(activeRems.length)}
            </div>
            <div>
              <div className="text-[10px] opacity-60" style={{ color: colors.text }}>
                اليوم
              </div>
              <div className="text-xs font-bold truncate" style={{ color: colors.text }}>
                {nextRem?.title || 'لا توجد مهام'}
              </div>
              <div className="text-[10px] text-amber-400 mt-0.5 tabular-nums">{remTimeDisplay}</div>
            </div>
          </div>
        );
      }

      if (v === 'reminders_next_ring') {
        return (
          <div className="flex flex-col justify-between gap-2 h-full">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isInteractive && nextRem) toggleReminderItemDone(config.id, nextRem.id);
                }}
                className={`w-7 h-7 rounded-full border-2 border-amber-500 shrink-0 flex items-center justify-center cursor-pointer ${
                  nextRem?.done ? 'bg-amber-500 text-black' : ''
                }`}
                aria-label="إنجاز التذكير"
              >
                {nextRem?.done && <Check className="w-3.5 h-3.5" />}
              </button>
              <div className="text-end min-w-0">
                <div className="text-[10px] opacity-65 flex items-center justify-end gap-1" style={{ color: colors.text }}>
                  <span>التذكير القادم</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                </div>
                <div className="text-xs font-extrabold truncate" style={{ color: colors.text }}>
                  {nextRem?.title || 'لا توجد مهام'}
                </div>
              </div>
            </div>
            <div className="text-end mt-1">
              <div className="text-2xl font-black tabular-nums leading-none" style={{ color: colors.text }}>
                {remTimeDisplay}
              </div>
              <div className="text-[10px] opacity-65 mt-1" style={{ color: colors.text }}>
                {sched.dayNameArabic} · متبقي {fmt(activeRems.length)}
              </div>
            </div>
          </div>
        );
      }

      if (v === 'reminders_strip') {
        return (
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-bold text-amber-400 shrink-0 tabular-nums">
              متبقي {fmt(activeRems.length)}
            </span>
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="text-end min-w-0">
                <div className="text-xs sm:text-sm font-bold truncate" style={{ color: colors.text }}>
                  {nextRem?.title || 'لا توجد مهام'}
                </div>
                <div className="text-[10px] opacity-65 tabular-nums" style={{ color: colors.text }}>
                  {remTimeDisplay}
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isInteractive && nextRem) toggleReminderItemDone(config.id, nextRem.id);
                }}
                className={`w-7 h-7 rounded-full border-2 border-amber-500 shrink-0 flex items-center justify-center cursor-pointer ${
                  nextRem?.done ? 'bg-amber-500 text-black' : ''
                }`}
                aria-label="إنجاز التذكير"
              >
                {nextRem?.done && <Check className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        );
      }

      return (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold" style={{ color: colors.text }}>
              {v === 'reminders_schedule' ? 'جدولي' : 'تذكيراتي'}
            </span>
            <span className="text-[10px] text-amber-400 font-bold tabular-nums">
              {fmt(activeRems.length)} نشط
            </span>
          </div>
          <div className="space-y-1.5">
            {rems.slice(0, 3).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isInteractive) toggleReminderItemDone(config.id, item.id);
                }}
                className="w-full flex items-center justify-between gap-2 text-[11px] cursor-pointer hover:opacity-85"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      item.done ? 'bg-amber-500 border-amber-500 text-black' : 'border-amber-500'
                    }`}
                  >
                    {item.done && <Check className="w-2.5 h-2.5" />}
                  </span>
                  <span className={`truncate ${item.done ? 'line-through opacity-45' : ''}`} style={{ color: colors.text }}>
                    {item.title}
                  </span>
                </div>
                <span className="text-[10px] text-amber-400/90 shrink-0 tabular-nums">{fmt(item.time)}</span>
              </button>
            ))}
          </div>
        </div>
      );
    }

    // 9. Focus Timer
    if (v === 'focus_pomodoro' || v === 'focus_deep_work') {
      const mins = Math.floor(focusSecLeft / 60);
      const secs = focusSecLeft % 60;
      const clockStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
      return (
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-violet-300">{config.noteContent || 'جلسة تركيز'}</div>
            <div className="text-3xl sm:text-4xl font-black tabular-nums mt-1" style={{ color: colors.text }}>
              {fmt(clockStr)}
            </div>
          </div>
          {isInteractive && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setFocusRunning((r) => !r);
                }}
                className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center cursor-pointer"
                aria-label="Play or Pause"
              >
                {focusRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setFocusRunning(false);
                  setFocusSecLeft(initialFocusSec);
                }}
                className="w-8 h-8 rounded-full bg-white/10 text-white flex items-center justify-center cursor-pointer"
                aria-label="Reset"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      );
    }

    // 10. Habits Tracker
    if (v === 'habits_weekly_dots' || v === 'habits_streak_card') {
      const habits = config.habitItems || [];
      return (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold" style={{ color: colors.text }}>
              العادات اليومية
            </span>
            <span className="text-[10px] text-emerald-400 font-bold">
              {fmt(habits.filter((h) => h.done).length)}/{fmt(habits.length)} اليوم
            </span>
          </div>
          <div className="space-y-1.5">
            {habits.slice(0, v === 'habits_streak_card' ? 2 : 3).map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isInteractive) toggleHabitItemDone(config.id, h.id);
                }}
                className="w-full flex items-center justify-between gap-2 text-[11px] cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                      h.done ? 'bg-emerald-500 border-emerald-500 text-black' : 'border-white/30'
                    }`}
                  >
                    {h.done && <Check className="w-3 h-3" />}
                  </span>
                  <span className="truncate" style={{ color: colors.text }}>
                    {h.title}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {h.dots.slice(-5).map((d, idx) => (
                    <span
                      key={idx}
                      className={`w-1.5 h-1.5 rounded-full ${d ? 'bg-emerald-400' : 'bg-white/15'}`}
                    />
                  ))}
                </div>
              </button>
            ))}
          </div>
        </div>
      );
    }

    // 10b. Habits Capsules (كبسولات العادات)
    if (v === 'habits_capsules') {
      const habits = config.habitItems || [];
      const doneCount = habits.filter((h) => h.done).length;
      return (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] opacity-65 tabular-nums" style={{ color: colors.text }}>
              {fmt(doneCount)} من {fmt(habits.length)}
            </span>
            <span className="text-xs font-extrabold" style={{ color: colors.text }}>
              عادات اليوم
            </span>
          </div>
          <div className="flex flex-wrap gap-2 justify-end">
            {habits.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (isInteractive) toggleHabitItemDone(config.id, h.id);
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-extrabold transition cursor-pointer ${
                  h.done
                    ? 'bg-[#22C55E] text-[#052E16] shadow-sm'
                    : 'bg-[#1B1D24] text-slate-200 border border-white/10 hover:border-white/25'
                }`}
              >
                {h.title}
              </button>
            ))}
          </div>
        </div>
      );
    }

    // 10c. Live Weather Variants
    if (v === 'weather_upcoming_hours') {
      const hours = weatherData?.hourly?.length
        ? weatherData.hourly.slice(0, 6).map((h, i) => ({
            label: i === 0 ? 'الآن' : h.time,
            temp: toDisplayTemp(h.temp, config.tempUnit),
            kind: h.kind,
          }))
        : Array.from({ length: 6 }, (_, i) => {
            const hh = (now.getHours() + i) % 24;
            return {
              label: i === 0 ? 'الآن' : `${String(hh).padStart(2, '0')}:00`,
              temp: toDisplayTemp(config.temperatureCelsius, config.tempUnit),
              kind: hh >= 6 && hh <= 18 ? ('sun' as const) : ('cloud' as const),
            };
          });
      return (
        <div className="grid grid-cols-6 gap-1.5 text-center py-2">
          {hours.map((h, idx) => (
            <div key={idx} className="flex flex-col items-center gap-2">
              <span className="text-[10px] opacity-65 tabular-nums" style={{ color: colors.text }}>
                {fmt(h.label)}
              </span>
              {h.kind === 'sun' ? (
                <Sun className="w-5 h-5 text-amber-400 fill-amber-400" />
              ) : h.kind === 'partly' ? (
                <CloudSun className="w-5 h-5 text-amber-300" />
              ) : h.kind === 'rain' ? (
                <CloudRain className="w-5 h-5 text-sky-300" />
              ) : (
                <Cloud className="w-5 h-5 text-slate-100 fill-slate-100" />
              )}
              <span className="text-xs font-extrabold tabular-nums" style={{ color: colors.text }}>
                {fmt(h.temp)}°
              </span>
            </div>
          ))}
        </div>
      );
    }

    if (v === 'weather_now_and_days') {
      const curTemp = toDisplayTemp(weatherData?.temp ?? config.temperatureCelsius, config.tempUnit);
      const cond = weatherData?.conditionAr ?? config.weatherCondition;
      const daysAr = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
      const rows = weatherData?.daily?.length
        ? weatherData.daily.slice(0, 4).map((d) => ({
            day: d.label,
            hi: toDisplayTemp(d.max, config.tempUnit),
            lo: toDisplayTemp(d.min, config.tempUnit),
            kind: d.kind,
          }))
        : Array.from({ length: 4 }, (_, i) => ({
            day: i === 0 ? 'اليوم' : daysAr[(now.getDay() + i) % 7],
            hi: toDisplayTemp(config.temperatureCelsius + 3 - i, config.tempUnit),
            lo: toDisplayTemp(config.temperatureCelsius - 5 - i, config.tempUnit),
            kind: 'sun' as const,
          }));
      return (
        <div className="flex items-center justify-between gap-3 py-1">
          <div className="flex-1 space-y-1.5 min-w-0">
            {rows.map((r) => (
              <div key={r.day} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="tabular-nums opacity-60 shrink-0" style={{ color: colors.text }}>
                  {fmt(r.lo)}°
                </span>
                <span className="tabular-nums font-bold shrink-0" style={{ color: colors.text }}>
                  {fmt(r.hi)}°
                </span>
                {r.kind === 'sun' ? (
                  <Sun className="w-3.5 h-3.5 text-amber-400 fill-amber-400 shrink-0" />
                ) : r.kind === 'partly' ? (
                  <CloudSun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                ) : r.kind === 'rain' ? (
                  <CloudRain className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                ) : (
                  <Cloud className="w-3.5 h-3.5 text-slate-200 fill-slate-200 shrink-0" />
                )}
                <span className="truncate opacity-80 text-end" style={{ color: colors.text }}>
                  {r.day}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-col items-center text-center shrink-0 ps-2 border-s border-white/10">
            <Sun className="w-9 h-9 text-amber-400 fill-amber-400" />
            <div className="text-3xl font-black tabular-nums leading-tight mt-1" style={{ color: colors.text }}>
              {fmt(curTemp)}°
            </div>
            <div className="text-[10px] opacity-70" style={{ color: colors.text }}>
              {cond}
            </div>
            <div className="text-[10px] font-bold opacity-90" style={{ color: colors.text }}>
              {config.cityName.split('(')[0].trim()}
            </div>
          </div>
        </div>
      );
    }

    if (v === 'weather_week_glance') {
      const daysAr = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
      const week = weatherData?.daily?.length
        ? weatherData.daily.slice(0, 7).map((d) => ({
            day: d.label,
            temp: toDisplayTemp(d.max, config.tempUnit),
            kind: d.kind,
          }))
        : Array.from({ length: 7 }, (_, i) => ({
            day: i === 0 ? 'اليوم' : daysAr[(now.getDay() + i) % 7],
            temp: toDisplayTemp(config.temperatureCelsius, config.tempUnit),
            kind: 'sun' as const,
          }));
      return (
        <div className="grid grid-cols-7 gap-1 text-center py-2">
          {week.map((w) => (
            <div key={w.day} className="flex flex-col items-center gap-2">
              <span className="text-[10px] opacity-65 truncate" style={{ color: colors.text }}>
                {w.day}
              </span>
              {w.kind === 'sun' ? (
                <Sun className="w-4 h-4 text-amber-400 fill-amber-400" />
              ) : w.kind === 'partly' ? (
                <CloudSun className="w-4 h-4 text-amber-300" />
              ) : w.kind === 'rain' ? (
                <CloudRain className="w-4 h-4 text-sky-300" />
              ) : (
                <Cloud className="w-4 h-4 text-slate-100 fill-slate-100" />
              )}
              <span className="text-xs font-extrabold tabular-nums" style={{ color: colors.text }}>
                {fmt(w.temp)}°
              </span>
            </div>
          ))}
        </div>
      );
    }

    if (v === 'weather_details_sky') {
      const curTemp = toDisplayTemp(weatherData?.temp ?? config.temperatureCelsius, config.tempUnit);
      const cond = weatherData?.conditionAr ?? config.weatherCondition;
      const humidity = weatherData?.humidityPct ?? 48;
      const wind = weatherData?.windKmh ?? 12;
      const precip = weatherData?.precipProb ?? 0;
      const metrics = [
        { label: 'الإحساس', value: `${fmt(curTemp + 1)}°`, icon: Thermometer, color: 'text-rose-300' },
        { label: 'الرطوبة', value: `${fmt(humidity)}%`, icon: Droplets, color: 'text-sky-200' },
        { label: 'الرياح', value: `${fmt(wind)} كم/س`, icon: Wind, color: 'text-slate-100' },
        { label: 'المطر', value: `${fmt(precip)}%`, icon: Umbrella, color: 'text-rose-300' },
      ];
      return (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sun className="w-7 h-7 text-amber-400 fill-amber-400" />
              <span className="text-3xl font-black tabular-nums text-white">{fmt(curTemp)}°</span>
            </div>
            <div className="text-end">
              <div className="text-sm font-black text-white">{config.cityName.split('(')[0].trim()}</div>
              <div className="text-[11px] text-white/80">{cond}</div>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {metrics.map((m) => {
              const IconComp = m.icon;
              return (
                <div
                  key={m.label}
                  className="rounded-2xl bg-white/15 backdrop-blur-xs py-2 px-1 text-center flex flex-col items-center gap-1"
                >
                  <IconComp className={`w-3.5 h-3.5 ${m.color}`} />
                  <span className="text-[11px] font-black text-white tabular-nums">{m.value}</span>
                  <span className="text-[9px] text-white/80">{m.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // 10d. Thuluth + Next League Match
    if (v === 'thuluth_next_league_match') {
      const [hh, mm] = stats.currentTimeFormatted.split(':');
      const nextMatch = liveMatches.find((m) => m.statusState === 'in' || m.statusState === 'pre') || liveMatches[0];
      const homeLabel = nextMatch?.homeName || config.footballHome;
      const awayLabel = nextMatch?.awayName || config.footballAway;
      const midLabel = nextMatch
        ? nextMatch.statusState === 'pre'
          ? new Date(nextMatch.kickoffIso).toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: !resolved24h,
            })
          : `${nextMatch.homeScore} - ${nextMatch.awayScore}`
        : config.footballScore;
      const subLabel = nextMatch ? `${nextMatch.leagueNameAr} • ${nextMatch.statusTextAr}` : config.footballStatus;

      return (
        <div className="flex flex-col gap-2 py-1">
          <div className="text-center text-[10px] opacity-65 tabular-nums" style={{ color: colors.text }}>
            {fmt(sched.dateHijriFormatted)} &nbsp;|&nbsp; {fmt(sched.dateGregorianFormatted)}
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col items-center gap-2 shrink-0 max-w-[96px]">
              <span
                className="text-5xl sm:text-6xl leading-[0.88] tabular-nums"
                style={{ color: colors.text, fontFamily: "'Anton', sans-serif" }}
              >
                {mm}
              </span>
              <div className="flex items-center gap-1.5 text-xs font-bold max-w-full" style={{ color: colors.text }}>
                <span className="truncate">{awayLabel}</span>
                <span className="w-5 h-5 rounded-full bg-white/10 text-[10px] flex items-center justify-center font-black shrink-0">
                  {awayLabel.slice(0, 1)}
                </span>
              </div>
            </div>

            <div className="flex-1 text-center flex flex-col items-center justify-center gap-1 min-w-0">
              <div
                className="text-2xl sm:text-3xl font-bold leading-snug"
                style={{ color: colors.text, fontFamily: arFont, transform: `scale(${thuluthScale})` }}
              >
                {sched.dayNameArabic}
              </div>
              <div className="text-xs font-extrabold tabular-nums mt-1" style={{ color: colors.text }}>
                {fmt(midLabel)}
              </div>
              <div className="text-[10px] opacity-60 truncate max-w-full" style={{ color: colors.text }}>
                {fmt(subLabel)}
              </div>
            </div>

            <div className="flex flex-col items-center gap-2 shrink-0 max-w-[96px]">
              <span
                className="text-5xl sm:text-6xl leading-[0.88] tabular-nums"
                style={{ color: colors.text, fontFamily: "'Anton', sans-serif" }}
              >
                {hh}
              </span>
              <div className="flex items-center gap-1.5 text-xs font-bold max-w-full" style={{ color: colors.text }}>
                <span className="w-5 h-5 rounded-full bg-white/10 text-[10px] flex items-center justify-center font-black shrink-0">
                  {homeLabel.slice(0, 1)}
                </span>
                <span className="truncate">{homeLabel}</span>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // 10e. Music Player Classic (Synced live with Audio Player library: Phone files, URLs & Built-in sounds)
    if (v === 'music_player_classic') {
      const track = audioLib.tracks.find((t) => t.id === audioLib.currentTrackId) ?? audioLib.tracks[0];
      const durationSec = audioLib.duration > 0 ? audioLib.duration : track?.durationSec || 240;
      const elapsedSec = Math.min(durationSec, Math.max(0, audioLib.currentTime));
      const progressPct = durationSec > 0 ? Math.min(100, Math.round((elapsedSec / durationSec) * 100)) : 0;
      const playingThis = audioLib.isPlaying && Boolean(track);

      return (
        <div className="flex flex-col items-center text-center gap-3 py-1">
          <div className="w-full flex items-center justify-between gap-2 px-1">
            <span className="text-[10px] font-bold text-teal-300/90 bg-teal-500/15 border border-teal-400/25 px-2 py-0.5 rounded-full truncate">
              {track ? getAudioSourceBadge(track.sourceType) : 'أصوات'}
            </span>
            {isInteractive && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  navigateTo({ name: 'AudioPlayer' });
                }}
                className="text-[10px] font-bold text-slate-300 hover:text-white underline underline-offset-2 cursor-pointer shrink-0"
              >
                المشغل
              </button>
            )}
          </div>

          <div
            onClick={(e) => {
              if (!isInteractive) return;
              e.stopPropagation();
              navigateTo({ name: 'AudioPlayer' });
            }}
            className="space-y-0.5 cursor-pointer max-w-full px-1"
          >
            <div className="text-base sm:text-lg font-black text-white truncate max-w-[210px]">
              {track?.title || 'مشغل الأصوات'}
            </div>
            <div className="text-[11px] text-slate-300/80 truncate max-w-[210px]">
              {track?.artist || 'أضف صوتاً من الهاتف'}
            </div>
          </div>

          <div className="w-full space-y-1.5 px-1">
            <div
              onClick={(e) => {
                e.stopPropagation();
                if (!isInteractive || !track) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = Math.max(0, Math.min(1, (rect.right - e.clientX) / rect.width));
                audioLibrary.seekTo(Math.round(ratio * durationSec));
              }}
              className="relative h-2 rounded-full bg-white/15 cursor-pointer"
            >
              <div
                className="h-full rounded-full bg-teal-300 transition-all ms-auto"
                style={{ width: `${progressPct}%` }}
              />
              <div
                className="w-3.5 h-3.5 rounded-full bg-white shadow absolute top-1/2 -translate-y-1/2 translate-x-1/2"
                style={{ right: `${progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400 tabular-nums">
              <span>{fmt(formatAudioTime(elapsedSec))}</span>
              <span>{fmt(formatAudioTime(durationSec))}</span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!isInteractive) return;
                void audioLibrary.playNext();
              }}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              aria-label="التالي"
            >
              <SkipForward className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!isInteractive) return;
                void audioLibrary.togglePlayPause(track?.id);
              }}
              className="w-10 h-10 rounded-full bg-teal-400 hover:bg-teal-300 text-[#042420] flex items-center justify-center cursor-pointer"
              aria-label={playingThis ? 'إيقاف مؤقت' : 'تشغيل'}
            >
              {playingThis ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ms-0.5" />}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!isInteractive) return;
                void audioLibrary.playPrev();
              }}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              aria-label="السابق"
            >
              <SkipBack className="w-4 h-4" />
            </button>
          </div>
        </div>
      );
    }

    // 10f. Liquid Analog Clock (Liquid)
    if (v === 'clock_liquid_analog') {
      const sec = now.getSeconds();
      const min = now.getMinutes();
      const hr = now.getHours() % 12;
      const secDeg = sec * 6;
      const minDeg = min * 6 + sec * 0.1;
      const hrDeg = hr * 30 + min * 0.5;
      const weekdayEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][now.getDay()];

      return (
        <div className="flex items-center justify-center py-1">
          <div className="relative w-32 h-32 rounded-full p-1 bg-gradient-to-br from-slate-200/80 via-slate-500/40 to-slate-800 shadow-2xl">
            <svg viewBox="0 0 120 120" className="w-full h-full rounded-full bg-[#191C22]">
              <circle cx="60" cy="60" r="56" fill="#191C22" stroke="#475569" strokeWidth="1.5" />
              {Array.from({ length: 12 }).map((_, idx) => {
                const angle = (idx * 30 * Math.PI) / 180;
                const isMajor = idx % 3 === 0;
                return (
                  <line
                    key={idx}
                    x1={60 + (isMajor ? 45 : 49) * Math.sin(angle)}
                    y1={60 - (isMajor ? 45 : 49) * Math.cos(angle)}
                    x2={60 + 53 * Math.sin(angle)}
                    y2={60 - 53 * Math.cos(angle)}
                    stroke="#F8FAFC"
                    strokeOpacity={isMajor ? 0.95 : 0.65}
                    strokeWidth={isMajor ? 2 : 1.1}
                    strokeLinecap="round"
                  />
                );
              })}
              {/* Date pill at 3 o'clock */}
              <g>
                <rect x="73" y="54" width="24" height="12" rx="6" fill="#2A2F3A" stroke="#475569" strokeWidth="0.6" />
                <text x="85" y="62.2" textAnchor="middle" fontSize="6" fontWeight="700" fill="#E2E8F0">
                  {weekdayEn} <tspan fill="#F59E0B">{fmt(now.getDate())}</tspan>
                </text>
              </g>
              <line
                x1="60"
                y1="60"
                x2="60"
                y2="34"
                stroke="#F1F5F9"
                strokeWidth="4.2"
                strokeLinecap="round"
                transform={`rotate(${hrDeg} 60 60)`}
              />
              <line
                x1="60"
                y1="60"
                x2="60"
                y2="18"
                stroke="#F1F5F9"
                strokeWidth="2.8"
                strokeLinecap="round"
                transform={`rotate(${minDeg} 60 60)`}
              />
              <line
                x1="60"
                y1="72"
                x2="60"
                y2="14"
                stroke="#F59E0B"
                strokeWidth="1.3"
                strokeLinecap="round"
                transform={`rotate(${secDeg} 60 60)`}
              />
              <circle cx="60" cy="60" r="3.4" fill="#F59E0B" />
              <circle cx="60" cy="60" r="1.4" fill="#191C22" />
            </svg>
          </div>
        </div>
      );
    }

    // 10g. Thuluth Hijri Calendar Month Matrix (Real Dynamic Hijri Grid)
    if (v === 'thuluth_hijri_month') {
      const daysHeader = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
      const curDay = Math.max(1, Math.min(30, sched.hijriDay));
      const cells = computeDynamicHijriGrid(now, curDay);
      const liveTemp = toDisplayTemp(weatherData?.temp ?? config.temperatureCelsius, config.tempUnit);

      return (
        <div className="grid grid-cols-12 gap-3 items-center py-1">
          <div className="col-span-7 space-y-2">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold text-sky-400">{sched.hijriMonthNameArabic}</span>
              <span className="opacity-70" style={{ color: colors.text }}>
                {fmt(sched.hijriYear)} هـ
              </span>
            </div>
            <div className="grid grid-cols-7 gap-0.5 text-center">
              {daysHeader.map((dh) => (
                <span key={dh} className="text-[8px] opacity-55 truncate" style={{ color: colors.text }}>
                  {dh}
                </span>
              ))}
              {cells.map((cell, idx) => {
                const isWeekend = cell.col === 5 || cell.col === 6;
                const isToday = !cell.outside && cell.num === curDay;
                return (
                  <span
                    key={`${idx}_${cell.num}`}
                    className={`h-4 flex items-center justify-center text-[9px] tabular-nums rounded-full mx-auto w-4 ${
                      isToday
                        ? 'bg-white text-black font-black'
                        : cell.outside
                        ? 'opacity-25'
                        : isWeekend
                        ? 'text-sky-400 font-bold'
                        : 'opacity-85'
                    }`}
                    style={!isToday && !isWeekend ? { color: colors.text } : undefined}
                  >
                    {fmt(cell.num)}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="col-span-5 flex flex-col items-center text-center gap-1.5 border-s border-white/10 ps-2">
            <div
              className="text-xl sm:text-2xl font-bold leading-none"
              style={{ color: colors.text, fontFamily: arFont }}
            >
              {sched.dayNameArabic}
            </div>
            <div
              className="text-4xl sm:text-5xl leading-[0.88] tabular-nums"
              style={{ color: colors.text, fontFamily: "'Anton', sans-serif" }}
            >
              {stats.currentTimeFormatted}
            </div>
            <div className="flex items-center gap-3 text-[10px] font-bold mt-1 tabular-nums" style={{ color: colors.text }}>
              <span className="inline-flex items-center gap-1">
                <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
                {fmt(stats.batteryPct)}%
              </span>
              <span className="inline-flex items-center gap-1">
                <Moon className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                {fmt(liveTemp)}°
              </span>
            </div>
          </div>
        </div>
      );
    }

    // 10h. Prayer Timeline with Live Moon Phase & Progress
    if (v === 'prayer_timeline_moon') {
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const fajrMins = parseHmMinutes(sched.fajr);
      const ishaMins = Math.max(fajrMins + 60, parseHmMinutes(sched.isha));
      const dayPct = Math.max(4, Math.min(98, Math.round(((nowMins - fajrMins) / (ishaMins - fajrMins)) * 100)));
      const moon = computeMoonPhase(now);

      const timeline = [
        { name: 'الفجر', time: sched.fajr, passed: nowMins >= parseHmMinutes(sched.fajr) },
        { name: 'الشروق', time: sched.shurooq, passed: nowMins >= parseHmMinutes(sched.shurooq) },
        { name: 'الظهر', time: sched.dhuhr, passed: nowMins >= parseHmMinutes(sched.dhuhr) },
        { name: 'العصر', time: sched.asr, passed: nowMins >= parseHmMinutes(sched.asr) },
        { name: 'المغرب', time: sched.maghrib, passed: nowMins >= parseHmMinutes(sched.maghrib) },
        { name: 'العشاء', time: sched.isha, passed: nowMins >= parseHmMinutes(sched.isha) },
      ];
      return (
        <div className="flex flex-col gap-3 py-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <svg width="34" height="34" viewBox="0 0 36 36" className="shrink-0">
                <circle cx="18" cy="18" r="16" fill="#23252C" />
                <path
                  d={
                    moon.ageRatio <= 0.5
                      ? `M18,2 A16,16 0 1,1 18,34 A${Math.max(1, Math.round(Math.abs(1 - moon.ageRatio * 4) * 16))},16 0 0,${moon.ageRatio < 0.25 ? 0 : 1} 18,2 Z`
                      : `M18,2 A16,16 0 1,0 18,34 A${Math.max(1, Math.round(Math.abs((moon.ageRatio - 0.5) * 4 - 1) * 16))},16 0 0,${moon.ageRatio < 0.75 ? 1 : 0} 18,2 Z`
                  }
                  fill="#EFECE6"
                />
              </svg>
              <div className="text-start">
                <div className="text-xs font-black tabular-nums" style={{ color: colors.text }}>
                  {fmt(sched.hijriDay)} {sched.hijriMonthNameArabic} {fmt(sched.hijriYear)}
                </div>
                <div className="text-[10px] opacity-65" style={{ color: colors.text }}>
                  {moon.labelAr}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-sm font-black tabular-nums text-emerald-400">
                {fmt(sched.timeRemainingFormatted.replace(/[^\d:]/g, '') || '0:23')}
              </span>
              <div className="text-end">
                <div className="text-[10px] opacity-65" style={{ color: colors.text }}>
                  الصلاة القادمة
                </div>
                <div className="text-lg font-black leading-none" style={{ color: colors.text }}>
                  {sched.nextPrayerName}
                </div>
              </div>
            </div>
          </div>

          <div className="relative h-1.5 rounded-full bg-white/10">
            <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${dayPct}%` }} />
            <div
              className="w-3 h-3 rounded-full bg-white shadow absolute top-1/2 -translate-y-1/2 transition-all"
              style={{ left: `${dayPct}%` }}
            />
          </div>

          <div className="grid grid-cols-6 gap-1 text-center pt-1">
            {timeline.map((node) => {
              const isNext = sched.nextPrayerName === node.name;
              return (
                <div key={node.name} className="flex flex-col items-center gap-1.5">
                  <span className={`text-[10px] ${isNext ? 'text-emerald-400 font-extrabold' : 'opacity-70'}`} style={!isNext ? { color: colors.text } : undefined}>
                    {node.name}
                  </span>
                  <div className="w-full flex items-center justify-center relative">
                    <div className="absolute inset-x-0 h-[1px] bg-white/15" />
                    <span
                      className={`relative z-10 w-2 h-2 rounded-full ${
                        node.passed ? 'bg-white' : 'bg-white/25'
                      }`}
                    />
                  </div>
                  <span
                    className={`text-[10px] font-bold tabular-nums ${isNext ? 'text-emerald-400' : ''}`}
                    style={!isNext ? { color: colors.text } : undefined}
                  >
                    {fmt(node.time)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // 11. Football Big Matches / Thuluth Live Score / La Liga Live Stats
    if (v === 'football_big_matches') {
      const displayMatches =
        liveMatches.length > 0
          ? liveMatches.slice(0, 4).map((m) => ({
              id: m.id,
              home: m.homeName,
              away: m.awayName,
              mid:
                m.statusState === 'pre'
                  ? new Date(m.kickoffIso).toLocaleTimeString('en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: !resolved24h,
                    })
                  : `${m.homeScore} - ${m.awayScore}`,
              sub: m.statusTextAr,
              live: m.statusState === 'in',
            }))
          : [
              { id: 'f1', home: 'ريال مدريد', away: 'بايرن ميونخ', mid: '2 - 1', sub: 'انتهت', live: false },
              { id: 'f2', home: 'أرسنال', away: 'باريس', mid: '1 - 1', sub: 'انتهت', live: false },
              { id: 'f3', home: 'برشلونة', away: 'إنتر', mid: '21:00', sub: 'اليوم', live: false },
              { id: 'f4', home: 'ليفربول', away: 'مانشستر سيتي', mid: '22:30', sub: 'اليوم', live: false },
            ];
      return (
        <div className="space-y-2 py-0.5">
          {displayMatches.map((m) => (
            <div key={m.id} className="grid grid-cols-3 items-center gap-2 text-[11px] py-1 border-b border-white/5 last:border-0">
              <div className="font-bold text-end truncate" style={{ color: colors.text }}>
                {m.away}
              </div>
              <div className="text-center">
                <div className={`font-black tabular-nums ${m.live ? 'text-emerald-400' : 'text-white'}`}>
                  {fmt(m.mid)}
                </div>
                {m.sub && <div className="text-[9px] text-slate-400 truncate">{fmt(m.sub)}</div>}
              </div>
              <div className="font-bold text-start truncate" style={{ color: colors.text }}>
                {m.home}
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (v === 'thuluth_live_score') {
      const m = liveMatches.find((x) => x.statusState === 'in') || liveMatches[0];
      const home = m?.homeName || config.footballHome;
      const away = m?.awayName || config.footballAway;
      const score = m ? (m.statusState === 'pre' ? 'VS' : `${m.homeScore} - ${m.awayScore}`) : config.footballScore;
      const status = m?.statusTextAr || config.footballStatus;
      return (
        <div className="flex flex-col items-center text-center gap-2 py-1">
          <div className="text-[9px] opacity-65 tabular-nums" style={{ color: colors.text }}>
            {fmt(sched.dateHijriFormatted)} &nbsp;|&nbsp; {fmt(sched.dateGregorianFormatted)}
          </div>
          <div className="relative flex flex-col items-center justify-center my-0.5">
            <span
              className="text-5xl leading-[0.85] tabular-nums opacity-95"
              style={{ color: colors.text, fontFamily: "'Anton', sans-serif" }}
            >
              {stats.currentTimeFormatted}
            </span>
            <span
              className="text-xl font-bold -mt-3 drop-shadow"
              style={{ color: colors.text, fontFamily: arFont }}
            >
              {sched.dayNameArabic}
            </span>
          </div>
          <div className="flex items-center justify-center gap-2 text-[11px] font-bold">
            <span className="truncate max-w-[85px]" style={{ color: colors.text }}>{away}</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-black tabular-nums shrink-0">
              {fmt(score)} · {fmt(status)}
            </span>
            <span className="truncate max-w-[85px]" style={{ color: colors.text }}>{home}</span>
          </div>
        </div>
      );
    }

    if (v === 'football_laliga_live') {
      const m = liveMatches.find((x) => x.leagueId === 'esp.1') || liveMatches[0];
      const home = m?.homeName || config.footballHome;
      const away = m?.awayName || config.footballAway;
      const score = m ? (m.statusState === 'pre' ? 'VS' : `${m.homeScore} - ${m.awayScore}`) : config.footballScore;
      const status = m?.statusTextAr || config.footballStatus;
      const statRows = [
        { label: 'الاستحواذ', left: '61%', right: '39%', pctLeft: 61 },
        { label: 'التسديدات على المرمى', left: '7', right: '4', pctLeft: 64 },
        { label: 'الركنيات', left: '5', right: '3', pctLeft: 62 },
      ];
      return (
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between text-[10px] opacity-65" style={{ color: colors.text }}>
            <span>{fmt(sched.dateGregorianFormatted)}</span>
            <span className="font-bold">{m?.leagueNameAr || 'الدوري الإسباني'}</span>
          </div>

          <div className="flex items-center justify-between gap-2 text-center">
            <div className="flex-1 min-w-0">
              {m?.awayLogo ? (
                <img src={m.awayLogo} alt={away} referrerPolicy="no-referrer" className="w-9 h-9 mx-auto mb-1 object-contain" />
              ) : (
                <div className="w-9 h-9 rounded-full bg-rose-500/20 border border-rose-400/40 mx-auto mb-1 flex items-center justify-center text-xs font-black text-rose-300">
                  {away.slice(0, 1)}
                </div>
              )}
              <div className="text-xs font-bold truncate" style={{ color: colors.text }}>
                {away}
              </div>
            </div>

            <div className="flex flex-col items-center gap-0.5 shrink-0">
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[9px] font-black">
                {m?.statusState === 'in' ? 'مباشر' : m?.statusState === 'post' ? 'انتهت' : 'قريباً'}
              </span>
              <div className="text-2xl font-black tabular-nums" style={{ color: colors.text }}>
                {fmt(score)}
              </div>
              <span className="text-[10px] text-emerald-400 font-bold tabular-nums">{fmt(status)}</span>
            </div>

            <div className="flex-1 min-w-0">
              {m?.homeLogo ? (
                <img src={m.homeLogo} alt={home} referrerPolicy="no-referrer" className="w-9 h-9 mx-auto mb-1 object-contain" />
              ) : (
                <div className="w-9 h-9 rounded-full bg-white/15 border border-white/30 mx-auto mb-1 flex items-center justify-center text-xs font-black text-white">
                  {home.slice(0, 1)}
                </div>
              )}
              <div className="text-xs font-bold truncate" style={{ color: colors.text }}>
                {home}
              </div>
            </div>
          </div>

          {(m?.scorersHome.length || m?.scorersAway.length) ? (
            <div className="grid grid-cols-2 gap-2 text-[10px] opacity-80 border-y border-white/10 py-1.5">
              <div className="text-start">{m.scorersAway.map((s, idx) => <div key={idx}>{fmt(s)}</div>)}</div>
              <div className="text-end">{m.scorersHome.map((s, idx) => <div key={idx}>{fmt(s)}</div>)}</div>
            </div>
          ) : (
            <div className="space-y-1.5">
              {statRows.map((sr) => (
                <div key={sr.label} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10px] tabular-nums" style={{ color: colors.text }}>
                    <span>{fmt(sr.left)}</span>
                    <span className="opacity-65">{sr.label}</span>
                    <span>{fmt(sr.right)}</span>
                  </div>
                  <div className="h-1 rounded-full bg-white/15 overflow-hidden flex">
                    <div className="bg-amber-400 h-full" style={{ width: `${sr.pctLeft}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    // 11. Football Live & Upcoming
    if (v === 'football_live_match' || v === 'football_upcoming') {
      const m =
        v === 'football_live_match'
          ? liveMatches.find((x) => x.statusState === 'in') || liveMatches[0]
          : liveMatches.find((x) => x.statusState === 'pre') || liveMatches[1] || liveMatches[0];
      const home = m?.homeName || config.footballHome;
      const away = m?.awayName || config.footballAway;
      const score = m
        ? m.statusState === 'pre'
          ? new Date(m.kickoffIso).toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: !resolved24h,
            })
          : `${m.homeScore} - ${m.awayScore}`
        : config.footballScore;
      const status = m?.statusTextAr || config.footballStatus;

      return (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
              {fmt(status)}
            </span>
            <span className="opacity-65 truncate max-w-[120px]" style={{ color: colors.text }}>
              {m?.leagueNameAr || 'كرة القدم'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-center">
            <div className="flex-1 min-w-0">
              {m?.homeLogo ? (
                <img src={m.homeLogo} alt={home} referrerPolicy="no-referrer" className="w-8 h-8 mx-auto mb-1 object-contain" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-rose-500/20 border border-rose-400/40 mx-auto mb-1 flex items-center justify-center text-xs font-black text-rose-300">
                  {home.slice(0, 2)}
                </div>
              )}
              <div className="text-xs font-bold truncate" style={{ color: colors.text }}>
                {home}
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-black tabular-nums px-2" style={{ color: colors.text }}>
              {fmt(score)}
            </div>
            <div className="flex-1 min-w-0">
              {m?.awayLogo ? (
                <img src={m.awayLogo} alt={away} referrerPolicy="no-referrer" className="w-8 h-8 mx-auto mb-1 object-contain" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-sky-500/20 border border-sky-400/40 mx-auto mb-1 flex items-center justify-center text-xs font-black text-sky-300">
                  {away.slice(0, 2)}
                </div>
              )}
              <div className="text-xs font-bold truncate" style={{ color: colors.text }}>
                {away}
              </div>
            </div>
          </div>
        </div>
      );
    }

    // 12. Occasions (Dynamic Calendar Countdown)
    if (v === 'occasion_countdown' || v === 'occasion_eid') {
      const dynamicDays = computeDynamicOccasionDays(
        config.occasionTitle,
        config.occasionDate,
        config.occasionDaysLeft,
        sched.hijriMonthNumber,
        sched.hijriDay,
        now
      );
      return (
        <div className="flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-rose-300 truncate">{config.occasionTitle}</span>
            <span className="opacity-70 shrink-0 tabular-nums" style={{ color: colors.text }}>
              {fmt(config.occasionDate)}
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-black tabular-nums leading-none" style={{ color: colors.text }}>
              {fmt(dynamicDays)}
            </span>
            <span className="text-xs opacity-75" style={{ color: colors.text }}>
              يوم متبقي
            </span>
          </div>
        </div>
      );
    }

    // 13. CRT Phosphor Device (Live Device Sensors)
    if (v === 'device_crt_phosphor') {
      return (
        <div className="font-mono text-[11px] space-y-1.5 text-emerald-400">
          <div className="flex items-center justify-between border-b border-emerald-500/30 pb-1">
            <span className="font-bold">SYS_MONITOR // CRT</span>
            <span className="tabular-nums">{fmt(stats.batteryPct)}% PWR</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 tabular-nums">
            <div>CPU: {fmt(stats.cpuCores)} CORES</div>
            <div>RAM: {fmt(stats.ramGb)} GB</div>
            <div>DSK: {fmt(stats.availableStorageGb)} GB</div>
            <div>NET: {stats.networkLabel}</div>
          </div>
        </div>
      );
    }

    // 14. Additional Real Interactive Widgets (Hijri, Clocks, Islamic, Prayer, Weather, Calendar, Device, Focus, Occasions, Music, Football)
    if (v === 'hijri_ramadan_countdown') {
      const daysRamadan = computeDynamicOccasionDays('رمضان', '1 رمضان', 60, sched.hijriMonthNumber, sched.hijriDay, now);
      const daysFitr = computeDynamicOccasionDays('الفطر', '1 شوال', 90, sched.hijriMonthNumber, sched.hijriDay, now);
      const daysAdha = computeDynamicOccasionDays('الأضحى', '10 ذو الحجة', 150, sched.hijriMonthNumber, sched.hijriDay, now);
      return (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-black text-emerald-300">المواسم الإسلامية</span>
            <span className="opacity-75 tabular-nums" style={{ color: colors.text }}>
              {fmt(sched.dateHijriFormatted)}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { label: 'رمضان', days: daysRamadan },
              { label: 'عيد الفطر', days: daysFitr },
              { label: 'عيد الأضحى', days: daysAdha },
            ].map((ev) => (
              <div key={ev.label} className="rounded-xl bg-white/10 p-2">
                <div className="text-xl font-black tabular-nums text-emerald-300">{fmt(ev.days)}</div>
                <div className="text-[10px] font-bold opacity-85 mt-0.5" style={{ color: colors.text }}>
                  يوم · {ev.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (v === 'hijri_white_days') {
      const hDay = sched.hijriDay;
      const isWhiteDay = hDay === 13 || hDay === 14 || hDay === 15;
      const isSunnahDay = now.getDay() === 1 || now.getDay() === 4;
      const daysTo13 = hDay <= 13 ? 13 - hDay : 30 - hDay + 13;
      return (
        <div className="flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-bold text-amber-300">الأيام البيض</span>
            <span className="px-2 py-0.5 rounded-full bg-white/10 text-[9px] font-bold" style={{ color: colors.text }}>
              {isWhiteDay ? 'اليوم من البيض' : isSunnahDay ? 'صيام سنة' : `بعد ${fmt(daysTo13)} يوم`}
            </span>
          </div>
          <div className="flex items-center justify-center gap-2 py-1">
            {[13, 14, 15].map((d) => (
              <span
                key={d}
                className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-black tabular-nums border ${
                  hDay === d ? 'bg-amber-400 text-black border-amber-300' : 'bg-white/10 text-amber-100 border-white/15'
                }`}
              >
                {fmt(d)}
              </span>
            ))}
          </div>
          <div className="text-[10px] text-center opacity-75 truncate" style={{ color: colors.text }}>
            {sched.hijriMonthNameArabic} {fmt(sched.hijriYear)} هـ
          </div>
        </div>
      );
    }

    if (v === 'clock_world_dual') {
      const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
      const formatTz = (offsetHours: number) => {
        const d = new Date(utcMs + offsetHours * 3600000);
        const h = d.getHours();
        const m = String(d.getMinutes()).padStart(2, '0');
        const txt = resolved24h
          ? `${String(h).padStart(2, '0')}:${m}`
          : `${h % 12 || 12}:${m} ${h >= 12 ? 'م' : 'ص'}`;
        return fmt(txt);
      };
      return (
        <div className="flex flex-col gap-2">
          <div className="text-[11px] font-bold text-sky-300">الساعة العالمية الحية</div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              { city: 'مكة المكرمة', time: formatTz(3) },
              { city: 'لندن', time: formatTz(0) },
              { city: 'نيويورك', time: formatTz(-5) },
            ].map((c) => (
              <div key={c.city} className="rounded-xl bg-white/10 p-2">
                <div className="text-sm sm:text-base font-black tabular-nums text-white">{c.time}</div>
                <div className="text-[10px] text-sky-200/80 mt-0.5 truncate">{c.city}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (v === 'clock_digital_seconds_neon') {
      return (
        <div className="flex flex-col justify-between gap-2 py-1">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-bold text-sky-400">{sched.dayNameArabic}</span>
            <span className="tabular-nums opacity-75" style={{ color: colors.text }}>
              {fmt(stats.batteryPct)}%
            </span>
          </div>
          <div className="flex items-baseline justify-center gap-1 tabular-nums">
            <span className="text-3xl sm:text-4xl font-black text-white">{stats.currentTimeFormatted}</span>
            <span className="text-lg font-black text-sky-400">:{stats.currentSeconds}</span>
          </div>
          <div className="text-[10px] text-center opacity-70 truncate" style={{ color: colors.text }}>
            {dateLabel}
          </div>
        </div>
      );
    }

    if (v === 'islamic_ayah_cycle') {
      const currentAyah = DAILY_AYAHS[ayahIndex % DAILY_AYAHS.length];
      const ayahAudio = '/audio/quran_recitation.wav';
      const playingAyah = isAudioPlaying && activeAudioSrc === ayahAudio;
      return (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold text-amber-300">تدبر آية</span>
            {isInteractive && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    audioManager.toggle(ayahAudio);
                  }}
                  className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  {playingAyah ? <Pause className="w-3 h-3 text-amber-200" /> : <Volume2 className="w-3 h-3 text-amber-200" />}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setAyahIndex((p) => (p + 1) % DAILY_AYAHS.length);
                  }}
                  className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3 text-amber-200" />
                </button>
              </div>
            )}
          </div>
          <p className="text-base font-bold text-center leading-relaxed" style={{ color: colors.text, fontFamily: arFont }}>
            ﴿ {currentAyah.ayahText} ﴾
          </p>
          <div className="text-[10px] text-center opacity-75" style={{ color: colors.text }}>
            {currentAyah.surahName} — {fmt(currentAyah.ayahNumber)}
          </div>
        </div>
      );
    }

    if (v === 'islamic_asma_allah') {
      const names = [
        { name: 'الرَّحْمَٰنُ', meaning: 'ذو الرحمة الواسعة لجميع خلقه' },
        { name: 'الرَّحِيمُ', meaning: 'الراحم بالمؤمنين والمفضل عليهم' },
        { name: 'الْمَلِكُ', meaning: 'المالك المتصرف في ملكه بلا منازع' },
        { name: 'السَّلَامُ', meaning: 'السالم من كل نقص ومانح الأمان' },
        { name: 'الرَّزَّاقُ', meaning: 'المتكفل بأرزاق العباد في كل حين' },
        { name: 'اللَّطِيفُ', meaning: 'البر بعباده ييسر لهم الخيرات من حيث لا يشعرون' },
        { name: 'الْوَدُودُ', meaning: 'المحب لأوليائه والمحبوب في قلوبهم' },
      ];
      const item = names[asmaIdx % names.length];
      return (
        <div className="flex flex-col items-center justify-between text-center gap-2 py-1">
          <div className="w-full flex items-center justify-between text-[10px]">
            <span className="font-bold text-emerald-300">أسماء الله الحسنى</span>
            {isInteractive && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setAsmaIdx((i) => (i + 1) % names.length);
                }}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3 text-emerald-200" />
              </button>
            )}
          </div>
          <div className="text-3xl font-black text-emerald-200" style={{ fontFamily: arFont }}>
            {item.name}
          </div>
          <div className="text-[10px] opacity-80 line-clamp-2" style={{ color: colors.text }}>
            {item.meaning}
          </div>
        </div>
      );
    }

    if (v === 'islamic_azkar_live') {
      const isMorning = now.getHours() < 15;
      const list = isMorning
        ? [
            { text: 'أصبحنا وأصبح الملك لله والحمد لله', target: 1 },
            { text: 'سبحان الله وبحمده عدد خلقه ورضا نفسه', target: 3 },
            { text: 'رضيت بالله رباً وبالإسلام ديناً وبمحمد ﷺ نبياً', target: 3 },
          ]
        : [
            { text: 'أمسينا وأمسى الملك لله والحمد لله', target: 1 },
            { text: 'أعوذ بكلمات الله التامات من شر ما خلق', target: 3 },
            { text: 'حسبي الله لا إله إلا هو عليه توكلت', target: 7 },
          ];
      const cur = list[azkarIdx % list.length];
      return (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-amber-300">
              {isMorning ? '☀️ أذكار الصباح' : '🌙 أذكار المساء'}
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 font-bold tabular-nums text-amber-200">
                {fmt(config.counterValue)} / {fmt(cur.target)}
              </span>
              {isInteractive && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setAzkarIdx((p) => (p + 1) % list.length);
                  }}
                  className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3 text-amber-200" />
                </button>
              )}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold leading-relaxed flex-1" style={{ color: colors.text }}>
              {cur.text}
            </p>
            {isInteractive && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCounterIncrement?.(config.id);
                }}
                className="w-9 h-9 rounded-xl bg-amber-400 text-black font-black flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      );
    }

    if (v === 'prayer_qibla_compass') {
      const toRad = (d: number) => (d * Math.PI) / 180;
      const lat1 = toRad(matchedCity.latitude);
      const lon1 = toRad(matchedCity.longitude);
      const lat2 = toRad(21.4225);
      const lon2 = toRad(39.8262);
      const dLon = lon2 - lon1;
      const y = Math.sin(dLon) * Math.cos(lat2);
      const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
      const bearing = Math.round((((Math.atan2(y, x) * 180) / Math.PI) + 360) % 360);
      return (
        <div className="flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-bold text-amber-300">اتجاه القبلة</span>
            <span className="opacity-75 truncate">{sched.cityName}</span>
          </div>
          <div className="flex items-center justify-center gap-3">
            <svg width="58" height="58" viewBox="0 0 60 60" className="shrink-0">
              <circle cx="30" cy="30" r="26" fill="none" stroke="#F59E0B" strokeOpacity="0.35" strokeWidth="2" />
              <g transform={`rotate(${bearing} 30 30)`}>
                <polygon points="30,8 35,30 30,26 25,30" fill="#FBBF24" />
                <polygon points="30,52 34,30 30,34 26,30" fill="#64748B" />
              </g>
              <circle cx="30" cy="30" r="3" fill="#FFFFFF" />
            </svg>
            <div className="text-start">
              <div className="text-xl font-black tabular-nums text-amber-300">{fmt(bearing)}°</div>
              <div className="text-[10px] opacity-80" style={{ color: colors.text }}>
                فجر {fmt(sched.fajr)} · مغرب {fmt(sched.maghrib)}
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (v === 'prayer_jumuah_countdown') {
      const daysToFri = (5 - now.getDay() + 7) % 7;
      return (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-emerald-300">
              {daysToFri === 0 ? '🕌 مبارك يوم الجمعة' : `الجمعة القادمة بعد ${fmt(daysToFri)} أيام`}
            </span>
            <span className="text-[10px] opacity-75" style={{ color: colors.text }}>
              {sched.cityName}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white/10 p-2">
              <div className="text-[10px] opacity-75">الجمعة / الظهر</div>
              <div className="text-sm font-black tabular-nums text-emerald-300 mt-0.5">{fmt(sched.dhuhr)}</div>
            </div>
            <div className="rounded-xl bg-white/10 p-2">
              <div className="text-[10px] opacity-75">الصلاة القادمة</div>
              <div className="text-sm font-black text-white mt-0.5">{sched.nextPrayerName}</div>
            </div>
            <div className="rounded-xl bg-white/10 p-2">
              <div className="text-[10px] opacity-75">موعد الأذان</div>
              <div className="text-sm font-black tabular-nums text-white mt-0.5">{fmt(sched.nextPrayerTime)}</div>
            </div>
          </div>
        </div>
      );
    }

    if (v === 'weather_wind_humidity') {
      const wind = weatherData?.windKmh ?? 14;
      const hum = weatherData?.humidityPct ?? 48;
      const precip = weatherData?.precipProb ?? 0;
      const curTemp = toDisplayTemp(weatherData?.temp ?? config.temperatureCelsius, config.tempUnit);
      return (
        <div className="flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-sky-300 truncate">{config.cityName}</span>
            <span className="text-lg font-black tabular-nums text-white">
              {fmt(curTemp)}°{config.tempUnit}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-center">
            <div className="rounded-xl bg-white/10 p-1.5">
              <Wind className="w-3.5 h-3.5 text-sky-300 mx-auto" />
              <div className="text-[11px] font-bold tabular-nums mt-0.5">{fmt(wind)}</div>
              <div className="text-[9px] opacity-70">كم/س</div>
            </div>
            <div className="rounded-xl bg-white/10 p-1.5">
              <Droplets className="w-3.5 h-3.5 text-cyan-300 mx-auto" />
              <div className="text-[11px] font-bold tabular-nums mt-0.5">{fmt(hum)}%</div>
              <div className="text-[9px] opacity-70">رطوبة</div>
            </div>
            <div className="rounded-xl bg-white/10 p-1.5">
              <Umbrella className="w-3.5 h-3.5 text-rose-300 mx-auto" />
              <div className="text-[11px] font-bold tabular-nums mt-0.5">{fmt(precip)}%</div>
              <div className="text-[9px] opacity-70">أمطار</div>
            </div>
          </div>
        </div>
      );
    }

    if (v === 'cal_gregorian_grid') {
      const yr = now.getFullYear();
      const mo = now.getMonth();
      const firstDay = new Date(yr, mo, 1).getDay();
      const daysInMonth = new Date(yr, mo + 1, 0).getDate();
      const todayNum = now.getDate();
      const weekHeaders = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
      const cells = [
        ...Array.from({ length: firstDay }, () => 0),
        ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
      ];
      return (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs font-black">
            <span className="text-sky-300">{sched.gregorianMonthNameArabic}</span>
            <span className="tabular-nums opacity-75" style={{ color: colors.text }}>
              {fmt(yr)}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[9px] opacity-60">
            {weekHeaders.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px]">
            {cells.map((dayNum, idx) =>
              dayNum === 0 ? (
                <span key={`empty_${idx}`} />
              ) : (
                <span
                  key={dayNum}
                  className={`h-5 rounded-full flex items-center justify-center tabular-nums font-bold ${
                    dayNum === todayNum ? 'bg-sky-400 text-black font-black' : 'opacity-85'
                  }`}
                >
                  {fmt(dayNum)}
                </span>
              )
            )}
          </div>
        </div>
      );
    }

    if (v === 'cal_dual_seasons') {
      const m = now.getMonth() + 1;
      const season = m >= 3 && m <= 5 ? '🌸 الربيع' : m >= 6 && m <= 8 ? '☀️ الصيف' : m >= 9 && m <= 11 ? '🍂 الخريف' : '❄️ الشتاء';
      return (
        <div className="flex flex-col justify-between gap-2 py-0.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-bold text-purple-300">{sched.dayNameArabic}</span>
            <span className="px-2 py-0.5 rounded-full bg-white/10 text-[9px] font-bold">{season}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-center">
            <div className="rounded-xl bg-white/10 p-1.5">
              <div className="text-lg font-black tabular-nums text-purple-200">{fmt(sched.hijriDay)}</div>
              <div className="text-[9px] truncate">{sched.hijriMonthNameArabic}</div>
            </div>
            <div className="rounded-xl bg-white/10 p-1.5">
              <div className="text-lg font-black tabular-nums text-white">{fmt(sched.gregorianDay)}</div>
              <div className="text-[9px] truncate">{sched.gregorianMonthNameArabic}</div>
            </div>
          </div>
        </div>
      );
    }

    if (v === 'device_memory_specs') {
      return (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-sky-300">أداء ومواصفات الجهاز</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
              {stats.networkLabel}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5 text-center">
            {[
              { label: 'المعالج', val: `${fmt(stats.cpuCores)} أنوية` },
              { label: 'الذاكرة', val: `${fmt(stats.ramGb)} GB` },
              { label: 'المساحة', val: `${fmt(stats.availableStorageGb)} GB` },
              { label: 'الطاقة', val: `${fmt(stats.batteryPct)}%` },
            ].map((s) => (
              <div key={s.label} className="rounded-xl bg-white/10 p-2">
                <div className="text-[11px] font-black tabular-nums text-white">{s.val}</div>
                <div className="text-[9px] opacity-70 mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (v === 'device_battery_health') {
      return (
        <div className="flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-emerald-300">{stats.isCharging ? '⚡ جاري الشحن' : 'البطارية'}</span>
            <BatteryCharging className="w-4 h-4 text-emerald-300" />
          </div>
          <div className="text-3xl font-black tabular-nums text-white">{fmt(stats.batteryPct)}%</div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${stats.batteryPct}%` }} />
          </div>
        </div>
      );
    }

    if (v === 'focus_stopwatch_live') {
      const mm = String(Math.floor(swSec / 60)).padStart(2, '0');
      const ss = String(swSec % 60).padStart(2, '0');
      return (
        <div className="flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-sky-300">ساعة الإيقاف</span>
            {isInteractive && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSwRunning(false);
                  setSwSec(0);
                }}
                className="p-1 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3 text-white" />
              </button>
            )}
          </div>
          <div className="text-3xl font-black tabular-nums text-center text-white">
            {fmt(`${mm}:${ss}`)}
          </div>
          {isInteractive && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSwRunning((r) => !r);
              }}
              className="w-full py-1.5 rounded-xl bg-sky-400 text-black text-xs font-black flex items-center justify-center gap-1 cursor-pointer"
            >
              {swRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{swRunning ? 'إيقاف' : 'بدء'}</span>
            </button>
          )}
        </div>
      );
    }

    if (v === 'occasion_eid_fitr') {
      const daysFitr = computeDynamicOccasionDays('الفطر', '1 شوال', 25, sched.hijriMonthNumber, sched.hijriDay, now);
      const daysAdha = computeDynamicOccasionDays('الأضحى', '10 ذو الحجة', 95, sched.hijriMonthNumber, sched.hijriDay, now);
      return (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-white/10 p-2.5 text-center">
            <div className="text-[10px] font-bold text-emerald-300">عيد الفطر المبارك</div>
            <div className="text-2xl font-black tabular-nums text-white mt-1">{fmt(daysFitr)}</div>
            <div className="text-[10px] opacity-75">يوم متبقي</div>
          </div>
          <div className="rounded-xl bg-white/10 p-2.5 text-center">
            <div className="text-[10px] font-bold text-amber-300">عيد الأضحى المبارك</div>
            <div className="text-2xl font-black tabular-nums text-white mt-1">{fmt(daysAdha)}</div>
            <div className="text-[10px] opacity-75">يوم متبقي</div>
          </div>
        </div>
      );
    }

    if (v === 'occasion_friday_barakah') {
      const daysLeft = (5 - now.getDay() + 7) % 7;
      return (
        <div className="flex flex-col justify-between gap-2 text-center py-1">
          <div className="text-[11px] font-bold text-amber-300">🕌 ليلة ويوم الجمعة</div>
          <div className="text-2xl font-black text-white">
            {daysLeft === 0 ? 'اليوم الجمعة' : `${fmt(daysLeft)} أيام`}
          </div>
          <div className="text-[10px] opacity-80" style={{ color: colors.text }}>
            أكثروا من الصلاة على النبي ﷺ
          </div>
        </div>
      );
    }

    if (v === 'music_mini_bar' || v === 'music_playlist_card') {
      const playlist = audioLib.tracks.slice(0, 4);
      const track = audioLib.tracks.find((t) => t.id === audioLib.currentTrackId) ?? audioLib.tracks[0];
      const playingThis = audioLib.isPlaying && Boolean(track);

      if (v === 'music_mini_bar') {
        return (
          <div className="flex items-center justify-between gap-3">
            <div
              onClick={(e) => {
                if (!isInteractive) return;
                e.stopPropagation();
                navigateTo({ name: 'AudioPlayer' });
              }}
              className="min-w-0 cursor-pointer"
            >
              <div className="text-sm font-black text-white truncate">{track?.title || 'مشغل الأصوات'}</div>
              <div className="text-[10px] text-teal-200/85 truncate">
                {track ? `${getAudioSourceBadge(track.sourceType)} · ${track.artist}` : 'افتح مشغل الأصوات'}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isInteractive) return;
                  void audioLibrary.togglePlayPause(track?.id);
                }}
                className="w-9 h-9 rounded-full bg-teal-400 text-[#042420] flex items-center justify-center cursor-pointer"
                aria-label={playingThis ? 'إيقاف مؤقت' : 'تشغيل'}
              >
                {playingThis ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ms-0.5" />}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isInteractive) return;
                  void audioLibrary.playNext();
                }}
                className="w-8 h-8 rounded-full bg-white/15 text-white flex items-center justify-center cursor-pointer"
                aria-label="التالي"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      }

      return (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-[11px] gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!isInteractive) return;
                navigateTo({ name: 'AudioPlayer' });
              }}
              className="font-bold text-teal-300 hover:text-teal-200 cursor-pointer truncate"
            >
              قائمة الأصوات ({fmt(audioLib.tracks.length)})
            </button>
            <span className="tabular-nums opacity-70 shrink-0">
              {fmt(formatAudioTime(audioLib.currentTime))}
            </span>
          </div>
          <div className="space-y-1.5">
            {playlist.map((pl) => {
              const active = track?.id === pl.id;
              const isPlayingRow = active && audioLib.isPlaying;
              return (
                <button
                  key={pl.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isInteractive) return;
                    void audioLibrary.togglePlayPause(pl.id);
                  }}
                  className={`w-full rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 text-start cursor-pointer ${
                    active ? 'bg-teal-500/20 border border-teal-400/40' : 'bg-white/5 border border-white/5'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-white truncate">{pl.title}</div>
                    <div className="text-[9px] text-slate-400 truncate">
                      {getAudioSourceBadge(pl.sourceType)} · {pl.artist}
                    </div>
                  </div>
                  {isPlayingRow ? (
                    <Pause className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                  ) : (
                    <Play className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (v === 'football_multi_ticker' || v === 'football_stream_hub') {
      const displayList = liveMatches.slice(0, v === 'football_multi_ticker' ? 3 : 2);
      return (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{v === 'football_stream_hub' ? 'ملخص مباريات اليوم' : 'أبرز مباريات اليوم'}</span>
            </span>
            <span className="text-[10px] opacity-75 tabular-nums">
              {liveMatches.length > 0 ? `${fmt(liveMatches.length)} مباراة` : 'تحديث حي'}
            </span>
          </div>

          {displayList.length > 0 ? (
            <div className="space-y-1.5">
              {displayList.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl bg-black/35 border border-white/10 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                >
                  <span className="font-bold text-white truncate flex-1">{m.homeName}</span>
                  <span className="px-2 py-0.5 rounded-lg bg-white/10 font-black tabular-nums text-emerald-300 shrink-0">
                    {m.statusState === 'pre' ? 'VS' : fmt(`${m.homeScore} - ${m.awayScore}`)}
                  </span>
                  <span className="font-bold text-white truncate flex-1 text-end">{m.awayName}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl bg-black/30 border border-white/10 p-2.5 text-center text-[11px] text-slate-300">
              الأهلي × الزمالك · ريال مدريد × برشلونة · الدوري السعودي وأبطال أوروبا
            </div>
          )}
        </div>
      );
    }

    // Fallback by standard WidgetTypeId
    switch (config.type) {
      case 'DIGITAL_CLOCK': {
        return (
          <div className="flex flex-col justify-between gap-2 h-full">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-2 min-w-0">
                <span
                  className="text-3xl sm:text-4xl font-black tracking-tight tabular-nums leading-none"
                  style={{ color: colors.text, fontFamily: latFont }}
                >
                  {stats.currentTimeFormatted}
                </span>
                {config.showSeconds && (
                  <span className="text-sm font-bold tabular-nums opacity-80" style={{ color: colors.accent }}>
                    :{stats.currentSeconds}
                  </span>
                )}
                {!resolved24h && (
                  <span className="text-[11px] font-bold opacity-75" style={{ color: colors.accent }}>
                    {stats.isAm ? 'ص' : 'م'}
                  </span>
                )}
              </div>
              {config.showBattery && (
                <div
                  className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums shrink-0"
                  style={{ backgroundColor: `${colors.accent}24`, color: colors.text }}
                >
                  <BatteryCharging className="w-3 h-3" style={{ color: colors.accent }} />
                  <span>{fmt(stats.batteryPct)}%</span>
                </div>
              )}
            </div>
            {config.showDate && (
              <div className="text-xs opacity-75 truncate" style={{ color: colors.text, fontSize: `${Math.round(12 * dateScale)}px` }}>
                {dateLabel}
              </div>
            )}
          </div>
        );
      }

      case 'ANALOG_CLOCK': {
        const sec = now.getSeconds();
        const min = now.getMinutes();
        const hr = now.getHours() % 12;
        const secDeg = sec * 6;
        const minDeg = min * 6 + sec * 0.1;
        const hrDeg = hr * 30 + min * 0.5;
        const isLightFace = config.analogStyle === 'CLASSIC' || config.theme === 'MINIMAL_WHITE';
        const ringColor =
          config.analogStyle === 'QATRA'
            ? '#10B981'
            : config.analogStyle === 'MISHKAT' || config.analogStyle === 'ARABESQUE'
            ? '#F59E0B'
            : config.analogStyle === 'DUSK'
            ? '#FB923C'
            : '#FFFFFF';

        return (
          <div className={`flex items-center ${compact ? 'justify-center' : 'justify-between gap-3'}`}>
            <svg width={compact ? 96 : 104} height={compact ? 96 : 104} viewBox="0 0 120 120" className="shrink-0">
              <circle
                cx="60"
                cy="60"
                r="54"
                fill={isLightFace ? '#F4F4F5' : '#0B0C10'}
                stroke={ringColor}
                strokeOpacity="0.45"
                strokeWidth="2.5"
              />
              {config.analogStyle === 'SPIDER' && (
                <>
                  <circle cx="60" cy="60" r="36" stroke={ringColor} strokeOpacity="0.2" strokeWidth="1" fill="none" />
                  <circle cx="60" cy="60" r="20" stroke={ringColor} strokeOpacity="0.2" strokeWidth="1" fill="none" />
                </>
              )}
              {Array.from({ length: 12 }).map((_, idx) => {
                const angle = (idx * 30 * Math.PI) / 180;
                return (
                  <line
                    key={idx}
                    x1={60 + 44 * Math.sin(angle)}
                    y1={60 - 44 * Math.cos(angle)}
                    x2={60 + 50 * Math.sin(angle)}
                    y2={60 - 50 * Math.cos(angle)}
                    stroke={isLightFace ? '#18181B' : ringColor}
                    strokeWidth={idx % 3 === 0 ? 2.4 : 1.2}
                    strokeLinecap="round"
                  />
                );
              })}
              <line
                x1="60"
                y1="60"
                x2="60"
                y2="34"
                stroke={isLightFace ? '#18181B' : '#FFFFFF'}
                strokeWidth="4"
                strokeLinecap="round"
                transform={`rotate(${hrDeg} 60 60)`}
              />
              <line
                x1="60"
                y1="60"
                x2="60"
                y2="22"
                stroke={isLightFace ? '#18181B' : '#FFFFFF'}
                strokeWidth="2.5"
                strokeLinecap="round"
                transform={`rotate(${minDeg} 60 60)`}
              />
              <line
                x1="60"
                y1="68"
                x2="60"
                y2="18"
                stroke="#F59E0B"
                strokeWidth="1.5"
                strokeLinecap="round"
                transform={`rotate(${secDeg} 60 60)`}
              />
              <circle cx="60" cy="60" r="3.5" fill="#F59E0B" />
            </svg>
            {!compact && (
              <div className="flex-1 min-w-0 flex flex-col gap-1 text-end">
                <span className="text-xs font-bold opacity-80 truncate" style={{ color: colors.text }}>
                  {config.name}
                </span>
                <span className="text-2xl font-black tabular-nums" style={{ color: colors.text }}>
                  {stats.currentTimeFormatted}
                </span>
                <span className="text-[11px] opacity-65 truncate" style={{ color: colors.text }}>
                  {sched.dayNameArabic}
                </span>
              </div>
            )}
          </div>
        );
      }

      case 'PRAYER_TIMES': {
        const prayers = [
          { name: 'الفجر', time: sched.fajr },
          { name: 'الظهر', time: sched.dhuhr },
          { name: 'العصر', time: sched.asr },
          { name: 'المغرب', time: sched.maghrib },
          { name: 'العشاء', time: sched.isha },
        ];
        if (v === 'prayer_next_focus') {
          return (
            <div className="flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-emerald-300">الصلاة القادمة</span>
                <span className="opacity-65">{sched.cityName}</span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-black" style={{ color: colors.text }}>
                  {sched.nextPrayerName}
                </span>
                <span className="text-2xl font-black tabular-nums text-emerald-300">
                  {fmt(sched.nextPrayerTime)}
                </span>
              </div>
              <div className="text-[10px] opacity-75 truncate" style={{ color: colors.text }}>
                {fmt(sched.timeRemainingFormatted)}
              </div>
            </div>
          );
        }
        return (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate" style={{ color: colors.text }}>
                  {sched.cityName}
                </div>
                <div className="text-[10px] opacity-75 truncate" style={{ color: colors.text }}>
                  {fmt(sched.dateHijriFormatted)}
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-emerald-300 shrink-0">
                {sched.nextPrayerName} • {fmt(sched.nextPrayerTime)}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {prayers.map((p) => {
                const isNext = sched.nextPrayerName === p.name;
                return (
                  <div
                    key={p.name}
                    className={`rounded-xl py-1.5 px-1 text-center border ${
                      isNext ? 'bg-emerald-500/20 border-emerald-400/50' : 'bg-white/5 border-white/5'
                    }`}
                  >
                    <div className="text-[9px] opacity-80" style={{ color: colors.text }}>
                      {p.name}
                    </div>
                    <div className="text-[11px] font-bold tabular-nums mt-0.5" style={{ color: colors.text }}>
                      {fmt(p.time)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      }

      case 'ISLAMIC_CALENDAR_CARD': {
        return (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-black" style={{ color: colors.text }}>
                {sched.dayNameArabic}
              </span>
              <span className="text-[10px] opacity-75" style={{ color: colors.accent }}>
                {sched.cityName}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl p-2 bg-white/10 text-center">
                <div className="text-xl font-black tabular-nums" style={{ color: colors.accent }}>
                  {fmt(sched.hijriDay)}
                </div>
                <div className="text-[11px] font-bold" style={{ color: colors.text }}>
                  {sched.hijriMonthNameArabic} {fmt(sched.hijriYear)}
                </div>
              </div>
              <div className="rounded-xl p-2 bg-white/10 text-center">
                <div className="text-xl font-black tabular-nums" style={{ color: colors.text }}>
                  {fmt(sched.gregorianDay)}
                </div>
                <div className="text-[11px] font-bold" style={{ color: colors.text }}>
                  {sched.gregorianMonthNameArabic} {fmt(sched.gregorianYear)}
                </div>
              </div>
            </div>
          </div>
        );
      }

      case 'WEATHER_FORECAST_PRO': {
        const curTemp = toDisplayTemp(weatherData?.temp ?? config.temperatureCelsius, config.tempUnit);
        const cond = weatherData?.conditionAr ?? config.weatherCondition;
        const high = toDisplayTemp(weatherData?.high ?? config.temperatureCelsius + 4, config.tempUnit);
        const low = toDisplayTemp(weatherData?.low ?? config.temperatureCelsius - 4, config.tempUnit);
        const wind = weatherData?.windKmh ?? 12;

        return (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold" style={{ color: colors.text }}>
                  {config.cityName}
                </div>
                <div className="text-[11px] opacity-75" style={{ color: colors.text }}>
                  {cond} • {fmt(high)}° / {fmt(low)}°
                </div>
              </div>
              <div className="text-3xl font-black tabular-nums" style={{ color: colors.text }}>
                {fmt(curTemp)}°{config.tempUnit}
              </div>
            </div>
            {v === 'weather_curve_pro' && (
              <svg viewBox="0 0 240 46" className="w-full h-11 overflow-visible">
                <defs>
                  <linearGradient id="wCurveGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d="M0,34 C40,12 80,28 120,16 C160,4 200,26 240,18 L240,46 L0,46 Z" fill="url(#wCurveGrad)" />
                <path d="M0,34 C40,12 80,28 120,16 C160,4 200,26 240,18" fill="none" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            )}
            <div className="flex items-center justify-between text-[10px] opacity-75" style={{ color: colors.text }}>
              <span className="inline-flex items-center gap-1">
                <Wind className="w-3 h-3 text-sky-400" /> {fmt(wind)} كم/س
              </span>
              <span>رطوبة {fmt(weatherData?.humidityPct ?? 52)}%</span>
            </div>
          </div>
        );
      }

      case 'TV_QURAN_PLAYER': {
        const src = '/audio/quran_recitation.wav';
        const playingThis = isAudioPlaying && activeAudioSrc === src;
        return (
          <div className="flex flex-col gap-2">
            <div className="rounded-xl bg-[#D5D7DC] text-[#111827] px-2.5 py-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    showToast('تمت الإضافة للمفضلة ⭐');
                  }}
                  className="p-1 rounded-full hover:bg-black/10 cursor-pointer"
                >
                  <Star className="w-3.5 h-3.5 text-amber-600" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    audioManager.play(src);
                  }}
                  className="p-1 rounded-full hover:bg-black/10 cursor-pointer"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    audioManager.toggle(src);
                  }}
                  className="w-7 h-7 rounded-full bg-[#111827] text-white flex items-center justify-center cursor-pointer"
                >
                  {playingThis ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    audioManager.play(src);
                  }}
                  className="p-1 rounded-full hover:bg-black/10 cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    audioManager.play(src, true);
                  }}
                  className="p-1 rounded-full hover:bg-black/10 cursor-pointer"
                >
                  <Repeat className="w-3.5 h-3.5" />
                </button>
              </div>
              <span className="bg-white text-[#0F172A] text-[10px] font-black px-2 py-0.5 rounded-md">tvQuran</span>
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1 font-bold" style={{ color: colors.text }}>
                <Volume2 className="w-3.5 h-3.5" style={{ color: colors.accent }} />
                {config.quranSurahName}
              </span>
              <span className="opacity-70" style={{ color: colors.text }}>
                {config.quranReciterName}
              </span>
            </div>
          </div>
        );
      }

      case 'DAILY_QURAN_AYAH': {
        const currentAyah =
          ayahIndex === 0
            ? {
                ayahText: config.quranAyahText,
                surahName: config.quranAyahSurah,
                ayahNumber: config.quranAyahNumber,
              }
            : DAILY_AYAHS[ayahIndex % DAILY_AYAHS.length];
        const ayahAudio = '/audio/quran_recitation.wav';
        const playingAyah = isAudioPlaying && activeAudioSrc === ayahAudio;
        return (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-emerald-300">كل يوم آية</span>
              {isInteractive && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      audioManager.toggle(ayahAudio);
                    }}
                    className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                    aria-label="استماع للتلاوة"
                  >
                    {playingAyah ? (
                      <Pause className="w-3 h-3" style={{ color: colors.text }} />
                    ) : (
                      <Volume2 className="w-3 h-3" style={{ color: colors.text }} />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigator.clipboard?.writeText(`${currentAyah.ayahText} (${currentAyah.surahName})`);
                      showToast('تم نسخ الآية الكريمة');
                    }}
                    className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" style={{ color: colors.text }} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAyahIndex((p) => (p + 1) % DAILY_AYAHS.length);
                    }}
                    className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" style={{ color: colors.text }} />
                  </button>
                </div>
              )}
            </div>
            <p className="text-base sm:text-lg font-bold text-center leading-relaxed" style={{ color: colors.text, fontFamily: arFont }}>
              ﴿ {currentAyah.ayahText} ﴾
            </p>
            <div className="text-[10px] text-center opacity-70" style={{ color: colors.text }}>
              {currentAyah.surahName} — {fmt(currentAyah.ayahNumber)}
            </div>
          </div>
        );
      }

      case 'TODAY_IN_HISTORY': {
        const currentEvent =
          historyIndex === 0
            ? {
                title: config.historyEventTitle,
                date: config.historyEventDate,
                year: config.historyEventYear,
                description: config.historyEventDescription,
              }
            : HISTORICAL_EVENTS[historyIndex % HISTORICAL_EVENTS.length];
        return (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-amber-300">في مثل هذا اليوم</span>
              {isInteractive && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setHistoryIndex((p) => (p + 1) % HISTORICAL_EVENTS.length);
                  }}
                  className="p-1 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" style={{ color: colors.text }} />
                </button>
              )}
            </div>
            <div className="text-xs font-extrabold" style={{ color: colors.text }}>
              {currentEvent.title} ({fmt(currentEvent.year)})
            </div>
            <p className="text-[11px] opacity-80 line-clamp-2" style={{ color: colors.text }}>
              {currentEvent.description}
            </p>
          </div>
        );
      }

      case 'HABIT_COUNTER': {
        return (
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] opacity-80 truncate" style={{ color: colors.text }}>
                {config.counterLabel}
              </div>
              <div className="text-3xl font-black tabular-nums mt-0.5" style={{ color: colors.text }}>
                {fmt(config.counterValue)}
              </div>
            </div>
            {isInteractive && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCounterIncrement?.(config.id);
                }}
                className="w-11 h-11 rounded-2xl bg-emerald-400 text-black font-black flex items-center justify-center shadow-md active:scale-95 transition cursor-pointer shrink-0"
              >
                <Plus className="w-5 h-5" />
              </button>
            )}
          </div>
        );
      }

      case 'BATTERY_DEVICE': {
        return (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center font-black text-xs tabular-nums" style={{ color: colors.text }}>
                {fmt(stats.batteryPct)}%
              </div>
              <div>
                <div className="text-xs font-bold" style={{ color: colors.text }}>
                  طاقة وأداء الجهاز
                </div>
                <div className="text-[10px] opacity-70 tabular-nums" style={{ color: colors.text }}>
                  {fmt(stats.cpuCores)} أنوية • {fmt(stats.ramGb)} GB رام • {fmt(stats.availableStorageGb)} GB
                </div>
              </div>
            </div>
            <BatteryCharging className={`w-5 h-5 shrink-0 ${stats.isCharging ? 'text-emerald-400' : 'text-sky-400'}`} />
          </div>
        );
      }

      case 'CALENDAR_MINI': {
        return (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-sky-400" />
              <span className="text-xs font-bold" style={{ color: colors.text }}>
                {sched.dayNameArabic} • {dateLabel}
              </span>
            </div>
            <span className="text-xl font-black tabular-nums" style={{ color: colors.accent }}>
              {fmt(now.getDate())}
            </span>
          </div>
        );
      }

      case 'DAILY_QUOTE': {
        return (
          <div className="flex flex-col justify-center gap-1.5 text-center py-1">
            <p className="text-sm sm:text-base font-bold leading-relaxed" style={{ color: colors.text, fontFamily: arFont }}>
              «{config.quoteArabic}»
            </p>
            <div className="text-[10px] opacity-70" style={{ color: colors.text }}>
              — {config.quoteAuthor}
            </div>
          </div>
        );
      }

      default:
        return (
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-black" style={{ color: colors.text }}>
                {config.noteContent || config.name}
              </div>
              <div className="text-[10px] opacity-65 mt-0.5" style={{ color: colors.text }}>
                {config.tagline}
              </div>
            </div>
            <CheckCircle2 className="w-5 h-5 text-sky-400 shrink-0" />
          </div>
        );
    }
  };

  const isFrostedQuranBar = config.variantId === 'islamic_tvquran_frosted_bar';
  const isQuickControlsBar = config.variantId === 'quick_controls_bar';
  const isMinimalDarkAyah = config.variantId === 'islamic_ayah_minimal_dark';

  if (isQuickControlsBar) {
    return (
      <div onClick={onClick} className={onClick ? 'cursor-pointer' : ''}>
        <QuickControlShortcutsBar compact={compact} />
      </div>
    );
  }

  const alpha = Math.max(0.05, Math.min(1, (config.backgroundOpacity ?? 100) / 100));
  const bgStyleCss: React.CSSProperties = isFrostedQuranBar
    ? {
        backgroundColor: 'rgba(218, 219, 216, 0.84)',
        backdropFilter: 'blur(16px)',
      }
    : isMinimalDarkAyah
    ? {
        backgroundColor: '#1F2022',
      }
    : !config.showBackground
    ? { background: 'transparent' }
    : config.bgStyle === 'GRADIENT'
    ? { background: `linear-gradient(135deg, ${colors.primary}, ${colors.secondary})`, opacity: 1 }
    : config.bgStyle === 'GLASS'
    ? {
        backgroundColor: `rgba(255, 255, 255, ${0.08 * alpha})`,
        backdropFilter: 'blur(16px)',
      }
    : {
        backgroundColor: colors.primary,
      };

  return (
    <div
      onClick={onClick}
      className={`relative overflow-hidden transition ${
        isFrostedQuranBar || isMinimalDarkAyah
          ? 'border border-white/10'
          : config.showBorder
          ? 'border border-white/25'
          : 'border border-white/5'
      } ${onClick ? 'cursor-pointer' : ''}`}
      style={{
        borderRadius: isFrostedQuranBar
          ? `${Math.max(4, Math.min(20, config.cornerRadiusDp || 8))}px`
          : `${Math.max(4, Math.min(38, config.cornerRadiusDp))}px`,
        ...bgStyleCss,
      }}
    >
      {!isFrostedQuranBar && !isMinimalDarkAyah && config.showBackground && config.backgroundOpacity < 100 && (
        <div
          className="absolute inset-0 pointer-events-none bg-[#0A0B0F]"
          style={{ opacity: 1 - alpha }}
        />
      )}
      {!isFrostedQuranBar && !isMinimalDarkAyah && config.customBackgroundUri && (
        <>
          <img
            src={config.customBackgroundUri}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-black" style={{ opacity: config.backgroundDimLevel }} />
        </>
      )}
      <div className={`relative z-10 ${isFrostedQuranBar || isMinimalDarkAyah ? 'p-1' : 'p-4'}`}>
        {renderByVariant()}
      </div>
    </div>
  );
};
