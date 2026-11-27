export type ProviderId = 'anilist' | 'tenrai' | 'imdb' | 'custom';

export type LegacyProviderId = ProviderId | 'mal' | 'tmdb';

export type DataOriginStatus =
  | 'imported'
  | 'manual_override'
  | 'missing'
  | 'outdated'
  | 'unverified';

export interface ProviderRating {
  provider: ProviderId;
  originalScore: number | null;
  originalScale: 5 | 10 | 100;
  normalizedScore10: number | null;
  voteCount: number | null;
  retrievedAt: string;
  sourceUrl?: string;
  sourceIdentifier?: string;
  status: DataOriginStatus;
  manualOverrideScore?: number | null;
  manualNote?: string;
}

export interface AnimeRelationItem {
  id: string;
  anilistId?: number;
  relationType: string;
  titleRomaji: string;
  titleEn: string;
  titleNative: string;
  format: string;
  seasonYear?: number;
  coverImage?: string;
}

export interface NormalizedEpisodeRecord {
  id: string;
  animeInternalId: string;
  seasonNumber: number;
  episodeNumber: number;
  title: string;
  alternativeTitle: string;
  airDate: string;
  stillUrl: string;
  ratingsByProvider: Partial<Record<ProviderId, ProviderRating>>;
  isManual: boolean;
  lastUpdatedAt: string;
}

export interface NormalizedAnimeRecord {
  internalId: string;
  anilistId?: number;
  malId?: number;
  tenraiId?: number;
  imdbId?: string;
  titleEn: string;
  titleRomaji: string;
  titleNative: string;
  titleAr: string;
  alternativeTitles: string[];
  synopsis: string;
  posterUrl: string;
  coverUrl: string;
  backdropUrl: string;
  genres: string[];
  tags: string[];
  releaseYear: number | null;
  season: string;
  format: string;
  episodeCount: number | null;
  studios: string[];
  popularity: number | null;
  sourceLinks: Partial<Record<ProviderId, string>>;
  ratingsByProvider: Partial<Record<ProviderId, ProviderRating>>;
  relations: AnimeRelationItem[];
  episodes: NormalizedEpisodeRecord[];
  lastSyncedAt: string;
}

export interface ImdbDatasetFileMeta {
  imported: boolean;
  fileName: string;
  rowCount: number;
  importedAt: string;
}

export interface ImdbDatasetStatus {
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
    basics: ImdbDatasetFileMeta | null;
    episodes: ImdbDatasetFileMeta | null;
    ratings: ImdbDatasetFileMeta | null;
  };
}

export interface ProviderConfigState {
  id: ProviderId;
  nameAr: string;
  nameEn: string;
  enabled: boolean;
  requiresKey: false;
  configuredOnServer: boolean;
  status:
    | 'connected'
    | 'available'
    | 'unavailable'
    | 'not_imported'
    | 'disabled'
    | 'error';
  statusLabel?: string;
  lastSuccessAt: string | null;
  lastError: string | null;
  rateLimitNote: string;
  imdbDataset?: ImdbDatasetStatus;
}

export type RankingMode =
  | 'highest_episodes'
  | 'highest_anime'
  | 'lowest_episodes'
  | 'latest_episodes'
  | 'seasonal_rankings'
  | 'custom';

export type TieBreakerRule =
  | 'votes_then_episode'
  | 'episode_asc'
  | 'title_alpha';

export interface RankingQueryConfig {
  mode: RankingMode;
  provider: ProviderId;
  mixedSourceMode: boolean;
  limit: number;
  minVotes: number;
  minRating: number;
  sortDir: 'desc' | 'asc';
  includeMissingRatings: boolean;
  tieBreaker: TieBreakerRule;
}

export interface RankedResultItem {
  rank: number;
  kind: 'episode' | 'anime';
  anime: NormalizedAnimeRecord;
  episode?: NormalizedEpisodeRecord;
  activeProvider: ProviderId;
  ratingInfo: ProviderRating | null;
  effectiveScore10: number | null;
  isMissingRating: boolean;
}

export interface SearchFilters {
  query: string;
  year: string;
  season: string;
  format: string;
  genre: string;
  page: number;
  provider?: 'anilist' | 'tenrai';
}
