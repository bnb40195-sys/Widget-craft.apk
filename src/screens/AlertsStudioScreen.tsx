import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  ArrowRight,
  BellRing,
  Clock,
  Minus,
  MoonStar,
  Music,
  Play,
  Plus,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { OfflineStatusBadge } from '../components/CommonComponents';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import { useApp } from '../store/AppContext';
import { displayAlertRepeatLabel, formatAlertTime, WidgetAlert } from '../types/models';
import { audioManager, resolveSoundAssetUrl } from '../utils/audioManager';
import { fileToDataUrl } from '../utils/indexedDbStorage';
import { calculatePrayerTimes } from '../utils/islamicTimeCalculator';
import { formatNumerals } from '../utils/numeralFormatter';

interface AlertSoundPreset {
  id: string;
  title: string;
  icon: string;
  customUri?: string | null;
}

const AVAILABLE_ALERT_SOUNDS: AlertSoundPreset[] = [
  { id: 'alert_sound', title: 'رنين التنبيه التفاعلي', icon: '🔔' },
  { id: 'adhan_chime', title: 'أذان الحرم المكي الشريف', icon: '🕌' },
  { id: 'quran_recitation', title: 'تلاوة قرآنية هادئة', icon: '📖' },
  { id: 'silent', title: 'صامت (اهتزاز فقط)', icon: '🔕' },
];

const WEEK_DAYS = [
  { id: 1, label: 'الأحد' },
  { id: 2, label: 'الإثنين' },
  { id: 3, label: 'الثلاثاء' },
  { id: 4, label: 'الأربعاء' },
  { id: 5, label: 'الخميس' },
  { id: 6, label: 'الجمعة' },
  { id: 7, label: 'السبت' },
];

interface IslamicPresetItem {
  id: string;
  title: string;
  hour: number;
  minute: number;
  soundId: string;
  isDaily: boolean;
  days: number[];
  categoryLabel: string;
}

function parseHm(hm: string): [number, number] {
  const parts = hm.split(':');
  const h = Math.max(0, Math.min(23, Number(parts[0]) || 5));
  const m = Math.max(0, Math.min(59, Number(parts[1]) || 0));
  return [h, m];
}

function subtractMinutes(hour: number, minute: number, delta: number): [number, number] {
  const total = (((hour * 60 + minute - delta) % 1440) + 1440) % 1440;
  return [Math.floor(total / 60), total % 60];
}

