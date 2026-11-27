import React from 'react';
import { Menu, Plus, Sparkles, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export type AppSection =
  | 'dashboard'
  | 'create'
  | 'search'
  | 'episodes'
  | 'rankings'
  | 'gallery'
  | 'projects'
  | 'sources'
  | 'settings'
  | 'editor';

interface TopNavbarProps {
  activeSection: AppSection;
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  onNavigate: (section: AppSection) => void;
  onCreateNew: () => void;
  onOpenDataModal: () => void;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  activeSection,
  mobileMenuOpen,
  onToggleMobileMenu,
  onNavigate,
  onCreateNew,
  onOpenDataModal,
}) => {
  const linkClass = (active: boolean) =>
    `whitespace-nowrap shrink-0 text-sm font-semibold transition-colors pb-1 border-b-2 cursor-pointer ${
      active
        ? 'text-white border-[#E60066]'
        : 'text-[#CCCAC5] border-transparent hover:text-white hover:border-white/25'
    }`;

  return (
    <header className="sticky top-0 z-30 bg-[#101318]/95 backdrop-blur-md border-b border-white/8">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Mobile Menu Toggle + Brand Lockup */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleMobileMenu}
            aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح قائمة الأقسام'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden p-2 rounded-lg bg-[#181B22] border border-white/10 text-white hover:bg-[#1E222B] cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E60066] rounded-lg cursor-pointer"
            aria-label="العودة إلى الرئيسية — OtakuFlQma"
          >
            <BrandLogo size="md" showArabic={false} />
          </button>
        </div>

        {/* Zone 2: Concise single-line desktop links */}
        <nav
          aria-label="التنقل السريع"
          className="hidden md:flex items-center gap-6"
        >
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className={linkClass(activeSection === 'dashboard')}
          >
            الرئيسية
          </button>
          <button
            type="button"
            onClick={() => onNavigate('search')}
            className={linkClass(activeSection === 'search')}
          >
            البحث عن أنمي
          </button>
          <button
            type="button"
            onClick={() => onNavigate('rankings')}
            className={linkClass(activeSection === 'rankings')}
          >
            ترتيب الأنميات
          </button>
          <button
            type="button"
            onClick={() => onNavigate('gallery')}
            className={linkClass(activeSection === 'gallery')}
          >
            القوالب
          </button>
          <button
            type="button"
            onClick={() => onNavigate('editor')}
            className={linkClass(activeSection === 'editor')}
          >
            استوديو التحرير
          </button>
        </nav>

        {/* Zone 3: Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenDataModal}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#181B22] hover:bg-[#1E222B] border border-white/10 text-xs font-semibold text-[#CCCAC5] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>JSON</span>
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E60066] hover:bg-[#FF1A75] text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء تصميم</span>
          </button>
        </div>
      </div>
    </header>
  );
};
