import React, { useRef, useState } from 'react';
import {
  Copy,
  Download,
  FolderOpen,
  Image as ImageIcon,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  DesignProject,
  ExportRecord,
  UploadedAssetRecord,
} from '../types/studio';
import { downloadDataUrl } from '../utils/exportCanvas';
import {
  createFullBackupBundle,
  restoreFullBackupBundle,
} from '../utils/indexedDbStorage';
import { getCategoryLabelAr } from '../utils/studioLogic';
import { ConfirmDialog } from './ConfirmDialog';
import { InfographicArtboard } from './InfographicArtboard';

interface MyProjectsViewProps {
  savedProjects: DesignProject[];
  savedTemplates: DesignProject[];
  savedAssets: UploadedAssetRecord[];
  exportHistory: ExportRecord[];
  onOpenProject: (project: DesignProject) => void;
  onDuplicateProject: (project: DesignProject) => void;
  onDeleteProject: (project: DesignProject) => void;
  onUseTemplate: (tpl: DesignProject) => void;
  onDeleteTemplate: (tpl: DesignProject) => void;
  onSaveAsset?: (
    asset: Omit<UploadedAssetRecord, 'id' | 'createdAt'>
  ) => Promise<void> | void;
  onDeleteAsset: (assetId: string) => void;
  onRefreshAllStores: () => Promise<void>;
  onClearCaches: () => Promise<void>;
}

const ASSET_KIND_LABELS: Record<UploadedAssetRecord['kind'], string> = {
  background: 'خلفيات',
  character: 'شخصيات',
  episode: 'حلقات',
  poster: 'بوسترات',
  logo: 'شعارات',
};

