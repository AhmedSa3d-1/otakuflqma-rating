import React, { useState } from 'react';
import { ArrowLeft, Award, Film, LayoutGrid, Sparkles } from 'lucide-react';
import { createStarterProject, VISUAL_STYLES } from '../data/presets';
import type { ProviderId } from '../types/anime';
import type {
  AspectRatioPreset,
  DesignProject,
  TemplateCategory,
  VisualStyleId,
} from '../types/studio';
import {
  DIMENSION_PRESETS,
  getDimensionsForPreset,
  PROVIDER_LABELS,
} from '../utils/studioLogic';

interface CreateDesignViewProps {
  defaultProvider: ProviderId;
  defaultAspectRatio: AspectRatioPreset;
  onStartDesign: (project: DesignProject) => void;
  onGoToSearch: () => void;
  onGoToRankings: () => void;
}

const CATEGORIES: Array<{
  id: TemplateCategory;
  titleAr: string;
  descAr: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'top_episodes',
    titleAr: 'أعلى حلقات الأنمي تقييماً',
    descAr: 'ترتيب من 3 إلى 15 حلقة مع شارة المركز والتقييم ومصدره.',
    icon: Award,
  },
  {
    id: 'anime_episode_list',
    titleAr: 'تقييم حلقات أنمي معين',
    descAr: 'بوستر الشخصية الرئيسية مع قائمة الحلقات المتسلسلة (5–30).',
    icon: Film,
  },
  {
    id: 'seasonal_rankings',
    titleAr: 'أعلى أنميات الموسم تقييماً',
    descAr: 'لوحة تصنيف موسمية بتخطيط شبكة أو منصة أو قائمة عمودية.',
    icon: LayoutGrid,
  },
  {
    id: 'single_episode',
    titleAr: 'بطاقة تقييم أنمي أو حلقة منفردة',
    descAr: 'بطاقة سبوت لايت سينمائية تركز على النتيجة والاقتباس.',
    icon: Sparkles,
  },
];

