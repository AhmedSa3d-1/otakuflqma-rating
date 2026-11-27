import type {
  NormalizedAnimeRecord,
  NormalizedEpisodeRecord,
  ProviderRating,
} from '../types/anime';
import type { AnimeEntry } from '../types/studio';

export interface ParsedImdbJsonEpisode {
  seasonNumber: number;
  episodeNumber: number;
  episodeTitle: string;
  rawTitle: string;
  airDate: string;
  rating: number | null;
  voteCount: number | null;
  imageUrl: string;
}

export type ImdbJsonParseResult =
  | {
      ok: true;
      episodes: ParsedImdbJsonEpisode[];
      seasonNumbers: number[];
      ratedCount: number;
      unratedCount: number;
    }
  | {
      ok: false;
      error: string;
    };

function extractRawList(raw: unknown): unknown[] | null {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.episodes)) return obj.episodes;
    if (Array.isArray(obj.items)) return obj.items;
    if (Array.isArray(obj.data)) return obj.data;
  }
  return null;
}

export function isImdbEpisodeJsonCandidate(raw: unknown): boolean {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.entries)) return false;
  }
  const list = extractRawList(raw);
  if (!list || list.length === 0) return false;
  const first = list[0];
  if (!first || typeof first !== 'object' || Array.isArray(first)) return false;
  const item = first as Record<string, unknown>;
  return (
    typeof item.title === 'string' ||
    typeof item.episodeTitle === 'string' ||
    'rating' in item ||
    'data' in item ||
    'image' in item
  );
}

export function parseImdbEpisodeTitle(
  rawTitle: string,
  fallbackEpisodeNumber: number
): { seasonNumber: number; episodeNumber: number; episodeTitle: string } {
  const cleaned = rawTitle.trim();
  if (!cleaned) {
    return {
      seasonNumber: 1,
      episodeNumber: fallbackEpisodeNumber,
      episodeTitle: `الحلقة ${fallbackEpisodeNumber}`,
    };
  }

  // Pattern 1: "S5.E1 ∙ The Battle Begins" / "S5E1 · Title" / "S5.E1 - Title" / "S5 E1: Title"
  const sxeMatch = cleaned.match(
    /^S(\d+)\s*[.\-_:\s]*E(\d+)(?:\s*[∙•·\-–—:|]+\s*|\s+)(.*)$/i
  );
  if (sxeMatch) {
    const seasonNumber = Math.max(1, Number(sxeMatch[1]) || 1);
    const episodeNumber = Math.max(1, Number(sxeMatch[2]) || fallbackEpisodeNumber);
    const titlePart = sxeMatch[3].trim();
    return {
      seasonNumber,
      episodeNumber,
      episodeTitle: titlePart || `الحلقة ${episodeNumber}`,
    };
  }

  // Pattern 2: "S5.E1" alone without title
  const sxeOnlyMatch = cleaned.match(/^S(\d+)\s*[.\-_:\s]*E(\d+)$/i);
  if (sxeOnlyMatch) {
    const seasonNumber = Math.max(1, Number(sxeOnlyMatch[1]) || 1);
    const episodeNumber = Math.max(
      1,
      Number(sxeOnlyMatch[2]) || fallbackEpisodeNumber
    );
    return {
      seasonNumber,
      episodeNumber,
      episodeTitle: `الحلقة ${episodeNumber}`,
    };
  }

  // Pattern 3: "E12 ∙ Title" or "EP 12 - Title" or "Episode 12: Title"
  const epMatch = cleaned.match(
    /^(?:EP(?:ISODE)?|E)\s*#?(\d+)(?:\s*[∙•·\-–—:|]+\s*|\s+)(.*)$/i
  );
  if (epMatch) {
    const episodeNumber = Math.max(1, Number(epMatch[1]) || fallbackEpisodeNumber);
    const titlePart = epMatch[2].trim();
    return {
      seasonNumber: 1,
      episodeNumber,
      episodeTitle: titlePart || `الحلقة ${episodeNumber}`,
    };
  }

  // Pattern 4: "12. Title"
  const numPrefixMatch = cleaned.match(/^(\d+)\s*[.\-–—:|∙•·]\s*(.+)$/);
  if (numPrefixMatch) {
    const episodeNumber = Math.max(
      1,
      Number(numPrefixMatch[1]) || fallbackEpisodeNumber
    );
    return {
      seasonNumber: 1,
      episodeNumber,
      episodeTitle: numPrefixMatch[2].trim() || `الحلقة ${episodeNumber}`,
    };
  }

  return {
    seasonNumber: 1,
    episodeNumber: fallbackEpisodeNumber,
    episodeTitle: cleaned,
  };
}

