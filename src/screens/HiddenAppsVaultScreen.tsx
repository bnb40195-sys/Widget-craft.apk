import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Delete,
  Eye,
  FileText,
  Image as ImageIcon,
  KeyRound,
  LayoutGrid,
  Lock,
  LockOpen,
  Play,
  Plus,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { OfflineStatusBadge } from '../components/CommonComponents';
import { ShortcutStyledCircleAvatar } from '../components/ShortcutIcon';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import { POPULAR_APP_PRESETS } from '../data/offlineData';
import { useApp } from '../store/AppContext';
import { VaultMediaItem } from '../types/models';
import { getBlobFromDb, getBlobObjectUrl } from '../utils/indexedDbStorage';
import { formatBytesCompact, formatNumerals } from '../utils/numeralFormatter';

type VaultTab = 'APPS' | 'FILES' | 'PHOTOS' | 'VIDEOS';

export const HiddenAppsVaultScreen: React.FC = () => {
  const {
    vaultPin,
    setVaultPin,
    vaultItems,
    importVaultFile,
    deleteVaultItem,
    shortcuts,
    addShortcut,
    toggleHideShortcut,
    launchAppShortcut,
    useArabicNumerals,
    appLanguage,
    navigateBack,
    navigateTo,
    showToast,
  } = useApp();

  const isEn = appLanguage === 'en';
  const [enteredPin, setEnteredPin] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [pinError, setPinError] = useState(false);
  const [activeTab, setActiveTab] = useState<VaultTab>('APPS');
  const [showChangePinModal, setShowChangePinModal] = useState(false);
  const [newPinInput, setNewPinInput] = useState('');
  const [showAddAppModal, setShowAddAppModal] = useState(false);

  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [previewPhoto, setPreviewPhoto] = useState<{ title: string; url: string } | null>(null);
  const [previewFile, setPreviewFile] = useState<{ title: string; content: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hiddenShortcuts = shortcuts.filter((s) => s.isHidden);
  const visibleShortcuts = shortcuts.filter((s) => !s.isHidden);
  const vaultFiles = vaultItems.filter((i) => i.type === 'FILE');
  const vaultPhotos = vaultItems.filter((i) => i.type === 'PHOTO');
  const vaultVideos = vaultItems.filter((i) => i.type === 'VIDEO');

  useEffect(() => {
    if (!isUnlocked) return;
    let cancelled = false;
    (async () => {
      const next: Record<string, string> = {};
      for (const p of vaultPhotos) {
        const u = await getBlobObjectUrl(p.blobKey);
        if (u && !cancelled) next[p.id] = u;
      }
      if (!cancelled) setPhotoUrls(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [isUnlocked, vaultItems]);

  const handleKeyPress = (key: string) => {
    if (key === 'C') {
      setEnteredPin('');
      setPinError(false);
      return;
    }
    if (key === 'DEL') {
      setEnteredPin((p) => p.slice(0, -1));
      setPinError(false);
      return;
    }
    if (enteredPin.length < 4) {
      const next = enteredPin + key;
      setEnteredPin(next);
      if (next.length === 4) {
        if (next === vaultPin) {
          setIsUnlocked(true);
          setPinError(false);
        } else {
          setPinError(true);
        }
      }
    }
  };

  const handleUploadForActiveTab = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const type = activeTab === 'PHOTOS' ? 'PHOTO' : activeTab === 'VIDEOS' ? 'VIDEO' : 'FILE';
    await importVaultFile(file, type);
    e.target.value = '';
  };

  const openVaultItem = async (item: VaultMediaItem) => {
    if (item.type === 'VIDEO') {
      const url = await getBlobObjectUrl(item.blobKey);
      if (!url) {
        showToast('تعذر فتح الفيديو من التخزين الداخلي');
        return;
      }
      navigateTo({ name: 'VideoPlayer', videoUri: url, videoTitle: item.title });
      return;
    }
    if (item.type === 'PHOTO') {
      const url = photoUrls[item.id] || (await getBlobObjectUrl(item.blobKey));
      if (!url) {
        showToast('تعذر تحميل الصورة');
        return;
      }
      setPreviewPhoto({ title: item.title, url });
      return;
    }
    const blob = await getBlobFromDb(item.blobKey);
    if (!blob) {
      showToast('الملف غير موجود داخل التخزين المحمي');
      return;
    }
    const lower = item.title.toLowerCase();
    const isText =
      item.mimeType.startsWith('text/') || /\.(txt|json|html|xml|csv|md)$/.test(lower);
    const content = isText
      ? (await blob.text()).slice(0, 8000)
      : `الاسم: ${item.title}\nالنوع: ${item.mimeType}\nالحجم: ${formatBytesCompact(item.sizeBytes, useArabicNumerals)}\nمحفوظ بأمان داخل الخزنة السرية.`;
    setPreviewFile({ title: item.title, content });
  };

  const tabUploadAccept =
    activeTab === 'PHOTOS' ? 'image/*' : activeTab === 'VIDEOS' ? 'video/*' : '*/*';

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
              <h1 className="font-bold text-base sm:text-lg text-white truncate">الخزنة السرية</h1>
              <p className={`text-[11px] truncate ${isUnlocked ? 'text-emerald-400' : 'text-rose-400'}`}>
                {isUnlocked ? 'تطبيقات، ملفات، صور وفيديوهات محمية' : 'الخزنة مغلقة برمز PIN'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isUnlocked ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setNewPinInput('');
                    setShowChangePinModal(true);
                  }}
                  className="p-2 rounded-xl bg-[#1E202B] text-[#38BDF8] hover:bg-white/10 cursor-pointer"
                  title="تغيير رمز PIN"
                >
                  <KeyRound className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsUnlocked(false);
                    setEnteredPin('');
                  }}
                  className="p-2 rounded-xl bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 cursor-pointer"
                  title="قفل الخزنة"
                >
                  <Lock className="w-4 h-4" />
                </button>
              </>
            ) : (
              <OfflineStatusBadge />
            )}
          </div>
        </div>
      </header>

      {!isUnlocked ? (
        <main className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 rounded-full bg-rose-500/15 border-2 border-rose-500 text-rose-400 flex items-center justify-center mb-4">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="font-bold text-lg text-white">أدخل رمز PIN السري للخزنة</h2>
          <p className="text-xs text-slate-400 mt-1">
            الرمز الافتراضي هو {formatNumerals('1234', useArabicNumerals)}
          </p>

          <div className="flex items-center gap-3.5 my-5">
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={`w-4 h-4 rounded-full border transition ${
                  enteredPin.length > idx
                    ? 'bg-[#38BDF8] border-[#38BDF8]'
                    : pinError
                      ? 'bg-[#1E202B] border-rose-500'
                      : 'bg-[#1E202B] border-[#262938]'
                }`}
              />
            ))}
          </div>

          {pinError && (
            <p className="text-xs font-bold text-rose-400 mb-4">الرمز غير صحيح، حاول مرة أخرى</p>
          )}

          <div className="grid grid-cols-3 gap-3 w-64" dir="ltr">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'DEL'].map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => handleKeyPress(k)}
                className="h-16 w-16 mx-auto rounded-full bg-[#11131A] border border-[#262938] hover:border-[#38BDF8] text-white font-bold text-lg flex items-center justify-center active:scale-95 transition cursor-pointer"
              >
                {k === 'DEL' ? <Delete className="w-5 h-5 text-slate-300" /> : formatNumerals(k, useArabicNumerals)}
              </button>
            ))}
          </div>
        </main>
      ) : (
        <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-4 space-y-4 pb-20">
          {/* Status Header */}
          <div className="rounded-2xl bg-[#11131A]/95 border border-emerald-500/40 p-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
              <LockOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-sm text-white">الخزنة مفتوحة ومحمية برمز PIN</div>
              <div className="text-[11px] text-emerald-300">
                {formatNumerals(
                  `${hiddenShortcuts.length} تطبيق • ${vaultFiles.length} ملف • ${vaultPhotos.length} صورة • ${vaultVideos.length} فيديو`,
                  useArabicNumerals
                )}
              </div>
            </div>
          </div>

          {/* 4 Category Tabs */}
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                { id: 'APPS' as VaultTab, label: `تطبيقات (${formatNumerals(hiddenShortcuts.length, useArabicNumerals)})`, Icon: LayoutGrid },
                { id: 'FILES' as VaultTab, label: `ملفات (${formatNumerals(vaultFiles.length, useArabicNumerals)})`, Icon: FileText },
                { id: 'PHOTOS' as VaultTab, label: `صور (${formatNumerals(vaultPhotos.length, useArabicNumerals)})`, Icon: ImageIcon },
                { id: 'VIDEOS' as VaultTab, label: `فيديوهات (${formatNumerals(vaultVideos.length, useArabicNumerals)})`, Icon: Video },
              ]
            ).map(({ id, label, Icon }) => {
              const selected = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`py-2.5 px-2 rounded-xl border flex flex-col items-center gap-1 text-[11px] font-bold transition cursor-pointer ${
                    selected
                      ? 'bg-[#38BDF8]/20 border-[#38BDF8] text-[#38BDF8]'
                      : 'bg-[#11131A] border-[#262938] text-slate-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="truncate max-w-full">{label}</span>
                </button>
              );
            })}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept={tabUploadAccept}
            className="hidden"
            onChange={handleUploadForActiveTab}
          />

          <button
            type="button"
            onClick={() => {
              if (activeTab === 'APPS') setShowAddAppModal(true);
              else fileInputRef.current?.click();
            }}
            className="w-full py-3 rounded-xl bg-[#38BDF8] text-[#090D16] font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>
              {activeTab === 'APPS'
                ? 'إضافة تطبيق إلى الخزنة'
                : activeTab === 'FILES'
                  ? 'إضافة ملف إلى الخزنة'
                  : activeTab === 'PHOTOS'
                    ? 'إضافة صورة إلى الخزنة'
                    : 'إضافة فيديو إلى الخزنة'}
            </span>
          </button>

          {/* Tab Content */}
          {activeTab === 'APPS' ? (
            hiddenShortcuts.length === 0 ? (
              <div className="rounded-2xl bg-[#11131A] border border-[#262938] p-8 text-center space-y-1.5">
                <div className="font-bold text-sm text-white">لا توجد تطبيقات مخفية حالياً</div>
                <p className="text-xs text-slate-400">
                  اضغط على &quot;إضافة تطبيق إلى الخزنة&quot; لإخفاء وحماية أي تطبيق برمز PIN.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {hiddenShortcuts.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-2xl bg-[#11131A] border border-[#262938] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ShortcutStyledCircleAvatar
                        iconColor={s.iconColor}
                        iconSymbol={s.iconSymbol}
                        iconStyle={s.iconStyle}
                        iconShape={s.iconShape}
                        customIconUri={s.customIconUri}
                        shortcutName={s.customLabel || s.name}
                        packageName={s.packageName}
                        externalUrl={s.externalUrl}
                        size={44}
                        isDualApp={s.isDualApp}
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-white truncate">{s.customLabel || s.name}</div>
                        <div className="text-[11px] text-rose-400">مخفي ومحمي داخل الخزنة</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => launchAppShortcut(s)}
                        className="px-3 py-1.5 rounded-xl bg-[#38BDF8] text-[#090D16] font-bold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>فتح</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleHideShortcut(s.id)}
                        className="p-2 rounded-xl bg-white/5 text-[#38BDF8] hover:bg-white/10 cursor-pointer"
                        title="إظهار"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            (() => {
              const items =
                activeTab === 'FILES' ? vaultFiles : activeTab === 'PHOTOS' ? vaultPhotos : vaultVideos;
              if (items.length === 0) {
                return (
                  <div className="rounded-2xl bg-[#11131A] border border-[#262938] p-8 text-center space-y-1.5">
                    <div className="font-bold text-sm text-white">لا توجد عناصر محفوظة في هذا القسم</div>
                    <p className="text-xs text-slate-400">
                      استخدم زر الإضافة بالأعلى لحفظ الملفات داخل التخزين المحمي.
                    </p>
                  </div>
                );
              }
              return (
                <div className="space-y-2.5">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => openVaultItem(item)}
                      className="rounded-2xl bg-[#11131A] border border-[#262938] hover:border-[#38BDF8]/40 p-3 flex items-center justify-between gap-3 cursor-pointer transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {item.type === 'PHOTO' && photoUrls[item.id] ? (
                          <img
                            src={photoUrls[item.id]}
                            alt={item.title}
                            className="w-12 h-12 rounded-xl object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-[#38BDF8]/15 text-[#38BDF8] flex items-center justify-center shrink-0">
                            {item.type === 'VIDEO' ? <Video className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-xs sm:text-sm text-white truncate">{item.title}</div>
                          <div className="text-[11px] text-slate-400">
                            {formatBytesCompact(item.sizeBytes, useArabicNumerals)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => openVaultItem(item)}
                          className="p-2 rounded-xl bg-white/5 text-[#38BDF8] cursor-pointer"
                        >
                          {item.type === 'VIDEO' ? <Play className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteVaultItem(item)}
                          className="p-2 rounded-xl bg-rose-500/15 text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()
          )}
        </main>
      )}

      {/* Add App to Vault Modal */}
      {showAddAppModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setShowAddAppModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#11131A] border border-white/10 p-5 space-y-3 max-h-[80vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-white">اختر تطبيقاً لإخفائه في الخزنة</h3>
              <button type="button" onClick={() => setShowAddAppModal(false)} className="text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto space-y-2 flex-1">
              {[...visibleShortcuts, ...POPULAR_APP_PRESETS.filter((p) => !shortcuts.some((s) => s.name === p.name && s.isHidden))].map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => {
                    const exists = shortcuts.some((s) => s.id === app.id);
                    if (exists) toggleHideShortcut(app.id);
                    else addShortcut({ ...app, id: crypto.randomUUID(), isHidden: true, isActive: false });
                    setShowAddAppModal(false);
                    showToast(`تم نقل "${app.customLabel || app.name}" إلى الخزنة 🔒`);
                  }}
                  className="w-full p-2.5 rounded-xl bg-[#1E202B] hover:bg-white/10 flex items-center gap-3 text-start cursor-pointer"
                >
                  <ShortcutStyledCircleAvatar
                    iconColor={app.iconColor}
                    iconSymbol={app.iconSymbol}
                    iconStyle={app.iconStyle}
                    iconShape={app.iconShape}
                    customIconUri={app.customIconUri}
                    shortcutName={app.customLabel || app.name}
                    packageName={app.packageName}
                    externalUrl={app.externalUrl}
                    size={36}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-white truncate">{app.customLabel || app.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{app.packageName || app.externalUrl}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Change PIN Modal */}
      {showChangePinModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setShowChangePinModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#11131A] border border-white/10 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-bold text-base text-white">تغيير رمز PIN للخزنة</h3>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={newPinInput}
              onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder={formatNumerals('الرمز الجديد (4 أرقام)', useArabicNumerals)}
              className="w-full rounded-xl bg-[#090D16] border border-white/15 px-3.5 py-2.5 text-center tracking-widest text-lg font-bold text-white focus:outline-none focus:border-[#38BDF8]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowChangePinModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={newPinInput.length !== 4}
                onClick={() => {
                  setVaultPin(newPinInput);
                  setShowChangePinModal(false);
                }}
                className="px-4 py-2 rounded-xl bg-[#38BDF8] text-[#090D16] text-xs font-black disabled:opacity-40 cursor-pointer"
              >
                حفظ الرمز الجديد
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Preview Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[#11131A] border border-white/10 p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-white truncate">{previewPhoto.title}</h3>
              <button type="button" onClick={() => setPreviewPhoto(null)} className="text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <img src={previewPhoto.url} alt={previewPhoto.title} className="w-full max-h-96 object-contain rounded-xl bg-black" />
          </div>
        </div>
      )}

      {/* File Preview Modal */}
      {previewFile && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewFile(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-[#11131A] border border-white/10 p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-white truncate">{previewFile.title}</h3>
              <button type="button" onClick={() => setPreviewFile(null)} className="text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <pre className="max-h-72 overflow-y-auto rounded-xl bg-[#090D16] border border-white/10 p-3 text-xs text-slate-200 whitespace-pre-wrap">
              {previewFile.content}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
