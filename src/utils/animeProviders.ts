import type {
  AnimeRelationItem,
  ImdbDatasetStatus,
  NormalizedAnimeRecord,
  NormalizedEpisodeRecord,
  ProviderConfigState,
  ProviderId,
  SearchFilters,
} from '../types/anime';

interface AniListMediaRaw {
  id: number;
  idMal?: number | null;
  title?: {
    romaji?: string | null;
    english?: string | null;
    native?: string | null;
  };
  synonyms?: string[];
  description?: string | null;
  coverImage?: {
    extraLarge?: string | null;
    large?: string | null;
  };
  bannerImage?: string | null;
  genres?: string[];
  tags?: Array<{ name: string; isMediaSpoiler?: boolean }>;
  startDate?: {
    year?: number | null;
    month?: number | null;
    day?: number | null;
  };
  season?: string | null;
  seasonYear?: number | null;
  episodes?: number | null;
  format?: string | null;
  averageScore?: number | null;
  popularity?: number | null;
  siteUrl?: string | null;
  studios?: { nodes?: Array<{ name: string }> };
  streamingEpisodes?: Array<{
    title?: string | null;
    thumbnail?: string | null;
    url?: string | null;
  }>;
  airingSchedule?: {
    nodes?: Array<{ episode: number; airingAt: number }>;
  };
  relations?: {
    edges?: Array<{
      relationType: string;
      node?: {
        id: number;
        type: string;
        format?: string | null;
        seasonYear?: number | null;
        title?: {
          romaji?: string | null;
          english?: string | null;
          native?: string | null;
        };
        coverImage?: { large?: string | null };
      };
    }>;
  };
}

export interface TenraiAnimeRaw {
  mal_id: number;
  url?: string;
  title?: string;
  title_english?: string | null;
  title_japanese?: string | null;
  title_synonyms?: string[];
  type?: string | null;
  episodes?: number | null;
  score?: number | null;
  scored_by?: number | null;
  popularity?: number | null;
  synopsis?: string | null;
  year?: number | null;
  season?: string | null;
  images?: {
    jpg?: {
      image_url?: string | null;
      large_image_url?: string | null;
    };
  };
  genres?: Array<{ name: string }>;
  studios?: Array<{ name: string }>;
  aired?: { from?: string | null };
}

export interface TenraiEpisodeRaw {
  mal_id: number;
  url?: string | null;
  title?: string | null;
  title_japanese?: string | null;
  title_romanji?: string | null;
  aired?: string | null;
  score?: number | null;
  images?: { jpg?: { image_url?: string | null } };
}

export type TenraiStatusLabel = 'Beta/Online' | 'Beta/Unavailable';

export interface TenraiAvailabilityState {
  status: 'available' | 'unavailable';
  statusLabel: TenraiStatusLabel;
  lastError: string | null;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
}

export interface TenraiAnimeFetchResult {
  available: boolean;
  betaFailure?: boolean;
  statusLabel: TenraiStatusLabel;
  message?: string;
  episodeNote?: string | null;
  anime: NormalizedAnimeRecord | null;
}

export interface TenraiEnrichResult {
  available: boolean;
  betaFailure?: boolean;
  statusLabel?: TenraiStatusLabel;
  message?: string;
  episodeNote?: string | null;
  tenraiId?: number;
  seriesRating?: NormalizedAnimeRecord['ratingsByProvider']['tenrai'];
  episodes?: NormalizedEpisodeRecord[];
  sourceUrl?: string;
}

export interface TenraiAdapterOptions {
  baseUrl?: string;
  mode?: 'proxy' | 'direct';
  fetcher?: typeof fetch;
  cacheTtlMs?: number;
  timeoutMs?: number;
}

// Client-side TTL caches (5 min)
const searchCache = new Map<
  string,
  { expiresAt: number; payload: ProviderSearchResult }
>();
const detailCache = new Map<
  number,
  { expiresAt: number; record: NormalizedAnimeRecord }
>();

export interface ProviderSearchResult {
  items: NormalizedAnimeRecord[];
  pageInfo: {
    total: number;
    currentPage: number;
    lastPage: number;
    hasNextPage: boolean;
  };
  available?: boolean;
  statusLabel?: TenraiStatusLabel;
  betaNotice?: string;
}

