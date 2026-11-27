import React from 'react';
import type {
  AnimeEntry,
  DesignProject,
  LayerKey,
} from '../types/studio';
import { formatRating, getAssetUrl, resolveLogoUrl } from '../utils/studioLogic';
import { GoldCrownIcon } from './BrandLogo';

interface InfographicArtboardProps {
  project: DesignProject;
  artboardRef?: React.RefObject<HTMLDivElement | null>;
  selectedLayer?: LayerKey | null;
  onSelectLayer?: (layer: LayerKey) => void;
  interactive?: boolean;
  showGuides?: boolean;
}

function hexToRgba(hex: string, opacityPercent: number): string {
  const alpha = Math.max(0, Math.min(1, opacityPercent / 100));
  const cleaned = hex.replace('#', '').trim();
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (cleaned.length === 6) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  }
  return `rgba(30, 34, 43, ${alpha})`;
}

const StarIcon: React.FC<{ color: string; size?: number }> = ({
  color,
  size = 24,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={color}
    xmlns="http://www.w3.org/2000/svg"
    style={{ flexShrink: 0 }}
    aria-hidden="true"
  >
    <path d="M12 2.4L14.92 8.32L21.45 9.27L16.72 13.88L17.84 20.38L12 17.31L6.16 20.38L7.28 13.88L2.55 9.27L9.08 8.32L12 2.4Z" />
  </svg>
);

const SocialDots: React.FC<{ color: string; size: number }> = ({
  color,
  size,
}) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: Math.round(size * 0.55),
      color,
    }}
    aria-hidden="true"
  >
    {/* Facebook */}
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/>
    </svg>
    {/* Instagram */}
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
    </svg>
    {/* Threads */}
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2c5.523 0 10 4.477 10 10s-4.477 10-10 10S2 17.523 2 12c0-2.508.928-4.8 2.467-6.567" />
      <path d="M15.731 11.832c-.086-.717-.58-1.282-1.503-1.282-1.42 0-2.316 1.116-2.316 3.12 0 1.956.884 3.033 2.27 3.033 1.05 0 1.636-.597 1.764-1.536" />
      <path d="M14.185 16.89c-1.127.332-2.392-.166-2.825-1.243-.433-1.077-.193-2.652.718-3.729.851-.995 2.155-1.52 3.563-1.409.11 0 .221.011.331.022.055 1.05-.055 2.127-.475 3.122-.42 1.005-1.077 1.679-1.312 1.933z" />
    </svg>
  </span>
);

