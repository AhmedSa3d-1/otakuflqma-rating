import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  DownloadCloud,
  FileJson,
  FileUp,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  ImdbDatasetStatus,
  NormalizedAnimeRecord,
  ProviderConfigState,
  ProviderId,
} from '../types/anime';
import {
  clearImdbLocalDataset,
  fetchImdbDatasetStatus,
  startOfficialImdbDatasetImport,
  testProviderConnection,
  uploadImdbDatasetFile,
} from '../utils/animeProviders';
import { createAnimeRecordFromImdbJson } from '../utils/imdbJsonImport';
import {
  ImdbJsonImportModal,
  type ImdbJsonApplyPayload,
} from './ImdbJsonImportModal';

interface DataSourcesViewProps {
  providerStates: ProviderConfigState[];
  enabledProviders: Record<ProviderId, boolean>;
  onToggleProvider: (providerId: ProviderId, enabled: boolean) => void;
  onRefreshStatus: () => Promise<void>;
  onImportImdbJsonAnime?: (record: NormalizedAnimeRecord) => void;
}

const STATUS_BADGE: Record<
  ProviderConfigState['status'],
  { label: string; className: string }
> = {
  connected: { label: 'متصل وجاهز', className: 'text-emerald-400' },
  available: { label: 'متاح مجاناً', className: 'text-emerald-400' },
  not_imported: { label: 'غير مستورد محلياً', className: 'text-amber-400' },
  unavailable: { label: 'Beta/Unavailable', className: 'text-amber-400' },
  disabled: { label: 'معطّل من الإعدادات', className: 'text-[#CCCAC5]/60' },
  error: { label: 'تعذر الاتصال', className: 'text-[#FF1A75]' },
};