function cleanSynopsis(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

export function normalizeAniListMedia(
  media: AniListMediaRaw
): NormalizedAnimeRecord {
  const now = new Date().toISOString();
  const internalId = `anilist-${media.id}`;
  const score100 =
    typeof media.averageScore === 'number' ? media.averageScore : null;
  const score10 =
    score100 !== null ? Number((score100 / 10).toFixed(2)) : null;

  const airingMap = new Map<number, string>();
  for (const node of media.airingSchedule?.nodes ?? []) {
    if (node.episode && node.airingAt) {
      airingMap.set(
        node.episode,
        new Date(node.airingAt * 1000).toISOString().slice(0, 10)
      );
    }
  }

  const streamEps = media.streamingEpisodes ?? [];
  const totalEpCount = Math.max(
    media.episodes ?? 0,
    streamEps.length,
    airingMap.size
  );

  // Never fabricate episode titles or episode ratings when absent
  const episodes: NormalizedEpisodeRecord[] = [];
  const cap = Math.min(totalEpCount, 120);
  for (let num = 1; num <= cap; num++) {
    const streamMatch = streamEps[num - 1];
    let parsedTitle = '';
    if (streamMatch?.title) {
      const parts = streamMatch.title.split(/\s+-\s+/);
      parsedTitle =
        parts.length > 1 ? parts.slice(1).join(' - ') : streamMatch.title;
    }
    episodes.push({
      id: `${internalId}-s1-e${num}`,
      animeInternalId: internalId,
      seasonNumber: 1,
      episodeNumber: num,
      title: parsedTitle,
      alternativeTitle: '',
      airDate: airingMap.get(num) ?? '',
      stillUrl: streamMatch?.thumbnail ?? '',
      ratingsByProvider: {},
      isManual: false,
      lastUpdatedAt: now,
    });
  }

  const relations: AnimeRelationItem[] = (media.relations?.edges ?? [])
    .filter((edge) => edge.node && edge.node.type === 'ANIME')
    .map((edge) => ({
      id: `anilist-${edge.node!.id}`,
      anilistId: edge.node!.id,
      relationType: edge.relationType,
      titleRomaji: edge.node!.title?.romaji ?? '',
      titleEn: edge.node!.title?.english ?? '',
      titleNative: edge.node!.title?.native ?? '',
      format: edge.node!.format ?? '',
      seasonYear: edge.node!.seasonYear ?? undefined,
      coverImage: edge.node!.coverImage?.large ?? undefined,
    }));

  const arabicSynonym = (media.synonyms ?? []).find((s) =>
    /[\u0600-\u06FF]/.test(s)
  );
  const releaseYear = media.seasonYear ?? media.startDate?.year ?? null;

  return {
    internalId,
    anilistId: media.id,
    malId: media.idMal ?? undefined,
    tenraiId: media.idMal ?? undefined,
    titleEn: media.title?.english ?? '',
    titleRomaji: media.title?.romaji ?? '',
    titleNative: media.title?.native ?? '',
    titleAr: arabicSynonym ?? '',
    alternativeTitles: media.synonyms ?? [],
    synopsis: cleanSynopsis(media.description),
    posterUrl:
      media.coverImage?.extraLarge ?? media.coverImage?.large ?? '',
    coverUrl: media.coverImage?.large ?? '',
    backdropUrl: media.bannerImage ?? '',
    genres: media.genres ?? [],
    tags: (media.tags ?? [])
      .filter((t) => !t.isMediaSpoiler)
      .slice(0, 8)
      .map((t) => t.name),
    releaseYear,
    season: media.season ?? '',
    format: media.format ?? '',
    episodeCount: media.episodes ?? null,
    studios: (media.studios?.nodes ?? []).map((s) => s.name),
    popularity: media.popularity ?? null,
    sourceLinks: {
      anilist: media.siteUrl ?? `https://anilist.co/anime/${media.id}`,
      ...(media.idMal
        ? { tenrai: `https://myanimelist.net/anime/${media.idMal}` }
        : {}),
    },
    ratingsByProvider: {
      anilist: {
        provider: 'anilist',
        originalScore: score100,
        originalScale: 100,
        normalizedScore10: score10,
        voteCount: media.popularity ?? null,
        retrievedAt: now,
        sourceUrl: media.siteUrl ?? `https://anilist.co/anime/${media.id}`,
        sourceIdentifier: `anilist:${media.id}`,
        status: score10 !== null ? 'imported' : 'missing',
      },
    },
    relations,
    episodes,
    lastSyncedAt: now,
  };
}

export function normalizeTenraiAnime(
  raw: TenraiAnimeRaw,
  rawEpisodes: TenraiEpisodeRaw[] = []
): NormalizedAnimeRecord {
  const now = new Date().toISOString();
  const internalId = `tenrai-${raw.mal_id}`;
  const score10 =
    typeof raw.score === 'number' && raw.score > 0
      ? Number(Math.min(10, Math.max(0, raw.score)).toFixed(2))
      : null;

  const totalEps = Math.max(raw.episodes ?? 0, rawEpisodes.length);
  const episodes: NormalizedEpisodeRecord[] = [];
  const epByNum = new Map<number, TenraiEpisodeRaw>();
  for (const ep of rawEpisodes) {
    if (ep.mal_id) epByNum.set(ep.mal_id, ep);
  }

  const cap = Math.min(totalEps, 120);
  for (let num = 1; num <= cap; num++) {
    const ep = epByNum.get(num);
    // Tenrai/MAL episode scores use a 1-5 scale (e.g. 4.28 / 5)
    const epScore5 =
      ep && typeof ep.score === 'number' && ep.score > 0 ? ep.score : null;
    const epNormalized10 =
      epScore5 !== null
        ? Number(Math.min(10, Math.max(0, epScore5 * 2)).toFixed(2))
        : null;

    episodes.push({
      id: `${internalId}-s1-e${num}`,
      animeInternalId: internalId,
      seasonNumber: 1,
      episodeNumber: num,
      title: ep?.title ?? '',
      alternativeTitle: ep?.title_japanese || ep?.title_romanji || '',
      airDate: ep?.aired ? ep.aired.slice(0, 10) : '',
      stillUrl: ep?.images?.jpg?.image_url ?? '',
      isManual: false,
      lastUpdatedAt: now,
      ratingsByProvider:
        epScore5 !== null
          ? {
              tenrai: {
                provider: 'tenrai',
                originalScore: epScore5,
                originalScale: 5,
                normalizedScore10: epNormalized10,
                voteCount: null,
                retrievedAt: now,
                sourceUrl:
                  ep?.url ??
                  `https://myanimelist.net/anime/${raw.mal_id}/episode/${num}`,
                sourceIdentifier: `mal:${raw.mal_id}:ep${num}`,
                status: 'imported',
              },
            }
          : {},
    });
  }

  const airedYear = raw.aired?.from ? Number(raw.aired.from.slice(0, 4)) : null;
  const releaseYear =
    raw.year ?? (airedYear && Number.isFinite(airedYear) ? airedYear : null);

  return {
    internalId,
    malId: raw.mal_id,
    tenraiId: raw.mal_id,
    titleEn: raw.title_english ?? '',
    titleRomaji: raw.title ?? '',
    titleNative: raw.title_japanese ?? '',
    titleAr: '',
    alternativeTitles: raw.title_synonyms ?? [],
    synopsis: cleanSynopsis(raw.synopsis),
    posterUrl:
      raw.images?.jpg?.large_image_url ?? raw.images?.jpg?.image_url ?? '',
    coverUrl:
      raw.images?.jpg?.image_url ?? raw.images?.jpg?.large_image_url ?? '',
    backdropUrl: '',
    genres: (raw.genres ?? []).map((g) => g.name),
    tags: [],
    releaseYear,
    season: raw.season ? raw.season.toUpperCase() : '',
    format: raw.type ? raw.type.toUpperCase() : '',
    episodeCount: raw.episodes ?? null,
    studios: (raw.studios ?? []).map((s) => s.name),
    popularity: raw.popularity ?? null,
    sourceLinks: {
      tenrai: raw.url ?? `https://myanimelist.net/anime/${raw.mal_id}`,
    },
    ratingsByProvider: {
      tenrai: {
        provider: 'tenrai',
        originalScore: score10,
        originalScale: 10,
        normalizedScore10: score10,
        voteCount: raw.scored_by ?? null,
        retrievedAt: now,
        sourceUrl: raw.url ?? `https://myanimelist.net/anime/${raw.mal_id}`,
        sourceIdentifier: `mal:${raw.mal_id}`,
        status: score10 !== null ? 'imported' : 'missing',
      },
    },
    relations: [],
    episodes,
    lastSyncedAt: now,
  };
}

function isTenraiUnavailableMessage(status?: number): string {
  if (status === 429) {
    return 'واجهة Tenrai التجريبية وصلت للحد المؤقت للطلبات (Beta/Unavailable).';
  }
  if (status && status >= 500) {
    return `خادم Tenrai التجريبي لا يستجيب حالياً (HTTP ${status} · Beta/Unavailable).`;
  }
  return 'واجهة Tenrai التجريبية غير متاحة حالياً (Beta/Unavailable) — يمكنك المتابعة بـ AniList أو التقييم اليدوي.';
}

export function createTenraiApiAdapter(options: TenraiAdapterOptions = {}) {
  const mode = options.mode ?? 'proxy';
  const baseUrl = (
    options.baseUrl ??
    (mode === 'direct' ? 'https://api.tenrai.org/v1' : '/api/providers/tenrai')
  ).replace(/\/+$/, '');
  const fetcher = options.fetcher ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const cacheTtlMs = options.cacheTtlMs ?? 5 * 60 * 1000;
  const timeoutMs = options.timeoutMs ?? 10_000;

  const adapterSearchCache = new Map<
    string,
    { expiresAt: number; payload: ProviderSearchResult }
  >();
  const adapterDetailCache = new Map<
    number,
    { expiresAt: number; anime: NormalizedAnimeRecord; episodeNote?: string | null }
  >();

  let availability: TenraiAvailabilityState = {
    status: 'available',
    statusLabel: 'Beta/Online',
    lastError: null,
    lastSuccessAt: null,
    lastFailureAt: null,
  };

  function markAvailable() {
    availability = {
      status: 'available',
      statusLabel: 'Beta/Online',
      lastError: null,
      lastSuccessAt: new Date().toISOString(),
      lastFailureAt: null,
    };
  }

  function markUnavailable(message: string) {
    availability = {
      ...availability,
      status: 'unavailable',
      statusLabel: 'Beta/Unavailable',
      lastError: message,
      lastFailureAt: new Date().toISOString(),
    };
  }

  async function safeFetchJson(
    url: string,
    init?: RequestInit
  ): Promise<
    | { ok: true; data: Record<string, unknown> }
    | { ok: false; status?: number; message: string }
  > {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetcher(url, {
        ...init,
        signal: init?.signal ?? controller.signal,
      });

      let parsed: unknown = null;
      try {
        parsed = await res.json();
      } catch {
        const msg = isTenraiUnavailableMessage(res.status);
        return { ok: false, status: res.status, message: msg };
      }

      if (!res.ok) {
        const errMsg =
          parsed &&
          typeof parsed === 'object' &&
          'message' in parsed &&
          typeof (parsed as { message?: unknown }).message === 'string'
            ? (parsed as { message: string }).message
            : isTenraiUnavailableMessage(res.status);
        return { ok: false, status: res.status, message: errMsg };
      }

      if (!parsed || typeof parsed !== 'object') {
        return {
          ok: false,
          status: res.status,
          message: isTenraiUnavailableMessage(res.status),
        };
      }

      return { ok: true, data: parsed as Record<string, unknown> };
    } catch (err: unknown) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      return {
        ok: false,
        message: isTimeout
          ? 'انتهت مهلة الاتصال بواجهة Tenrai التجريبية (Beta/Unavailable).'
          : isTenraiUnavailableMessage(),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async function search(
    query: string,
    page = 1
  ): Promise<ProviderSearchResult> {
    const trimmed = query.trim();
    const cacheKey = `${mode}:${baseUrl}:${trimmed}:${page}`;
    const cached = adapterSearchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.payload;
    }

    const res =
      mode === 'direct'
        ? await safeFetchJson(
            `${baseUrl}/anime?q=${encodeURIComponent(trimmed)}&page=${page}&limit=12&sfw=true`,
            { headers: { Accept: 'application/json' } }
          )
        : await safeFetchJson(`${baseUrl}/search`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ query: trimmed, page }),
          });

    if (!res.ok) {
      markUnavailable(res.message);
      return {
        items: [],
        pageInfo: {
          total: 0,
          currentPage: page,
          lastPage: 1,
          hasNextPage: false,
        },
        available: false,
        statusLabel: 'Beta/Unavailable',
        betaNotice: res.message,
      };
    }

    const data = res.data;
    if (mode === 'proxy' && data.available === false) {
      const notice =
        typeof data.message === 'string' && data.message
          ? data.message
          : isTenraiUnavailableMessage();
      markUnavailable(notice);
      return {
        items: [],
        pageInfo: {
          total: 0,
          currentPage: page,
          lastPage: 1,
          hasNextPage: false,
        },
        available: false,
        statusLabel: 'Beta/Unavailable',
        betaNotice: notice,
      };
    }

    const rawItems = (
      mode === 'direct' ? data.data : data.items
    ) as TenraiAnimeRaw[] | undefined;
    const items: NormalizedAnimeRecord[] = Array.isArray(rawItems)
      ? rawItems.map((raw) => normalizeTenraiAnime(raw))
      : [];

    const pagination = data.pagination as
      | {
          last_visible_page?: number;
          has_next_page?: boolean;
          items?: { total?: number };
        }
      | undefined;

    markAvailable();
    const payload: ProviderSearchResult = {
      items,
      pageInfo: {
        total: Number(pagination?.items?.total ?? items.length),
        currentPage: page,
        lastPage: Number(pagination?.last_visible_page ?? 1) || 1,
        hasNextPage: Boolean(pagination?.has_next_page),
      },
      available: true,
      statusLabel: 'Beta/Online',
    };

    adapterSearchCache.set(cacheKey, {
      expiresAt: Date.now() + cacheTtlMs,
      payload,
    });
    return payload;
  }

  async function fetchAnime(
    malId: number,
    fetchOptions: { forceRefresh?: boolean } = {}
  ): Promise<TenraiAnimeFetchResult> {
    if (!Number.isInteger(malId) || malId <= 0) {
      return {
        available: false,
        betaFailure: true,
        statusLabel: 'Beta/Unavailable',
        message: 'معرّف MAL غير صالح.',
        anime: null,
      };
    }

    const cached = adapterDetailCache.get(malId);
    if (!fetchOptions.forceRefresh && cached && cached.expiresAt > Date.now()) {
      return {
        available: true,
        statusLabel: 'Beta/Online',
        anime: cached.anime,
        episodeNote: cached.episodeNote ?? null,
      };
    }

    if (mode === 'direct') {
      let detailRes = await safeFetchJson(`${baseUrl}/anime/${malId}/full`, {
        headers: { Accept: 'application/json' },
      });
      if (!detailRes.ok) {
        detailRes = await safeFetchJson(`${baseUrl}/anime/${malId}`, {
          headers: { Accept: 'application/json' },
        });
      }
      if (!detailRes.ok || !detailRes.data.data) {
        const msg = detailRes.ok
          ? isTenraiUnavailableMessage()
          : detailRes.message;
        markUnavailable(msg);
        return {
          available: false,
          betaFailure: true,
          statusLabel: 'Beta/Unavailable',
          message: msg,
          anime: null,
        };
      }

      const episodes: TenraiEpisodeRaw[] = [];
      let episodeNote: string | null = null;
      for (let page = 1; page <= 2; page++) {
        const epRes = await safeFetchJson(
          `${baseUrl}/anime/${malId}/episodes?page=${page}`,
          { headers: { Accept: 'application/json' } }
        );
        if (!epRes.ok) {
          episodeNote = epRes.message;
          break;
        }
        const epList = epRes.data.data as TenraiEpisodeRaw[] | undefined;
        if (Array.isArray(epList)) {
          episodes.push(...epList);
        }
        const pagination = epRes.data.pagination as
          | { has_next_page?: boolean }
          | undefined;
        if (!pagination?.has_next_page) break;
      }

      markAvailable();
      const normalized = normalizeTenraiAnime(
        detailRes.data.data as TenraiAnimeRaw,
        episodes
      );
      adapterDetailCache.set(malId, {
        expiresAt: Date.now() + cacheTtlMs,
        anime: normalized,
        episodeNote,
      });
      return {
        available: true,
        statusLabel: 'Beta/Online',
        anime: normalized,
        episodeNote,
      };
    }

    const res = await safeFetchJson(`${baseUrl}/anime/${malId}`);
    if (!res.ok) {
      markUnavailable(res.message);
      return {
        available: false,
        betaFailure: true,
        statusLabel: 'Beta/Unavailable',
        message: res.message,
        anime: null,
      };
    }

    const data = res.data;
    if (data.available === false || !data.anime) {
      const msg =
        typeof data.message === 'string' && data.message
          ? data.message
          : isTenraiUnavailableMessage();
      markUnavailable(msg);
      return {
        available: false,
        betaFailure: Boolean(data.betaFailure ?? true),
        statusLabel: 'Beta/Unavailable',
        message: msg,
        anime: null,
      };
    }

    markAvailable();
    const normalized = normalizeTenraiAnime(
      data.anime as TenraiAnimeRaw,
      (Array.isArray(data.episodes) ? data.episodes : []) as TenraiEpisodeRaw[]
    );
    const episodeNote =
      typeof data.episodeNote === 'string' ? data.episodeNote : null;

    adapterDetailCache.set(malId, {
      expiresAt: Date.now() + cacheTtlMs,
      anime: normalized,
      episodeNote,
    });

    return {
      available: true,
      statusLabel: 'Beta/Online',
      anime: normalized,
      episodeNote,
    };
  }

  async function enrichAnime(
    anime: NormalizedAnimeRecord,
    enrichOptions: { forceRefresh?: boolean } = {}
  ): Promise<TenraiEnrichResult> {
    let targetMalId = anime.tenraiId ?? anime.malId;

    if (!targetMalId) {
      const queryTitle = anime.titleEn || anime.titleRomaji;
      if (!queryTitle) {
        return {
          available: false,
          statusLabel: availability.statusLabel,
          message: 'لا يوجد معرّف MAL أو عنوان إنجليزي/روماجي للبحث في Tenrai.',
        };
      }
      const searchRes = await search(queryTitle, 1);
      if (!searchRes.available && searchRes.betaNotice) {
        return {
          available: false,
          betaFailure: true,
          statusLabel: 'Beta/Unavailable',
          message: searchRes.betaNotice,
        };
      }
      targetMalId = searchRes.items[0]?.malId;
      if (!targetMalId) {
        return {
          available: false,
          statusLabel: availability.statusLabel,
          message: 'لم يتم العثور على عمل مطابق في كتالوج Tenrai.',
        };
      }
    }

    const fetched = await fetchAnime(targetMalId, enrichOptions);
    if (!fetched.available || !fetched.anime) {
      return {
        available: false,
        betaFailure: fetched.betaFailure ?? true,
        statusLabel: fetched.statusLabel,
        message: fetched.message || isTenraiUnavailableMessage(),
      };
    }

    return {
      available: true,
      statusLabel: 'Beta/Online',
      tenraiId: targetMalId,
      seriesRating: fetched.anime.ratingsByProvider.tenrai,
      episodes: fetched.anime.episodes,
      episodeNote: fetched.episodeNote ?? null,
      sourceUrl: fetched.anime.sourceLinks.tenrai,
    };
  }

  async function checkHealth(): Promise<{
    ok: boolean;
    status: 'available' | 'unavailable';
    statusLabel: TenraiStatusLabel;
    message: string;
  }> {
    const res = await search('frieren', 1);
    if (!res.available) {
      return {
        ok: false,
        status: 'unavailable',
        statusLabel: 'Beta/Unavailable',
        message: res.betaNotice || isTenraiUnavailableMessage(),
      };
    }
    return {
      ok: true,
      status: 'available',
      statusLabel: 'Beta/Online',
      message: 'تم الاتصال بواجهة Tenrai API v1 (Beta) المتوافقة مع MyAnimeList بنجاح.',
    };
  }

  return {
    search,
    fetchAnime,
    enrichAnime,
    checkHealth,
    getAvailability: (): TenraiAvailabilityState => ({ ...availability }),
    syncAvailabilityFromServer: (
      serverTenrai?: {
        status?: string;
        statusLabel?: string;
        lastError?: string | null;
        lastSuccessAt?: string | null;
        force?: boolean;
      } | null
    ) => {
      if (!serverTenrai) return;
      if (
        serverTenrai.status === 'unavailable' ||
        serverTenrai.statusLabel === 'Beta/Unavailable'
      ) {
        markUnavailable(
          serverTenrai.lastError || isTenraiUnavailableMessage()
        );
      } else if (serverTenrai.status === 'available') {
        const serverSucceededMoreRecently =
          Boolean(serverTenrai.lastSuccessAt) &&
          (!availability.lastFailureAt ||
            serverTenrai.lastSuccessAt! > availability.lastFailureAt);
        if (
          serverTenrai.force ||
          !availability.lastFailureAt ||
          serverSucceededMoreRecently
        ) {
          availability = {
            status: 'available',
            statusLabel: 'Beta/Online',
            lastError: null,
            lastSuccessAt:
              serverTenrai.lastSuccessAt ?? availability.lastSuccessAt,
            lastFailureAt: null,
          };
        }
      }
    },
    resetCache: () => {
      adapterSearchCache.clear();
      adapterDetailCache.clear();
      availability = {
        status: 'available',
        statusLabel: 'Beta/Online',
        lastError: null,
        lastSuccessAt: null,
        lastFailureAt: null,
      };
    },
  };
}

