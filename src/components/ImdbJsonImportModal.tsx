import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileJson,
  Image as ImageIcon,
  Star,
  Upload,
  X,
} from 'lucide-react';
import {
  parseImdbEpisodeJson,
  type ParsedImdbJsonEpisode,
} from '../utils/imdbJsonImport';

export interface ImdbJsonApplyPayload {
  episodes: ParsedImdbJsonEpisode[];
  seasonNumbers: number[];
  ratedCount: number;
  unratedCount: number;
  animeTitle: string;
  mode: 'merge' | 'replace';
}

interface ImdbJsonImportModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  defaultAnimeTitle?: string;
  showAnimeTitleInput?: boolean;
  showMergeModeSelector?: boolean;
  onApply: (payload: ImdbJsonApplyPayload) => void;
  onClose: () => void;
}

const SAMPLE_SNIPPET = `[
  {
    "title": "S5.E1 ∙ The Battle Begins",
    "data": "Sat, Oct 3, 2026",
    "rating": 9.3,
    "image": "https://m.media-amazon.com/images/..."
  }
]`;

export const ImdbJsonImportModal: React.FC<ImdbJsonImportModalProps> = ({
  open,
  title = 'استيراد تقييمات IMDb يدوياً (ملف JSON)',
  subtitle = 'ارفع ملف JSON يحتوي على قائمة الحلقات والتقييمات والصور أو ألصق محتواه مباشرة.',
  defaultAnimeTitle = '',
  showAnimeTitleInput = false,
  showMergeModeSelector = false,
  onApply,
  onClose,
}) => {
  const [jsonText, setJsonText] = useState('');
  const [animeTitle, setAnimeTitle] = useState(defaultAnimeTitle);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [fileName, setFileName] = useState('');
  const [submitError, setSubmitError] = useState('');

  const parsedResult = useMemo(() => {
    if (!jsonText.trim()) return null;
    try {
      const raw = JSON.parse(jsonText);
      return parseImdbEpisodeJson(raw);
    } catch {
      return {
        ok: false as const,
        error: 'صيغة JSON غير صالحة. تأكد من الأقواس والفواصل.',
      };
    }
  }, [jsonText]);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileName(file.name);
    setSubmitError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setJsonText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    if (!jsonText.trim()) {
      setSubmitError('يرجى رفع ملف .json أو لصق بيانات الحلقات أولاً.');
      return;
    }
    if (!parsedResult || !parsedResult.ok) {
      setSubmitError(parsedResult?.error || 'تعذر قراءة ملف JSON.');
      return;
    }
    if (showAnimeTitleInput && !animeTitle.trim() && !defaultAnimeTitle.trim()) {
      setSubmitError('يرجى كتابة اسم الأنمي لتطبيقه على البطاقات.');
      return;
    }

    onApply({
      episodes: parsedResult.episodes,
      seasonNumbers: parsedResult.seasonNumbers,
      ratedCount: parsedResult.ratedCount,
      unratedCount: parsedResult.unratedCount,
      animeTitle: animeTitle.trim() || defaultAnimeTitle.trim(),
      mode,
    });
    setJsonText('');
    setFileName('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="imdb-json-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#181B22] border border-white/12 p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-4 border-b border-white/8 pb-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#D4AF37] shrink-0">
              <FileJson className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="imdb-json-modal-title"
                className="text-base sm:text-lg font-black text-white"
              >
                {title}
              </h2>
              <p className="text-xs text-[#CCCAC5] mt-0.5">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة استيراد IMDb JSON"
            className="p-2 rounded-lg text-[#CCCAC5] hover:text-white hover:bg-white/8 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {showAnimeTitleInput && (
            <div>
              <label className="block text-xs font-semibold text-[#CCCAC5] mb-1.5">
                اسم الأنمي (يظهر في العنوان والبطاقات)
              </label>
              <input
                type="text"
                value={animeTitle}
                onChange={(e) => setAnimeTitle(e.target.value)}
                placeholder="مثال: Black Clover أو Bleach: Thousand-Year Blood War"
                className="w-full rounded-xl bg-[#101318] border border-white/12 px-3.5 py-2 text-sm text-white focus:outline-none focus:border-[#E60066]"
              />
            </div>
          )}

          {showMergeModeSelector && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label
                className={`rounded-xl border p-3 text-xs cursor-pointer transition-colors ${
                  mode === 'merge'
                    ? 'bg-[#1E222B] border-[#D4AF37]'
                    : 'bg-[#101318] border-white/10'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-white">
                  <input
                    type="radio"
                    name="imdb-json-mode"
                    checked={mode === 'merge'}
                    onChange={() => setMode('merge')}
                    className="accent-[#D4AF37]"
                  />
                  <span>دمج وتحديث الحلقات الحالية</span>
                </div>
                <p className="text-[11px] text-[#CCCAC5] mt-1 pr-5">
                  يحدّث تقييم IMDb وصور الحلقات المطابقة ويضيف أي حلقات جديدة.
                </p>
              </label>

              <label
                className={`rounded-xl border p-3 text-xs cursor-pointer transition-colors ${
                  mode === 'replace'
                    ? 'bg-[#1E222B] border-[#E60066]'
                    : 'bg-[#101318] border-white/10'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-white">
                  <input
                    type="radio"
                    name="imdb-json-mode"
                    checked={mode === 'replace'}
                    onChange={() => setMode('replace')}
                    className="accent-[#E60066]"
                  />
                  <span>استبدال قائمة الحلقات بالملف</span>
                </div>
                <p className="text-[11px] text-[#CCCAC5] mt-1 pr-5">
                  يستبدل حلقات الأنمي الحالية بحلقات الملف (مثالي لموسم محدد مثل S5).
                </p>
              </label>
            </div>
          )}

          {/* File Upload + Paste Header */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-[#CCCAC5]">
              الصيغة المدعومة:{' '}
              <code dir="ltr" className="text-[#D4AF37]">
                title, data/date, rating, image
              </code>
              {fileName && (
                <span className="mr-2 text-emerald-400 font-semibold">
                  ({fileName})
                </span>
              )}
            </div>
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#e4c14e] text-xs font-extrabold text-[#101318] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>اختيار ملف .json</span>
              <input
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          <textarea
            dir="ltr"
            rows={6}
            value={jsonText}
            onChange={(e) => {
              setJsonText(e.target.value);
              setSubmitError('');
            }}
            placeholder={SAMPLE_SNIPPET}
            className="w-full rounded-xl bg-[#101318] border border-white/12 p-3 text-xs text-white font-mono focus:outline-none focus:border-[#D4AF37]"
          />

          {/* Live Validation / Preview */}
          {parsedResult && !parsedResult.ok && (
            <div
              role="alert"
              className="rounded-xl bg-[#E60066]/10 border border-[#E60066]/35 px-3.5 py-2.5 text-xs text-[#FF1A75] flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{parsedResult.error}</span>
            </div>
          )}

          {parsedResult && parsedResult.ok && (
            <div className="rounded-xl bg-[#101318] border border-emerald-500/30 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-emerald-400 font-bold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    تمت قراءة {parsedResult.episodes.length} حلقة بنجاح
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#CCCAC5]">
                  <span>
                    بتقييم:{' '}
                    <strong className="text-[#D4AF37] tabular-nums">
                      {parsedResult.ratedCount}
                    </strong>
                  </span>
                  <span>
                    بدون تقييم:{' '}
                    <strong className="text-white tabular-nums">
                      {parsedResult.unratedCount}
                    </strong>
                  </span>
                  <span>
                    المواسم:{' '}
                    <strong className="text-white tabular-nums" dir="ltr">
                      {parsedResult.seasonNumbers.map((s) => `S${s}`).join(', ')}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="max-h-52 overflow-y-auto rounded-lg border border-white/8 divide-y divide-white/6">
                {parsedResult.episodes.map((ep, idx) => (
                  <div
                    key={`${ep.seasonNumber}-${ep.episodeNumber}-${idx}`}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-xs bg-[#181B22]/70"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {ep.imageUrl ? (
                        <img
                          src={ep.imageUrl}
                          alt={ep.episodeTitle}
                          referrerPolicy="no-referrer"
                          className="w-11 h-7 rounded object-cover border border-white/10 shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-7 rounded bg-[#101318] border border-white/10 flex items-center justify-center shrink-0 text-[#CCCAC5]/50">
                          <ImageIcon className="w-3.5 h-3.5" />
                        </div>
                      )}
                      <span
                        dir="ltr"
                        className="px-1.5 py-0.5 rounded bg-[#101318] border border-white/10 text-[11px] font-bold text-[#D4AF37] tabular-nums shrink-0"
                      >
                        S{ep.seasonNumber}.E{ep.episodeNumber}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">
                          {ep.episodeTitle}
                        </div>
                        {ep.airDate && (
                          <div className="text-[10px] text-[#CCCAC5]" dir="ltr">
                            {ep.airDate}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 tabular-nums">
                      <Star className="w-3.5 h-3.5 text-[#D4AF37] fill-[#D4AF37]" />
                      <span
                        className={`font-black ${
                          ep.rating !== null ? 'text-white' : 'text-[#CCCAC5]/60'
                        }`}
                      >
                        {ep.rating !== null ? ep.rating.toFixed(1) : '—'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {submitError && (
            <p role="alert" className="text-xs font-semibold text-[#FF1A75]">
              {submitError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/8">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#1E222B] hover:bg-white/10 text-xs font-semibold text-[#CCCAC5] hover:text-white cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={!parsedResult || !parsedResult.ok}
              className="px-5 py-2 rounded-xl bg-[#E60066] hover:bg-[#FF1A75] text-xs font-bold text-white cursor-pointer disabled:opacity-45"
            >
              تطبيق تقييمات IMDb
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