export const MyProjectsView: React.FC<MyProjectsViewProps> = ({
  savedProjects,
  savedTemplates,
  savedAssets,
  exportHistory,
  onOpenProject,
  onDuplicateProject,
  onDeleteProject,
  onUseTemplate,
  onDeleteTemplate,
  onSaveAsset,
  onDeleteAsset,
  onRefreshAllStores,
  onClearCaches,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [assetFilter, setAssetFilter] = useState<
    'all' | UploadedAssetRecord['kind']
  >('all');
  const [uploadAssetKind, setUploadAssetKind] =
    useState<UploadedAssetRecord['kind']>('episode');

  const handleExportFullBackup = async () => {
    const bundle = await createFullBackupBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `otakuflqma-studio-backup-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusMsg('تم تصدير النسخة الاحتياطية الكاملة بنجاح.');
  };

  const handleRestoreBackupFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await restoreFullBackupBundle(parsed);
      if (!res.ok) {
        setStatusMsg(res.error);
        return;
      }
      await onRefreshAllStores();
      setStatusMsg(
        `تمت استعادة ${res.counts.projects} مشروع و ${res.counts.anime} سجل أنمي بنجاح.`
      );
    } catch {
      setStatusMsg('تعذر قراءة ملف النسخة الاحتياطية JSON.');
    }
  };

  return (
    <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-8 space-y-8">
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            مشاريعي وإدارة التخزين المحلي
          </h1>
          <p className="text-sm text-[#CCCAC5] mt-1">
            جميع المشاريع والقوالب والصور المرفوعة محفوظة محلياً في IndexedDB مع دعم النسخ الاحتياطي الكامل.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportFullBackup}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF37] text-xs font-extrabold text-[#101318] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>نسخ احتياطي كامل (JSON)</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#181B22] hover:bg-[#1E222B] border border-white/10 text-xs font-bold text-white cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>استعادة نسخة</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleRestoreBackupFile(e.target.files?.[0])}
            className="sr-only"
          />

          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#181B22] hover:bg-[#E60066]/20 border border-white/10 text-xs font-bold text-[#FF1A75] cursor-pointer"
          >
            مسح ذاكرة الأنمي المؤقتة
          </button>
        </div>
      </section>

      {statusMsg && (
        <div
          role="status"
          className="rounded-xl bg-[#1E222B] border border-[#D4AF37]/35 px-4 py-2.5 text-xs font-semibold text-[#D4AF37]"
        >
          {statusMsg}
        </div>
      )}

      {/* Projects Grid */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-white">
          التصاميم المحفوظة ({savedProjects.length})
        </h2>

        {savedProjects.length === 0 ? (
          <div className="rounded-2xl bg-[#181B22] border border-white/8 p-8 text-center text-xs text-[#CCCAC5] space-y-2">
            <FolderOpen className="w-7 h-7 mx-auto opacity-60" />
            <div>لا توجد مشاريع محفوظة في قاعدة البيانات المحلية بعد.</div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {savedProjects.map((project) => {
              const scale = Math.min(280 / project.width, 210 / project.height);
              return (
                <article
                  key={project.id}
                  className="rounded-2xl bg-[#181B22] border border-white/8 overflow-hidden flex flex-col justify-between"
                >
                  <div className="h-52 bg-[#101318] flex items-center justify-center overflow-hidden border-b border-white/6">
                    <div
                      style={{
                        width: project.width,
                        height: project.height,
                        transform: `scale(${scale})`,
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
                      <div className="text-xs text-[#CCCAC5] mt-1 tabular-nums">
                        {getCategoryLabelAr(project.category)} · {project.width}×
                        {project.height} · {project.entries.length} عنصر
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-white/6">
                      <button
                        type="button"
                        onClick={() => onOpenProject(project)}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-[#E60066] hover:bg-[#FF1A75] text-xs font-bold text-white cursor-pointer"
                      >
                        فتح في المحرر
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateProject(project)}
                        aria-label={`تكرار ${project.name}`}
                        className="p-2 rounded-lg bg-[#101318] hover:bg-white/10 text-[#CCCAC5] hover:text-white cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(project)}
                        aria-label={`حذف ${project.name}`}
                        className="p-2 rounded-lg bg-[#101318] hover:bg-[#E60066]/20 text-[#CCCAC5] hover:text-[#FF1A75] cursor-pointer"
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

      {/* Uploaded Assets Library */}
      <section className="rounded-2xl bg-[#181B22] border border-white/8 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-[#D4AF37]" />
            <span>مكتبة الصور المحلية المحفوظة ({savedAssets.length})</span>
          </h2>

          {onSaveAsset && (
            <div className="flex items-center gap-2">
              <select
                value={uploadAssetKind}
                onChange={(e) =>
                  setUploadAssetKind(
                    e.target.value as UploadedAssetRecord['kind']
                  )
                }
                aria-label="تصنيف الصورة الجديدة"
                className="rounded-lg bg-[#101318] border border-white/12 px-2.5 py-1.5 text-xs text-white"
              >
                <option value="episode">صورة حلقة</option>
                <option value="character">شخصية</option>
                <option value="poster">بوستر</option>
                <option value="background">خلفية</option>
                <option value="logo">شعار</option>
              </select>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E60066] hover:bg-[#FF1A75] text-xs font-bold text-white cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>رفع صورة للمكتبة</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = async () => {
                      if (typeof reader.result === 'string') {
                        await onSaveAsset({
                          name: file.name,
                          mimeType: file.type || 'image/png',
                          dataUrl: reader.result,
                          kind: uploadAssetKind,
                        });
                        setStatusMsg(
                          `تم حفظ "${file.name}" في مكتبة الصور المحلية.`
                        );
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                  className="sr-only"
                />
              </label>
            </div>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5 text-xs">
          {(
            ['all', 'background', 'character', 'episode', 'poster', 'logo'] as const
          ).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setAssetFilter(k)}
              className={`px-3 py-1 rounded-lg border font-semibold cursor-pointer ${
                assetFilter === k
                  ? 'bg-[#E60066] border-[#E60066] text-white'
                  : 'bg-[#101318] border-white/10 text-[#CCCAC5] hover:text-white'
              }`}
            >
              {k === 'all' ? 'الكل' : ASSET_KIND_LABELS[k]}
            </button>
          ))}
        </div>

        {(() => {
          const visibleAssets =
            assetFilter === 'all'
              ? savedAssets
              : savedAssets.filter((a) => a.kind === assetFilter);
          if (visibleAssets.length === 0) {
            return (
              <p className="text-xs text-[#CCCAC5]">
                {savedAssets.length === 0
                  ? 'أي صورة حلقة أو شخصية أو بوستر أو شعار ترفعه يُحفظ تلقائياً هنا في IndexedDB للعمل حتى دون إنترنت.'
                  : 'لا توجد صور محفوظة تحت هذا التصنيف.'}
              </p>
            );
          }
          return (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {visibleAssets.map((asset) => (
                <div
                  key={asset.id}
                  className="rounded-xl bg-[#101318] border border-white/10 overflow-hidden flex flex-col"
                >
                  <img
                    src={asset.dataUrl}
                    alt={asset.name}
                    className="h-24 w-full object-cover"
                  />
                  <div className="p-2 flex items-center justify-between gap-1 text-[11px]">
                    <div className="min-w-0">
                      <div className="text-white truncate">{asset.name}</div>
                      <div className="text-[10px] text-[#D4AF37]">
                        {ASSET_KIND_LABELS[asset.kind] ?? asset.kind}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => downloadDataUrl(asset.dataUrl, asset.name)}
                        aria-label={`تنزيل ${asset.name}`}
                        className="p-1 text-[#D4AF37] hover:text-white cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAsset(asset.id)}
                        aria-label={`حذف ${asset.name}`}
                        className="p-1 text-[#CCCAC5] hover:text-[#FF1A75] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          );
        })()}
      </section>

      {/* Saved Templates & Export Log */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-[#181B22] border border-white/8 p-5 space-y-3">
          <h2 className="text-base font-bold text-white">
            القوالب المخصصة ({savedTemplates.length})
          </h2>
          {savedTemplates.length === 0 ? (
            <p className="text-xs text-[#CCCAC5]">لا توجد قوالب مخصصة محفوظة.</p>
          ) : (
            <div className="space-y-2">
              {savedTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#101318] border border-white/6 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {tpl.name}
                    </div>
                    <div className="text-[11px] text-[#CCCAC5]">
                      {getCategoryLabelAr(tpl.category)} · {tpl.width}×{tpl.height}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onUseTemplate(tpl)}
                      className="px-3 py-1.5 rounded-lg bg-[#E60066] text-[11px] font-bold text-white cursor-pointer"
                    >
                      استخدام
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTemplate(tpl)}
                      className="p-1.5 text-[#CCCAC5] hover:text-[#FF1A75] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-[#181B22] border border-white/8 p-5 space-y-3">
          <h2 className="text-base font-bold text-white">
            سجل التصديرات ({exportHistory.length})
          </h2>
          {exportHistory.length === 0 ? (
            <p className="text-xs text-[#CCCAC5]">لا توجد عمليات تصدير مسجلة.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {exportHistory.map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#101318] border border-white/6 px-3.5 py-2 text-xs"
                >
                  <span className="font-semibold text-white truncate">
                    {rec.projectName}
                  </span>
                  <span className="text-[#D4AF37] tabular-nums shrink-0">
                    {rec.format.toUpperCase()} · {rec.width}×{rec.height}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={confirmClearOpen}
        title="مسح ذاكرة الأنمي المؤقتة"
        message="سيتم مسح الأنميات المخزنة مؤقتاً وسجل البحث وسجل التصديرات، ولن يتم حذف مشاريعك أو قوالبك المحفوظة."
        confirmLabel="نعم، مسح المؤقت"
        onConfirm={async () => {
          await onClearCaches();
          setConfirmClearOpen(false);
          setStatusMsg('تم مسح الذاكرة المؤقتة وسجل البحث.');
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </main>
  );
};
