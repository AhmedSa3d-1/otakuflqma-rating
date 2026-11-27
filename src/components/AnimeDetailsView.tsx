import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Database,
  ExternalLink,
  FileJson,
  Heart,
  Image as ImageIcon,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react';
import type {
  DataOriginStatus,
  NormalizedAnimeRecord,
  NormalizedEpisodeRecord,
  ProviderId,
} from '../types/anime';
import type { UploadedAssetRecord } from '../types/studio';
import {
  enrichAnimeWithImdbLocalDataset,
  enrichAnimeWithTenrai,
  fetchAniListAnimeDetails,
} from '../utils/animeProviders';
import {
  createAnimeRecordFromImdbJson,
  mergeImdbJsonIntoAnime,
} from '../utils/imdbJsonImport';
import {
  createManualEpisodeRecord,
  getEffectiveScore10,
} from '../utils/rankingEngine';
import { PROVIDER_LABELS } from '../utils/studioLogic';
import {
  ImdbJsonImportModal,
  type ImdbJsonApplyPayload,
} from './ImdbJsonImportModal';

interface AnimeDetailsViewProps {
  anime: NormalizedAnimeRecord | null;
  cachedAnime: NormalizedAnimeRecord[];
  favoriteIds: string[];
  savedAssets?: UploadedAssetRecord[];
  defaultProvider: ProviderId;
  onSelectAnime: (record: NormalizedAnimeRecord) => void;
  onSaveAnimeRecord: (record: NormalizedAnimeRecord) => void;
  onSaveUploadedAsset?: (
    asset: Omit<UploadedAssetRecord, 'id' | 'createdAt'>
  ) => void;
  onToggleFavorite: (internalId: string) => void;
  onGoToSearch: () => void;
  onSendEpisodesToEditor: (
    anime: NormalizedAnimeRecord,
    episodes: NormalizedEpisodeRecord[],
    provider: ProviderId,
    mode: 'anime_episode_list' | 'top_episodes' | 'single_episode'
  ) => void;
  onRefreshProviderStatus?: () => Promise<void> | void;
}

const ORIGIN_LABELS: Record<DataOriginStatus, string> = {
  imported: 'مستورد',
  manual_override: 'تعديل يدوي',
  missing: 'غير متوفر',
  outdated: 'بحاجة لتحديث',
  unverified: 'غير موثق',
};

