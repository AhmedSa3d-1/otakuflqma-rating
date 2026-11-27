import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Heart,
  History,
  Loader2,
  Search,
  Sparkles,
  Star,
} from 'lucide-react';
import type { NormalizedAnimeRecord, SearchFilters } from '../types/anime';
import {
  enrichAnimeWithTenrai,
  fetchAniListAnimeDetails,
  searchAniListAnime,
  searchTenraiAnime,
} from '../utils/animeProviders';

interface AnimeSearchViewProps {
  initialQuery?: string;
  cachedAnime: NormalizedAnimeRecord[];
  favoriteIds: string[];
  searchHistory: string[];
  onToggleFavorite: (internalId: string) => void;
  onPushSearchHistory: (term: string) => void;
  onSaveAnimeRecord: (record: NormalizedAnimeRecord) => void;
  onOpenAnimeDetails: (record: NormalizedAnimeRecord) => void;
  onQuickCreateAnimeCard: (record: NormalizedAnimeRecord) => void;
  onRefreshProviderStatus?: () => Promise<void> | void;
}

const ARABIC_QUERY_HINTS: Array<{ ar: string; query: string }> = [
  { ar: 'هجوم العمالقة', query: 'Attack on Titan' },
  { ar: 'ون بيس', query: 'One Piece' },
  { ar: 'فرييرين', query: 'Frieren' },
  { ar: 'سولو ليفيلينج', query: 'Solo Leveling' },
  { ar: 'جوجوتسو كايسن', query: 'Jujutsu Kaisen' },
  { ar: 'قاتل الشياطين', query: 'Demon Slayer' },
  { ar: 'فينلاند ساغا', query: 'Vinland Saga' },
  { ar: 'هنتر x هنتر', query: 'Hunter x Hunter' },
];

const FORMAT_OPTIONS = [
  { value: '', label: 'كل الصيغ' },
  { value: 'TV', label: 'مسلسل (TV)' },
  { value: 'MOVIE', label: 'فيلم (Movie)' },
  { value: 'OVA', label: 'OVA' },
  { value: 'ONA', label: 'ONA' },
  { value: 'SPECIAL', label: 'حلقة خاصة' },
];

const SEASON_OPTIONS = [
  { value: '', label: 'كل المواسم' },
  { value: 'WINTER', label: 'الشتاء (Winter)' },
  { value: 'SPRING', label: 'الربيع (Spring)' },
  { value: 'SUMMER', label: 'الصيف (Summer)' },
  { value: 'FALL', label: 'الخريف (Fall)' },
];

const GENRE_OPTIONS = [
  '',
  'Action',
  'Adventure',
  'Drama',
  'Fantasy',
  'Mystery',
  'Psychological',
  'Sci-Fi',
  'Thriller',
  'Comedy',
  'Romance',
];

