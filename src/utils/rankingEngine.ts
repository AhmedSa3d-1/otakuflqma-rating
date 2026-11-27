import type {
  NormalizedAnimeRecord,
  NormalizedEpisodeRecord,
  ProviderId,
  ProviderRating,
  RankedResultItem,
  RankingQueryConfig,
} from '../types/anime';

export function getEffectiveScore10(
  rating: ProviderRating | undefined | null
): number | null {
  if (!rating) return null;
  if (
    rating.status === 'manual_override' &&
    rating.manualOverrideScore !== null &&
    rating.manualOverrideScore !== undefined &&
    Number.isFinite(rating.manualOverrideScore)
  ) {
    return Math.min(10, Math.max(0, rating.manualOverrideScore));
  }
  if (
    rating.normalizedScore10 !== null &&
    rating.normalizedScore10 !== undefined &&
    Number.isFinite(rating.normalizedScore10)
  ) {
    return Math.min(10, Math.max(0, rating.normalizedScore10));
  }
  return null;
}

function pickProviderRatingForItem(
  ratingsMap: Partial<Record<ProviderId, ProviderRating>>,
  preferredProvider: ProviderId,
  mixedSourceMode: boolean
): { provider: ProviderId; rating: ProviderRating | null } {
  const preferred = ratingsMap[preferredProvider];
  if (preferred && getEffectiveScore10(preferred) !== null) {
    return { provider: preferredProvider, rating: preferred };
  }

  // Never silently replace missing ratings unless mixedSourceMode is explicitly enabled
  if (!mixedSourceMode) {
    return {
      provider: preferredProvider,
      rating: preferred ?? null,
    };
  }

  const fallbackOrder: ProviderId[] = [
    'imdb',
    'tenrai',
    'anilist',
    'custom',
  ];
  for (const pid of fallbackOrder) {
    const candidate = ratingsMap[pid];
    if (candidate && getEffectiveScore10(candidate) !== null) {
      return { provider: pid, rating: candidate };
    }
  }

  return { provider: preferredProvider, rating: null };
}

export function runRankingEngine(
  records: NormalizedAnimeRecord[],
  config: RankingQueryConfig
): RankedResultItem[] {
  const isEpisodeMode =
    config.mode === 'highest_episodes' ||
    config.mode === 'lowest_episodes' ||
    config.mode === 'latest_episodes';

  const candidates: RankedResultItem[] = [];

  if (isEpisodeMode) {
    for (const anime of records) {
      for (const ep of anime.episodes) {
        const picked = pickProviderRatingForItem(
          ep.ratingsByProvider,
          config.provider,
          config.mixedSourceMode
        );
        const score10 = getEffectiveScore10(picked.rating);
        const votes = picked.rating?.voteCount ?? null;

        if (score10 === null && !config.includeMissingRatings) continue;
        if (score10 !== null && score10 < config.minRating) continue;
        if (
          config.minVotes > 0 &&
          (votes === null || votes < config.minVotes)
        ) {
          continue;
        }

        candidates.push({
          rank: 0,
          kind: 'episode',
          anime,
          episode: ep,
          activeProvider: picked.provider,
          ratingInfo: picked.rating,
          effectiveScore10: score10,
          isMissingRating: score10 === null,
        });
      }
    }
  } else {
    for (const anime of records) {
      const picked = pickProviderRatingForItem(
        anime.ratingsByProvider,
        config.provider,
        config.mixedSourceMode
      );
      const score10 = getEffectiveScore10(picked.rating);
      const votes = picked.rating?.voteCount ?? null;

      if (score10 === null && !config.includeMissingRatings) continue;
      if (score10 !== null && score10 < config.minRating) continue;
      if (config.minVotes > 0 && (votes === null || votes < config.minVotes)) {
        continue;
      }

      candidates.push({
        rank: 0,
        kind: 'anime',
        anime,
        activeProvider: picked.provider,
        ratingInfo: picked.rating,
        effectiveScore10: score10,
        isMissingRating: score10 === null,
      });
    }
  }

  const effectiveDir =
    config.mode === 'lowest_episodes' ? 'asc' : config.sortDir;

  candidates.sort((a, b) => {
    if (config.mode === 'latest_episodes') {
      const dateA = a.episode?.airDate ? Date.parse(a.episode.airDate) : 0;
      const dateB = b.episode?.airDate ? Date.parse(b.episode.airDate) : 0;
      if (dateA !== dateB) return dateB - dateA;
    }

    const sa = a.effectiveScore10;
    const sb = b.effectiveScore10;
    if (sa === null && sb === null) {
      return compareTie(a, b, config.tieBreaker);
    }
    if (sa === null) return 1;
    if (sb === null) return -1;

    if (sa !== sb) {
      return effectiveDir === 'desc' ? sb - sa : sa - sb;
    }
    return compareTie(a, b, config.tieBreaker);
  });

  return candidates
    .slice(0, Math.max(1, config.limit))
    .map((item, idx) => ({ ...item, rank: idx + 1 }));
}

function compareTie(
  a: RankedResultItem,
  b: RankedResultItem,
  tieBreaker: RankingQueryConfig['tieBreaker']
): number {
  if (tieBreaker === 'votes_then_episode') {
    const va = a.ratingInfo?.voteCount ?? 0;
    const vb = b.ratingInfo?.voteCount ?? 0;
    if (va !== vb) return vb - va;
  }
  if (tieBreaker === 'episode_asc' || tieBreaker === 'votes_then_episode') {
    const ea = a.episode?.episodeNumber ?? 0;
    const eb = b.episode?.episodeNumber ?? 0;
    if (ea !== eb) return ea - eb;
  }
  return a.anime.titleRomaji.localeCompare(b.anime.titleRomaji);
}

export function createManualEpisodeRecord(
  animeInternalId: string,
  seasonNumber: number,
  episodeNumber: number,
  title: string,
  rating10: number | null,
  provider: ProviderId = 'custom'
): NormalizedEpisodeRecord {
  const now = new Date().toISOString();
  return {
    id: `ep-manual-${animeInternalId}-s${seasonNumber}-e${episodeNumber}-${Date.now()}`,
    animeInternalId,
    seasonNumber,
    episodeNumber,
    title: title.trim() || `الحلقة ${episodeNumber}`,
    alternativeTitle: '',
    airDate: '',
    stillUrl: '',
    isManual: true,
    lastUpdatedAt: now,
    ratingsByProvider:
      rating10 !== null
        ? {
            [provider]: {
              provider,
              originalScore: rating10,
              originalScale: 10,
              normalizedScore10: Number(
                Math.min(10, Math.max(0, rating10)).toFixed(2)
              ),
              voteCount: null,
              retrievedAt: now,
              status: 'manual_override',
              manualOverrideScore: rating10,
            },
          }
        : {},
  };
}