export const AnimeDetailsView: React.FC<AnimeDetailsViewProps> = ({
  anime,
  cachedAnime,
  favoriteIds,
  savedAssets = [],
  defaultProvider,
  onSelectAnime,
  onSaveAnimeRecord,
  onSaveUploadedAsset,
  onToggleFavorite,
  onGoToSearch,
  onSendEpisodesToEditor,
  onRefreshProviderStatus,
}) => {
  const [activeProvider, setActiveProvider] =
    useState<ProviderId>(defaultProvider);
  const [epSearch, setEpSearch] = useState('');
  const [epSort, setEpSort] = useState<'ep_asc' | 'ep_desc' | 'rating_desc'>(
    'ep_asc'
  );
  const [selectedEpIds, setSelectedEpIds] = useState<string[]>([]);
  const [rangeStart, setRangeStart] = useState('1');
  const [rangeEnd, setRangeEnd] = useState('12');

  const [manualEpNum, setManualEpNum] = useState('1');
  const [manualEpTitle, setManualEpTitle] = useState('');
  const [manualEpRating, setManualEpRating] = useState('');

  const [tenraiLoading, setTenraiLoading] = useState(false);
  const [imdbLoading, setImdbLoading] = useState(false);
  const [imdbJsonModalOpen, setImdbJsonModalOpen] = useState(false);
  const [providerNotice, setProviderNotice] = useState<{
    tone: 'gold' | 'amber' | 'emerald';
    badge?: string;
    text: string;
    subtext?: string;
  } | null>(null);

  const [editingTitleAr, setEditingTitleAr] = useState(anime?.titleAr ?? '');

  useEffect(() => {
    setEditingTitleAr(anime?.titleAr ?? '');
  }, [anime?.internalId, anime?.titleAr]);

  const handleApplyImdbJson = (payload: ImdbJsonApplyPayload) => {
    if (!anime) {
      const created = createAnimeRecordFromImdbJson(
        payload.animeTitle,
        payload.episodes
      );
      onSaveAnimeRecord(created);
      onSelectAnime(created);
      setActiveProvider('imdb');
      setSelectedEpIds(created.episodes.map((e) => e.id));
      setProviderNotice({
        tone: 'gold',
        text: `تم إنشاء سجل أنمي واستيراد ${payload.episodes.length} حلقة من ملف IMDb JSON (${payload.ratedCount} بتقييم).`,
      });
      return;
    }

    const { updatedAnime, matchedCount, addedCount, ratedCount } =
      mergeImdbJsonIntoAnime(anime, payload.episodes, {
        mode: payload.mode,
      });

    onSaveAnimeRecord(updatedAnime);
    onSelectAnime(updatedAnime);
    setActiveProvider('imdb');
    setProviderNotice({
      tone: 'gold',
      text:
        payload.mode === 'replace'
          ? `تم استبدال قائمة الحلقات بـ ${payload.episodes.length} حلقة من ملف IMDb JSON (${ratedCount} بتقييم).`
          : `تم استيراد تقييمات IMDb JSON: تحديث ${matchedCount} حلقة وإضافة ${addedCount} حلقة (${ratedCount} بتقييم).`,
    });
  };

  const filteredEpisodes = useMemo(() => {
    if (!anime) return [];
    const q = epSearch.trim().toLowerCase();
    const list = anime.episodes.filter((ep) => {
      if (!q) return true;
      return (
        String(ep.episodeNumber).includes(q) ||
        ep.title.toLowerCase().includes(q) ||
        ep.alternativeTitle.toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (epSort === 'ep_asc') {
      sorted.sort((a, b) => a.episodeNumber - b.episodeNumber);
    } else if (epSort === 'ep_desc') {
      sorted.sort((a, b) => b.episodeNumber - a.episodeNumber);
    } else {
      sorted.sort((a, b) => {
        const sa = getEffectiveScore10(a.ratingsByProvider[activeProvider]);
        const sb = getEffectiveScore10(b.ratingsByProvider[activeProvider]);
        if (sa === null && sb === null) return a.episodeNumber - b.episodeNumber;
        if (sa === null) return 1;
        if (sb === null) return -1;
        return sb - sa;
      });
    }
    return sorted;
  }, [anime, epSearch, epSort, activeProvider]);

  if (!anime) {
    return (
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="rounded-2xl bg-[#181B22] border border-white/8 p-8 text-center space-y-4">
          <h1 className="text-xl font-black text-white">
            مساحة تفاصيل الأنمي وتقييمات الحلقات
          </h1>
          <p className="text-sm text-[#CCCAC5]">
            اختر أنمي من صفحة البحث أو من قائمتك المحفوظة لاستعراض الحلقات، مطابقة فهرس IMDb المحلي أو استيراد تقييمات IMDb من ملف JSON، وإدارة الصور وتوليد الإنفوجرافيك.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onGoToSearch}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E60066] hover:bg-[#FF1A75] text-sm font-bold text-white cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>الانتقال للبحث عن أنمي</span>
            </button>
            <button
              type="button"
              onClick={() => setImdbJsonModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#101318] hover:bg-[#1E222B] border border-[#D4AF37]/45 text-sm font-bold text-[#D4AF37] cursor-pointer"
            >
              <FileJson className="w-4 h-4" />
              <span>استيراد IMDb JSON يدوياً</span>
            </button>
          </div>
        </div>

        {cachedAnime.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {cachedAnime.map((item) => (
              <button
                key={item.internalId}
                type="button"
                onClick={() => onSelectAnime(item)}
                className="text-right rounded-xl bg-[#181B22] hover:bg-[#1E222B] border border-white/8 p-4 flex items-center gap-3 cursor-pointer"
              >
                {item.coverUrl && (
                  <img
                    src={item.coverUrl}
                    alt={item.titleEn || item.titleRomaji}
                    referrerPolicy="no-referrer"
                    className="w-12 h-16 object-cover rounded-lg shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">
                    {item.titleAr || item.titleEn || item.titleRomaji}
                  </div>
                  <div className="text-xs text-[#CCCAC5]">
                    {item.episodes.length} حلقة مسجلة
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        <ImdbJsonImportModal
          open={imdbJsonModalOpen}
          showAnimeTitleInput
          onApply={handleApplyImdbJson}
          onClose={() => setImdbJsonModalOpen(false)}
        />
      </main>
    );
  }

  const isFav = favoriteIds.includes(anime.internalId);
  const activeSeriesRating = anime.ratingsByProvider[activeProvider];

  const handleSaveArabicTitle = () => {
    const updated: NormalizedAnimeRecord = {
      ...anime,
      titleAr: editingTitleAr.trim(),
      lastSyncedAt: new Date().toISOString(),
    };
    onSaveAnimeRecord(updated);
    onSelectAnime(updated);
  };

  const handleLocalImageUpload = (
    file: File | undefined,
    kind: UploadedAssetRecord['kind'],
    onApply: (dataUrl: string) => void
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        onApply(dataUrl);
        onSaveUploadedAsset?.({
          name: file.name,
          mimeType: file.type || 'image/png',
          dataUrl,
          kind,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleTenraiEnrich = async () => {
    setTenraiLoading(true);
    setProviderNotice(null);
    try {
      const res = await enrichAnimeWithTenrai(anime, { forceRefresh: true });
      if (!res.available) {
        setProviderNotice({
          tone: 'amber',
          badge: res.statusLabel ?? (res.betaFailure ? 'Beta/Unavailable' : undefined),
          text: res.message || 'واجهة Tenrai (Beta) غير متاحة مؤقتاً.',
        });
        void onRefreshProviderStatus?.();
        return;
      }

      const tenraiEps = res.episodes ?? [];
      const mergedEps = [...anime.episodes];

      for (const tep of tenraiEps) {
        const existingIdx = mergedEps.findIndex(
          (e) => e.episodeNumber === tep.episodeNumber
        );
        if (existingIdx >= 0) {
          const prev = mergedEps[existingIdx];
          mergedEps[existingIdx] = {
            ...prev,
            title: prev.title || tep.title,
            alternativeTitle: prev.alternativeTitle || tep.alternativeTitle,
            airDate: prev.airDate || tep.airDate,
            stillUrl: prev.stillUrl || tep.stillUrl,
            ratingsByProvider: {
              ...prev.ratingsByProvider,
              ...tep.ratingsByProvider,
            },
            lastUpdatedAt: new Date().toISOString(),
          };
        } else {
          mergedEps.push(tep);
        }
      }

      const updated: NormalizedAnimeRecord = {
        ...anime,
        tenraiId: res.tenraiId ?? anime.tenraiId,
        malId: res.tenraiId ?? anime.malId,
        sourceLinks: {
          ...anime.sourceLinks,
          ...(res.sourceUrl ? { tenrai: res.sourceUrl } : {}),
        },
        episodes: mergedEps.sort((a, b) => a.episodeNumber - b.episodeNumber),
        ratingsByProvider: res.seriesRating
          ? {
              ...anime.ratingsByProvider,
              tenrai: res.seriesRating,
            }
          : anime.ratingsByProvider,
        lastSyncedAt: new Date().toISOString(),
      };

      onSaveAnimeRecord(updated);
      onSelectAnime(updated);
      setActiveProvider('tenrai');
      setProviderNotice({
        tone: 'emerald',
        text: `تم استيراد بيانات ${tenraiEps.length} حلقة من Tenrai (MAL) بنجاح.`,
        subtext: res.episodeNote ?? undefined,
      });
      void onRefreshProviderStatus?.();
    } catch (err: unknown) {
      setProviderNotice({
        tone: 'amber',
        badge: 'Beta/Unavailable',
        text:
          err instanceof Error
            ? err.message
            : 'فشل استيراد بيانات Tenrai (Beta).',
      });
      void onRefreshProviderStatus?.();
    } finally {
      setTenraiLoading(false);
    }
  };

  const handleImdbLocalMatch = async () => {
    setImdbLoading(true);
    setProviderNotice(null);
    try {
      const res = await enrichAnimeWithImdbLocalDataset(anime);
      if (!res.available) {
        setProviderNotice({
          tone: 'amber',
          text:
            res.message ||
            'فهرس IMDb المحلي غير مستورد بعد. انتقل إلى «إدارة مصادر البيانات» لاستيراد ملفات datasets.imdbws.com.',
        });
        return;
      }
      if (!res.matched || !res.imdbId) {
        setProviderNotice({
          tone: 'amber',
          text: res.message || 'لم يتم العثور على تطابق في فهرس IMDb المحلي.',
        });
        return;
      }

      const now = new Date().toISOString();
      const imdbEps = res.episodes ?? [];
      // Only match season 1 (or single-season entries) to avoid cross-season ambiguity
      const s1Map = new Map<number, (typeof imdbEps)[number]>();
      for (const ep of imdbEps) {
        if (ep.seasonNumber === 1 || !s1Map.has(ep.episodeNumber)) {
          s1Map.set(ep.episodeNumber, ep);
        }
      }

      let ratedMatches = 0;
      const mergedEps: NormalizedEpisodeRecord[] = anime.episodes.map((ep) => {
        const hit = s1Map.get(ep.episodeNumber);
        if (!hit) return ep;
        const score10 =
          typeof hit.averageRating === 'number'
            ? Number(hit.averageRating.toFixed(2))
            : null;
        if (score10 !== null) ratedMatches += 1;

        return {
          ...ep,
          lastUpdatedAt: now,
          ratingsByProvider: {
            ...ep.ratingsByProvider,
            imdb: {
              provider: 'imdb',
              originalScore: score10,
              originalScale: 10,
              normalizedScore10: score10,
              voteCount: hit.numVotes ?? null,
              retrievedAt: now,
              sourceUrl: hit.sourceUrl,
              sourceIdentifier: hit.tconst,
              status: score10 !== null ? 'imported' : 'missing',
            },
          },
        };
      });

      const updated: NormalizedAnimeRecord = {
        ...anime,
        imdbId: res.imdbId,
        sourceLinks: {
          ...anime.sourceLinks,
          imdb: `https://www.imdb.com/title/${res.imdbId}/`,
        },
        episodes: mergedEps,
        ratingsByProvider: res.seriesRating
          ? {
              ...anime.ratingsByProvider,
              imdb: res.seriesRating,
            }
          : anime.ratingsByProvider,
        lastSyncedAt: now,
      };

      onSaveAnimeRecord(updated);
      onSelectAnime(updated);
      setActiveProvider('imdb');
      setProviderNotice({
        tone: 'gold',
        text: `تمت المطابقة مع فهرس IMDb المحلي (${res.imdbId} · ثقة ${Math.round(
          (res.confidence ?? 0) * 100
        )}%) — ${ratedMatches} حلقة بتقييم IMDb.`,
        subtext: res.attribution,
      });
    } catch (err: unknown) {
      setProviderNotice({
        tone: 'amber',
        text:
          err instanceof Error
            ? err.message
            : 'تعذرت مطابقة الأنمي مع فهرس IMDb المحلي.',
      });
    } finally {
      setImdbLoading(false);
    }
  };

  const handleUpdateEpisodeRating = (
    epId: string,
    rawScore: string,
    provider: ProviderId
  ) => {
    const trimmed = rawScore.trim();
    const numeric =
      trimmed === ''
        ? null
        : Math.min(10, Math.max(0, Number(trimmed) || 0));
    const now = new Date().toISOString();

    const updated: NormalizedAnimeRecord = {
      ...anime,
      episodes: anime.episodes.map((ep) => {
        if (ep.id !== epId) return ep;
        return {
          ...ep,
          lastUpdatedAt: now,
          ratingsByProvider: {
            ...ep.ratingsByProvider,
            [provider]: {
              provider,
              originalScore: numeric,
              originalScale: 10,
              normalizedScore10: numeric,
              voteCount: ep.ratingsByProvider[provider]?.voteCount ?? null,
              retrievedAt: now,
              status: numeric === null ? 'missing' : 'manual_override',
              manualOverrideScore: numeric,
            },
          },
        };
      }),
    };
    onSaveAnimeRecord(updated);
    onSelectAnime(updated);
  };

  const handleUpdateEpisodeTitle = (epId: string, title: string) => {
    const updated: NormalizedAnimeRecord = {
      ...anime,
      episodes: anime.episodes.map((ep) =>
        ep.id === epId
          ? { ...ep, title, lastUpdatedAt: new Date().toISOString() }
          : ep
      ),
    };
    onSaveAnimeRecord(updated);
    onSelectAnime(updated);
  };

  const handleUpdateEpisodeStill = (epId: string, stillUrl: string) => {
    const updated: NormalizedAnimeRecord = {
      ...anime,
      episodes: anime.episodes.map((ep) =>
        ep.id === epId
          ? { ...ep, stillUrl, lastUpdatedAt: new Date().toISOString() }
          : ep
      ),
    };
    onSaveAnimeRecord(updated);
    onSelectAnime(updated);
  };

  const handleAddManualEpisode = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.max(1, Number(manualEpNum) || 1);
    const ratingVal =
      manualEpRating.trim() === ''
        ? null
        : Math.min(10, Math.max(0, Number(manualEpRating) || 0));
    const newEp = createManualEpisodeRecord(
      anime.internalId,
      1,
      num,
      manualEpTitle,
      ratingVal,
      activeProvider
    );
    const updated: NormalizedAnimeRecord = {
      ...anime,
      episodes: [...anime.episodes, newEp].sort(
        (a, b) => a.episodeNumber - b.episodeNumber
      ),
    };
    onSaveAnimeRecord(updated);
    onSelectAnime(updated);
    setManualEpTitle('');
    setManualEpRating('');
  };

  const toggleSelectEp = (id: string) => {
    setSelectedEpIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectRange = () => {
    const s = Math.max(1, Number(rangeStart) || 1);
    const e = Math.max(s, Number(rangeEnd) || s);
    setSelectedEpIds(
      anime.episodes
        .filter((ep) => ep.episodeNumber >= s && ep.episodeNumber <= e)
        .map((ep) => ep.id)
    );
  };

  const selectTopRated = (n: number) => {
    const withScores = anime.episodes
      .map((ep) => ({
        ep,
        score: getEffectiveScore10(ep.ratingsByProvider[activeProvider]),
      }))
      .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
      .slice(0, n)
      .map((x) => x.ep.id);
    setSelectedEpIds(withScores);
  };

  const selectedEpisodesList = anime.episodes.filter((ep) =>
    selectedEpIds.includes(ep.id)
  );

  return (
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Anime Hero Overview */}
      <section className="rounded-2xl bg-[#181B22] border border-white/8 p-5 sm:p-6 flex flex-col lg:flex-row gap-6">
        <div className="space-y-2 shrink-0 mx-auto lg:mx-0">
          <div className="w-36 h-52 rounded-xl overflow-hidden bg-[#101318] border border-white/10">
            {anime.posterUrl && (
              <img
                src={anime.posterUrl}
                alt={anime.titleEn || anime.titleRomaji}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            )}
          </div>
          {/* Local Poster / Backdrop Replace Buttons */}
          <div className="flex flex-col gap-1.5 w-36">
            <label className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-[#101318] hover:bg-[#1E222B] border border-white/10 text-[11px] font-semibold text-white cursor-pointer">
              <Upload className="w-3 h-3 text-[#D4AF37]" />
              <span>استبدال البوستر</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  handleLocalImageUpload(file, 'poster', (dataUrl) => {
                    const updated = {
                      ...anime,
                      posterUrl: dataUrl,
                      coverUrl: dataUrl,
                    };
                    onSaveAnimeRecord(updated);
                    onSelectAnime(updated);
                  });
                }}
                className="sr-only"
              />
            </label>
            <label className="inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg bg-[#101318] hover:bg-[#1E222B] border border-white/10 text-[11px] font-semibold text-[#CCCAC5] hover:text-white cursor-pointer">
              <ImageIcon className="w-3 h-3 text-[#FF1A75]" />
              <span>رفع خلفية الأنمي</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  handleLocalImageUpload(file, 'background', (dataUrl) => {
                    const updated = { ...anime, backdropUrl: dataUrl };
                    onSaveAnimeRecord(updated);
                    onSelectAnime(updated);
                  });
                }}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-black text-white">
                {anime.titleAr || anime.titleEn || anime.titleRomaji}
              </h1>
              <div
                className="text-xs text-[#CCCAC5] mt-1 flex flex-wrap items-center gap-2"
                dir="ltr"
              >
                <span>{anime.titleEn}</span>
                {anime.titleRomaji && anime.titleRomaji !== anime.titleEn && (
                  <>
                    <span>·</span>
                    <span>{anime.titleRomaji}</span>
                  </>
                )}
                {anime.titleNative && (
                  <>
                    <span>·</span>
                    <span>{anime.titleNative}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleFavorite(anime.internalId)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  isFav
                    ? 'bg-[#E60066]/20 border-[#E60066] text-[#FF1A75]'
                    : 'bg-[#101318] border-white/10 text-[#CCCAC5] hover:text-white'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                <span>{isFav ? 'في المفضلة' : 'مفضلة'}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleTenraiEnrich()}
                disabled={tenraiLoading}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#101318] hover:bg-[#1E222B] border border-[#D4AF37]/40 text-xs font-bold text-[#D4AF37] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${tenraiLoading ? 'animate-spin' : ''}`}
                />
                <span>استيراد تقييمات الحلقات من Tenrai (MAL)</span>
              </button>

              <button
                type="button"
                onClick={() => void handleImdbLocalMatch()}
                disabled={imdbLoading}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#101318] hover:bg-[#1E222B] border border-white/15 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                <Database
                  className={`w-3.5 h-3.5 text-[#E60066] ${
                    imdbLoading ? 'animate-pulse' : ''
                  }`}
                />
                <span>مطابقة مع فهرس IMDb المحلي</span>
              </button>

              <button
                type="button"
                onClick={() => setImdbJsonModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#101318] hover:bg-[#1E222B] border border-[#D4AF37]/45 text-xs font-bold text-[#D4AF37] cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5" />
                <span>استيراد IMDb JSON</span>
              </button>
            </div>
          </div>

          {anime.synopsis && (
            <p className="text-xs text-[#CCCAC5] leading-relaxed line-clamp-3">
              {anime.synopsis}
            </p>
          )}

          {/* Metadata & External Links */}
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#CCCAC5]">
            <span>{anime.format || 'TV'}</span>
            <span>·</span>
            <span>{anime.releaseYear ?? '—'}</span>
            <span>·</span>
            <span>{anime.studios.join(', ') || 'استوديو غير محدد'}</span>
            <span>·</span>
            <span>{anime.genres.slice(0, 4).join(' · ')}</span>
            {anime.sourceLinks.anilist && (
              <>
                <span>·</span>
                <a
                  href={anime.sourceLinks.anilist}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#D4AF37] hover:underline"
                >
                  <span>AniList</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </>
            )}
            {anime.sourceLinks.tenrai && (
              <>
                <span>·</span>
                <a
                  href={anime.sourceLinks.tenrai}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#D4AF37] hover:underline"
                >
                  <span>MAL</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </>
            )}
            {anime.sourceLinks.imdb && (
              <>
                <span>·</span>
                <a
                  href={anime.sourceLinks.imdb}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#D4AF37] hover:underline"
                >
                  <span>IMDb ({anime.imdbId})</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </>
            )}
          </div>

          {/* Active Provider Series Metadata Card */}
          <div className="rounded-xl bg-[#101318] border border-white/8 px-3.5 py-2.5 flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="text-[#CCCAC5] ml-1">المصدر النشط:</span>
              <strong className="text-[#D4AF37]">
                {PROVIDER_LABELS[activeProvider].nameAr}
              </strong>
            </div>
            <div>
              <span className="text-[#CCCAC5] ml-1">التقييم الأصلي للسلسلة:</span>
              <strong className="text-white tabular-nums" dir="ltr">
                {activeSeriesRating?.originalScore !== null &&
                activeSeriesRating?.originalScore !== undefined
                  ? `${activeSeriesRating.originalScore} / ${activeSeriesRating.originalScale}`
                  : '—'}
              </strong>
            </div>
            <div>
              <span className="text-[#CCCAC5] ml-1">الموحد (10):</span>
              <strong className="text-white tabular-nums">
                {activeSeriesRating?.normalizedScore10 !== null &&
                activeSeriesRating?.normalizedScore10 !== undefined
                  ? activeSeriesRating.normalizedScore10.toFixed(2)
                  : '—'}
              </strong>
            </div>
            <div>
              <span className="text-[#CCCAC5] ml-1">الأصوات:</span>
              <strong className="text-white tabular-nums">
                {activeSeriesRating?.voteCount !== null &&
                activeSeriesRating?.voteCount !== undefined
                  ? activeSeriesRating.voteCount.toLocaleString('en-US')
                  : '—'}
              </strong>
            </div>
            {activeSeriesRating?.sourceIdentifier && (
              <div className="text-[#CCCAC5]" dir="ltr">
                ID: {activeSeriesRating.sourceIdentifier}
              </div>
            )}
          </div>

          {/* Editable Arabic Title for Infographics */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <label
              htmlFor="arabic-title-override"
              className="text-xs font-semibold text-[#CCCAC5]"
            >
              الاسم العربي للإنفوجرافيك:
            </label>
            <input
              id="arabic-title-override"
              type="text"
              value={editingTitleAr}
              onChange={(e) => setEditingTitleAr(e.target.value)}
              placeholder="اكتب الاسم العربي المعتمد..."
              className="w-64 rounded-lg bg-[#101318] border border-white/12 px-3 py-1.5 text-xs text-white"
            />
            <button
              type="button"
              onClick={handleSaveArabicTitle}
              className="px-3 py-1.5 rounded-lg bg-[#1E222B] hover:bg-[#E60066] text-xs font-bold text-white border border-white/10 cursor-pointer"
            >
              حفظ الاسم
            </button>
          </div>

          {providerNotice && (
            <div
              role="status"
              className={`text-xs rounded-lg px-3 py-2 border ${
                providerNotice.tone === 'emerald'
                  ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30'
                  : providerNotice.tone === 'gold'
                  ? 'text-[#D4AF37] bg-[#101318] border-[#D4AF37]/30'
                  : 'text-amber-300 bg-amber-500/10 border-amber-500/30'
              }`}
            >
              <div className="flex items-center gap-2 flex-wrap">
                {providerNotice.badge && (
                  <span
                    dir="ltr"
                    className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/35 text-[10px] font-bold text-amber-200 shrink-0"
                  >
                    {providerNotice.badge}
                  </span>
                )}
                <span>{providerNotice.text}</span>
              </div>
              {providerNotice.subtext && (
                <div className="text-[11px] text-[#CCCAC5] mt-0.5">
                  {providerNotice.subtext}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Related Seasons / Sequels / Movies */}
      {anime.relations.length > 0 && (
        <section className="rounded-2xl bg-[#181B22] border border-white/8 p-4 space-y-3">
          <h2 className="text-xs font-bold text-[#D4AF37] flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5" />
            <span>
              المواسم والأجزاء والأفلام المرتبطة ({anime.relations.length})
            </span>
          </h2>
          <div className="flex flex-wrap gap-2">
            {anime.relations.slice(0, 10).map((rel) => (
              <button
                key={rel.id}
                type="button"
                onClick={async () => {
                  if (!rel.anilistId) return;
                  const details = await fetchAniListAnimeDetails(rel.anilistId);
                  onSaveAnimeRecord(details);
                  onSelectAnime(details);
                  setEditingTitleAr(details.titleAr);
                  setSelectedEpIds([]);
                }}
                className="px-3 py-1.5 rounded-xl bg-[#101318] hover:bg-[#1E222B] border border-white/8 text-xs text-white cursor-pointer"
              >
                <span className="text-[#D4AF37] ml-1">{rel.relationType}:</span>
                <span>{rel.titleEn || rel.titleRomaji}</span>
                {rel.format ? ` (${rel.format})` : ''}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Episode Selection & Infographic Action Bar */}
      <section className="rounded-2xl bg-[#181B22] border border-white/8 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-semibold text-[#CCCAC5]">
              مصدر التقييم النشط:
            </label>
            <select
              value={activeProvider}
              onChange={(e) => setActiveProvider(e.target.value as ProviderId)}
              className="rounded-lg bg-[#101318] border border-white/12 px-3 py-1.5 text-xs font-bold text-white"
            >
              {(['anilist', 'tenrai', 'imdb', 'custom'] as ProviderId[]).map(
                (pid) => (
                  <option key={pid} value={pid}>
                    {PROVIDER_LABELS[pid].nameAr}
                  </option>
                )
              )}
            </select>

            <input
              type="text"
              value={epSearch}
              onChange={(e) => setEpSearch(e.target.value)}
              placeholder="تصفية الحلقات..."
              className="w-40 rounded-lg bg-[#101318] border border-white/10 px-3 py-1.5 text-xs text-white"
            />

            <select
              value={epSort}
              onChange={(e) =>
                setEpSort(e.target.value as 'ep_asc' | 'ep_desc' | 'rating_desc')
              }
              className="rounded-lg bg-[#101318] border border-white/10 px-2.5 py-1.5 text-xs text-white"
            >
              <option value="ep_asc">ترتيب الحلقات تصاعدي</option>
              <option value="ep_desc">ترتيب الحلقات تنازلي</option>
              <option value="rating_desc">الأعلى تقييماً أولاً</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setSelectedEpIds(filteredEpisodes.map((e) => e.id))
              }
              className="px-2.5 py-1.5 rounded-lg bg-[#101318] border border-white/10 text-xs text-[#CCCAC5] hover:text-white cursor-pointer"
            >
              تحديد الكل ({filteredEpisodes.length})
            </button>
            <button
              type="button"
              onClick={() => selectTopRated(5)}
              className="px-2.5 py-1.5 rounded-lg bg-[#101318] border border-white/10 text-xs text-[#D4AF37] cursor-pointer"
            >
              أفضل 5
            </button>
            <div className="flex items-center gap-1 text-xs">
              <input
                type="number"
                min={1}
                value={rangeStart}
                onChange={(e) => setRangeStart(e.target.value)}
                className="w-12 rounded bg-[#101318] border border-white/10 px-1.5 py-1 text-xs text-white tabular-nums"
                aria-label="من حلقة"
              />
              <span>-</span>
              <input
                type="number"
                min={1}
                value={rangeEnd}
                onChange={(e) => setRangeEnd(e.target.value)}
                className="w-12 rounded bg-[#101318] border border-white/10 px-1.5 py-1 text-xs text-white tabular-nums"
                aria-label="إلى حلقة"
              />
              <button
                type="button"
                onClick={selectRange}
                className="px-2 py-1 rounded bg-[#1E222B] text-xs text-white cursor-pointer"
              >
                نطاق
              </button>
            </div>
            {selectedEpIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedEpIds([])}
                className="text-xs text-[#FF1A75] cursor-pointer"
              >
                مسح التحديد ({selectedEpIds.length})
              </button>
            )}
          </div>
        </div>

        {/* Send to Editor CTAs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/8">
          <div className="text-xs text-[#CCCAC5]">
            تم تحديد{' '}
            <strong className="text-white tabular-nums">
              {selectedEpisodesList.length}
            </strong>{' '}
            حلقة. يتم نقل التقييمات الخاصة بالمصدر ({PROVIDER_LABELS[activeProvider].nameAr}) فقط دون خلط صامت، والحلقات بدون تقييم تظهر كـ «—» أو يمكنك إدخالها يدوياً أدناه.
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={selectedEpisodesList.length === 0}
              onClick={() =>
                onSendEpisodesToEditor(
                  anime,
                  selectedEpisodesList,
                  activeProvider,
                  selectedEpisodesList.length === 1
                    ? 'single_episode'
                    : 'anime_episode_list'
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E60066] hover:bg-[#FF1A75] text-xs font-bold text-white cursor-pointer disabled:opacity-40"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>إنشاء إنفوجرافيك للحلقات المحددة</span>
            </button>
            <button
              type="button"
              disabled={selectedEpisodesList.length < 3}
              onClick={() =>
                onSendEpisodesToEditor(
                  anime,
                  selectedEpisodesList,
                  activeProvider,
                  'top_episodes'
                )
              }
              className="px-4 py-2 rounded-xl bg-[#D4AF37] text-xs font-extrabold text-[#101318] cursor-pointer disabled:opacity-40"
            >
              قائمة أعلى الحلقات
            </button>
          </div>
        </div>

        {/* Episodes Table with inline manual editing & episode still upload */}
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/10 text-[#CCCAC5]">
                <th className="py-2.5 px-2 w-8">تحديد</th>
                <th className="py-2.5 px-2 w-16">الحلقة</th>
                <th className="py-2.5 px-2 w-24">صورة الحلقة</th>
                <th className="py-2.5 px-2">عنوان الحلقة</th>
                <th className="py-2.5 px-2 w-28">تاريخ العرض</th>
                <th className="py-2.5 px-2 w-40">
                  تقييم ({PROVIDER_LABELS[activeProvider].nameAr})
                </th>
                <th className="py-2.5 px-2 w-28">حالة البيانات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {filteredEpisodes.map((ep) => {
                const isSelected = selectedEpIds.includes(ep.id);
                const ratingInfo = ep.ratingsByProvider[activeProvider];
                const score10 = getEffectiveScore10(ratingInfo);
                const status: DataOriginStatus =
                  ratingInfo?.status ?? 'missing';

                return (
                  <tr key={ep.id} className="hover:bg-[#101318]/60">
                    <td className="py-2 px-2">
                      <button
                        type="button"
                        onClick={() => toggleSelectEp(ep.id)}
                        aria-label={`تحديد الحلقة ${ep.episodeNumber}`}
                        className="text-[#CCCAC5] hover:text-white cursor-pointer"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-[#E60066]" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </td>
                    <td className="py-2 px-2 font-bold text-[#D4AF37] tabular-nums">
                      EP {ep.episodeNumber}
                    </td>
                    <td className="py-2 px-2">
                      <div className="flex items-center gap-1.5">
                        {ep.stillUrl ? (
                          <img
                            src={ep.stillUrl}
                            alt={`EP ${ep.episodeNumber}`}
                            referrerPolicy="no-referrer"
                            className="w-10 h-7 rounded object-cover border border-white/10 shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-7 rounded bg-[#101318] border border-white/10 shrink-0" />
                        )}
                        <label
                          title={`رفع صورة للحلقة ${ep.episodeNumber}`}
                          className="p-1 rounded bg-[#101318] hover:bg-[#1E222B] border border-white/10 text-[#CCCAC5] hover:text-white cursor-pointer"
                        >
                          <Upload className="w-3 h-3" />
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              handleLocalImageUpload(file, 'episode', (url) =>
                                handleUpdateEpisodeStill(ep.id, url)
                              );
                            }}
                            className="sr-only"
                          />
                        </label>
                      </div>
                    </td>
                    <td className="py-2 px-2">
                      <input
                        type="text"
                        value={ep.title}
                        onChange={(e) =>
                          handleUpdateEpisodeTitle(ep.id, e.target.value)
                        }
                        placeholder={`الحلقة ${ep.episodeNumber}`}
                        className="w-full rounded bg-[#101318] border border-white/10 px-2.5 py-1 text-xs text-white"
                      />
                    </td>
                    <td className="py-2 px-2 text-[#CCCAC5] tabular-nums">
                      {ep.airDate || '—'}
                    </td>
                    <td className="py-2 px-2">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          max={10}
                          step={0.01}
                          placeholder="—"
                          value={score10 === null ? '' : score10}
                          onChange={(e) =>
                            handleUpdateEpisodeRating(
                              ep.id,
                              e.target.value,
                              activeProvider
                            )
                          }
                          className="w-20 rounded bg-[#101318] border border-white/12 px-2 py-1 text-xs font-bold text-white tabular-nums"
                        />
                        {ratingInfo?.originalScale === 5 &&
                          ratingInfo.originalScore !== null && (
                            <span
                              className="text-[10px] text-[#D4AF37] tabular-nums"
                              dir="ltr"
                            >
                              ({ratingInfo.originalScore}/5)
                            </span>
                          )}
                        {ratingInfo?.voteCount !== null &&
                          ratingInfo?.voteCount !== undefined && (
                            <span className="text-[10px] text-[#CCCAC5] tabular-nums">
                              {ratingInfo.voteCount.toLocaleString('en-US')} صوت
                            </span>
                          )}
                      </div>
                    </td>
                    <td className="py-2 px-2">
                      <span
                        className={
                          status === 'imported'
                            ? 'text-emerald-400 font-semibold'
                            : status === 'manual_override'
                            ? 'text-[#D4AF37] font-semibold'
                            : 'text-[#CCCAC5]/60'
                        }
                      >
                        {ORIGIN_LABELS[status]}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Quick pick from saved local assets for anime poster */}
        {savedAssets.length > 0 && (
          <div className="pt-3 border-t border-white/8 space-y-2">
            <div className="text-xs font-bold text-[#CCCAC5]">
              تعيين بوستر الأنمي من مكتبة الصور المحلية ({savedAssets.length}):
            </div>
            <div className="flex flex-wrap gap-2">
              {savedAssets.slice(0, 12).map((asset) => (
                <button
                  key={asset.id}
                  type="button"
                  onClick={() => {
                    const updated = {
                      ...anime,
                      posterUrl: asset.dataUrl,
                      coverUrl: asset.dataUrl,
                    };
                    onSaveAnimeRecord(updated);
                    onSelectAnime(updated);
                  }}
                  title={asset.name}
                  className="w-12 h-14 rounded-lg overflow-hidden border border-white/15 hover:border-[#E60066] cursor-pointer"
                >
                  <img
                    src={asset.dataUrl}
                    alt={asset.name}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Add Manual Episode Form */}
        <form
          onSubmit={handleAddManualEpisode}
          className="pt-4 border-t border-white/8 flex flex-wrap items-end gap-2.5"
        >
          <div>
            <label className="block text-[11px] text-[#CCCAC5] mb-1">
              رقم الحلقة
            </label>
            <input
              type="number"
              min={1}
              value={manualEpNum}
              onChange={(e) => setManualEpNum(e.target.value)}
              className="w-20 rounded-lg bg-[#101318] border border-white/12 px-2.5 py-1.5 text-xs text-white tabular-nums"
            />
          </div>
          <div className="flex-1 min-w-[180px]">
            <label className="block text-[11px] text-[#CCCAC5] mb-1">
              عنوان الحلقة اليدوي
            </label>
            <input
              type="text"
              value={manualEpTitle}
              onChange={(e) => setManualEpTitle(e.target.value)}
              placeholder="مثال: نهاية الكسوف"
              className="w-full rounded-lg bg-[#101318] border border-white/12 px-3 py-1.5 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-[#CCCAC5] mb-1">
              التقييم ({PROVIDER_LABELS[activeProvider].nameAr})
            </label>
            <input
              type="number"
              step={0.1}
              min={0}
              max={10}
              placeholder="9.8"
              value={manualEpRating}
              onChange={(e) => setManualEpRating(e.target.value)}
              className="w-24 rounded-lg bg-[#101318] border border-white/12 px-2.5 py-1.5 text-xs text-white tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#1E222B] hover:bg-[#E60066] border border-white/10 text-xs font-bold text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة حلقة يدوياً</span>
          </button>
        </form>
      </section>

      <ImdbJsonImportModal
        open={imdbJsonModalOpen}
        defaultAnimeTitle={anime.titleAr || anime.titleEn || anime.titleRomaji}
        showMergeModeSelector
        onApply={handleApplyImdbJson}
        onClose={() => setImdbJsonModalOpen(false)}
      />
    </main>
  );
};
