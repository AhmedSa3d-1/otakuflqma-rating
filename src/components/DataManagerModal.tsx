import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, Copy, Download, FileJson, Upload, X } from 'lucide-react';
import type { DesignProject } from '../types/studio';
import {
  convertImdbJsonToDesignEntries,
  isImdbEpisodeJsonCandidate,
  parseImdbEpisodeJson,
} from '../utils/imdbJsonImport';
import { validateProjectJson } from '../utils/studioLogic';

interface DataManagerModalProps {
  open: boolean;
  project: DesignProject;
  onImportProjectData: (imported: Partial<DesignProject>) => void;
  onClose: () => void;
}

export const DataManagerModal: React.FC<DataManagerModalProps> = ({
  open,
  project,
  onImportProjectData,
  onClose,
}) => {
  const [jsonInput, setJsonInput] = useState('');
  const [imdbAnimeTitle, setImdbAnimeTitle] = useState(
    project.header.animeName || ''
  );
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const detectedImdbInfo = useMemo(() => {
    if (!jsonInput.trim()) return null;
    try {
      const parsed = JSON.parse(jsonInput);
      if (!isImdbEpisodeJsonCandidate(parsed)) return null;
      return parseImdbEpisodeJson(parsed);
    } catch {
      return null;
    }
  }, [jsonInput]);

  if (!open) return null;

  const exportPayload = JSON.stringify(
    {
      name: project.name,
      category: project.category,
      width: project.width,
      height: project.height,
      header: project.header,
      entries: project.entries,
    },
    null,
    2
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportPayload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setErrorMsg('تعذر النسخ إلى الحافظة.');
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([exportPayload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name || 'otakuflqma-data'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!jsonInput.trim()) {
      setErrorMsg('يرجى لصق بيانات JSON أو رفع ملف أولاً.');
      return;
    }
    try {
      const parsed = JSON.parse(jsonInput);
      if (isImdbEpisodeJsonCandidate(parsed)) {
        const res = parseImdbEpisodeJson(parsed);
        if (!res.ok) {
          setErrorMsg(res.error);
          return;
        }
        const animeName =
          imdbAnimeTitle.trim() || project.header.animeName || 'أنمي';
        const entries = convertImdbJsonToDesignEntries(res.episodes, {
          animeTitleAr: animeName,
          fallbackImageUrl: project.characterImage.url,
        });
        const seasonLabel =
          res.seasonNumbers.length === 1
            ? `الموسم ${res.seasonNumbers[0]}`
            : project.header.seasonNumber;
        onImportProjectData({
          selectedProvider: 'imdb',
          header: {
            ...project.header,
            animeName,
            seasonNumber: seasonLabel,
            ratingSource: 'IMDb',
            episodeNumber: `${entries.length} حلقة`,
            customSubtitle: `تقييمات IMDb اليدوية · ${animeName}`,
          },
          entries,
        });
        setJsonInput('');
        onClose();
        return;
      }

      const validation = validateProjectJson(parsed);
      if (!validation.ok) {
        setErrorMsg(validation.error);
        return;
      }
      onImportProjectData(validation.data);
      setJsonInput('');
      onClose();
    } catch {
      setErrorMsg('صيغة JSON غير صالحة. تأكد من الأقواس والفواصل.');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setJsonInput(reader.result);
        setErrorMsg('');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="json-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#181B22] border border-white/12 p-6 space-y-6">
        <div className="flex items-center justify-between gap-4 border-b border-white/8 pb-4">
          <div className="flex items-center gap-3">
            <FileJson className="w-5 h-5 text-[#D4AF37]" />
            <h2 id="json-modal-title" className="text-lg font-bold text-white">
              إدارة بيانات المشروع (JSON)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة البيانات"
            className="p-2 rounded-lg text-[#CCCAC5] hover:text-white hover:bg-white/8 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Export Section */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">تصدير بيانات التصميم الحالي</h3>
              <p className="text-xs text-[#CCCAC5]">
                يحفظ جميع الحلقات والأنميات ومصادر التقييم بصيغة منظمة قابلة لإعادة الاستخدام.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E222B] hover:bg-white/10 text-xs font-semibold text-white border border-white/10 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>نسخ JSON</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#e4c14e] text-xs font-bold text-[#101318] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تنزيل ملف .json</span>
              </button>
            </div>
          </div>

          <pre
            dir="ltr"
            className="max-h-48 overflow-auto rounded-xl bg-[#101318] border border-white/8 p-3.5 text-xs text-[#CCCAC5] font-mono leading-relaxed"
          >
            {exportPayload}
          </pre>
        </section>

        {/* Import Section */}
        <form onSubmit={handleImportSubmit} className="space-y-3 border-t border-white/8 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">
                استيراد بيانات JSON (مشروع أو قائمة حلقات IMDb)
              </h3>
              <p className="text-xs text-[#CCCAC5]">
                ألصق كائن <code className="text-[#FF1A75]">entries</code> أو مصفوفة حلقات IMDb بصيغة{' '}
                <code dir="ltr" className="text-[#D4AF37]">
                  title, data, rating, image
                </code>{' '}
                أو ارفع ملفاً.
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E222B] hover:bg-white/10 text-xs font-semibold text-white border border-white/10 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>رفع ملف JSON</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          <textarea
            dir="ltr"
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            rows={6}
            placeholder='[ { "title": "S5.E1 ∙ The Battle Begins", "data": "Sat, Oct 3, 2026", "rating": 9.3, "image": "https://..." } ]'
            className="w-full rounded-xl bg-[#101318] border border-white/12 p-3 text-xs text-white font-mono focus:outline-none focus:border-[#E60066]"
          />

          {detectedImdbInfo && detectedImdbInfo.ok && (
            <div className="rounded-xl bg-[#101318] border border-[#D4AF37]/40 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-[#D4AF37] font-bold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    تم التعرف على ملف حلقات IMDb ({detectedImdbInfo.episodes.length} حلقة ·{' '}
                    {detectedImdbInfo.ratedCount} بتقييم)
                  </span>
                </div>
                <span className="text-[11px] text-[#CCCAC5]" dir="ltr">
                  {detectedImdbInfo.seasonNumbers.map((s) => `S${s}`).join(', ')}
                </span>
              </div>
              <div>
                <label className="block text-[11px] text-[#CCCAC5] mb-1">
                  اسم الأنمي للبطاقات:
                </label>
                <input
                  type="text"
                  value={imdbAnimeTitle}
                  onChange={(e) => setImdbAnimeTitle(e.target.value)}
                  placeholder="مثال: Black Clover"
                  className="w-full rounded-lg bg-[#181B22] border border-white/12 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <p role="alert" className="text-xs font-semibold text-[#FF1A75]">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-[#CCCAC5] bg-[#1E222B] hover:bg-white/10 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-bold text-white bg-[#E60066] hover:bg-[#FF1A75] cursor-pointer"
            >
              تطبيق البيانات المستوردة
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
