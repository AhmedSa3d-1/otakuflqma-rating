import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Copy,
  Download,
  Expand,
  Grid,
  Maximize2,
  Minimize2,
  Redo2,
  RotateCcw,
  Save,
  Undo2,
  X,
} from 'lucide-react';
import { VISUAL_STYLES } from '../data/presets';
import type {
  AspectRatioPreset,
  DesignProject,
  LayerKey,
  TemplateCategory,
  UploadedAssetRecord,
  VisualStyleId,
} from '../types/studio';
import { exportArtboardToImage } from '../utils/exportCanvas';
import {
  computePreviewScale,
  DIMENSION_PRESETS,
  getDimensionsForPreset,
} from '../utils/studioLogic';
import { ConfirmDialog } from './ConfirmDialog';
import {
  LeftContentPanel,
  type LeftPanelTab,
} from './editor/LeftContentPanel';
import {
  RightStylePanel,
  type RightPanelTab,
} from './editor/RightStylePanel';
import { InfographicArtboard } from './InfographicArtboard';

interface EditorViewProps {
  project: DesignProject;
  savedAssets?: UploadedAssetRecord[];
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onUpdateProject: (updater: (prev: DesignProject) => DesignProject) => void;
  onSwitchCategory: (category: TemplateCategory) => void;
  onSaveProject: () => void;
  onSaveAsTemplate: () => void;
  onDuplicateProject: () => void;
  onResetProject: () => void;
  onExportCompleted: (format: 'png' | 'jpg') => void;
  onSaveUploadedAsset?: (
    asset: Omit<UploadedAssetRecord, 'id' | 'createdAt'>
  ) => void;
}

type MobileEditorTab = 'preview' | 'left' | 'right';