function parseRatingValue(
  raw: unknown,
  index: number
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (raw === null || raw === undefined) {
    return { ok: true, value: null };
  }
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0 || raw > 10) {
      return {
        ok: false,
        error: `تقييم العنصر رقم ${index + 1} (${raw}) يجب أن يكون بين 0 و 10.`,
      };
    }
    return { ok: true, value: Number(raw.toFixed(2)) };
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (
      trimmed === '' ||
      trimmed === '-' ||
      trimmed === '—' ||
      trimmed.toLowerCase() === 'n/a' ||
      trimmed.toLowerCase() === 'tbd'
    ) {
      return { ok: true, value: null };
    }
    // Support formats like "9.3" or "9.3/10"
    const normalized = trimmed.replace(/\/10$/i, '').trim();
    const num = Number(normalized);
    if (!Number.isFinite(num) || num < 0 || num > 10) {
      return {
        ok: false,
        error: `تقييم العنصر رقم ${index + 1} ("${trimmed}") غير صالح — يجب أن يكون رقماً بين 0 و 10 أو فارغاً.`,
      };
    }
    return { ok: true, value: Number(num.toFixed(2)) };
  }
  return {
    ok: false,
    error: `صيغة تقييم العنصر رقم ${index + 1} غير مدعومة.`,
  };
}

function parseVoteCountValue(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Math.round(raw);
  }
  if (typeof raw === 'string') {
    const cleaned = raw.trim().replace(/,/g, '').replace(/[()]/g, '');
    const kMatch = cleaned.match(/^([\d.]+)\s*k$/i);
    if (kMatch) {
      const val = Number(kMatch[1]);
      return Number.isFinite(val) ? Math.round(val * 1000) : null;
    }
    const mMatch = cleaned.match(/^([\d.]+)\s*m$/i);
    if (mMatch) {
      const val = Number(mMatch[1]);
      return Number.isFinite(val) ? Math.round(val * 1_000_000) : null;
    }
    const num = Number(cleaned);
    return Number.isFinite(num) && num >= 0 ? Math.round(num) : null;
  }
  return null;
}

function sanitizeImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function parseImdbEpisodeJson(raw: unknown): ImdbJsonParseResult {
  const list = extractRawList(raw);
  if (!list) {
    return {
      ok: false,
      error:
        'يجب أن يحتوي ملف JSON على مصفوفة من الحلقات مثل [ { "title": "S5.E1 ∙ ...", "data": "...", "rating": 9.3, "image": "..." } ].',
    };
  }
  if (list.length === 0) {
    return { ok: false, error: 'مصفوفة الحلقات فارغة.' };
  }

  const episodes: ParsedImdbJsonEpisode[] = [];
  const seasonSet = new Set<number>();
  let ratedCount = 0;

  for (let i = 0; i < list.length; i++) {
    const row = list[i];
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      return {
        ok: false,
        error: `العنصر رقم ${i + 1} ليس كائناً صالحاً.`,
      };
    }

    const obj = row as Record<string, unknown>;
    const rawTitle =
      typeof obj.title === 'string'
        ? obj.title
        : typeof obj.episodeTitle === 'string'
        ? obj.episodeTitle
        : typeof obj.name === 'string'
        ? obj.name
        : '';

    const parsedTitle = parseImdbEpisodeTitle(rawTitle, i + 1);

    const explicitSeason = Number(obj.seasonNumber ?? obj.season);
    const seasonNumber =
      Number.isInteger(explicitSeason) && explicitSeason > 0
        ? explicitSeason
        : parsedTitle.seasonNumber;

    const explicitEpisode = Number(obj.episodeNumber ?? obj.episode);
    const episodeNumber =
      Number.isInteger(explicitEpisode) && explicitEpisode > 0
        ? explicitEpisode
        : parsedTitle.episodeNumber;

    const ratingRaw =
      'rating' in obj
        ? obj.rating
        : 'imdbRating' in obj
        ? obj.imdbRating
        : 'score' in obj
        ? obj.score
        : null;
    const ratingRes = parseRatingValue(ratingRaw, i);
    if (!ratingRes.ok) {
      return { ok: false, error: ratingRes.error };
    }

    if (ratingRes.value !== null) {
      ratedCount += 1;
    }

    const airDateRaw =
      obj.data ?? obj.date ?? obj.airDate ?? obj.aired ?? '';
    const airDate = typeof airDateRaw === 'string' ? airDateRaw.trim() : '';

    const voteCount = parseVoteCountValue(
      obj.voteCount ?? obj.numVotes ?? obj.votes
    );

    const imageUrl = sanitizeImageUrl(
      obj.image ?? obj.imageUrl ?? obj.stillUrl ?? obj.thumbnail
    );

    seasonSet.add(seasonNumber);
    episodes.push({
      seasonNumber,
      episodeNumber,
      episodeTitle: parsedTitle.episodeTitle,
      rawTitle: rawTitle.trim(),
      airDate,
      rating: ratingRes.value,
      voteCount,
      imageUrl,
    });
  }

  return {
    ok: true,
    episodes,
    seasonNumbers: Array.from(seasonSet).sort((a, b) => a - b),
    ratedCount,
    unratedCount: episodes.length - ratedCount,
  };
}

