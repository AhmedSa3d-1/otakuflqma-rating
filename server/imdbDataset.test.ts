import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'stream';
import zlib from 'zlib';
import {
  createEmptyImdbIndex,
  importImdbBasicsStream,
  importImdbEpisodesStream,
  importImdbRatingsStream,
  matchAnimeInLocalImdbIndex,
  searchLocalImdbIndex,
} from './imdbDataset';

const SAMPLE_BASICS_TSV = [
  'tconst\ttitleType\tprimaryTitle\toriginalTitle\tisAdult\tstartYear\tendYear\truntimeMinutes\tgenres',
  'tt22248376\ttvSeries\tFrieren: Beyond Journey\'s End\tSousou no Frieren\t0\t2023\t\\N\t24\tAdventure,Animation,Drama',
  'tt99999999\ttvSeries\tLive Action Drama\tLive Action Drama\t0\t2023\t\\N\t45\tDrama',
  'tt88888888\ttvSeries\tAdult Filtered\tAdult Filtered\t1\t2023\t\\N\t24\tAnimation',
].join('\n');

const SAMPLE_EPISODES_TSV = [
  'tconst\tparentTconst\tseasonNumber\tepisodeNumber',
  'tt29368186\ttt22248376\t1\t1',
  'tt29368187\ttt22248376\t1\t2',
  'tt29368188\ttt22248376\t1\t3',
].join('\n');

const SAMPLE_RATINGS_TSV = [
  'tconst\taverageRating\tnumVotes',
  'tt22248376\t8.9\t48200',
  'tt29368186\t8.6\t3100',
  // Intentionally omit tt29368187 (EP 2) so unrated episode stays null
  'tt29368188\t9.1\t2850',
].join('\n');

test('IMDb dataset streams parse gzipped basics, episodes, and ratings accurately', async () => {
  const index = createEmptyImdbIndex();

  const basicsGz = zlib.gzipSync(Buffer.from(SAMPLE_BASICS_TSV, 'utf-8'));
  const keptBasics = await importImdbBasicsStream(
    Readable.from(basicsGz),
    index,
    {
      fileName: 'title.basics.tsv.gz',
      isGzip: true,
      filterAnimationOnly: true,
    }
  );
  // Adult title excluded, non-Animation excluded when filterAnimationOnly=true
  assert.equal(keptBasics, 1);
  assert.equal(index.meta.titleCount, 1);

  const epsGz = zlib.gzipSync(Buffer.from(SAMPLE_EPISODES_TSV, 'utf-8'));
  const keptEps = await importImdbEpisodesStream(Readable.from(epsGz), index, {
    fileName: 'title.episode.tsv.gz',
    isGzip: true,
  });
  assert.equal(keptEps, 3);
  assert.equal(index.meta.episodeCount, 3);

  const ratingsGz = zlib.gzipSync(Buffer.from(SAMPLE_RATINGS_TSV, 'utf-8'));
  await importImdbRatingsStream(Readable.from(ratingsGz), index, {
    fileName: 'title.ratings.tsv.gz',
    isGzip: true,
  });

  assert.equal(index.meta.ratedTitleCount, 1);
  // Only 2 of 3 episodes have ratings; EP 2 must stay null
  assert.equal(index.meta.ratedEpisodeCount, 2);

  const searchHits = searchLocalImdbIndex(index, 'Frieren');
  assert.equal(searchHits.length, 1);
  assert.equal(searchHits[0].tconst, 'tt22248376');
  assert.equal(searchHits[0].averageRating, 8.9);
  assert.equal(searchHits[0].numVotes, 48200);

  const matched = matchAnimeInLocalImdbIndex(index, {
    titles: ["Frieren: Beyond Journey's End", 'Sousou no Frieren'],
    releaseYear: 2023,
    format: 'TV',
  });
  assert.ok(matched.title);
  assert.equal(matched.title?.tconst, 'tt22248376');
  assert.ok(matched.confidence >= 0.9);
  assert.equal(matched.episodes.length, 3);
  const ep2 = matched.episodes.find((e) => e.episodeNumber === 2);
  assert.equal(ep2?.averageRating, null);
  assert.equal(ep2?.numVotes, null);
});

test('IMDb dataset supports importing ratings before basics (out-of-order)', async () => {
  const index = createEmptyImdbIndex();

  await importImdbRatingsStream(
    Readable.from(Buffer.from(SAMPLE_RATINGS_TSV, 'utf-8')),
    index,
    { fileName: 'title.ratings.tsv', isGzip: false }
  );

  await importImdbBasicsStream(
    Readable.from(Buffer.from(SAMPLE_BASICS_TSV, 'utf-8')),
    index,
    {
      fileName: 'title.basics.tsv',
      isGzip: false,
      filterAnimationOnly: false,
    }
  );

  // Live Action Drama + Frieren both kept when filterAnimationOnly=false; adult excluded
  assert.equal(index.meta.titleCount, 2);
  assert.equal(index.titles['tt22248376'].averageRating, 8.9);
  assert.equal(index.titles['tt99999999'].averageRating, null);
});
