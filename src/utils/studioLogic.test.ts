import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampImageSettings,
  computePreviewScale,
  formatRating,
  getAssetUrl,
  getDimensionsForPreset,
  normalizeLegacyProviderId,
  reorderEntryRank,
  reorderLayer,
  resolveLogoUrl,
  sortEntriesByEpisode,
  sortEntriesByRating,
  validateProjectJson,
} from './studioLogic';
import {
  computeAnimeMatchConfidence,
  mergeProviderDataPreservingOwnership,
} from './animeMatcher';
import { runRankingEngine } from './rankingEngine';
import type { AnimeEntry, LayerState } from '../types/studio';
import type { NormalizedAnimeRecord } from '../types/anime';

const SAMPLE_ENTRIES: AnimeEntry[] = [
  {
    id: 'a',
    rank: 1,
    animeTitleAr: 'السيف القرمزي',
    animeTitleEn: 'Crimson Blade',
    seasonLabel: 'S1',
    episodeNumber: 12,
    episodeTitle: 'نهاية الكسوف',
    genres: 'أكشن · فانتازيا',
    rating: 9.4,
    ratingSource: 'IMDb',
    quote: '',
    imageUrl: '',
    imageFocusX: 50,
    imageFocusY: 25,
    imageZoom: 1,
  },
  {
    id: 'b',
    rank: 2,
    animeTitleAr: 'السيف القرمزي',
    animeTitleEn: 'Crimson Blade',
    seasonLabel: 'S1',
    episodeNumber: 4,
    episodeTitle: 'العهد الأول',
    genres: 'أكشن · دراما',
    rating: 9.85,
    ratingSource: 'IMDb',
    quote: '',
    imageUrl: '',
    imageFocusX: 50,
    imageFocusY: 25,
    imageZoom: 1,
  },
  {
    id: 'c',
    rank: 3,
    animeTitleAr: 'السيف القرمزي',
    animeTitleEn: 'Crimson Blade',
    seasonLabel: 'S1',
    episodeNumber: 8,
    episodeTitle: 'سقوط القلعة',
    genres: 'أكشن · غموض',
    rating: 8.9,
    ratingSource: 'Tenrai',
    quote: '',
    imageUrl: '',
    imageFocusX: 50,
    imageFocusY: 25,
    imageZoom: 1,
  },
];

test('normalizeLegacyProviderId migrates legacy mal/tmdb IDs safely', () => {
  assert.equal(normalizeLegacyProviderId('mal'), 'tenrai');
  assert.equal(normalizeLegacyProviderId('tmdb'), 'anilist');
  assert.equal(normalizeLegacyProviderId('imdb'), 'imdb');
  assert.equal(normalizeLegacyProviderId('custom'), 'custom');
  assert.equal(normalizeLegacyProviderId(undefined), 'anilist');
});

test('formatRating handles null, clamps 0..10, and respects decimals', () => {
  assert.equal(formatRating(null, 1), '—');
  assert.equal(formatRating(9.756, 2), '9.76');
  assert.equal(formatRating(9.756, 1), '9.8');
  assert.equal(formatRating(14, 1), '10.0');
  assert.equal(formatRating(-3, 2), '0.00');
});

test('sortEntriesByRating sorts descending and pushes null ratings last', () => {
  const withNull: AnimeEntry[] = [
    ...SAMPLE_ENTRIES,
    { ...SAMPLE_ENTRIES[0], id: 'd', rating: null, episodeNumber: 1 },
  ];
  const sorted = sortEntriesByRating(withNull, 'desc');
  assert.deepEqual(
    sorted.map((e) => e.id),
    ['b', 'a', 'c', 'd']
  );
  assert.deepEqual(
    sorted.map((e) => e.rank),
    [1, 2, 3, 4]
  );
});

test('sortEntriesByEpisode sorts ascending and updates rank', () => {
  const sorted = sortEntriesByEpisode(SAMPLE_ENTRIES, 'asc');
  assert.deepEqual(
    sorted.map((e) => e.episodeNumber),
    [4, 8, 12]
  );
});