const ANILIST_DIRECT_ENDPOINT = 'https://graphql.anilist.co';

const ANILIST_SEARCH_QUERY_STRING = `
query SearchAnime($search: String, $page: Int, $perPage: Int, $season: MediaSeason, $seasonYear: Int, $format: MediaFormat, $genre: String) {
  Page(page: $page, perPage: $perPage) {
    pageInfo { total currentPage lastPage hasNextPage }
    media(type: ANIME, search: $search, season: $season, seasonYear: $seasonYear, format: $format, genre: $genre, sort: [SEARCH_MATCH, SCORE_DESC, POPULARITY_DESC]) {
      id idMal title { romaji english native } synonyms description coverImage { extraLarge large } bannerImage genres tags { name isMediaSpoiler } startDate { year month day } season seasonYear episodes format averageScore popularity siteUrl studios(isMain: true) { nodes { name } } streamingEpisodes { title thumbnail url }
    }
  }
}
`;

const ANILIST_DETAIL_QUERY_STRING = `
query AnimeDetails($id: Int!) {
  Media(id: $id, type: ANIME) {
    id idMal title { romaji english native } synonyms description coverImage { extraLarge large } bannerImage genres tags { name isMediaSpoiler } startDate { year month day } season seasonYear episodes format averageScore popularity siteUrl studios(isMain: true) { nodes { name } } relations { edges { relationType node { id type format seasonYear title { romaji english native } coverImage { large } } } } streamingEpisodes { title thumbnail url } airingSchedule(perPage: 50) { nodes { episode airingAt } }
  }
}
`;