function buildManualImdbRating(
  ep: ParsedImdbJsonEpisode,
  now: string
): ProviderRating {
  return {
    provider: 'imdb',
    originalScore: ep.rating,
    originalScale: 10,
    normalizedScore10: ep.rating,
    voteCount: ep.voteCount,
    retrievedAt: now,
    status: ep.rating !== null ? 'manual_override' : 'missing',
    manualOverrideScore: ep.rating,
    manualNote: 'مستورد يدوياً من ملف IMDb JSON',
  };
}

export function mergeImdbJsonIntoAnime(
  anime: NormalizedAnimeRecord,
  parsedEpisodes: ParsedImdbJsonEpisode[],
  options: { mode?: 'merge' | 'replace' } = {}
): {
  updatedAnime: NormalizedAnimeRecord;
  matchedCount: number;
  addedCount: number;
  ratedCount: number;
} {
  const mode = options.mode ?? 'merge';
  const now = new Date().toISOString();

  let matchedCount = 0;
  let addedCount = 0;
  const ratedCount = parsedEpisodes.filter((e) => e.rating !== null).length;

  if (mode === 'replace') {
    const replaced: NormalizedEpisodeRecord[] = parsedEpisodes.map((ep) => ({
      id: `ep-imdb-json-${anime.internalId}-s${ep.seasonNumber}-e${ep.episodeNumber}`,
      animeInternalId: anime.internalId,
      seasonNumber: ep.seasonNumber,
      episodeNumber: ep.episodeNumber,
      title: ep.episodeTitle,
      alternativeTitle: '',
      airDate: ep.airDate,
      stillUrl: ep.imageUrl,
      ratingsByProvider: {
        imdb: buildManualImdbRating(ep, now),
      },
      isManual: true,
      lastUpdatedAt: now,
    }));

    return {
      updatedAnime: {
        ...anime,
        episodes: replaced.sort(
          (a, b) =>
            a.seasonNumber - b.seasonNumber || a.episodeNumber - b.episodeNumber
        ),
        lastSyncedAt: now,
      },
      matchedCount: 0,
      addedCount: replaced.length,
      ratedCount,
    };
  }

  const nextEpisodes = [...anime.episodes];

  for (const ep of parsedEpisodes) {
    // Prefer exact season+episode match, or match by episodeNumber when anime only has season 1 from AniList
    let idx = nextEpisodes.findIndex(
      (existing) =>
        existing.seasonNumber === ep.seasonNumber &&
        existing.episodeNumber === ep.episodeNumber
    );
    if (idx < 0) {
      idx = nextEpisodes.findIndex(
        (existing) =>
          existing.seasonNumber === 1 &&
          existing.episodeNumber === ep.episodeNumber
      );
    }

    const imdbRating = buildManualImdbRating(ep, now);

    if (idx >= 0) {
      const prev = nextEpisodes[idx];
      nextEpisodes[idx] = {
        ...prev,
        seasonNumber: ep.seasonNumber,
        title: ep.episodeTitle || prev.title,
        airDate: ep.airDate || prev.airDate,
        stillUrl: ep.imageUrl || prev.stillUrl,
        ratingsByProvider: {
          ...prev.ratingsByProvider,
          imdb: imdbRating,
        },
        lastUpdatedAt: now,
      };
      matchedCount += 1;
    } else {
      nextEpisodes.push({
        id: `ep-imdb-json-${anime.internalId}-s${ep.seasonNumber}-e${ep.episodeNumber}`,
        animeInternalId: anime.internalId,
        seasonNumber: ep.seasonNumber,
        episodeNumber: ep.episodeNumber,
        title: ep.episodeTitle,
        alternativeTitle: '',
        airDate: ep.airDate,
        stillUrl: ep.imageUrl,
        ratingsByProvider: {
          imdb: imdbRating,
        },
        isManual: true,
        lastUpdatedAt: now,
      });
      addedCount += 1;
    }
  }

  nextEpisodes.sort(
    (a, b) =>
      a.seasonNumber - b.seasonNumber || a.episodeNumber - b.episodeNumber
  );

  return {
    updatedAnime: {
      ...anime,
      episodes: nextEpisodes,
      lastSyncedAt: now,
    },
    matchedCount,
    addedCount,
    ratedCount,
  };
}