test('reorderEntryRank and reorderLayer preserve boundaries', () => {
  const movedUp = reorderEntryRank(SAMPLE_ENTRIES, 'c', 'up');
  assert.deepEqual(
    movedUp.map((e) => e.id),
    ['a', 'c', 'b']
  );

  const layers: LayerState[] = [
    { id: 'background', labelAr: 'خلفية', visible: true, locked: false },
    { id: 'header', labelAr: 'عنوان', visible: true, locked: false },
  ];
  const swapped = reorderLayer(layers, 'header', 'up');
  assert.deepEqual(
    swapped.map((l) => l.id),
    ['header', 'background']
  );
});

test('getDimensionsForPreset & computePreviewScale & clampImageSettings', () => {
  assert.deepEqual(getDimensionsForPreset('portrait_4_5'), {
    width: 1080,
    height: 1350,
  });
  assert.deepEqual(getDimensionsForPreset('custom', 120, 5000), {
    width: 320,
    height: 3840,
  });
  const scale = computePreviewScale(1080, 1350, 600, 720, 40);
  assert.ok(scale > 0.4 && scale < 0.55);

  const clamped = clampImageSettings({
    zoom: 5,
    saturation: 260,
    brightness: 10,
  });
  assert.equal(clamped.zoom, 2.5);
  assert.equal(clamped.saturation, 180);
  assert.equal(clamped.brightness, 40);
});

test('validateProjectJson accepts nullable ratings and rejects invalid values', () => {
  assert.equal(validateProjectJson({ entries: [{ rating: 12 }] }).ok, false);
  const valid = validateProjectJson({
    name: 'تصنيف الموسم',
    entries: [{ animeTitleAr: 'أنمي', rating: null, ratingSource: 'IMDb' }],
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.entries?.[0].rating, null);
  }
});

test('animeMatcher enforces confidence threshold and keeps ratings isolated', () => {
  const exact = computeAnimeMatchConfidence(
    { anilistId: 16498, titleRomaji: 'Shingeki no Kyojin', releaseYear: 2013 },
    { anilistId: 16498, titleRomaji: 'Attack on Titan', releaseYear: 2013 }
  );
  assert.equal(exact.status, 'exact_id');

  const movieVsTv = computeAnimeMatchConfidence(
    { titleEn: 'Demon Slayer', releaseYear: 2019, format: 'TV' },
    { titleEn: 'Demon Slayer', releaseYear: 2020, format: 'MOVIE' }
  );
  assert.equal(movieVsTv.status, 'mismatch');

  const uncertainSameTitle = computeAnimeMatchConfidence(
    { titleEn: 'Demon Slayer' },
    { titleEn: 'Demon Slayer' }
  );
  assert.equal(uncertainSameTitle.status, 'uncertain');

  const base: NormalizedAnimeRecord = {
    internalId: 'anilist-1',
    anilistId: 1,
    titleEn: 'Test Anime',
    titleRomaji: 'Test Anime',
    titleNative: '',
    titleAr: '',
    alternativeTitles: [],
    synopsis: '',
    posterUrl: '',
    coverUrl: '',
    backdropUrl: '',
    genres: [],
    tags: [],
    releaseYear: 2024,
    season: 'SPRING',
    format: 'TV',
    episodeCount: 12,
    studios: [],
    popularity: 1000,
    sourceLinks: {},
    ratingsByProvider: {
      anilist: {
        provider: 'anilist',
        originalScore: 86,
        originalScale: 100,
        normalizedScore10: 8.6,
        voteCount: 1000,
        retrievedAt: '2026-01-01',
        status: 'imported',
      },
    },
    relations: [],
    episodes: [],
    lastSyncedAt: '2026-01-01',
  };

  const merged = mergeProviderDataPreservingOwnership(base, {
    provider: 'tenrai',
    tenraiId: 999,
    ratingsByProvider: {
      tenrai: {
        provider: 'tenrai',
        originalScore: 8.1,
        originalScale: 10,
        normalizedScore10: 8.1,
        voteCount: 300,
        retrievedAt: '2026-01-02',
        status: 'imported',
      },
    },
  });
  assert.equal(merged.ratingsByProvider.anilist?.normalizedScore10, 8.6);
  assert.equal(merged.ratingsByProvider.tenrai?.normalizedScore10, 8.1);
});

