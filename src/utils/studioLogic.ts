import type { ProviderId } from '../types/anime';
import type {
  AnimeEntry,
  AspectRatioPreset,
  DesignProject,
  ImageSettings,
  LayerState,
  TemplateCategory,
} from '../types/studio';

export const DIMENSION_PRESETS: Record<
  Exclude<AspectRatioPreset, 'custom'>,
  { labelAr: string; labelEn: string; width: number; height: number }
> = {
  portrait_4_5: {
    labelAr: 'بورتريه إنستغرام',
    labelEn: 'Instagram Portrait',
    width: 1080,
    height: 1350,
  },
  story_9_16: {
    labelAr: 'ستوري / ريلز',
    labelEn: 'Story / Reels',
    width: 1080,
    height: 1920,
  },
  square_1_1: {
    labelAr: 'مربع',
    labelEn: 'Square',
    width: 1080,
    height: 1080,
  },
  landscape_16_9: {
    labelAr: 'عرضي سينمائي',
    labelEn: 'Landscape',
    width: 1920,
    height: 1080,
  },
};

export const PROVIDER_LABELS: Record<
  ProviderId,
  { nameAr: string; nameEn: string }
> = {
  anilist: { nameAr: 'AniList', nameEn: 'AniList' },
  tenrai: { nameAr: 'Tenrai (MAL)', nameEn: 'Tenrai' },
  imdb: { nameAr: 'IMDb (محلي)', nameEn: 'IMDb' },
  custom: { nameAr: 'تقييم يدوي', nameEn: 'Manual' },
};

export function normalizeLegacyProviderId(raw: string | undefined): ProviderId {
  if (raw === 'anilist' || raw === 'tenrai' || raw === 'imdb' || raw === 'custom') {
    return raw;
  }
  if (raw === 'mal') return 'tenrai';
  if (raw === 'tmdb') return 'anilist';
  return 'anilist';
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function formatRating(
  value: number | null | undefined,
  decimals: 0 | 1 | 2
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const clamped = clampNumber(value, 0, 10);
  return clamped.toFixed(decimals);
}

export function getDimensionsForPreset(
  preset: AspectRatioPreset,
  customW = 1080,
  customH = 1350
): { width: number; height: number } {
  if (preset === 'custom') {
    return {
      width: Math.round(clampNumber(customW, 320, 3840)),
      height: Math.round(clampNumber(customH, 320, 3840)),
    };
  }
  const found = DIMENSION_PRESETS[preset];
  return { width: found.width, height: found.height };
}

export function computePreviewScale(
  canvasWidth: number,
  canvasHeight: number,
  containerWidth: number,
  containerHeight: number,
  padding = 48
): number {
  const availW = Math.max(160, containerWidth - padding);
  const availH = Math.max(160, containerHeight - padding);
  const scaleW = availW / Math.max(1, canvasWidth);
  const scaleH = availH / Math.max(1, canvasHeight);
  return Number(clampNumber(Math.min(scaleW, scaleH, 1), 0.12, 1).toFixed(4));
}

export function sortEntriesByRating(
  entries: AnimeEntry[],
  direction: 'desc' | 'asc' = 'desc'
): AnimeEntry[] {
  const sorted = [...entries].sort((a, b) => {
    const ra = a.rating ?? -1;
    const rb = b.rating ?? -1;
    if (ra === -1 && rb === -1) return a.episodeNumber - b.episodeNumber;
    if (ra === -1) return 1;
    if (rb === -1) return -1;
    return direction === 'desc' ? rb - ra : ra - rb;
  });
  return sorted.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

export function sortEntriesByEpisode(
  entries: AnimeEntry[],
  direction: 'asc' | 'desc' = 'asc'
): AnimeEntry[] {
  const sorted = [...entries].sort((a, b) =>
    direction === 'asc'
      ? a.episodeNumber - b.episodeNumber
      : b.episodeNumber - a.episodeNumber
  );
  return sorted.map((item, idx) => ({ ...item, rank: idx + 1 }));
}

export function reorderEntryRank(
  entries: AnimeEntry[],
  entryId: string,
  direction: 'up' | 'down'
): AnimeEntry[] {
  const idx = entries.findIndex((e) => e.id === entryId);
  if (idx === -1) return entries;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= entries.length) return entries;

  const copy = [...entries];
  const [moved] = copy.splice(idx, 1);
  copy.splice(targetIdx, 0, moved);
  return copy.map((item, index) => ({ ...item, rank: index + 1 }));
}

export function reorderLayer(
  layers: LayerState[],
  layerId: LayerState['id'],
  direction: 'up' | 'down'
): LayerState[] {
  const idx = layers.findIndex((l) => l.id === layerId);
  if (idx === -1) return layers;
  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= layers.length) return layers;
  const copy = [...layers];
  const [moved] = copy.splice(idx, 1);
  copy.splice(targetIdx, 0, moved);
  return copy;
}

