import type {
  NormalizedAnimeRecord,
  ProviderId,
  ProviderRating,
} from '../types/anime';

export interface MatchEvaluation {
  confidence: number; // 0 to 1
  status: 'exact_id' | 'high' | 'uncertain' | 'mismatch';
  reasons: string[];
}

export function normalizeAnimeTitle(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[\u064B-\u065F]/g, '') // strip Arabic diacritics
    .replace(/[:\-–—.,!?'"()\[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function computeAnimeMatchConfidence(
  base: Partial<NormalizedAnimeRecord>,
  candidate: Partial<NormalizedAnimeRecord>
): MatchEvaluation {
  const reasons: string[] = [];

  // 1. Exact External ID Matches
  if (base.anilistId && candidate.anilistId && base.anilistId === candidate.anilistId) {
    return { confidence: 1, status: 'exact_id', reasons: ['تطابق معرّف AniList'] };
  }
  if (base.malId && candidate.malId && base.malId === candidate.malId) {
    return { confidence: 0.98, status: 'exact_id', reasons: ['تطابق معرّف MyAnimeList / Tenrai'] };
  }
  if (base.tenraiId && candidate.tenraiId && base.tenraiId === candidate.tenraiId) {
    return { confidence: 0.98, status: 'exact_id', reasons: ['تطابق معرّف Tenrai'] };
  }
  if (base.imdbId && candidate.imdbId && base.imdbId === candidate.imdbId) {
    return { confidence: 0.96, status: 'exact_id', reasons: ['تطابق معرّف IMDb'] };
  }

  // 2. Title Comparison
  const baseTitles = [
    base.titleEn,
    base.titleRomaji,
    base.titleNative,
    base.titleAr,
    ...(base.alternativeTitles ?? []),
  ]
    .filter((t): t is string => Boolean(t && t.trim()))
    .map(normalizeAnimeTitle);

  const candTitles = [
    candidate.titleEn,
    candidate.titleRomaji,
    candidate.titleNative,
    candidate.titleAr,
    ...(candidate.alternativeTitles ?? []),
  ]
    .filter((t): t is string => Boolean(t && t.trim()))
    .map(normalizeAnimeTitle);

  let titleScore = 0;
  for (const bt of baseTitles) {
    for (const ct of candTitles) {
      if (!bt || !ct) continue;
      if (bt === ct) {
        titleScore = Math.max(titleScore, 0.7);
      } else if (bt.includes(ct) || ct.includes(bt)) {
        const lenRatio =
          Math.min(bt.length, ct.length) / Math.max(bt.length, ct.length);
        if (lenRatio > 0.65) {
          titleScore = Math.max(titleScore, 0.48);
        }
      }
    }
  }
  if (titleScore >= 0.7) {
    reasons.push('تطابق تام في العنوان');
  } else if (titleScore > 0) {
    reasons.push('تشابه جزئي في العنوان');
  }

  // 3. Release Year Comparison
  let yearScore = 0;
  if (base.releaseYear && candidate.releaseYear) {
    const diff = Math.abs(base.releaseYear - candidate.releaseYear);
    if (diff === 0) {
      yearScore = 0.2;
      reasons.push('تطابق سنة الإصدار');
    } else if (diff >= 2) {
      yearScore = -0.25;
      reasons.push('اختلاف سنة الإصدار');
    }
  }

  // 4. Format Comparison
  let formatScore = 0;
  if (base.format && candidate.format) {
    const bf = base.format.toUpperCase();
    const cf = candidate.format.toUpperCase();
    if (bf === cf) {
      formatScore = 0.1;
      reasons.push('تطابق نوع العمل');
    } else if (
      (bf === 'MOVIE' && cf !== 'MOVIE') ||
      (cf === 'MOVIE' && bf !== 'MOVIE')
    ) {
      formatScore = -0.25;
      reasons.push('اختلاف النوع (فيلم مقابل مسلسل)');
    }
  }

  const confidence = Math.max(
    0,
    Math.min(1, Number((titleScore + yearScore + formatScore).toFixed(2)))
  );

  let status: MatchEvaluation['status'] = 'mismatch';
  if (confidence >= 0.85) status = 'high';
  else if (confidence >= 0.5) status = 'uncertain';

  return { confidence, status, reasons };
}

/**
 * Merges secondary provider metadata into a primary anime record
 * while keeping every provider's ratings strictly isolated.
 */
export function mergeProviderDataPreservingOwnership(
  primary: NormalizedAnimeRecord,
  secondary: Partial<NormalizedAnimeRecord> & { provider: ProviderId }
): NormalizedAnimeRecord {
  const mergedRatings: Partial<Record<ProviderId, ProviderRating>> = {
    ...primary.ratingsByProvider,
    ...(secondary.ratingsByProvider ?? {}),
  };

  return {
    ...primary,
    malId: primary.malId ?? secondary.malId,
    tenraiId: primary.tenraiId ?? secondary.tenraiId,
    imdbId: primary.imdbId ?? secondary.imdbId,
    backdropUrl: primary.backdropUrl || secondary.backdropUrl || '',
    alternativeTitles: Array.from(
      new Set([
        ...primary.alternativeTitles,
        ...(secondary.alternativeTitles ?? []),
      ])
    ),
    sourceLinks: {
      ...primary.sourceLinks,
      ...(secondary.sourceLinks ?? {}),
    },
    ratingsByProvider: mergedRatings,
    lastSyncedAt: new Date().toISOString(),
  };
}
