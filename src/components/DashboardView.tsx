import React from 'react';
import {
  Award,
  Copy,
  Database,
  Download,
  Film,
  FolderOpen,
  Heart,
  Layers,
  LayoutGrid,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  NormalizedAnimeRecord,
  ProviderConfigState,
} from '../types/anime';
import type {
  DesignProject,
  ExportRecord,
  TemplateCategory,
} from '../types/studio';
import { getCategoryLabelAr } from '../utils/studioLogic';
import { GoldCrownIcon } from './BrandLogo';
import { InfographicArtboard } from './InfographicArtboard';
import type { AppSection } from './TopNavbar';

interface DashboardViewProps {
  savedProjects: DesignProject[];
  savedTemplates: DesignProject[];
  exportHistory: ExportRecord[];
  cachedAnime: NormalizedAnimeRecord[];
  favoriteAnimeIds: string[];
  searchHistory: string[];
  providerStates: ProviderConfigState[];
  onCreateCategory: (category: TemplateCategory) => void;
  onOpenProject: (project: DesignProject) => void;
  onDuplicateProject: (project: DesignProject) => void;
  onDeleteProject: (project: DesignProject) => void;
  onUseSavedTemplate: (template: DesignProject) => void;
  onDeleteSavedTemplate: (template: DesignProject) => void;
  onOpenAnimeDetails: (anime: NormalizedAnimeRecord) => void;
  onSearchTerm: (term: string) => void;
  onNavigate: (section: AppSection) => void;
}