export function createAnimeRecordFromImdbJson(
  animeTitle: string,
  parsedEpisodes: ParsedImdbJsonEpisode[]
): NormalizedAnimeRecord {
  const now = new Date().toISOString();
  const cleanTitle = animeTitle.trim() || 'أنمي مستورد من IMDb JSON';
  const internalId = `imdb-json-${Date.now()}`;
  const firstImage = parsedEpisodes.find((e) => e.imageUrl)?.imageUrl ?? '';
  const seasons = Array.from(
    new Set(parsedEpisodes.map((e) => e.seasonNumber))
  );

  const episodes: NormalizedEpisodeRecord[] = parsedEpisodes.map((ep) => ({
    id: `ep-imdb-json-${internalId}-s${ep.seasonNumber}-e${ep.episodeNumber}`,
    animeInternalId: internalId,
    seasonNumber: ep.seasonNumber,
    episodeNumber: ep.episodeNumber,
    title: ep.episodeTitle,
    alternativeTitle: '',
    airDate: ep.airDate,
    stillUrl: ep.imageUrl,
    ratingsByProvider: {
      imdb: buildManualImdbRating(ep, now),
    },
    isManual: true,
    lastUpdatedAt: now,
  }));

  return {
    internalId,
    titleEn: cleanTitle,
    titleRomaji: cleanTitle,
    titleNative: '',
    titleAr: cleanTitle,
    alternativeTitles: [],
    synopsis: `مستورد يدوياً من ملف IMDb JSON (${episodes.length} حلقة${
      seasons.length === 1 ? ` · الموسم ${seasons[0]}` : ''
    }).`,
    posterUrl: firstImage,
    coverUrl: firstImage,
    backdropUrl: firstImage,
    genres: ['IMDb JSON'],
    tags: [],
    releaseYear: null,
    season: seasons.length === 1 ? `الموسم ${seasons[0]}` : '',
    format: 'TV',
    episodeCount: episodes.length,
    studios: [],
    popularity: null,
    sourceLinks: {},
    ratingsByProvider: {},
    relations: [],
    episodes,
    lastSyncedAt: now,
  };
}

export function convertImdbJsonToDesignEntries(
  parsedEpisodes: ParsedImdbJsonEpisode[],
  options: {
    animeTitleAr: string;
    animeTitleEn?: string;
    fallbackImageUrl?: string;
  }
): AnimeEntry[] {
  const titleAr = options.animeTitleAr.trim() || 'أنمي';
  const titleEn = options.animeTitleEn?.trim() || titleAr;

  return parsedEpisodes.map((ep, idx) => ({
    id: `imdb-json-entry-s${ep.seasonNumber}-e${ep.episodeNumber}-${idx + 1}`,
    rank: idx + 1,
    animeTitleAr: titleAr,
    animeTitleEn: titleEn,
    seasonLabel:
      ep.seasonNumber > 1
        ? `S${ep.seasonNumber} · EP ${ep.episodeNumber}`
        : `EP ${ep.episodeNumber}`,
    episodeNumber: ep.episodeNumber,
    episodeTitle: ep.episodeTitle,
    genres: ep.airDate,
    rating: ep.rating,
    ratingSource: 'IMDb',
    providerId: 'imdb',
    originStatus: ep.rating !== null ? 'manual_override' : 'missing',
    voteCount: ep.voteCount,
    quote: '',
    imageUrl: ep.imageUrl || options.fallbackImageUrl || '',
    imageFocusX: 50,
    imageFocusY: 25,
    imageZoom: 1,
  }));
}
