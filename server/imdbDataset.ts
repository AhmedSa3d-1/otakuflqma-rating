import fs from 'fs';
import path from 'path';
import readline from 'readline';
import zlib from 'zlib';
import { Readable } from 'stream';

export type ImdbDatasetKind = 'basics' | 'episodes' | 'ratings';

export interface ImdbIndexedTitle {
  tconst: string;
  titleType: string;
  primaryTitle: string;
  originalTitle: string;
  startYear: number | null;
  genres: string[];
  averageRating: number | null;
  numVotes: number | null;
}

export interface ImdbIndexedEpisode {
  tconst: string;
  parentTconst: string;
  seasonNumber: number | null;
  episodeNumber: number | null;
  averageRating: number | null;
  numVotes: number | null;
}

export interface ImdbRatingEntry {
  averageRating: number;
  numVotes: number;
}

export interface ImdbFileMeta {
  imported: boolean;
  fileName: string;
  rowCount: number;
  importedAt: string;
}

export interface ImdbDatasetStatusPayload {
  imported: boolean;
  titleCount: number;
  episodeCount: number;
  ratedTitleCount: number;
  ratedEpisodeCount: number;
  updatedAt: string | null;
  importing: boolean;
  importProgress: string | null;
  lastError: string | null;
  files: {
    basics: ImdbFileMeta | null;
    episodes: ImdbFileMeta | null;
    ratings: ImdbFileMeta | null;
  };
}

export interface ImdbLocalIndexData {
  titles: Record<string, ImdbIndexedTitle>;
  episodesByParent: Record<string, ImdbIndexedEpisode[]>;
  pendingRatings: Record<string, ImdbRatingEntry>;
  meta: Omit<
    ImdbDatasetStatusPayload,
    'importing' | 'importProgress' | 'lastError'
  >;
}

const VALID_TITLE_TYPES = new Set([
  'tvSeries',
  'tvMiniSeries',
  'movie',
  'tvSpecial',
  'tvMovie',
  'video',
]);