export const AnimeSearchView: React.FC<AnimeSearchViewProps> = ({
  initialQuery = '',
  cachedAnime,
  favoriteIds,
  searchHistory,
  onToggleFavorite,
  onPushSearchHistory,
  onSaveAnimeRecord,
  onOpenAnimeDetails,
  onQuickCreateAnimeCard,
  onRefreshProviderStatus,
}) => {
  const [filters, setFilters] = useState<SearchFilters>({
    query: initialQuery,
    year: '',
    season: '',
    format: '',
    genre: '',
    page: 1,
    provider: 'anilist',
  });
  const [results, setResults] = useState<NormalizedAnimeRecord[]>([]);
  const [pageInfo, setPageInfo] = useState({
    total: 0,
    currentPage: 1,
    lastPage: 1,
    hasNextPage: false,
  });
  const [loading, setLoading] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [betaNotice, setBetaNotice] = useState('');
  const [tenraiStatusLabel, setTenraiStatusLabel] = useState<
    'Beta/Online' | 'Beta/Unavailable' | null
  >(null);
  const [hasSearched, setHasSearched] = useState(false);

  const activeProvider = filters.provider ?? 'anilist';

  const executeSearch = async (nextFilters: SearchFilters) => {
    setLoading(true);
    setError('');
    setBetaNotice('');
    setHasSearched(true);

    const trimmed = nextFilters.query.trim();
    const mappedHint = ARABIC_QUERY_HINTS.find(
      (h) => h.ar === trimmed || trimmed.includes(h.ar)
    );
    const apiQuery = mappedHint ? mappedHint.query : trimmed;

    if (trimmed) {
      onPushSearchHistory(trimmed);
    }

    try {
      const targetProvider = nextFilters.provider ?? 'anilist';
      if (targetProvider === 'tenrai') {
        const res = await searchTenraiAnime(
          apiQuery || 'Frieren',
          nextFilters.page
        );
        setResults(res.items);
        setPageInfo(res.pageInfo);
        setTenraiStatusLabel(res.statusLabel ?? null);
        if (res.betaNotice) {
          setBetaNotice(res.betaNotice);
        }
        void onRefreshProviderStatus?.();
      } else {
        const res = await searchAniListAnime({
          ...nextFilters,
          query: apiQuery,
        });
        setResults(res.items);
        setPageInfo(res.pageInfo);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'تعذر الاتصال بمزود البحث.'
      );
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery.trim()) {
      const f: SearchFilters = {
        ...filters,
        query: initialQuery,
        page: 1,
      };
      setFilters(f);
      void executeSearch(f);
    } else if (!hasSearched) {
      void executeSearch(filters);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const handleOpenDetails = async (record: NormalizedAnimeRecord) => {
    setOpeningId(record.internalId);
    try {
      let full = record;
      if (record.anilistId) {
        full = await fetchAniListAnimeDetails(record.anilistId);
      } else if (record.tenraiId || record.malId) {
        const enriched = await enrichAnimeWithTenrai(record);
        if (enriched.available) {
          full = {
            ...record,
            tenraiId: enriched.tenraiId ?? record.tenraiId,
            episodes:
              enriched.episodes && enriched.episodes.length > 0
                ? enriched.episodes
                : record.episodes,
            ratingsByProvider: enriched.seriesRating
              ? {
                  ...record.ratingsByProvider,
                  tenrai: enriched.seriesRating,
                }
              : record.ratingsByProvider,
          };
        }
      }
      onSaveAnimeRecord(full);
      onOpenAnimeDetails(full);
    } catch {
      onSaveAnimeRecord(record);
      onOpenAnimeDetails(record);
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            البحث عن أنمي واستيراد البيانات المجانية
          </h1>
          <p className="text-sm text-[#CCCAC5]">
            بحث مباشر عبر <span dir="ltr">AniList GraphQL API</span> كمصدر رئيسي مجاني أو عبر{' '}
            <span dir="ltr">Tenrai (MAL · Beta)</span> بدون أي مفاتيح مدفوعة.
          </p>
        </div>

        {/* Search Provider Toggle */}
        <div
          role="group"
          aria-label="مصدر البحث"
          className="inline-flex rounded-xl bg-[#181B22] border border-white/10 p-1 shrink-0"
        >
          <button
            type="button"
            onClick={() => {
              const next: SearchFilters = {
                ...filters,
                provider: 'anilist',
                page: 1,
              };
              setFilters(next);
              void executeSearch(next);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              activeProvider === 'anilist'
                ? 'bg-[#E60066] text-white'
                : 'text-[#CCCAC5] hover:text-white'
            }`}
          >
            AniList (رئيسي مجاني)
          </button>
          <button
            type="button"
            onClick={() => {
              const next: SearchFilters = {
                ...filters,
                provider: 'tenrai',
                page: 1,
              };
              setFilters(next);
              void executeSearch(next);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              activeProvider === 'tenrai'
                ? 'bg-[#D4AF37] text-[#101318]'
                : 'text-[#CCCAC5] hover:text-white'
            }`}
          >
            Tenrai ({tenraiStatusLabel === 'Beta/Unavailable' ? 'Beta/Unavailable' : 'MAL · Beta'})
          </button>
        </div>
      </section>

      {/* Search Bar & Filters */}
      <section className="rounded-2xl bg-[#181B22] border border-white/8 p-4 sm:p-5 space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const next = { ...filters, page: 1 };
            setFilters(next);
            void executeSearch(next);
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#CCCAC5] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.query}
              onChange={(e) =>
                setFilters((f) => ({ ...f, query: e.target.value }))
              }
              placeholder="ابحث باسم الأنمي (مثال: Frieren أو Attack on Titan أو 進撃の巨人 أو هجوم العمالقة)..."
              className="w-full rounded-xl bg-[#101318] border border-white/12 pr-10 pl-4 py-3 text-sm text-white focus:outline-none focus:border-[#E60066]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#E60066] hover:bg-[#FF1A75] text-sm font-bold text-white cursor-pointer disabled:opacity-60 shrink-0"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            <span>بحث مباشر</span>
          </button>
        </form>

        {/* Filters Grid */}
        {activeProvider === 'anilist' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-[#CCCAC5] mb-1">
                السنة
              </label>
              <input
                type="number"
                min={1960}
                max={2030}
                placeholder="مثال: 2024"
                value={filters.year}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, year: e.target.value }))
                }
                className="w-full rounded-lg bg-[#101318] border border-white/10 px-3 py-2 text-xs text-white tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#CCCAC5] mb-1">
                الموسم
              </label>
              <select
                value={filters.season}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, season: e.target.value }))
                }
                className="w-full rounded-lg bg-[#101318] border border-white/10 px-3 py-2 text-xs text-white"
              >
                {SEASON_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#CCCAC5] mb-1">
                الصيغة
              </label>
              <select
                value={filters.format}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, format: e.target.value }))
                }
                className="w-full rounded-lg bg-[#101318] border border-white/10 px-3 py-2 text-xs text-white"
              >
                {FORMAT_OPTIONS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[#CCCAC5] mb-1">
                التصنيف (Genre)
              </label>
              <select
                value={filters.genre}
                onChange={(e) =>
                  setFilters((f) => ({ ...f, genre: e.target.value }))
                }
                className="w-full rounded-lg bg-[#101318] border border-white/10 px-3 py-2 text-xs text-white"
              >
                <option value="">كل التصنيفات</option>
                {GENRE_OPTIONS.filter(Boolean).map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#D4AF37]/90">
            وضع Tenrai (MAL · Beta): يبحث مباشرة بالعنوان عبر واجهة MyAnimeList المتوافقة المجانية. إذا تعذرت الاستجابة مؤقتاً يمكنك العودة إلى AniList بنقرة واحدة.
          </p>
        )}

        {/* Arabic Quick Suggestions & Search History */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/6 text-xs">
          <span className="text-[#D4AF37] font-semibold">اقتراحات سريعة:</span>
          {ARABIC_QUERY_HINTS.slice(0, 5).map((hint) => (
            <button
              key={hint.ar}
              type="button"
              onClick={() => {
                const next = { ...filters, query: hint.ar, page: 1 };
                setFilters(next);
                void executeSearch(next);
              }}
              className="px-2.5 py-1 rounded-lg bg-[#101318] hover:bg-[#1E222B] border border-white/8 text-[#CCCAC5] hover:text-white cursor-pointer"
            >
              {hint.ar}
            </button>
          ))}
          {searchHistory.length > 0 && (
            <>
              <span className="text-white/25 mx-1">|</span>
              <History className="w-3.5 h-3.5 text-[#CCCAC5]" />
              {searchHistory.slice(0, 4).map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    const next = { ...filters, query: term, page: 1 };
                    setFilters(next);
                    void executeSearch(next);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#101318] hover:bg-[#1E222B] border border-white/8 text-[#CCCAC5] hover:text-white cursor-pointer"
                >
                  {term}
                </button>
              ))}
            </>
          )}
        </div>
      </section>

      {betaNotice && (
        <div
          role="status"
          className="rounded-xl bg-amber-500/10 border border-amber-500/35 px-4 py-3 text-xs text-amber-200 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 flex-wrap">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span
              dir="ltr"
              className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/35 text-[11px] font-bold text-amber-200"
            >
              {tenraiStatusLabel === 'Beta/Unavailable'
                ? 'Beta/Unavailable'
                : 'Beta Notice'}
            </span>
            <span>{betaNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              const next: SearchFilters = {
                ...filters,
                provider: 'anilist',
                page: 1,
              };
              setFilters(next);
              void executeSearch(next);
            }}
            className="px-3 py-1.5 rounded-lg bg-[#E60066] text-white font-bold cursor-pointer shrink-0"
          >
            التبديل إلى AniList
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-[#E60066]/10 border border-[#E60066]/40 px-4 py-3 text-sm text-[#FF1A75]"
        >
          {error}
        </div>
      )}

      {/* Search Results */}
      <section className="space-y-4">
        <div className="flex items-center justify-between text-xs text-[#CCCAC5]">
          <span>
            {loading
              ? `جاري جلب النتائج من ${activeProvider === 'tenrai' ? 'Tenrai' : 'AniList'}...`
              : `تم العثور على ${pageInfo.total || results.length} نتيجة`}
          </span>
          {pageInfo.lastPage > 1 && (
            <span className="tabular-nums">
              صفحة {pageInfo.currentPage} من {pageInfo.lastPage}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {results.map((anime) => {
            const isFav = favoriteIds.includes(anime.internalId);
            const ratingObj =
              anime.ratingsByProvider.anilist ?? anime.ratingsByProvider.tenrai;
            const score10 = ratingObj?.normalizedScore10;
            const originalScore = ratingObj?.originalScore;
            const originalScale = ratingObj?.originalScale ?? 10;
            const ratingSourceLabel =
              ratingObj?.provider === 'tenrai' ? 'Tenrai (MAL)' : 'AniList';
            const isOpening = openingId === anime.internalId;

            return (
              <article
                key={anime.internalId}
                className="rounded-2xl bg-[#181B22] border border-white/8 overflow-hidden flex flex-col justify-between"
              >
                <div className="p-4 flex gap-4">
                  <div className="w-24 h-36 rounded-xl overflow-hidden bg-[#101318] shrink-0 border border-white/10">
                    {anime.posterUrl && (
                      <img
                        src={anime.posterUrl}
                        alt={anime.titleEn || anime.titleRomaji}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-sm font-extrabold text-white leading-snug line-clamp-2">
                        {anime.titleEn || anime.titleRomaji}
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          onSaveAnimeRecord(anime);
                          onToggleFavorite(anime.internalId);
                        }}
                        aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                        className="p-1.5 rounded-lg bg-[#101318] text-[#CCCAC5] hover:text-[#E60066] shrink-0 cursor-pointer"
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            isFav ? 'fill-[#E60066] text-[#E60066]' : ''
                          }`}
                        />
                      </button>
                    </div>

                    {anime.titleRomaji &&
                      anime.titleRomaji !== anime.titleEn && (
                        <div className="text-xs text-[#CCCAC5] truncate" dir="ltr">
                          {anime.titleRomaji}
                        </div>
                      )}
                    {anime.titleNative && (
                      <div className="text-xs text-[#CCCAC5]/75 truncate">
                        {anime.titleNative}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#CCCAC5] pt-1">
                      <span>{anime.format || 'ANIME'}</span>
                      {anime.releaseYear && (
                        <>
                          <span>·</span>
                          <span className="tabular-nums">{anime.releaseYear}</span>
                        </>
                      )}
                      {anime.episodeCount && (
                        <>
                          <span>·</span>
                          <span className="tabular-nums">
                            {anime.episodeCount} حلقة
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 pt-1 text-xs font-bold text-[#D4AF37]">
                      <Star className="w-3.5 h-3.5 fill-[#D4AF37]" />
                      <span className="tabular-nums">
                        {score10 !== null && score10 !== undefined
                          ? originalScale === 100
                            ? `${score10.toFixed(1)} / 10 (${originalScore}%)`
                            : `${score10.toFixed(2)} / 10`
                          : 'غير متوفر'}
                      </span>
                      <span className="text-[11px] text-[#CCCAC5] font-normal">
                        · {ratingSourceLabel}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 border-t border-white/6 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isOpening}
                    onClick={() => void handleOpenDetails(anime)}
                    className="flex-1 px-3 py-2 rounded-xl bg-[#E60066] hover:bg-[#FF1A75] text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                  >
                    {isOpening ? 'جاري التحميل...' : 'تقييمات الحلقات والتفاصيل'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSaveAnimeRecord(anime);
                      onQuickCreateAnimeCard(anime);
                    }}
                    title="إنشاء بطاقة تقييم مباشرة"
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#101318] hover:bg-[#1E222B] border border-white/10 text-xs font-semibold text-[#D4AF37] cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>بطاقة</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {/* Pagination */}
        {pageInfo.lastPage > 1 && (
          <div className="flex items-center justify-center gap-3 pt-4">
            <button
              type="button"
              disabled={filters.page <= 1 || loading}
              onClick={() => {
                const next = { ...filters, page: Math.max(1, filters.page - 1) };
                setFilters(next);
                void executeSearch(next);
              }}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#181B22] border border-white/10 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
              <span>السابق</span>
            </button>
            <span className="text-xs text-[#CCCAC5] tabular-nums">
              {pageInfo.currentPage} / {pageInfo.lastPage}
            </span>
            <button
              type="button"
              disabled={!pageInfo.hasNextPage || loading}
              onClick={() => {
                const next = { ...filters, page: filters.page + 1 };
                setFilters(next);
                void executeSearch(next);
              }}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-[#181B22] border border-white/10 text-xs font-bold text-white disabled:opacity-40 cursor-pointer"
            >
              <span>التالي</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>

      {/* Cached Local Anime Strip if any */}
      {cachedAnime.length > 0 && (
        <section className="rounded-2xl bg-[#181B22] border border-white/8 p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#D4AF37]">
            الأنميات المحفوظة في مساحة العمل المحلية ({cachedAnime.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {cachedAnime.map((item) => (
              <button
                key={item.internalId}
                type="button"
                onClick={() => onOpenAnimeDetails(item)}
                className="px-3 py-1.5 rounded-xl bg-[#101318] hover:bg-[#1E222B] border border-white/10 text-xs font-semibold text-white cursor-pointer"
              >
                {item.titleAr || item.titleEn || item.titleRomaji}
              </button>
            ))}
          </div>
        </section>
      )}
    </main>
  );
};
