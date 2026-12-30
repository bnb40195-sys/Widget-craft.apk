import React, { useMemo, useState } from 'react';
import {
  BookOpenText,
  Check,
  Copy,
  Download,
  Globe,
  HelpCircle,
  History,
  LayoutGrid,
  Monitor,
  Plus,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Trash2,
  VenetianMask,
  X,
} from 'lucide-react';

export interface BrowserTabItem {
  id: string;
  title: string;
  url: string | null;
  history: string[];
  historyIndex: number;
  incognito?: boolean;
  groupId?: string | null;
  desktopMode?: boolean;
  readerMode?: boolean;
  zoom?: number;
}

export interface BrowserTabGroup {
  id: string;
  name: string;
  color: string;
}

export interface BrowserHistoryEntry {
  id: string;
  title: string;
  url: string;
  visitedAt: number;
}

export interface BrowserBookmarkEntry {
  id: string;
  title: string;
  url: string;
  addedAt: number;
}

export interface BrowserSettingsState {
  searchEngine: 'duckduckgo' | 'google' | 'bing';
  saveHistory: boolean;
  defaultProxyMode: boolean;
}

export type BrowserOverlayType =
  | null
  | 'TABS'
  | 'HISTORY'
  | 'BOOKMARKS'
  | 'RECENT_TABS'
  | 'CLEAR_DATA'
  | 'SITE_CONTROLS'
  | 'DOWNLOADS'
  | 'SETTINGS'
  | 'HELP'
  | 'NEW_GROUP';

export const GROUP_COLORS = [
  '#38BDF8',
  '#A78BFA',
  '#34D399',
  '#FBBF24',
  '#F87171',
  '#FB7185',
];

function shortHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function formatTimeShort(ts: number): string {
  try {
    return new Date(ts).toLocaleString('ar-SA', {
      hour: '2-digit',
      minute: '2-digit',
      day: 'numeric',
      month: 'short',
    });
  } catch {
    return '';
  }
}

const SheetBackdrop: React.FC<{
  title: string;
  icon: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, icon, onClose, children }) => (
  <div
    className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    onClick={onClose}
  >
    <div
      dir="rtl"
      className="w-full sm:max-w-lg max-h-[85vh] rounded-t-3xl sm:rounded-3xl bg-[#202124] border border-white/10 shadow-2xl flex flex-col overflow-hidden"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 text-white font-bold text-sm">
          <span className="text-[#A8C7FA]">{icon}</span>
          <span>{title}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
          aria-label="إغلاق"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">{children}</div>
    </div>
  </div>
);

interface BrowserOverlaysProps {
  overlay: BrowserOverlayType;
  onClose: () => void;
  tabs: BrowserTabItem[];
  activeTab: BrowserTabItem;
  groups: BrowserTabGroup[];
  historyList: BrowserHistoryEntry[];
  bookmarks: BrowserBookmarkEntry[];
  recentClosed: BrowserTabItem[];
  useProxyMode: boolean;
  settings: BrowserSettingsState;
  onSelectTab: (id: string) => void;
  onCloseTab: (id: string) => void;
  onNewTab: (incognito?: boolean) => void;
  onCreateGroup: (name: string, color: string) => void;
  onOpenUrlInTab: (url: string, title?: string) => void;
  onDeleteHistoryItem: (id: string) => void;
  onDeleteBookmark: (id: string) => void;
  onRestoreRecentTab: (tab: BrowserTabItem) => void;
  onClearData: (opts: { history: boolean; bookmarks: boolean; recentTabs: boolean; settings: boolean }) => void;
  onToggleProxyMode: () => void;
  onToggleDesktopMode: () => void;
  onToggleReaderMode: () => void;
  onChangeZoom: (z: number) => void;
  onCopyUrl: () => void;
  onOpenMediaDownloader: () => void;
  onUpdateSettings: (next: BrowserSettingsState) => void;
}

