import React, { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  MoveDiagonal2,
  Pause,
  PictureInPicture2,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { FloatingCornerPreset, floatingVideoStore, useFloatingVideo } from '../utils/floatingVideoStore';

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function getCornerCoords(corner: FloatingCornerPreset, width: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 16, y: 80 };
  const margin = 14;
  const estHeight = Math.round(width * 0.56) + 120;
  switch (corner) {
    case 'top-right':
      return { x: Math.max(margin, window.innerWidth - width - margin), y: 74 };
    case 'bottom-right':
      return { x: Math.max(margin, window.innerWidth - width - margin), y: Math.max(74, window.innerHeight - estHeight - margin) };
    case 'bottom-left':
      return { x: margin, y: Math.max(74, window.innerHeight - estHeight - margin) };
    case 'top-left':
    default:
      return { x: margin, y: 74 };
  }
}

export const FloatingVideoOverlay: React.FC = () => {
  const { navigateTo, showToast } = useApp();
  const { activeVideo, mode, prefs, pipTriggerNonce } = useFloatingVideo();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastPipNonceRef = useRef(pipTriggerNonce);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [triedProxyFallback, setTriedProxyFallback] = useState(false);
  const [hasError, setHasError] = useState(false);

  const [pos, setPos] = useState<{ x: number; y: number }>(() => getCornerCoords(prefs.corner, prefs.windowWidth));
  const [width, setWidth] = useState<number>(prefs.windowWidth);
  const [videoHeight, setVideoHeight] = useState<number>(Math.round(prefs.windowWidth * 0.56));

  const dragStateRef = useRef<{
    type: 'move' | 'resize';
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    originWidth: number;
    originHeight: number;
  } | null>(null);

  // Sync preset changes from FloatingControlsScreen
  useEffect(() => {
    setWidth(prefs.windowWidth);
    setVideoHeight(Math.round(prefs.windowWidth * 0.56));
    setPos(getCornerCoords(prefs.corner, prefs.windowWidth));
  }, [prefs.corner, prefs.windowWidth]);

  // Reset fallback/error state when active video changes
  useEffect(() => {
    setTriedProxyFallback(false);
    setHasError(false);
    setIsBuffering(true);
    setCurrentTime(0);
    setDuration(0);
  }, [activeVideo?.id, activeVideo?.src]);

  // MediaSession integration for real background notification & lock-screen controls
  useEffect(() => {
    if (!activeVideo || mode === 'CLOSED' || !prefs.mediaSessionEnabled) return;
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      const ms = navigator.mediaSession;
      ms.metadata = new MediaMetadata({
        title: activeVideo.title,
        artist: 'تشغيل في الخلفية · الفيديو العائم',
        artwork: activeVideo.thumbnailUrl ? [{ src: activeVideo.thumbnailUrl, sizes: '512x512' }] : [],
      });
      ms.setActionHandler('play', () => videoRef.current?.play().catch(() => {}));
      ms.setActionHandler('pause', () => videoRef.current?.pause());
      ms.setActionHandler('seekbackward', () => {
        if (videoRef.current) videoRef.current.currentTime = Math.max(0, videoRef.current.currentTime - 10);
      });
      ms.setActionHandler('seekforward', () => {
        if (videoRef.current) videoRef.current.currentTime = Math.min(videoRef.current.duration || Infinity, videoRef.current.currentTime + 10);
      });
    } catch {
      // ignore unsupported MediaSession handlers
    }
  }, [activeVideo, mode, prefs.mediaSessionEnabled]);

  // Trigger real system Picture-in-Picture when requested from controls screen
  useEffect(() => {
    if (pipTriggerNonce === lastPipNonceRef.current) return;
    lastPipNonceRef.current = pipTriggerNonce;
    if (!activeVideo) {
      showToast('شغّل فيديو أولاً لتفعيل الظهور فوق التطبيقات');
      return;
    }
    const v = videoRef.current as (HTMLVideoElement & { requestPictureInPicture?: () => Promise<unknown> }) | null;
    if (!v || !v.requestPictureInPicture) {
      showToast('متصفحك لا يدعم نافذة النظام (PiP)، يمكنك استخدام النافذة العائمة داخل التطبيق');
      return;
    }
    v.requestPictureInPicture().catch(() => {
      showToast('اضغط على زر التشغيل أولاً أو اسمح بخيار "صورة داخل صورة" في إعدادات الهاتف');
    });
  }, [pipTriggerNonce, activeVideo, showToast]);

  // Global pointer listeners for smooth drag & resize
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds) return;
      if (ds.type === 'move') {
        const nextX = Math.max(8, Math.min(window.innerWidth - 180, ds.originX + (e.clientX - ds.startX)));
        const nextY = Math.max(8, Math.min(window.innerHeight - 120, ds.originY + (e.clientY - ds.startY)));
        setPos({ x: nextX, y: nextY });
      } else {
        const nextWidth = Math.max(220, Math.min(window.innerWidth - 24, ds.originWidth + (e.clientX - ds.startX)));
        const nextHeight = Math.max(130, Math.min(window.innerHeight - 160, ds.originHeight + (e.clientY - ds.startY)));
        setWidth(nextWidth);
        setVideoHeight(nextHeight);
      }
    };
    const onUp = () => {
      dragStateRef.current = null;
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

  if (!activeVideo || mode === 'CLOSED') return null;

  const isBackground = mode === 'BACKGROUND';
  const resolvedSrc = (() => {
    if (!activeVideo.src) return '';
    if (activeVideo.src.startsWith('blob:') || activeVideo.src.startsWith('/api/media-proxy?')) {
      return activeVideo.src;
    }
    if (activeVideo.useProxy || triedProxyFallback) {
      return `/api/media-proxy?url=${encodeURIComponent(activeVideo.src)}`;
    }
    return activeVideo.src;
  })();

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {
        showToast('تعذر تشغيل الفيديو، اضغط على زر التشغيل مجدداً');
      });
    } else {
      v.pause();
    }
  };

  const skipBy = (delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || Infinity, v.currentTime + delta));
  };

  const toggleNativePiP = async () => {
    const v = videoRef.current as (HTMLVideoElement & { requestPictureInPicture?: () => Promise<unknown> }) | null;
    if (!v || !v.requestPictureInPicture) {
      showToast('متصفحك لا يدعم نافذة النظام (PiP)، يمكنك سحب النافذة العائمة مباشرة');
      return;
    }
    try {
      await v.requestPictureInPicture();
    } catch {
      showToast('تعذر تفعيل نافذة النظام حالياً — تأكد من بدء تشغيل الفيديو أولاً');
    }
  };

  const openFullPlayer = () => {
    const src = activeVideo.src;
    const title = activeVideo.title;
    floatingVideoStore.setMode('BACKGROUND');
    navigateTo({ name: 'VideoPlayer', videoUri: src, videoTitle: title });
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <>
      <div
        dir="ltr"
        style={
          isBackground
            ? { position: 'fixed', width: 1, height: 1, opacity: 0, pointerEvents: 'none', bottom: -10, right: -10, overflow: 'hidden' }
            : {
                position: 'fixed',
                left: `${pos.x}px`,
                top: `${pos.y}px`,
                width: `${width}px`,
                maxWidth: '94vw',
                opacity: prefs.windowOpacity / 100,
                zIndex: 95,
              }
        }
        className={
          isBackground
            ? ''
            : 'rounded-2xl bg-[#11131A]/98 border border-white/15 shadow-2xl shadow-black/70 overflow-hidden backdrop-blur-md select-none'
        }
      >
        {/* Drag Header Bar */}
        {!isBackground && (
          <div
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('button')) return;
              dragStateRef.current = {
                type: 'move',
                startX: e.clientX,
                startY: e.clientY,
                originX: pos.x,
                originY: pos.y,
                originWidth: width,
                originHeight: videoHeight,
              };
            }}
            className="h-9 px-2.5 bg-[#171A24] border-b border-white/10 flex items-center justify-between gap-2 cursor-move touch-none"
          >
            <span className="text-[11px] font-bold text-teal-300 truncate flex-1">{activeVideo.title}</span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={toggleNativePiP}
                className="w-6 h-6 rounded-md hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                title="الإظهار فوق التطبيقات (PiP)"
                aria-label="الإظهار فوق التطبيقات"
              >
                <PictureInPicture2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={openFullPlayer}
                className="w-6 h-6 rounded-md hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                title="ملء الشاشة"
                aria-label="ملء الشاشة"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => floatingVideoStore.setMode('BACKGROUND')}
                className="w-6 h-6 rounded-md hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer"
                title="تصغير وتشغيل في الخلفية"
                aria-label="تصغير للخلفية"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => floatingVideoStore.close()}
                className="w-6 h-6 rounded-md hover:bg-rose-500/30 text-slate-200 hover:text-rose-200 flex items-center justify-center cursor-pointer"
                title="إغلاق"
                aria-label="إغلاق"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Video Viewport */}
        <div
          style={isBackground ? undefined : { height: `${videoHeight}px` }}
          className="relative bg-black w-full flex items-center justify-center"
        >
          <video
            ref={videoRef}
            key={resolvedSrc}
            src={resolvedSrc}
            poster={activeVideo.thumbnailUrl || undefined}
            autoPlay
            playsInline
            muted={isMuted}
            onLoadStart={() => setIsBuffering(true)}
            onWaiting={() => setIsBuffering(true)}
            onCanPlay={() => setIsBuffering(false)}
            onPlay={() => {
              setIsPlaying(true);
              setIsBuffering(false);
            }}
            onPause={() => setIsPlaying(false)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => {
              setDuration(e.currentTarget.duration || 0);
              setIsBuffering(false);
            }}
            onError={() => {
              if (!triedProxyFallback && !activeVideo.src.startsWith('blob:') && !activeVideo.useProxy) {
                setTriedProxyFallback(true);
              } else {
                setIsBuffering(false);
                setHasError(true);
              }
            }}
            onClick={togglePlay}
            className="w-full h-full object-contain cursor-pointer"
          />

          {/* Glowing Green Loading Pill matching Screenshot 1 */}
          {isBuffering && !hasError && !isBackground && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/50">
              <div
                dir="rtl"
                className="px-4 py-1.5 rounded-full bg-white border-2 border-[#4ADE80] shadow-[0_0_20px_rgba(74,222,128,0.65)] flex items-center gap-2 text-[#166534] font-black text-xs"
              >
                <span className="w-4 h-4 rounded-full border-2 border-[#22C55E] border-t-transparent animate-spin shrink-0" />
                <span>جارٍ التشغيل...</span>
              </div>
            </div>
          )}

          {hasError && !isBackground && (
            <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center p-3 text-center gap-2">
              <div className="text-xs font-bold text-rose-300">تعذر تشغيل هذا الرابط مباشرة</div>
              <div className="text-[10px] text-slate-400">حمّل الفيديو لمشاهدته بدون نت أو اختر ملفاً من هاتفك</div>
            </div>
          )}
        </div>

        {/* Bottom Controls */}
        {!isBackground && (
          <div className="p-2.5 bg-[#12151E] space-y-2">
            <div className="space-y-1">
              <input
                type="range"
                min={0}
                max={Math.max(1, Math.floor(duration))}
                value={Math.min(Math.floor(currentTime), Math.max(1, Math.floor(duration)))}
                onChange={(e) => {
                  const v = videoRef.current;
                  if (v) v.currentTime = Number(e.target.value);
                }}
                className="w-full h-1.5 rounded-full accent-cyan-400 cursor-pointer"
                style={{
                  background: `linear-gradient(to right, #22d3ee ${progressPct}%, rgba(255,255,255,0.2) ${progressPct}%)`,
                }}
                aria-label="تقديم الفيديو"
              />
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-300 tabular-nums">
                <span>{formatClock(currentTime)}</span>
                <span>{duration > 0 ? formatClock(duration) : '--:--'}</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                className="w-7 h-7 rounded-full hover:bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
                aria-label="كتم الصوت"
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-300" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => skipBy(-10)}
                  className="w-7 h-7 rounded-full hover:bg-white/10 text-white flex items-center justify-center cursor-pointer"
                  aria-label="رجوع 10 ثوان"
                >
                  <SkipBack className="w-4 h-4 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  className="w-9 h-9 rounded-full bg-white text-black hover:bg-slate-200 flex items-center justify-center cursor-pointer transition"
                  aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
                >
                  {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => skipBy(10)}
                  className="w-7 h-7 rounded-full hover:bg-white/10 text-white flex items-center justify-center cursor-pointer"
                  aria-label="تقديم 10 ثوان"
                >
                  <SkipForward className="w-4 h-4 fill-current" />
                </button>
              </div>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  dragStateRef.current = {
                    type: 'resize',
                    startX: e.clientX,
                    startY: e.clientY,
                    originX: pos.x,
                    originY: pos.y,
                    originWidth: width,
                    originHeight: videoHeight,
                  };
                }}
                className="px-2.5 h-7 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] font-bold text-slate-200 flex items-center gap-1 cursor-nwse-resize touch-none shrink-0"
                title="اسحب لتكبير أو تصغير النافذة"
                aria-label="اسحب للتصغير"
              >
                <MoveDiagonal2 className="w-3 h-3" />
                <span>اسحب للتصغير</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Background Mode Mini Pill */}
      {isBackground && (
        <div
          dir="rtl"
          className="fixed bottom-4 left-4 z-[95] max-w-[calc(100vw-2rem)] rounded-full bg-[#141926]/95 border border-emerald-400/40 shadow-2xl px-3 py-2 flex items-center gap-2.5 backdrop-blur-md"
        >
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isPlaying ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'}`} />
          <div className="min-w-0 max-w-[155px] sm:max-w-[210px]">
            <div className="text-xs font-bold text-white truncate">{activeVideo.title}</div>
            <div className="text-[10px] text-emerald-300 tabular-nums">
              تشغيل في الخلفية · {formatClock(currentTime)}
            </div>
          </div>
          <button
            type="button"
            onClick={togglePlay}
            className="w-8 h-8 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#05251A] flex items-center justify-center cursor-pointer shrink-0"
            aria-label={isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ms-0.5" />}
          </button>
          <button
            type="button"
            onClick={toggleNativePiP}
            className="w-8 h-8 rounded-full bg-violet-500/25 hover:bg-violet-500/40 text-violet-200 flex items-center justify-center cursor-pointer shrink-0"
            title="إظهار فوق التطبيقات (PiP)"
            aria-label="إظهار فوق التطبيقات"
          >
            <PictureInPicture2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => floatingVideoStore.setMode('FLOATING')}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
            title="إظهار النافذة العائمة"
            aria-label="إظهار النافذة العائمة"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => floatingVideoStore.close()}
            className="w-8 h-8 rounded-full hover:bg-rose-500/25 text-slate-300 hover:text-rose-200 flex items-center justify-center cursor-pointer shrink-0"
            title="إغلاق"
            aria-label="إغلاق"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
};
