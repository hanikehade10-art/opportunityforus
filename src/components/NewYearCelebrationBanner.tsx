interface FireworkBurstProps {
  className?: string;
  delay?: string;
  primaryColor?: string;
  secondaryColor?: string;
}

const SPARK_ANGLES = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330];

function FireworkBurstSvg({
  className = '',
  delay = '0s',
  primaryColor = '#FCA311',
  secondaryColor = '#FEF3C7',
}: FireworkBurstProps) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={`${className} ofu-ny-firework`}
      style={{ animationDelay: delay }}
    >
      {/* Outer soft glow ring */}
      <circle
        cx="60"
        cy="60"
        r="46"
        stroke={primaryColor}
        strokeOpacity="0.22"
        strokeWidth="1.2"
        strokeDasharray="3 7"
      />
      <circle cx="60" cy="60" r="18" fill={primaryColor} fillOpacity="0.14" />

      {/* 12 radiating firework trails & tips */}
      {SPARK_ANGLES.map((deg, idx) => {
        const rad = (deg * Math.PI) / 180;
        const innerR = idx % 2 === 0 ? 12 : 16;
        const outerR = idx % 2 === 0 ? 48 : 34;
        const x1 = 60 + Math.cos(rad) * innerR;
        const y1 = 60 + Math.sin(rad) * innerR;
        const x2 = 60 + Math.cos(rad) * outerR;
        const y2 = 60 + Math.sin(rad) * outerR;
        const dotColor = idx % 2 === 0 ? primaryColor : secondaryColor;

        return (
          <g key={deg}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={dotColor}
              strokeWidth={idx % 2 === 0 ? '2' : '1.4'}
              strokeLinecap="round"
              strokeOpacity="0.88"
            />
            <circle
              cx={x2}
              cy={y2}
              r={idx % 2 === 0 ? '2.6' : '2'}
              fill={dotColor}
            />
          </g>
        );
      })}

      {/* Central starburst core */}
      <path
        d="M60 47L63 57L73 60L63 63L60 73L57 63L47 60L57 57L60 47Z"
        fill={secondaryColor}
      />
    </svg>
  );
}

function NewYearCrestSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 112 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Left small star */}
      <path
        d="M16 10L18.2 15.8L24 18L18.2 20.2L16 26L13.8 20.2L8 18L13.8 15.8L16 10Z"
        fill="#FDE68A"
      />
      {/* Center radiant starburst */}
      <circle cx="56" cy="18" r="14" fill="#FCA311" fillOpacity="0.18" />
      <path
        d="M56 2L60.2 13.8L72 18L60.2 22.2L56 34L51.8 22.2L40 18L51.8 13.8L56 2Z"
        fill="#FCA311"
      />
      <path
        d="M56 9L58.4 15.6L65 18L58.4 20.4L56 27L53.6 20.4L47 18L53.6 15.6L56 9Z"
        fill="#FEF3C7"
      />
      {/* Right small star */}
      <path
        d="M96 10L98.2 15.8L104 18L98.2 20.2L96 26L93.8 20.2L88 18L93.8 15.8L96 10Z"
        fill="#FDE68A"
      />
    </svg>
  );
}

const TOP_GLOW_LIGHTS = [
  { x: 45, color: '#FCA311', delay: '0s' },
  { x: 130, color: '#FEF3C7', delay: '0.4s' },
  { x: 215, color: '#FFFFFF', delay: '0.8s' },
  { x: 300, color: '#FCA311', delay: '1.2s' },
  { x: 385, color: '#FDE68A', delay: '0.3s' },
  { x: 470, color: '#FFFFFF', delay: '0.7s' },
  { x: 555, color: '#FCA311', delay: '1.1s' },
  { x: 640, color: '#FEF3C7', delay: '1.5s' },
  { x: 725, color: '#FFFFFF', delay: '0.2s' },
  { x: 810, color: '#FCA311', delay: '0.6s' },
  { x: 895, color: '#FDE68A', delay: '1.0s' },
  { x: 980, color: '#FFFFFF', delay: '1.4s' },
  { x: 1065, color: '#FCA311', delay: '0.5s' },
  { x: 1150, color: '#FEF3C7', delay: '0.9s' },
];

const CELEBRATION_SPARKLES = [
  { left: '8%', top: '24%', size: 5, delay: '0s' },
  { left: '16%', top: '70%', size: 4, delay: '1.1s' },
  { left: '25%', top: '18%', size: 6, delay: '0.6s' },
  { left: '75%', top: '20%', size: 6, delay: '0.4s' },
  { left: '84%', top: '72%', size: 4, delay: '1.4s' },
  { left: '92%', top: '26%', size: 5, delay: '0.9s' },
];

/**
 * Automatic New Year 2027 celebration banner using OFU's Navy, Gold, and White branding,
 * glowing celebration lights, subtle gold sparkles, and SVG fireworks.
 */