export function normalizeImdbTitle(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[:\-–—.,!?'"()\[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseNullableInt(val: string | undefined): number | null {
  if (!val || val === '\\N') return null;
  const n = Number(val);
  return Number.isInteger(n) ? n : null;
}

export function parseNullableFloat(val: string | undefined): number | null {
  if (!val || val === '\\N') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export function createEmptyImdbIndex(): ImdbLocalIndexData {
  return {
    titles: {},
    episodesByParent: {},
    pendingRatings: {},
    meta: {
      imported: false,
      titleCount: 0,
      episodeCount: 0,
      ratedTitleCount: 0,
      ratedEpisodeCount: 0,
      updatedAt: null,
      files: {
        basics: null,
        episodes: null,
        ratings: null,
      },
    },
  };
}

export function recomputeImdbMeta(index: ImdbLocalIndexData): void {
  const titleValues = Object.values(index.titles);
  let episodeCount = 0;
  let ratedEpisodeCount = 0;
  for (const list of Object.values(index.episodesByParent)) {
    episodeCount += list.length;
    for (const ep of list) {
      if (ep.averageRating !== null) ratedEpisodeCount += 1;
    }
  }
  const ratedTitleCount = titleValues.filter(
    (t) => t.averageRating !== null
  ).length;

  index.meta.titleCount = titleValues.length;
  index.meta.episodeCount = episodeCount;
  index.meta.ratedTitleCount = ratedTitleCount;
  index.meta.ratedEpisodeCount = ratedEpisodeCount;
  index.meta.imported =
    titleValues.length > 0 ||
    episodeCount > 0 ||
    Object.keys(index.pendingRatings).length > 0;
  index.meta.updatedAt = new Date().toISOString();
}

export async function importImdbBasicsStream(
  stream: Readable,
  index: ImdbLocalIndexData,
  options: {
    fileName: string;
    isGzip?: boolean;
    filterAnimationOnly?: boolean;
  }
): Promise<number> {
  const input = options.isGzip ? stream.pipe(zlib.createGunzip()) : stream;
  const rl = readline.createInterface({ input, crlfDelay: Infinity });

  let isHeader = true;
  let kept = 0;
  let totalRows = 0;
  const newTitles: Record<string, ImdbIndexedTitle> = {};

  for await (const line of rl) {
    if (isHeader) {
      isHeader = false;
      continue;
    }
    if (!line) continue;
    totalRows += 1;

    const cols = line.split('\t');
    if (cols.length < 9) continue;

    const [
      tconst,
      titleType,
      primaryTitle,
      originalTitle,
      isAdult,
      startYearStr,
      _endYearStr,
      _runtimeStr,
      genresStr,
    ] = cols;

    if (!tconst || !tconst.startsWith('tt')) continue;
    if (isAdult === '1') continue;
    if (!VALID_TITLE_TYPES.has(titleType)) continue;

    const genres =
      genresStr && genresStr !== '\\N'
        ? genresStr.split(',').map((g) => g.trim())
        : [];

    if (
      options.filterAnimationOnly &&
      !genres.some((g) => g.toLowerCase() === 'animation')
    ) {
      continue;
    }

    const pending = index.pendingRatings[tconst];
    const prev = index.titles[tconst];

    newTitles[tconst] = {
      tconst,
      titleType,
      primaryTitle: primaryTitle || originalTitle || tconst,
      originalTitle: originalTitle || primaryTitle || '',
      startYear: parseNullableInt(startYearStr),
      genres,
      averageRating:
        pending?.averageRating ?? prev?.averageRating ?? null,
      numVotes: pending?.numVotes ?? prev?.numVotes ?? null,
    };
    kept += 1;
  }

  index.titles = newTitles;
  index.meta.files.basics = {
    imported: true,
    fileName: options.fileName,
    rowCount: kept || totalRows,
    importedAt: new Date().toISOString(),
  };
  recomputeImdbMeta(index);
  return kept;
}

export async function importImdbEpisodesStream(
  stream: Readable,
  index: ImdbLocalIndexData,
  options: {
    fileName: string;
    isGzip?: boolean;
  }
): Promise<number> {
  const input = options.isGzip ? stream.pipe(zlib.createGunzip()) : stream;
  const rl = readline.createInterface({ input, crlfDelay: Infinity });

  const hasTitlesIndex = Object.keys(index.titles).length > 0;
  let isHeader = true;
  let kept = 0;
  const newByParent: Record<string, ImdbIndexedEpisode[]> = {};

  for await (const line of rl) {
    if (isHeader) {
      isHeader = false;
      continue;
    }
    if (!line) continue;
    const cols = line.split('\t');
    if (cols.length < 4) continue;

    const [tconst, parentTconst, seasonStr, epStr] = cols;
    if (!tconst || !parentTconst) continue;
    if (hasTitlesIndex && !index.titles[parentTconst]) {
      continue;
    }

    const pending = index.pendingRatings[tconst];
    const ep: ImdbIndexedEpisode = {
      tconst,
      parentTconst,
      seasonNumber: parseNullableInt(seasonStr),
      episodeNumber: parseNullableInt(epStr),
      averageRating: pending?.averageRating ?? null,
      numVotes: pending?.numVotes ?? null,
    };

    if (!newByParent[parentTconst]) {
      newByParent[parentTconst] = [];
    }
    newByParent[parentTconst].push(ep);
    kept += 1;
  }

  index.episodesByParent = newByParent;
  index.meta.files.episodes = {
    imported: true,
    fileName: options.fileName,
    rowCount: kept,
    importedAt: new Date().toISOString(),
  };
  recomputeImdbMeta(index);
  return kept;
}

export async function importImdbRatingsStream(
  stream: Readable,
  index: ImdbLocalIndexData,
  options: {
    fileName: string;
    isGzip?: boolean;
  }
): Promise<number> {
  const input = options.isGzip ? stream.pipe(zlib.createGunzip()) : stream;
  const rl = readline.createInterface({ input, crlfDelay: Infinity });

  // Build quick reverse lookup for indexed episodes
  const episodeLookup = new Map<string, ImdbIndexedEpisode>();
  for (const list of Object.values(index.episodesByParent)) {
    for (const ep of list) {
      episodeLookup.set(ep.tconst, ep);
    }
  }
  const hasTitlesOrEpisodes =
    Object.keys(index.titles).length > 0 || episodeLookup.size > 0;

  let isHeader = true;
  let matchedCount = 0;
  let totalRows = 0;

  for await (const line of rl) {
    if (isHeader) {
      isHeader = false;
      continue;
    }
    if (!line) continue;
    const cols = line.split('\t');
    if (cols.length < 3) continue;

    const [tconst, avgStr, votesStr] = cols;
    const averageRating = parseNullableFloat(avgStr);
    const numVotes = parseNullableInt(votesStr);
    if (!tconst || averageRating === null) continue;
    totalRows += 1;

    const titleHit = index.titles[tconst];
    if (titleHit) {
      titleHit.averageRating = averageRating;
      titleHit.numVotes = numVotes;
      matchedCount += 1;
    }

    const epHit = episodeLookup.get(tconst);
    if (epHit) {
      epHit.averageRating = averageRating;
      epHit.numVotes = numVotes;
      matchedCount += 1;
    }

    // If basics/episodes aren't loaded yet, store compactly up to 200k rows
    if (!hasTitlesOrEpisodes && totalRows <= 200_000) {
      index.pendingRatings[tconst] = {
        averageRating,
        numVotes: numVotes ?? 0,
      };
    } else if (titleHit || epHit) {
      index.pendingRatings[tconst] = {
        averageRating,
        numVotes: numVotes ?? 0,
      };
    }
  }

  index.meta.files.ratings = {
    imported: true,
    fileName: options.fileName,
    rowCount: matchedCount || totalRows,
    importedAt: new Date().toISOString(),
  };
  recomputeImdbMeta(index);
  return matchedCount || totalRows;
}

export function searchLocalImdbIndex(
  index: ImdbLocalIndexData,
  query: string,
  limit = 20
): ImdbIndexedTitle[] {
  const q = normalizeImdbTitle(query);
  if (!q) return [];
  const hits: Array<{ score: number; item: ImdbIndexedTitle }> = [];

  for (const title of Object.values(index.titles)) {
    const pNorm = normalizeImdbTitle(title.primaryTitle);
    const oNorm = normalizeImdbTitle(title.originalTitle);
    let score = 0;
    if (pNorm === q || oNorm === q) score = 1;
    else if (pNorm.includes(q) || oNorm.includes(q)) score = 0.7;
    else if (q.includes(pNorm) && pNorm.length >= 4) score = 0.5;
    if (score > 0) {
      if (title.averageRating !== null) score += 0.1;
      hits.push({ score, item: title });
    }
  }

  hits.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (b.item.numVotes ?? 0) - (a.item.numVotes ?? 0);
  });

  return hits.slice(0, limit).map((h) => h.item);
}

