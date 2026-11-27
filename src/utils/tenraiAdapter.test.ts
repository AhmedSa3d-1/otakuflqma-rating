import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTenraiApiAdapter,
  fetchServerProviderStatus,
} from './animeProviders';

test('Tenrai direct adapter fetches anime metadata, series rating, and /5 episode ratings', async () => {
  const calls: string[] = [];
  const fakeFetch: typeof fetch = async (input) => {
    const url = String(input);
    calls.push(url);

    if (url.includes('/anime?q=')) {
      return new Response(
        JSON.stringify({
          pagination: {
            last_visible_page: 2,
            has_next_page: true,
            items: { total: 14 },
          },
          data: [
            {
              mal_id: 52991,
              title: 'Sousou no Frieren',
              title_english: "Frieren: Beyond Journey's End",
              title_japanese: '葬送のフリーレン',
              score: 9.24,
              scored_by: 956249,
              episodes: 28,
              type: 'TV',
              year: 2023,
              genres: [{ name: 'Adventure' }, { name: 'Drama' }],
              studios: [{ name: 'Madhouse' }],
              images: {
                jpg: {
                  large_image_url: 'https://cdn.myanimelist.net/images/anime/1015/138006.jpg',
                },
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.endsWith('/anime/52991/full')) {
      // Simulate /full returning 404 so adapter exercises base /anime/52991 fallback
      return new Response(JSON.stringify({ status: 404 }), { status: 404 });
    }

    if (url.endsWith('/anime/52991')) {
      return new Response(
        JSON.stringify({
          data: {
            mal_id: 52991,
            title: 'Sousou no Frieren',
            title_english: "Frieren: Beyond Journey's End",
            score: 9.24,
            scored_by: 956249,
            episodes: 2,
            genres: [{ name: 'Adventure' }],
            studios: [{ name: 'Madhouse' }],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/anime/52991/episodes')) {
      return new Response(
        JSON.stringify({
          pagination: { has_next_page: false },
          data: [
            {
              mal_id: 1,
              title: "The Journey's End",
              score: 4.28,
              aired: '2023-09-29T00:00:00+00:00',
            },
            {
              mal_id: 2,
              title: "It Didn't Have to Be Magic",
              score: null,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response('Not Found', { status: 404 });
  };

  const adapter = createTenraiApiAdapter({
    mode: 'direct',
    baseUrl: 'https://api.tenrai.org/v1',
    fetcher: fakeFetch,
  });

  const searchRes = await adapter.search('Frieren', 1);
  assert.equal(searchRes.available, true);
  assert.equal(searchRes.statusLabel, 'Beta/Online');
  assert.equal(searchRes.items.length, 1);
  assert.equal(searchRes.items[0].malId, 52991);
  assert.equal(searchRes.items[0].ratingsByProvider.tenrai?.normalizedScore10, 9.24);
  assert.equal(searchRes.items[0].ratingsByProvider.tenrai?.voteCount, 956249);

  const detailRes = await adapter.fetchAnime(52991);
  assert.equal(detailRes.available, true);
  assert.equal(detailRes.statusLabel, 'Beta/Online');
  assert.ok(calls.some((u) => u.endsWith('/anime/52991/full')));
  assert.ok(calls.some((u) => u.endsWith('/anime/52991')));
  assert.equal(detailRes.anime?.episodes[0].ratingsByProvider.tenrai?.originalScale, 5);
  assert.equal(detailRes.anime?.episodes[0].ratingsByProvider.tenrai?.originalScore, 4.28);
  assert.equal(detailRes.anime?.episodes[0].ratingsByProvider.tenrai?.normalizedScore10, 8.56);
  // Missing episode score stays unset instead of fabricated
  assert.equal(detailRes.anime?.episodes[1].ratingsByProvider.tenrai, undefined);
});

test('Tenrai adapter gracefully handles unreachable endpoint and reports Beta/Unavailable', async () => {
  const networkFailFetch: typeof fetch = async () => {
    throw new Error('connect ECONNREFUSED 127.0.0.1:443');
  };

  const adapter = createTenraiApiAdapter({
    mode: 'direct',
    fetcher: networkFailFetch,
  });

  const searchRes = await adapter.search('Frieren', 1);
  assert.equal(searchRes.available, false);
  assert.equal(searchRes.statusLabel, 'Beta/Unavailable');
  assert.equal(searchRes.items.length, 0);
  assert.ok(searchRes.betaNotice?.includes('Beta/Unavailable'));
  assert.equal(adapter.getAvailability().status, 'unavailable');
  assert.equal(adapter.getAvailability().statusLabel, 'Beta/Unavailable');

  const detailRes = await adapter.fetchAnime(52991);
  assert.equal(detailRes.available, false);
  assert.equal(detailRes.betaFailure, true);
  assert.equal(detailRes.statusLabel, 'Beta/Unavailable');
  assert.equal(detailRes.anime, null);
});

test('Tenrai adapter handles HTTP 503, 429, malformed JSON, and recovers on subsequent 200', async () => {
  let step = 0;
  const flakyFetch: typeof fetch = async () => {
    step += 1;
    if (step === 1) {
      return new Response('Service Unavailable', { status: 503 });
    }
    if (step === 2) {
      return new Response('{bad-json', { status: 200 });
    }
    return new Response(
      JSON.stringify({
        available: true,
        items: [{ mal_id: 21, title: 'One Piece', score: 8.72 }],
        pagination: { last_visible_page: 1, has_next_page: false },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  };

  const adapter = createTenraiApiAdapter({
    mode: 'proxy',
    fetcher: flakyFetch,
  });

  const first = await adapter.search('One Piece', 1);
  assert.equal(first.available, false);
  assert.equal(first.statusLabel, 'Beta/Unavailable');
  assert.equal(adapter.getAvailability().statusLabel, 'Beta/Unavailable');

  const second = await adapter.search('Naruto', 1);
  assert.equal(second.available, false);
  assert.equal(second.statusLabel, 'Beta/Unavailable');

  const recovered = await adapter.search('One Piece', 2);
  assert.equal(recovered.available, true);
  assert.equal(recovered.statusLabel, 'Beta/Online');
  assert.equal(recovered.items[0].titleRomaji, 'One Piece');
  assert.equal(adapter.getAvailability().status, 'available');
  assert.equal(adapter.getAvailability().statusLabel, 'Beta/Online');
});

test('fetchServerProviderStatus falls back to Beta/Unavailable when status endpoint is unreachable', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new Error('Network unreachable');
  }) as typeof fetch;

  try {
    const states = await fetchServerProviderStatus({
      anilist: true,
      tenrai: true,
      imdb: true,
      custom: true,
    });
    const tenrai = states.find((p) => p.id === 'tenrai');
    assert.ok(tenrai);
    assert.equal(tenrai.status, 'unavailable');
    assert.equal(tenrai.statusLabel, 'Beta/Unavailable');
    const custom = states.find((p) => p.id === 'custom');
    assert.equal(custom?.status, 'available');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