export function NewYearCelebrationBanner() {
  return (
    <section
      aria-labelledby="new-year-celebration-heading"
      className="relative surface-primary overflow-hidden border-b border-[#FCA311]/50 bg-[#071533] text-white"
    >
      {/* Rich Navy, Slate & Warm Gold celebration glow backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: [
            'radial-gradient(ellipse 55% 75% at 14% 20%, rgba(75, 108, 183, 0.34) 0%, transparent 65%)',
            'radial-gradient(ellipse 55% 75% at 86% 20%, rgba(252, 163, 17, 0.22) 0%, transparent 65%)',
            'radial-gradient(ellipse 60% 60% at 50% 55%, rgba(254, 243, 199, 0.1) 0%, transparent 72%)',
          ].join(', '),
        }}
      />

      {/* Top string of warm Gold & White celebration lights */}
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
            d="M0 4 Q 150 16 300 4 T 600 4 T 900 4 T 1200 4"
            fill="none"
            stroke="#4B6CB7"
            strokeOpacity="0.6"
            strokeWidth="1.8"
          />
          {TOP_GLOW_LIGHTS.map((light) => (
            <g key={light.x}>
              <circle
                cx={light.x}
                cy="10"
                r="7.5"
                fill={light.color}
                fillOpacity="0.22"
                className="ofu-xmas-light"
                style={{ animationDelay: light.delay }}
              />
              <circle
                cx={light.x}
                cy="10"
                r="3.2"
                fill={light.color}
                className="ofu-xmas-light"
                style={{ animationDelay: light.delay }}
              />
            </g>
          ))}
        </svg>
      </div>

      {/* Subtle ambient gold & champagne sparkles in outer margins */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {CELEBRATION_SPARKLES.map((item, idx) => (
          <span
            key={idx}
            className="absolute rounded-full bg-[#FDE68A] ofu-ny-shimmer"
            style={{
              left: item.left,
              top: item.top,
              width: `${item.size}px`,
              height: `${item.size}px`,
              animationDelay: item.delay,
              boxShadow: '0 0 10px rgba(252, 163, 17, 0.75)',
            }}
          />
        ))}
      </div>

      {/* Framed New Year Greeting Card */}
      <div className="relative mx-auto max-w-6xl px-4 pt-9 pb-7 sm:px-6 sm:pt-11 sm:pb-9 lg:px-8">
        <div className="relative overflow-hidden rounded-2xl border border-[#FCA311]/45 bg-[#0B1F44]/88 px-5 py-7 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.65)] sm:px-14 sm:py-9 lg:px-28">
          {/* Top Gold & White Festive Trim */}
          <div
            aria-hidden="true"
            className="absolute inset-x-6 top-0 h-[3px] rounded-b-full"
            style={{
              background:
                'linear-gradient(90deg, rgba(252,163,17,0.2) 0%, #FCA311 30%, #FEF3C7 50%, #FCA311 70%, rgba(252,163,17,0.2) 100%)',
            }}
          />

          {/* Elegant Vector Fireworks positioned in side margins (non-overlapping) */}
          <FireworkBurstSvg
            delay="0s"
            primaryColor="#FCA311"
            secondaryColor="#FEF3C7"
            className="pointer-events-none hidden sm:block absolute top-3 left-3 h-24 w-24 lg:h-28 lg:w-28"
          />
          <FireworkBurstSvg
            delay="1.4s"
            primaryColor="#FDE68A"
            secondaryColor="#FFFFFF"
            className="pointer-events-none hidden sm:block absolute top-3 right-3 h-24 w-24 lg:h-28 lg:w-28"
          />
          <FireworkBurstSvg
            delay="2.6s"
            primaryColor="#FCA311"
            secondaryColor="#FFFFFF"
            className="pointer-events-none hidden lg:block absolute bottom-2 right-16 h-20 w-20 opacity-85"
          />
          <FireworkBurstSvg
            delay="0.8s"
            primaryColor="#FEF3C7"
            secondaryColor="#FCA311"
            className="pointer-events-none hidden lg:block absolute bottom-2 left-16 h-20 w-20 opacity-85"
          />

          <div className="relative mx-auto max-w-3xl text-center space-y-4">
            {/* Gold Starburst Crest */}
            <div
              aria-hidden="true"
              className="mx-auto flex items-center justify-center gap-3"
            >
              <span className="h-[1.5px] w-10 rounded-full bg-gradient-to-r from-transparent to-[#FCA311] sm:w-16" />
              <NewYearCrestSvg className="h-8 w-24 shrink-0 ofu-xmas-star" />
              <span className="h-[1.5px] w-10 rounded-full bg-gradient-to-l from-transparent to-[#FCA311] sm:w-16" />
            </div>

            <h2
              id="new-year-celebration-heading"
              className="font-display text-2xl font-extrabold tracking-tight text-[#FCA311] sm:text-3xl lg:text-[2.25rem] leading-tight"
            >
              HAPPY NEW YEAR 2027 FROM OPPORTUNITYFORUS!
            </h2>

            <p className="text-base sm:text-lg lg:text-[1.1875rem] leading-relaxed font-medium text-white">
              May this new year bring fresh opportunities, greater achievements,
              new beginnings and endless possibilities. Thank you for being part
              of our journey!
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
