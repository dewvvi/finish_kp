import React from 'react';

export const BrandLogoMark: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => (
  <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
    {/* Tree Canopy */}
    <circle cx="32" cy="18" r="10.5" fill="#2E7D32" />
    <circle cx="22" cy="24" r="8.5" fill="#388E3C" />
    <circle cx="42" cy="24" r="8.5" fill="#388E3C" />
    <circle cx="17" cy="30" r="6.5" fill="#43A047" />
    <circle cx="47" cy="30" r="6.5" fill="#43A047" />
    <circle cx="27" cy="28" r="7.5" fill="#2E7D32" />
    <circle cx="37" cy="28" r="7.5" fill="#2E7D32" />
    {/* Leaf speckles */}
    <circle cx="29" cy="14" r="1.5" fill="#A5D6A7" />
    <circle cx="36" cy="17" r="1.5" fill="#A5D6A7" />
    <circle cx="21" cy="23" r="1.4" fill="#A5D6A7" />
    <circle cx="43" cy="23" r="1.4" fill="#A5D6A7" />
    {/* Trunk & Roots */}
    <path
      d="M30.5 29V49C30.5 51 28 53 24 54.5M33.5 29V49C33.5 51 36 53 40 54.5M32 37L24 31M32 35L40 30M32 49V55"
      stroke="#5C381E"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M26 55H38" stroke="#5C381E" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
);

export const BotanicalCornerAccents: React.FC = () => (
  <div className="pointer-events-none fixed inset-0 overflow-hidden z-0 no-print" aria-hidden="true">
    {/* Subtle bottom-left botanical twig */}
    <svg
      viewBox="0 0 260 220"
      fill="none"
      className="absolute bottom-0 left-[220px] w-64 h-56 opacity-[0.14] text-[#7D8B68]"
    >
      <path
        d="M12 150C78 145 148 148 218 136"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <ellipse cx="66" cy="134" rx="14" ry="8" transform="rotate(-22 66 134)" fill="currentColor" />
      <ellipse cx="110" cy="158" rx="13" ry="7" transform="rotate(18 110 158)" fill="currentColor" />
      <ellipse cx="146" cy="132" rx="14" ry="8" transform="rotate(-15 146 132)" fill="currentColor" />
      <ellipse cx="188" cy="150" rx="12" ry="7" transform="rotate(24 188 150)" fill="currentColor" />
      <ellipse cx="220" cy="134" rx="11" ry="6" transform="rotate(-12 220 134)" fill="currentColor" />
    </svg>

    {/* Subtle bottom-right botanical twig */}
    <svg
      viewBox="0 0 240 220"
      fill="none"
      className="absolute bottom-0 right-0 w-60 h-56 opacity-[0.14] text-[#8E9B78]"
    >
      <path
        d="M230 198C178 145 124 98 62 58"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <ellipse cx="184" cy="132" rx="15" ry="8" transform="rotate(-65 184 132)" fill="currentColor" />
      <ellipse cx="152" cy="144" rx="14" ry="8" transform="rotate(15 152 144)" fill="currentColor" />
      <ellipse cx="132" cy="96" rx="14" ry="8" transform="rotate(-60 132 96)" fill="currentColor" />
      <ellipse cx="102" cy="108" rx="13" ry="7" transform="rotate(10 102 108)" fill="currentColor" />
      <ellipse cx="76" cy="64" rx="13" ry="7" transform="rotate(-48 76 64)" fill="currentColor" />
    </svg>
  </div>
);