export const InfographicArtboard: React.FC<InfographicArtboardProps> = ({
  project,
  artboardRef,
  selectedLayer,
  onSelectLayer,
  interactive = false,
  showGuides = false,
}) => {
  const isLayerVisible = (id: LayerKey) =>
    project.layers.find((l) => l.id === id)?.visible ?? true;

  const fontStack = `"${project.typography.fontFamily}", "Cairo", "IBM Plex Sans Arabic", sans-serif`;
  const isLandscape = project.width > project.height * 1.15;
  const isCompactSquare = project.height <= 1100 && project.width <= 1100;

  const padX = Math.round(project.width * 0.055);
  const padY = Math.round(project.height * 0.045);

  const cardBg = hexToRgba(project.surfaceColor, project.cardStyle.bgOpacity);
  const cardText = project.cardStyle.cardTextColor || '#FFFFFF';
  const cardSubtext = project.cardStyle.cardSubtextColor || '#CCCAC5';
  const isLightTheme = project.styleId === 'premium_white_gold';

  const textShadowCss =
    project.typography.shadowStrength > 0
      ? `0 ${Math.round(project.typography.shadowStrength * 0.35)}px ${
          project.typography.shadowStrength
        }px rgba(0,0,0,${isLightTheme ? 0.16 : 0.72})`
      : 'none';

  const outlineCss =
    project.typography.outlineWidth > 0
      ? `${project.typography.outlineWidth}px ${project.typography.outlineColor}`
      : undefined;

  const footerTopMode = project.footer.enabled && project.footer.position === 'top_start';

  const renderFooter = () => {
    if (!project.footer.enabled || !isLayerVisible('footer')) return null;

    const fontSize =
      project.footer.size === 'sm' ? 16 : project.footer.size === 'lg' ? 24 : 20;
    const iconSize =
      project.footer.size === 'sm' ? 18 : project.footer.size === 'lg' ? 28 : 22;

    const justify =
      project.footer.position === 'bottom_center'
        ? 'center'
        : project.footer.position === 'bottom_end'
        ? 'flex-end'
        : 'flex-start';

    return (
      <div
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          onSelectLayer?.('footer');
        }}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: justify,
          gap: 14,
          opacity: project.footer.opacity / 100,
          paddingTop: footerTopMode ? 0 : 12,
          paddingBottom: footerTopMode ? 12 : 0,
          position: 'relative',
          zIndex: 5,
          cursor: interactive ? 'pointer' : 'default',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 12,
            padding: '8px 18px',
            borderRadius: 12,
            backgroundColor: 'rgba(16, 19, 24, 0.72)',
            border: `1px solid ${hexToRgba(project.goldColor, 35)}`,
          }}
        >
          {project.footer.mode === 'logo_text' && (
            <img
              src={resolveLogoUrl(project.footer.customLogoUrl)}
              alt="OtakuFlQma"
              referrerPolicy="no-referrer"
              onError={(e) => {
                if (e.currentTarget.src !== './logo.png') {
                  e.currentTarget.src = './logo.png';
                }
              }}
              style={{
                width: iconSize + 8,
                height: iconSize + 8,
                objectFit: 'contain',
                borderRadius: 4,
                flexShrink: 0,
              }}
            />
          )}
          <span
            style={{
              fontFamily: '"Outfit", "Cairo", sans-serif',
              fontSize,
              fontWeight: 800,
              color: '#FFFFFF',
              letterSpacing: 0.4,
              whiteSpace: 'nowrap',
            }}
            dir="ltr"
          >
            {project.footer.handleText || '@OtakuFlQma'}
          </span>
          <span style={{ color: hexToRgba('#FFFFFF', 35), fontSize }}>·</span>
          <span
            style={{
              fontFamily: fontStack,
              fontSize: Math.round(fontSize * 0.85),
              fontWeight: 600,
              color: '#CCCAC5',
              whiteSpace: 'nowrap',
            }}
          >
            {project.footer.brandLabel || 'أوتاكو في القمة'}
          </span>
          {project.footer.showSocialIcons && (
            <>
              <span style={{ color: hexToRgba('#FFFFFF', 35), fontSize }}>·</span>
              <SocialDots color="#CCCAC5" size={Math.round(fontSize * 0.82)} />
            </>
          )}
        </div>
        {interactive && selectedLayer === 'footer' && (
          <div
            data-export-ignore="true"
            style={{
              position: 'absolute',
              inset: -4,
              border: '2px dashed #E60066',
              borderRadius: 14,
              pointerEvents: 'none',
            }}
          />
        )}
      </div>
    );
  };

  const renderHeader = () => {
    if (!isLayerVisible('header')) return null;

    const textAlign = project.typography.align;
    const alignItems =
      textAlign === 'center'
        ? 'center'
        : textAlign === 'left'
        ? 'flex-end'
        : 'flex-start';

    return (
      <div
        onClick={(e) => {
          if (!interactive) return;
          e.stopPropagation();
          onSelectLayer?.('header');
        }}
        style={{
          position: 'relative',
          zIndex: 5,
          display: 'flex',
          flexDirection: 'column',
          alignItems,
          textAlign,
          gap: 8,
          transform: `translateY(${project.typography.offsetY}px)`,
          cursor: interactive ? 'pointer' : 'default',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
            justifyContent:
              textAlign === 'center'
                ? 'center'
                : textAlign === 'left'
                ? 'flex-end'
                : 'flex-start',
          }}
        >
          <span
            style={{
              display: 'inline-block',
              width: 28,
              height: 4,
              borderRadius: 2,
              backgroundColor: project.accentColor,
            }}
          />
          {project.header.showEnglishTitle && project.header.englishTitle && (
            <span
              dir="ltr"
              style={{
                fontFamily: '"Outfit", sans-serif',
                fontSize: Math.max(14, Math.round(project.typography.titleSize * 0.3)),
                fontWeight: 700,
                letterSpacing: 2.2,
                color: project.goldColor,
                textTransform: 'uppercase',
              }}
            >
              {project.header.englishTitle}
            </span>
          )}
          {project.header.showDate && project.header.publicationDate && (
            <span
              style={{
                fontFamily: fontStack,
                fontSize: Math.max(13, Math.round(project.typography.titleSize * 0.28)),
                fontWeight: 600,
                color: project.typography.subtitleColor,
              }}
            >
              · {project.header.publicationDate}
            </span>
          )}
        </div>

        <h1
          style={{
            margin: 0,
            fontFamily: fontStack,
            fontSize: project.typography.titleSize,
            fontWeight: project.typography.titleWeight,
            color: project.typography.titleColor,
            lineHeight: project.typography.lineHeight || 1.18,
            letterSpacing: project.typography.letterSpacing,
            textShadow: textShadowCss,
            WebkitTextStroke: outlineCss,
          }}
        >
          {project.header.arabicTitle}
        </h1>

        {project.header.showSubtitle && project.header.customSubtitle && (
          <p
            style={{
              margin: 0,
              fontFamily: fontStack,
              fontSize: Math.max(15, Math.round(project.typography.titleSize * 0.35)),
              fontWeight: 500,
              color: project.typography.subtitleColor,
              lineHeight: 1.45,
              maxWidth: '92%',
            }}
          >
            {project.header.customSubtitle}
          </p>
        )}

        {interactive && selectedLayer === 'header' && (
          <div
            data-export-ignore="true"
            style={{
              position: 'absolute',
              inset: -8,
              border: '2px dashed #E60066',
              borderRadius: 12,
              pointerEvents: 'none',
            }}
          />
        )}
      </div>
    );
  };

  const renderRatingPill = (entry: AnimeEntry, large = false) => {
    const scoreText = formatRating(
      entry.rating,
      project.ratingStyle.decimalPlaces
    );
    const numSize = large
      ? Math.round(Math.min(project.width, project.height) * 0.115)
      : isCompactSquare
      ? 34
      : 42;
    const starSize = large ? Math.round(numSize * 0.56) : Math.round(numSize * 0.62);

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: large ? 'center' : 'flex-end',
          gap: large ? 6 : 2,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: large ? 14 : 8,
            direction: 'ltr',
          }}
        >
          {project.ratingStyle.showGoldStar && (
            <StarIcon color={project.ratingStyle.starColor} size={starSize} />
          )}
          <span
            style={{
              fontFamily: '"Outfit", "Cairo", sans-serif',
              fontVariantNumeric: 'tabular-nums',
              fontSize: numSize,
              fontWeight: 800,
              lineHeight: 1,
              color: project.ratingStyle.ratingColor,
              letterSpacing: -0.5,
            }}
          >
            {scoreText}
            {project.ratingStyle.showOutOfTen && (
              <span
                style={{
                  fontSize: Math.round(numSize * 0.42),
                  fontWeight: 600,
                  color: hexToRgba(project.ratingStyle.ratingColor, 60),
                  marginLeft: 3,
                }}
              >
                /10
              </span>
            )}
          </span>
        </div>

        {project.ratingStyle.showSourceLabel && entry.ratingSource && (
          <span
            dir="ltr"
            style={{
              fontFamily: '"Outfit", sans-serif',
              fontSize: large ? 18 : 13,
              fontWeight: 700,
              color: project.goldColor,
              letterSpacing: 0.8,
            }}
          >
            {entry.ratingSource}
            {project.ratingStyle.mixedSourceMode ? ' · MIXED' : ''}
          </span>
        )}
      </div>
    );
  };

  const renderTopEpisodesBody = () => {
    const entries = project.entries.slice(0, 15);
    const count = Math.max(1, entries.length);
    const availableBodyH = project.height - padY * 2 - 230;
    const computedRowH = Math.min(
      project.cardStyle.cardHeight,
      Math.max(
        56,
        Math.floor(
          (availableBodyH - project.cardStyle.cardGap * (count - 1)) / count
        )
      )
    );
    const compact = computedRowH < 86;

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: project.cardStyle.cardGap,
          flex: 1,
          justifyContent: 'center',
        }}
      >
        {entries.map((entry) => {
          const thumbW = Math.round(computedRowH * (compact ? 1.05 : 1.25));
          const isLeftImg = project.cardStyle.imagePosition === 'left';
          const isBgImg = project.cardStyle.imagePosition === 'background';

          return (
            <div
              key={entry.id}
              style={{
                position: 'relative',
                height: computedRowH,
                borderRadius: project.cardStyle.borderRadius,
                border: `${project.cardStyle.borderWidth}px solid ${project.cardStyle.borderColor}`,
                backgroundColor: cardBg,
                backdropFilter:
                  project.cardStyle.glassBlur > 0
                    ? `blur(${project.cardStyle.glassBlur}px)`
                    : undefined,
                boxShadow:
                  project.cardStyle.shadowIntensity > 0
                    ? `0 10px ${project.cardStyle.shadowIntensity}px rgba(0,0,0,0.45)`
                    : undefined,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: isLeftImg ? 'row-reverse' : 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: compact ? '0 16px' : '0 22px',
                gap: compact ? 12 : 18,
              }}
            >
              {isBgImg && entry.imageUrl && (
                <>
                  <img
                    src={entry.imageUrl}
                    alt={entry.animeTitleAr}
                    referrerPolicy="no-referrer"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      objectPosition: `${entry.imageFocusX}% ${entry.imageFocusY}%`,
                      opacity: 0.25,
                      pointerEvents: 'none',
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      background:
                        'linear-gradient(90deg, rgba(16,19,24,0.92) 0%, rgba(16,19,24,0.65) 100%)',
                      pointerEvents: 'none',
                    }}
                  />
                </>
              )}

              {/* Rank + Thumbnail + Info */}
              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  display: 'flex',
                  flexDirection: isLeftImg ? 'row-reverse' : 'row',
                  alignItems: 'center',
                  gap: compact ? 12 : 18,
                  minWidth: 0,
                  flex: 1,
                }}
              >
                {project.ratingStyle.showRankBadge && (
                  <div
                    style={{
                      width: compact ? 38 : 48,
                      height: compact ? 38 : 48,
                      borderRadius: '9999px',
                      backgroundColor: project.ratingStyle.rankBadgeBg,
                      color: project.ratingStyle.rankBadgeText,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: '"Outfit", sans-serif',
                      fontVariantNumeric: 'tabular-nums',
                      fontSize: compact ? 20 : 24,
                      fontWeight: 900,
                      flexShrink: 0,
                      boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
                    }}
                  >
                    {entry.rank}
                  </div>
                )}

                {!isBgImg && entry.imageUrl && (
                  <div
                    style={{
                      width: thumbW,
                      height: Math.round(computedRowH * 0.78),
                      borderRadius: Math.max(6, project.cardStyle.borderRadius - 4),
                      overflow: 'hidden',
                      flexShrink: 0,
                      border: `1px solid ${hexToRgba('#FFFFFF', 14)}`,
                      backgroundColor: '#101318',
                    }}
                  >
                    <img
                      src={entry.imageUrl}
                      alt={entry.animeTitleAr}
                      referrerPolicy="no-referrer"
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        objectPosition: `${entry.imageFocusX}% ${entry.imageFocusY}%`,
                        transform: `scale(${entry.imageZoom})`,
                      }}
                    />
                  </div>
                )}

                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontFamily: fontStack,
                      fontSize: compact ? 20 : 25,
                      fontWeight: 800,
                      color: cardText,
                      lineHeight: 1.2,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {entry.animeTitleAr}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      marginTop: 4,
                      fontFamily: fontStack,
                      fontSize: compact ? 13 : 16,
                      fontWeight: 500,
                      color: cardSubtext,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    <span style={{ color: project.accentColor, fontWeight: 700 }}>
                      {entry.seasonLabel || `الحلقة ${entry.episodeNumber}`}
                    </span>
                    {entry.episodeTitle && (
                      <>
                        <span>·</span>
                        <span>{entry.episodeTitle}</span>
                      </>
                    )}
                    {!compact && entry.genres && (
                      <>
                        <span>·</span>
                        <span style={{ opacity: 0.85 }}>{entry.genres}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Rating */}
              <div style={{ position: 'relative', zIndex: 2 }}>
                {renderRatingPill(entry, false)}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderAnimeEpisodeListBody = () => {
    const entries = project.entries.slice(0, 30);
    const useTwoColumns = entries.length > 12 || isLandscape;
    const colGap = 16;

    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isLandscape
            ? '340px 1fr'
            : entries.length > 14
            ? '1fr'
            : '290px 1fr',
          gap: 24,
          flex: 1,
          minHeight: 0,
          alignItems: 'stretch',
        }}
      >
        {/* Main Character Showcase */}
        {isLayerVisible('character') && entries.length <= 14 && (
          <div
            onClick={(e) => {
              if (!interactive) return;
              e.stopPropagation();
              onSelectLayer?.('character');
            }}
            style={{
              position: 'relative',
              borderRadius: project.cardStyle.borderRadius,
              overflow: 'hidden',
              border: `${project.cardStyle.borderWidth}px solid ${project.cardStyle.borderColor}`,
              backgroundColor: cardBg,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'flex-end',
              cursor: interactive ? 'pointer' : 'default',
            }}
          >
            {project.characterImage.url && (
              <img
                src={project.characterImage.url}
                alt={project.header.animeName}
                referrerPolicy="no-referrer"
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: `${50 + project.characterImage.offsetX}% ${
                    25 + project.characterImage.offsetY
                  }%`,
                  transform: `scale(${project.characterImage.zoom})`,
                  filter: `brightness(${project.characterImage.brightness}%) contrast(${project.characterImage.contrast}%) saturate(${project.characterImage.saturation ?? 100}%) blur(${project.characterImage.blur}px)`,
                  opacity: project.characterImage.opacity / 100,
                }}
              />
            )}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(180deg, rgba(16,19,24,0.08) 35%, rgba(16,19,24,0.92) 100%)',
              }}
            />
            <div style={{ position: 'relative', zIndex: 2, padding: 20 }}>
              <div
                style={{
                  fontFamily: fontStack,
                  fontSize: 15,
                  fontWeight: 700,
                  color: project.goldColor,
                }}
              >
                {project.header.seasonNumber}
              </div>
              <div
                style={{
                  fontFamily: fontStack,
                  fontSize: 28,
                  fontWeight: 900,
                  color: '#FFFFFF',
                  lineHeight: 1.2,
                  marginTop: 4,
                }}
              >
                {project.header.animeName}
              </div>
              <div
                style={{
                  marginTop: 8,
                  fontFamily: '"Outfit", "Cairo", sans-serif',
                  fontSize: 14,
                  color: '#CCCAC5',
                }}
              >
                {entries.length} حلقة · {project.header.ratingSource}
              </div>
            </div>
            {interactive && selectedLayer === 'character' && (
              <div
                data-export-ignore="true"
                style={{
                  position: 'absolute',
                  inset: 2,
                  border: '2px dashed #E60066',
                  borderRadius: project.cardStyle.borderRadius,
                  pointerEvents: 'none',
                }}
              />
            )}
          </div>
        )}

        {/* Episodes Vertical List */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: useTwoColumns ? '1fr 1fr' : '1fr',
            gap: Math.max(6, Math.min(14, project.cardStyle.cardGap)),
            alignContent: 'center',
          }}
        >
          {entries.map((ep) => {
            const barPct =
              ep.rating !== null
                ? Math.max(0, Math.min(100, (ep.rating / 10) * 100))
                : 0;
            const compactRow = entries.length > 14;
            return (
              <div
                key={ep.id}
                style={{
                  borderRadius: Math.max(8, project.cardStyle.borderRadius - 2),
                  border: `${project.cardStyle.borderWidth}px solid ${project.cardStyle.borderColor}`,
                  backgroundColor: cardBg,
                  padding: compactRow ? '8px 14px' : '12px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: colGap,
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    right: 0,
                    height: 3,
                    width: `${barPct}%`,
                    backgroundColor: project.accentColor,
                    opacity: 0.85,
                  }}
                />
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    minWidth: 0,
                    flex: 1,
                  }}
                >
                  <span
                    style={{
                      fontFamily: '"Outfit", sans-serif',
                      fontVariantNumeric: 'tabular-nums',
                      fontSize: compactRow ? 15 : 18,
                      fontWeight: 800,
                      color: project.goldColor,
                      minWidth: 42,
                    }}
                  >
                    EP {ep.episodeNumber}
                  </span>
                  <span
                    style={{
                      fontFamily: fontStack,
                      fontSize: compactRow ? 15 : 19,
                      fontWeight: 700,
                      color: cardText,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {ep.episodeTitle || `الحلقة ${ep.episodeNumber}`}
                  </span>
                </div>

                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    direction: 'ltr',
                    flexShrink: 0,
                  }}
                >
                  {project.ratingStyle.showGoldStar && (
                    <StarIcon
                      color={project.ratingStyle.starColor}
                      size={compactRow ? 16 : 20}
                    />
                  )}
                  <span
                    style={{
                      fontFamily: '"Outfit", sans-serif',
                      fontVariantNumeric: 'tabular-nums',
                      fontSize: compactRow ? 19 : 24,
                      fontWeight: 800,
                      color: project.ratingStyle.ratingColor,
                    }}
                  >
                    {formatRating(ep.rating, project.ratingStyle.decimalPlaces)}
                  </span>
                  {project.ratingStyle.showOutOfTen && (
                    <span
                      style={{
                        fontSize: compactRow ? 12 : 14,
                        color: hexToRgba(project.ratingStyle.ratingColor, 55),
                      }}
                    >
                      /10
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderSeasonalRankingsBody = () => {
    const entries = project.entries.slice(0, 15);
    const mode = project.cardStyle.seasonalLayout;

    if (mode === 'list') {
      return renderTopEpisodesBody();
    }

    const cols =
      mode === 'podium'
        ? entries.length >= 3
          ? 3
          : entries.length
        : isLandscape
        ? 3
        : 2;

    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(1, cols)}, minmax(0, 1fr))`,
          gap: project.cardStyle.cardGap + 4,
          flex: 1,
          alignContent: 'center',
        }}
      >
        {entries.map((entry, idx) => {
          const isTopOne = mode === 'podium' && idx === 0;
          return (
            <div
              key={entry.id}
              style={{
                position: 'relative',
                borderRadius: project.cardStyle.borderRadius,
                border: `${project.cardStyle.borderWidth}px solid ${
                  isTopOne ? project.goldColor : project.cardStyle.borderColor
                }`,
                backgroundColor: cardBg,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                minHeight: isCompactSquare ? 280 : 320,
                boxShadow:
                  project.cardStyle.shadowIntensity > 0
                    ? `0 12px ${project.cardStyle.shadowIntensity}px rgba(0,0,0,0.45)`
                    : undefined,
              }}
            >
              {/* Artwork */}
              <div
                style={{
                  position: 'relative',
                  height: isCompactSquare ? 168 : 205,
                  overflow: 'hidden',
                  backgroundColor: '#101318',
                }}
              >
                {entry.imageUrl && (
                  <img
                    src={entry.imageUrl}
                    alt={entry.animeTitleAr}
                    referrerPolicy="no-referrer"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      objectPosition: `${entry.imageFocusX}% ${entry.imageFocusY}%`,
                      transform: `scale(${entry.imageZoom})`,
                    }}
                  />
                )}
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background:
                      'linear-gradient(180deg, rgba(16,19,24,0.12) 40%, rgba(16,19,24,0.92) 100%)',
                  }}
                />
                {project.ratingStyle.showRankBadge && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 14,
                      right: 14,
                      width: 42,
                      height: 42,
                      borderRadius: '9999px',
                      backgroundColor: isTopOne
                        ? project.goldColor
                        : project.ratingStyle.rankBadgeBg,
                      color: isTopOne
                        ? '#101318'
                        : project.ratingStyle.rankBadgeText,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: '"Outfit", sans-serif',
                      fontVariantNumeric: 'tabular-nums',
                      fontSize: 21,
                      fontWeight: 900,
                      boxShadow: '0 4px 14px rgba(0,0,0,0.45)',
                    }}
                  >
                    {entry.rank}
                  </div>
                )}
              </div>

              {/* Meta & Score */}
              <div
                style={{
                  padding: '14px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flex: 1,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontFamily: fontStack,
                      fontSize: 22,
                      fontWeight: 800,
                      color: cardText,
                      lineHeight: 1.2,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {entry.animeTitleAr}
                  </div>
                  {entry.animeTitleEn && (
                    <div
                      dir="ltr"
                      style={{
                        fontFamily: '"Outfit", sans-serif',
                        fontSize: 13,
                        fontWeight: 600,
                        color: cardSubtext,
                        marginTop: 2,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {entry.animeTitleEn}
                    </div>
                  )}
                  <div
                    style={{
                      fontFamily: fontStack,
                      fontSize: 13,
                      color: project.accentColor,
                      fontWeight: 700,
                      marginTop: 4,
                    }}
                  >
                    {entry.seasonLabel}
                  </div>
                </div>

                {renderRatingPill(entry, false)}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderSingleEpisodeBody = () => {
    const entry = project.entries[0] ?? {
      id: 'default-single',
      rank: 1,
      animeTitleAr: project.header.animeName,
      animeTitleEn: project.header.englishTitle,
      seasonLabel: project.header.seasonNumber,
      episodeNumber: 1,
      episodeTitle: project.header.episodeTitle,
      genres: '',
      rating: 9.5,
      ratingSource: project.header.ratingSource,
      quote: '',
      imageUrl: project.characterImage.url,
      imageFocusX: 50,
      imageFocusY: 25,
      imageZoom: 1,
    };

    return (
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: isLandscape ? 'row' : 'column',
          justifyContent: 'space-between',
          alignItems: isLandscape ? 'stretch' : 'center',
          gap: 28,
          padding: '12px 0',
        }}
      >
        {/* Spotlight Artwork Card */}
        {isLayerVisible('character') && (
          <div
            onClick={(e) => {
              if (!interactive) return;
              e.stopPropagation();
              onSelectLayer?.('character');
            }}
            style={{
              position: 'relative',
              width: isLandscape ? '48%' : '100%',
              flex: isLandscape ? undefined : 1,
              minHeight: isLandscape ? undefined : 420,
              borderRadius: project.cardStyle.borderRadius + 4,
              border: `${project.cardStyle.borderWidth}px solid ${project.cardStyle.borderColor}`,
              overflow: 'hidden',
              backgroundColor: '#101318',
              boxShadow: '0 24px 60px rgba(0,0,0,0.55)',
              cursor: interactive ? 'pointer' : 'default',
            }}
          >
            {(entry.imageUrl || project.characterImage.url) && (
              <img
                src={entry.imageUrl || project.characterImage.url}
                alt={entry.animeTitleAr}
                referrerPolicy="no-referrer"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  objectPosition: `${entry.imageFocusX}% ${entry.imageFocusY}%`,
                  transform: `scale(${entry.imageZoom * project.characterImage.zoom})`,
                  filter: `brightness(${project.characterImage.brightness}%) contrast(${project.characterImage.contrast}%) saturate(${project.characterImage.saturation ?? 100}%) blur(${project.characterImage.blur}px)`,
                  opacity: project.characterImage.opacity / 100,
                }}
              />
            )}
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(180deg, rgba(16,19,24,0.05) 35%, rgba(16,19,24,0.92) 100%)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                bottom: 24,
                right: 26,
                left: 26,
                zIndex: 2,
              }}
            >
              <div
                style={{
                  fontFamily: fontStack,
                  fontSize: 20,
                  fontWeight: 700,
                  color: project.goldColor,
                }}
              >
                {entry.seasonLabel} · الحلقة {entry.episodeNumber}
              </div>
              <div
                style={{
                  fontFamily: fontStack,
                  fontSize: 38,
                  fontWeight: 900,
                  color: '#FFFFFF',
                  lineHeight: 1.18,
                  marginTop: 4,
                }}
              >
                {entry.animeTitleAr}
              </div>
              {entry.episodeTitle && (
                <div
                  style={{
                    fontFamily: fontStack,
                    fontSize: 21,
                    fontWeight: 600,
                    color: '#E5E7EB',
                    marginTop: 6,
                  }}
                >
                  «{entry.episodeTitle}»
                </div>
              )}
            </div>
            {interactive && selectedLayer === 'character' && (
              <div
                data-export-ignore="true"
                style={{
                  position: 'absolute',
                  inset: 3,
                  border: '2px dashed #E60066',
                  borderRadius: project.cardStyle.borderRadius + 4,
                  pointerEvents: 'none',
                }}
              />
            )}
          </div>
        )}

        {/* Dominant Rating Focus Block */}
        <div
          style={{
            width: isLandscape ? '48%' : '100%',
            borderRadius: project.cardStyle.borderRadius + 4,
            border: `${project.cardStyle.borderWidth}px solid ${hexToRgba(
              project.goldColor,
              42
            )}`,
            backgroundColor: cardBg,
            backdropFilter:
              project.cardStyle.glassBlur > 0
                ? `blur(${project.cardStyle.glassBlur}px)`
                : undefined,
            padding: isLandscape ? '36px 32px' : '26px 32px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            gap: 14,
          }}
        >
          {renderRatingPill(entry, true)}

          {entry.quote && (
            <p
              style={{
                margin: '6px 0 0',
                fontFamily: fontStack,
                fontSize: 20,
                fontWeight: 500,
                color: cardText,
                lineHeight: 1.55,
                maxWidth: '90%',
              }}
            >
              “{entry.quote}”
            </p>
          )}
          {entry.genres && (
            <div
              style={{
                fontFamily: fontStack,
                fontSize: 15,
                fontWeight: 600,
                color: cardSubtext,
              }}
            >
              {entry.genres}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      ref={artboardRef}
      dir={project.typography.direction}
      style={{
        width: project.width,
        height: project.height,
        position: 'relative',
        overflow: 'hidden',
        backgroundColor: project.transparentBg
          ? 'transparent'
          : project.backgroundColor,
        fontFamily: fontStack,
        color: '#FFFFFF',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: `${padY}px ${padX}px`,
        boxSizing: 'border-box',
        userSelect: 'none',
      }}
    >
      {/* Background Artwork Layer */}
      {isLayerVisible('background') && !project.transparentBg && (
        <div
          onClick={() => interactive && onSelectLayer?.('background')}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 0,
            overflow: 'hidden',
          }}
        >
          {project.backgroundImage.url && (
            <img
              src={project.backgroundImage.url}
              alt="خلفية التصميم"
              referrerPolicy="no-referrer"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: `${50 + project.backgroundImage.offsetX}% ${
                  50 + project.backgroundImage.offsetY
                }%`,
                transform: `scale(${project.backgroundImage.zoom})`,
                filter: `brightness(${project.backgroundImage.brightness}%) contrast(${project.backgroundImage.contrast}%) saturate(${project.backgroundImage.saturation ?? 100}%) blur(${project.backgroundImage.blur}px)`,
                opacity: project.backgroundImage.opacity / 100,
              }}
            />
          )}

          {/* Dark/Light Scrim Overlay */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: hexToRgba(
                project.backgroundColor,
                project.backgroundImage.overlayOpacity
              ),
            }}
          />

          {/* Atmospheric Gradient */}
          {project.backgroundImage.gradientOverlay && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background: `radial-gradient(circle at 18% 12%, ${hexToRgba(
                  project.accentColor,
                  22
                )} 0%, transparent 55%), linear-gradient(180deg, ${hexToRgba(
                  project.backgroundColor,
                  40
                )} 0%, ${hexToRgba(project.backgroundColor, 90)} 100%)`,
              }}
            />
          )}
        </div>
      )}

      {/* Optional Safe Guides (Never exported) */}
      {showGuides && (
        <div
          data-export-ignore="true"
          style={{
            position: 'absolute',
            inset: `${padY}px ${padX}px`,
            border: '1px dashed rgba(212, 175, 55, 0.45)',
            pointerEvents: 'none',
            zIndex: 20,
          }}
        />
      )}

      {/* Top Footer Position if configured */}
      {footerTopMode && renderFooter()}

      {/* Ordered Content Blocks (Header, Entries, Bottom Footer) */}
      {project.layers.map((layer) => {
        if (layer.id === 'header') {
          return <React.Fragment key="header">{renderHeader()}</React.Fragment>;
        }
        if (layer.id === 'entries' && isLayerVisible('entries')) {
          return (
            <div
              key="entries"
              onClick={(e) => {
                if (!interactive) return;
                e.stopPropagation();
                onSelectLayer?.('entries');
              }}
              style={{
                position: 'relative',
                zIndex: 4,
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                marginTop: 22,
                marginBottom: 14,
                minHeight: 0,
                cursor: interactive ? 'pointer' : 'default',
              }}
            >
              {project.category === 'top_episodes' && renderTopEpisodesBody()}
              {project.category === 'anime_episode_list' &&
                renderAnimeEpisodeListBody()}
              {project.category === 'seasonal_rankings' &&
                renderSeasonalRankingsBody()}
              {project.category === 'single_episode' && renderSingleEpisodeBody()}

              {interactive && selectedLayer === 'entries' && (
                <div
                  data-export-ignore="true"
                  style={{
                    position: 'absolute',
                    inset: -6,
                    border: '2px dashed #E60066',
                    borderRadius: 16,
                    pointerEvents: 'none',
                  }}
                />
              )}
            </div>
          );
        }
        if (layer.id === 'footer' && !footerTopMode) {
          return <React.Fragment key="footer">{renderFooter()}</React.Fragment>;
        }
        return null;
      })}
    </div>
  );
};
