import React from 'react';
import { Save } from 'lucide-react';
import type { ProviderId } from '../types/anime';
import type {
  AppSettings,
  ArabicFontFamily,
  AspectRatioPreset,
} from '../types/studio';
import { DIMENSION_PRESETS, PROVIDER_LABELS } from '../utils/studioLogic';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
}) => {
  const [savedNotice, setSavedNotice] = React.useState(false);

  const patch = (partial: Partial<AppSettings>) => {
    onUpdateSettings({ ...settings, ...partial });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <main className="flex-1 max-w-[960px] w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
      <section className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white">
            إعدادات الاستوديو الافتراضية
          </h1>
          <p className="text-sm text-[#CCCAC5] mt-1">
            تُحفظ التفضيلات محلياً في متصفحك وتُطبق تلقائياً عند إنشاء أي تصميم جديد.
          </p>
        </div>
        {savedNotice && (
          <div
            role="status"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs font-bold text-emerald-300"
          >
            <Save className="w-3.5 h-3.5" />
            <span>تم الحفظ</span>
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-[#181B22] border border-white/8 p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-semibold text-[#CCCAC5] mb-1.5">
              مصدر التقييم الافتراضي
            </label>
            <select
              value={settings.defaultProvider}
              onChange={(e) =>
                patch({ defaultProvider: e.target.value as ProviderId })
              }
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
              مقاس اللوحة الافتراضي
            </label>
            <select
              value={settings.defaultAspectRatio}
              onChange={(e) =>
                patch({
                  defaultAspectRatio: e.target.value as AspectRatioPreset,
                })
              }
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
              الخط العربي الافتراضي
            </label>
            <select
              value={settings.defaultFontFamily}
              onChange={(e) =>
                patch({
                  defaultFontFamily: e.target.value as ArabicFontFamily,
                })
              }
              className="w-full rounded-xl bg-[#101318] border border-white/12 px-3 py-2.5 text-xs font-semibold text-white"
            >
              <option value="Cairo">Cairo — القاهرة</option>
              <option value="Tajawal">Tajawal — تجول</option>
              <option value="IBM Plex Sans Arabic">IBM Plex Sans Arabic</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#CCCAC5] mb-1.5">
              جودة تصدير JPG الافتراضية ({settings.defaultJpgQuality}%)
            </label>
            <input
              type="range"
              min={60}
              max={100}
              step={5}
              value={settings.defaultJpgQuality}
              onChange={(e) =>
                patch({ defaultJpgQuality: Number(e.target.value) })
              }
              className="w-full accent-[#E60066] mt-2"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-white/8 grid grid-cols-1 sm:grid-cols-2 gap-5 items-center">
          <div>
            <label className="block text-xs font-semibold text-[#CCCAC5] mb-1.5">
              معرّف التذييل الافتراضي
            </label>
            <input
              type="text"
              dir="ltr"
              value={settings.defaultFooterHandle}
              onChange={(e) => patch({ defaultFooterHandle: e.target.value })}
              className="w-full rounded-xl bg-[#101318] border border-white/12 px-3 py-2 text-xs text-white"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs font-semibold text-white cursor-pointer pt-4">
            <input
              type="checkbox"
              checked={settings.defaultFooterEnabled}
              onChange={(e) =>
                patch({ defaultFooterEnabled: e.target.checked })
              }
              className="accent-[#E60066]"
            />
            <span>تفعيل توقيع OtakuFlQma في أسفل التصاميم تلقائياً</span>
          </label>
        </div>
      </section>
    </main>
  );
};
