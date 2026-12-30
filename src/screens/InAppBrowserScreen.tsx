import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpenText,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileSearch,
  Globe,
  HelpCircle,
  History,
  Languages,
  LayoutGrid,
  Monitor,
  MonitorDown,
  MonitorSmartphone,
  MoreVertical,
  Plus,
  PlusSquare,
  RotateCw,
  Search,
  Settings,
  Share2,
  SlidersHorizontal,
  Star,
  Trash2,
  VenetianMask,
  X,
  ZoomIn,
} from 'lucide-react';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import { useApp } from '../store/AppContext';
import {
  BrowserBookmarkEntry,
  BrowserHistoryEntry,
  BrowserOverlays,
  BrowserOverlayType,
  BrowserSettingsState,
  BrowserTabGroup,
  BrowserTabItem,
} from '../components/BrowserOverlays';

const STORAGE_KEYS = {
  HISTORY: 'themat_browser_v2_history',
  BOOKMARKS: 'themat_browser_v2_bookmarks',
  RECENT_CLOSED: 'themat_browser_v2_recent_closed',
  GROUPS: 'themat_browser_v2_groups',
  SETTINGS: 'themat_browser_v2_settings',
};

const DEFAULT_SETTINGS: BrowserSettingsState = {
  searchEngine: 'duckduckgo',
  saveHistory: true,
  defaultProxyMode: true,
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function normalizeUserAddress(
  rawInput: string,
  engine: BrowserSettingsState['searchEngine']
): string {
  const q = rawInput.trim();
  if (!q) return '';
  if (/^https?:\/\//i.test(q)) return q;
  if (!/\s/.test(q) && q.includes('.')) {
    return `https://${q}`;
  }
  const encoded = encodeURIComponent(q);
  if (engine === 'google') return `https://www.google.com/search?q=${encoded}`;
  if (engine === 'bing') return `https://www.bing.com/search?q=${encoded}`;
  return `https://lite.duckduckgo.com/lite/?q=${encoded}`;
}

function extractDomainLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function formatCompactAddress(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    const path = u.pathname === '/' ? '' : u.pathname;
    const out = `${host}${path}`;
    return out.length > 36 ? `${out.slice(0, 36)}…` : out;
  } catch {
    return url;
  }
}

function makeEmptyTab(overrides: Partial<BrowserTabItem> = {}): BrowserTabItem {
  return {
    id: crypto.randomUUID(),
    title: overrides.incognito ? 'تصفّح متخفٍ' : 'علامة تبويب جديدة',
    url: null,
    history: [],
    historyIndex: -1,
    incognito: false,
    groupId: null,
    desktopMode: false,
    readerMode: false,
    zoom: 100,
    ...overrides,
  };
}

export const InAppBrowserScreen: React.FC<{
  initialUrl?: string | null;
  initialTitle?: string | null;
}> = ({ initialUrl, initialTitle }) => {
  const { addShortcut, navigateBack, navigateTo, showToast, shortcuts } = useApp();

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const urlInputRef = useRef<HTMLInputElement | null>(null);

  const [settings, setSettings] = useState<BrowserSettingsState>(() =>
    readJson<BrowserSettingsState>(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS)
  );
  const [historyList, setHistoryList] = useState<BrowserHistoryEntry[]>(() =>
    readJson<BrowserHistoryEntry[]>(STORAGE_KEYS.HISTORY, [])
  );
  const [bookmarks, setBookmarks] = useState<BrowserBookmarkEntry[]>(() =>
    readJson<BrowserBookmarkEntry[]>(STORAGE_KEYS.BOOKMARKS, [])
  );
  const [recentClosed, setRecentClosed] = useState<BrowserTabItem[]>(() =>
    readJson<BrowserTabItem[]>(STORAGE_KEYS.RECENT_CLOSED, [])
  );
  const [groups, setGroups] = useState<BrowserTabGroup[]>(() =>
    readJson<BrowserTabGroup[]>(STORAGE_KEYS.GROUPS, [])
  );

  const [tabs, setTabs] = useState<BrowserTabItem[]>(() => {
    const norm = initialUrl ? normalizeUserAddress(initialUrl, DEFAULT_SETTINGS.searchEngine) : null;
    return [
      makeEmptyTab({
        title: initialTitle || (norm ? extractDomainLabel(norm) : 'متصفح'),
        url: norm,
        history: norm ? [norm] : [],
        historyIndex: norm ? 0 : -1,
      }),
    ];
  });
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0].id);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0],
    [tabs, activeTabId]
  );

  const [useProxyMode, setUseProxyMode] = useState(settings.defaultProxyMode);
  const [isEditingUrl, setIsEditingUrl] = useState(false);
  const [addressInput, setAddressInput] = useState(activeTab.url || '');
  const [isFrameLoading, setIsFrameLoading] = useState(Boolean(activeTab.url));
  const [reloadNonce, setReloadNonce] = useState(0);

  const [menuOpen, setMenuOpen] = useState(false);
  const [overlay, setOverlay] = useState<BrowserOverlayType>(null);
  const [zoomBarOpen, setZoomBarOpen] = useState(false);
  const [findBarOpen, setFindBarOpen] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findCount, setFindCount] = useState<number | null>(null);

  // Persist browser data
  useEffect(() => writeJson(STORAGE_KEYS.HISTORY, historyList.slice(0, 200)), [historyList]);
  useEffect(() => writeJson(STORAGE_KEYS.BOOKMARKS, bookmarks), [bookmarks]);
  useEffect(() => writeJson(STORAGE_KEYS.RECENT_CLOSED, recentClosed.slice(0, 25)), [recentClosed]);
  useEffect(() => writeJson(STORAGE_KEYS.GROUPS, groups), [groups]);
  useEffect(() => writeJson(STORAGE_KEYS.SETTINGS, settings), [settings]);

  // Keep address input synced when switching tabs
  useEffect(() => {
    setAddressInput(activeTab.url || '');
    setIsEditingUrl(false);
  }, [activeTab.id, activeTab.url]);

  const recordHistory = useCallback(
    (url: string, title: string, incognito?: boolean) => {
      if (incognito || !settings.saveHistory) return;
      setHistoryList((prev) => {
        const filtered = prev.filter((item) => item.url !== url);
        return [
          { id: crypto.randomUUID(), title: title || extractDomainLabel(url), url, visitedAt: Date.now() },
          ...filtered,
        ].slice(0, 200);
      });
    },
    [settings.saveHistory]
  );

  const updateActiveTab = useCallback(
    (updater: (prev: BrowserTabItem) => BrowserTabItem) => {
      setTabs((prev) => prev.map((t) => (t.id === activeTab.id ? updater(t) : t)));
    },
    [activeTab.id]
  );

  const navigateTabTo = useCallback(
    (targetRaw: string, titleHint?: string) => {
      const targetUrl = normalizeUserAddress(targetRaw, settings.searchEngine);
      if (!targetUrl) return;
      const nextTitle = titleHint || extractDomainLabel(targetUrl);
      setIsFrameLoading(true);
      setIsEditingUrl(false);
      updateActiveTab((prev) => {
        const nextHistory = [...prev.history.slice(0, prev.historyIndex + 1), targetUrl];
        return {
          ...prev,
          url: targetUrl,
          title: nextTitle,
          history: nextHistory,
          historyIndex: nextHistory.length - 1,
        };
      });
      setAddressInput(targetUrl);
      recordHistory(targetUrl, nextTitle, activeTab.incognito);
    },
    [activeTab.incognito, recordHistory, settings.searchEngine, updateActiveTab]
  );

  useEffect(() => {
    if (!initialUrl) return;
    const norm = normalizeUserAddress(initialUrl, settings.searchEngine);
    if (!norm || norm === activeTab.url) return;
    navigateTabTo(norm, initialTitle || undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialUrl]);

  // Listen to iframe bridge messages (navigation, meta title, find-in-page result)
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const payload = event.data as {
        type?: string;
        url?: string;
        title?: string;
        count?: number;
      } | null;
      if (!payload || typeof payload !== 'object') return;

      if (payload.type === 'THEMAT_BROWSER_NAV' && typeof payload.url === 'string') {
        if (/^https?:\/\//i.test(payload.url)) {
          navigateTabTo(payload.url);
        }
      } else if (payload.type === 'THEMAT_BROWSER_META') {
        const nextTitle =
          typeof payload.title === 'string' && payload.title.trim() ? payload.title.trim().slice(0, 60) : null;
        if (nextTitle) {
          updateActiveTab((prev) => ({ ...prev, title: nextTitle }));
          if (payload.url && !activeTab.incognito && settings.saveHistory) {
            setHistoryList((prev) =>
              prev.map((h, i) => (i === 0 && h.url === payload.url ? { ...h, title: nextTitle } : h))
            );
          }
        }
      } else if (payload.type === 'THEMAT_BROWSER_FIND_RESULT') {
        setFindCount(typeof payload.count === 'number' ? payload.count : 0);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [activeTab.incognito, navigateTabTo, settings.saveHistory, updateActiveTab]);

  const canGoBack = activeTab.historyIndex > 0 || Boolean(activeTab.url);
  const canGoForward = activeTab.historyIndex >= 0 && activeTab.historyIndex < activeTab.history.length - 1;

  const isBookmarked = useMemo(
    () => Boolean(activeTab.url && bookmarks.some((b) => b.url === activeTab.url)),
    [activeTab.url, bookmarks]
  );

  const handleBack = () => {
    if (activeTab.historyIndex > 0) {
      const nextIdx = activeTab.historyIndex - 1;
      const nextUrl = activeTab.history[nextIdx];
      setIsFrameLoading(true);
      updateActiveTab((prev) => ({
        ...prev,
        historyIndex: nextIdx,
        url: nextUrl,
        title: extractDomainLabel(nextUrl),
      }));
      return;
    }
    if (activeTab.url) {
      setIsFrameLoading(false);
      updateActiveTab((prev) => ({
        ...prev,
        url: null,
        title: prev.incognito ? 'تصفّح متخفٍ' : 'متصفح',
        history: [],
        historyIndex: -1,
      }));
      return;
    }
    navigateBack();
  };

  const handleForward = () => {
    if (!canGoForward) return;
    const nextIdx = activeTab.historyIndex + 1;
    const nextUrl = activeTab.history[nextIdx];
    setIsFrameLoading(true);
    updateActiveTab((prev) => ({
      ...prev,
      historyIndex: nextIdx,
      url: nextUrl,
      title: extractDomainLabel(nextUrl),
    }));
  };

  const handleReload = () => {
    if (!activeTab.url) return;
    setIsFrameLoading(true);
    setReloadNonce((n) => n + 1);
  };

  const handleToggleBookmark = () => {
    if (!activeTab.url) {
      showToast('افتح موقعاً أولاً لإضافته إلى الإشارات المرجعية');
      return;
    }
    if (isBookmarked) {
      setBookmarks((prev) => prev.filter((b) => b.url !== activeTab.url));
      showToast('تمت إزالة الموقع من الإشارات المرجعية');
    } else {
      setBookmarks((prev) => [
        {
          id: crypto.randomUUID(),
          title: activeTab.title || extractDomainLabel(activeTab.url!),
          url: activeTab.url!,
          addedAt: Date.now(),
        },
        ...prev,
      ]);
      showToast('تمت إضافة الموقع إلى الإشارات المرجعية');
    }
  };

  const handleNewTab = (incognito = false) => {
    const next = makeEmptyTab({ incognito });
    setTabs((prev) => [...prev, next]);
    setActiveTabId(next.id);
    setMenuOpen(false);
    setFindBarOpen(false);
    setZoomBarOpen(false);
  };

  const handleCloseTab = (id: string) => {
    const closing = tabs.find((t) => t.id === id);
    if (closing?.url && !closing.incognito) {
      setRecentClosed((prev) => [closing, ...prev.filter((r) => r.url !== closing.url)].slice(0, 25));
    }
    if (tabs.length === 1) {
      const fresh = makeEmptyTab();
      setTabs([fresh]);
      setActiveTabId(fresh.id);
      return;
    }
    const nextTabs = tabs.filter((t) => t.id !== id);
    setTabs(nextTabs);
    if (activeTabId === id) {
      setActiveTabId(nextTabs[nextTabs.length - 1].id);
    }
  };

  const handleCreateGroup = (name: string, color: string) => {
    const newGrp: BrowserTabGroup = { id: crypto.randomUUID(), name, color };
    setGroups((prev) => [...prev, newGrp]);
    updateActiveTab((prev) => ({ ...prev, groupId: newGrp.id }));
    showToast(`تمت إضافة التبويب إلى مجموعة "${name}"`);
  };

  const handleRestoreRecentTab = (closed: BrowserTabItem) => {
    const restored = makeEmptyTab({
      title: closed.title,
      url: closed.url,
      history: closed.url ? [closed.url] : [],
      historyIndex: closed.url ? 0 : -1,
    });
    setTabs((prev) => [...prev, restored]);
    setActiveTabId(restored.id);
    setRecentClosed((prev) => prev.filter((r) => r.id !== closed.id));
  };

  const handleSendToDownloader = () => {
    setMenuOpen(false);
    if (!activeTab.url) {
      showToast('افتح موقعاً أولاً لتحليله وتنزيله');
      return;
    }
    navigateTo({
      name: 'MediaDownloader',
      initialUrl: activeTab.url,
      autoInspect: true,
    });
  };

  const handleShare = async () => {
    setMenuOpen(false);
    if (!activeTab.url) {
      showToast('لا يوجد رابط لمشاركته حالياً');
      return;
    }
    try {
      if (navigator.share) {
        await navigator.share({ title: activeTab.title, url: activeTab.url });
        return;
      }
    } catch {
      // user cancelled or unavailable
    }
    try {
      await navigator.clipboard.writeText(activeTab.url);
      showToast('تم نسخ رابط الصفحة للمشاركة');
    } catch {
      showToast('تعذر نسخ الرابط تلقائياً');
    }
  };

  const handleCopyUrl = async () => {
    if (!activeTab.url) return;
    try {
      await navigator.clipboard.writeText(activeTab.url);
      showToast('تم نسخ الرابط');
    } catch {
      showToast('تعذر نسخ الرابط');
    }
  };

  const handleTranslate = () => {
    setMenuOpen(false);
    if (!activeTab.url) {
      showToast('افتح موقعاً أولاً لترجمته');
      return;
    }
    const target = `https://translate.google.com/translate?sl=auto&tl=ar&u=${encodeURIComponent(activeTab.url)}`;
    navigateTabTo(target, `ترجمة · ${extractDomainLabel(activeTab.url)}`);
  };

  const handleCreateShortcut = () => {
    setMenuOpen(false);
    if (!activeTab.url) {
      showToast('افتح موقعاً أولاً لإنشاء اختصار له');
      return;
    }
    const label = (activeTab.title || extractDomainLabel(activeTab.url)).slice(0, 22);
    addShortcut({
      id: `web_${crypto.randomUUID()}`,
      name: label,
      customLabel: label,
      packageName: 'browser.shortcut',
      externalUrl: activeTab.url,
      iconShape: 'SQUIRCLE',
      iconColor: '#38BDF8',
      iconSymbol: 'globe',
      iconStyle: 'app',
      shortcutType: 'WEBSITE',
      isDualApp: false,
      dualLabel: '',
      isHidden: false,
      isActive: true,
      layerIndex: 0,
      sortOrder: shortcuts.length + 1,
    });
    showToast(`تم تثبيت اختصار "${label}" بنجاح`);
  };

  const handleToggleDesktopMode = () => {
    updateActiveTab((prev) => ({ ...prev, desktopMode: !prev.desktopMode }));
    if (activeTab.url) {
      setIsFrameLoading(true);
      setReloadNonce((n) => n + 1);
    }
    showToast(!activeTab.desktopMode ? 'تم تفعيل وضع الكمبيوتر' : 'تم العودة إلى وضع الجوال');
  };

  const handleToggleReaderMode = () => {
    setMenuOpen(false);
    if (!activeTab.url) {
      showToast('افتح مقالة أو موقعاً أولاً لتفعيل وضع القراءة');
      return;
    }
    updateActiveTab((prev) => ({ ...prev, readerMode: !prev.readerMode }));
    setIsFrameLoading(true);
    setReloadNonce((n) => n + 1);
  };

  const sendFindCommand = (dir: 'next' | 'prev', queryOverride?: string) => {
    const q = (queryOverride ?? findQuery).trim();
    if (!iframeRef.current?.contentWindow) {
      setFindCount(0);
      return;
    }
    iframeRef.current.contentWindow.postMessage({ type: 'THEMAT_BROWSER_FIND', query: q, dir }, '*');
  };

  const handleClearData = (opts: {
    history: boolean;
    bookmarks: boolean;
    recentTabs: boolean;
    settings: boolean;
  }) => {
    if (opts.history) setHistoryList([]);
    if (opts.bookmarks) setBookmarks([]);
    if (opts.recentTabs) setRecentClosed([]);
    if (opts.settings) {
      setSettings(DEFAULT_SETTINGS);
      setUseProxyMode(true);
    }
    showToast('تم حذف بيانات التصفّح المحددة');
  };

  const iframeSrc = useMemo(() => {
    if (!activeTab.url) return null;
    if (!useProxyMode && !activeTab.readerMode) return activeTab.url;
    const params = new URLSearchParams({ url: activeTab.url });
    if (activeTab.desktopMode) params.set('desktop', '1');
    if (activeTab.readerMode) params.set('reader', '1');
    return `/api/browser-proxy?${params.toString()}`;
  }, [activeTab.url, activeTab.desktopMode, activeTab.readerMode, useProxyMode]);

  const zoom = activeTab.zoom ?? 100;
  const isIncognito = Boolean(activeTab.incognito);
  const isBottomBar = isEditingUrl || !iframeSrc;

  // Live search suggestions from history & bookmarks when typing
  const searchSuggestions = useMemo(() => {
    if (!isEditingUrl) return [];
    const q = addressInput.trim().toLowerCase();
    const seen = new Set<string>();
    const out: { key: string; title: string; subtitle: string; url: string; kind: 'bookmark' | 'history' }[] = [];

    for (const b of bookmarks) {
      if (q && !b.title.toLowerCase().includes(q) && !b.url.toLowerCase().includes(q)) continue;
      if (seen.has(b.url)) continue;
      seen.add(b.url);
      out.push({ key: `b_${b.id}`, title: b.title, subtitle: formatCompactAddress(b.url), url: b.url, kind: 'bookmark' });
      if (out.length >= 4) break;
    }
    if (!isIncognito) {
      for (const h of historyList) {
        if (q && !h.title.toLowerCase().includes(q) && !h.url.toLowerCase().includes(q)) continue;
        if (seen.has(h.url)) continue;
        seen.add(h.url);
        out.push({ key: `h_${h.id}`, title: h.title, subtitle: formatCompactAddress(h.url), url: h.url, kind: 'history' });
        if (out.length >= 7) break;
      }
    }
    return out;
  }, [isEditingUrl, addressInput, bookmarks, historyList, isIncognito]);

  const toolbarElement = (
    <div
      className={`w-full px-2.5 sm:px-4 h-14 flex items-center gap-2 ${
        isIncognito ? 'bg-[#202124]' : 'bg-[#1C1D20]'
      }`}
    >
      <div className="shrink-0">
        <SideMenuTrigger className="bg-[#1C1D20] border border-white/15 hover:bg-white/10" />
      </div>

      {/* Wide Pill Dark Search / URL Bar matching screenshot */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (addressInput.trim()) navigateTabTo(addressInput);
        }}
        className={`flex-1 min-w-0 h-10 rounded-full flex items-center gap-2 px-3 transition border ${
          isEditingUrl
            ? 'bg-[#303134] border-white/20'
            : isIncognito
              ? 'bg-[#303134] border-violet-400/20'
              : 'bg-[#303134] border-transparent hover:bg-[#38393E]'
        }`}
      >
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOverlay('SITE_CONTROLS')}
          className="w-6 h-6 rounded-full hover:bg-white/10 flex items-center justify-center text-[#E8EAED] shrink-0 cursor-pointer"
          aria-label="عناصر التحكّم في الموقع"
          title="عناصر التحكّم في الموقع"
        >
          {isIncognito && !activeTab.url ? (
            <VenetianMask className="w-4 h-4 text-violet-300" />
          ) : (
            <SlidersHorizontal className="w-4 h-4" />
          )}
        </button>

        {isEditingUrl ? (
          <input
            ref={urlInputRef}
            type="text"
            dir={addressInput ? 'auto' : 'rtl'}
            value={addressInput}
            onChange={(e) => setAddressInput(e.target.value)}
            onBlur={() => {
              // Allow clicks on suggestion buttons before closing
              window.setTimeout(() => setIsEditingUrl(false), 120);
            }}
            placeholder="البحث أو كتابة عنوان URL"
            autoFocus
            className="flex-1 min-w-0 bg-transparent text-[13px] text-white placeholder-[#9AA0A6] focus:outline-none text-right"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setAddressInput(activeTab.url || '');
              setIsEditingUrl(true);
              setTimeout(() => urlInputRef.current?.select(), 20);
            }}
            dir={activeTab.url ? 'ltr' : 'rtl'}
            className={`flex-1 min-w-0 text-[13px] truncate cursor-text ${
              activeTab.url ? 'text-[#E8EAED] text-left font-medium' : 'text-[#9AA0A6] text-right'
            }`}
          >
            {activeTab.url ? formatCompactAddress(activeTab.url) : 'البحث أو كتابة عنوان URL'}
          </button>
        )}

        {isEditingUrl && addressInput && (
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              setAddressInput('');
            }}
            className="w-6 h-6 rounded-full hover:bg-white/10 flex items-center justify-center text-slate-300 shrink-0 cursor-pointer"
            aria-label="مسح"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </form>

      {/* + New Tab button */}
      <button
        type="button"
        onClick={() => handleNewTab(false)}
        className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-[#E8EAED] shrink-0 cursor-pointer"
        aria-label="علامة تبويب جديدة"
        title="علامة تبويب جديدة"
      >
        <Plus className="w-5 h-5" />
      </button>

      {/* Rounded Square Tab Counter Badge ([1]) */}
      <button
        type="button"
        onClick={() => setOverlay('TABS')}
        className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-[#E8EAED] shrink-0 cursor-pointer"
        aria-label={`علامات التبويب (${tabs.length})`}
        title="علامات التبويب"
      >
        <span className="w-[22px] h-[22px] rounded-[6px] border-[2px] border-[#E8EAED] flex items-center justify-center text-[11px] font-black leading-none tabular-nums">
          {tabs.length > 99 ? ':D' : tabs.length}
        </span>
      </button>

      {/* Three-dots Chrome Menu Trigger */}
      <button
        type="button"
        onClick={() => setMenuOpen((o) => !o)}
        className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-[#E8EAED] shrink-0 cursor-pointer"
        aria-label="القائمة"
        title="المزيد"
      >
        <MoreVertical className="w-5 h-5" />
      </button>
    </div>
  );

  return (
    <div
      dir="rtl"
      className={`min-h-screen w-full text-white flex flex-col ${
        isIncognito ? 'bg-[#141416]' : 'bg-[#0E0F12]'
      }`}
    >
      {/* Top Toolbar (shown while viewing a loaded page and not actively searching) */}
      {!isBottomBar && (
        <header
          className={`sticky top-0 z-40 border-b border-white/10 ${
            isIncognito ? 'bg-[#202124]' : 'bg-[#1C1D20]'
          }`}
        >
          {toolbarElement}

        {/* Loading hairline */}
        {isFrameLoading && iframeSrc && (
          <div className="h-[2px] w-full bg-white/10 overflow-hidden">
            <div className="h-full w-1/2 bg-[#A8C7FA] animate-pulse" />
          </div>
        )}

        {/* Find-in-page bar */}
        {findBarOpen && (
          <div className="px-3 py-2 bg-[#25262A] border-t border-white/10 flex items-center gap-2">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={findQuery}
              onChange={(e) => {
                setFindQuery(e.target.value);
                sendFindCommand('next', e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') sendFindCommand('next');
              }}
              placeholder="البحث في الصفحة..."
              autoFocus
              className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none"
            />
            {findCount !== null && findQuery.trim() && (
              <span className="text-[11px] font-bold text-slate-300 tabular-nums shrink-0">
                {findCount} نتيجة
              </span>
            )}
            <button
              type="button"
              onClick={() => sendFindCommand('prev')}
              className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
              aria-label="السابق"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => sendFindCommand('next')}
              className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
              aria-label="التالي"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setFindBarOpen(false);
                setFindQuery('');
                setFindCount(null);
                sendFindCommand('next', '');
              }}
              className="w-7 h-7 rounded-full hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        </header>
      )}

      {/* Chrome Android 3-Dots Dropdown Menu (anchors above bottom bar when searching/start page) */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-[100] bg-black/35"
          onClick={() => setMenuOpen(false)}
        >
          <div
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            className={`absolute left-2 w-[300px] sm:w-[320px] max-h-[calc(100vh-76px)] overflow-y-auto rounded-2xl bg-[#2B2C2F] border border-white/10 shadow-2xl text-[#E8EAED] py-2 ${
              isBottomBar ? 'bottom-16' : 'top-2'
            }`}
          >
            {/* Top 5 circular icon buttons row: →, ←, ☆, ↓, ↻ */}
            <div className="px-3 py-2 flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  handleForward();
                }}
                disabled={!canGoForward}
                className="w-11 h-11 rounded-full bg-[#3A3B3F] disabled:opacity-35 hover:bg-[#46474C] flex items-center justify-center text-white cursor-pointer"
                aria-label="إلى الأمام"
                title="إلى الأمام"
              >
                <ArrowRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  handleBack();
                }}
                disabled={!canGoBack}
                className="w-11 h-11 rounded-full bg-[#3A3B3F] disabled:opacity-35 hover:bg-[#46474C] flex items-center justify-center text-white cursor-pointer"
                aria-label="رجوع"
                title="رجوع"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  handleToggleBookmark();
                }}
                className="w-11 h-11 rounded-full bg-[#3A3B3F] hover:bg-[#46474C] flex items-center justify-center text-white cursor-pointer"
                aria-label="إضافة إشارة مرجعية"
                title="الإشارة المرجعية"
              >
                <Star className={`w-5 h-5 ${isBookmarked ? 'text-amber-300 fill-amber-300' : ''}`} />
              </button>
              <button
                type="button"
                onClick={handleSendToDownloader}
                className="w-11 h-11 rounded-full bg-[#3A3B3F] hover:bg-[#46474C] flex items-center justify-center text-white cursor-pointer"
                aria-label="تحليل وتنزيل"
                title="تحليل وتنزيل"
              >
                <Download className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  handleReload();
                }}
                disabled={!activeTab.url}
                className="w-11 h-11 rounded-full bg-[#3A3B3F] disabled:opacity-35 hover:bg-[#46474C] flex items-center justify-center text-white cursor-pointer"
                aria-label="إعادة التحميل"
                title="إعادة التحميل"
              >
                <RotateCw className="w-5 h-5" />
              </button>
            </div>

            {/* Group 1 */}
            <MenuRow icon={<PlusSquare className="w-5 h-5" />} label="علامة تبويب جديدة" onClick={() => handleNewTab(false)} />
            <MenuRow icon={<VenetianMask className="w-5 h-5" />} label="علامة تبويب للتصفّح المتخفي" onClick={() => handleNewTab(true)} />
            <MenuRow
              icon={<LayoutGrid className="w-5 h-5" />}
              label="الإضافة إلى مجموعة جديدة"
              onClick={() => {
                setMenuOpen(false);
                setOverlay('NEW_GROUP');
              }}
            />

            <div className="my-1.5 border-t border-white/10" />

            {/* Group 2 */}
            <MenuRow
              icon={<History className="w-5 h-5" />}
              label="السجل"
              onClick={() => {
                setMenuOpen(false);
                setOverlay('HISTORY');
              }}
            />
            <MenuRow
              icon={<Trash2 className="w-5 h-5" />}
              label="حذف بيانات التصفّح"
              onClick={() => {
                setMenuOpen(false);
                setOverlay('CLEAR_DATA');
              }}
            />
            <MenuRow
              icon={<SlidersHorizontal className="w-5 h-5" />}
              label="عناصر التحكّم في الموقع"
              onClick={() => {
                setMenuOpen(false);
                setOverlay('SITE_CONTROLS');
              }}
            />

            <div className="my-1.5 border-t border-white/10" />

            {/* Group 3 */}
            <MenuRow
              icon={<Check className="w-5 h-5 border-b-2 border-current pb-0.5" />}
              label="عمليات التنزيل"
              onClick={() => {
                setMenuOpen(false);
                setOverlay('DOWNLOADS');
              }}
            />
            <MenuRow
              icon={<Star className="w-5 h-5" />}
              label="الإشارات المرجعية"
              onClick={() => {
                setMenuOpen(false);
                setOverlay('BOOKMARKS');
              }}
            />
            <MenuRow
              icon={<MonitorSmartphone className="w-5 h-5" />}
              label="علامات التبويب الأخيرة"
              onClick={() => {
                setMenuOpen(false);
                setOverlay('RECENT_TABS');
              }}
            />

            <div className="my-1.5 border-t border-white/10" />

            {/* Group 4 */}
            <MenuRow
              icon={<ZoomIn className="w-5 h-5" />}
              label="تكبير/تصغير"
              trailing={zoom !== 100 ? <span className="text-[11px] font-bold text-[#A8C7FA] tabular-nums">{zoom}%</span> : undefined}
              onClick={() => {
                setMenuOpen(false);
                setZoomBarOpen((z) => !z);
              }}
            />

            <div className="my-1.5 border-t border-white/10" />

            {/* Group 5 */}
            <MenuRow icon={<Share2 className="w-5 h-5" />} label="مشاركة..." onClick={handleShare} />
            <MenuRow
              icon={<FileSearch className="w-5 h-5" />}
              label="البحث في الصفحة"
              onClick={() => {
                setMenuOpen(false);
                if (!activeTab.url) {
                  showToast('افتح صفحة أولاً للبحث بداخلها');
                  return;
                }
                setFindBarOpen(true);
              }}
            />
            <MenuRow icon={<Languages className="w-5 h-5" />} label="ترجمة..." onClick={handleTranslate} />
            <MenuRow
              icon={<BookOpenText className="w-5 h-5" />}
              label='عرض "وضع القراءة"'
              trailing={
                activeTab.readerMode ? (
                  <span className="w-2 h-2 rounded-full bg-[#A8C7FA]" />
                ) : undefined
              }
              onClick={handleToggleReaderMode}
            />

            <div className="my-1.5 border-t border-white/10" />

            {/* Group 6 (Image 1!) */}
            <MenuRow
              icon={<MonitorDown className="w-5 h-5" />}
              label="التثبيت وإنشاء اختصار"
              onClick={handleCreateShortcut}
            />
            <MenuRow
              icon={<Monitor className="w-5 h-5" />}
              label="موقع مصمّم للكمبيوتر"
              trailing={
                <span
                  className={`w-[18px] h-[18px] rounded-[4px] flex items-center justify-center border transition ${
                    activeTab.desktopMode
                      ? 'bg-[#A8C7FA] border-[#A8C7FA] text-[#062E6F]'
                      : 'border-slate-400 bg-transparent'
                  }`}
                >
                  {activeTab.desktopMode && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
              }
              onClick={() => {
                setMenuOpen(false);
                handleToggleDesktopMode();
              }}
            />

            <div className="my-1.5 border-t border-white/10" />

            {/* Group 7 */}
            <MenuRow
              icon={<Settings className="w-5 h-5" />}
              label="الإعدادات"
              onClick={() => {
                setMenuOpen(false);
                setOverlay('SETTINGS');
              }}
            />
            <MenuRow
              icon={<HelpCircle className="w-5 h-5" />}
              label="المساعدة والملاحظات"
              onClick={() => {
                setMenuOpen(false);
                setOverlay('HELP');
              }}
            />
          </div>
        </div>
      )}

      {/* Main Viewport */}
      <main className="flex-1 w-full flex flex-col relative">
        {!iframeSrc ? (
          <div className="flex-1 w-full px-4 sm:px-8 py-10 flex flex-col items-center justify-center">
            <div className="w-full max-w-2xl mx-auto text-center space-y-4">
              <div
                className={`w-14 h-14 rounded-2xl border flex items-center justify-center mx-auto ${
                  isIncognito
                    ? 'bg-violet-500/15 border-violet-400/30 text-violet-300'
                    : 'bg-sky-500/15 border-sky-400/30 text-sky-400'
                }`}
              >
                {isIncognito ? <VenetianMask className="w-7 h-7" /> : <Globe className="w-7 h-7" />}
              </div>

              <h1 className="text-2xl sm:text-3xl font-black text-white">
                {isIncognito ? 'تصفّح متخفٍ' : 'متصفح'}
              </h1>

              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-lg mx-auto">
                {isIncognito
                  ? 'أنت الآن تتصفح في علامة تبويب متخفية. لن يتم حفظ المواقع التي تزورها في سجل التصفّح.'
                  : 'استخدم شريط البحث في الأسفل لفتح أي موقع أو البحث فوراً داخل التطبيق.'}
              </p>

              {!isIncognito && bookmarks.length > 0 && (
                <div className="pt-2">
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {bookmarks.slice(0, 6).map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => navigateTabTo(b.url, b.title)}
                        className="px-3 py-1.5 rounded-full bg-[#24252A] hover:bg-[#2F3036] border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Star className="w-3 h-3 text-amber-300 fill-amber-300" />
                        <span className="max-w-[140px] truncate">{b.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="relative flex-1 w-full min-h-[calc(100vh-56px)] bg-white overflow-auto">
            <iframe
              ref={iframeRef}
              key={`${activeTab.id}_${iframeSrc}_${reloadNonce}`}
              src={iframeSrc}
              title={activeTab.title}
              sandbox="allow-scripts allow-forms"
              referrerPolicy="no-referrer"
              onLoad={() => setIsFrameLoading(false)}
              style={
                zoom !== 100
                  ? {
                      width: `${10000 / zoom}%`,
                      height: `${((10000 / zoom) * 100) / 100}vh`,
                      transform: `scale(${zoom / 100})`,
                      transformOrigin: 'top right',
                    }
                  : undefined
              }
              className={`border-0 bg-white ${
                zoom === 100 ? 'w-full h-[calc(100vh-56px)]' : 'min-h-[calc(100vh-56px)]'
              }`}
            />
          </div>
        )}

        {/* Floating Zoom Control Bar */}
        {zoomBarOpen && (
          <div className={`fixed left-1/2 -translate-x-1/2 z-[90] flex items-center gap-2 rounded-full bg-[#2B2C2F] border border-white/15 px-3 py-2 shadow-2xl ${isBottomBar ? 'bottom-20' : 'bottom-5'}`}>
            <button
              type="button"
              onClick={() => updateActiveTab((p) => ({ ...p, zoom: Math.max(75, (p.zoom ?? 100) - 15) }))}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white font-black text-base cursor-pointer"
            >
              −
            </button>
            <span className="min-w-[52px] text-center text-xs font-black tabular-nums text-white">
              {zoom}%
            </span>
            <button
              type="button"
              onClick={() => updateActiveTab((p) => ({ ...p, zoom: Math.min(200, (p.zoom ?? 100) + 15) }))}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white font-black text-base cursor-pointer"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => updateActiveTab((p) => ({ ...p, zoom: 100 }))}
              className="px-2.5 h-8 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold text-[#A8C7FA] cursor-pointer"
            >
              إعادة
            </button>
            <button
              type="button"
              onClick={() => setZoomBarOpen(false)}
              className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </main>

      {/* Bottom Docked Search Toolbar matching reference screenshot + live search suggestions */}
      {isBottomBar && (
        <div
          className={`sticky bottom-0 z-40 border-t border-white/10 ${
            isIncognito ? 'bg-[#202124]' : 'bg-[#1C1D20]'
          }`}
        >
          {isEditingUrl && (addressInput.trim() || searchSuggestions.length > 0) && (
            <div className="border-b border-white/10 bg-[#1B1C20] max-h-64 overflow-y-auto divide-y divide-white/5">
              {addressInput.trim() && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    navigateTabTo(addressInput);
                  }}
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/10 text-start cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-[#303134] flex items-center justify-center text-[#A8C7FA] shrink-0">
                    {!/\s/.test(addressInput.trim()) && addressInput.trim().includes('.') ? (
                      <Globe className="w-4 h-4" />
                    ) : (
                      <Search className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-bold text-white truncate">
                      {addressInput.trim()}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {!/\s/.test(addressInput.trim()) && addressInput.trim().includes('.')
                        ? 'الانتقال مباشرة إلى الرابط'
                        : 'بحث في الويب'}
                    </div>
                  </div>
                </button>
              )}

              {searchSuggestions.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    navigateTabTo(item.url, item.title);
                  }}
                  className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-white/10 text-start cursor-pointer"
                >
                  <div className="w-8 h-8 rounded-full bg-[#303134] flex items-center justify-center text-slate-300 shrink-0">
                    {item.kind === 'bookmark' ? (
                      <Star className="w-4 h-4 text-amber-300 fill-amber-300" />
                    ) : (
                      <History className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-[#E8EAED] truncate">{item.title}</div>
                    <div dir="ltr" className="text-[10px] text-slate-400 truncate text-left">
                      {item.subtitle}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {toolbarElement}
        </div>
      )}

      <BrowserOverlays
        overlay={overlay}
        onClose={() => setOverlay(null)}
        tabs={tabs}
        activeTab={activeTab}
        groups={groups}
        historyList={historyList}
        bookmarks={bookmarks}
        recentClosed={recentClosed}
        useProxyMode={useProxyMode}
        settings={settings}
        onSelectTab={setActiveTabId}
        onCloseTab={handleCloseTab}
        onNewTab={handleNewTab}
        onCreateGroup={handleCreateGroup}
        onOpenUrlInTab={(url, title) => navigateTabTo(url, title)}
        onDeleteHistoryItem={(id) => setHistoryList((p) => p.filter((x) => x.id !== id))}
        onDeleteBookmark={(id) => setBookmarks((p) => p.filter((x) => x.id !== id))}
        onRestoreRecentTab={handleRestoreRecentTab}
        onClearData={handleClearData}
        onToggleProxyMode={() => {
          setUseProxyMode((p) => !p);
          if (activeTab.url) setIsFrameLoading(true);
        }}
        onToggleDesktopMode={handleToggleDesktopMode}
        onToggleReaderMode={handleToggleReaderMode}
        onChangeZoom={(z) => updateActiveTab((p) => ({ ...p, zoom: z }))}
        onCopyUrl={handleCopyUrl}
        onOpenMediaDownloader={handleSendToDownloader}
        onUpdateSettings={(next) => {
          setSettings(next);
          setUseProxyMode(next.defaultProxyMode);
        }}
      />
    </div>
  );
};

const MenuRow: React.FC<{
  icon: React.ReactNode;
  label: string;
  trailing?: React.ReactNode;
  onClick: () => void;
}> = ({ icon, label, trailing, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full px-4 py-3 flex items-center gap-4 hover:bg-white/10 active:bg-white/15 transition text-start cursor-pointer"
  >
    <span className="text-[#C4C7C5] shrink-0">{icon}</span>
    <span className="flex-1 text-[14px] font-medium text-[#E8EAED] truncate">{label}</span>
    {trailing && <span className="shrink-0">{trailing}</span>}
  </button>
);
