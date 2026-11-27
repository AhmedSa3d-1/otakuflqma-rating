import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  FileJson,
  Image as ImageIcon,
  ListOrdered,
  Plus,
  SortAsc,
  SortDesc,
  Trash2,
  Type as TypeIcon,
  Upload,
} from 'lucide-react';
import { STUDIO_MEDIA_LIBRARY, VISUAL_STYLES } from '../../data/presets';
import type {
  AnimeEntry,
  ArabicFontFamily,
  DesignProject,
  TemplateCategory,
  UploadedAssetRecord,
  VisualStyleId,
} from '../../types/studio';
import { convertImdbJsonToDesignEntries } from '../../utils/imdbJsonImport';
import {
  clampImageSettings,
  formatRating,
  getCategoryLabelAr,
  getEntryLimitsForCategory,
  reorderEntryRank,
  sortEntriesByEpisode,
  sortEntriesByRating,
} from '../../utils/studioLogic';
import {
  ImdbJsonImportModal,
  type ImdbJsonApplyPayload,
} from '../ImdbJsonImportModal';

export type LeftPanelTab = 'content' | 'typography' | 'images';

interface LeftContentPanelProps {
  project: DesignProject;
  activeTab: LeftPanelTab;
  savedAssets?: UploadedAssetRecord[];
  onChangeTab: (tab: LeftPanelTab) => void;
  onUpdateProject: (updater: (prev: DesignProject) => DesignProject) => void;
  onSwitchCategory: (category: TemplateCategory) => void;
  onApplyVisualStyle: (styleId: VisualStyleId) => void;
  onSaveUploadedAsset?: (
    asset: Omit<UploadedAssetRecord, 'id' | 'createdAt'>
  ) => void;
}