export function matchAnimeInLocalImdbIndex(
  index: ImdbLocalIndexData,
  criteria: {
    imdbId?: string;
    titles: string[];
    releaseYear?: number | null;
    format?: string;
  }
): {
  title: ImdbIndexedTitle | null;
  episodes: ImdbIndexedEpisode[];
  confidence: number;
} {
  if (criteria.imdbId && index.titles[criteria.imdbId]) {
    const t = index.titles[criteria.imdbId];
    return {
      title: t,
      episodes: index.episodesByParent[t.tconst] ?? [],
      confidence: 1,
    };
  }

  const normalizedQueries = criteria.titles
    .map(normalizeImdbTitle)
    .filter((t) => t.length >= 2);
  if (normalizedQueries.length === 0) {
    return { title: null, episodes: [], confidence: 0 };
  }

  let best: { title: ImdbIndexedTitle; score: number } | null = null;
  const wantMovie = criteria.format?.toUpperCase() === 'MOVIE';

  for (const item of Object.values(index.titles)) {
    const pNorm = normalizeImdbTitle(item.primaryTitle);
    const oNorm = normalizeImdbTitle(item.originalTitle);

    let titleScore = 0;
    for (const q of normalizedQueries) {
      if (pNorm === q || oNorm === q) {
        titleScore = Math.max(titleScore, 0.75);
      } else if (
        (pNorm.includes(q) || q.includes(pNorm)) &&
        Math.min(pNorm.length, q.length) / Math.max(pNorm.length, q.length) > 0.6
      ) {
        titleScore = Math.max(titleScore, 0.5);
      }
    }
    if (titleScore === 0) continue;

    let bonus = 0;
    if (criteria.releaseYear && item.startYear) {
      const diff = Math.abs(criteria.releaseYear - item.startYear);
      if (diff === 0) bonus += 0.2;
      else if (diff >= 3) bonus -= 0.25;
    }

    const isItemMovie =
      item.titleType === 'movie' || item.titleType === 'tvMovie';
    if (criteria.format) {
      if (wantMovie === isItemMovie) bonus += 0.08;
      else bonus -= 0.25;
    }

    if ((index.episodesByParent[item.tconst]?.length ?? 0) > 0) {
      bonus += 0.05;
    }

    const total = Number(Math.max(0, Math.min(1, titleScore + bonus)).toFixed(2));
    if (!best || total > best.score) {
      best = { title: item, score: total };
    }
  }

  if (!best || best.score < 0.65) {
    return { title: null, episodes: [], confidence: best?.score ?? 0 };
  }

  return {
    title: best.title,
    episodes: index.episodesByParent[best.title.tconst] ?? [],
    confidence: best.score,
  };
}