export function clampImageSettings(
  partial: Partial<ImageSettings>
): Partial<ImageSettings> {
  const out: Partial<ImageSettings> = { ...partial };
  if (typeof out.zoom === 'number') out.zoom = clampNumber(out.zoom, 1, 2.5);
  if (typeof out.offsetX === 'number')
    out.offsetX = clampNumber(out.offsetX, -50, 50);
  if (typeof out.offsetY === 'number')
    out.offsetY = clampNumber(out.offsetY, -50, 50);
  if (typeof out.brightness === 'number')
    out.brightness = clampNumber(out.brightness, 40, 150);
  if (typeof out.contrast === 'number')
    out.contrast = clampNumber(out.contrast, 60, 160);
  if (typeof out.saturation === 'number')
    out.saturation = clampNumber(out.saturation, 0, 180);
  if (typeof out.blur === 'number') out.blur = clampNumber(out.blur, 0, 24);
  if (typeof out.opacity === 'number')
    out.opacity = clampNumber(out.opacity, 0, 100);
  if (typeof out.overlayOpacity === 'number')
    out.overlayOpacity = clampNumber(out.overlayOpacity, 0, 95);
  return out;
}

export function getEntryLimitsForCategory(category: TemplateCategory): {
  min: number;
  max: number;
} {
  switch (category) {
    case 'top_episodes':
      return { min: 3, max: 15 };
    case 'anime_episode_list':
      return { min: 5, max: 30 };
    case 'seasonal_rankings':
      return { min: 3, max: 15 };
    case 'single_episode':
      return { min: 1, max: 1 };
  }
}

export function getCategoryLabelAr(category: TemplateCategory): string {
  switch (category) {
    case 'top_episodes':
      return 'أعلى حلقات الأنمي تقييماً';
    case 'anime_episode_list':
      return 'تقييم حلقات أنمي معين';
    case 'seasonal_rankings':
      return 'أعلى أنميات الموسم تقييماً';
    case 'single_episode':
      return 'بطاقة تقييم أنمي أو حلقة منفردة';
  }
}