function buildIslamicAlertPresets(): IslamicPresetItem[] {
  const schedule = calculatePrayerTimes();
  const [fajrH, fajrM] = parseHm(schedule.fajr);
  const [dhuhrH, dhuhrM] = parseHm(schedule.dhuhr);
  const [asrH, asrM] = parseHm(schedule.asr);
  const [maghribH, maghribM] = parseHm(schedule.maghrib);
  const [ishaH, ishaM] = parseHm(schedule.isha);
  const [suhoorH, suhoorM] = subtractMinutes(fajrH, fajrM, 45);
  const allDays = [1, 2, 3, 4, 5, 6, 7];

  return [
    { id: 'fajr', title: 'صلاة الفجر 🕌', hour: fajrH, minute: fajrM, soundId: 'adhan_chime', isDaily: true, days: allDays, categoryLabel: 'الصلاة' },
    { id: 'dhuhr', title: 'صلاة الظهر 🕌', hour: dhuhrH, minute: dhuhrM, soundId: 'adhan_chime', isDaily: true, days: allDays, categoryLabel: 'الصلاة' },
    { id: 'asr', title: 'صلاة العصر 🕌', hour: asrH, minute: asrM, soundId: 'adhan_chime', isDaily: true, days: allDays, categoryLabel: 'الصلاة' },
    { id: 'maghrib', title: 'صلاة المغرب 🕌', hour: maghribH, minute: maghribM, soundId: 'adhan_chime', isDaily: true, days: allDays, categoryLabel: 'الصلاة' },
    { id: 'isha', title: 'صلاة العشاء 🕌', hour: ishaH, minute: ishaM, soundId: 'adhan_chime', isDaily: true, days: allDays, categoryLabel: 'الصلاة' },
    { id: 'suhoor', title: 'وقت السحور 🌙', hour: suhoorH, minute: suhoorM, soundId: 'quran_recitation', isDaily: true, days: allDays, categoryLabel: 'السحور' },
    { id: 'fasting_mon_thu', title: 'صيام الإثنين والخميس 🤲', hour: suhoorH, minute: suhoorM, soundId: 'adhan_chime', isDaily: false, days: [2, 5], categoryLabel: 'الصيام' },
    { id: 'iftar', title: 'إفطار الصائم 🌅', hour: maghribH, minute: maghribM, soundId: 'adhan_chime', isDaily: true, days: allDays, categoryLabel: 'الصيام' },
    { id: 'morning_adhkar', title: 'أذكار الصباح ☀️', hour: 6, minute: 30, soundId: 'quran_recitation', isDaily: true, days: allDays, categoryLabel: 'الأذكار' },
    { id: 'evening_adhkar', title: 'أذكار المساء 🌆', hour: 17, minute: 15, soundId: 'quran_recitation', isDaily: true, days: allDays, categoryLabel: 'الأذكار' },
    { id: 'qiyam', title: 'قيام الليل ✨', hour: 3, minute: 30, soundId: 'quran_recitation', isDaily: true, days: allDays, categoryLabel: 'عبادات' },
    { id: 'friday_hour', title: 'ساعة الاستجابة يوم الجمعة 🕌', hour: 17, minute: 0, soundId: 'quran_recitation', isDaily: false, days: [6], categoryLabel: 'الجمعة' },
  ];
}