export const tenraiAdapter = createTenraiApiAdapter({ mode: 'proxy' });

export async function searchAniListAnime(
  filters: SearchFilters
): Promise<ProviderSearchResult> {
  const key = `anilist:${JSON.stringify(filters)}`;
  const cached = searchCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.payload;
  }

  let pageObj: unknown = null;
  try {
    const res = await fetch('/api/providers/anilist/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: filters.query,
        page: filters.page,
        perPage: 12,
        year: filters.year || undefined,
        season: filters.season || undefined,
        format: filters.format || undefined,
        genre: filters.genre || undefined,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      pageObj = data?.Page;
    }
  } catch {
    // server proxy unreachable (static GitHub Pages) -> use direct GraphQL fallback
  }

  if (!pageObj) {
    const directRes = await fetch(ANILIST_DIRECT_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        query: ANILIST_SEARCH_QUERY_STRING,
        variables: {
          search: filters.query ? filters.query.trim() : undefined,
          page: filters.page,
          perPage: 12,
          season: filters.season ? filters.season.toUpperCase() : undefined,
          seasonYear: filters.year ? Number(filters.year) : undefined,
          format: filters.format ? filters.format.toUpperCase() : undefined,
          genre: filters.genre ? filters.genre.trim() : undefined,
        },
      }),
    });
    if (!directRes.ok) {
      throw new Error('فشل البحث عبر AniList مباشرة.');
    }
    const directJson = (await directRes.json()) as { data?: { Page?: unknown } };
    pageObj = directJson.data?.Page;
  }

  const items: NormalizedAnimeRecord[] = (
    (pageObj as { media?: AniListMediaRaw[] })?.media ?? []
  ).map(normalizeAniListMedia);
  const pageInfo = (pageObj as { pageInfo?: ProviderSearchResult['pageInfo'] })
    ?.pageInfo ?? {
    total: items.length,
    currentPage: filters.page,
    lastPage: 1,
    hasNextPage: false,
  };

  const payload: ProviderSearchResult = { items, pageInfo };
  searchCache.set(key, { expiresAt: Date.now() + 5 * 60 * 1000, payload });
  return payload;
}

