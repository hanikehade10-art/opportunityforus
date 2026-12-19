interface BrandLogoProps {
  variant?: 'dark' | 'light';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}

/**
 * Original geometric brand mark for OpportunityForUs (OFU):
 * Midnight Navy foundation (#0B1F44), connected Slate Blue orbital arcs (#4B6CB7)
 * symbolizing global access and inclusion, and a rising Gold beacon prism (#FCA311)
 * representing growth, progress, and opportunity without limits.
 */
export function BrandMark({
  variant = 'dark',
  className = 'h-9 w-9',
}: {
  variant?: 'dark' | 'light';
  className?: string;
}) {
  const isLight = variant === 'light';
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Container tile */}
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="12"
        fill={isLight ? '#FFFFFF' : '#0B1F44'}
      />
      {/* Subtle inner frame */}
      <rect
        x="3.5"
        y="3.5"
        width="41"
        height="41"
        rx="10.5"
        stroke={isLight ? '#E2E8F0' : '#4B6CB7'}
        strokeOpacity={isLight ? '1' : '0.45'}
        strokeWidth="1.25"
      />
      {/* Outer global access arc (O + connection) */}
      <path
        d="M13 29.5A12.5 12.5 0 0 1 25.5 13"
        stroke="#4B6CB7"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Lower rising bridge / U foundation */}
      <path
        d="M14 23.5v4a10 10 0 0 0 20 0v-6.5"
        stroke={isLight ? '#0B1F44' : '#FFFFFF'}
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Ascending gold opportunity spear / beacon (F/growth spark) */}
      <path
        d="M24 29V15.5"
        stroke="#FCA311"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M19.5 19.5 24 14.5l4.5 5"
        stroke="#FCA311"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Connection node at apex */}
      <circle cx="34" cy="14" r="3" fill="#FCA311" />
    </svg>
  );
}

export function BrandLogo({
  variant = 'dark',
  size = 'md',
  showTagline = false,
  className = '',
}: BrandLogoProps) {
  const isLight = variant === 'light';
  const markSize =
    size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const titleSize =
    size === 'sm'
      ? 'text-base'
      : size === 'lg'
        ? 'text-xl sm:text-2xl'
        : 'text-lg sm:text-[1.18rem]';

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <BrandMark variant={variant} className={markSize} />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display font-extrabold tracking-tight whitespace-nowrap ${titleSize} ${
            isLight ? 'text-white' : 'text-[#0B1F44]'
          }`}
        >
          Opportunity<span className={isLight ? 'text-[#FCA311]' : 'text-[#4B6CB7]'}>ForUs</span>
        </span>
        {showTagline && (
          <span
            className={`mt-1 text-[11px] font-semibold tracking-wide ${
              isLight ? 'text-slate-300' : 'text-slate-600'
            }`}
          >
            Opportunities Without Limits.
          </span>
        )}
      </span>
    </span>
  );
}
