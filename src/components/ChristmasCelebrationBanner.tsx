interface SnowflakeSpec {
  left: string;
  size: number;
  duration: string;
  delay: string;
  drift: 'r' | 'l';
}

const SNOWFLAKES: SnowflakeSpec[] = [
  { left: '5%', size: 5, duration: '9.5s', delay: '0s', drift: 'r' },
  { left: '12%', size: 3, duration: '11.5s', delay: '-3.2s', drift: 'l' },
  { left: '19%', size: 4, duration: '10.2s', delay: '-6.4s', drift: 'r' },
  { left: '28%', size: 6, duration: '12.4s', delay: '-1.8s', drift: 'l' },
  { left: '37%', size: 3, duration: '9.8s', delay: '-5.1s', drift: 'r' },
  { left: '46%', size: 5, duration: '11.2s', delay: '-7.5s', drift: 'l' },
  { left: '54%', size: 4, duration: '10.6s', delay: '-2.4s', drift: 'r' },
  { left: '63%', size: 6, duration: '12.8s', delay: '-8.3s', drift: 'l' },
  { left: '72%', size: 3, duration: '9.4s', delay: '-4.0s', drift: 'r' },
  { left: '80%', size: 5, duration: '11.8s', delay: '-1.2s', drift: 'l' },
  { left: '88%', size: 4, duration: '10.4s', delay: '-6.9s', drift: 'r' },
  { left: '95%', size: 5, duration: '12.1s', delay: '-3.7s', drift: 'l' },
];

const GARLAND_LIGHTS = [
  { x: 40, color: '#FCA311', delay: '0s' },
  { x: 115, color: '#EF4444', delay: '0.45s' },
  { x: 190, color: '#22C55E', delay: '0.9s' },
  { x: 265, color: '#FEF3C7', delay: '1.35s' },
  { x: 340, color: '#FCA311', delay: '0.3s' },
  { x: 415, color: '#EF4444', delay: '0.75s' },
  { x: 490, color: '#22C55E', delay: '1.2s' },
  { x: 565, color: '#FEF3C7', delay: '1.65s' },
  { x: 640, color: '#FCA311', delay: '0.2s' },
  { x: 715, color: '#EF4444', delay: '0.65s' },
  { x: 790, color: '#22C55E', delay: '1.1s' },
  { x: 865, color: '#FEF3C7', delay: '1.55s' },
  { x: 940, color: '#FCA311', delay: '0.4s' },
  { x: 1015, color: '#EF4444', delay: '0.85s' },
  { x: 1090, color: '#22C55E', delay: '1.3s' },
  { x: 1165, color: '#FEF3C7', delay: '1.75s' },
];

function ChristmasStarSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="32" cy="32" r="22" fill="#FCA311" fillOpacity="0.16" />
      <path
        d="M32 4L36.8 23.2L56 28L36.8 32.8L32 52L27.2 32.8L8 28L27.2 23.2L32 4Z"
        fill="#FCA311"
      />
      <path
        d="M32 14L34.7 25.3L46 28L34.7 30.7L32 42L29.3 30.7L18 28L29.3 25.3L32 14Z"
        fill="#FEF3C7"
      />
      <path
        d="M17 14L18.5 18.5L23 20L18.5 21.5L17 26L15.5 21.5L11 20L15.5 18.5L17 14Z"
        fill="#FDE68A"
      />
      <path
        d="M48 40L49.2 43.8L53 45L49.2 46.2L48 50L46.8 46.2L43 45L46.8 43.8L48 40Z"
        fill="#FDE68A"
      />
    </svg>
  );
}

function HollySprigSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 32"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Left evergreen leaf */}
      <path
        d="M42 17C35 8 22 6 12 11C18 16 18 20 13 24C24 25 36 22 42 17Z"
        fill="#166534"
        stroke="#22C55E"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      {/* Right evergreen leaf */}
      <path
        d="M54 17C61 8 74 6 84 11C78 16 78 20 83 24C72 25 60 22 54 17Z"
        fill="#166534"
        stroke="#22C55E"
        strokeOpacity="0.45"
        strokeWidth="1"
      />
      {/* Central festive crimson holly berries */}
      <circle cx="48" cy="14" r="4.2" fill="#DC2626" />
      <circle cx="44" cy="20" r="3.6" fill="#B91C1C" />
      <circle cx="52" cy="20" r="3.6" fill="#EF4444" />
      <circle cx="47" cy="12.6" r="1.2" fill="#FCA5A5" />
    </svg>
  );
}

function FestiveTreeCornerSvg({
  className = '',
  flip = false,
}: {
  className?: string;
  flip?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 120 140"
      fill="none"
      aria-hidden="true"
      className={className}
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
    >
      {/* Evergreen Pine Silhouette */}
      <path d="M60 18L88 54H32L60 18Z" fill="#166534" />
      <path d="M60 38L98 82H22L60 38Z" fill="#14532D" />
      <path d="M60 62L108 114H12L60 62Z" fill="#166534" />
      <rect x="52" y="114" width="16" height="16" rx="2" fill="#78350F" />

      {/* Gold Garland Ribbon */}
      <path
        d="M42 50C54 57 68 57 80 48"
        stroke="#FCA311"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M32 76C50 86 72 86 90 73"
        stroke="#FCA311"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M22 106C46 118 76 118 100 103"
        stroke="#FCA311"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* Top Star */}
      <path
        d="M60 4L63 13L72 16L63 19L60 28L57 19L48 16L57 13L60 4Z"
        fill="#FCA311"
      />

      {/* Crimson & Gold Baubles */}
      <circle cx="48" cy="54" r="4" fill="#DC2626" />
      <circle cx="72" cy="64" r="4.5" fill="#FCA311" />
      <circle cx="42" cy="84" r="4.5" fill="#FCA311" />
      <circle cx="78" cy="92" r="5" fill="#DC2626" />
      <circle cx="58" cy="100" r="4" fill="#FEF3C7" />
      <circle cx="32" cy="106" r="4" fill="#DC2626" />
    </svg>
  );
}

/**
 * Seasonal homepage Christmas celebration section.
 * Positioned directly below the fixed navigation bar on `/`.
 * Easy to remove after Christmas by disabling SHOW_CHRISTMAS_CELEBRATION in App.tsx.
 */
