import React, { useMemo, useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { TEMPLATE_GALLERY, VISUAL_STYLES } from '../data/presets';
import type {
  DesignProject,
  TemplateCategory,
  VisualStyleId,
} from '../types/studio';
import { DIMENSION_PRESETS, getCategoryLabelAr } from '../utils/studioLogic';
import { InfographicArtboard } from './InfographicArtboard';

interface TemplateGalleryViewProps {
  onSelectTemplate: (project: DesignProject) => void;
}

const CATEGORY_FILTERS: Array<{ id: 'all' | TemplateCategory; labelAr: string }> = [
  { id: 'all', labelAr: 'كل الفئات' },
  { id: 'top_episodes', labelAr: 'أعلى الحلقات' },
  { id: 'anime_episode_list', labelAr: 'حلقات أنمي معين' },
  { id: 'seasonal_rankings', labelAr: 'أنميات الموسم' },
  { id: 'single_episode', labelAr: 'بطاقة حلقة منفردة' },
];

export const TemplateGalleryView: React.FC<TemplateGalleryViewProps> = ({
  onSelectTemplate,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | TemplateCategory>(
    'all'
  );
  const [overrideStyle, setOverrideStyle] = useState<'default' | VisualStyleId>(
    'default'
  );

  const filteredTemplates = useMemo(() => {
    return TEMPLATE_GALLERY.filter(
      (t) => categoryFilter === 'all' || t.category === categoryFilter
    );
  }, [categoryFilter]);

  const applyStyleToProject = (
    proj: DesignProject,
    styleId: VisualStyleId
  ): DesignProject => {
    const s = VISUAL_STYLES[styleId];
    const isLight = styleId === 'premium_white_gold';
    return {
      ...proj,
      styleId,
      backgroundColor: s.backgroundColor,
      surfaceColor: s.surfaceColor,
      accentColor: s.accentColor,
      goldColor: s.goldColor,
      backgroundImage: {
        ...proj.backgroundImage,
        opacity: isLight ? 14 : 55,
        overlayOpacity: isLight ? 20 : 68,
        gradientOverlay: s.gradientOverlay,
      },
      typography: {
        ...proj.typography,
        titleColor: s.titleColor,
        subtitleColor: s.subtitleColor,
        shadowStrength: isLight ? 0 : 10,
      },
      cardStyle: {
        ...proj.cardStyle,
        borderColor: s.borderColor,
        borderWidth: s.borderWidth,
        borderRadius: s.borderRadius,
        bgOpacity: s.bgOpacity,
        glassBlur: s.glassBlur,
        gradientOverlay: s.gradientOverlay,
        cardTextColor: s.cardTextColor,
        cardSubtextColor: s.cardSubtextColor,
      },
      ratingStyle: {
        ...proj.ratingStyle,
        ratingColor: s.ratingColor,
        rankBadgeBg: s.rankBadgeBg,
        rankBadgeText: s.rankBadgeText,
      },
    };
  };

  return (
    <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <section className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-black text-white">
          معرض قوالب تقييم الأنمي
        </h1>
        <p className="text-sm text-[#CCCAC5]">
          اختر الفئة والأسلوب البصري المفضل لديك من بين 8 أنماط احترافية متميزة، ثم خصصها بحرية كاملة.
        </p>
      </section>

      {/* Filters Toolbar */}
      <section className="rounded-2xl bg-[#181B22] border border-white/8 p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORY_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCategoryFilter(f.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === f.id
                  ? 'bg-[#E60066] text-white'
                  : 'bg-[#101318] text-[#CCCAC5] hover:text-white border border-white/8'
              }`}
            >
              {f.labelAr}
            </button>
          ))}
        </div>

        {/* 8 Visual Styles Selector */}
        <div className="pt-3 border-t border-white/8 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#CCCAC5]">
            <Palette className="w-4 h-4 text-[#D4AF37]" />
            <span>معاينة وتطبيق الأنماط البصرية الثمانية على جميع القوالب:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOverrideStyle('default')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                overrideStyle === 'default'
                  ? 'bg-white text-[#101318]'
                  : 'bg-[#101318] text-[#CCCAC5] hover:text-white border border-white/8'
              }`}
            >
              النمط الافتراضي للقالب
            </button>
            {Object.values(VISUAL_STYLES).map((style) => {
              const active = overrideStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setOverrideStyle(style.id)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1E222B] text-white border border-[#E60066]'
                      : 'bg-[#101318] text-[#CCCAC5] hover:text-white border border-white/8'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: style.accentColor }}
                  />
                  <span>{style.nameAr}</span>
                  {active && <Check className="w-3 h-3 text-[#FF1A75]" />}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Templates Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {filteredTemplates.map((tpl) => {
          const baseProj = tpl.projectFactory();
          const activeProj =
            overrideStyle === 'default'
              ? baseProj
              : applyStyleToProject(baseProj, overrideStyle);
          const styleMeta = VISUAL_STYLES[activeProj.styleId];
          const ratioMeta =
            activeProj.aspectRatio === 'custom'
              ? { labelAr: 'مخصص' }
              : DIMENSION_PRESETS[activeProj.aspectRatio];

          const scale = Math.min(310 / activeProj.width, 300 / activeProj.height);

          return (
            <article
              key={tpl.id}
              className="rounded-2xl bg-[#181B22] border border-white/8 overflow-hidden flex flex-col justify-between"
            >
              <div className="h-80 bg-[#101318] flex items-center justify-center overflow-hidden border-b border-white/6 p-3">
                <div
                  style={{
                    width: activeProj.width,
                    height: activeProj.height,
                    transform: `scale(${scale})`,
                    transformOrigin: 'center center',
                    flexShrink: 0,
                    pointerEvents: 'none',
                  }}
                >
                  <InfographicArtboard project={activeProj} />
                </div>
              </div>

              <div className="p-5 space-y-3">
                <div>
                  <h2 className="text-base font-bold text-white">{tpl.nameAr}</h2>
                  <div className="mt-1 text-xs text-[#CCCAC5] flex items-center gap-1.5 flex-wrap tabular-nums">
                    <span>{getCategoryLabelAr(tpl.category)}</span>
                    <span>·</span>
                    <span className="text-[#D4AF37]">{styleMeta.nameAr}</span>
                    <span>·</span>
                    <span>
                      {ratioMeta.labelAr} ({activeProj.width}×{activeProj.height})
                    </span>
                  </div>
                </div>

                <p className="text-xs text-[#CCCAC5] leading-relaxed">
                  {tpl.descriptionAr}
                </p>

                <button
                  type="button"
                  onClick={() => onSelectTemplate(activeProj)}
                  className="w-full mt-2 px-4 py-2.5 rounded-xl bg-[#E60066] hover:bg-[#FF1A75] text-white text-sm font-bold transition-colors cursor-pointer"
                >
                  استخدام هذا القالب في المحرر
                </button>
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
};