test('runRankingEngine respects single provider, mixed-source opt-in, and minVotes', () => {
  const anime: NormalizedAnimeRecord = {
    internalId: 'a1',
    titleEn: 'Alpha',
    titleRomaji: 'Alpha',
    titleNative: '',
    titleAr: '',
    alternativeTitles: [],
    synopsis: '',
    posterUrl: '',
    coverUrl: '',
    backdropUrl: '',
    genres: [],
    tags: [],
    releaseYear: 2025,
    season: 'WINTER',
    format: 'TV',
    episodeCount: 2,
    studios: [],
    popularity: 500,
    sourceLinks: {},
    ratingsByProvider: {},
    relations: [],
    lastSyncedAt: '2026-01-01',
    episodes: [
      {
        id: 'ep1',
        animeInternalId: 'a1',
        seasonNumber: 1,
        episodeNumber: 1,
        title: 'One',
        alternativeTitle: '',
        airDate: '2025-01-01',
        stillUrl: '',
        isManual: false,
        lastUpdatedAt: '2026-01-01',
        ratingsByProvider: {
          tenrai: {
            provider: 'tenrai',
            originalScore: 4.2,
            originalScale: 5,
            normalizedScore10: 8.4,
            voteCount: 50,
            retrievedAt: '2026-01-01',
            status: 'imported',
          },
        },
      },
      {
        id: 'ep2',
        animeInternalId: 'a1',
        seasonNumber: 1,
        episodeNumber: 2,
        title: 'Two',
        alternativeTitle: '',
        airDate: '2025-01-08',
        stillUrl: '',
        isManual: false,
        lastUpdatedAt: '2026-01-01',
        ratingsByProvider: {
          imdb: {
            provider: 'imdb',
            originalScore: 9.7,
            originalScale: 10,
            normalizedScore10: 9.7,
            voteCount: 1200,
            retrievedAt: '2026-01-01',
            status: 'manual_override',
            manualOverrideScore: 9.7,
          },
        },
      },
    ],
  };

  // Strict single-provider IMDb excludes ep1 when includeMissingRatings=false
  const strictImdb = runRankingEngine([anime], {
    mode: 'highest_episodes',
    provider: 'imdb',
    mixedSourceMode: false,
    limit: 10,
    minVotes: 0,
    minRating: 0,
    sortDir: 'desc',
    includeMissingRatings: false,
    tieBreaker: 'votes_then_episode',
  });
  assert.equal(strictImdb.length, 1);
  assert.equal(strictImdb[0].episode?.episodeNumber, 2);

  // Mixed source mode includes ep1 using its Tenrai rating with activeProvider='tenrai'
  const mixed = runRankingEngine([anime], {
    mode: 'highest_episodes',
    provider: 'imdb',
    mixedSourceMode: true,
    limit: 10,
    minVotes: 0,
    minRating: 0,
    sortDir: 'desc',
    includeMissingRatings: false,
    tieBreaker: 'votes_then_episode',
  });
  assert.equal(mixed.length, 2);
  assert.equal(mixed[1].activeProvider, 'tenrai');
});

test('getAssetUrl and resolveLogoUrl normalize paths and preserve data URIs', () => {
  assert.equal(getAssetUrl('logo.png'), './logo.png');
  assert.equal(getAssetUrl('/logo.png'), './logo.png');
  assert.equal(
    getAssetUrl('data:image/png;base64,123'),
    'data:image/png;base64,123'
  );
  assert.equal(
    getAssetUrl('https://example.com/logo.png'),
    'https://example.com/logo.png'
  );

  assert.equal(resolveLogoUrl(undefined), './logo.png');
  assert.equal(resolveLogoUrl(''), './logo.png');
  assert.equal(resolveLogoUrl('/logo.png'), './logo.png');
  assert.equal(resolveLogoUrl('./logo.png'), './logo.png');
  assert.equal(
    resolveLogoUrl('/assets/aistudio/Logo_372f86d9.png'),
    './logo.png'
  );
  assert.equal(
    resolveLogoUrl('data:image/png;base64,abc'),
    'data:image/png;base64,abc'
  );
  assert.equal(
    resolveLogoUrl('https://cdn.example.com/custom.png'),
    'https://cdn.example.com/custom.png'
  );
});

