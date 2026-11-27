import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showArabic?: boolean;
  customLogoUrl?: string;
}

export const GoldCrownIcon: React.FC<{
  className?: string;
  size?: number;
  style?: React.CSSProperties;
}> = ({ className = 'w-5 h-5', size, style }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    style={style}
    aria-hidden="true"
  >
    <path
      d="M2.5 18.5L4.2 7.5L8.8 11.4L12 4.5L15.2 11.4L19.8 7.5L21.5 18.5H2.5Z"
      fill="#D4AF37"
      stroke="#F5D76E"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
    <rect x="3" y="19.5" width="18" height="2.2" rx="1.1" fill="#D4AF37" />
    <circle cx="12" cy="3.5" r="1.3" fill="#D4AF37" />
    <circle cx="4" cy="6.5" r="1.1" fill="#D4AF37" />
    <circle cx="20" cy="6.5" r="1.1" fill="#D4AF37" />
  </svg>
);

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showArabic = true,
  customLogoUrl,
}) => {
  const crownDims =
    size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-7 h-7' : 'w-5 h-5';
  const titleSize =
    size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-base';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      {customLogoUrl ? (
        <img
          src={customLogoUrl}
          alt="OtakuFlQma Logo"
          referrerPolicy="no-referrer"
          className={`${
            size === 'sm' ? 'w-6 h-6' : size === 'lg' ? 'w-9 h-9' : 'w-7 h-7'
          } rounded object-contain shrink-0`}
        />
      ) : (
        <span className="inline-flex items-center justify-center rounded-lg bg-[#1E222B] border border-[#D4AF37]/35 p-1.5 shrink-0">
          <GoldCrownIcon className={crownDims} />
        </span>
      )}
      <span className="inline-flex items-baseline gap-2">
        <span
          className={`font-outfit font-extrabold tracking-tight text-white ${titleSize}`}
          dir="ltr"
        >
          Otaku<span className="text-[#E60066]">FlQma</span>
        </span>
        {showArabic && (
          <span className="hidden sm:inline text-xs font-semibold text-[#CCCAC5]">
            أوتاكو في القمة
          </span>
        )}
      </span>
    </span>
  );
};