export function validateProjectJson(raw: unknown):
  | { ok: true; data: Partial<DesignProject> }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'يجب أن يكون ملف JSON كائناً صالحاً.' };
  }
  const obj = raw as Record<string, unknown>;

  if (!Array.isArray(obj.entries)) {
    return {
      ok: false,
      error: 'حقل entries مفقود أو ليس مصفوفة صالحة من عناصر الأنمي.',
    };
  }

  const sanitizedEntries: AnimeEntry[] = [];
  for (let i = 0; i < obj.entries.length; i++) {
    const item = obj.entries[i];
    if (!item || typeof item !== 'object') {
      return {
        ok: false,
        error: `العنصر رقم ${i + 1} غير صالح داخل مصفوفة entries.`,
      };
    }
    const e = item as Record<string, unknown>;
    let ratingVal: number | null = null;
    if (e.rating !== null && e.rating !== undefined && e.rating !== '') {
      const parsedRating = Number(e.rating);
      if (!Number.isFinite(parsedRating) || parsedRating < 0 || parsedRating > 10) {
        return {
          ok: false,
          error: `تقييم العنصر رقم ${i + 1} يجب أن يكون بين 0 و 10.`,
        };
      }
      ratingVal = Number(parsedRating.toFixed(2));
    }

    sanitizedEntries.push({
      id: typeof e.id === 'string' && e.id ? e.id : `imported-${i + 1}`,
      rank: Number.isFinite(Number(e.rank)) ? Number(e.rank) : i + 1,
      animeTitleAr: String(e.animeTitleAr ?? e.animeTitle ?? 'أنمي بدون اسم'),
      animeTitleEn: String(e.animeTitleEn ?? ''),
      seasonLabel: String(e.seasonLabel ?? 'الموسم 1'),
      episodeNumber: Number.isFinite(Number(e.episodeNumber))
        ? Number(e.episodeNumber)
        : i + 1,
      episodeTitle: String(e.episodeTitle ?? ''),
      genres: String(e.genres ?? ''),
      rating: ratingVal,
      ratingSource: String(e.ratingSource ?? 'Custom'),
      originStatus:
        e.originStatus === 'imported' ||
        e.originStatus === 'manual_override' ||
        e.originStatus === 'missing'
          ? e.originStatus
          : 'manual_override',
      quote: String(e.quote ?? ''),
      imageUrl: typeof e.imageUrl === 'string' ? e.imageUrl : '',
      imageFocusX: clampNumber(Number(e.imageFocusX ?? 50), 0, 100),
      imageFocusY: clampNumber(Number(e.imageFocusY ?? 30), 0, 100),
      imageZoom: clampNumber(Number(e.imageZoom ?? 1), 1, 2.5),
    });
  }

  const result: Partial<DesignProject> = {
    entries: sanitizedEntries,
  };

  if (typeof obj.name === 'string' && obj.name.trim()) {
    result.name = obj.name.trim();
  }
  if (
    obj.category === 'top_episodes' ||
    obj.category === 'anime_episode_list' ||
    obj.category === 'seasonal_rankings' ||
    obj.category === 'single_episode'
  ) {
    result.category = obj.category;
  }
  if (obj.header && typeof obj.header === 'object') {
    result.header = obj.header as DesignProject['header'];
  }
  if (typeof obj.width === 'number' && typeof obj.height === 'number') {
    result.width = Math.round(clampNumber(obj.width, 320, 3840));
    result.height = Math.round(clampNumber(obj.height, 320, 3840));
  }

  return { ok: true, data: result };
}

export function getAssetUrl(path: string): string {
  if (!path) return '';
  if (
    path.startsWith('data:') ||
    path.startsWith('blob:') ||
    path.startsWith('http://') ||
    path.startsWith('https://')
  ) {
    return path;
  }

  const cleanPath = path.startsWith('/') ? path.slice(1) : path;

  // In the browser, dynamically resolve the application's base path so subpath deployments
  // like GitHub Pages (e.g. /otakuflqma-rating/) resolve assets reliably without 404s.
  if (typeof window !== 'undefined' && window.location) {
    let basePath = window.location.pathname || '/';
    if (/\/[^/]+\.[^/]+$/.test(basePath)) {
      basePath = basePath.slice(0, basePath.lastIndexOf('/') + 1);
    } else if (!basePath.endsWith('/')) {
      basePath = `${basePath}/`;
    }
    return `${basePath}${cleanPath}`;
  }

  const base =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env.BASE_URL || './'
      : './';
  if (base === './') return `./${cleanPath}`;
  return base.endsWith('/') ? `${base}${cleanPath}` : `${base}/${cleanPath}`;
}

export function resolveLogoUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') {
    return getAssetUrl('logo.png');
  }

  const trimmed = url.trim();

  // Recognize any variant of the default logo or legacy AI studio asset path
  if (
    !trimmed ||
    trimmed === 'logo.png' ||
    trimmed === './logo.png' ||
    trimmed === '/logo.png' ||
    trimmed.endsWith('/logo.png') ||
    trimmed.includes('Logo_372f86d9')
  ) {
    return getAssetUrl('logo.png');
  }

  // Preserve custom uploaded data URIs or external URLs
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  ) {
    return trimmed;
  }

  return getAssetUrl(trimmed);
}


