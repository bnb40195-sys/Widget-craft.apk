import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, ClipboardPaste, Edit3, FileUp } from 'lucide-react';
import { SideMenuTrigger } from '../components/SideNavDrawer';
import { WidgetPreviewCard } from '../components/WidgetPreviewCard';
import { useApp } from '../store/AppContext';
import { widgetFromJsonString } from '../types/models';

const SAMPLE_CYBER = JSON.stringify(
  {
    schemaVersion: 2,
    name: 'ساعة سايبر نيون المستوردة',
    tagline: 'تصميم نيون فائق الوضوح',
    type: 'digital_clock',
    theme: 'cyber_neon',
    size: 'MEDIUM_4x2',
    cornerRadiusDp: 24,
    showDate: true,
    showBattery: true,
    showSeconds: true,
  },
  null,
  2
);

const SAMPLE_PRAYER = JSON.stringify(
  {
    schemaVersion: 2,
    name: 'مواقيت الصلاة والتقويم',
    tagline: 'وهران - الجزائر',
    type: 'prayer_times',
    theme: 'royal_amber',
    size: 'LARGE_4x4',
    cornerRadiusDp: 26,
    cityName: 'وهران (Oran)',
  },
  null,
  2
);

export const WidgetImportScreen: React.FC = () => {
  const { navigateBack, navigateTo, importWidgetFromJson, showToast } = useApp();
  const [tab, setTab] = useState<'paste' | 'file'>('paste');
  const [jsonText, setJsonText] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const parsed = useMemo(() => {
    if (!jsonText.trim()) return null;
    return widgetFromJsonString(jsonText);
  }, [jsonText]);

  const handlePasteClipboard = async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) {
        setJsonText(txt);
        showToast('تم لصق النص من الحافظة 📋');
      }
    } catch {
      showToast('يرجى اللصق يدوياً داخل مربع النص');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setJsonText(String(reader.result || ''));
      showToast(`تمت قراءة الملف: ${file.name}`);
    };
    reader.readAsText(file);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-30 bg-[#090D16]/90 backdrop-blur-md border-b border-white/10">
        <div className="w-full px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-3">
          <SideMenuTrigger />
          <button
            type="button"
            onClick={navigateBack}
            className="p-2 rounded-xl hover:bg-white/10 text-white cursor-pointer"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-bold text-base text-white">استيراد ويدجت (JSON)</h1>
            <p className="text-[11px] text-slate-400">لصق الكود أو رفع ملف .json / .widget</p>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-5 space-y-5 pb-20">
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#11131A] p-1.5 border border-[#262938]">
          <button
            type="button"
            onClick={() => setTab('paste')}
            className={`py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
              tab === 'paste' ? 'bg-[#38BDF8] text-[#090D16]' : 'text-slate-300'
            }`}
          >
            لصق كود JSON
          </button>
          <button
            type="button"
            onClick={() => setTab('file')}
            className={`py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
              tab === 'file' ? 'bg-[#38BDF8] text-[#090D16]' : 'text-slate-300'
            }`}
          >
            استيراد من ملف
          </button>
        </div>

        {tab === 'paste' ? (
          <div className="space-y-3 rounded-2xl bg-[#11131A] border border-[#262938] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handlePasteClipboard}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 text-xs font-bold text-white cursor-pointer"
              >
                <ClipboardPaste className="w-4 h-4 text-[#38BDF8]" /> لصق من الحافظة
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setJsonText(SAMPLE_CYBER)}
                  className="px-3 py-1.5 rounded-xl bg-[#38BDF8]/15 text-[#38BDF8] text-xs font-bold cursor-pointer"
                >
                  نموذج سايبر
                </button>
                <button
                  type="button"
                  onClick={() => setJsonText(SAMPLE_PRAYER)}
                  className="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-300 text-xs font-bold cursor-pointer"
                >
                  نموذج صلاة
                </button>
              </div>
            </div>

            <textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              rows={9}
              dir="ltr"
              placeholder='{ "type": "digital_clock", "theme": "cyber_neon", ... }'
              className="w-full rounded-xl bg-[#090D16] border border-white/10 p-3 text-xs font-mono text-slate-100 focus:outline-none focus:border-[#38BDF8]"
            />
          </div>
        ) : (
          <div className="rounded-2xl bg-[#11131A] border border-dashed border-[#38BDF8]/50 p-8 text-center space-y-3">
            <FileUp className="w-10 h-10 text-[#38BDF8] mx-auto" />
            <p className="text-sm font-bold text-white">اختر ملف ويدجت (.json, .widget, .txt)</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.widget,.txt,application/json,text/plain"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-5 py-2.5 rounded-xl bg-[#38BDF8] text-[#090D16] font-bold text-xs cursor-pointer"
            >
              تحديد ملف من الجهاز
            </button>
          </div>
        )}

        {/* Validation & Live Preview */}
        {parsed && !parsed.ok && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 p-3 text-xs text-rose-300">
            تعذر قراءة الكود: {parsed.error}
          </div>
        )}

        {parsed && parsed.ok && (
          <div className="space-y-3 rounded-2xl bg-[#11131A] border border-emerald-500/40 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
              <CheckCircle2 className="w-4 h-4" />
              <span>تم التحقق من صحة التصميم — معاينة مباشرة:</span>
            </div>
            <WidgetPreviewCard config={parsed.value} isInteractive />
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const saved = importWidgetFromJson(jsonText);
                  if (saved) navigateTo({ name: 'AllWidgets' });
                }}
                className="py-2.5 rounded-xl bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" /> حفظ وإضافة للقائمة
              </button>
              <button
                type="button"
                onClick={() => navigateTo({ name: 'Editor', baseTemplate: parsed.value })}
                className="py-2.5 rounded-xl bg-blue-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-4 h-4" /> تعديل قبل الحفظ
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