export class ImdbLocalDatasetManager {
  private readonly indexDir: string;
  private readonly indexFilePath: string;
  private indexData: ImdbLocalIndexData;
  public importing = false;
  public importProgress: string | null = null;
  public lastError: string | null = null;

  constructor(baseDir: string) {
    this.indexDir = path.resolve(baseDir, '.imdb-local-index');
    this.indexFilePath = path.join(this.indexDir, 'imdb-index.json');
    this.indexData = this.loadFromDisk();
  }

  private loadFromDisk(): ImdbLocalIndexData {
    try {
      if (fs.existsSync(this.indexFilePath)) {
        const raw = fs.readFileSync(this.indexFilePath, 'utf-8');
        const parsed = JSON.parse(raw) as ImdbLocalIndexData;
        if (parsed && parsed.titles && parsed.episodesByParent && parsed.meta) {
          return parsed;
        }
      }
    } catch (err) {
      console.warn('[IMDb Local Index] Failed to load cached index:', err);
    }
    return createEmptyImdbIndex();
  }

  private saveToDisk(): void {
    fs.mkdirSync(this.indexDir, { recursive: true });
    // Persist titles, episodes, and only matched ratings in imdb-index.json to stay compact
    const compact: ImdbLocalIndexData = {
      titles: this.indexData.titles,
      episodesByParent: this.indexData.episodesByParent,
      pendingRatings:
        Object.keys(this.indexData.titles).length > 0
          ? {}
          : this.indexData.pendingRatings,
      meta: this.indexData.meta,
    };
    fs.writeFileSync(this.indexFilePath, JSON.stringify(compact), 'utf-8');
  }

  getStatus(): ImdbDatasetStatusPayload {
    return {
      ...this.indexData.meta,
      importing: this.importing,
      importProgress: this.importProgress,
      lastError: this.lastError,
    };
  }

