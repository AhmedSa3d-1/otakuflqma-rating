import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  convertImdbJsonToDesignEntries,
  createAnimeRecordFromImdbJson,
  isImdbEpisodeJsonCandidate,
  mergeImdbJsonIntoAnime,
  parseImdbEpisodeJson,
  parseImdbEpisodeTitle,
} from './imdbJsonImport';
import type { NormalizedAnimeRecord } from '../types/anime';

test('parseImdbEpisodeJson parses attached IMDb JSON file accurately', () => {
  const filePath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/imdb-com-2026-11-27-2__1__269e07cb.json'
  );
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as unknown;

  assert.equal(isImdbEpisodeJsonCandidate(raw), true);

  const parsed = parseImdbEpisodeJson(raw);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  assert.equal(parsed.episodes.length, 9);
  assert.equal(parsed.ratedCount, 8);
  assert.equal(parsed.unratedCount, 1);
  assert.deepEqual(parsed.seasonNumbers, [5]);

  assert.equal(parsed.episodes[0].seasonNumber, 5);
  assert.equal(parsed.episodes[0].episodeNumber, 1);
  assert.equal(parsed.episodes[0].episodeTitle, 'The Battle Begins');
  assert.equal(parsed.episodes[0].airDate, 'Sat, Oct 3, 2026');
  assert.equal(parsed.episodes[0].rating, 9.3);
  assert.ok(parsed.episodes[0].imageUrl.startsWith('https://m.media-amazon.com/'));

  assert.equal(parsed.episodes[4].episodeNumber, 5);
  assert.equal(parsed.episodes[4].rating, 9.9);

  // Episode 9 has empty string rating -> null (missing, never 0)
  assert.equal(parsed.episodes[8].episodeNumber, 9);
  assert.equal(parsed.episodes[8].episodeTitle, 'Yuno Gurinberiôru');
  assert.equal(parsed.episodes[8].rating, null);
});

test('parseImdbEpisodeTitle supports common IMDb title formats', () => {
  assert.deepEqual(parseImdbEpisodeTitle('S5.E1 ∙ The Battle Begins', 1), {
    seasonNumber: 5,
    episodeNumber: 1,
    episodeTitle: 'The Battle Begins',
  });
  assert.deepEqual(parseImdbEpisodeTitle('S2E14 - Finale', 1), {
    seasonNumber: 2,
    episodeNumber: 14,
    episodeTitle: 'Finale',
  });
  assert.deepEqual(parseImdbEpisodeTitle('EP 7: Awakening', 1), {
    seasonNumber: 1,
    episodeNumber: 7,
    episodeTitle: 'Awakening',
  });
});

test('parseImdbEpisodeJson rejects invalid scores and empty arrays', () => {
  assert.equal(parseImdbEpisodeJson([]).ok, false);
  assert.equal(
    parseImdbEpisodeJson([{ title: 'S1.E1 ∙ Test', rating: 11 }]).ok,
    false
  );
  assert.equal(
    parseImdbEpisodeJson([{ title: 'S1.E1 ∙ Test', rating: 'bad' }]).ok,
    false
  );
  assert.equal(
    isImdbEpisodeJsonCandidate({ entries: [{ animeTitleAr: 'X' }] }),
    false
  );
});

test('mergeImdbJsonIntoAnime, createAnimeRecordFromImdbJson, and convertImdbJsonToDesignEntries work cleanly', () => {
  const parsed = parseImdbEpisodeJson([
    {
      title: 'S5.E1 ∙ The Battle Begins',
      data: 'Sat, Oct 3, 2026',
      rating: 9.3,
      image: 'https://m.media-amazon.com/images/ep1.jpg',
    },
    {
      title: 'S5.E2 ∙ Upcoming',
      data: 'Sat, Oct 10, 2026',
      rating: '',
      image: 'https://m.media-amazon.com/images/ep2.jpg',
    },
  ]);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const baseAnime: NormalizedAnimeRecord = {
    internalId: 'anilist-1',
    titleEn: 'Test Anime',
    titleRomaji: 'Test Anime',
    titleNative: '',
    titleAr: 'أنمي تجريبي',
    alternativeTitles: [],
    synopsis: '',
    posterUrl: 'https://s4.anilist.co/poster.jpg',
    coverUrl: 'https://s4.anilist.co/poster.jpg',
    backdropUrl: '',
    genres: [],
    tags: [],
    releaseYear: 2026,
    season: 'FALL',
    format: 'TV',
    episodeCount: 1,
    studios: [],
    popularity: null,
    sourceLinks: {},
    ratingsByProvider: {},
    relations: [],
    episodes: [
      {
        id: 'ep-1',
        animeInternalId: 'anilist-1',
        seasonNumber: 1,
        episodeNumber: 1,
        title: 'Old Ep 1',
        alternativeTitle: '',
        airDate: '',
        stillUrl: '',
        ratingsByProvider: {},
        isManual: false,
        lastUpdatedAt: '2026-01-01',
      },
    ],
    lastSyncedAt: '2026-01-01',
  };

  const merged = mergeImdbJsonIntoAnime(baseAnime, parsed.episodes, {
    mode: 'merge',
  });
  assert.equal(merged.matchedCount, 1);
  assert.equal(merged.addedCount, 1);
  assert.equal(merged.updatedAnime.episodes.length, 2);
  assert.equal(
    merged.updatedAnime.episodes[0].ratingsByProvider.imdb?.normalizedScore10,
    9.3
  );
  assert.equal(
    merged.updatedAnime.episodes[0].ratingsByProvider.imdb?.status,
    'manual_override'
  );
  assert.equal(
    merged.updatedAnime.episodes[1].ratingsByProvider.imdb?.normalizedScore10,
    null
  );
  assert.equal(
    merged.updatedAnime.episodes[1].ratingsByProvider.imdb?.status,
    'missing'
  );

  const created = createAnimeRecordFromImdbJson('Black Clover', parsed.episodes);
  assert.equal(created.episodes.length, 2);
  assert.equal(created.posterUrl, 'https://m.media-amazon.com/images/ep1.jpg');

  const designEntries = convertImdbJsonToDesignEntries(parsed.episodes, {
    animeTitleAr: 'بلاك كلوفر',
  });
  assert.equal(designEntries.length, 2);
  assert.equal(designEntries[0].ratingSource, 'IMDb');
  assert.equal(designEntries[0].seasonLabel, 'S5 · EP 1');
  assert.equal(designEntries[0].rating, 9.3);
  assert.equal(designEntries[1].rating, null);
});
