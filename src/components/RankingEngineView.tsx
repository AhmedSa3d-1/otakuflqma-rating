import React, { useMemo, useState } from 'react';
import { Award, Search, Sparkles } from 'lucide-react';
import type {
  NormalizedAnimeRecord,
  ProviderId,
  RankedResultItem,
  RankingMode,
  RankingQueryConfig,
  TieBreakerRule,
} from '../types/anime';
import { runRankingEngine } from '../utils/rankingEngine';
import { PROVIDER_LABELS } from '../utils/studioLogic';

interface RankingEngineViewProps {
  cachedAnime: NormalizedAnimeRecord[];
  defaultProvider: ProviderId;
  onGoToSearch: () => void;
  onSendRankedToEditor: (
    items: RankedResultItem[],
    config: RankingQueryConfig
  ) => void;
}

export const RankingEngineView: React.FC<RankingEngineViewProps> = ({
  cachedAnime,
  defaultProvider,
  onGoToSearch,
  onSendRankedToEditor,
}) => {
  const [config, setConfig] = useState<RankingQueryConfig>({
    mode: 'highest_anime',
    provider: defaultProvider,
    mixedSourceMode: false,
    limit: 10,
    minVotes: 0,
    minRating: 0,
    sortDir: 'desc',
    includeMissingRatings: false,
    tieBreaker: 'votes_then_episode',
  });

  const ranked = useMemo(
    () => runRankingEngine(cachedAnime, config),
    [cachedAnime, config]
  );

  return (
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            محرك ترتيب الأنميات والحلقات التلقائي
          </h1>
          <p className="text-sm text-[#CCCAC5] mt-1">
            فرز وترتيب الأنميات والحلقات المحفوظة في مساحة عملك مع احترام صارم لمصدر التقييم المختار دون خلط تلقائي صامت.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToSearch}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#181B22] hover:bg-[#1E222B] border border-white/10 text-xs font-bold text-white cursor-pointer shrink-0"
        >
          <Search className="w-4 h-4 text-[#D4AF37]" />
          <span>إضافة أنميات من البحث</span>
        </button>
      </section>

      {/* Engine Query Controls */}
      <section className="rounded-2xl bg-[#181B22] border border-white/8 p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-[#CCCAC5] mb-1">
              وضع الترتيب
            </label>
            <select
              value={config.mode}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  mode: e.target.value as RankingMode,
                }))
              }
              className="w-full rounded-xl bg-[#101318] border border-white/12 px-3 py-2 text-xs font-semibold text-white"
            >
              <option value="highest_anime">أعلى الأنميات تقييماً</option>
              <option value="seasonal_rankings">ترتيب الموسم</option>
              <option value="highest_episodes">أعلى الحلقات تقييماً</option>
              <option value="lowest_episodes">أدنى الحلقات تقييماً</option>
              <option value="latest_episodes">أحدث الحلقات</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#CCCAC5] mb-1">
              مصدر التقييم المرجعي
            </label>
            <select
              value={config.provider}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  provider: e.target.value as ProviderId,
                }))
              }
              className="w-full rounded-xl bg-[#101318] border border-white/12 px-3 py-2 text-xs font-semibold text-white"
            >
              {(['anilist', 'tenrai', 'imdb', 'custom'] as ProviderId[]).map(
                (pid) => (
                  <option key={pid} value={pid}>
                    {PROVIDER_LABELS[pid].nameAr}
                  </option>
                )
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#CCCAC5] mb-1">
              الحد الأقصى للنتائج ({config.limit})
            </label>
            <input
              type="range"
              min={3}
              max={30}
              value={config.limit}
              onChange={(e) =>
                setConfig((c) => ({ ...c, limit: Number(e.target.value) }))
              }
              className="w-full accent-[#E60066] mt-2"
            />
          </div>

          <div>
            <label className="block text-xs text-[#CCCAC5] mb-1">
              كسر التعادل (Tie-breaker)
            </label>
            <select
              value={config.tieBreaker}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  tieBreaker: e.target.value as TieBreakerRule,
                }))
              }
              className="w-full rounded-xl bg-[#101318] border border-white/12 px-3 py-2 text-xs text-white"
            >
              <option value="votes_then_episode">عدد الأصوات ثم الحلقة</option>
              <option value="episode_asc">رقم الحلقة تصاعدياً</option>
              <option value="title_alpha">الترتيب الأبجدي</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-white/6">
          <div>
            <label className="block text-xs text-[#CCCAC5] mb-1">
              الحد الأدنى للتقييم (0–10)
            </label>
            <input
              type="number"
              min={0}
              max={10}
              step={0.1}
              value={config.minRating}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  minRating: Math.min(
                    10,
                    Math.max(0, Number(e.target.value) || 0)
                  ),
                }))
              }
              className="w-full rounded-lg bg-[#101318] border border-white/12 px-3 py-1.5 text-xs text-white tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs text-[#CCCAC5] mb-1">
              الحد الأدنى للأصوات / الشعبية
            </label>
            <input
              type="number"
              min={0}
              value={config.minVotes}
              onChange={(e) =>
                setConfig((c) => ({
                  ...c,
                  minVotes: Math.max(0, Number(e.target.value) || 0),
                }))
              }
              className="w-full rounded-lg bg-[#101318] border border-white/12 px-3 py-1.5 text-xs text-white tabular-nums"
            />
          </div>

          <div className="flex flex-col justify-center gap-2">
            <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
              <input
                type="checkbox"
                checked={config.mixedSourceMode}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    mixedSourceMode: e.target.checked,
                  }))
                }
                className="accent-[#D4AF37]"
              />
              <span>السماح بدمج المصادر عند غياب المصدر الأساسي</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
              <input
                type="checkbox"
                checked={config.includeMissingRatings}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    includeMissingRatings: e.target.checked,
                  }))
                }
                className="accent-[#E60066]"
              />
              <span>تضمين العناصر بدون تقييم («—»)</span>
            </label>
          </div>
        </div>
      </section>

      {/* Ranked Preview & Export to Editor */}
      <section className="rounded-2xl bg-[#181B22] border border-white/8 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Award className="w-4 h-4 text-[#D4AF37]" />
            <span>
              النتائج المصنفة ({ranked.length}) من أصل {cachedAnime.length} أنمي في مساحة العمل
            </span>
          </div>
          <button
            type="button"
            disabled={ranked.length === 0}
            onClick={() => onSendRankedToEditor(ranked, config)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E60066] hover:bg-[#FF1A75] text-xs font-bold text-white cursor-pointer disabled:opacity-40"
          >
            <Sparkles className="w-4 h-4" />
            <span>توليد إنفوجرافيك من النتائج</span>
          </button>
        </div>

        {ranked.length === 0 ? (
          <div className="py-10 text-center space-y-2 text-xs text-[#CCCAC5]">
            <p>
              لا توجد نتائج مطابقة لمرشحاتك الحالية لمصدر{' '}
              <strong className="text-white">
                {PROVIDER_LABELS[config.provider].nameAr}
              </strong>
              .
            </p>
            <p>
              جرّب البحث عن أنميات وفتحها، أو استيراد تقييمات الحلقات من Tenrai أو فهرس IMDb المحلي، أو تفعيل خيار دمج المصادر.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[#CCCAC5]">
                  <th className="py-2.5 px-2 w-12">#</th>
                  <th className="py-2.5 px-2">العمل / الحلقة</th>
                  <th className="py-2.5 px-2">المصدر الفعلي</th>
                  <th className="py-2.5 px-2">الدرجة الأصلية</th>
                  <th className="py-2.5 px-2">موحد (0–10)</th>
                  <th className="py-2.5 px-2">الأصوات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {ranked.map((item) => (
                  <tr key={`${item.anime.internalId}-${item.episode?.id ?? 's'}`}>
                    <td className="py-2.5 px-2 font-black text-[#D4AF37] tabular-nums">
                      {item.rank}
                    </td>
                    <td className="py-2.5 px-2 font-bold text-white">
                      {item.anime.titleAr ||
                        item.anime.titleEn ||
                        item.anime.titleRomaji}
                      {item.episode && (
                        <span className="text-[#CCCAC5] font-normal mr-2">
                          · EP {item.episode.episodeNumber}{' '}
                          {item.episode.title ? `— ${item.episode.title}` : ''}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-[#CCCAC5]" dir="ltr">
                      {PROVIDER_LABELS[item.activeProvider].nameEn}
                    </td>
                    <td className="py-2.5 px-2 text-[#CCCAC5] tabular-nums" dir="ltr">
                      {item.ratingInfo?.originalScore !== null &&
                      item.ratingInfo?.originalScore !== undefined
                        ? `${item.ratingInfo.originalScore} / ${item.ratingInfo.originalScale}`
                        : '—'}
                    </td>
                    <td className="py-2.5 px-2 font-extrabold text-white tabular-nums">
                      {item.effectiveScore10 !== null
                        ? item.effectiveScore10.toFixed(2)
                        : '—'}
                    </td>
                    <td className="py-2.5 px-2 text-[#CCCAC5] tabular-nums">
                      {item.ratingInfo?.voteCount?.toLocaleString('en-US') ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
};
