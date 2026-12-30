import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Maximize2, Minimize2, MoveDiagonal2, RotateCw, X } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { appConverterStore, useAppConverter } from '../utils/appConverterStore';

export const FloatingAppPopupOverlay: React.FC = () => {
  const { navigateTo } = useApp();
  const { activePopup } = useAppConverter();

  const [pos, setPos] = useState<{ x: number; y: number }>(() => ({
    x: typeof window !== 'undefined' ? Math.max(12, Math.min(window.innerWidth - 340, 20)) : 20,
    y: 84,
  }));
  const [size, setSize] = useState<{ w: number; h: number }>({ w: 320, h: 420 });
  const [reloadNonce, setReloadNonce] = useState(0);

  const dragRef = useRef<{
    type: 'move' | 'resize';
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    originW: number;
    originH: number;
  } | null>(null);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      if (d.type === 'move') {
        setPos({
          x: Math.max(6, Math.min(window.innerWidth - 110, d.originX + (e.clientX - d.startX))),
          y: Math.max(6, Math.min(window.innerHeight - 56, d.originY + (e.clientY - d.startY))),
        });
      } else {
        setSize({
          w: Math.max(220, Math.min(window.innerWidth - 16, d.originW + (e.clientX - d.startX))),
          h: Math.max(200, Math.min(window.innerHeight - 48, d.originH + (e.clientY - d.startY))),
        });
      }
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  if (!activePopup) return null;

  const proxyUrl = `/api/browser-proxy?url=${encodeURIComponent(activePopup.url)}`;

  const cycleSize = () => {
    setSize((prev) => {
      if (prev.w < 280) return { w: 320, h: 420 };
      if (prev.w < 370) return { w: Math.min(410, window.innerWidth - 20), h: Math.min(540, window.innerHeight - 110) };
      return { w: 240, h: 280 };
    });
  };

  if (activePopup.minimized) {
    return (
      <div
        dir="rtl"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          dragRef.current = {
            type: 'move',
            startX: e.clientX,
            startY: e.clientY,
            originX: pos.x,
            originY: pos.y,
            originW: size.w,
            originH: size.h,
          };
        }}
        style={{
          position: 'fixed',
          left: `${pos.x}px`,
          top: `${pos.y}px`,
          zIndex: 95,
        }}
        className="max-w-[calc(100vw-1rem)] rounded-full bg-[#151A28]/95 border border-sky-400/40 shadow-2xl shadow-black/70 px-3 py-2 flex items-center gap-2 backdrop-blur-md cursor-move touch-none select-none"
      >
        <span
          className="w-3 h-3 rounded-full shrink-0 animate-pulse"
          style={{ backgroundColor: activePopup.color || '#38BDF8' }}
        />
        <span className="text-xs font-bold text-white truncate max-w-[130px]">
          {activePopup.name}
        </span>
        <button
          type="button"
          onClick={() => appConverterStore.setPopupMinimized(false)}
          className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          title="تكبير النافذة"
          aria-label="تكبير النافذة"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => appConverterStore.closePopup()}
          className="w-7 h-7 rounded-full hover:bg-rose-500/25 text-slate-300 hover:text-rose-200 flex items-center justify-center cursor-pointer"
          title="إغلاق"
          aria-label="إغلاق"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      dir="ltr"
      style={{
        position: 'fixed',
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        width: `${size.w}px`,
        height: `${size.h}px`,
        maxWidth: '94vw',
        maxHeight: '86vh',
        zIndex: 95,
      }}
      className="rounded-2xl bg-[#11131C] border border-sky-400/35 shadow-2xl shadow-black/80 overflow-hidden flex flex-col select-none"
    >
      {/* YouTube-style Movable Drag Bar */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button')) return;
          dragRef.current = {
            type: 'move',
            startX: e.clientX,
            startY: e.clientY,
            originX: pos.x,
            originY: pos.y,
            originW: size.w,
            originH: size.h,
          };
        }}
        className="h-10 px-2.5 bg-[#161B28] border-b border-white/10 flex items-center justify-between gap-2 cursor-move touch-none shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: activePopup.color || '#38BDF8' }}
          />
          <span className="text-xs font-bold text-white truncate">{activePopup.name}</span>
          <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[9px] font-bold shrink-0">
            عائم
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={cycleSize}
            className="px-1.5 h-6 rounded-md hover:bg-white/15 text-[10px] font-bold text-slate-200 cursor-pointer"
            title="تغيير الحجم (صغير/متوسط/كبير)"
          >
            {size.w < 280 ? 'S' : size.w < 370 ? 'M' : 'L'}
          </button>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="w-6 h-6 rounded-md hover:bg-white/15 text-slate-300 flex items-center justify-center cursor-pointer"
            title="إعادة تحميل"
            aria-label="إعادة تحميل"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              const url = activePopup.url;
              const title = activePopup.name;
              appConverterStore.setPopupMinimized(true);
              navigateTo({ name: 'InAppBrowser', initialUrl: url, title });
            }}
            className="w-6 h-6 rounded-md hover:bg-white/15 text-slate-300 flex items-center justify-center cursor-pointer"
            title="فتح في المتصفح الكامل"
            aria-label="فتح في المتصفح الكامل"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => appConverterStore.setPopupMinimized(true)}
            className="w-6 h-6 rounded-md hover:bg-white/15 text-slate-300 flex items-center justify-center cursor-pointer"
            title="تصغير لأيقونة عائمة"
            aria-label="تصغير لأيقونة عائمة"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => appConverterStore.closePopup()}
            className="w-6 h-6 rounded-md hover:bg-rose-500/30 text-slate-300 hover:text-rose-200 flex items-center justify-center cursor-pointer"
            title="إغلاق"
            aria-label="إغلاق"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Sandboxed App Popup Viewport */}
      <iframe
        key={`${activePopup.id}_${reloadNonce}`}
        src={proxyUrl}
        title={activePopup.name}
        sandbox="allow-scripts allow-forms"
        referrerPolicy="no-referrer"
        className="flex-1 w-full bg-white border-0"
      />

      {/* Footer Resize Handle */}
      <div className="h-7 px-2.5 bg-[#151822] border-t border-white/10 flex items-center justify-between shrink-0">
        <span className="text-[10px] text-slate-400 truncate">نافذة منبثقة عائمة · اسحب للتكبير</span>
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            dragRef.current = {
              type: 'resize',
              startX: e.clientX,
              startY: e.clientY,
              originX: pos.x,
              originY: pos.y,
              originW: size.w,
              originH: size.h,
            };
          }}
          className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[10px] font-bold text-slate-200 flex items-center gap-1 cursor-nwse-resize touch-none"
          aria-label="تغيير حجم النافذة"
        >
          <MoveDiagonal2 className="w-3 h-3" />
          <span>تحجيم</span>
        </button>
      </div>
    </div>
  );
};