export async function searchTenraiAnime(
  query: string,
  page = 1
): Promise<ProviderSearchResult> {
  let result = await tenraiAdapter.search(query, page);
  if (!result.available) {
    // Fallback to direct Tenrai API if proxy failed
    const directAdapter = createTenraiApiAdapter({ mode: 'direct' });
    result = await directAdapter.search(query, page);
  }
  return result;
}

export async function fetchAniListAnimeDetails(
  anilistId: number
): Promise<NormalizedAnimeRecord> {
  const cached = detailCache.get(anilistId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.record;
  }

  let mediaObj: AniListMediaRaw | null = null;
  try {
    const res = await fetch(`/api/providers/anilist/anime/${anilistId}`);
    if (res.ok) {
      const data = await res.json();
      if (data?.Media) {
        mediaObj = data.Media as AniListMediaRaw;
      }
    }
  } catch {
    // server proxy unreachable -> direct fallback
  }

  if (!mediaObj) {
    const directRes = await fetch(ANILIST_DIRECT_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        query: ANILIST_DETAIL_QUERY_STRING,
        variables: { id: anilistId },
      }),
    });
    if (!directRes.ok) {
      throw new Error('تعذر تحميل تفاصيل الأنمي من AniList مباشرة.');
    }
    const directJson = (await directRes.json()) as {
      data?: { Media?: AniListMediaRaw };
    };
    mediaObj = directJson.data?.Media ?? null;
  }

  if (!mediaObj) {
    throw new Error('تعذر العثور على تفاصيل الأنمي.');
  }

  const record = normalizeAniListMedia(mediaObj);
  detailCache.set(anilistId, {
    expiresAt: Date.now() + 5 * 60 * 1000,
    record,
  });
  return record;
}

