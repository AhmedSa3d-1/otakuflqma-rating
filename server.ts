import 'dotenv/config';
import express from 'express';
import path from 'path';
import { PassThrough, Readable } from 'stream';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  ImdbLocalDatasetManager,
  type ImdbDatasetKind,
} from './server/imdbDataset.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ANILIST_ENDPOINT = 'https://graphql.anilist.co';
const TENRAI_BASE_URL = 'https://api.tenrai.org/v1';

const ANILIST_SEASONS = new Set(['WINTER', 'SPRING', 'SUMMER', 'FALL']);
const ANILIST_FORMATS = new Set([
  'TV',
  'TV_SHORT',
  'MOVIE',
  'SPECIAL',
  'OVA',
  'ONA',
  'MUSIC',
]);

const ALLOWED_MEDIA_HOSTS = new Set([
  's4.anilist.co',
  's3.anilist.co',
  'cdn.myanimelist.net',
  'img1.ak.crunchyroll.com',
  'media.kitsu.app',
  'media.kitsu.io',
  'i.ytimg.com',
  'm.media-amazon.com',
  'ia.media-imdb.com',
]);

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

function parseSafeMediaUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (!ALLOWED_MEDIA_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    return parsed;
  } catch {
    return null;
  }
}

// Server-side rate-limit trackers & 5-min TTL caches
let lastAniListRequestMs = 0;
let lastTenraiRequestMs = 0;
const aniListServerCache = new Map<string, { expiresAt: number; data: unknown }>();
const tenraiServerCache = new Map<string, { expiresAt: number; data: unknown }>();

let tenraiHealthState: {
  reachable: boolean;
  statusLabel: 'Beta/Online' | 'Beta/Unavailable';
  lastError: string | null;
  lastSuccessAt: string | null;
} = {
  reachable: true,
  statusLabel: 'Beta/Online',
  lastError: null,
  lastSuccessAt: null,
};

async function queryAniList(query: string, variables: Record<string, unknown>) {
  const cacheKey = JSON.stringify({ query, variables });
  const cached = aniListServerCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const now = Date.now();
  const elapsed = now - lastAniListRequestMs;
  if (elapsed < 350) {
    await new Promise((r) => setTimeout(r, 350 - elapsed));
  }
  lastAniListRequestMs = Date.now();

  const response = await fetch(ANILIST_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(12_000),
  });

  if (response.status === 429) {
    const retryAfter = response.headers.get('retry-after');
    throw new Error(
      `تم تجاوز حد طلبات AniList المؤقت${retryAfter ? ` (أعد المحاولة بعد ${retryAfter} ثانية)` : ''}.`
    );
  }
  if (!response.ok) {
    throw new Error(`AniList API returned HTTP ${response.status}`);
  }
  const payload = (await response.json()) as {
    data?: unknown;
    errors?: Array<{ message: string }>;
  };
  if (payload.errors && payload.errors.length > 0) {
    throw new Error(payload.errors[0].message);
  }

  aniListServerCache.set(cacheKey, {
    expiresAt: Date.now() + 5 * 60 * 1000,
    data: payload.data,
  });
  return payload.data;
}

async function queryTenrai(
  apiPath: string,
  options: { markUnavailableOn404?: boolean } = {}
): Promise<
  | { ok: true; data: unknown }
  | { ok: false; betaFailure: true; httpStatus?: number; message: string }
