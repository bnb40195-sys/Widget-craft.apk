import React from 'react';
import { Check } from 'lucide-react';
import {
  WIDGET_SIZES,
  WIDGET_THEMES,
  WidgetSizeId,
  WidgetThemeId,
} from '../types/models';

export const OfflineStatusBadge: React.FC<{ text?: string; className?: string }> = ({
  text = 'مميّز وشامل',
  className = '',
}) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 ${className}`}
  >
    <Check className="w-3.5 h-3.5 text-emerald-400" />
    <span>{text}</span>
  </span>
);

export const ThemeSelectorRow: React.FC<{
  selectedTheme: WidgetThemeId;
  onThemeSelect: (theme: WidgetThemeId) => void;
}> = ({ selectedTheme, onThemeSelect }) => {
  return (
    <div className="flex items-center gap-3 overflow-x-auto pb-2">
      {WIDGET_THEMES.map((theme) => {
        const isSelected = theme.theme === selectedTheme;
        return (
          <button
            key={theme.theme}
            type="button"
            onClick={() => onThemeSelect(theme.theme)}
            className="flex flex-col items-center gap-1.5 shrink-0 rounded-xl p-1.5 transition hover:bg-white/5 cursor-pointer"
          >
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center transition-transform"
              style={{
                background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.secondaryColor})`,
                border: isSelected ? '3px solid #38BDF8' : '1px solid rgba(255,255,255,0.2)',
                transform: isSelected ? 'scale(1.06)' : 'scale(1)',
              }}
            >
              {isSelected && <Check className="w-5 h-5 text-white drop-shadow" />}
            </div>
            <span
              className={`text-[10px] whitespace-nowrap ${
                isSelected ? 'text-[#38BDF8] font-bold' : 'text-slate-300'
              }`}
            >
              {theme.titleAr}
            </span>
          </button>
        );
      })}
    </div>
  );
};

export const SizeSelectorRow: React.FC<{
  selectedSize: WidgetSizeId;
  onSizeSelect: (size: WidgetSizeId) => void;
}> = ({ selectedSize, onSizeSelect }) => {
  return (
    <div className="grid grid-cols-4 gap-2">
      {WIDGET_SIZES.map((s) => {
        const isSelected = s.size === selectedSize;
        return (
          <button
            key={s.size}
            type="button"
            onClick={() => onSizeSelect(s.size)}
            className={`py-2 px-2 rounded-xl text-xs border transition cursor-pointer ${
              isSelected
                ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#38BDF8] font-bold'
                : 'bg-[#11131A] border-[#262938] text-slate-300 hover:border-slate-500'
            }`}
          >
            {s.cells}
          </button>
        );
      })}
    </div>
  );
};