export async function enrichAnimeWithTenrai(
  anime: NormalizedAnimeRecord,
  options?: { forceRefresh?: boolean }
): Promise<TenraiEnrichResult> {
  return tenraiAdapter.enrichAnime(anime, options);
}

export async function enrichAnimeWithImdbLocalDataset(
  anime: NormalizedAnimeRecord
): Promise<{
  available: boolean;
  notImported?: boolean;
  matched?: boolean;
  confidence?: number;
  message?: string;
  attribution?: string;
  imdbId?: string;
  seriesRating?: NormalizedAnimeRecord['ratingsByProvider']['imdb'];
  episodes?: Array<{
    seasonNumber: number;
    episodeNumber: number;
    tconst: string;
    averageRating: number | null;
    numVotes: number | null;
    sourceUrl: string;
  }>;
}> {
  const titles = [
    anime.titleEn,
    anime.titleRomaji,
    ...anime.alternativeTitles,
  ].filter((t) => Boolean(t && t.trim()));

  const res = await fetch('/api/providers/imdb/match', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imdbId: anime.imdbId,
      titles,
      releaseYear: anime.releaseYear,
      format: anime.format,
    }),
  });
  const data = await res.json();
  if (!data.available) {
    return {
      available: false,
      notImported: Boolean(data.notImported),
      message:
        data.message || 'مجموعة بيانات IMDb المحلية غير مستوردة بعد.',
    };
  }
  if (!data.matched || !data.title) {
    return {
      available: true,
      matched: false,
      confidence: data.confidence,
      message: data.message || 'لم يتم العثور على تطابق في فهرس IMDb المحلي.',
    };
  }

  const now = new Date().toISOString();
  const title = data.title as {
    tconst: string;
    averageRating: number | null;
    numVotes: number | null;
  };
  const score10 =
    typeof title.averageRating === 'number'
      ? Number(title.averageRating.toFixed(2))
      : null;

  const episodes = (
    (data.episodes ?? []) as Array<{
      tconst: string;
      seasonNumber: number | null;
      episodeNumber: number | null;
      averageRating: number | null;
      numVotes: number | null;
    }>
  )
    .filter((ep) => ep.episodeNumber !== null)
    .map((ep) => ({
      seasonNumber: ep.seasonNumber ?? 1,
      episodeNumber: ep.episodeNumber!,
      tconst: ep.tconst,
      averageRating: ep.averageRating,
      numVotes: ep.numVotes,
      sourceUrl: `https://www.imdb.com/title/${ep.tconst}/`,
    }));

  return {
    available: true,
    matched: true,
    confidence: data.confidence,
    attribution: data.attribution,
    imdbId: title.tconst,
    seriesRating: {
      provider: 'imdb',
      originalScore: score10,
      originalScale: 10,
      normalizedScore10: score10,
      voteCount: title.numVotes ?? null,
      retrievedAt: now,
      sourceUrl: `https://www.imdb.com/title/${title.tconst}/`,
      sourceIdentifier: title.tconst,
      status: score10 !== null ? 'imported' : 'missing',
    },
    episodes,
  };
}

