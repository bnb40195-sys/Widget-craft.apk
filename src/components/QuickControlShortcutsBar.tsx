import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownUp, Bluetooth, Flashlight, Plane, Wifi } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { AppShortcut } from '../types/models';
import { BRAND_APP_LOGO_LIST, BrandLogoGlyph, resolveShortcutBrandSymbol } from './ShortcutIcon';

const QUICK_TOGGLES_STORAGE_KEY = 'themat_quick_controls_v1';

interface QuickControlsState {
  mobileData: boolean;
  wifi: boolean;
  bluetooth: boolean;
  flashlight: boolean;
  airplane: boolean;
}

const DEFAULT_STATE: QuickControlsState = {
  mobileData: false,
  wifi: true,
  bluetooth: false,
  flashlight: false,
  airplane: false,
};

function loadState(): QuickControlsState {
  try {
    const raw = localStorage.getItem(QUICK_TOGGLES_STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_STATE, ...parsed };
  } catch {
    return DEFAULT_STATE;
  }
}

export const QuickControlShortcutsBar: React.FC<{
  compact?: boolean;
  className?: string;
}> = ({ compact = false, className = '' }) => {
  const { showToast } = useApp();
  const [state, setState] = useState<QuickControlsState>(loadState);
  const torchStreamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(QUICK_TOGGLES_STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage failure
    }
  }, [state]);

  useEffect(() => {
    return () => {
      if (torchStreamRef.current) {
        torchStreamRef.current.getTracks().forEach((t) => t.stop());
        torchStreamRef.current = null;
      }
    };
  }, []);

  const toggleTorch = async (nextOn: boolean) => {
    try {
      if (nextOn) {
        if (navigator.mediaDevices?.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment' },
          });
          const track = stream.getVideoTracks()[0];
          const caps = (track.getCapabilities?.() ?? {}) as { torch?: boolean };
          if (caps.torch) {
            await track.applyConstraints({
              advanced: [{ torch: true } as MediaTrackConstraintSet],
            });
            torchStreamRef.current = stream;
          } else {
            stream.getTracks().forEach((t) => t.stop());
          }
        }
      } else if (torchStreamRef.current) {
        torchStreamRef.current.getTracks().forEach((t) => t.stop());
        torchStreamRef.current = null;
      }
    } catch {
      // Device camera/torch may not be granted or available; keep clean toggle feedback
    }
  };

  const handleToggle = (key: keyof QuickControlsState, labelAr: string) => {
    setState((prev) => {
      const nextVal = !prev[key];
      const updated = { ...prev, [key]: nextVal };
      if (key === 'airplane' && nextVal) {
        updated.wifi = false;
        updated.mobileData = false;
        updated.bluetooth = false;
      }
      if ((key === 'wifi' || key === 'mobileData') && nextVal) {
        updated.airplane = false;
      }
      if (key === 'flashlight') {
        void toggleTorch(nextVal);
      }
      showToast(`${labelAr}: ${nextVal ? 'مفعّل' : 'متوقف'}`);
      return updated;
    });
  };

  // Exact left-to-right order matching reference image: Airplane, Flashlight, Bluetooth, Wi-Fi, Mobile Data
  const buttons: {
    key: keyof QuickControlsState;
    label: string;
    Icon: React.FC<{ className?: string }>;
  }[] = [
    { key: 'airplane', label: 'وضع الطيران', Icon: Plane },
    { key: 'flashlight', label: 'الكشاف', Icon: Flashlight },
    { key: 'bluetooth', label: 'البلوتوث', Icon: Bluetooth },
    { key: 'wifi', label: 'الواي فاي', Icon: Wifi },
    { key: 'mobileData', label: 'بيانات الهاتف', Icon: ArrowDownUp },
  ];

  const btnSize = compact ? 'w-12 h-12' : 'w-13 h-13 sm:w-14 sm:h-14';
  const iconSize = compact ? 'w-5 h-5' : 'w-6 h-6';

  return (
    <div
      dir="ltr"
      className={`rounded-[28px] bg-[#1E1F22] border border-white/5 px-4 sm:px-6 ${
        compact ? 'py-3.5' : 'py-5'
      } shadow-xl ${className}`}
    >
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        {buttons.map(({ key, label, Icon }) => {
          const active = state[key];
          return (
            <button
              key={key}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleToggle(key, label);
              }}
              aria-label={label}
              aria-pressed={active}
              title={label}
              className={`${btnSize} rounded-full flex items-center justify-center transition-all duration-150 active:scale-95 cursor-pointer shrink-0 ${
                active
                  ? 'bg-[#0A84FF] text-white shadow-[0_0_20px_rgba(10,132,255,0.45)]'
                  : 'bg-[#35363A] text-white/85 hover:bg-[#414348]'
              }`}
            >
              <Icon className={iconSize} />
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const AppShortcutsPillBar: React.FC<{
  shortcuts: AppShortcut[];
  onLaunch: (shortcut: AppShortcut) => void;
  compact?: boolean;
  className?: string;
}> = ({ shortcuts, onLaunch, compact = false, className = '' }) => {
  const [lastTappedId, setLastTappedId] = useState<string | null>(null);

  if (shortcuts.length === 0) return null;

  const btnSize = compact ? 'w-12 h-12' : 'w-13 h-13 sm:w-14 sm:h-14';
  const glyphSize = compact ? 24 : 27;

  return (
    <div
      dir="ltr"
      className={`rounded-[28px] bg-[#1E1F22] border border-white/5 px-4 sm:px-6 ${
        compact ? 'py-3.5' : 'py-5'
      } shadow-xl ${className}`}
    >
      <div className="flex items-center justify-between gap-2 sm:gap-4 overflow-x-auto">
        {shortcuts.map((s) => {
          const isActive = lastTappedId === s.id;
          const symbol = resolveShortcutBrandSymbol(
            s.iconSymbol,
            s.customLabel || s.name,
            s.packageName,
            s.externalUrl
          );
          const brandMeta = BRAND_APP_LOGO_LIST.find((b) => b.symbol === symbol);
          const showColored = Boolean(s.useColoredIcon && brandMeta && !s.customIconUri);
          const scaleFactor = Math.max(0.7, Math.min(1.25, (s.iconScale || 100) / 100));
          return (
            <button
              key={s.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLastTappedId(s.id);
                window.setTimeout(() => {
                  setLastTappedId((cur) => (cur === s.id ? null : cur));
                }, 600);
                onLaunch(s);
              }}
              aria-label={s.customLabel || s.name}
              title={s.customLabel || s.name}
              style={showColored && !isActive && brandMeta ? { background: brandMeta.bg } : undefined}
              className={`${btnSize} rounded-full overflow-hidden flex items-center justify-center transition-all duration-150 active:scale-95 cursor-pointer shrink-0 ${
                isActive
                  ? 'bg-[#0A84FF] text-white shadow-[0_0_20px_rgba(10,132,255,0.45)]'
                  : showColored
                  ? 'shadow-md'
                  : 'bg-[#35363A] text-white/90 hover:bg-[#414348]'
              }`}
            >
              {s.customIconUri && s.customIconUri.trim() ? (
                <img
                  src={s.customIconUri}
                  alt={s.customLabel || s.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <BrandLogoGlyph
                  symbol={symbol}
                  size={Math.round(glyphSize * scaleFactor)}
                  monochromeColor={showColored ? undefined : '#FFFFFF'}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