> {
  const cached = tenraiServerCache.get(apiPath);
  if (cached && cached.expiresAt > Date.now()) {
    return { ok: true, data: cached.data };
  }

  const now = Date.now();
  const elapsed = now - lastTenraiRequestMs;
  if (elapsed < 320) {
    await new Promise((r) => setTimeout(r, 320 - elapsed));
  }
  lastTenraiRequestMs = Date.now();

  try {
    const response = await fetch(`${TENRAI_BASE_URL}${apiPath}`, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'OtakuFlQma-Rating-Studio/2.0',
      },
      signal: AbortSignal.timeout(9_000),
    });

    if (response.status === 429) {
      const retryAfter = response.headers.get('retry-after');
      const message = `واجهة Tenrai التجريبية وصلت للحد المؤقت للطلبات (429)${
        retryAfter ? ` — انتظر ${retryAfter} ثانية` : ''
      }.`;
      tenraiHealthState = {
        ...tenraiHealthState,
        reachable: false,
        statusLabel: 'Beta/Unavailable',
        lastError: message,
      };
      return {
        ok: false,
        betaFailure: true,
        httpStatus: 429,
        message,
      };
    }

    if (response.status === 404) {
      const message = 'لم يتم العثور على هذا المورد في واجهة Tenrai التجريبية (404).';
      if (options.markUnavailableOn404) {
        tenraiHealthState = {
          ...tenraiHealthState,
          reachable: false,
          statusLabel: 'Beta/Unavailable',
          lastError: message,
        };
      }
      return {
        ok: false,
        betaFailure: true,
        httpStatus: 404,
        message,
      };
    }

    if (!response.ok) {
      const message = `تعذر استجابة خادم Tenrai التجريبي حالياً (HTTP ${response.status}).`;
      tenraiHealthState = {
        ...tenraiHealthState,
        reachable: false,
        statusLabel: 'Beta/Unavailable',
        lastError: message,
      };
      return {
        ok: false,
        betaFailure: true,
        httpStatus: response.status,
        message,
      };
    }

    const json = await response.json();
    tenraiHealthState = {
      reachable: true,
      statusLabel: 'Beta/Online',
      lastError: null,
      lastSuccessAt: new Date().toISOString(),
    };
    tenraiServerCache.set(apiPath, {
      expiresAt: Date.now() + 5 * 60 * 1000,
      data: json,
    });
    return { ok: true, data: json };
  } catch (err: unknown) {
    const msg =
      err instanceof Error && err.name === 'TimeoutError'
        ? 'انتهت مهلة الاتصال بواجهة Tenrai التجريبية (Beta/Unavailable).'
        : 'تعذر الاتصال بخدمة Tenrai التجريبية حالياً (Beta/Unavailable) — يمكنك المتابعة بـ AniList أو التقييم اليدوي.';
    tenraiHealthState = {
      ...tenraiHealthState,
      reachable: false,
      statusLabel: 'Beta/Unavailable',
      lastError: msg,
    };
    return {
      ok: false,
      betaFailure: true,
      message: msg,
    };
  }
}

const ANILIST_SEARCH_QUERY = `
query SearchAnime(
  $search: String
  $page: Int
  $perPage: Int
  $season: MediaSeason
  $seasonYear: Int
  $format: MediaFormat
  $genre: String
) {
  Page(page: $page, perPage: $perPage) {
    pageInfo {
      total
      currentPage
      lastPage
      hasNextPage
    }
    media(
      type: ANIME
      search: $search
      season: $season
      seasonYear: $seasonYear
      format: $format
      genre: $genre
      sort: [SEARCH_MATCH, SCORE_DESC, POPULARITY_DESC]
    ) {
      id
      idMal
      title {
        romaji
        english
        native
      }
      synonyms
      description(asHtml: false)
      coverImage {
        extraLarge
        large
      }
      bannerImage
      genres
      tags {
        name
        isMediaSpoiler
      }
      startDate {
        year
        month
        day
      }
      season
      seasonYear
      episodes
      format
      averageScore
      popularity
      siteUrl
      studios(isMain: true) {
        nodes {
          name
        }
      }
      streamingEpisodes {
        title
        thumbnail
        url
      }
    }
  }
}
`;

const ANILIST_DETAIL_QUERY = `
query AnimeDetails($id: Int!) {
  Media(id: $id, type: ANIME) {
    id
    idMal
    title {
      romaji
      english
      native
    }
    synonyms
    description(asHtml: false)
    coverImage {
      extraLarge
      large
    }
    bannerImage
    genres
    tags {
      name
      isMediaSpoiler
    }
    startDate {
      year
      month
      day
    }
    season
    seasonYear
    episodes
    format
    averageScore
    popularity
    siteUrl
    studios(isMain: true) {
      nodes {
        name
      }
    }
    relations {
      edges {
        relationType
        node {
          id
          type
          format
          seasonYear
          title {
            romaji
            english
            native
          }
          coverImage {
            large
          }
        }
      }
    }
    streamingEpisodes {
      title
      thumbnail
      url
    }
    airingSchedule(perPage: 50) {
      nodes {
        episode
        airingAt
      }
    }
  }
}
`;