export const AlertsStudioScreen: React.FC = () => {
  const {
    alerts,
    is24HourFormat,
    useArabicNumerals,
    appLanguage,
    navigateBack,
    toggle24HourFormat,
    addOrUpdateAlert,
    deleteAlert,
    toggleAlert,
    testTriggerAlert,
    showToast,
  } = useApp();

  const isEn = appLanguage === 'en';
  const islamicPresets = useMemo(() => buildIslamicAlertPresets(), []);
  const [showAddModal, setShowAddModal] = useState(false);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);

  useEffect(() => {
    return audioManager.subscribe((playing) => setIsAudioPlaying(playing));
  }, []);

  const addAllFivePrayers = () => {
    islamicPresets.slice(0, 5).forEach((p) => {
      const sound = AVAILABLE_ALERT_SOUNDS.find((s) => s.id === p.soundId) ?? AVAILABLE_ALERT_SOUNDS[1];
      addOrUpdateAlert({
        id: `preset_${p.id}`,
        title: p.title,
        hour: p.hour,
        minute: p.minute,
        repeatMode: 'يومياً',
        isDaily: true,
        selectedDays: p.days,
        soundEnabled: true,
        soundId: sound.id,
        soundTitle: `${sound.icon} ${sound.title}`,
        vibrateEnabled: true,
        isEnabled: true,
        createdAt: Date.now(),
      });
    });
    showToast('تمت إضافة مواقيت الصلوات الخمس يومياً 🕌');
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 bg-[#090D16]/90 backdrop-blur-md border-b border-white/10">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <SideMenuTrigger />
            <button
              type="button"
              onClick={navigateBack}
              className="p-2 rounded-xl hover:bg-white/10 text-white cursor-pointer"
            >
              <ArrowRight className={`w-5 h-5 ${isEn ? 'rotate-180' : ''}`} />
            </button>
            <div className="min-w-0">
              <h1 className="font-bold text-base sm:text-lg text-white truncate">
                {isEn ? 'Alerts, Adhan & Fasting' : 'التنبيهات والأذان والصيام'}
              </h1>
              <p className="text-[11px] text-[#38BDF8] truncate">
                {isEn ? 'Custom days, prayer times, suhoor & fasting' : 'تخصيص الأيام، أوقات الصلاة، السحور والصيام'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isAudioPlaying && (
              <button
                type="button"
                onClick={() => audioManager.stop()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs font-bold cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>إيقاف الصوت</span>
              </button>
            )}
            <OfflineStatusBadge className="hidden sm:inline-flex" />
          </div>
        </div>
      </header>

      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-5 space-y-4 pb-28">
        {/* 12h vs 24h Format Switch */}
        <div className="rounded-2xl bg-[#11131A]/95 border border-[#38BDF8]/40 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#38BDF8]/20 text-[#38BDF8] flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm text-white truncate">
                {formatNumerals(
                  is24HourFormat ? 'نظام 24 ساعة (00:00 - 23:59)' : 'نظام 12 ساعة (ص / م)',
                  useArabicNumerals
                )}
              </div>
              <div className={`text-[11px] ${is24HourFormat ? 'text-[#38BDF8]' : 'text-slate-400'}`}>
                {formatNumerals(
                  is24HourFormat ? 'معطل ص/م - التوقيت 24 ساعة' : 'مفعل ص/م - التوقيت 12 ساعة',
                  useArabicNumerals
                )}
              </div>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={is24HourFormat}
              onChange={(e) => toggle24HourFormat(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-700 rounded-full peer peer-checked:bg-[#38BDF8] after:content-[''] after:absolute after:top-0.5 after:start-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full" />
          </label>
        </div>

        {/* Info Banner */}
        <div className="rounded-2xl bg-[#11131A]/95 border border-[#262938] p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#38BDF8]/20 text-[#38BDF8] flex items-center justify-center shrink-0">
            <AlarmClock className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-xs sm:text-sm text-white">تنبيهات مخصصة بالأيام والأصوات</div>
            <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
              اختر التوقيت وأيام الأسبوع أو يومياً، واختر صوت الأذان أو تلاوة أو ملفاً صوتياً خاصاً مع تفعيل إشعارات المتصفح.
            </p>
          </div>
        </div>

        {/* Islamic & Spiritual Presets Shelf */}
        <div className="rounded-2xl bg-[#11131A]/95 border border-emerald-500/40 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 font-bold text-sm text-white">
              <MoonStar className="w-5 h-5 text-emerald-400" />
              <span>أوقات الصلاة والسحور والصيام 🕌</span>
            </div>
            <button
              type="button"
              onClick={addAllFivePrayers}
              className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold hover:bg-emerald-500/25 cursor-pointer"
            >
              إضافة الصلوات الخمس
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {islamicPresets.map((preset) => {
              const tStr = formatNumerals(
                formatAlertTime(preset.hour, preset.minute, is24HourFormat),
                useArabicNumerals
              );
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    const sound = AVAILABLE_ALERT_SOUNDS.find((s) => s.id === preset.soundId) ?? AVAILABLE_ALERT_SOUNDS[0];
                    addOrUpdateAlert({
                      id: crypto.randomUUID(),
                      title: preset.title,
                      hour: preset.hour,
                      minute: preset.minute,
                      repeatMode: preset.isDaily ? 'يومياً' : 'مخصص',
                      isDaily: preset.isDaily,
                      selectedDays: preset.days,
                      soundEnabled: true,
                      soundId: sound.id,
                      soundTitle: `${sound.icon} ${sound.title}`,
                      vibrateEnabled: true,
                      isEnabled: true,
                      createdAt: Date.now(),
                    });
                  }}
                  className="shrink-0 rounded-xl bg-[#1E202B] border border-emerald-500/35 hover:border-emerald-400 px-3 py-2 text-start transition cursor-pointer"
                >
                  <div className="text-xs font-bold text-white whitespace-nowrap">{preset.title}</div>
                  <div className="text-[10px] text-emerald-300 mt-0.5 whitespace-nowrap">
                    {tStr} • {preset.isDaily ? 'يومياً' : preset.categoryLabel}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Configured Alerts List */}
        {alerts.length === 0 ? (
          <div className="rounded-2xl bg-[#11131A]/90 border border-[#262938] p-8 text-center space-y-2">
            <AlarmClock className="w-10 h-10 text-slate-500 mx-auto" />
            <div className="font-bold text-sm text-white">لا توجد تنبيهات مجدولة حالياً</div>
            <p className="text-xs text-slate-400">
              يمكنك إضافة الصلوات الخمس بنقرة واحدة من الأعلى أو إنشاء تنبيه مخصص.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={`rounded-2xl bg-[#11131A]/95 p-4 border flex items-center justify-between gap-3 ${
                  alert.isEnabled ? 'border-[#38BDF8]/40' : 'border-[#262938] opacity-75'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-2xl font-black tabular-nums ${
                        alert.isEnabled ? 'text-[#38BDF8]' : 'text-slate-400'
                      }`}
                    >
                      {formatNumerals(formatAlertTime(alert.hour, alert.minute, is24HourFormat), useArabicNumerals)}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#1E202B] text-[10px] text-slate-300">
                      {displayAlertRepeatLabel(alert)}
                    </span>
                  </div>
                  <div className="font-bold text-sm text-white truncate">{alert.title}</div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    {alert.soundId === 'silent' ? (
                      <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                    )}
                    <span className="truncate">{alert.soundTitle}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => testTriggerAlert(alert)}
                    className="p-2 rounded-xl bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25 cursor-pointer"
                    title="اختبار التنبيه الآن"
                  >
                    <BellRing className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteAlert(alert.id)}
                    className="p-2 rounded-xl bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 cursor-pointer"
                    title="حذف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <label className="relative inline-flex items-center cursor-pointer ms-1">
                    <input
                      type="checkbox"
                      checked={alert.isEnabled}
                      onChange={() => toggleAlert(alert.id)}
                      className="sr-only peer"
                    />
                    <div className="w-10 h-5.5 bg-slate-700 rounded-full peer peer-checked:bg-[#38BDF8] after:content-[''] after:absolute after:top-0.5 after:start-[2px] after:bg-white after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full" />
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Add Alert FAB */}
      <button
        type="button"
        onClick={() => setShowAddModal(true)}
        className="fixed bottom-6 end-6 z-40 inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-[#38BDF8] text-[#090D16] font-black text-sm shadow-xl hover:brightness-110 transition cursor-pointer"
      >
        <Plus className="w-5 h-5" />
        <span>إضافة تنبيه جديد</span>
      </button>

      {showAddModal && (
        <AddAlertModal
          is24Hour={is24HourFormat}
          useArabicNumerals={useArabicNumerals}
          presets={islamicPresets}
          onDismiss={() => {
            audioManager.stop();
            setShowAddModal(false);
          }}
          onSave={(alert) => {
            audioManager.stop();
            addOrUpdateAlert(alert);
            setShowAddModal(false);
          }}
        />
      )}
    </div>
  );
};

const AddAlertModal: React.FC<{
  is24Hour: boolean;
  useArabicNumerals: boolean;
  presets: IslamicPresetItem[];
  onDismiss: () => void;
  onSave: (alert: WidgetAlert) => void;
}> = ({ is24Hour, useArabicNumerals, presets, onDismiss, onSave }) => {
  const [title, setTitle] = useState('تذكير جديد');
  const [hour, setHour] = useState(5);
  const [minute, setMinute] = useState(30);
  const [isDaily, setIsDaily] = useState(true);
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 7]);
  const [vibrate, setVibrate] = useState(true);
  const [selectedSound, setSelectedSound] = useState<AlertSoundPreset>(AVAILABLE_ALERT_SOUNDS[0]);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return audioManager.subscribe((playing) => {
      if (!playing) setPreviewingId(null);
    });
  }, []);

  const previewSound = (sound: AlertSoundPreset) => {
    if (previewingId === sound.id) {
      audioManager.stop();
      setPreviewingId(null);
      return;
    }
    const url = resolveSoundAssetUrl(sound.id, sound.customUri);
    if (url) {
      setPreviewingId(sound.id);
      audioManager.play(url);
    } else {
      audioManager.stop();
      setPreviewingId(null);
    }
  };

  const handleCustomAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await fileToDataUrl(file);
    const custom: AlertSoundPreset = {
      id: 'custom_phone_audio',
      title: `صوت مخصص: ${file.name}`,
      icon: '🎵',
      customUri: dataUrl,
    };
    setSelectedSound(custom);
    setPreviewingId(custom.id);
    audioManager.play(dataUrl);
  };

  const toggleDay = (dayId: number) => {
    if (isDaily) {
      const updated = WEEK_DAYS.map((d) => d.id).filter((d) => d !== dayId);
      setSelectedDays(updated);
      setIsDaily(false);
    } else if (selectedDays.includes(dayId)) {
      const rem = selectedDays.filter((d) => d !== dayId);
      setSelectedDays(rem.length > 0 ? rem : [dayId]);
    } else {
      const updated = [...selectedDays, dayId];
      setSelectedDays(updated);
      setIsDaily(updated.length >= 7);
    }
  };

  const timeInputValue = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex justify-end"
      onClick={onDismiss}
    >
      <div
        className="w-full sm:w-[480px] h-full bg-[#161922] border-s border-white/10 flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <AlarmClock className="w-5 h-5 text-[#38BDF8]" />
            <h3 className="font-bold text-base text-white">إضافة تنبيه وتخصيص الأيام</h3>
          </div>
          <button type="button" onClick={onDismiss} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Title */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1.5">عنوان التنبيه</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl bg-[#090D16] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#38BDF8]"
            />
          </div>

          {/* Islamic Quick Presets */}
          <div>
            <div className="text-xs font-bold text-emerald-400 mb-2">قوالب الصلاة والسحور والصيام:</div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {presets.map((p) => {
                const selected = title === p.title && hour === p.hour && minute === p.minute;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setTitle(p.title);
                      setHour(p.hour);
                      setMinute(p.minute);
                      setIsDaily(p.isDaily);
                      setSelectedDays(p.days);
                      const snd = AVAILABLE_ALERT_SOUNDS.find((s) => s.id === p.soundId);
                      if (snd) setSelectedSound(snd);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs whitespace-nowrap border cursor-pointer transition ${
                      selected
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-bold'
                        : 'bg-[#090D16] border-white/10 text-slate-300'
                    }`}
                  >
                    {p.title}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Time Steppers + Native Time Input */}
          <div className="rounded-2xl bg-[#1E202B] border border-[#38BDF8]/30 p-4 space-y-3 text-center">
            <div className="text-3xl font-black text-[#38BDF8] tabular-nums">
              {formatNumerals(formatAlertTime(hour, minute, is24Hour), useArabicNumerals)}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-[11px] text-slate-400 mb-1">الساعة</div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHour((h) => (h + 23) % 24)}
                    className="w-8 h-8 rounded-lg bg-[#090D16] border border-white/15 text-[#38BDF8] flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-8 font-bold text-white tabular-nums">
                    {formatNumerals(String(hour).padStart(2, '0'), useArabicNumerals)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHour((h) => (h + 1) % 24)}
                    className="w-8 h-8 rounded-lg bg-[#090D16] border border-white/15 text-[#38BDF8] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <div className="text-[11px] text-slate-400 mb-1">الدقيقة</div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMinute((m) => (m + 59) % 60)}
                    className="w-8 h-8 rounded-lg bg-[#090D16] border border-white/15 text-[#38BDF8] flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-8 font-bold text-white tabular-nums">
                    {formatNumerals(String(minute).padStart(2, '0'), useArabicNumerals)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMinute((m) => (m + 1) % 60)}
                    className="w-8 h-8 rounded-lg bg-[#090D16] border border-white/15 text-[#38BDF8] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-1">
              <input
                type="time"
                value={timeInputValue}
                onChange={(e) => {
                  const [hh, mm] = parseHm(e.target.value);
                  setHour(hh);
                  setMinute(mm);
                }}
                className="rounded-xl bg-[#090D16] border border-[#38BDF8]/40 px-3 py-1.5 text-xs text-white"
              />
            </div>
          </div>

          {/* Days Selection */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#38BDF8]">تخصيص الأيام:</div>
            <button
              type="button"
              onClick={() => {
                if (isDaily) {
                  setIsDaily(false);
                  if (selectedDays.length >= 7) setSelectedDays([6]);
                } else {
                  setIsDaily(true);
                  setSelectedDays([1, 2, 3, 4, 5, 6, 7]);
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                isDaily
                  ? 'bg-[#38BDF8]/25 border-[#38BDF8] text-[#38BDF8]'
                  : 'bg-[#090D16] border-white/10 text-slate-300'
              }`}
            >
              يومياً (طوال الأسبوع)
            </button>
            <div className="flex flex-wrap gap-1.5">
              {WEEK_DAYS.map((day) => {
                const checked = isDaily || selectedDays.includes(day.id);
                return (
                  <button
                    key={day.id}
                    type="button"
                    onClick={() => toggleDay(day.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs border cursor-pointer transition ${
                      checked
                        ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#38BDF8] font-bold'
                        : 'bg-[#090D16] border-white/10 text-slate-400'
                    }`}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Sound Selector */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#38BDF8]">🔊 صوت التنبيه:</div>
            {AVAILABLE_ALERT_SOUNDS.map((sound) => {
              const selected = selectedSound.id === sound.id;
              return (
                <div
                  key={sound.id}
                  onClick={() => {
                    setSelectedSound(sound);
                    previewSound(sound);
                  }}
                  className={`rounded-xl px-3 py-2.5 border flex items-center justify-between cursor-pointer transition ${
                    selected
                      ? 'bg-[#38BDF8]/15 border-[#38BDF8] text-white'
                      : 'bg-[#090D16] border-white/10 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <span>{sound.icon}</span>
                    <span>{sound.title}</span>
                  </div>
                  {sound.id !== 'silent' && (
                    <span className="p-1 rounded-lg bg-white/10 text-[#38BDF8]">
                      {previewingId === sound.id ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5" />}
                    </span>
                  )}
                </div>
              );
            })}

            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={handleCustomAudio}
            />
            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              className="w-full py-2.5 rounded-xl bg-[#090D16] border border-dashed border-[#38BDF8]/50 text-[#38BDF8] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Music className="w-4 h-4" />
              <span>
                {selectedSound.id === 'custom_phone_audio'
                  ? selectedSound.title
                  : 'اختيار نغمة صوتية من الجهاز'}
              </span>
            </button>
          </div>

          {/* Vibrate Toggle */}
          <label className="flex items-center justify-between pt-2 border-t border-white/10 cursor-pointer">
            <span className="text-xs font-bold text-slate-200">تفعيل الاهتزاز عند التنبيه</span>
            <input
              type="checkbox"
              checked={vibrate}
              onChange={(e) => setVibrate(e.target.checked)}
              className="w-4 h-4 accent-[#38BDF8]"
            />
          </label>
        </div>

        <div className="p-4 border-t border-white/10 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-300 hover:bg-white/10 cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={() => {
              onSave({
                id: crypto.randomUUID(),
                title: title.trim() || 'تذكير',
                hour,
                minute,
                repeatMode: isDaily ? 'يومياً' : 'مخصص',
                isDaily,
                selectedDays,
                soundEnabled: selectedSound.id !== 'silent',
                soundId: selectedSound.id,
                soundTitle: `${selectedSound.icon} ${selectedSound.title}`,
                customAudioUri: selectedSound.customUri ?? null,
                vibrateEnabled: vibrate,
                isEnabled: true,
                createdAt: Date.now(),
              });
            }}
            className="px-5 py-2.5 rounded-xl bg-[#38BDF8] text-[#090D16] text-xs font-black cursor-pointer"
          >
            حفظ وتفعيل التنبيه
          </button>
        </div>
      </div>
    </div>
  );
};