export const DataSourcesView: React.FC<DataSourcesViewProps> = ({
  providerStates,
  enabledProviders,
  onToggleProvider,
  onRefreshStatus,
  onImportImdbJsonAnime,
}) => {
  const [testingId, setTestingId] = useState<ProviderId | null>(null);
  const [testMessages, setTestMessages] = useState<
    Record<string, { ok: boolean; message: string; statusLabel?: string }>
  >({});

  const imdbState = providerStates.find((p) => p.id === 'imdb');
  const [imdbStatus, setImdbStatus] = useState<ImdbDatasetStatus | null>(
    imdbState?.imdbDataset ?? null
  );
  const [imdbBusyKind, setImdbBusyKind] = useState<string | null>(null);
  const [imdbJsonModalOpen, setImdbJsonModalOpen] = useState(false);
  const [imdbFeedback, setImdbFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (imdbState?.imdbDataset) {
      setImdbStatus(imdbState.imdbDataset);
    }
  }, [imdbState]);

  useEffect(() => {
    if (!imdbStatus?.importing) return;
    const timer = setInterval(async () => {
      try {
        const next = await fetchImdbDatasetStatus();
        setImdbStatus(next);
        if (!next.importing) {
          await onRefreshStatus();
        }
      } catch {
        // ignore transient polling errors
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [imdbStatus?.importing, onRefreshStatus]);

  const handleTest = async (id: ProviderId) => {
    setTestingId(id);
    try {
      const res = await testProviderConnection(id);
      setTestMessages((prev) => ({ ...prev, [id]: res }));
      await onRefreshStatus();
    } catch {
      setTestMessages((prev) => ({
        ...prev,
        [id]: { ok: false, message: 'تعذر الوصول إلى خادم الاستوديو.' },
      }));
    } finally {
      setTestingId(null);
    }
  };

  const handleUploadImdbFile = async (
    kind: 'basics' | 'episodes' | 'ratings',
    file: File | undefined
  ) => {
    if (!file) return;
    setImdbBusyKind(kind);
    setImdbFeedback(null);
    try {
      const status = await uploadImdbDatasetFile(kind, file);
      setImdbStatus(status);
      await onRefreshStatus();
      setImdbFeedback({
        ok: true,
        message: `تم استيراد ${file.name} وتحديث الفهرس المحلي بنجاح.`,
      });
    } catch (err: unknown) {
      setImdbFeedback({
        ok: false,
        message:
          err instanceof Error ? err.message : 'فشل استيراد ملف IMDb المحلي.',
      });
    } finally {
      setImdbBusyKind(null);
    }
  };

  const handleStartOfficialImdbImport = async () => {
    setImdbBusyKind('official');
    setImdbFeedback(null);
    try {
      const status = await startOfficialImdbDatasetImport([
        'basics',
        'episodes',
        'ratings',
      ]);
      setImdbStatus(status);
      setImdbFeedback({
        ok: true,
        message:
          'بدأ تنزيل وفهرسة ملفات datasets.imdbws.com الرسمية في الخلفية.',
      });
    } catch (err: unknown) {
      setImdbFeedback({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'تعذر بدء التنزيل من datasets.imdbws.com.',
      });
    } finally {
      setImdbBusyKind(null);
    }
  };

  const handleClearImdb = async () => {
    setImdbBusyKind('clear');
    setImdbFeedback(null);
    try {
      const status = await clearImdbLocalDataset();
      setImdbStatus(status);
      await onRefreshStatus();
      setImdbFeedback({
        ok: true,
        message: 'تم مسح فهرس IMDb المحلي.',
      });
    } catch {
      setImdbFeedback({
        ok: false,
        message: 'تعذر مسح فهرس IMDb المحلي.',
      });
    } finally {
      setImdbBusyKind(null);
    }
  };

  return (
    <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            إدارة مصادر البيانات المجانية 100%
          </h1>
          <p className="text-sm text-[#CCCAC5] mt-1">
            يعمل الاستوديو بالكامل بدون أي مفاتيح API مدفوعة أو تسجيل حسابات: AniList الرسمي، Tenrai المجاني (Beta)، وفهرس IMDb المحلي غير التجاري، بالإضافة إلى التقييم اليدوي.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onRefreshStatus()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#181B22] hover:bg-[#1E222B] border border-white/10 text-xs font-bold text-white cursor-pointer shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>تحديث الحالة</span>
        </button>
      </section>

      {/* Free & Attribution Notice */}
      <section className="rounded-2xl bg-[#181B22] border border-[#D4AF37]/30 p-4 text-xs text-[#CCCAC5] leading-relaxed flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
        <div>
          <div className="font-bold text-white mb-1">
            مصادر مجانية ومستقلة دون خلط صامت
          </div>
          <p>
            يعمل <strong className="text-white">AniList</strong> مباشرة كمصدر رئيسي مجاني. ويوفر{' '}
            <strong className="text-white">Tenrai (Beta)</strong> بيانات MyAnimeList بدون مفتاح أو Client ID مع معالجة مرنة لانقطاع الخدمة التجريبية. أما{' '}
            <strong className="text-white">IMDb</strong> فيعتمد حصراً على مجموعات البيانات الرسمية غير التجارية (<code dir="ltr" className="text-[#D4AF37]">datasets.imdbws.com</code>) عبر فهرس محلي اختياري دون كشط صفحات الويب.
          </p>
        </div>
      </section>

      {/* Provider Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {providerStates.map((pv) => {
          const isTesting = testingId === pv.id;
          const msg = testMessages[pv.id];
          const enabled = enabledProviders[pv.id] ?? pv.enabled;
          const badge = STATUS_BADGE[pv.status] ?? STATUS_BADGE.available;

          return (
            <article
              key={pv.id}
              className={`rounded-2xl bg-[#181B22] border border-white/8 p-5 flex flex-col justify-between gap-4 ${
                pv.id === 'imdb' ? 'md:col-span-2' : ''
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Database className="w-4 h-4 text-[#D4AF37]" />
                      <h2 className="text-base font-bold text-white">
                        {pv.nameAr}
                      </h2>
                    </div>
                    <div className="text-xs text-[#CCCAC5] mt-0.5" dir="ltr">
                      {pv.nameEn}
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-white cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) =>
                        onToggleProvider(pv.id, e.target.checked)
                      }
                      className="accent-[#E60066]"
                    />
                    <span>{enabled ? 'مفعّل' : 'معطّل'}</span>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs bg-[#101318] rounded-xl p-3 border border-white/6">
                  <div>
                    <span className="text-[#CCCAC5] block text-[11px]">
                      الحالة الفعلية:
                    </span>
                    <span
                      dir={pv.status === 'unavailable' ? 'ltr' : undefined}
                      className={`font-bold ${badge.className}`}
                    >
                      {pv.status === 'unavailable'
                        ? pv.statusLabel || 'Beta/Unavailable'
                        : badge.label}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#CCCAC5] block text-[11px]">
                      طبيعة الاتصال:
                    </span>
                    <span className="text-white font-medium">
                      {pv.rateLimitNote}
                    </span>
                  </div>
                </div>

                {pv.lastError && (
                  <p className="text-xs text-amber-300/90 leading-relaxed">
                    {pv.lastError}
                  </p>
                )}

                {msg && (
                  <div
                    role="status"
                    className={`rounded-xl px-3 py-2 text-xs flex items-center justify-between gap-2 ${
                      msg.ok
                        ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-500/10 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{msg.message}</span>
                    </div>
                    {!msg.ok && msg.statusLabel && (
                      <span
                        dir="ltr"
                        className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/30 text-[10px] font-bold text-amber-200 shrink-0"
                      >
                        {msg.statusLabel}
                      </span>
                    )}
                  </div>
                )}

                {/* IMDb Local Dataset Importer Panel */}
                {pv.id === 'imdb' && (
                  <div className="rounded-xl bg-[#101318] border border-white/10 p-4 space-y-4 mt-2">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-[#D4AF37]">
                          مستورد مجموعة بيانات IMDb المحلية (اختياري)
                        </h3>
                        <p className="text-xs text-[#CCCAC5] mt-0.5">
                          ارفع ملفات TSV أو TSV.GZ من{' '}
                          <a
                            href="https://datasets.imdbws.com/"
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#D4AF37] underline"
                            dir="ltr"
                          >
                            datasets.imdbws.com
                          </a>{' '}
                          أو استوردها مباشرة لبناء فهرس بحث محلي سريع دون تنزيل متكرر.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setImdbJsonModalOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#181B22] hover:bg-[#1E222B] border border-[#D4AF37]/45 text-xs font-bold text-[#D4AF37] cursor-pointer"
                        >
                          <FileJson className="w-3.5 h-3.5" />
                          <span>استيراد تقييمات IMDb يدوياً (JSON)</span>
                        </button>

                        <button
                          type="button"
                          disabled={
                            Boolean(imdbStatus?.importing) ||
                            imdbBusyKind !== null
                          }
                          onClick={() => void handleStartOfficialImdbImport()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#e4c14e] text-xs font-extrabold text-[#101318] cursor-pointer disabled:opacity-50"
                        >
                          {imdbStatus?.importing ||
                          imdbBusyKind === 'official' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <DownloadCloud className="w-3.5 h-3.5" />
                          )}
                          <span>استيراد تلقائي من datasets.imdbws.com</span>
                        </button>

                        {imdbStatus?.imported && (
                          <button
                            type="button"
                            disabled={imdbBusyKind !== null}
                            onClick={() => void handleClearImdb()}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#181B22] hover:bg-[#E60066]/20 border border-white/10 text-xs font-bold text-[#FF1A75] cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>مسح الفهرس</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Live Stats */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <div className="rounded-lg bg-[#181B22] border border-white/6 px-3 py-2">
                        <span className="text-[#CCCAC5] text-[11px] block">
                          الأعمال المفهرسة
                        </span>
                        <span className="font-extrabold text-white tabular-nums">
                          {(imdbStatus?.titleCount ?? 0).toLocaleString('en-US')}
                        </span>
                      </div>
                      <div className="rounded-lg bg-[#181B22] border border-white/6 px-3 py-2">
                        <span className="text-[#CCCAC5] text-[11px] block">
                          الحلقات المفهرسة
                        </span>
                        <span className="font-extrabold text-white tabular-nums">
                          {(imdbStatus?.episodeCount ?? 0).toLocaleString(
                            'en-US'
                          )}
                        </span>
                      </div>
                      <div className="rounded-lg bg-[#181B22] border border-white/6 px-3 py-2">
                        <span className="text-[#CCCAC5] text-[11px] block">
                          أعمال بتقييم IMDb
                        </span>
                        <span className="font-extrabold text-[#D4AF37] tabular-nums">
                          {(imdbStatus?.ratedTitleCount ?? 0).toLocaleString(
                            'en-US'
                          )}
                        </span>
                      </div>
                      <div className="rounded-lg bg-[#181B22] border border-white/6 px-3 py-2">
                        <span className="text-[#CCCAC5] text-[11px] block">
                          حلقات بتقييم IMDb
                        </span>
                        <span className="font-extrabold text-[#D4AF37] tabular-nums">
                          {(imdbStatus?.ratedEpisodeCount ?? 0).toLocaleString(
                            'en-US'
                          )}
                        </span>
                      </div>
                    </div>

                    {imdbStatus?.importing && imdbStatus.importProgress && (
                      <div className="rounded-lg bg-[#D4AF37]/10 border border-[#D4AF37]/35 px-3 py-2 text-xs text-[#D4AF37] flex items-center gap-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        <span>{imdbStatus.importProgress}</span>
                      </div>
                    )}

                    {/* Manual TSV/GZ Upload Controls */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {(
                        [
                          {
                            kind: 'basics',
                            label: '1. ملف العناوين (title.basics)',
                            fileMeta: imdbStatus?.files.basics,
                          },
                          {
                            kind: 'episodes',
                            label: '2. ملف الحلقات (title.episode)',
                            fileMeta: imdbStatus?.files.episodes,
                          },
                          {
                            kind: 'ratings',
                            label: '3. ملف التقييمات (title.ratings)',
                            fileMeta: imdbStatus?.files.ratings,
                          },
                        ] as const
                      ).map((item) => (
                        <div
                          key={item.kind}
                          className="rounded-lg bg-[#181B22] border border-white/8 p-3 space-y-2"
                        >
                          <div className="text-xs font-bold text-white">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-[#CCCAC5] truncate">
                            {item.fileMeta?.imported
                              ? `${item.fileMeta.fileName} (${item.fileMeta.rowCount.toLocaleString('en-US')} سجل)`
                              : 'لم يُستورد بعد (.tsv أو .tsv.gz)'}
                          </div>
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#101318] hover:bg-[#1E222B] border border-white/12 text-xs font-semibold text-white cursor-pointer">
                            {imdbBusyKind === item.kind ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                            ) : (
                              <FileUp className="w-3.5 h-3.5 text-[#D4AF37]" />
                            )}
                            <span>رفع ملف محلي</span>
                            <input
                              type="file"
                              accept=".tsv,.gz,.tsv.gz,text/tab-separated-values,application/gzip"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                void handleUploadImdbFile(item.kind, file);
                              }}
                              className="sr-only"
                            />
                          </label>
                        </div>
                      ))}
                    </div>

                    {imdbFeedback && (
                      <div
                        role="status"
                        className={`rounded-lg px-3 py-2 text-xs ${
                          imdbFeedback.ok
                            ? 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/30'
                            : 'bg-[#E60066]/10 text-[#FF1A75] border border-[#E60066]/35'
                        }`}
                      >
                        {imdbFeedback.message}
                      </div>
                    )}

                    <p className="text-[11px] text-[#CCCAC5]/80">
                      ملاحظة: لا تحتوي كل حلقات الأنمي على تقييمات في IMDb؛ تُعرض الحلقات غير المقيمة بوضوح كـ «—» وتُعرض الأصوات والتقييمات الأصلية كما وردت من قاعدة البيانات دون تقدير مصطنع. الاستخدام مخصص للأغراض غير التجارية.
                    </p>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-white/6 flex items-center justify-between">
                <span className="text-[11px] text-[#CCCAC5]">
                  مجاني بالكامل · بدون مفتاح API
                </span>
                <button
                  type="button"
                  disabled={isTesting}
                  onClick={() => void handleTest(pv.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E60066] hover:bg-[#FF1A75] text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                >
                  {isTesting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>فحص الاتصال</span>
                </button>
              </div>
            </article>
          );
        })}
      </section>

      <ImdbJsonImportModal
        open={imdbJsonModalOpen}
        showAnimeTitleInput
        onApply={(payload: ImdbJsonApplyPayload) => {
          const record = createAnimeRecordFromImdbJson(
            payload.animeTitle,
            payload.episodes
          );
          if (onImportImdbJsonAnime) {
            onImportImdbJsonAnime(record);
          } else {
            setImdbFeedback({
              ok: true,
              message: `تمت قراءة ${payload.episodes.length} حلقة من ملف IMDb JSON.`,
            });
          }
        }}
        onClose={() => setImdbJsonModalOpen(false)}
      />
    </main>
  );
};