const CATEGORY_CARDS: Array<{
  category: TemplateCategory;
  titleAr: string;
  subtitleAr: string;
  ratioHint: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    category: 'top_episodes',
    titleAr: 'أعلى حلقات الأنمي تقييماً',
    subtitleAr: 'قائمة عمودية من 3 إلى 15 حلقة مع شارة ترتيب وتقييم كبير.',
    ratioHint: '1080 × 1350 · بورتريه',
    icon: Award,
  },
  {
    category: 'anime_episode_list',
    titleAr: 'تقييم حلقات أنمي معين',
    subtitleAr: 'عرض شخصية الأنمي الرئيسية مع جدول متسلسل من 5 إلى 30 حلقة.',
    ratioHint: '1080 × 1350 · تحريري',
    icon: Film,
  },
  {
    category: 'seasonal_rankings',
    titleAr: 'أعلى أنميات الموسم تقييماً',
    subtitleAr: 'تصنيف أنميات الموسم بتخطيط شبكة أو منصة أو قائمة متدرجة.',
    ratioHint: '1080 × 1080 · مربع',
    icon: LayoutGrid,
  },
  {
    category: 'single_episode',
    titleAr: 'بطاقة تقييم أنمي أو حلقة منفردة',
    subtitleAr: 'بطاقة سينمائية تركز على رقم التقييم الكبير والاقتباس ومصدره.',
    ratioHint: '1080 × 1350 · سبوت لايت',
    icon: Sparkles,
  },
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  savedProjects,
  savedTemplates,
  exportHistory,
  cachedAnime,
  favoriteAnimeIds,
  searchHistory,
  providerStates,
  onCreateCategory,
  onOpenProject,
  onDuplicateProject,
  onDeleteProject,
  onUseSavedTemplate,
  onDeleteSavedTemplate,
  onOpenAnimeDetails,
  onSearchTerm,
  onNavigate,
}) => {
  const favoriteAnime = cachedAnime.filter((a) =>
    favoriteAnimeIds.includes(a.internalId)
  );

  return (
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-8 space-y-10">
      {/* Hero Studio Header */}
      <section className="rounded-2xl bg-[#181B22] border border-white/8 p-6 sm:p-8 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-[#D4AF37]">
            <GoldCrownIcon size={18} />
            <span>استوديو تقييمات أوتاكو في القمة</span>
            <span className="text-white/25">·</span>
            <span className="text-[#CCCAC5]" dir="ltr">
              OtakuFlQma Rating Studio
            </span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight [text-wrap:balance]">
            من القمة ننقل لك عالم الأنمي بكل تفاصيله!
          </h1>
          <p className="text-sm sm:text-base text-[#CCCAC5] leading-relaxed">
            ابحث في قواعد بيانات الأنمي الحقيقية، نظّم تقييمات الحلقات والمواسم بشفافية تامة للمصدر، وصدّر تصاميم احترافية عالية الدقة بصيغتي PNG و JPG.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('create')}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#E60066] hover:bg-[#FF1A75] text-white text-sm font-bold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء إنفوجرافيك جديد</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('search')}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1E222B] hover:bg-white/10 text-white text-sm font-semibold border border-white/10 transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4 text-[#D4AF37]" />
            <span>البحث عن أنمي</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('gallery')}
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#101318] hover:bg-[#1E222B] text-[#CCCAC5] hover:text-white text-sm font-semibold border border-white/10 transition-colors cursor-pointer"
          >
            <Layers className="w-4 h-4" />
            <span>معرض القوالب</span>
          </button>
        </div>
      </section>

      {/* 4 Primary Infographic Categories */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-white">إنشاء تصميم حسب الفئة</h2>
            <p className="text-xs sm:text-sm text-[#CCCAC5]">
              اختر نوع الإنفوجرافيك للبدء الفوري داخل المحرر البصري
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {CATEGORY_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.category}
                type="button"
                onClick={() => onCreateCategory(card.category)}
                className="group text-right rounded-xl bg-[#181B22] hover:bg-[#1E222B] border border-white/8 hover:border-[#E60066]/50 p-5 flex flex-col justify-between gap-4 transition-colors cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="w-10 h-10 rounded-lg bg-[#1E222B] group-hover:bg-[#E60066]/15 border border-white/8 flex items-center justify-center text-[#D4AF37] group-hover:text-[#FF1A75] transition-colors">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-white leading-snug">
                    {card.titleAr}
                  </h3>
                  <p className="text-xs text-[#CCCAC5] leading-relaxed">
                    {card.subtitleAr}
                  </p>
                </div>
                <div className="pt-3 border-t border-white/6 flex items-center justify-between text-xs text-[#CCCAC5]">
                  <span dir="ltr">{card.ratioHint}</span>
                  <span className="font-bold text-[#FF1A75] group-hover:translate-x-[-2px] transition-transform">
                    ابدأ الآن ←
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Projects */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">المشاريع الأخيرة</h2>
            <p className="text-xs text-[#CCCAC5]">
              محفوظة محلياً داخل قاعدة IndexedDB في متصفحك
            </p>
          </div>
          {savedProjects.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs font-bold text-[#FF1A75] hover:underline cursor-pointer"
            >
              عرض كل المشاريع ({savedProjects.length})
            </button>
          )}
        </div>

        {savedProjects.length === 0 ? (
          <div className="rounded-xl bg-[#181B22] border border-white/8 p-8 text-center space-y-3">
            <FolderOpen className="w-8 h-8 text-[#CCCAC5] mx-auto opacity-70" />
            <div className="text-sm font-bold text-white">
              لا توجد مشاريع محفوظة بعد
            </div>
            <p className="text-xs text-[#CCCAC5]">
              أنشئ تصميماً جديداً واضغط «حفظ» داخل المحرر ليظهر هنا للوصول السريع.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {savedProjects.slice(0, 6).map((project) => {
              const previewScale = Math.min(280 / project.width, 210 / project.height);
              return (
                <article
                  key={project.id}
                  className="rounded-xl bg-[#181B22] border border-white/8 overflow-hidden flex flex-col justify-between"
                >
                  <div className="h-52 bg-[#101318] flex items-center justify-center overflow-hidden border-b border-white/6 relative">
                    <div
                      style={{
                        width: project.width,
                        height: project.height,
                        transform: `scale(${previewScale})`,
                        transformOrigin: 'center center',
                        flexShrink: 0,
                        pointerEvents: 'none',
                      }}
                    >
                      <InfographicArtboard project={project} />
                    </div>
                  </div>

                  <div className="p-4 space-y-3">
                    <div>
                      <h3 className="text-sm font-bold text-white truncate">
                        {project.name}
                      </h3>
                      <div className="mt-1 text-xs text-[#CCCAC5] flex items-center gap-1.5 flex-wrap tabular-nums">
                        <span>{getCategoryLabelAr(project.category)}</span>
                        <span>·</span>
                        <span dir="ltr">
                          {project.width} × {project.height}
                        </span>
                        <span>·</span>
                        <span>{project.entries.length} عنصر</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/6">
                      <button
                        type="button"
                        onClick={() => onOpenProject(project)}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-[#E60066] hover:bg-[#FF1A75] text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        فتح في المحرر
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateProject(project)}
                        aria-label={`تكرار تصميم ${project.name}`}
                        className="p-2 rounded-lg bg-[#1E222B] hover:bg-white/10 text-[#CCCAC5] hover:text-white cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(project)}
                        aria-label={`حذف تصميم ${project.name}`}
                        className="p-2 rounded-lg bg-[#1E222B] hover:bg-[#E60066]/20 text-[#CCCAC5] hover:text-[#FF1A75] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Recently Searched Anime & Favorites */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recently Searched Anime */}
        <div className="rounded-xl bg-[#181B22] border border-white/8 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Search className="w-4 h-4 text-[#D4AF37]" />
              <span>سجل البحث والأنميات الأخيرة</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('search')}
              className="text-xs font-semibold text-[#FF1A75] hover:underline cursor-pointer"
            >
              بحث جديد
            </button>
          </div>

          {searchHistory.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {searchHistory.slice(0, 6).map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => onSearchTerm(term)}
                  className="px-2.5 py-1 rounded-lg bg-[#101318] hover:bg-[#1E222B] border border-white/8 text-xs text-[#CCCAC5] hover:text-white cursor-pointer"
                >
                  {term}
                </button>
              ))}
            </div>
          )}

          {cachedAnime.length === 0 ? (
            <p className="text-xs text-[#CCCAC5] py-3">
              لم تقم بفتح أو حفظ أي أنمي بعد. ابحث عبر AniList لإضافته إلى مساحة العمل.
            </p>
          ) : (
            <div className="space-y-2">
              {cachedAnime.slice(0, 4).map((anime) => (
                <button
                  key={anime.internalId}
                  type="button"
                  onClick={() => onOpenAnimeDetails(anime)}
                  className="w-full flex items-center gap-3 rounded-lg bg-[#101318] hover:bg-[#1E222B] border border-white/6 p-2.5 text-right transition-colors cursor-pointer"
                >
                  {anime.coverUrl ? (
                    <img
                      src={anime.coverUrl}
                      alt={anime.titleEn || anime.titleRomaji}
                      referrerPolicy="no-referrer"
                      className="w-10 h-14 object-cover rounded shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-14 rounded bg-[#1E222B] shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold text-white truncate">
                      {anime.titleAr || anime.titleEn || anime.titleRomaji}
                    </div>
                    <div className="text-xs text-[#CCCAC5] truncate" dir="ltr">
                      {anime.titleRomaji}
                      {anime.releaseYear ? ` · ${anime.releaseYear}` : ''}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#D4AF37] shrink-0">
                    فتح الحلقات ←
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Favorite Anime */}
        <div className="rounded-xl bg-[#181B22] border border-white/8 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Heart className="w-4 h-4 text-[#E60066]" />
              <span>الأنميات المفضلة</span>
            </h2>
            <span className="text-xs text-[#CCCAC5] tabular-nums">
              {favoriteAnime.length}
            </span>
          </div>

          {favoriteAnime.length === 0 ? (
            <p className="text-xs text-[#CCCAC5] py-4">
              أضف أنميات إلى المفضلة من صفحة البحث أو تفاصيل الأنمي للوصول السريع إليها هنا.
            </p>
          ) : (
            <div className="space-y-2">
              {favoriteAnime.slice(0, 5).map((anime) => (
                <button
                  key={anime.internalId}
                  type="button"
                  onClick={() => onOpenAnimeDetails(anime)}
                  className="w-full flex items-center justify-between gap-3 rounded-lg bg-[#101318] hover:bg-[#1E222B] border border-white/6 px-3.5 py-2.5 text-right cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {anime.titleAr || anime.titleEn || anime.titleRomaji}
                    </div>
                    <div className="text-xs text-[#CCCAC5]">
                      {anime.format || 'ANIME'} · {anime.episodeCount ?? '—'} حلقة
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#FF1A75] shrink-0">
                    عرض
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Saved Templates, Recent Exports & Data Source Status */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Saved Custom Templates */}
        <div className="rounded-xl bg-[#181B22] border border-white/8 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">القوالب المحفوظة</h2>
            <span className="text-xs text-[#CCCAC5] tabular-nums">
              {savedTemplates.length}
            </span>
          </div>
          {savedTemplates.length === 0 ? (
            <p className="text-xs text-[#CCCAC5] py-3">
              احفظ أي تصميم كقالب مخصص من داخل المحرر لإعادة استخدامه لاحقاً.
            </p>
          ) : (
            <div className="space-y-2">
              {savedTemplates.slice(0, 4).map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-[#101318] border border-white/6 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {tpl.name}
                    </div>
                    <div className="text-[11px] text-[#CCCAC5]">
                      {getCategoryLabelAr(tpl.category)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onUseSavedTemplate(tpl)}
                      className="px-2.5 py-1 rounded bg-[#1E222B] hover:bg-[#E60066] text-[11px] font-bold text-white cursor-pointer"
                    >
                      استخدام
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSavedTemplate(tpl)}
                      aria-label={`حذف القالب ${tpl.name}`}
                      className="p-1 text-[#CCCAC5] hover:text-[#FF1A75] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Exports */}
        <div className="rounded-xl bg-[#181B22] border border-white/8 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">التصديرات الأخيرة</h2>
            <span className="text-xs text-[#CCCAC5] tabular-nums">
              {exportHistory.length}
            </span>
          </div>
          {exportHistory.length === 0 ? (
            <p className="text-xs text-[#CCCAC5] py-3">
              ستظهر هنا أحدث ملفات PNG و JPG التي قمت بتصديرها.
            </p>
          ) : (
            <div className="space-y-2">
              {exportHistory.slice(0, 4).map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center gap-2.5 rounded-lg bg-[#101318] border border-white/6 px-3 py-2"
                >
                  <Download className="w-4 h-4 text-[#D4AF37] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {rec.projectName}
                    </div>
                    <div className="text-[11px] text-[#CCCAC5] tabular-nums">
                      {rec.format.toUpperCase()} · {rec.width}×{rec.height}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Real Data Source Connection Status */}
        <div className="rounded-xl bg-[#181B22] border border-white/8 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-[#D4AF37]" />
              <span>حالة مصادر البيانات</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('sources')}
              className="text-xs font-semibold text-[#FF1A75] hover:underline cursor-pointer"
            >
              إدارة
            </button>
          </div>
          <div className="space-y-2">
            {providerStates.map((pv) => {
              const badgeColor =
                pv.status === 'connected' || pv.status === 'available'
                  ? 'text-emerald-400'
                  : pv.status === 'disabled'
                  ? 'text-[#CCCAC5]/60'
                  : pv.status === 'error'
                  ? 'text-[#FF1A75]'
                  : 'text-amber-400';
              const badgeLabel =
                pv.status === 'connected'
                  ? 'متصل'
                  : pv.status === 'available'
                  ? 'متاح'
                  : pv.status === 'not_imported'
                  ? 'غير مستورد'
                  : pv.status === 'unavailable'
                  ? pv.statusLabel || (pv.id === 'tenrai' ? 'Beta/Unavailable' : 'غير متاح')
                  : pv.status === 'disabled'
                  ? 'معطّل'
                  : 'خطأ';
              return (
                <div
                  key={pv.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-[#101318] border border-white/6 px-3 py-2 text-xs"
                >
                  <span className="font-semibold text-white">{pv.nameAr}</span>
                  <span
                    dir={pv.status === 'unavailable' ? 'ltr' : undefined}
                    className={`font-bold ${badgeColor}`}
                  >
                    {badgeLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
};
