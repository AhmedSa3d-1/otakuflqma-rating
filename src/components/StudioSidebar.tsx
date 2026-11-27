import React from 'react';
import {
  Award,
  Database,
  Film,
  FolderKanban,
  Home,
  LayoutGrid,
  Paintbrush,
  PlusSquare,
  Search,
  Settings,
} from 'lucide-react';
import type { AppSection } from './TopNavbar';

interface StudioSidebarProps {
  activeSection: AppSection;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (section: AppSection) => void;
}

const NAV_ITEMS: Array<{
  id: AppSection;
  labelAr: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', labelAr: 'الرئيسية', icon: Home },
  { id: 'create', labelAr: 'إنشاء تصميم', icon: PlusSquare },
  { id: 'search', labelAr: 'البحث عن أنمي', icon: Search },
  { id: 'episodes', labelAr: 'تقييمات الحلقات', icon: Film },
  { id: 'rankings', labelAr: 'ترتيب الأنميات', icon: Award },
  { id: 'gallery', labelAr: 'القوالب', icon: LayoutGrid },
  { id: 'projects', labelAr: 'مشاريعي', icon: FolderKanban },
  { id: 'sources', labelAr: 'إدارة مصادر البيانات', icon: Database },
  { id: 'settings', labelAr: 'الإعدادات', icon: Settings },
];

export const StudioSidebar: React.FC<StudioSidebarProps> = ({
  activeSection,
  mobileOpen,
  onCloseMobile,
  onNavigate,
}) => {
  const handleSelect = (id: AppSection) => {
    onNavigate(id);
    onCloseMobile();
  };

  const renderLinks = () => (
    <nav aria-label="الأقسام الرئيسية للاستوديو" className="p-3 space-y-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelect(item.id)}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer text-right ${
              active
                ? 'bg-[#E60066] text-white'
                : 'text-[#CCCAC5] hover:text-white hover:bg-[#1E222B]'
            }`}
          >
            <Icon
              className={`w-4 h-4 shrink-0 ${
                active ? 'text-white' : 'text-[#D4AF37]'
              }`}
            />
            <span className="truncate">{item.labelAr}</span>
          </button>
        );
      })}

      <div className="pt-3 mt-3 border-t border-white/8">
        <button
          type="button"
          onClick={() => handleSelect('editor')}
          className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer text-right ${
            activeSection === 'editor'
              ? 'bg-[#D4AF37] text-[#101318]'
              : 'bg-[#1E222B] text-white hover:bg-white/10 border border-white/8'
          }`}
        >
          <Paintbrush className="w-4 h-4 shrink-0" />
          <span className="truncate">استوديو التحرير المباشر</span>
        </button>
      </div>
    </nav>
  );

  return (
    <>
      {/* Desktop persistent sidebar (hidden in full-width Editor mode) */}
      {activeSection !== 'editor' && (
        <aside className="hidden lg:flex flex-col w-64 shrink-0 bg-[#181B22] border-l border-white/8 min-h-[calc(100vh-4rem)]">
          <div className="px-4 pt-5 pb-2 text-[11px] font-bold text-[#CCCAC5]/70">
            من القمة ننقل لك عالم الأنمي بكل تفاصيله!
          </div>
          {renderLinks()}
        </aside>
      )}

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="قائمة التنقل"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 w-72 max-w-[85vw] bg-[#181B22] border-l border-white/10 h-full overflow-y-auto pt-4">
            <div className="px-4 pb-3 border-b border-white/8 text-xs font-bold text-[#D4AF37]">
              OtakuFlQma Rating Studio
            </div>
            {renderLinks()}
          </aside>
        </div>
      )}
    </>
  );
};