export function ChristmasCelebrationBanner() {
  return (
    <section
      aria-labelledby="christmas-celebration-heading"
      className="relative surface-primary overflow-hidden border-b border-[#FCA311]/45 bg-[#081736] text-white"
    >
      {/* Tasteful seasonal backdrop gradients blending Navy, Evergreen, Crimson & Gold */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: [
            'radial-gradient(ellipse 60% 75% at 15% 15%, rgba(20, 83, 45, 0.42) 0%, transparent 65%)',
            'radial-gradient(ellipse 55% 70% at 85% 20%, rgba(153, 27, 27, 0.34) 0%, transparent 65%)',
            'radial-gradient(ellipse 50% 60% at 50% 50%, rgba(252, 163, 17, 0.14) 0%, transparent 70%)',
          ].join(', '),
        }}
      />

      {/* Subtle top glowing fairy lights string */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-8 overflow-hidden"
      >
        <svg
          viewBox="0 0 1200 32"
          preserveAspectRatio="none"
          className="h-full w-full"
        >
          <path
            d="M0 4 Q 150 18 300 4 T 600 4 T 900 4 T 1200 4"
            fill="none"
            stroke="#166534"
            strokeWidth="2.2"
          />
          {GARLAND_LIGHTS.map((light) => (
            <g key={light.x}>
              <circle
                cx={light.x}
                cy="11"
                r="7"
                fill={light.color}
                fillOpacity="0.22"
                className="ofu-xmas-light"
                style={{ animationDelay: light.delay }}
              />
              <circle
                cx={light.x}
                cy="11"
                r="3.4"
                fill={light.color}
                className="ofu-xmas-light"
                style={{ animationDelay: light.delay }}
              />
            </g>
          ))}
        </svg>
      </div>

      {/* Subtle lightweight CSS falling snow (compositor-only, non-blocking) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {SNOWFLAKES.map((flake, idx) => (
          <span
            key={idx}
            className={`absolute -top-3 rounded-full bg-white/85 ofu-xmas-snowflake ${
              flake.drift === 'r'
                ? 'ofu-xmas-snowflake-r'
                : 'ofu-xmas-snowflake-l'
            }`}
            style={{
              left: flake.left,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              animationDuration: flake.duration,
              animationDelay: flake.delay,
              boxShadow: '0 0 6px rgba(255, 255, 255, 0.5)',
            }}
          />
        ))}
      </div>

      {/* Festive Content Container */}
      <div className="relative mx-auto max-w-6xl px-4 pt-9 pb-7 sm:px-6 sm:pt-11 sm:pb-9 lg:px-8">
        <div className="relative rounded-2xl border border-[#FCA311]/40 bg-[#0B1F44]/85 px-5 py-7 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.65)] sm:px-14 sm:py-9 lg:px-28">
          {/* Subtle top green-gold-crimson festive trim */}
          <div
            aria-hidden="true"
            className="absolute inset-x-6 top-0 h-[3px] rounded-b-full"
            style={{
              background:
                'linear-gradient(90deg, #166534 0%, #FCA311 32%, #DC2626 50%, #FCA311 68%, #166534 100%)',
            }}
          />

          {/* Decorative Christmas Trees on desktop flanks */}
          <FestiveTreeCornerSvg className="pointer-events-none absolute bottom-2 left-3 hidden h-28 w-24 opacity-90 lg:block" />
          <FestiveTreeCornerSvg
            flip
            className="pointer-events-none absolute right-3 bottom-2 hidden h-28 w-24 opacity-90 lg:block"
          />

          {/* Corner Christmas Stars positioned outside text column on sm+ */}
          <ChristmasStarSvg className="pointer-events-none hidden sm:block absolute top-4 left-4 h-8 w-8 ofu-xmas-star lg:h-9 lg:w-9" />
          <ChristmasStarSvg className="pointer-events-none hidden sm:block absolute top-4 right-4 h-8 w-8 ofu-xmas-star lg:h-9 lg:w-9" />

          <div className="relative mx-auto max-w-3xl text-center space-y-4">
            {/* Holly & Star Seasonal Crest */}
            <div
              aria-hidden="true"
              className="mx-auto flex items-center justify-center gap-3"
            >
              <span className="h-[1.5px] w-10 rounded-full bg-gradient-to-r from-transparent to-[#FCA311] sm:w-16" />
              <HollySprigSvg className="h-7 w-20 shrink-0" />
              <span className="h-[1.5px] w-10 rounded-full bg-gradient-to-l from-transparent to-[#FCA311] sm:w-16" />
            </div>

            <h2
              id="christmas-celebration-heading"
              className="font-display text-2xl font-extrabold tracking-tight text-[#FCA311] sm:text-3xl lg:text-[2.25rem] leading-tight"
            >
              MERRY CHRISTMAS FROM OPPORTUNITYFORUS!{' '}
              <span role="img" aria-label="Christmas tree">
                🎄
              </span>
            </h2>

            <div className="space-y-2.5 text-base sm:text-lg lg:text-[1.1875rem] leading-relaxed text-slate-100">
              <p className="font-medium text-white">
                May this season bring you joy, new possibilities, fresh
                opportunities and greater success.
              </p>
              <p className="text-slate-200">
                Thank you for being part of our journey. We wish you a wonderful
                Christmas and an opportunity-filled New Year!
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
