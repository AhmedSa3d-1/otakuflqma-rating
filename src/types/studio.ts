import type { DataOriginStatus, ProviderId } from './anime';

export type TemplateCategory =
  | 'top_episodes'
  | 'anime_episode_list'
  | 'seasonal_rankings'
  | 'single_episode';

export type VisualStyleId =
  | 'dark_red_cinema'
  | 'golden_summit'
  | 'midnight_blue'
  | 'glass_ranking'
  | 'minimal_black'
  | 'anime_editorial'
  | 'neon_crimson'
  | 'premium_white_gold';

export type AspectRatioPreset =
  | 'portrait_4_5'
  | 'story_9_16'
  | 'square_1_1'
  | 'landscape_16_9'
  | 'custom';

export type ArabicFontFamily = 'Cairo' | 'Tajawal' | 'IBM Plex Sans Arabic';
export type CardImagePosition = 'right' | 'left' | 'background';
export type SeasonalLayoutMode = 'list' | 'grid' | 'podium';
export type LayerKey =
  | 'background'
  | 'header'
  | 'entries'
  | 'character'
  | 'footer';

export interface AnimeEntry {
  id: string;
  rank: number;
  animeTitleAr: string;
  animeTitleEn: string;
  seasonLabel: string;
  episodeNumber: number;
  episodeTitle: string;
  genres: string;
  rating: number | null;
  ratingSource: string;
  providerId?: ProviderId;
  originStatus?: DataOriginStatus;
  voteCount?: number | null;
  quote: string;
  imageUrl: string;
  imageFocusX: number; // 0 to 100
  imageFocusY: number; // 0 to 100
  imageZoom: number; // 1 to 2.5
}

export interface HeaderContent {
  arabicTitle: string;
  englishTitle: string;
  animeName: string;
  seasonNumber: string;
  episodeNumber: string;
  episodeTitle: string;
  ratingSource: string;
  publicationDate: string;
  customSubtitle: string;
  showDate: boolean;
  showEnglishTitle: boolean;
  showSubtitle: boolean;
}

export interface ImageSettings {
  url: string;
  zoom: number; // 1.0 - 2.5
  offsetX: number; // -50 to 50
  offsetY: number; // -50 to 50
  brightness: number; // 40 to 150
  contrast: number; // 60 to 160
  saturation: number; // 0 to 180
  blur: number; // 0 to 24
  opacity: number; // 0 to 100
  overlayOpacity: number; // 0 to 95
  gradientOverlay: boolean;
  isAiGenerated?: boolean;
}

export interface TypographySettings {
  fontFamily: ArabicFontFamily;
  titleSize: number; // 28 - 84
  titleWeight: 600 | 700 | 800 | 900;
  titleColor: string;
  subtitleColor: string;
  align: 'right' | 'center' | 'left';
  direction: 'rtl' | 'ltr';
  letterSpacing: number; // -1 to 6
  lineHeight: number; // 1.0 to 1.8
  shadowStrength: number; // 0 to 24
  outlineWidth: number; // 0 to 4
  outlineColor: string;
  offsetY: number; // -40 to 40
}

export interface CardStyleSettings {
  borderRadius: number; // 0 - 32
  borderWidth: number; // 0 - 4
  borderColor: string;
  bgOpacity: number; // 10 - 100
  glassBlur: number; // 0 - 24
  shadowIntensity: number; // 0 - 40
  cardGap: number; // 6 - 32
  cardHeight: number; // 64 - 160
  imagePosition: CardImagePosition;
  gradientOverlay: boolean;
  seasonalLayout: SeasonalLayoutMode;
  cardTextColor: string;
  cardSubtextColor: string;
}

export interface RatingDisplaySettings {
  decimalPlaces: 0 | 1 | 2;
  showOutOfTen: boolean;
  showGoldStar: boolean;
  showSourceLabel: boolean;
  showRankBadge: boolean;
  mixedSourceMode: boolean;
  ratingColor: string;
  starColor: string;
  rankBadgeBg: string;
  rankBadgeText: string;
}

export interface FooterBrandingSettings {
  enabled: boolean;
  mode: 'logo_text' | 'text_only';
  position: 'bottom_center' | 'bottom_start' | 'bottom_end' | 'top_start';
  size: 'sm' | 'md' | 'lg';
  opacity: number; // 20 - 100
  handleText: string;
  brandLabel: string;
  showSocialIcons: boolean;
  customLogoUrl: string;
}

export interface LayerState {
  id: LayerKey;
  labelAr: string;
  visible: boolean;
  locked: boolean;
}

export interface DesignProject {
  id: string;
  name: string;
  category: TemplateCategory;
  styleId: VisualStyleId;
  aspectRatio: AspectRatioPreset;
  width: number;
  height: number;
  transparentBg: boolean;
  jpgQuality: number; // 50 to 100
  selectedProvider: ProviderId;
  backgroundColor: string;
  surfaceColor: string;
  accentColor: string;
  goldColor: string;
  header: HeaderContent;
  backgroundImage: ImageSettings;
  characterImage: ImageSettings;
  typography: TypographySettings;
  cardStyle: CardStyleSettings;
  ratingStyle: RatingDisplaySettings;
  footer: FooterBrandingSettings;
  entries: AnimeEntry[];
  layers: LayerState[];
  createdAt: string;
  updatedAt: string;
}

export interface VisualStylePreset {
  id: VisualStyleId;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  backgroundColor: string;
  surfaceColor: string;
  accentColor: string;
  goldColor: string;
  titleColor: string;
  subtitleColor: string;
  cardTextColor: string;
  cardSubtextColor: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  bgOpacity: number;
  glassBlur: number;
  ratingColor: string;
  rankBadgeBg: string;
  rankBadgeText: string;
  gradientOverlay: boolean;
}

export interface TemplateDefinition {
  id: string;
  nameAr: string;
  nameEn: string;
  category: TemplateCategory;
  styleId: VisualStyleId;
  aspectRatio: AspectRatioPreset;
  descriptionAr: string;
  projectFactory: () => DesignProject;
}

export interface ExportRecord {
  id: string;
  projectId: string;
  projectName: string;
  category: TemplateCategory;
  format: 'png' | 'jpg';
  width: number;
  height: number;
  exportedAt: string;
}

export interface UploadedAssetRecord {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  kind: 'background' | 'character' | 'episode' | 'poster' | 'logo';
  createdAt: string;
}

export interface AppSettings {
  defaultProvider: ProviderId;
  defaultAspectRatio: AspectRatioPreset;
  defaultFontFamily: ArabicFontFamily;
  defaultJpgQuality: number;
  defaultFooterHandle: string;
  defaultFooterEnabled: boolean;
  enabledProviders: Record<ProviderId, boolean>;
}