export const EditorView: React.FC<EditorViewProps> = ({
  project,
  savedAssets = [],
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onUpdateProject,
  onSwitchCategory,
  onSaveProject,
  onSaveAsTemplate,
  onDuplicateProject,
  onResetProject,
  onExportCompleted,
  onSaveUploadedAsset,
}) => {
  const artboardRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [stageSize, setStageSize] = useState({ width: 640, height: 720 });
  const [zoomMultiplier, setZoomMultiplier] = useState(1);
  const [selectedLayer, setSelectedLayer] = useState<LayerKey | null>(null);
  const [leftTab, setLeftTab] = useState<LeftPanelTab>('content');
  const [rightTab, setRightTab] = useState<RightPanelTab>('layers');
  const [mobileTab, setMobileTab] = useState<MobileEditorTab>('preview');
  const [showGuides, setShowGuides] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [exporting, setExporting] = useState<'png' | 'jpg' | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };
    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isFullscreen, mobileTab]);

  // Keyboard shortcuts: Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl/Cmd+S, Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        onSaveProject();
        setStatusMessage('تم حفظ المشروع بنجاح.');
        setTimeout(() => setStatusMessage(''), 2200);
        return;
      }
      if (!isInput && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          onRedo();
        } else {
          onUndo();
        }
        return;
      }
      if (!isInput && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        onRedo();
        return;
      }
      if (e.key === 'Escape' && previewModalOpen) {
        setPreviewModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onUndo, onRedo, onSaveProject, previewModalOpen]);

  const baseScale = computePreviewScale(
    project.width,
    project.height,
    stageSize.width,
    stageSize.height,
    40
  );
  const effectiveScale = Number((baseScale * zoomMultiplier).toFixed(4));

  const handleSelectLayer = (layer: LayerKey) => {
    setSelectedLayer(layer);
    if (layer === 'header') {
      setLeftTab('typography');
    } else if (layer === 'background' || layer === 'character') {
      setLeftTab('images');
    } else if (layer === 'entries') {
      setLeftTab('content');
      setRightTab('layers');
    } else if (layer === 'footer') {
      setRightTab('rating');
    }
  };

  const handleApplyVisualStyle = (styleId: VisualStyleId) => {
    const s = VISUAL_STYLES[styleId];
    const isLight = styleId === 'premium_white_gold';
    onUpdateProject((prev) => ({
      ...prev,
      styleId,
      backgroundColor: s.backgroundColor,
      surfaceColor: s.surfaceColor,
      accentColor: s.accentColor,
      goldColor: s.goldColor,
      backgroundImage: {
        ...prev.backgroundImage,
        opacity: isLight ? 14 : Math.max(40, prev.backgroundImage.opacity),
        overlayOpacity: isLight ? 20 : Math.max(55, prev.backgroundImage.overlayOpacity),
        gradientOverlay: s.gradientOverlay,
      },
      typography: {
        ...prev.typography,
        titleColor: s.titleColor,
        subtitleColor: s.subtitleColor,
        shadowStrength: isLight ? 0 : 10,
      },
      cardStyle: {
        ...prev.cardStyle,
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
        ...prev.ratingStyle,
        ratingColor: s.ratingColor,
        rankBadgeBg: s.rankBadgeBg,
        rankBadgeText: s.rankBadgeText,
      },
    }));
  };

  const handleChangeDimensionPreset = (preset: AspectRatioPreset) => {
    const dims = getDimensionsForPreset(preset, project.width, project.height);
    onUpdateProject((p) => ({
      ...p,
      aspectRatio: preset,
      width: dims.width,
      height: dims.height,
    }));
  };

  const handleExport = async (format: 'png' | 'jpg') => {
    if (!artboardRef.current) return;
    setExporting(format);
    setStatusMessage('');
    try {
      const prevLayer = selectedLayer;
      setSelectedLayer(null);
      await new Promise((r) => setTimeout(r, 40));

      await exportArtboardToImage({
        element: artboardRef.current,
        format,
        width: project.width,
        height: project.height,
        fileName: project.name || 'otakuflqma-infographic',
        transparentBg: project.transparentBg,
        backgroundColor: project.backgroundColor,
        jpgQuality: project.jpgQuality ?? 95,
      });

      setSelectedLayer(prevLayer);
      onExportCompleted(format);
      setStatusMessage(
        `تم تصدير الصورة بصيغة ${format.toUpperCase()} (${project.width}×${project.height}).`
      );
      setTimeout(() => setStatusMessage(''), 3000);
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'تعذر تصدير الصورة.'
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <div
      className={`flex flex-col bg-[#101318] ${
        isFullscreen ? 'fixed inset-0 z-40' : 'h-[calc(100vh-4rem)]'
      }`}
    >
      {/* Top Studio Toolbar */}
      <div className="bg-[#181B22] border-b border-white/8 px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        {/* Project Name + History */}
        <div className="flex items-center gap-2 min-w-0">
          <input
            type="text"
            aria-label="اسم المشروع"
            value={project.name}
            onChange={(e) =>
              onUpdateProject((p) => ({ ...p, name: e.target.value }))
            }
            className="w-40 sm:w-56 rounded-lg bg-[#101318] border border-white/10 px-2.5 py-1.5 text-xs font-bold text-white focus:outline-none focus:border-[#E60066] truncate"
          />

          <div className="flex items-center gap-1 border-r border-white/10 pr-2">
            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="تراجع (Ctrl+Z)"
              aria-label="تراجع"
              className="p-1.5 rounded-lg bg-[#101318] text-[#CCCAC5] hover:text-white disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={onRedo}
              title="إعادة (Ctrl+Shift+Z)"
              aria-label="إعادة"
              className="p-1.5 rounded-lg bg-[#101318] text-[#CCCAC5] hover:text-white disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Dimensions & Transparent Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="مقاس اللوحة"
            value={project.aspectRatio}
            onChange={(e) =>
              handleChangeDimensionPreset(e.target.value as AspectRatioPreset)
            }
            className="rounded-lg bg-[#101318] border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-white"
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
            <option value="custom">مقاس مخصص</option>
          </select>

          {project.aspectRatio === 'custom' && (
            <div className="flex items-center gap-1">
              <input
                type="number"
                min={320}
                max={3840}
                aria-label="العرض المخصص"
                value={project.width}
                onChange={(e) => {
                  const w = getDimensionsForPreset(
                    'custom',
                    Number(e.target.value),
                    project.height
                  ).width;
                  onUpdateProject((p) => ({ ...p, width: w }));
                }}
                className="w-16 rounded bg-[#101318] border border-white/10 px-2 py-1 text-xs text-white tabular-nums"
              />
              <span className="text-xs text-[#CCCAC5]">×</span>
              <input
                type="number"
                min={320}
                max={3840}
                aria-label="الارتفاع المخصص"
                value={project.height}
                onChange={(e) => {
                  const h = getDimensionsForPreset(
                    'custom',
                    project.width,
                    Number(e.target.value)
                  ).height;
                  onUpdateProject((p) => ({ ...p, height: h }));
                }}
                className="w-16 rounded bg-[#101318] border border-white/10 px-2 py-1 text-xs text-white tabular-nums"
              />
            </div>
          )}

          <label className="hidden xl:inline-flex items-center gap-1.5 text-xs text-[#CCCAC5] cursor-pointer px-2">
            <input
              type="checkbox"
              checked={project.transparentBg}
              onChange={(e) =>
                onUpdateProject((p) => ({
                  ...p,
                  transparentBg: e.target.checked,
                }))
              }
              className="accent-[#E60066]"
            />
            <span>خلفية شفافة PNG</span>
          </label>
        </div>

        {/* Actions & Export */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowGuides((v) => !v)}
            title="إظهار خطوط الأمان"
            aria-label="إظهار خطوط الأمان"
            className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
              showGuides
                ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37]'
                : 'bg-[#101318] border-white/10 text-[#CCCAC5] hover:text-white'
            }`}
          >
            <Grid className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setPreviewModalOpen(true)}
            title="وضع المعاينة"
            aria-label="وضع المعاينة الكاملة"
            className="p-1.5 rounded-lg bg-[#101318] border border-white/10 text-[#CCCAC5] hover:text-white cursor-pointer"
          >
            <Expand className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            title={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
            aria-label="تبديل ملء الشاشة"
            className="hidden sm:inline-flex p-1.5 rounded-lg bg-[#101318] border border-white/10 text-[#CCCAC5] hover:text-white cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onSaveProject();
              setStatusMessage('تم حفظ المشروع محلياً.');
              setTimeout(() => setStatusMessage(''), 2000);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1E222B] hover:bg-white/10 border border-white/10 text-xs font-semibold text-white cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>حفظ</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSaveAsTemplate();
              setStatusMessage('تم حفظ التصميم كقالب مخصص.');
              setTimeout(() => setStatusMessage(''), 2200);
            }}
            title="حفظ كقالب"
            aria-label="حفظ كقالب"
            className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1E222B] hover:bg-white/10 border border-white/10 text-xs font-semibold text-[#CCCAC5] hover:text-white cursor-pointer"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>كقالب</span>
          </button>

          <button
            type="button"
            onClick={onDuplicateProject}
            title="تكرار التصميم"
            aria-label="تكرار التصميم"
            className="hidden md:inline-flex p-1.5 rounded-lg bg-[#1E222B] hover:bg-white/10 border border-white/10 text-[#CCCAC5] hover:text-white cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            title="إعادة تعيين التصميم"
            aria-label="إعادة تعيين التصميم"
            className="p-1.5 rounded-lg bg-[#1E222B] hover:bg-[#E60066]/20 border border-white/10 text-[#CCCAC5] hover:text-[#FF1A75] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <div className="hidden xl:flex items-center gap-1.5 px-2 text-[11px] text-[#CCCAC5]">
            <label htmlFor="jpg-quality-select">جودة JPG:</label>
            <select
              id="jpg-quality-select"
              value={project.jpgQuality ?? 95}
              onChange={(e) =>
                onUpdateProject((p) => ({
                  ...p,
                  jpgQuality: Number(e.target.value),
                }))
              }
              className="rounded bg-[#101318] border border-white/10 px-1.5 py-1 text-[11px] text-white tabular-nums"
            >
              <option value={100}>100%</option>
              <option value={95}>95%</option>
              <option value={85}>85%</option>
              <option value={75}>75%</option>
            </select>
          </div>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleExport('png')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E60066] hover:bg-[#FF1A75] text-xs font-bold text-white cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting === 'png' ? 'جاري التصدير...' : 'PNG'}</span>
          </button>

          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => handleExport('jpg')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#e4c14e] text-xs font-extrabold text-[#101318] cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exporting === 'jpg' ? 'جاري التصدير...' : 'JPG'}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner if any */}
      {statusMessage && (
        <div
          role="status"
          className="bg-[#1E222B] border-b border-[#D4AF37]/30 px-4 py-1.5 text-xs font-semibold text-[#D4AF37] text-center shrink-0"
        >
          {statusMessage}
        </div>
      )}

      {/* Mobile Compact Switcher */}
      <div className="lg:hidden grid grid-cols-3 bg-[#181B22] border-b border-white/8 p-1.5 gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={`py-2 rounded-lg text-xs font-bold ${
            mobileTab === 'preview'
              ? 'bg-[#E60066] text-white'
              : 'text-[#CCCAC5]'
          }`}
        >
          المعاينة المباشرة
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('left')}
          className={`py-2 rounded-lg text-xs font-bold ${
            mobileTab === 'left' ? 'bg-[#E60066] text-white' : 'text-[#CCCAC5]'
          }`}
        >
          المحتوى والصور
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('right')}
          className={`py-2 rounded-lg text-xs font-bold ${
            mobileTab === 'right' ? 'bg-[#E60066] text-white' : 'text-[#CCCAC5]'
          }`}
        >
          الطبقات والأنماط
        </button>
      </div>

      {/* 3-Panel Studio Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[330px_1fr_330px]">
        {/* Start Panel (Right in RTL): Content, Text & Images */}
        <div
          className={`min-h-0 ${
            mobileTab === 'left' ? 'block' : 'hidden lg:block'
          }`}
        >
          <LeftContentPanel
            project={project}
            activeTab={leftTab}
            savedAssets={savedAssets}
            onChangeTab={setLeftTab}
            onUpdateProject={onUpdateProject}
            onSwitchCategory={onSwitchCategory}
            onApplyVisualStyle={handleApplyVisualStyle}
            onSaveUploadedAsset={onSaveUploadedAsset}
          />
        </div>

        {/* Center Live Artboard Preview */}
        <section
          ref={stageRef}
          aria-label="منطقة المعاينة المباشرة"
          className={`relative min-h-0 bg-[#0C0E12] overflow-auto flex flex-col items-center justify-center p-4 ${
            mobileTab === 'preview' ? 'flex' : 'hidden lg:flex'
          }`}
          onClick={() => setSelectedLayer(null)}
        >
          {/* Scaled Canvas Frame */}
          <div
            data-testid="artboard-stage-frame"
            style={{
              width: Math.round(project.width * effectiveScale),
              height: Math.round(project.height * effectiveScale),
              position: 'relative',
              boxShadow: '0 24px 70px rgba(0, 0, 0, 0.72)',
              border: '1px solid rgba(255,255,255,0.1)',
              backgroundColor: project.transparentBg ? undefined : '#101318',
              backgroundImage: project.transparentBg
                ? 'linear-gradient(45deg, #1b1f27 25%, transparent 25%), linear-gradient(-45deg, #1b1f27 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1b1f27 75%), linear-gradient(-45deg, transparent 75%, #1b1f27 75%)'
                : undefined,
              backgroundSize: '20px 20px',
              backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                width: project.width,
                height: project.height,
                transform: `scale(${effectiveScale})`,
                transformOrigin: 'top right',
                position: 'absolute',
                top: 0,
                right: 0,
              }}
            >
              <InfographicArtboard
                project={project}
                artboardRef={artboardRef}
                selectedLayer={selectedLayer}
                onSelectLayer={handleSelectLayer}
                interactive
                showGuides={showGuides}
              />
            </div>
          </div>

          {/* Bottom Stage Zoom & Dimensions Bar */}
          <div className="mt-4 flex items-center gap-3 rounded-xl bg-[#181B22]/90 border border-white/8 px-3.5 py-1.5 text-xs text-[#CCCAC5] tabular-nums">
            <span dir="ltr">
              {project.width} × {project.height} px
            </span>
            <span>·</span>
            <span>{Math.round(effectiveScale * 100)}%</span>
            <input
              type="range"
              min={0.6}
              max={1.5}
              step={0.05}
              aria-label="تكبير المعاينة"
              value={zoomMultiplier}
              onChange={(e) => setZoomMultiplier(Number(e.target.value))}
              className="w-20 accent-[#E60066]"
            />
            {zoomMultiplier !== 1 && (
              <button
                type="button"
                onClick={() => setZoomMultiplier(1)}
                className="text-[11px] font-bold text-[#FF1A75] cursor-pointer"
              >
                ملاءمة
              </button>
            )}
          </div>
        </section>

        {/* End Panel (Left in RTL): Layers, Card Styling, Rating, Footer & Local Library */}
        <div
          className={`min-h-0 ${
            mobileTab === 'right' ? 'block' : 'hidden lg:block'
          }`}
        >
          <RightStylePanel
            project={project}
            activeTab={rightTab}
            selectedLayer={selectedLayer}
            savedAssets={savedAssets}
            onSelectLayer={handleSelectLayer}
            onChangeTab={setRightTab}
            onUpdateProject={onUpdateProject}
            onSaveUploadedAsset={onSaveUploadedAsset}
          />
        </div>
      </div>

      {/* Full Preview Modal */}
      {previewModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="معاينة التصميم بالحجم الكامل"
        >
          <div className="w-full max-w-4xl flex items-center justify-between mb-4">
            <div className="text-sm font-bold text-white">
              {project.name} · {project.width} × {project.height}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleExport('png')}
                className="px-3.5 py-1.5 rounded-lg bg-[#E60066] hover:bg-[#FF1A75] text-xs font-bold text-white cursor-pointer"
              >
                تنزيل PNG
              </button>
              <button
                type="button"
                onClick={() => handleExport('jpg')}
                className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] text-xs font-extrabold text-[#101318] cursor-pointer"
              >
                تنزيل JPG
              </button>
              <button
                type="button"
                onClick={() => setPreviewModalOpen(false)}
                aria-label="إغلاق المعاينة"
                className="p-2 rounded-lg bg-[#1E222B] text-white hover:bg-white/15 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 w-full flex items-center justify-center overflow-auto">
            {(() => {
              const modalScale = computePreviewScale(
                project.width,
                project.height,
                Math.min(window.innerWidth - 48, 960),
                window.innerHeight - 140,
                16
              );
              return (
                <div
                  style={{
                    width: Math.round(project.width * modalScale),
                    height: Math.round(project.height * modalScale),
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: project.width,
                      height: project.height,
                      transform: `scale(${modalScale})`,
                      transformOrigin: 'top right',
                    }}
                  >
                    <InfographicArtboard project={project} />
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Confirmation for Reset */}
      <ConfirmDialog
        open={confirmResetOpen}
        title="إعادة تعيين التصميم"
        message="هل أنت متأكد من رغبتك في إعادة التصميم الحالي إلى الإعدادات الافتراضية؟ يمكنك التراجع لاحقاً باستخدام زر التراجع."
        confirmLabel="نعم، إعادة التعيين"
        onConfirm={() => {
          onResetProject();
          setConfirmResetOpen(false);
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
};
