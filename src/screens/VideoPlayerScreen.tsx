import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  AlertCircle,
  ArrowRight,
  ClipboardPaste,
  FolderOpen,
  Globe,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  ShieldOff,
  SlidersHorizontal,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import { ALL_VIDEO_QUALITIES } from '../data/offlineData';
import { useApp } from '../store/AppContext';
import { formatNumerals } from '../utils/numeralFormatter';

const VIDEO_LINK_PERMISSION_KEY = 'smarttools_video_link_permission_v1';

function extractYouTubeId(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
    }
    if (host.endsWith('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') && parts[1]) {
        return /^[a-zA-Z0-9_-]{6,20}$/.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function isExternalHttpUrl(url: string | null): boolean {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

function isHlsStream(url: string | null): boolean {
  if (!url) return false;
  return /\.m3u8(\?|$)/i.test(url) || url.toLowerCase().includes('.m3u8');
}

function formatDurationSec(sec: number, useArabic: boolean): string {
  if (!Number.isFinite(sec) || sec <= 0) return formatNumerals('00:00', useArabic);
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const raw =
    h > 0
      ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
      : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return formatNumerals(raw, useArabic);
}

export const VideoPlayerScreen: React.FC<{
  initialVideoUri?: string | null;
  initialVideoTitle?: string | null;
}> = ({ initialVideoUri, initialVideoTitle }) => {
  const { useArabicNumerals, appLanguage, navigateBack, navigateTo, showToast } = useApp();
  const isEn = appLanguage === 'en';

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [hasLinkPermission, setHasLinkPermission] = useState<boolean>(() => {
    try {
      return localStorage.getItem(VIDEO_LINK_PERMISSION_KEY) === 'granted';
    } catch {
      return false;
    }
  });
  const [pendingExternalVideo, setPendingExternalVideo] = useState<{ url: string; title: string } | null>(() => {
    if (!initialVideoUri || !isExternalHttpUrl(initialVideoUri)) return null;
    try {
      if (localStorage.getItem(VIDEO_LINK_PERMISSION_KEY) === 'granted') return null;
    } catch {
      // require confirmation
    }
    return { url: initialVideoUri, title: initialVideoTitle || 'رابط فيديو خارجي' };
  });

  const [currentSrc, setCurrentSrc] = useState<string | null>(() => {
    if (!initialVideoUri) return null;
    if (!isExternalHttpUrl(initialVideoUri)) return initialVideoUri;
    try {
      return localStorage.getItem(VIDEO_LINK_PERMISSION_KEY) === 'granted' ? initialVideoUri : null;
    } catch {
      return null;
    }
  });
  const [usedDirectProxyFallback, setUsedDirectProxyFallback] = useState(false);
  const [urlInput, setUrlInput] = useState(initialVideoUri || '');
  const [videoTitle, setVideoTitle] = useState(initialVideoTitle || 'مشغل الفيديوهات');
  const [selectedQualityId, setSelectedQualityId] = useState('auto');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isFillScreen, setIsFillScreen] = useState(false);
  const [isCinemaMode, setIsCinemaMode] = useState(() => {
    if (!initialVideoUri) return false;
    if (!isExternalHttpUrl(initialVideoUri)) return true;
    try {
      return localStorage.getItem(VIDEO_LINK_PERMISSION_KEY) === 'granted';
    } catch {
      return false;
    }
  });
  const [resolutionText, setResolutionText] = useState('تلقائي');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const ytVideoId = extractYouTubeId(currentSrc);

  const persistLinkPermission = (granted: boolean) => {
    setHasLinkPermission(granted);
    try {
      localStorage.setItem(VIDEO_LINK_PERMISSION_KEY, granted ? 'granted' : 'denied');
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !currentSrc || ytVideoId) return;
    setErrorMessage(null);
    setUsedDirectProxyFallback(currentSrc.startsWith('/api/media-proxy'));

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (isHlsStream(currentSrc)) {
      if (Hls.isSupported()) {
        let triedProxy = currentSrc.startsWith('/api/media-proxy');
        const hls = new Hls({ enableWorker: true, lowLatencyMode: true });
        hlsRef.current = hls;

        hls.loadSource(currentSrc);
        hls.attachMedia(v);

        hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
          const top = data.levels?.[data.levels.length - 1];
          if (top?.height) setResolutionText(`${top.height}p`);
          v.playbackRate = playbackSpeed;
          v.muted = isMuted;
          v.play().catch(() => {});
        });

        hls.on(Hls.Events.LEVEL_SWITCHED, (_evt, data) => {
          const level = hls.levels[data.level];
          if (level?.height) setResolutionText(`${level.height}p`);
        });

        hls.on(Hls.Events.ERROR, (_evt, data) => {
          if (data.fatal) {
            if (!triedProxy) {
              triedProxy = true;
              hls.loadSource(`/api/media-proxy?url=${encodeURIComponent(currentSrc)}`);
              return;
            }
            setErrorMessage('تعذر تشغيل رابط الفيديو (HLS) — جرّب رابطاً آخر أو ملفاً محلياً.');
            hls.destroy();
          }
        });

        return () => {
          hls.destroy();
          if (hlsRef.current === hls) hlsRef.current = null;
        };
      }
      if (v.canPlayType('application/vnd.apple.mpegurl')) {
        v.src = currentSrc;
        v.playbackRate = playbackSpeed;
        v.muted = isMuted;
        v.play().catch(() => {});
      }
      return;
    }

    v.load();
    v.playbackRate = playbackSpeed;
    v.muted = isMuted;
    v.play().catch(() => {});

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [currentSrc, ytVideoId]);

  const openExternalVideoUrl = (url: string, title: string) => {
    setErrorMessage(null);
    setUsedDirectProxyFallback(false);
    setVideoTitle(title);
    setUrlInput(url);
    setCurrentSrc(url);
    setIsCinemaMode(true);
  };

  const handlePlayUrl = () => {
    const clean = urlInput.trim();
    if (!/^https?:\/\//i.test(clean)) {
      showToast('أدخل رابط فيديو صالح يبدأ بـ http:// أو https://');
      return;
    }
    const seg = clean.split('?')[0].split('/').pop();
    const resolvedTitle = seg || 'بث فيديو عبر الرابط';
    if (!hasLinkPermission) {
      setPendingExternalVideo({ url: clean, title: resolvedTitle });
      return;
    }
    openExternalVideoUrl(clean, resolvedTitle);
  };

  const handleGrantAndPlay = () => {
    persistLinkPermission(true);
    showToast('تم منح صلاحية تشغيل روابط الفيديو داخل المشغل ✓');
    if (pendingExternalVideo) {
      const target = pendingExternalVideo;
      setPendingExternalVideo(null);
      openExternalVideoUrl(target.url, target.title);
    }
  };

  const handleToggleLinkPermission = () => {
    const next = !hasLinkPermission;
    persistLinkPermission(next);
    if (!next && currentSrc && (isExternalHttpUrl(currentSrc) || currentSrc.startsWith('/api/media-proxy'))) {
      setCurrentSrc(null);
      setIsCinemaMode(false);
    }
    showToast(
      next
        ? 'تم تفعيل صلاحية تشغيل روابط الفيديو عبر الإنترنت'
        : 'تم إيقاف صلاحية تشغيل روابط الفيديو الخارجية'
    );
  };

  const handleLocalFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const objUrl = URL.createObjectURL(file);
    setVideoTitle(file.name);
    setCurrentSrc(objUrl);
    setIsCinemaMode(true);
  };

  const handlePaste = async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) setUrlInput(txt);
    } catch {
      showToast('تعذر الوصول للحافظة تلقائياً — الصق الرابط يدوياً');
    }
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v || !currentSrc) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  const seekBy = (deltaSec: number) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + deltaSec));
  };

  const cycleSpeed = () => {
    const speeds = [1, 1.25, 1.5, 2, 0.5];
    const next = speeds[(speeds.indexOf(playbackSpeed) + 1) % speeds.length];
    setPlaybackSpeed(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
  };

  const toggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    if (videoRef.current) videoRef.current.muted = next;
  };

  return (
    <div className="min-h-screen flex flex-col">
      {!isCinemaMode && (
        <header className="sticky top-0 z-30 bg-[#1A1C26]/95 backdrop-blur-md border-b border-white/10">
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
                <h1 className="font-bold text-base sm:text-lg text-white truncate">مشغل الفيديوهات</h1>
                <p className="text-[11px] text-[#38BDF8] truncate">{videoTitle}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleToggleLinkPermission}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                  hasLinkPermission
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                    : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                }`}
                title="التحكم في صلاحية تشغيل روابط الفيديو الخارجية"
              >
                {hasLinkPermission ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldOff className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{hasLinkPermission ? 'صلاحية الروابط: مفعلة' : 'صلاحية الروابط: مقفلة'}</span>
              </button>
              {currentSrc && (
                <button
                  type="button"
                  onClick={() => setIsCinemaMode(true)}
                  className="p-2 rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                  title="وضع السينما"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/40 text-[#38BDF8] text-xs font-bold cursor-pointer"
              >
                <FolderOpen className="w-4 h-4" />
                <span>ملف محلي</span>
              </button>
            </div>
          </div>
        </header>
      )}

      <input ref={fileInputRef} type="file" accept="video/*" className="hidden" onChange={handleLocalFile} />

      <main className={isCinemaMode ? 'flex-1 bg-black flex flex-col justify-between min-h-screen' : 'flex-1 w-full px-4 sm:px-6 lg:px-8 py-4 space-y-4 pb-16'}>
        {isCinemaMode && (
          <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/80 to-transparent z-20">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setIsCinemaMode(false)}
                className="p-2 rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <Minimize2 className="w-4 h-4" />
              </button>
              <span className="text-sm font-bold text-white truncate">{videoTitle}</span>
            </div>
            <span className="text-[11px] px-2.5 py-1 rounded-lg bg-white/10 text-[#38BDF8] font-bold">
              {formatNumerals(resolutionText, useArabicNumerals)}
            </span>
          </div>
        )}

        {/* Video Viewport */}
        <div
          className={`relative bg-black flex items-center justify-center overflow-hidden ${
            isCinemaMode ? 'flex-1' : 'w-full aspect-video rounded-2xl border border-white/10'
          }`}
        >
          {currentSrc ? (
            ytVideoId ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${ytVideoId}?autoplay=1&rel=0`}
                title={videoTitle}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                className="w-full h-full border-0"
              />
            ) : (
              <>
                <video
                  ref={videoRef}
                  src={isHlsStream(currentSrc) ? undefined : currentSrc}
                  playsInline
                  loop={!isHlsStream(currentSrc)}
                  onClick={togglePlay}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onLoadedMetadata={(e) => {
                    setDuration(e.currentTarget.duration || 0);
                    if (e.currentTarget.videoWidth > 0) {
                      setResolutionText(`${e.currentTarget.videoWidth}×${e.currentTarget.videoHeight}`);
                    }
                  }}
                  onError={() => {
                    if (
                      currentSrc &&
                      isExternalHttpUrl(currentSrc) &&
                      !isHlsStream(currentSrc) &&
                      !usedDirectProxyFallback
                    ) {
                      setUsedDirectProxyFallback(true);
                      setCurrentSrc(`/api/media-proxy?url=${encodeURIComponent(currentSrc)}`);
                      return;
                    }
                    setErrorMessage(
                      'تعذر تشغيل الفيديو مباشرةً من هذا الرابط — قد يكون الرابط صفحة ويب محمية أو يمنع الخادم البث المباشر.'
                    );
                  }}
                  className={`w-full h-full cursor-pointer ${isFillScreen ? 'object-cover' : 'object-contain'}`}
                />
                {errorMessage && (
                  <div className="absolute inset-0 bg-[#090D16]/95 flex flex-col items-center justify-center p-6 text-center gap-3">
                    <AlertCircle className="w-10 h-10 text-rose-400" />
                    <p className="text-xs text-rose-200 max-w-md leading-relaxed">{errorMessage}</p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMessage(null);
                          videoRef.current?.load();
                          videoRef.current?.play().catch(() => {});
                        }}
                        className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer"
                      >
                        إعادة المحاولة
                      </button>
                      {urlInput.trim().startsWith('http') && (
                        <button
                          type="button"
                          onClick={() =>
                            navigateTo({
                              name: 'InAppBrowser',
                              initialUrl: urlInput.trim(),
                              title: videoTitle,
                            })
                          }
                          className="px-4 py-2 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Globe className="w-3.5 h-3.5" />
                          <span>فتح في المتصفح الداخلي</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-4 py-2 rounded-xl bg-slate-700 text-white text-xs font-bold cursor-pointer"
                      >
                        اختيار ملف من الجهاز
                      </button>
                    </div>
                  </div>
                )}
              </>
            )
          ) : (
            <div className="p-6 text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-[#1E202B] text-[#38BDF8] flex items-center justify-center mx-auto">
                <Video className="w-8 h-8" />
              </div>
              <div className="font-bold text-base text-white">تشغيل الفيديو من الرابط أو الجهاز</div>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                {formatNumerals('يدعم كافة الجودات من 144p إلى 12K وتشغيل ملفات الجهاز المحلية وروابط MP4 / WebM / M3U8 المباشرة.', useArabicNumerals)}
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer"
              >
                <FolderOpen className="w-4 h-4" />
                <span>اختر فيديو من الجهاز</span>
              </button>
            </div>
          )}
        </div>

        {/* Controls Dock (for local/direct/HLS video streams; YouTube iframe provides native controls) */}
        {!ytVideoId && (
          <div className={`rounded-2xl bg-[#161822] border border-white/10 p-4 space-y-3 ${isCinemaMode ? 'm-3' : ''}`}>
          <div className="flex items-center gap-3" dir="ltr">
            <span className="text-[11px] font-bold text-[#38BDF8] tabular-nums w-12 text-center">
              {formatDurationSec(currentTime, useArabicNumerals)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.5}
              value={duration > 0 ? currentTime : 0}
              onChange={(e) => {
                const t = Number(e.target.value);
                setCurrentTime(t);
                if (videoRef.current) videoRef.current.currentTime = t;
              }}
              className="flex-1 accent-[#38BDF8]"
            />
            <span className="text-[11px] text-slate-400 tabular-nums w-12 text-center">
              {formatDurationSec(duration, useArabicNumerals)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={cycleSpeed}
                className="px-2.5 py-1.5 rounded-lg bg-[#1E202B] text-white text-xs font-bold cursor-pointer"
              >
                {formatNumerals(`${playbackSpeed}x`, useArabicNumerals)}
              </button>
              <button
                type="button"
                onClick={toggleMute}
                className="p-2 rounded-lg bg-[#1E202B] text-slate-200 cursor-pointer"
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-[#38BDF8]" />}
              </button>
              <button
                type="button"
                onClick={() => setIsFillScreen((v) => !v)}
                className="px-2.5 py-1.5 rounded-lg bg-[#1E202B] text-slate-200 text-xs font-bold cursor-pointer"
              >
                {isFillScreen ? 'احتواء' : 'ملء الإطار'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => seekBy(-10)}
                className="p-2.5 rounded-xl bg-[#1E202B] text-white hover:bg-white/10 cursor-pointer"
                title={formatNumerals('-10 ثواني', useArabicNumerals)}
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                className="w-12 h-12 rounded-full bg-[#38BDF8] text-[#090D16] flex items-center justify-center shadow-lg hover:brightness-110 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
              </button>
              <button
                type="button"
                onClick={() => seekBy(10)}
                className="p-2.5 rounded-xl bg-[#1E202B] text-white hover:bg-white/10 cursor-pointer"
                title={formatNumerals('+10 ثواني', useArabicNumerals)}
              >
                <RotateCw className="w-4 h-4" />
              </button>
            </div>

            <span className="text-[11px] text-slate-400 font-semibold">
              الدقة: {formatNumerals(resolutionText, useArabicNumerals)}
            </span>
          </div>
        </div>
        )}

        {!isCinemaMode && (
          <>
            {/* Quality Chips (144p -> 12K) */}
            <div className="rounded-2xl bg-[#1A1C26] border border-white/10 p-3.5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <SlidersHorizontal className="w-4 h-4 text-[#38BDF8]" />
                <span>{formatNumerals('جودة العرض المفضلة (144p – 12K):', useArabicNumerals)}</span>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {ALL_VIDEO_QUALITIES.map((q) => {
                  const selected = selectedQualityId === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        setSelectedQualityId(q.id);
                        showToast(`تم ضبط جودة التشغيل: ${formatNumerals(q.title, useArabicNumerals)}`);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-[11px] whitespace-nowrap border cursor-pointer transition ${
                        selected
                          ? 'bg-blue-600/30 border-[#38BDF8] text-[#38BDF8] font-bold'
                          : 'bg-[#090D16] border-white/10 text-slate-300'
                      }`}
                    >
                      {formatNumerals(q.title, useArabicNumerals)}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Direct URL Input + Permission Control */}
            <div className="rounded-2xl bg-[#1A1C26] border border-white/10 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-white">تشغيل رابط فيديو (MP4 / WebM / M3U8 / YouTube):</div>
                <button
                  type="button"
                  onClick={handleToggleLinkPermission}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                    hasLinkPermission
                      ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                      : 'bg-amber-500/15 border-amber-400/35 text-amber-300'
                  }`}
                >
                  {hasLinkPermission ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldOff className="w-3.5 h-3.5" />}
                  <span>{hasLinkPermission ? 'صلاحية الروابط مفعلة' : 'يتطلب منح صلاحية'}</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handlePlayUrl();
                    }
                  }}
                  dir="ltr"
                  placeholder="https://example.com/video.mp4"
                  className="flex-1 rounded-xl bg-[#090D16] border border-white/15 px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#38BDF8]"
                />
                <button
                  type="button"
                  onClick={handlePaste}
                  className="p-2.5 rounded-xl bg-[#090D16] border border-white/15 text-[#38BDF8] cursor-pointer"
                  title="لصق"
                >
                  <ClipboardPaste className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handlePlayUrl}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer"
                >
                  تشغيل
                </button>
              </div>
            </div>
          </>
        )}
      </main>

      {/* In-App External Video Link Playback Permission Dialog */}
      {pendingExternalVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPendingExternalVideo(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#161822] border border-white/15 p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-300 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <h3 className="font-black text-sm text-white">صلاحية تشغيل روابط الفيديو</h3>
                <p className="text-[11px] text-slate-400">السماح للمشغل ببث الروابط الخارجية عبر الإنترنت</p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              هل تريد منح التطبيق صلاحية تشغيل روابط الفيديو الخارجية داخل المشغل؟ يمكنك إلغاء الصلاحية في أي وقت من الزر أعلى المشغل.
            </p>

            <div className="rounded-xl bg-[#090D16] border border-white/10 p-3 text-[11px] font-mono text-sky-300 break-all" dir="ltr">
              {pendingExternalVideo.url}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleGrantAndPlay}
                className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#042419] font-black text-xs cursor-pointer"
              >
                منح الصلاحية وتشغيل
              </button>
              <button
                type="button"
                onClick={() => setPendingExternalVideo(null)}
                className="py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