export const CreateDesignView: React.FC<CreateDesignViewProps> = ({
  defaultProvider,
  defaultAspectRatio,
  onStartDesign,
  onGoToSearch,
  onGoToRankings,
}) => {
  const [category, setCategory] = useState<TemplateCategory>('top_episodes');
  const [styleId, setStyleId] = useState<VisualStyleId>('dark_red_cinema');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioPreset>(
    defaultAspectRatio === 'custom' ? 'portrait_4_5' : defaultAspectRatio
  );
  const [provider, setProvider] = useState<ProviderId>(defaultProvider);
  const [projectName, setProjectName] = useState('');

  const handleLaunch = () => {
    const project = createStarterProject(category, styleId);
    const dims = getDimensionsForPreset(aspectRatio);
    project.aspectRatio = aspectRatio;
    project.width = dims.width;
    project.height = dims.height;
    project.selectedProvider = provider;
    project.header.ratingSource = PROVIDER_LABELS[provider].nameEn;
    project.entries = project.entries.map((e) => ({
      ...e,
      ratingSource: PROVIDER_LABELS[provider].nameEn,
    }));
    if (projectName.trim()) {
      project.name = projectName.trim();
    }
    onStartDesign(project);
  };

  return (
    <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            إنشاء تصميم إنفوجرافيك جديد
          </h1>
          <p className="text-sm text-[#CCCAC5] mt-1">
            اختر الفئة والأسلوب البصري ومقاس النشر ومصدر التقييم للانطلاق مباشرة إلى استوديو التحرير.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onGoToSearch}
            className="px-3.5 py-2 rounded-xl bg-[#181B22] hover:bg-[#1E222B] border border-white/10 text-xs font-semibold text-white cursor-pointer"
          >
            استيراد من البحث عن أنمي
          </button>
          <button
            type="button"
            onClick={onGoToRankings}
            className="px-3.5 py-2 rounded-xl bg-[#181B22] hover:bg-[#1E222B] border border-white/10 text-xs font-semibold text-[#D4AF37] cursor-pointer"
          >
            استخدام محرك الترتيب
          </button>
        </div>
      </section>

      {/* Step 1: Category */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-[#D4AF37]">1. فئة الإنفوجرافيك</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {CATEGORIES.map((c) => {
            const Icon = c.icon;
            const active = category === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`text-right rounded-xl p-4 border transition-colors cursor-pointer space-y-2.5 ${
                  active
                    ? 'bg-[#1E222B] border-[#E60066]'
                    : 'bg-[#181B22] border-white/8 hover:border-white/25'
                }`}
              >
                <Icon
                  className={`w-5 h-5 ${
                    active ? 'text-[#FF1A75]' : 'text-[#D4AF37]'
                  }`}
                />
                <div className="text-sm font-bold text-white">{c.titleAr}</div>
                <div className="text-xs text-[#CCCAC5] leading-relaxed">
                  {c.descAr}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2: 8 Visual Styles */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-[#D4AF37]">
          2. أسلوب التصميم (8 قوالب أوتاكو في القمة)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {Object.values(VISUAL_STYLES).map((st) => {
            const active = styleId === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setStyleId(st.id)}
                className={`text-right rounded-xl p-4 border transition-colors cursor-pointer space-y-2 ${
                  active
                    ? 'bg-[#1E222B] border-[#E60066]'
                    : 'bg-[#181B22] border-white/8 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white">
                    {st.nameAr}
                  </span>
                  <span className="flex items-center gap-1 shrink-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/20"
                      style={{ backgroundColor: st.backgroundColor }}
                    />
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/20"
                      style={{ backgroundColor: st.accentColor }}
                    />
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-white/20"
                      style={{ backgroundColor: st.goldColor }}
                    />
                  </span>
                </div>
                <div className="text-[11px] text-[#CCCAC5]" dir="ltr">
                  {st.nameEn}
                </div>
                <p className="text-xs text-[#CCCAC5] leading-relaxed">
                  {st.descriptionAr}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 3: Aspect Ratio, Provider & Name */}
      <section className="rounded-2xl bg-[#181B22] border border-white/8 p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-[#CCCAC5] mb-1.5">
            مقاس النشر
          </label>
          <select
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value as AspectRatioPreset)}
            className="w-full rounded-xl bg-[#101318] border border-white/12 px-3 py-2.5 text-xs font-semibold text-white"
          >
            {(
              Object.keys(DIMENSION_PRESETS) as Array<
                Exclude<AspectRatioPreset, 'custom'>
              >
            ).map((key) => (
              <option key={key} value={key}>
                {DIMENSION_PRESETS[key].labelAr} ({DIMENSION_PRESETS[key].width}×
                {DIMENSION_PRESETS[key].height})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#CCCAC5] mb-1.5">
            مصدر التقييم المرجعي
          </label>
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as ProviderId)}
            className="w-full rounded-xl bg-[#101318] border border-white/12 px-3 py-2.5 text-xs font-semibold text-white"
          >
            {(['anilist', 'tenrai', 'imdb', 'custom'] as ProviderId[]).map(
              (pid) => (
                <option key={pid} value={pid}>
                  {PROVIDER_LABELS[pid].nameAr}
                </option>
              )
            )}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#CCCAC5] mb-1.5">
            اسم المشروع (اختياري)
          </label>
          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            placeholder="مثال: أعلى حلقات موسم الخريف"
            className="w-full rounded-xl bg-[#101318] border border-white/12 px-3 py-2.5 text-xs text-white"
          />
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleLaunch}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#E60066] hover:bg-[#FF1A75] text-white text-sm font-bold cursor-pointer"
        >
          <span>فتح القالب في استوديو التحرير</span>
          <ArrowLeft className="w-4 h-4" />
        </button>
      </div>
    </main>
  );
};