  async importStream(
    kind: ImdbDatasetKind,
    stream: Readable,
    options: { fileName: string; isGzip: boolean; filterAnimationOnly: boolean }
  ): Promise<ImdbDatasetStatusPayload> {
    this.importing = true;
    this.lastError = null;
    this.importProgress = `جاري معالجة ملف ${options.fileName}...`;
    try {
      if (kind === 'basics') {
        await importImdbBasicsStream(stream, this.indexData, options);
      } else if (kind === 'episodes') {
        await importImdbEpisodesStream(stream, this.indexData, options);
      } else {
        await importImdbRatingsStream(stream, this.indexData, options);
      }
      this.saveToDisk();
      this.importProgress = null;
      return this.getStatus();
    } catch (err: unknown) {
      this.lastError =
        err instanceof Error ? err.message : 'فشل تحليل ملف IMDb.';
      this.importProgress = null;
      throw err;
    } finally {
      this.importing = false;
    }
  }

  async importOfficialDataset(kinds: ImdbDatasetKind[]): Promise<ImdbDatasetStatusPayload> {
    const ALLOWED_URLS: Record<ImdbDatasetKind, { url: string; fileName: string }> = {
      basics: {
        url: 'https://datasets.imdbws.com/title.basics.tsv.gz',
        fileName: 'title.basics.tsv.gz',
      },
      episodes: {
        url: 'https://datasets.imdbws.com/title.episode.tsv.gz',
        fileName: 'title.episode.tsv.gz',
      },
      ratings: {
        url: 'https://datasets.imdbws.com/title.ratings.tsv.gz',
        fileName: 'title.ratings.tsv.gz',
      },
    };

    // Order basics -> episodes -> ratings for optimal filtering
    const ordered: ImdbDatasetKind[] = ['basics', 'episodes', 'ratings'].filter(
      (k): k is ImdbDatasetKind => kinds.includes(k as ImdbDatasetKind)
    );

    this.importing = true;
    this.lastError = null;
    try {
      for (const kind of ordered) {
        const target = ALLOWED_URLS[kind];
        this.importProgress = `جاري تنزيل وفهرسة ${target.fileName} من IMDb...`;
        const res = await fetch(target.url, {
          signal: AbortSignal.timeout(120_000),
        });
        if (!res.ok || !res.body) {
          throw new Error(`فشل تنزيل ${target.fileName} (HTTP ${res.status})`);
        }
        const nodeStream = Readable.fromWeb(
          res.body as unknown as import('stream/web').ReadableStream
        );
        if (kind === 'basics') {
          await importImdbBasicsStream(nodeStream, this.indexData, {
            fileName: target.fileName,
            isGzip: true,
            filterAnimationOnly: true,
          });
        } else if (kind === 'episodes') {
          await importImdbEpisodesStream(nodeStream, this.indexData, {
            fileName: target.fileName,
            isGzip: true,
          });
        } else {
          await importImdbRatingsStream(nodeStream, this.indexData, {
            fileName: target.fileName,
            isGzip: true,
          });
        }
      }
      this.saveToDisk();
      this.importProgress = null;
      return this.getStatus();
    } catch (err: unknown) {
      this.lastError =
        err instanceof Error ? err.message : 'تعذر استيراد مجموعة بيانات IMDb.';
      this.importProgress = null;
      throw err;
    } finally {
      this.importing = false;
    }
  }

  search(query: string, limit = 20): ImdbIndexedTitle[] {
    return searchLocalImdbIndex(this.indexData, query, limit);
  }

  matchAnime(criteria: {
    imdbId?: string;
    titles: string[];
    releaseYear?: number | null;
    format?: string;
  }) {
    return matchAnimeInLocalImdbIndex(this.indexData, criteria);
  }

  clear(): ImdbDatasetStatusPayload {
    this.indexData = createEmptyImdbIndex();
    this.lastError = null;
    this.importProgress = null;
    try {
      if (fs.existsSync(this.indexFilePath)) {
        fs.unlinkSync(this.indexFilePath);
      }
    } catch {
      // ignore
    }
    return this.getStatus();
  }
}