export const BrowserOverlays: React.FC<BrowserOverlaysProps> = ({
  overlay,
  onClose,
  tabs,
  activeTab,
  groups,
  historyList,
  bookmarks,
  recentClosed,
  useProxyMode,
  settings,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onCreateGroup,
  onOpenUrlInTab,
  onDeleteHistoryItem,
  onDeleteBookmark,
  onRestoreRecentTab,
  onClearData,
  onToggleProxyMode,
  onToggleDesktopMode,
  onToggleReaderMode,
  onChangeZoom,
  onCopyUrl,
  onOpenMediaDownloader,
  onUpdateSettings,
}) => {
  const [searchQ, setSearchQ] = useState('');
  const [clearOpts, setClearOpts] = useState({
    history: true,
    bookmarks: false,
    recentTabs: true,
    settings: false,
  });
  const [groupName, setGroupName] = useState('');
  const [groupColor, setGroupColor] = useState(GROUP_COLORS[0]);

  const filteredHistory = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return historyList;
    return historyList.filter(
      (h) => h.title.toLowerCase().includes(q) || h.url.toLowerCase().includes(q)
    );
  }, [historyList, searchQ]);

  const filteredBookmarks = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return bookmarks;
    return bookmarks.filter(
      (b) => b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q)
    );
  }, [bookmarks, searchQ]);

  if (!overlay) return null;

  if (overlay === 'TABS') {
    const regularTabs = tabs.filter((t) => !t.incognito);
    const incognitoTabs = tabs.filter((t) => t.incognito);
    const groupMap = new Map(groups.map((g) => [g.id, g]));

    const renderCard = (t: BrowserTabItem) => {
      const grp = t.groupId ? groupMap.get(t.groupId) : undefined;
      const isActive = t.id === activeTab.id;
      return (
        <div
          key={t.id}
          onClick={() => {
            onSelectTab(t.id);
            onClose();
          }}
          className={`rounded-2xl border p-3 cursor-pointer transition flex flex-col gap-2 ${
            t.incognito
              ? isActive
                ? 'bg-[#2C2C30] border-violet-400'
                : 'bg-[#17171A] border-white/10 hover:border-white/25'
              : isActive
                ? 'bg-[#2B3340] border-[#A8C7FA]'
                : 'bg-[#2A2B2F] border-white/10 hover:border-white/25'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              {t.incognito ? (
                <VenetianMask className="w-4 h-4 text-violet-300 shrink-0" />
              ) : (
                <Globe className="w-4 h-4 text-[#A8C7FA] shrink-0" />
              )}
              <span className="text-xs font-bold text-white truncate">{t.title || 'علامة تبويب جديدة'}</span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCloseTab(t.id);
              }}
              className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center text-slate-300 shrink-0 cursor-pointer"
              aria-label="إغلاق التبويب"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="text-[11px] text-slate-400 truncate">
            {t.url ? shortHost(t.url) : t.incognito ? 'تصفّح متخفٍ' : 'صفحة البداية'}
          </div>
          {grp && (
            <span
              className="self-start inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold text-black"
              style={{ backgroundColor: grp.color }}
            >
              {grp.name}
            </span>
          )}
        </div>
      );
    };

    return (
      <SheetBackdrop
        title={`علامات التبويب (${tabs.length})`}
        icon={<LayoutGrid className="w-4 h-4" />}
        onClose={onClose}
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onNewTab(false);
                onClose();
              }}
              className="flex-1 h-10 rounded-xl bg-[#A8C7FA] text-[#062E6F] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>علامة تبويب جديدة</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onNewTab(true);
                onClose();
              }}
              className="flex-1 h-10 rounded-xl bg-[#303134] hover:bg-[#3A3B3F] border border-white/10 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <VenetianMask className="w-4 h-4 text-violet-300" />
              <span>متخفٍ</span>
            </button>
          </div>

          {regularTabs.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5">{regularTabs.map(renderCard)}</div>
          )}

          {incognitoTabs.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="text-[11px] font-bold text-violet-300 flex items-center gap-1.5">
                <VenetianMask className="w-3.5 h-3.5" />
                <span>التصفّح المتخفي ({incognitoTabs.length})</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">{incognitoTabs.map(renderCard)}</div>
            </div>
          )}
        </div>
      </SheetBackdrop>
    );
  }

  if (overlay === 'NEW_GROUP') {
    return (
      <SheetBackdrop
        title="الإضافة إلى مجموعة جديدة"
        icon={<LayoutGrid className="w-4 h-4" />}
        onClose={onClose}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            onCreateGroup(groupName.trim() || `مجموعة ${groups.length + 1}`, groupColor);
            setGroupName('');
            onClose();
          }}
        >
          <div>
            <label className="block text-xs text-slate-300 mb-1.5 font-semibold">اسم المجموعة</label>
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder={`مجموعة ${groups.length + 1}`}
              className="w-full rounded-xl bg-[#303134] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-[#A8C7FA]"
              autoFocus
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-2 font-semibold">لون المجموعة</label>
            <div className="flex items-center gap-2.5">
              {GROUP_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setGroupColor(c)}
                  className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer border-2"
                  style={{
                    backgroundColor: c,
                    borderColor: groupColor === c ? '#FFFFFF' : 'transparent',
                  }}
                >
                  {groupColor === c && <Check className="w-4 h-4 text-black" />}
                </button>
              ))}
            </div>
          </div>
          <button
            type="submit"
            className="w-full h-11 rounded-xl bg-[#A8C7FA] text-[#062E6F] font-black text-sm cursor-pointer"
          >
            إنشاء المجموعة وإضافة التبويب
          </button>
        </form>
      </SheetBackdrop>
    );
  }

  if (overlay === 'HISTORY') {
    return (
      <SheetBackdrop title="السجل" icon={<History className="w-4 h-4" />} onClose={onClose}>
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl bg-[#303134] px-3 py-2">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="البحث في السجل..."
              className="flex-1 bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none"
            />
          </div>

          {filteredHistory.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-400">
              لا توجد صفحات في سجل التصفّح حالياً.
            </div>
          ) : (
            <div className="space-y-1.5">
              {filteredHistory.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#2A2B2F] hover:bg-[#33343A] transition"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onOpenUrlInTab(item.url, item.title);
                      onClose();
                    }}
                    className="flex-1 min-w-0 text-start cursor-pointer"
                  >
                    <div className="text-xs font-bold text-white truncate">{item.title}</div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {shortHost(item.url)} · {formatTimeShort(item.visitedAt)}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteHistoryItem(item.id)}
                    className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-rose-400 shrink-0 cursor-pointer"
                    aria-label="حذف"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </SheetBackdrop>
    );
  }

  if (overlay === 'BOOKMARKS') {
    return (
      <SheetBackdrop
        title="الإشارات المرجعية"
        icon={<Star className="w-4 h-4" />}
        onClose={onClose}
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl bg-[#303134] px-3 py-2">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="البحث في الإشارات المرجعية..."
              className="flex-1 bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none"
            />
          </div>

          {filteredBookmarks.length === 0 ? (
            <div className="text-center py-10 text-xs text-slate-400">
              لا توجد إشارات مرجعية محفوظة بعد. اضغط على أيقونة النجمة لحفظ أي موقع.
            </div>
          ) : (
            <div className="space-y-1.5">
              {filteredBookmarks.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#2A2B2F] hover:bg-[#33343A] transition"
                >
                  <Star className="w-4 h-4 text-amber-300 fill-amber-300 shrink-0" />
                  <button
                    type="button"
                    onClick={() => {
                      onOpenUrlInTab(b.url, b.title);
                      onClose();
                    }}
                    className="flex-1 min-w-0 text-start cursor-pointer"
                  >
                    <div className="text-xs font-bold text-white truncate">{b.title}</div>
                    <div className="text-[11px] text-slate-400 truncate">{shortHost(b.url)}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteBookmark(b.id)}
                    className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-rose-400 shrink-0 cursor-pointer"
                    aria-label="إزالة"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </SheetBackdrop>
    );
  }

  if (overlay === 'RECENT_TABS') {
    return (
      <SheetBackdrop
        title="علامات التبويب الأخيرة"
        icon={<RotateCcw className="w-4 h-4" />}
        onClose={onClose}
      >
        {recentClosed.length === 0 ? (
          <div className="text-center py-10 text-xs text-slate-400">
            لا توجد علامات تبويب مغلقة حديثاً.
          </div>
        ) : (
          <div className="space-y-1.5">
            {recentClosed.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  onRestoreRecentTab(t);
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 p-3 rounded-xl bg-[#2A2B2F] hover:bg-[#33343A] text-start cursor-pointer"
              >
                <Globe className="w-4 h-4 text-[#A8C7FA] shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-white truncate">{t.title}</div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {t.url ? shortHost(t.url) : 'صفحة البداية'}
                  </div>
                </div>
                <span className="text-[11px] font-bold text-[#A8C7FA] shrink-0">استعادة</span>
              </button>
            ))}
          </div>
        )}
      </SheetBackdrop>
    );
  }

  if (overlay === 'CLEAR_DATA') {
    const items: Array<{ key: keyof typeof clearOpts; label: string; desc: string }> = [
      { key: 'history', label: 'سجل التصفّح', desc: `${historyList.length} صفحة` },
      { key: 'recentTabs', label: 'علامات التبويب المغلقة حديثاً', desc: `${recentClosed.length} تبويب` },
      { key: 'bookmarks', label: 'الإشارات المرجعية', desc: `${bookmarks.length} موقع` },
      { key: 'settings', label: 'إعدادات المتصفح المحفوظة', desc: 'إعادة ضبط محرك البحث والخيارات' },
    ];
    return (
      <SheetBackdrop
        title="حذف بيانات التصفّح"
        icon={<Trash2 className="w-4 h-4" />}
        onClose={onClose}
      >
        <div className="space-y-3">
          {items.map((it) => (
            <label
              key={it.key}
              className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#2A2B2F] cursor-pointer"
            >
              <div>
                <div className="text-xs font-bold text-white">{it.label}</div>
                <div className="text-[11px] text-slate-400">{it.desc}</div>
              </div>
              <input
                type="checkbox"
                checked={clearOpts[it.key]}
                onChange={(e) => setClearOpts((prev) => ({ ...prev, [it.key]: e.target.checked }))}
                className="w-4 h-4 accent-[#A8C7FA]"
              />
            </label>
          ))}
          <button
            type="button"
            onClick={() => {
              onClearData(clearOpts);
              onClose();
            }}
            className="w-full h-11 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-black text-sm cursor-pointer mt-2"
          >
            حذف البيانات المحددة
          </button>
        </div>
      </SheetBackdrop>
    );
  }

  if (overlay === 'SITE_CONTROLS') {
    const zoom = activeTab.zoom ?? 100;
    return (
      <SheetBackdrop
        title="عناصر التحكّم في الموقع"
        icon={<ShieldCheck className="w-4 h-4" />}
        onClose={onClose}
      >
        <div className="space-y-3">
          <div className="p-3 rounded-2xl bg-[#2A2B2F] space-y-2">
            <div className="text-xs font-bold text-white truncate">
              {activeTab.url ? shortHost(activeTab.url) : 'لا يوجد موقع مفتوح'}
            </div>
            <div className="text-[11px] text-slate-400 break-all">
              {activeTab.url || 'أدخل رابط موقع في شريط العنوان للتحكم في إعداداته.'}
            </div>
            {activeTab.url && (
              <button
                type="button"
                onClick={onCopyUrl}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-bold text-white cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>نسخ الرابط</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleProxyMode}
            className="w-full flex items-center justify-between p-3 rounded-xl bg-[#2A2B2F] hover:bg-[#33343A] cursor-pointer"
          >
            <div className="flex items-center gap-2.5 text-xs font-bold text-white">
              <ShieldCheck className="w-4 h-4 text-[#A8C7FA]" />
              <span>وضع الفتح الآمن داخل التطبيق</span>
            </div>
            <span className={`text-[11px] font-black ${useProxyMode ? 'text-emerald-400' : 'text-slate-400'}`}>
              {useProxyMode ? 'مفعّل' : 'مباشر'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleDesktopMode}
            className="w-full flex items-center justify-between p-3 rounded-xl bg-[#2A2B2F] hover:bg-[#33343A] cursor-pointer"
          >
            <div className="flex items-center gap-2.5 text-xs font-bold text-white">
              <Monitor className="w-4 h-4 text-[#A8C7FA]" />
              <span>موقع مصمّم للكمبيوتر</span>
            </div>
            <span className={`text-[11px] font-black ${activeTab.desktopMode ? 'text-emerald-400' : 'text-slate-400'}`}>
              {activeTab.desktopMode ? 'مفعّل' : 'متوقف'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleReaderMode}
            className="w-full flex items-center justify-between p-3 rounded-xl bg-[#2A2B2F] hover:bg-[#33343A] cursor-pointer"
          >
            <div className="flex items-center gap-2.5 text-xs font-bold text-white">
              <BookOpenText className="w-4 h-4 text-[#A8C7FA]" />
              <span>عرض "وضع القراءة"</span>
            </div>
            <span className={`text-[11px] font-black ${activeTab.readerMode ? 'text-emerald-400' : 'text-slate-400'}`}>
              {activeTab.readerMode ? 'مفعّل' : 'متوقف'}
            </span>
          </button>

          <div className="p-3 rounded-xl bg-[#2A2B2F] flex items-center justify-between">
            <span className="text-xs font-bold text-white">تكبير الصفحة</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeZoom(Math.max(75, zoom - 15))}
                className="w-8 h-8 rounded-lg bg-white/10 text-white font-black cursor-pointer"
              >
                -
              </button>
              <span className="text-xs font-black tabular-nums w-12 text-center text-white">{zoom}%</span>
              <button
                type="button"
                onClick={() => onChangeZoom(Math.min(200, zoom + 15))}
                className="w-8 h-8 rounded-lg bg-white/10 text-white font-black cursor-pointer"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </SheetBackdrop>
    );
  }

  if (overlay === 'DOWNLOADS') {
    return (
      <SheetBackdrop
        title="عمليات التنزيل"
        icon={<Download className="w-4 h-4" />}
        onClose={onClose}
      >
        <div className="space-y-3 text-center py-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-400 flex items-center justify-center mx-auto">
            <Download className="w-6 h-6" />
          </div>
          <div className="text-sm font-bold text-white">مركز تحليل وتنزيل الصفحات والملفات</div>
          <p className="text-xs text-slate-400 leading-relaxed">
            يمكنك فتح مركز التنزيلات لتحليل أي رابط وتنزيله بصيغ متعددة مثل TXT أو ملفات وسائط.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenMediaDownloader();
            }}
            className="w-full h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#042419] font-black text-sm cursor-pointer"
          >
            فتح مركز التنزيلات الآن
          </button>
        </div>
      </SheetBackdrop>
    );
  }

  if (overlay === 'SETTINGS') {
    return (
      <SheetBackdrop title="إعدادات المتصفح" icon={<Settings className="w-4 h-4" />} onClose={onClose}>
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-2">محرك البحث الافتراضي</label>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'duckduckgo', label: 'DuckDuckGo' },
                { id: 'google', label: 'Google' },
                { id: 'bing', label: 'Bing' },
              ] as const).map((eng) => (
                <button
                  key={eng.id}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, searchEngine: eng.id })}
                  className={`py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    settings.searchEngine === eng.id
                      ? 'bg-[#A8C7FA]/20 border-[#A8C7FA] text-[#A8C7FA]'
                      : 'bg-[#2A2B2F] border-white/10 text-slate-300'
                  }`}
                >
                  {eng.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between p-3 rounded-xl bg-[#2A2B2F] cursor-pointer">
            <span className="text-xs font-bold text-white">حفظ سجل التصفّح تلقائياً</span>
            <input
              type="checkbox"
              checked={settings.saveHistory}
              onChange={(e) => onUpdateSettings({ ...settings, saveHistory: e.target.checked })}
              className="w-4 h-4 accent-[#A8C7FA]"
            />
          </label>

          <label className="flex items-center justify-between p-3 rounded-xl bg-[#2A2B2F] cursor-pointer">
            <span className="text-xs font-bold text-white">استخدام الوضع الآمن افتراضياً</span>
            <input
              type="checkbox"
              checked={settings.defaultProxyMode}
              onChange={(e) => onUpdateSettings({ ...settings, defaultProxyMode: e.target.checked })}
              className="w-4 h-4 accent-[#A8C7FA]"
            />
          </label>
        </div>
      </SheetBackdrop>
    );
  }

  return (
    <SheetBackdrop
      title="المساعدة والملاحظات"
      icon={<HelpCircle className="w-4 h-4" />}
      onClose={onClose}
    >
      <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
        <div className="p-3 rounded-xl bg-[#2A2B2F] space-y-1">
          <div className="font-bold text-white">التصفح المتخفي</div>
          <p className="text-slate-400">علامات التبويب المتخفية لا تحفظ الصفحات في السجل.</p>
        </div>
        <div className="p-3 rounded-xl bg-[#2A2B2F] space-y-1">
          <div className="font-bold text-white">وضع القراءة وموقع الكمبيوتر</div>
          <p className="text-slate-400">
            يمكنك تبديل عرض أي صفحة بين النسخة العادية ووضع القراءة المريح أو نسخة سطح المكتب من قائمة النقاط الثلاث.
          </p>
        </div>
        <div className="p-3 rounded-xl bg-[#2A2B2F] space-y-1">
          <div className="font-bold text-white">إنشاء اختصار سريع</div>
          <p className="text-slate-400">
            استخدم خيار «التثبيت وإنشاء اختصار» لإضافة الموقع الحالي مباشرةً إلى قائمة اختصارات تطبيقك.
          </p>
        </div>
      </div>
    </SheetBackdrop>
  );
};
