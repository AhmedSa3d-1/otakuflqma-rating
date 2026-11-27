import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Lock,
  Palette,
  Star,
  Unlock,
  Upload,
} from 'lucide-react';
import type {
  CardImagePosition,
  DesignProject,
  LayerKey,
  SeasonalLayoutMode,
  UploadedAssetRecord,
} from '../../types/studio';
import {
  reorderLayer,
  resolveLogoUrl,
  sortEntriesByRating,
} from '../../utils/studioLogic';

export type RightPanelTab = 'layers' | 'rating' | 'library';

interface RightStylePanelProps {
  project: DesignProject;
  activeTab: RightPanelTab;
  selectedLayer: LayerKey | null;
  savedAssets?: UploadedAssetRecord[];
  onSelectLayer: (layer: LayerKey) => void;
  onChangeTab: (tab: RightPanelTab) => void;
  onUpdateProject: (updater: (prev: DesignProject) => DesignProject) => void;
  onSaveUploadedAsset?: (
    asset: Omit<UploadedAssetRecord, 'id' | 'createdAt'>
  ) => void;
}

export const RightStylePanel: React.FC<RightStylePanelProps> = ({
  project,
  activeTab,
  selectedLayer,
  savedAssets = [],
  onSelectLayer,
  onChangeTab,
  onUpdateProject,
  onSaveUploadedAsset,
}) => {
  const [uploadKind, setUploadKind] =
    useState<UploadedAssetRecord['kind']>('background');
  const [statusNote, setStatusNote] = useState('');

  const applyHarmony = (
    preset: 'crimson_gold' | 'editorial_slate' | 'midnight_contrast'
  ) => {
    onUpdateProject((p) => {
      if (preset === 'crimson_gold') {
        return {
          ...p,
          backgroundColor: '#101318',
          surfaceColor: '#1E222B',
          accentColor: '#E60066',
          goldColor: '#D4AF37',
          typography: {
            ...p.typography,
            titleColor: '#FFFFFF',
            subtitleColor: '#CCCAC5',
          },
          backgroundImage: {
            ...p.backgroundImage,
            overlayOpacity: 72,
            gradientOverlay: true,
          },
        };
      }
      if (preset === 'editorial_slate') {
        return {
          ...p,
          backgroundColor: '#12151C',
          surfaceColor: '#1B2029',
          accentColor: '#FF1A75',
          goldColor: '#E5C158',
          cardStyle: {
            ...p.cardStyle,
            bgOpacity: 88,
            glassBlur: 12,
          },
        };
      }
      return {
        ...p,
        backgroundColor: '#0B0E14',
        surfaceColor: '#161B26',
        accentColor: '#E60066',
        goldColor: '#D4AF37',
        backgroundImage: {
          ...p.backgroundImage,
          overlayOpacity: 80,
          gradientOverlay: true,
        },
      };
    });
    setStatusNote('تم تطبيق تناسق الألوان على اللوحة.');
  };

  const handleUploadLocalLibraryImage = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        onSaveUploadedAsset?.({
          name: file.name,
          mimeType: file.type || 'image/png',
          dataUrl,
          kind: uploadKind,
        });
        setStatusNote(`تم حفظ "${file.name}" في مكتبة الصور المحلية.`);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <aside className="bg-[#181B22] border-white/8 lg:border-r flex flex-col h-full overflow-hidden">
      {/* Tabs */}
      <div
        role="tablist"
        aria-label="إعدادات الطبقات والتقييم والمكتبة"
        className="grid grid-cols-3 border-b border-white/8 bg-[#101318]/60 p-1.5 gap-1 shrink-0"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'layers'}
          onClick={() => onChangeTab('layers')}
          className={`flex items-center justify-center gap-1 py-2 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === 'layers'
              ? 'bg-[#E60066] text-white'
              : 'text-[#CCCAC5] hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5 shrink-0" />
          <span>الطبقات</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'rating'}
          onClick={() => onChangeTab('rating')}
          className={`flex items-center justify-center gap-1 py-2 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === 'rating'
              ? 'bg-[#E60066] text-white'
              : 'text-[#CCCAC5] hover:text-white'
          }`}
        >
          <Star className="w-3.5 h-3.5 shrink-0" />
          <span>التقييم والفوتر</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'library'}
          onClick={() => onChangeTab('library')}
          className={`flex items-center justify-center gap-1 py-2 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === 'library'
              ? 'bg-[#E60066] text-white'
              : 'text-[#CCCAC5] hover:text-white'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5 shrink-0" />
          <span>المكتبة والتنسيق</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {activeTab === 'layers' && (
          <>
            {/* Layers Manager */}
            <div className="space-y-2.5 pb-4 border-b border-white/8">
              <h3 className="text-xs font-bold text-[#D4AF37]">طبقات اللوحة</h3>
              <div className="space-y-1.5">
                {project.layers.map((layer, idx) => (
                  <div
                    key={layer.id}
                    className={`flex items-center justify-between gap-1.5 rounded-lg px-2.5 py-2 border transition-colors ${
                      selectedLayer === layer.id
                        ? 'bg-[#1E222B] border-[#E60066]'
                        : 'bg-[#101318] border-white/8'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectLayer(layer.id)}
                      className="text-xs font-semibold text-white text-right flex-1 cursor-pointer truncate"
                    >
                      {layer.labelAr}
                    </button>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        aria-label={`تحريك ${layer.labelAr} للأعلى`}
                        onClick={() =>
                          onUpdateProject((p) => ({
                            ...p,
                            layers: reorderLayer(p.layers, layer.id, 'up'),
                          }))
                        }
                        className="p-1 text-[#CCCAC5] hover:text-white disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === project.layers.length - 1}
                        aria-label={`تحريك ${layer.labelAr} للأسفل`}
                        onClick={() =>
                          onUpdateProject((p) => ({
                            ...p,
                            layers: reorderLayer(p.layers, layer.id, 'down'),
                          }))
                        }
                        className="p-1 text-[#CCCAC5] hover:text-white disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={`${layer.visible ? 'إخفاء' : 'إظهار'} ${layer.labelAr}`}
                        onClick={() =>
                          onUpdateProject((p) => ({
                            ...p,
                            layers: p.layers.map((l) =>
                              l.id === layer.id ? { ...l, visible: !l.visible } : l
                            ),
                          }))
                        }
                        className="p-1 text-[#CCCAC5] hover:text-white cursor-pointer"
                      >
                        {layer.visible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 opacity-45" />
                        )}
                      </button>
                      <button
                        type="button"
                        aria-label={`${layer.locked ? 'فتح' : 'قفل'} ${layer.labelAr}`}
                        onClick={() =>
                          onUpdateProject((p) => ({
                            ...p,
                            layers: p.layers.map((l) =>
                              l.id === layer.id ? { ...l, locked: !l.locked } : l
                            ),
                          }))
                        }
                        className="p-1 text-[#CCCAC5] hover:text-white cursor-pointer"
                      >
                        {layer.locked ? (
                          <Lock className="w-3.5 h-3.5 text-[#D4AF37]" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5 opacity-60" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Card Styling */}
            <div className="space-y-3 pb-4 border-b border-white/8">
              <h3 className="text-xs font-bold text-[#D4AF37]">تنسيق البطاقات</h3>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#CCCAC5]">
                    تدوير الحواف ({project.cardStyle.borderRadius}px)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={32}
                    value={project.cardStyle.borderRadius}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        cardStyle: {
                          ...p.cardStyle,
                          borderRadius: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-full accent-[#E60066]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#CCCAC5]">
                    سُمك الحدود ({project.cardStyle.borderWidth}px)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={4}
                    value={project.cardStyle.borderWidth}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        cardStyle: {
                          ...p.cardStyle,
                          borderWidth: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-full accent-[#E60066]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#CCCAC5]">
                    شفافية الخلفية ({project.cardStyle.bgOpacity}%)
                  </label>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={project.cardStyle.bgOpacity}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        cardStyle: {
                          ...p.cardStyle,
                          bgOpacity: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-full accent-[#E60066]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#CCCAC5]">
                    التأثير الزجاجي ({project.cardStyle.glassBlur}px)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    value={project.cardStyle.glassBlur}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        cardStyle: {
                          ...p.cardStyle,
                          glassBlur: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-full accent-[#E60066]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#CCCAC5]">
                    التباعد ({project.cardStyle.cardGap}px)
                  </label>
                  <input
                    type="range"
                    min={6}
                    max={32}
                    value={project.cardStyle.cardGap}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        cardStyle: {
                          ...p.cardStyle,
                          cardGap: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-full accent-[#E60066]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#CCCAC5]">
                    الارتفاع ({project.cardStyle.cardHeight}px)
                  </label>
                  <input
                    type="range"
                    min={64}
                    max={160}
                    value={project.cardStyle.cardHeight}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        cardStyle: {
                          ...p.cardStyle,
                          cardHeight: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-full accent-[#E60066]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#CCCAC5] mb-1">
                    موضع الصورة
                  </label>
                  <select
                    value={project.cardStyle.imagePosition}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        cardStyle: {
                          ...p.cardStyle,
                          imagePosition: e.target.value as CardImagePosition,
                        },
                      }))
                    }
                    className="w-full rounded-lg bg-[#101318] border border-white/12 px-2 py-1.5 text-xs text-white"
                  >
                    <option value="right">بجانب البطاقة (يمين)</option>
                    <option value="left">بجانب البطاقة (يسار)</option>
                    <option value="background">كخلفية شفافة للبطاقة</option>
                  </select>
                </div>

                {project.category === 'seasonal_rankings' && (
                  <div>
                    <label className="block text-[11px] text-[#CCCAC5] mb-1">
                      تخطيط الموسم
                    </label>
                    <select
                      value={project.cardStyle.seasonalLayout}
                      onChange={(e) =>
                        onUpdateProject((p) => ({
                          ...p,
                          cardStyle: {
                            ...p.cardStyle,
                            seasonalLayout: e.target.value as SeasonalLayoutMode,
                          },
                        }))
                      }
                      className="w-full rounded-lg bg-[#101318] border border-white/12 px-2 py-1.5 text-xs text-white"
                    >
                      <option value="grid">شبكة بطاقات</option>
                      <option value="podium">منصة ثلاثية</option>
                      <option value="list">قائمة عمودية</option>
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* Canvas Colors */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-[#D4AF37]">ألوان الهوية</h3>
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block text-[10px] text-[#CCCAC5] mb-1">
                    الخلفية
                  </label>
                  <input
                    type="color"
                    value={project.backgroundColor}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        backgroundColor: e.target.value,
                      }))
                    }
                    className="w-full h-8 rounded bg-[#101318] border border-white/12 p-0.5 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#CCCAC5] mb-1">
                    البطاقة
                  </label>
                  <input
                    type="color"
                    value={project.surfaceColor}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        surfaceColor: e.target.value,
                      }))
                    }
                    className="w-full h-8 rounded bg-[#101318] border border-white/12 p-0.5 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#CCCAC5] mb-1">
                    التمييز
                  </label>
                  <input
                    type="color"
                    value={project.accentColor}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        accentColor: e.target.value,
                      }))
                    }
                    className="w-full h-8 rounded bg-[#101318] border border-white/12 p-0.5 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#CCCAC5] mb-1">
                    الذهبي
                  </label>
                  <input
                    type="color"
                    value={project.goldColor}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        goldColor: e.target.value,
                      }))
                    }
                    className="w-full h-8 rounded bg-[#101318] border border-white/12 p-0.5 cursor-pointer"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-[#CCCAC5] mb-1">
                    نص البطاقة
                  </label>
                  <input
                    type="color"
                    value={project.cardStyle.cardTextColor || '#FFFFFF'}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        cardStyle: {
                          ...p.cardStyle,
                          cardTextColor: e.target.value,
                        },
                      }))
                    }
                    className="w-full h-8 rounded bg-[#101318] border border-white/12 p-0.5 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#CCCAC5] mb-1">
                    الرقم التقييمي
                  </label>
                  <input
                    type="color"
                    value={project.ratingStyle.ratingColor || '#FFFFFF'}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        ratingStyle: {
                          ...p.ratingStyle,
                          ratingColor: e.target.value,
                        },
                      }))
                    }
                    className="w-full h-8 rounded bg-[#101318] border border-white/12 p-0.5 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === 'rating' && (
          <>
            {/* Rating Display Settings */}
            <div className="space-y-3 pb-4 border-b border-white/8">
              <h3 className="text-xs font-bold text-[#D4AF37]">مؤشر التقييم</h3>

              <div>
                <label className="block text-xs text-[#CCCAC5] mb-1">
                  دقة الكسور العشرية
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {([0, 1, 2] as const).map((dec) => (
                    <button
                      key={dec}
                      type="button"
                      onClick={() =>
                        onUpdateProject((p) => ({
                          ...p,
                          ratingStyle: { ...p.ratingStyle, decimalPlaces: dec },
                        }))
                      }
                      className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        project.ratingStyle.decimalPlaces === dec
                          ? 'bg-[#E60066] text-white'
                          : 'bg-[#101318] text-[#CCCAC5] border border-white/10'
                      }`}
                    >
                      {dec === 0 ? '9' : dec === 1 ? '9.8' : '9.85'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.ratingStyle.showGoldStar}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        ratingStyle: {
                          ...p.ratingStyle,
                          showGoldStar: e.target.checked,
                        },
                      }))
                    }
                    className="accent-[#D4AF37]"
                  />
                  <span>عرض النجمة الذهبية</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.ratingStyle.showOutOfTen}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        ratingStyle: {
                          ...p.ratingStyle,
                          showOutOfTen: e.target.checked,
                        },
                      }))
                    }
                    className="accent-[#E60066]"
                  />
                  <span>إظهار لاحقة /10</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.ratingStyle.showSourceLabel}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        ratingStyle: {
                          ...p.ratingStyle,
                          showSourceLabel: e.target.checked,
                        },
                      }))
                    }
                    className="accent-[#E60066]"
                  />
                  <span>إظهار مصدر التقييم (IMDb / Tenrai / AniList)</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.ratingStyle.showRankBadge}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        ratingStyle: {
                          ...p.ratingStyle,
                          showRankBadge: e.target.checked,
                        },
                      }))
                    }
                    className="accent-[#E60066]"
                  />
                  <span>إظهار شارة رقم الترتيب</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.ratingStyle.mixedSourceMode}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        ratingStyle: {
                          ...p.ratingStyle,
                          mixedSourceMode: e.target.checked,
                        },
                      }))
                    }
                    className="accent-[#D4AF37]"
                  />
                  <span>تمييز وضع المصادر المختلطة (MIXED)</span>
                </label>
              </div>
            </div>

            {/* OtakuFlQma Brand Footer Controls */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#D4AF37]">
                  تذييل العلامة التجارية (OtakuFlQma)
                </h3>
                <label className="inline-flex items-center gap-1.5 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={project.footer.enabled}
                    onChange={(e) =>
                      onUpdateProject((p) => ({
                        ...p,
                        footer: { ...p.footer, enabled: e.target.checked },
                      }))
                    }
                    className="accent-[#E60066]"
                  />
                  <span>تفعيل</span>
                </label>
              </div>

              {project.footer.enabled && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-[#CCCAC5] mb-1">
                        النمط
                      </label>
                      <select
                        value={project.footer.mode}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            footer: {
                              ...p.footer,
                              mode: e.target.value as 'logo_text' | 'text_only',
                            },
                          }))
                        }
                        className="w-full rounded-lg bg-[#101318] border border-white/12 px-2 py-1.5 text-xs text-white"
                      >
                        <option value="logo_text">شعار التاج الذهبي + نص</option>
                        <option value="text_only">نص فقط</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#CCCAC5] mb-1">
                        الموضع
                      </label>
                      <select
                        value={project.footer.position}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            footer: {
                              ...p.footer,
                              position: e.target.value as DesignProject['footer']['position'],
                            },
                          }))
                        }
                        className="w-full rounded-lg bg-[#101318] border border-white/12 px-2 py-1.5 text-xs text-white"
                      >
                        <option value="bottom_center">أسفل الوسط</option>
                        <option value="bottom_start">أسفل البداية</option>
                        <option value="bottom_end">أسفل النهاية</option>
                        <option value="top_start">أعلى الترويسة</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-[#CCCAC5] mb-1">
                        الحجم
                      </label>
                      <select
                        value={project.footer.size}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            footer: {
                              ...p.footer,
                              size: e.target.value as 'sm' | 'md' | 'lg',
                            },
                          }))
                        }
                        className="w-full rounded-lg bg-[#101318] border border-white/12 px-2 py-1.5 text-xs text-white"
                      >
                        <option value="sm">صغير</option>
                        <option value="md">متوسط</option>
                        <option value="lg">كبير</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#CCCAC5] mb-1">
                        الشفافية ({project.footer.opacity}%)
                      </label>
                      <input
                        type="range"
                        min={20}
                        max={100}
                        value={project.footer.opacity}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            footer: {
                              ...p.footer,
                              opacity: Number(e.target.value),
                            },
                          }))
                        }
                        className="w-full accent-[#D4AF37]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#CCCAC5] mb-1">
                      معرف الحساب (@Username)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={project.footer.handleText}
                      onChange={(e) =>
                        onUpdateProject((p) => ({
                          ...p,
                          footer: { ...p.footer, handleText: e.target.value },
                        }))
                      }
                      className="w-full rounded-lg bg-[#101318] border border-white/12 px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={project.footer.showSocialIcons}
                        onChange={(e) =>
                          onUpdateProject((p) => ({
                            ...p,
                            footer: {
                              ...p.footer,
                              showSocialIcons: e.target.checked,
                            },
                          }))
                        }
                        className="accent-[#E60066]"
                      />
                      <span>أيقونات التواصل</span>
                    </label>

                    <div className="flex items-center gap-1.5">
                      <img
                        src={resolveLogoUrl(project.footer.customLogoUrl)}
                        alt="شعار"
                        className="w-6 h-6 object-contain rounded bg-black/40 border border-white/10"
                      />
                      {Boolean(project.footer.customLogoUrl) && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateProject((p) => ({
                              ...p,
                              footer: { ...p.footer, customLogoUrl: '' },
                            }))
                          }
                          className="px-2 py-1 rounded bg-[#101318] hover:bg-white/10 text-[10px] text-[#CCCAC5] hover:text-white border border-white/10"
                          title="استعادة شعار أوتاكو في القمة الرسمي"
                        >
                          الشعار الأصلي
                        </button>
                      )}
                      <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#101318] hover:bg-white/10 text-[11px] text-white border border-white/10 cursor-pointer">
                        <Upload className="w-3 h-3" />
                        <span>شعار مخصص</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === 'string') {
                                const dataUrl = reader.result;
                                onUpdateProject((p) => ({
                                  ...p,
                                  footer: {
                                    ...p.footer,
                                    customLogoUrl: dataUrl,
                                  },
                                }));
                                onSaveUploadedAsset?.({
                                  name: file.name,
                                  mimeType: file.type || 'image/png',
                                  dataUrl,
                                  kind: 'logo',
                                });
                              }
                            };
                            reader.readAsDataURL(file);
                          }}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'library' && (
          <div className="space-y-5">
            {/* Offline Smart Harmonies & Quick Arrangement */}
            <div className="space-y-3 pb-4 border-b border-white/8">
              <div className="flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="text-xs font-bold text-[#D4AF37]">
                  أدوات التنسيق السريع (تعمل دون إنترنت)
                </h3>
              </div>
              <p className="text-[11px] text-[#CCCAC5] leading-relaxed">
                تناغمات لونية جاهزة وتنظيم فوري للعناصر دون الحاجة لأي خدمة مدفوعة أو مفتاح API.
              </p>

              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => applyHarmony('crimson_gold')}
                  className="px-3 py-2 rounded-lg bg-[#101318] hover:bg-[#1E222B] border border-white/10 text-xs font-semibold text-white text-right cursor-pointer"
                >
                  تباين أوتاكو الرسمي (قرمزي + ذهبي)
                </button>
                <button
                  type="button"
                  onClick={() => applyHarmony('editorial_slate')}
                  className="px-3 py-2 rounded-lg bg-[#101318] hover:bg-[#1E222B] border border-white/10 text-xs font-semibold text-white text-right cursor-pointer"
                >
                  تباين زجاجي تحريري متوازن
                </button>
                <button
                  type="button"
                  onClick={() => applyHarmony('midnight_contrast')}
                  className="px-3 py-2 rounded-lg bg-[#101318] hover:bg-[#1E222B] border border-white/10 text-xs font-semibold text-white text-right cursor-pointer"
                >
                  إضاءة ليلية داكنة لإبراز التقييمات
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateProject((p) => ({
                      ...p,
                      entries: sortEntriesByRating(p.entries, 'desc'),
                    }));
                    setStatusNote('تم فرز العناصر من الأعلى تقييماً.');
                  }}
                  className="px-2.5 py-2 rounded-lg bg-[#1E222B] hover:bg-[#E60066] text-xs font-bold text-white cursor-pointer"
                >
                  ترتيب بالأعلى تقييماً
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateProject((p) => ({
                      ...p,
                      entries: p.entries.map((e, i) => ({ ...e, rank: i + 1 })),
                    }));
                    setStatusNote('تم إعادة ترقيم الشارات بالتسلسل.');
                  }}
                  className="px-2.5 py-2 rounded-lg bg-[#1E222B] hover:bg-white/10 text-xs font-bold text-[#D4AF37] cursor-pointer"
                >
                  إعادة ترقيم (1..N)
                </button>
              </div>
            </div>

            {/* Local Image Library Upload & Picker */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-[#D4AF37]">
                مكتبة الصور المحلية ({savedAssets.length})
              </h3>

              <div className="flex items-center gap-2">
                <select
                  value={uploadKind}
                  onChange={(e) =>
                    setUploadKind(e.target.value as UploadedAssetRecord['kind'])
                  }
                  aria-label="نوع الصورة المرفوعة"
                  className="rounded-lg bg-[#101318] border border-white/12 px-2 py-1.5 text-xs text-white"
                >
                  <option value="background">خلفية</option>
                  <option value="character">شخصية</option>
                  <option value="episode">صورة حلقة</option>
                  <option value="poster">بوستر</option>
                  <option value="logo">شعار</option>
                </select>

                <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E60066] hover:bg-[#FF1A75] text-xs font-bold text-white cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>رفع صورة للمكتبة</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      handleUploadLocalLibraryImage(file);
                    }}
                    className="sr-only"
                  />
                </label>
              </div>

              {statusNote && (
                <div
                  role="status"
                  className="rounded-lg bg-[#101318] border border-[#D4AF37]/30 px-2.5 py-1.5 text-[11px] text-[#D4AF37]"
                >
                  {statusNote}
                </div>
              )}

              {savedAssets.length === 0 ? (
                <p className="text-[11px] text-[#CCCAC5] leading-relaxed">
                  ارفع صور الحلقات أو الشخصيات أو الخلفيات أو الشعارات لحفظها محلياً في المتصفح واستخدامها في أي وقت حتى دون اتصال بالإنترنت.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {savedAssets.map((asset) => (
                    <div
                      key={asset.id}
                      className="rounded-xl bg-[#101318] border border-white/10 p-2 flex items-center gap-2.5"
                    >
                      <img
                        src={asset.dataUrl}
                        alt={asset.name}
                        className="w-12 h-12 rounded-lg object-cover shrink-0 border border-white/10"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="text-[11px] font-bold text-white truncate">
                          {asset.name}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <button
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
                            className="px-2 py-0.5 rounded bg-[#1E222B] hover:bg-[#E60066] text-[10px] font-bold text-white cursor-pointer"
                          >
                            كخلفية
                          </button>
                          <button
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
                            className="px-2 py-0.5 rounded bg-[#1E222B] hover:bg-[#D4AF37] hover:text-[#101318] text-[10px] font-bold text-white cursor-pointer"
                          >
                            كشخصية
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateProject((p) => ({
                                ...p,
                                footer: {
                                  ...p.footer,
                                  customLogoUrl: asset.dataUrl,
                                },
                              }))
                            }
                            className="px-2 py-0.5 rounded bg-[#1E222B] hover:bg-white/15 text-[10px] font-bold text-[#CCCAC5] hover:text-white cursor-pointer"
                          >
                            كشعار
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
