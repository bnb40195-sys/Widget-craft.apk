import { useEffect, useState } from 'react';
import { formatNumerals } from './numeralFormatter';

export interface DeviceStats {
  currentTimeFormatted: string;
  currentSeconds: string;
  isAm: boolean;
  currentDayNameAr: string;
  currentDateAr: string;
  currentMonthAr: string;
  batteryPct: number;
  isCharging: boolean;
  batteryHealth: string;
  availableStorageGb: string;
  cpuCores: number;
  ramGb: number;
  isOnline: boolean;
  networkLabel: string;
}

const DAYS_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS_AR = [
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

export function useDeviceStats(is24HourFormat: boolean, useArabicNumerals: boolean): DeviceStats {
  const [now, setNow] = useState(() => new Date());
  const [batteryPct, setBatteryPct] = useState(88);
  const [isCharging, setIsCharging] = useState(false);
  const [batteryHealth, setBatteryHealth] = useState('جيدة جداً');
  const [availableStorageGb, setAvailableStorageGb] = useState('24.5');
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [networkLabel, setNetworkLabel] = useState(() => {
    const conn = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
    return conn?.effectiveType ? conn.effectiveType.toUpperCase() : '4G/Wi-Fi';
  });

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onNetChange = () => {
      setIsOnline(navigator.onLine);
      const conn = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
      if (conn?.effectiveType) setNetworkLabel(conn.effectiveType.toUpperCase());
    };
    window.addEventListener('online', onNetChange);
    window.addEventListener('offline', onNetChange);

    const nav = navigator as Navigator & {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener?: (ev: string, fn: () => void) => void;
      }>;
    };

    if (nav.getBattery) {
      nav
        .getBattery()
        .then((bat) => {
          const update = () => {
            setBatteryPct(Math.round(bat.level * 100));
            setIsCharging(Boolean(bat.charging));
            setBatteryHealth(bat.charging ? 'قيد الشحن ⚡' : 'مستقرة وجيدة');
          };
          update();
          bat.addEventListener?.('levelchange', update);
          bat.addEventListener?.('chargingchange', update);
        })
        .catch(() => {});
    }

    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then(({ quota, usage }) => {
          if (quota && usage !== undefined) {
            const freeGb = Math.max(0.1, (quota - usage) / (1024 * 1024 * 1024));
            setAvailableStorageGb(freeGb.toFixed(1));
          }
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('online', onNetChange);
      window.removeEventListener('offline', onNetChange);
    };
  }, []);

  const hours24 = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const isAm = hours24 < 12;
  const displayHour = is24HourFormat ? hours24 : hours24 === 0 ? 12 : hours24 > 12 ? hours24 - 12 : hours24;

  const rawTime = `${String(displayHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  const rawSeconds = String(seconds).padStart(2, '0');
  const monthName = MONTHS_AR[now.getMonth()] ?? '';
  const rawDate = `${now.getDate()} ${monthName} ${now.getFullYear()}`;

  const navTyped = navigator as Navigator & { deviceMemory?: number };
  const cpuCores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 8;
  const ramGb = typeof navTyped !== 'undefined' && navTyped.deviceMemory ? navTyped.deviceMemory : 8;

  return {
    currentTimeFormatted: formatNumerals(rawTime, useArabicNumerals),
    currentSeconds: formatNumerals(rawSeconds, useArabicNumerals),
    isAm,
    currentDayNameAr: DAYS_AR[now.getDay()] ?? 'اليوم',
    currentDateAr: formatNumerals(rawDate, useArabicNumerals),
    currentMonthAr: monthName,
    batteryPct,
    isCharging,
    batteryHealth,
    availableStorageGb,
    cpuCores,
    ramGb,
    isOnline,
    networkLabel,
  };
}