export async function fetchImdbDatasetStatus(): Promise<ImdbDatasetStatus> {
  const res = await fetch('/api/providers/imdb/status');
  return res.json();
}

export async function uploadImdbDatasetFile(
  kind: 'basics' | 'episodes' | 'ratings',
  file: File
): Promise<ImdbDatasetStatus> {
  const isGzip = file.name.toLowerCase().endsWith('.gz');
  const res = await fetch(
    `/api/providers/imdb/import-file?kind=${encodeURIComponent(
      kind
    )}&gzip=${isGzip ? '1' : '0'}&fileName=${encodeURIComponent(file.name)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
      },
      body: file,
    }
  );
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'فشل استيراد ملف IMDb.');
  }
  return data.status as ImdbDatasetStatus;
}

export async function startOfficialImdbDatasetImport(
  kinds: Array<'basics' | 'episodes' | 'ratings'>
): Promise<ImdbDatasetStatus> {
  const res = await fetch('/api/providers/imdb/import-official', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kinds }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'تعذر بدء استيراد بيانات IMDb.');
  }
  return data.status as ImdbDatasetStatus;
}

export async function clearImdbLocalDataset(): Promise<ImdbDatasetStatus> {
  const res = await fetch('/api/providers/imdb/index', { method: 'DELETE' });
  const data = await res.json();
  return data.status as ImdbDatasetStatus;
}

export function getOfflineProviderFallbackStates(
  enabledMap: Record<ProviderId, boolean>
): ProviderConfigState[] {
  return [
    {
      id: 'anilist',
      nameAr: 'AniList (المزود الرئيسي المجاني)',
      nameEn: 'AniList Public GraphQL API',
      enabled: enabledMap.anilist ?? true,
      requiresKey: false,
      configuredOnServer: true,
      status: enabledMap.anilist === false ? 'disabled' : 'unavailable',
      lastSuccessAt: null,
      lastError: 'تعذر الوصول إلى نقطة اتصال الاستوديو حالياً.',
      rateLimitNote: 'GraphQL الرسمي المجاني',
    },
    {
      id: 'tenrai',
      nameAr: 'Tenrai (بديل MyAnimeList المجاني)',
      nameEn: 'Tenrai API v1 (Beta · No Key)',
      enabled: enabledMap.tenrai ?? true,
      requiresKey: false,
      configuredOnServer: true,
      status: enabledMap.tenrai === false ? 'disabled' : 'unavailable',
      statusLabel: enabledMap.tenrai === false ? undefined : 'Beta/Unavailable',
      lastSuccessAt: null,
      lastError: isTenraiUnavailableMessage(),
      rateLimitNote: 'متوافق مع MyAnimeList · واجهة تجريبية (Beta)',
    },
    {
      id: 'imdb',
      nameAr: 'IMDb (مجموعة البيانات المحلية)',
      nameEn: 'IMDb Non-Commercial Local Datasets',
      enabled: enabledMap.imdb ?? true,
      requiresKey: false,
      configuredOnServer: false,
      status: enabledMap.imdb === false ? 'disabled' : 'not_imported',
      lastSuccessAt: null,
      lastError: null,
      rateLimitNote: 'فهرس محلي اختياري من datasets.imdbws.com',
    },
    {
      id: 'custom',
      nameAr: 'التقييم اليدوي المحلي',
      nameEn: 'Manual Rating Engine (Offline Ready)',
      enabled: enabledMap.custom ?? true,
      requiresKey: false,
      configuredOnServer: true,
      status: 'available',
      lastSuccessAt: null,
      lastError: null,
      rateLimitNote: 'يعمل محلياً ودون إنترنت دائماً',
    },
  ];
}

export async function fetchServerProviderStatus(
  enabledMap: Record<ProviderId, boolean>
): Promise<ProviderConfigState[]> {
  try {
    const res = await fetch('/api/providers/status');
    if (!res.ok) {
      return getOfflineProviderFallbackStates(enabledMap);
    }
    const statusJson = await res.json();
    const imdbDataset = statusJson?.imdb?.dataset as
      | ImdbDatasetStatus
      | undefined;

    tenraiAdapter.syncAvailabilityFromServer(statusJson?.tenrai);
    const tenraiLocal = tenraiAdapter.getAvailability();
    const tenraiUnavailable =
      statusJson?.tenrai?.status === 'unavailable' ||
      tenraiLocal.status === 'unavailable';

    return [
      {
        id: 'anilist',
        nameAr: 'AniList (المزود الرئيسي المجاني)',
        nameEn: 'AniList Public GraphQL API',
        enabled: enabledMap.anilist ?? true,
        requiresKey: false,
        configuredOnServer: true,
        status: enabledMap.anilist === false ? 'disabled' : 'connected',
        lastSuccessAt: null,
        lastError: null,
        rateLimitNote:
          statusJson?.anilist?.rateLimitNote ?? 'GraphQL الرسمي المجاني',
      },
      {
        id: 'tenrai',
        nameAr: 'Tenrai (بديل MyAnimeList المجاني)',
        nameEn: 'Tenrai API v1 (Beta · No Key)',
        enabled: enabledMap.tenrai ?? true,
        requiresKey: false,
        configuredOnServer: true,
        status:
          enabledMap.tenrai === false
            ? 'disabled'
            : tenraiUnavailable
            ? 'unavailable'
            : 'available',
        statusLabel:
          enabledMap.tenrai === false
            ? undefined
            : tenraiUnavailable
            ? 'Beta/Unavailable'
            : 'Beta/Online',
        lastSuccessAt:
          statusJson?.tenrai?.lastSuccessAt ?? tenraiLocal.lastSuccessAt,
        lastError: tenraiUnavailable
          ? statusJson?.tenrai?.lastError ?? tenraiLocal.lastError
          : null,
        rateLimitNote:
          statusJson?.tenrai?.rateLimitNote ??
          'متوافق مع Jikan v4 · واجهة تجريبية (Beta)',
      },
      {
        id: 'imdb',
        nameAr: 'IMDb (مجموعة البيانات المحلية)',
        nameEn: 'IMDb Non-Commercial Local Datasets',
        enabled: enabledMap.imdb ?? true,
        requiresKey: false,
        configuredOnServer: Boolean(imdbDataset?.imported),
        status:
          enabledMap.imdb === false
            ? 'disabled'
            : imdbDataset?.imported
            ? 'connected'
            : 'not_imported',
        lastSuccessAt: imdbDataset?.updatedAt ?? null,
        lastError: imdbDataset?.lastError ?? null,
        rateLimitNote:
          statusJson?.imdb?.rateLimitNote ??
          'فهرس محلي اختياري من datasets.imdbws.com',
        imdbDataset,
      },
      {
        id: 'custom',
        nameAr: 'التقييم اليدوي المحلي',
        nameEn: 'Manual Rating Engine (Offline Ready)',
        enabled: enabledMap.custom ?? true,
        requiresKey: false,
        configuredOnServer: true,
        status: 'available',
        lastSuccessAt: null,
        lastError: null,
        rateLimitNote:
          statusJson?.custom?.rateLimitNote ?? 'يعمل محلياً ودون إنترنت دائماً',
      },
    ];
  } catch {
    return getOfflineProviderFallbackStates(enabledMap);
  }
}

export async function testProviderConnection(
  provider: ProviderId
): Promise<{
  ok: boolean;
  message: string;
  betaFailure?: boolean;
  statusLabel?: TenraiStatusLabel;
}> {
  try {
    const res = await fetch('/api/providers/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider }),
    });
    const data = await res.json();
    if (provider === 'tenrai') {
      tenraiAdapter.syncAvailabilityFromServer(
        data.ok
          ? {
              status: 'available',
              lastSuccessAt: new Date().toISOString(),
              force: true,
            }
          : { status: 'unavailable', lastError: data.message }
      );
      return {
        ok: Boolean(data.ok),
        message: data.message || isTenraiUnavailableMessage(),
        betaFailure: Boolean(data.betaFailure || !data.ok),
        statusLabel: data.ok ? 'Beta/Online' : 'Beta/Unavailable',
      };
    }
    return data;
  } catch {
    if (provider === 'tenrai') {
      const msg = isTenraiUnavailableMessage();
      tenraiAdapter.syncAvailabilityFromServer({
        status: 'unavailable',
        lastError: msg,
      });
      return {
        ok: false,
        betaFailure: true,
        statusLabel: 'Beta/Unavailable',
        message: msg,
      };
    }
    return {
      ok: false,
      message: 'تعذر الوصول إلى خادم الاستوديو.',
    };
  }
}