function detectGzipAndWrapStream(
  rawStream: Readable,
  hintIsGzip: boolean
): Promise<{ stream: Readable; isGzip: boolean }> {
  return new Promise((resolve, reject) => {
    const pass = new PassThrough();
    let decided = false;

    const cleanup = () => {
      rawStream.off('data', onFirstChunk);
      rawStream.off('end', onEnd);
      rawStream.off('error', onError);
    };

    const onError = (err: Error) => {
      cleanup();
      if (!decided) reject(err);
      else pass.destroy(err);
    };

    const onEnd = () => {
      cleanup();
      if (!decided) {
        decided = true;
        pass.end();
        resolve({ stream: pass, isGzip: hintIsGzip });
      }
    };

    const onFirstChunk = (chunk: Buffer) => {
      if (decided) return;
      decided = true;
      cleanup();
      const magicGzip =
        chunk.length >= 2 && chunk[0] === 0x1f && chunk[1] === 0x8b;
      pass.write(chunk);
      rawStream.pipe(pass);
      resolve({ stream: pass, isGzip: magicGzip || hintIsGzip });
    };

    rawStream.on('data', onFirstChunk);
    rawStream.on('end', onEnd);
    rawStream.on('error', onError);
  });
}

async function startServer() {
  const app = express();
  const imdbManager = new ImdbLocalDatasetManager(__dirname);

  // Streaming upload endpoint for IMDb local datasets (.tsv or .tsv.gz) BEFORE express.json
  app.post('/api/providers/imdb/import-file', async (req, res) => {
    try {
      const kind = String(req.query.kind ?? '') as ImdbDatasetKind;
      if (kind !== 'basics' && kind !== 'episodes' && kind !== 'ratings') {
        return res.status(400).json({ error: 'نوع ملف IMDb غير صالح.' });
      }
      if (imdbManager.importing) {
        return res
          .status(409)
          .json({ error: 'توجد عملية استيراد قيد التنفيذ حالياً.' });
      }

      const rawName = String(
        req.query.fileName ?? `title.${kind}.tsv.gz`
      ).slice(0, 120);
      const hintGzip =
        req.query.gzip === '1' || rawName.toLowerCase().endsWith('.gz');
      const contentLength = Number(req.headers['content-length'] || 0);
      // For full 231MB IMDb basics files filter to Animation; for small custom/subset TSVs keep all valid rows
      const filterAnimationOnly =
        kind === 'basics' &&
        (contentLength === 0 || contentLength > 5 * 1024 * 1024) &&
        req.query.allGenres !== '1';

      const { stream, isGzip } = await detectGzipAndWrapStream(req, hintGzip);
      const status = await imdbManager.importStream(kind, stream, {
        fileName: rawName,
        isGzip,
        filterAnimationOnly,
      });

      return res.json({ ok: true, status });
    } catch (err: unknown) {
      return res.status(500).json({
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : 'تعذر معالجة ملف IMDb المرفوع.',
      });
    }
  });

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'OtakuFlQma Rating Studio',
      freeMode: true,
    });
  });

  // Safe Allowlisted Read-Only Media Proxy (eliminates CORS failures on PNG/JPG export)
  app.get('/api/media/proxy', async (req, res) => {
    try {
      const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
      let targetUrl = parseSafeMediaUrl(rawUrl);
      if (!targetUrl) {
        return res.status(400).json({ error: 'مصدر الصورة غير مسموح به.' });
      }

      let upstream = await fetch(targetUrl.toString(), {
        redirect: 'manual',
        headers: {
          Accept: 'image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8',
          'User-Agent': 'OtakuFlQma-Rating-Studio/2.0',
        },
        signal: AbortSignal.timeout(10_000),
      });

      if (upstream.status >= 300 && upstream.status < 400) {
        const loc = upstream.headers.get('location');
        const nextUrl = loc ? parseSafeMediaUrl(new URL(loc, targetUrl).toString()) : null;
        if (!nextUrl) {
          return res.status(403).json({ error: 'إعادة توجيه إلى مضيف غير مسموح به.' });
        }
        targetUrl = nextUrl;
        upstream = await fetch(targetUrl.toString(), {
          redirect: 'manual',
          headers: {
            Accept: 'image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8',
            'User-Agent': 'OtakuFlQma-Rating-Studio/2.0',
          },
          signal: AbortSignal.timeout(10_000),
        });
      }

      if (!upstream.ok) {
        return res.status(502).json({ error: `تعذر جلب الصورة (${upstream.status}).` });
      }

      const contentType = (upstream.headers.get('content-type') || '')
        .split(';')[0]
        .trim()
        .toLowerCase();
      if (!ALLOWED_IMAGE_MIME_TYPES.has(contentType)) {
        return res.status(415).json({ error: 'نوع الملف المسترجع ليس صورة صالحة.' });
      }

      const contentLength = Number(upstream.headers.get('content-length') || 0);
      if (contentLength > 10 * 1024 * 1024) {
        return res.status(413).json({ error: 'حجم الصورة يتجاوز الحد المسموح (10MB).' });
      }

      const buffer = Buffer.from(await upstream.arrayBuffer());
      if (buffer.byteLength > 10 * 1024 * 1024) {
        return res.status(413).json({ error: 'حجم الصورة يتجاوز الحد المسموح (10MB).' });
      }

      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      return res.send(buffer);
    } catch {
      return res.status(502).json({ error: 'تعذر تحميل الصورة عبر الخادم.' });
    }
  });

  // 100% Free Provider Status Endpoint (zero API keys required)
  app.get('/api/providers/status', (_req, res) => {
    const imdbStatus = imdbManager.getStatus();
    res.json({
      anilist: {
        configured: true,
        requiresKey: false,
        status: 'connected',
        rateLimitNote: 'GraphQL الرسمي المجاني (حتى 90 طلباً/دقيقة)',
      },
      tenrai: {
        configured: true,
        requiresKey: false,
        status: tenraiHealthState.reachable ? 'available' : 'unavailable',
        statusLabel: tenraiHealthState.statusLabel,
        lastError: tenraiHealthState.lastError,
        lastSuccessAt: tenraiHealthState.lastSuccessAt,
        rateLimitNote: 'متوافق مع MyAnimeList · مجاني (Beta · 120 طلباً/دقيقة)',
      },
      imdb: {
        configured: imdbStatus.imported,
        requiresKey: false,
        status: imdbStatus.imported ? 'connected' : 'not_imported',
        rateLimitNote:
          'فهرس محلي اختياري من datasets.imdbws.com للاستخدام غير التجاري',
        dataset: imdbStatus,
      },
      custom: {
        configured: true,
        requiresKey: false,
        status: 'available',
        rateLimitNote: 'تقييم يدوي محلي متاح دائماً (يعمل دون إنترنت)',
      },
    });
  });

  // Live Provider Connection Test (no mandatory keys)
  app.post('/api/providers/test', async (req, res) => {
    try {
      const { provider } = req.body ?? {};
      if (provider === 'anilist') {
        const data = await queryAniList(
          `query { Page(page: 1, perPage: 1) { media(type: ANIME) { id } } }`,
          {}
        );
        return res.json({
          ok: true,
          provider: 'anilist',
          message: 'تم الاتصال بواجهة AniList GraphQL المجانية بنجاح.',
          data,
        });
      }

      if (provider === 'tenrai') {
        const result = await queryTenrai('/anime?q=frieren&limit=1', {
          markUnavailableOn404: true,
        });
        if (!result.ok) {
          return res.status(200).json({
            ok: false,
            provider: 'tenrai',
            betaFailure: true,
            status: 'unavailable',
            statusLabel: 'Beta/Unavailable',
            message: result.message,
          });
        }
        return res.json({
          ok: true,
          provider: 'tenrai',
          status: 'available',
          statusLabel: 'Beta/Online',
          message:
            'تم الاتصال بواجهة Tenrai API v1 (Beta) المتوافقة مع MyAnimeList بنجاح.',
        });
      }

      if (provider === 'imdb') {
        const st = imdbManager.getStatus();
        if (!st.imported) {
          return res.status(200).json({
            ok: false,
            provider: 'imdb',
            notImported: true,
            message:
              'مجموعة بيانات IMDb المحلية الاختيارية غير مستوردة بعد. يمكنك استيرادها من ملفاتك أو من datasets.imdbws.com أدناه.',
            dataset: st,
          });
        }
        return res.json({
          ok: true,
          provider: 'imdb',
          message: `الفهرس المحلي جاهز: ${st.titleCount.toLocaleString('en-US')} عمل و ${st.episodeCount.toLocaleString('en-US')} حلقة.`,
          dataset: st,
        });
      }

      if (provider === 'custom') {
        return res.json({
          ok: true,
          provider: 'custom',
          message: 'مزود التقييم اليدوي متاح ويعمل محلياً دون اتصال.',
        });
      }

      return res.status(400).json({ error: 'مزود بيانات غير معروف.' });
    } catch (err: unknown) {
      return res.status(200).json({
        ok: false,
        message: err instanceof Error ? err.message : 'فشل اختبار الاتصال.',
      });
    }
  });

  // AniList Search Proxy (Public & Free)
  app.post('/api/providers/anilist/search', async (req, res) => {
    try {
      const { query, page, perPage, season, year, format, genre } =
        req.body ?? {};

      const safeSearch =
        typeof query === 'string' && query.trim()
          ? query.trim().slice(0, 120)
          : undefined;
      const safePage = Math.max(1, Math.min(50, Number(page) || 1));
      const safePerPage = Math.max(1, Math.min(25, Number(perPage) || 12));
      const safeYear =
        year && Number.isFinite(Number(year))
          ? Math.max(1950, Math.min(2035, Number(year)))
          : undefined;
      const safeSeason =
        typeof season === 'string' && ANILIST_SEASONS.has(season.toUpperCase())
          ? season.toUpperCase()
          : undefined;
      const safeFormat =
        typeof format === 'string' && ANILIST_FORMATS.has(format.toUpperCase())
          ? format.toUpperCase()
          : undefined;
      const safeGenre =
        typeof genre === 'string' && genre.trim()
          ? genre.trim().slice(0, 50)
          : undefined;

      const variables: Record<string, unknown> = {
        page: safePage,
        perPage: safePerPage,
      };
      if (safeSearch) variables.search = safeSearch;
      if (safeYear) variables.seasonYear = safeYear;
      if (safeSeason) variables.season = safeSeason;
      if (safeFormat) variables.format = safeFormat;
      if (safeGenre) variables.genre = safeGenre;

      const data = await queryAniList(ANILIST_SEARCH_QUERY, variables);
      return res.json(data);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'تعذر البحث عبر AniList.';
      return res.status(502).json({ error: msg });
    }
  });

  // AniList Full Anime Details Proxy (Public & Free)
  app.get('/api/providers/anilist/anime/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ error: 'معرّف الأنمي غير صالح.' });
      }
      const data = await queryAniList(ANILIST_DETAIL_QUERY, { id });
      return res.json(data);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'تعذر جلب تفاصيل الأنمي من AniList.';
      return res.status(502).json({ error: msg });
    }
  });

  // Tenrai Optional MAL-Compatible Search Proxy (Public, No Credentials, Beta Failure Safe)
  app.post('/api/providers/tenrai/search', async (req, res) => {
    const q = String(req.body?.query ?? '').trim().slice(0, 100);
    const page = Math.max(1, Math.min(20, Number(req.body?.page) || 1));
    if (!q) {
      return res.json({
        available: true,
        statusLabel: 'Beta/Online',
        items: [],
        pagination: null,
      });
    }
    const result = await queryTenrai(
      `/anime?q=${encodeURIComponent(q)}&page=${page}&limit=12&sfw=true`,
      { markUnavailableOn404: true }
    );
    if (!result.ok) {
      return res.status(200).json({
        available: false,
        betaFailure: true,
        status: 'unavailable',
        statusLabel: 'Beta/Unavailable',
        httpStatus: result.httpStatus,
        message: result.message,
        items: [],
      });
    }
    const payload = result.data as { data?: unknown[]; pagination?: unknown };
    return res.json({
      available: true,
      status: 'available',
      statusLabel: 'Beta/Online',
      items: Array.isArray(payload.data) ? payload.data : [],
      pagination: payload.pagination ?? null,
    });
  });

  // Tenrai Full Anime + Episodes Proxy (Fallback cleanly if /full or /episodes fails in Beta)
  app.get('/api/providers/tenrai/anime/:malId', async (req, res) => {
    const malId = Number(req.params.malId);
    if (!Number.isInteger(malId) || malId <= 0) {
      return res.status(400).json({
        available: false,
        statusLabel: 'Beta/Unavailable',
        message: 'معرّف MAL غير صالح.',
      });
    }

    let detailResult = await queryTenrai(`/anime/${malId}/full`);
    if (!detailResult.ok) {
      // Fallback to base /anime/{id} if /full fails
      detailResult = await queryTenrai(`/anime/${malId}`);
    }
    if (!detailResult.ok) {
      return res.status(200).json({
        available: false,
        betaFailure: true,
        status: 'unavailable',
        statusLabel: 'Beta/Unavailable',
        httpStatus: detailResult.httpStatus,
        message: detailResult.message,
        anime: null,
        episodes: [],
      });
    }

    const animeObj = (detailResult.data as { data?: unknown })?.data ?? null;

    // Fetch up to 2 pages of episodes (up to 200 episodes) with graceful error tolerance
    const episodes: unknown[] = [];
    let episodeNote: string | null = null;
    for (let page = 1; page <= 2; page++) {
      const epRes = await queryTenrai(`/anime/${malId}/episodes?page=${page}`);
      if (!epRes.ok) {
        episodeNote = epRes.message;
        break;
      }
      const epPayload = epRes.data as {
        data?: unknown[];
        pagination?: { has_next_page?: boolean };
      };
      if (Array.isArray(epPayload.data)) {
        episodes.push(...epPayload.data);
      }
      if (!epPayload.pagination?.has_next_page) break;
    }

    return res.json({
      available: true,
      status: 'available',
      statusLabel: 'Beta/Online',
      anime: animeObj,
      episodes,
      episodeNote,
    });
  });

  // IMDb Local Dataset Status, Official Optional Download, Search, Match & Clear
  app.get('/api/providers/imdb/status', (_req, res) => {
    res.json(imdbManager.getStatus());
  });

  app.post('/api/providers/imdb/import-official', async (req, res) => {
    try {
      if (imdbManager.importing) {
        return res
          .status(409)
          .json({ error: 'توجد عملية استيراد قيد التنفيذ حالياً.' });
      }
      const rawKinds = Array.isArray(req.body?.kinds)
        ? req.body.kinds
        : ['basics', 'episodes', 'ratings'];
      const kinds = rawKinds.filter(
        (k: unknown): k is ImdbDatasetKind =>
          k === 'basics' || k === 'episodes' || k === 'ratings'
      );
      if (kinds.length === 0) {
        return res.status(400).json({ error: 'لم يتم تحديد ملفات للاستيراد.' });
      }
      // Run asynchronously if full basics requested? Let's run inline or return immediately if large:
      // Actually title.basics.tsv.gz is 231MB (~8-20s); starting in background & polling status avoids HTTP timeouts!
      void imdbManager.importOfficialDataset(kinds).catch(() => {
        // Error captured in imdbManager.lastError
      });
      return res.json({
        ok: true,
        started: true,
        status: imdbManager.getStatus(),
      });
    } catch (err: unknown) {
      return res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'فشل بدء الاستيراد.',
      });
    }
  });

  app.post('/api/providers/imdb/search', (req, res) => {
    const status = imdbManager.getStatus();
    if (!status.imported) {
      return res.json({
        available: false,
        notImported: true,
        message: 'مجموعة بيانات IMDb المحلية غير مستوردة بعد.',
        items: [],
      });
    }
    const q = String(req.body?.query ?? '').trim().slice(0, 120);
    const items = imdbManager.search(q, 20);
    return res.json({ available: true, items });
  });

  app.post('/api/providers/imdb/match', (req, res) => {
    const status = imdbManager.getStatus();
    if (!status.imported) {
      return res.json({
        available: false,
        notImported: true,
        message: 'مجموعة بيانات IMDb المحلية غير مستوردة بعد.',
      });
    }

    const imdbId =
      typeof req.body?.imdbId === 'string' ? req.body.imdbId.trim() : undefined;
    const titles = Array.isArray(req.body?.titles)
      ? req.body.titles
          .filter((t: unknown): t is string => typeof t === 'string')
          .slice(0, 10)
      : [];
    const releaseYear =
      typeof req.body?.releaseYear === 'number' ? req.body.releaseYear : null;
    const format =
      typeof req.body?.format === 'string' ? req.body.format : undefined;

    const match = imdbManager.matchAnime({
      imdbId,
      titles,
      releaseYear,
      format,
    });

    if (!match.title) {
      return res.json({
        available: true,
        matched: false,
        confidence: match.confidence,
        message:
          'لم يُعثر على تطابق موثوق لهذا الأنمي في فهرس IMDb المحلي المستورد.',
      });
    }

    return res.json({
      available: true,
      matched: true,
      confidence: match.confidence,
      title: match.title,
      episodes: match.episodes,
      attribution:
        'Information courtesy of IMDb (https://www.imdb.com). Used with permission via IMDb Non-Commercial Datasets.',
    });
  });

  app.delete('/api/providers/imdb/index', (_req, res) => {
    const status = imdbManager.clear();
    res.json({ ok: true, status });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OtakuFlQma Studio running on http://0.0.0.0:${PORT} (100% Free Providers)`);
  });
}

startServer();