export const LeftContentPanel: React.FC<LeftContentPanelProps> = ({
  project,
  activeTab,
  savedAssets = [],
  onChangeTab,
  onUpdateProject,
  onSwitchCategory,
  onApplyVisualStyle,
  onSaveUploadedAsset,
}) => {
  const [expandedEntryId, setExpandedEntryId] = useState<string | null>(
    project.entries[0]?.id ?? null
  );
  const [imdbJsonOpen, setImdbJsonOpen] = useState(false);

  const limits = getEntryLimitsForCategory(project.category);

  const handleApplyImdbJson = (payload: ImdbJsonApplyPayload) => {
    const animeName =
      payload.animeTitle || project.header.animeName || 'أنمي';
    const converted = convertImdbJsonToDesignEntries(payload.episodes, {
      animeTitleAr: animeName,
      fallbackImageUrl: project.characterImage.url,
    });
    const seasonText =
      payload.seasonNumbers.length === 1
        ? `الموسم ${payload.seasonNumbers[0]}`
        : project.header.seasonNumber;
    const targetCategory =
      project.category === 'single_episode' && converted.length > 1
        ? 'anime_episode_list'
        : project.category;
    const maxForCat = getEntryLimitsForCategory(targetCategory).max;
    const trimmedEntries = converted.slice(0, maxForCat);

    onUpdateProject((prev) => ({
      ...prev,
      category: targetCategory,
      selectedProvider: 'imdb',
      header: {
        ...prev.header,
        animeName,
        seasonNumber: seasonText,
        ratingSource: 'IMDb',
        episodeNumber: `${trimmedEntries.length} حلقة`,
        customSubtitle: `تقييمات IMDb اليدوية · ${animeName}`,
      },
      entries: trimmedEntries,
    }));
    if (trimmedEntries[0]) {
      setExpandedEntryId(trimmedEntries[0].id);
    }
  };

  const handleUploadImageFile = (
    file: File | undefined,
    kind: UploadedAssetRecord['kind'],
    onLoaded: (dataUrl: string) => void
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        onLoaded(dataUrl);
        onSaveUploadedAsset?.({
          name: file.name,
          mimeType: file.type || 'image/png',
          dataUrl,
          kind,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddEntry = () => {
    if (project.entries.length >= limits.max) return;
    const nextNum = project.entries.length + 1;
    const newEntry: AnimeEntry = {
      id: `entry-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      rank: nextNum,
      animeTitleAr:
        project.category === 'anime_episode_list'
          ? project.header.animeName
          : `أنمي جديد ${nextNum}`,
      animeTitleEn: '',
      seasonLabel: project.header.seasonNumber || 'الموسم 1',
      episodeNumber: nextNum,
      episodeTitle: `الحلقة ${nextNum}`,
      genres: 'أكشن · دراما',
      rating: null,
      ratingSource: project.header.ratingSource || 'Custom',
      originStatus: 'manual_override',
      quote: '',
      imageUrl: STUDIO_MEDIA_LIBRARY[nextNum % STUDIO_MEDIA_LIBRARY.length].url,
      imageFocusX: 50,
      imageFocusY: 25,
      imageZoom: 1,
    };
    onUpdateProject((prev) => ({
      ...prev,
      entries: [...prev.entries, newEntry],
    }));
    setExpandedEntryId(newEntry.id);
  };

  const handleDuplicateEntry = (entry: AnimeEntry) => {
    if (project.entries.length >= limits.max) return;
    const clone: AnimeEntry = {
      ...entry,
      id: `entry-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      rank: project.entries.length + 1,
    };
    onUpdateProject((prev) => ({
      ...prev,
      entries: [...prev.entries, clone],
    }));
    setExpandedEntryId(clone.id);
  };

  const handleDeleteEntry = (entryId: string) => {
    if (project.entries.length <= limits.min) return;
    onUpdateProject((prev) => ({
      ...prev,
      entries: prev.entries
        .filter((e) => e.id !== entryId)
        .map((e, i) => ({ ...e, rank: i + 1 })),
    }));
  };

  const handleUpdateEntry = (
    entryId: string,
    patch: Partial<AnimeEntry>
  ) => {
    onUpdateProject((prev) => ({
      ...prev,
      entries: prev.entries.map((e) =>
        e.id === entryId ? { ...e, ...patch } : e
      ),
    }));
  };

  return (
    <aside className="bg-[#181B22] border-white/8 lg:border-l flex flex-col h-full overflow-hidden">
      {/* Sub-navigation Tabs */}
      <div
        role="tablist"
        aria-label="أدوات المحتوى والتصميم"
        className="grid grid-cols-3 border-b border-white/8 bg-[#101318]/60 p-1.5 gap-1 shrink-0"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'content'}
          onClick={() => onChangeTab('content')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            activeTab === 'content'
              ? 'bg-[#E60066] text-white'
              : 'text-[#CCCAC5] hover:text-white'
          }`}
        >
          <ListOrdered className="w-3.5 h-3.5" />
          <span>المحتوى</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'typography'}
          onClick={() => onChangeTab('typography')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            activeTab === 'typography'
              ? 'bg-[#E60066] text-white'
              : 'text-[#CCCAC5] hover:text-white'
          }`}
        >
          <TypeIcon className="w-3.5 h-3.5" />
          <span>النصوص</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'images'}
          onClick={() => onChangeTab('images')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            activeTab === 'images'
              ? 'bg-[#E60066] text-white'
              : 'text-[#CCCAC5] hover:text-white'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>الصور</span>
        </button>
      </div>

      {/* Scrollable Panel Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {activeTab === 'content' && (
          <>
            {/* Category & Visual Style Switcher */}
            <div className="space-y-3 pb-4 border-b border-white/8">
              <div>
                <label className="block text-xs font-semibold text-[#CCCAC5] mb-1.5">
                  نوع القالب
                </label>
                <select
                  value={project.category}
                  onChange={(e) =>
                    onSwitchCategory(e.target.value as TemplateCategory)
                  }
                  className="w-full rounded-lg bg-[#101318] border border-white/12 px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-[#E60066]"
                >
                  {(
                    [
                      'top_episodes',
                      'anime_episode_list',
                      'seasonal_rankings',
                      'single_episode',
                    ] as TemplateCategory[]
                  ).map((cat) => (
                    <option key={cat} value={cat}>
                      {getCategoryLabelAr(cat)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#CCCAC5] mb-1.5">
                  النمط البصري (8 أنماط)
                </label>
                <select
                  value={project.styleId}
                  onChange={(e) =>
                    onApplyVisualStyle(e.target.value as VisualStyleId)
                  }
                  className="w-full rounded-lg bg-[#101318] border border-white/12 px-3 py-2 text-xs font-semibold text-white focus:outline-none focus:border-[#E60066]"
                >
                  {Object.values(VISUAL_STYLES).map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.nameAr} — {st.nameEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Header Metadata */}
            <div className="space-y-3 pb-4 border-b border-white/8">
              <h3 className="text-xs font-bold text-[#D4AF37]">
                بيانات الترويسة ومصدر التقييم
              </h3>

              <div>
                <label className="block text-xs text-[#CCCAC5] mb-1">
                  العنوان العربي الرئيسي
                </label>
                <input
                  type="text"
                  value={project.header.arabicTitle}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      header: { ...p.header, arabicTitle: e.target.value },
                    }))
                  }
                  className="w-full rounded-lg bg-[#101318] border border-white/12 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#E60066]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#CCCAC5] mb-1">
                  العنوان الإنجليزي
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={project.header.englishTitle}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      header: { ...p.header, englishTitle: e.target.value },
                    }))
                  }
                  className="w-full rounded-lg bg-[#101318] border border-white/12 px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E60066]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs text-[#CCCAC5] mb-1">
                    اسم الأنمي
                  </label>
                  <input
                    type="text"
                    value={project.header.animeName}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        header: { ...p.header, animeName: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg bg-[#101318] border border-white/12 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#E60066]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#CCCAC5] mb-1">
                    الموسم / العام
                  </label>
                  <input
                    type="text"
                    value={project.header.seasonNumber}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        header: { ...p.header, seasonNumber: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg bg-[#101318] border border-white/12 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#E60066]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs text-[#CCCAC5] mb-1">
                    مصدر التقييم (يدوي)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={project.header.ratingSource}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        header: { ...p.header, ratingSource: e.target.value },
                      }))
                    }
                    placeholder="IMDb / Tenrai / AniList"
                    className="w-full rounded-lg bg-[#101318] border border-white/12 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#E60066]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#CCCAC5] mb-1">
                    تاريخ النشر
                  </label>
                  <input
                    type="text"
                    value={project.header.publicationDate}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        header: { ...p.header, publicationDate: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg bg-[#101318] border border-white/12 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#E60066]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#CCCAC5] mb-1">
                  الوصف / العنوان الفرعي
                </label>
                <textarea
                  rows={2}
                  value={project.header.customSubtitle}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      header: { ...p.header, customSubtitle: e.target.value },
                    }))
                  }
                  className="w-full rounded-lg bg-[#101318] border border-white/12 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-[#E60066]"
                />
              </div>
            </div>

            {/* Entries Management */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#D4AF37] tabular-nums">
                  العناصر والحلقات ({project.entries.length} / {limits.max})
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setImdbJsonOpen(true)}
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#101318] hover:bg-white/10 border border-[#D4AF37]/40 text-[11px] font-bold text-[#D4AF37] cursor-pointer"
                    title="استيراد تقييمات حلقات IMDb من ملف JSON"
                  >
                    <FileJson className="w-3 h-3" />
                    <span>IMDb JSON</span>
                  </button>
                  {project.entries.length < limits.max && (
                    <button
                      type="button"
                      onClick={handleAddEntry}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E60066] hover:bg-[#FF1A75] text-xs font-bold text-white cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة عنصر</span>
                    </button>
                  )}
                </div>
              </div>

              {project.entries.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        entries: sortEntriesByRating(p.entries, 'desc'),
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#101318] hover:bg-white/10 text-[11px] font-semibold text-[#CCCAC5] hover:text-white border border-white/8 cursor-pointer"
                  >
                    <SortDesc className="w-3 h-3 text-[#D4AF37]" />
                    <span>فرز بالتقييم</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        entries: sortEntriesByEpisode(p.entries, 'asc'),
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#101318] hover:bg-white/10 text-[11px] font-semibold text-[#CCCAC5] hover:text-white border border-white/8 cursor-pointer"
                  >
                    <SortAsc className="w-3 h-3 text-[#FF1A75]" />
                    <span>فرز برقم الحلقة</span>
                  </button>
                </div>
              )}

              <div className="space-y-2.5">
                {project.entries.map((entry, idx) => {
                  const isOpen = expandedEntryId === entry.id;
                  return (
                    <div
                      key={entry.id}
                      className="rounded-xl bg-[#101318] border border-white/8 overflow-hidden"
                    >
                      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedEntryId(isOpen ? null : entry.id)
                          }
                          className="flex items-center gap-2 text-right min-w-0 flex-1 cursor-pointer"
                        >
                          <span className="w-6 h-6 rounded-full bg-white text-[#101318] text-xs font-black flex items-center justify-center shrink-0 tabular-nums">
                            {entry.rank}
                          </span>
                          <span className="text-xs font-bold text-white truncate">
                            {project.category === 'anime_episode_list'
                              ? `EP ${entry.episodeNumber} · ${entry.episodeTitle}`
                              : entry.animeTitleAr}
                          </span>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-xs font-extrabold text-[#D4AF37] tabular-nums ml-1">
                            {formatRating(
                              entry.rating,
                              project.ratingStyle.decimalPlaces
                            )}
                          </span>
                          {project.entries.length > 1 && (
                            <>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() =>
                                  onUpdateProject((p) => ({
                                    ...p,
                                    entries: reorderEntryRank(
                                      p.entries,
                                      entry.id,
                                      'up'
                                    ),
                                  }))
                                }
                                aria-label={`تحريك ${entry.animeTitleAr} للأعلى`}
                                className="p-1 text-[#CCCAC5] hover:text-white disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === project.entries.length - 1}
                                onClick={() =>
                                  onUpdateProject((p) => ({
                                    ...p,
                                    entries: reorderEntryRank(
                                      p.entries,
                                      entry.id,
                                      'down'
                                    ),
                                  }))
                                }
                                aria-label={`تحريك ${entry.animeTitleAr} للأسفل`}
                                className="p-1 text-[#CCCAC5] hover:text-white disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          {project.entries.length < limits.max && (
                            <button
                              type="button"
                              onClick={() => handleDuplicateEntry(entry)}
                              aria-label={`تكرار ${entry.animeTitleAr}`}
                              className="p-1 text-[#CCCAC5] hover:text-white cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {project.entries.length > limits.min && (
                            <button
                              type="button"
                              onClick={() => handleDeleteEntry(entry.id)}
                              aria-label={`حذف ${entry.animeTitleAr}`}
                              className="p-1 text-[#CCCAC5] hover:text-[#FF1A75] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isOpen && (
                        <div className="p-3 border-t border-white/6 space-y-2.5 bg-[#14171F]">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] text-[#CCCAC5] mb-1">
                                اسم الأنمي (عربي)
                              </label>
                              <input
                                type="text"
                                value={entry.animeTitleAr}
                                onChange={(e) =>
                                  handleUpdateEntry(entry.id, {
                                    animeTitleAr: e.target.value,
                                  })
                                }
                                className="w-full rounded bg-[#101318] border border-white/12 px-2 py-1 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#CCCAC5] mb-1">
                                الاسم الإنجليزي
                              </label>
                              <input
                                type="text"
                                dir="ltr"
                                value={entry.animeTitleEn}
                                onChange={(e) =>
                                  handleUpdateEntry(entry.id, {
                                    animeTitleEn: e.target.value,
                                  })
                                }
                                className="w-full rounded bg-[#101318] border border-white/12 px-2 py-1 text-xs text-white"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[11px] text-[#CCCAC5] mb-1">
                                رقم الحلقة
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={entry.episodeNumber}
                                onChange={(e) =>
                                  handleUpdateEntry(entry.id, {
                                    episodeNumber: Math.max(
                                      1,
                                      Number(e.target.value) || 1
                                    ),
                                  })
                                }
                                className="w-full rounded bg-[#101318] border border-white/12 px-2 py-1 text-xs text-white tabular-nums"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#CCCAC5] mb-1">
                                التقييم (0-10 أو فارغ)
                              </label>
                              <input
                                type="number"
                                step="0.01"
                                min={0}
                                max={10}
                                placeholder="—"
                                value={entry.rating === null ? '' : entry.rating}
                                onChange={(e) => {
                                  const raw = e.target.value.trim();
                                  handleUpdateEntry(entry.id, {
                                    rating:
                                      raw === ''
                                        ? null
                                        : Math.min(
                                            10,
                                            Math.max(0, Number(raw) || 0)
                                          ),
                                    originStatus:
                                      raw === '' ? 'missing' : 'manual_override',
                                  });
                                }}
                                className="w-full rounded bg-[#101318] border border-white/12 px-2 py-1 text-xs text-white tabular-nums"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#CCCAC5] mb-1">
                                المصدر
                              </label>
                              <input
                                type="text"
                                dir="ltr"
                                value={entry.ratingSource}
                                onChange={(e) =>
                                  handleUpdateEntry(entry.id, {
                                    ratingSource: e.target.value,
                                  })
                                }
                                className="w-full rounded bg-[#101318] border border-white/12 px-2 py-1 text-xs text-white"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[11px] text-[#CCCAC5] mb-1">
                                تسمية الموسم / الحلقة
                              </label>
                              <input
                                type="text"
                                value={entry.seasonLabel}
                                onChange={(e) =>
                                  handleUpdateEntry(entry.id, {
                                    seasonLabel: e.target.value,
                                  })
                                }
                                className="w-full rounded bg-[#101318] border border-white/12 px-2 py-1 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] text-[#CCCAC5] mb-1">
                                عنوان الحلقة
                              </label>
                              <input
                                type="text"
                                value={entry.episodeTitle}
                                onChange={(e) =>
                                  handleUpdateEntry(entry.id, {
                                    episodeTitle: e.target.value,
                                  })
                                }
                                className="w-full rounded bg-[#101318] border border-white/12 px-2 py-1 text-xs text-white"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-[11px] text-[#CCCAC5] mb-1">
                              التصنيفات (Genres)
                            </label>
                            <input
                              type="text"
                              value={entry.genres}
                              onChange={(e) =>
                                handleUpdateEntry(entry.id, {
                                  genres: e.target.value,
                                })
                              }
                              className="w-full rounded bg-[#101318] border border-white/12 px-2 py-1 text-xs text-white"
                            />
                          </div>

                          {project.category === 'single_episode' && (
                            <div>
                              <label className="block text-[11px] text-[#CCCAC5] mb-1">
                                اقتباس أو تعليق قصير
                              </label>
                              <textarea
                                rows={2}
                                value={entry.quote}
                                onChange={(e) =>
                                  handleUpdateEntry(entry.id, {
                                    quote: e.target.value,
                                  })
                                }
                                className="w-full rounded bg-[#101318] border border-white/12 px-2 py-1 text-xs text-white"
                              />
                            </div>
                          )}

                          {/* Entry Image Upload & Focus */}
                          <div className="pt-1 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] text-[#CCCAC5]">
                                صورة الحلقة / الشخصية / البوستر
                              </span>
                              <label className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#1E222B] hover:bg-white/10 text-[11px] font-semibold text-white cursor-pointer">
                                <Upload className="w-3 h-3" />
                                <span>رفع صورة</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) =>
                                    handleUploadImageFile(
                                      e.target.files?.[0],
                                      project.category === 'top_episodes' ||
                                        project.category === 'anime_episode_list'
                                        ? 'episode'
                                        : 'character',
                                      (url) =>
                                        handleUpdateEntry(entry.id, {
                                          imageUrl: url,
                                        })
                                    )
                                  }
                                  className="sr-only"
                                />
                              </label>
                            </div>

                            {savedAssets.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {savedAssets.slice(0, 6).map((asset) => (
                                  <button
                                    key={asset.id}
                                    type="button"
                                    onClick={() =>
                                      handleUpdateEntry(entry.id, {
                                        imageUrl: asset.dataUrl,
                                      })
                                    }
                                    title={`استخدام ${asset.name}`}
                                    className={`w-8 h-8 rounded overflow-hidden border cursor-pointer ${
                                      entry.imageUrl === asset.dataUrl
                                        ? 'border-[#E60066]'
                                        : 'border-white/15'
                                    }`}
                                  >
                                    <img
                                      src={asset.dataUrl}
                                      alt={asset.name}
                                      className="w-full h-full object-cover"
                                    />
                                  </button>
                                ))}
                              </div>
                            )}

                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <label className="block text-[10px] text-[#CCCAC5]">
                                  موضع أفقي ({entry.imageFocusX}%)
                                </label>
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  value={entry.imageFocusX}
                                  onChange={(e) =>
                                    handleUpdateEntry(entry.id, {
                                      imageFocusX: Number(e.target.value),
                                    })
                                  }
                                  className="w-full accent-[#E60066]"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-[#CCCAC5]">
                                  موضع عمودي ({entry.imageFocusY}%)
                                </label>
                                <input
                                  type="range"
                                  min={0}
                                  max={100}
                                  value={entry.imageFocusY}
                                  onChange={(e) =>
                                    handleUpdateEntry(entry.id, {
                                      imageFocusY: Number(e.target.value),
                                    })
                                  }
                                  className="w-full accent-[#E60066]"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-[#CCCAC5]">
                                  تقريب ({entry.imageZoom.toFixed(2)}x)
                                </label>
                                <input
                                  type="range"
                                  min={1}
                                  max={2.2}
                                  step={0.05}
                                  value={entry.imageZoom}
                                  onChange={(e) =>
                                    handleUpdateEntry(entry.id, {
                                      imageZoom: Number(e.target.value),
                                    })
                                  }
                                  className="w-full accent-[#E60066]"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {activeTab === 'typography' && (
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-[#D4AF37]">
              إعدادات الخطوط والعناوين
            </h3>

            <div>
              <label className="block text-xs text-[#CCCAC5] mb-1.5">
                عائلة الخط العربي
              </label>
              <select
                value={project.typography.fontFamily}
                onChange={(e) =>
                  onUpdateProject((p) => ({
                    ...p,
                    typography: {
                      ...p.typography,
                      fontFamily: e.target.value as ArabicFontFamily,
                    },
                  }))
                }
                className="w-full rounded-lg bg-[#101318] border border-white/12 px-3 py-2 text-xs text-white"
              >
                <option value="Cairo">Cairo — القاهرة (سينمائي حديث)</option>
                <option value="Tajawal">Tajawal — تجول (تحريري أنيق)</option>
                <option value="IBM Plex Sans Arabic">
                  IBM Plex Sans Arabic (متوازن وعصري)
                </option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#CCCAC5] mb-1">
                  حجم العنوان ({project.typography.titleSize}px)
                </label>
                <input
                  type="range"
                  min={28}
                  max={84}
                  value={project.typography.titleSize}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      typography: {
                        ...p.typography,
                        titleSize: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-[#E60066]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#CCCAC5] mb-1">
                  سُمك الخط
                </label>
                <select
                  value={project.typography.titleWeight}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      typography: {
                        ...p.typography,
                        titleWeight: Number(e.target.value) as
                          | 600
                          | 700
                          | 800
                          | 900,
                      },
                    }))
                  }
                  className="w-full rounded-lg bg-[#101318] border border-white/12 px-2.5 py-1.5 text-xs text-white"
                >
                  <option value={600}>600 — متوسط</option>
                  <option value={700}>700 — عريض</option>
                  <option value={800}>800 — عريض جداً</option>
                  <option value={900}>900 — أسود</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#CCCAC5] mb-1">
                  المحاذاة
                </label>
                <select
                  value={project.typography.align}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      typography: {
                        ...p.typography,
                        align: e.target.value as 'right' | 'center' | 'left',
                      },
                    }))
                  }
                  className="w-full rounded-lg bg-[#101318] border border-white/12 px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="right">يمين</option>
                  <option value="center">وسط</option>
                  <option value="left">يسار</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#CCCAC5] mb-1">
                  اتجاه النص
                </label>
                <select
                  value={project.typography.direction}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      typography: {
                        ...p.typography,
                        direction: e.target.value as 'rtl' | 'ltr',
                      },
                    }))
                  }
                  className="w-full rounded-lg bg-[#101318] border border-white/12 px-2.5 py-1.5 text-xs text-white"
                >
                  <option value="rtl">من اليمين لليسار (RTL)</option>
                  <option value="ltr">من اليسار لليمين (LTR)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#CCCAC5] mb-1">
                  لون العنوان
                </label>
                <input
                  type="color"
                  value={project.typography.titleColor}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      typography: { ...p.typography, titleColor: e.target.value },
                    }))
                  }
                  className="w-full h-9 rounded-lg bg-[#101318] border border-white/12 p-1 cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-xs text-[#CCCAC5] mb-1">
                  لون الوصف الفرعي
                </label>
                <input
                  type="color"
                  value={project.typography.subtitleColor}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      typography: {
                        ...p.typography,
                        subtitleColor: e.target.value,
                      },
                    }))
                  }
                  className="w-full h-9 rounded-lg bg-[#101318] border border-white/12 p-1 cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#CCCAC5] mb-1">
                  ظل النص ({project.typography.shadowStrength}px)
                </label>
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={project.typography.shadowStrength}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      typography: {
                        ...p.typography,
                        shadowStrength: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-[#E60066]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#CCCAC5] mb-1">
                  تباعد الأحرف ({project.typography.letterSpacing}px)
                </label>
                <input
                  type="range"
                  min={-1}
                  max={6}
                  step={0.5}
                  value={project.typography.letterSpacing}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      typography: {
                        ...p.typography,
                        letterSpacing: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-[#E60066]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#CCCAC5] mb-1">
                  حدود النص ({project.typography.outlineWidth}px)
                </label>
                <input
                  type="range"
                  min={0}
                  max={3}
                  step={0.5}
                  value={project.typography.outlineWidth}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      typography: {
                        ...p.typography,
                        outlineWidth: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-[#E60066]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#CCCAC5] mb-1">
                  موضع عمودي ({project.typography.offsetY}px)
                </label>
                <input
                  type="range"
                  min={-30}
                  max={30}
                  value={project.typography.offsetY}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      typography: {
                        ...p.typography,
                        offsetY: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-[#E60066]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#CCCAC5] mb-1">
                ارتفاع السطر ({(project.typography.lineHeight ?? 1.18).toFixed(2)})
              </label>
              <input
                type="range"
                min={1}
                max={1.8}
                step={0.04}
                value={project.typography.lineHeight ?? 1.18}
                onChange={(e) =>
                  onUpdateProject((p) => ({
                    ...p,
                    typography: {
                      ...p.typography,
                      lineHeight: Number(e.target.value),
                    },
                  }))
                }
                className="w-full accent-[#E60066]"
              />
            </div>

            {/* Header Visibility Checkboxes */}
            <div className="pt-3 border-t border-white/8 space-y-2">
              <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={project.header.showEnglishTitle}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      header: { ...p.header, showEnglishTitle: e.target.checked },
                    }))
                  }
                  className="accent-[#E60066]"
                />
                <span>إظهار العنوان الإنجليزي</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={project.header.showDate}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      header: { ...p.header, showDate: e.target.checked },
                    }))
                  }
                  className="accent-[#E60066]"
                />
                <span>إظهار تاريخ النشر</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={project.header.showSubtitle}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      header: { ...p.header, showSubtitle: e.target.checked },
                    }))
                  }
                  className="accent-[#E60066]"
                />
                <span>إظهار الوصف الفرعي</span>
              </label>
            </div>
          </div>
        )}

        {activeTab === 'images' && (
          <div className="space-y-5">
            {/* Background Image Controls */}
            <div className="space-y-3 pb-4 border-b border-white/8">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#D4AF37]">صورة الخلفية</h3>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E60066] hover:bg-[#FF1A75] text-xs font-bold text-white cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>رفع خلفية</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleUploadImageFile(
                        e.target.files?.[0],
                        'background',
                        (url) =>
                          onUpdateProject((p) => ({
                            ...p,
                            backgroundImage: { ...p.backgroundImage, url },
                          }))
                      )
                    }
                    className="sr-only"
                  />
                </label>
              </div>

              {/* Built-in Studio Media Strip */}
              <div className="grid grid-cols-5 gap-1.5">
                {STUDIO_MEDIA_LIBRARY.map((media) => (
                  <button
                    key={media.id}
                    type="button"
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        backgroundImage: { ...p.backgroundImage, url: media.url },
                      }))
                    }
                    title={media.labelAr}
                    className={`h-12 rounded-lg overflow-hidden border-2 transition-colors cursor-pointer ${
                      project.backgroundImage.url === media.url
                        ? 'border-[#E60066]'
                        : 'border-white/10 hover:border-white/30'
                    }`}
                  >
                    <img
                      src={media.url}
                      alt={media.labelAr}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>

              {savedAssets.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#CCCAC5]">
                    من مكتبتي المحلية ({savedAssets.length})
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {savedAssets.slice(0, 10).map((asset) => (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() =>
                          onUpdateProject((p) => ({
                            ...p,
                            backgroundImage: {
                              ...p.backgroundImage,
                              url: asset.dataUrl,
                            },
                          }))
                        }
                        title={asset.name}
                        className={`h-12 rounded-lg overflow-hidden border cursor-pointer ${
                          project.backgroundImage.url === asset.dataUrl
                            ? 'border-[#E60066]'
                            : 'border-white/15 hover:border-[#E60066]'
                        }`}
                      >
                        <img
                          src={asset.dataUrl}
                          alt={asset.name}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#CCCAC5]">
                    التقريب ({project.backgroundImage.zoom.toFixed(2)}x)
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={2.2}
                    step={0.05}
                    value={project.backgroundImage.zoom}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        backgroundImage: {
                          ...p.backgroundImage,
                          ...clampImageSettings({ zoom: Number(e.target.value) }),
                        },
                      }))
                    }
                    className="w-full accent-[#E60066]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#CCCAC5]">
                    الضبابية ({project.backgroundImage.blur}px)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    value={project.backgroundImage.blur}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        backgroundImage: {
                          ...p.backgroundImage,
                          ...clampImageSettings({ blur: Number(e.target.value) }),
                        },
                      }))
                    }
                    className="w-full accent-[#E60066]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#CCCAC5]">
                    الإضاءة ({project.backgroundImage.brightness}%)
                  </label>
                  <input
                    type="range"
                    min={40}
                    max={150}
                    value={project.backgroundImage.brightness}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        backgroundImage: {
                          ...p.backgroundImage,
                          ...clampImageSettings({
                            brightness: Number(e.target.value),
                          }),
                        },
                      }))
                    }
                    className="w-full accent-[#E60066]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#CCCAC5]">
                    التباين ({project.backgroundImage.contrast}%)
                  </label>
                  <input
                    type="range"
                    min={60}
                    max={160}
                    value={project.backgroundImage.contrast}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        backgroundImage: {
                          ...p.backgroundImage,
                          ...clampImageSettings({
                            contrast: Number(e.target.value),
                          }),
                        },
                      }))
                    }
                    className="w-full accent-[#E60066]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#CCCAC5]">
                    شفافية الخلفية ({project.backgroundImage.opacity}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={project.backgroundImage.opacity}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        backgroundImage: {
                          ...p.backgroundImage,
                          ...clampImageSettings({
                            opacity: Number(e.target.value),
                          }),
                        },
                      }))
                    }
                    className="w-full accent-[#E60066]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#CCCAC5]">
                    طبقة التعتيم ({project.backgroundImage.overlayOpacity}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={95}
                    value={project.backgroundImage.overlayOpacity}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        backgroundImage: {
                          ...p.backgroundImage,
                          ...clampImageSettings({
                            overlayOpacity: Number(e.target.value),
                          }),
                        },
                      }))
                    }
                    className="w-full accent-[#E60066]"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] text-[#CCCAC5]">
                    تشبع الألوان ({project.backgroundImage.saturation ?? 100}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={180}
                    value={project.backgroundImage.saturation ?? 100}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        backgroundImage: {
                          ...p.backgroundImage,
                          ...clampImageSettings({
                            saturation: Number(e.target.value),
                          }),
                        },
                      }))
                    }
                    className="w-full accent-[#E60066]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={project.backgroundImage.gradientOverlay}
                  onChange={(e) =>
                    onUpdateProject((p) => ({
                      ...p,
                      backgroundImage: {
                        ...p.backgroundImage,
                        gradientOverlay: e.target.checked,
                      },
                    }))
                  }
                  className="accent-[#E60066]"
                />
                <span>تطبيق تدرج إضاءة سينمائي فوق الخلفية</span>
              </label>
            </div>

            {/* Character Spotlight Image Controls */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#D4AF37]">
                  صورة الشخصية الرئيسية
                </h3>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1E222B] hover:bg-white/10 text-xs font-semibold text-white border border-white/10 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>رفع شخصية</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleUploadImageFile(
                        e.target.files?.[0],
                        'character',
                        (url) =>
                          onUpdateProject((p) => ({
                            ...p,
                            characterImage: { ...p.characterImage, url },
                            entries:
                              p.category === 'single_episode' && p.entries[0]
                                ? [{ ...p.entries[0], imageUrl: url }]
                                : p.entries,
                          }))
                      )
                    }
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {STUDIO_MEDIA_LIBRARY.map((media) => (
                  <button
                    key={media.id}
                    type="button"
                    onClick={() =>
                      onUpdateProject((p) => ({
                        ...p,
                        characterImage: { ...p.characterImage, url: media.url },
                        entries:
                          p.category === 'single_episode' && p.entries[0]
                            ? [{ ...p.entries[0], imageUrl: media.url }]
                            : p.entries,
                      }))
                    }
                    title={media.labelAr}
                    className={`h-12 rounded-lg overflow-hidden border-2 transition-colors cursor-pointer ${
                      project.characterImage.url === media.url
                        ? 'border-[#D4AF37]'
                        : 'border-white/10 hover:border-white/30'
                    }`}
                  >
                    <img
                      src={media.url}
                      alt={media.labelAr}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>

              {savedAssets.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[#CCCAC5]">
                    صوري المرفوعة المحفوظة ({savedAssets.length})
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {savedAssets.slice(0, 10).map((asset) => (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() =>
                          onUpdateProject((p) => ({
                            ...p,
                            characterImage: {
                              ...p.characterImage,
                              url: asset.dataUrl,
                            },
                          }))
                        }
                        title={asset.name}
                        className="h-12 rounded-lg overflow-hidden border border-white/15 hover:border-[#E60066] cursor-pointer"
                      >
                        <img
                          src={asset.dataUrl}
                          alt={asset.name}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#CCCAC5]">
                    تكبير الشخصية ({project.characterImage.zoom.toFixed(2)}x)
                  </label>
                  <input
                    type="range"
                    min={1}
                    max={2.2}
                    step={0.05}
                    value={project.characterImage.zoom}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        characterImage: {
                          ...p.characterImage,
                          ...clampImageSettings({ zoom: Number(e.target.value) }),
                        },
                      }))
                    }
                    className="w-full accent-[#D4AF37]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#CCCAC5]">
                    إزاحة عمودية ({project.characterImage.offsetY}%)
                  </label>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    value={project.characterImage.offsetY}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        characterImage: {
                          ...p.characterImage,
                          ...clampImageSettings({
                            offsetY: Number(e.target.value),
                          }),
                        },
                      }))
                    }
                    className="w-full accent-[#D4AF37]"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[11px] text-[#CCCAC5]">
                    تشبع ألوان الشخصية ({project.characterImage.saturation ?? 100}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={180}
                    value={project.characterImage.saturation ?? 100}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        characterImage: {
                          ...p.characterImage,
                          ...clampImageSettings({
                            saturation: Number(e.target.value),
                          }),
                        },
                      }))
                    }
                    className="w-full accent-[#D4AF37]"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <ImdbJsonImportModal
        open={imdbJsonOpen}
        defaultAnimeTitle={project.header.animeName}
        showAnimeTitleInput
        onApply={handleApplyImdbJson}
        onClose={() => setImdbJsonOpen(false)}
      />
    </aside>
  );
};
