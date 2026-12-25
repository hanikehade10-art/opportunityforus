import { useId } from 'react';

interface FloatingIllustrationProps {
  className?: string;
}

/**
 * 3D Origami Paper Plane — luminous ivory & warm gold folds with gentle flight trail & sparkles.
 */
export function FloatingPaperPlane3D({ className = '' }: FloatingIllustrationProps) {
  const uid = useId().replace(/:/g, '');

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none ofu-float-sway ${className}`}
    >
      <svg
        viewBox="0 0 88 88"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full drop-shadow-[0_10px_18px_rgba(6,19,43,0.45)]"
      >
        <defs>
          <linearGradient id={`${uid}-wing-top`} x1="12" y1="22" x2="72" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#DCE6F7" />
          </linearGradient>
          <linearGradient id={`${uid}-wing-fold`} x1="22" y1="42" x2="74" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#D97706" />
            <stop offset="55%" stopColor="#FCA311" />
            <stop offset="100%" stopColor="#FDE68A" />
          </linearGradient>
          <linearGradient id={`${uid}-wing-bottom`} x1="34" y1="46" x2="64" y2="66" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E2E8F0" />
            <stop offset="100%" stopColor="#94A3B8" />
          </linearGradient>
          <linearGradient id={`${uid}-trail`} x1="8" y1="70" x2="36" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FCA311" stopOpacity="0" />
            <stop offset="100%" stopColor="#FCA311" stopOpacity="0.65" />
          </linearGradient>
        </defs>

        {/* Subtle flight trail */}
        <path
          d="M10 70C17 65 24 58 31 52"
          stroke={`url(#${uid}-trail)`}
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="3 4"
        />

        {/* Soft ground shadow */}
        <ellipse cx="47" cy="73" rx="18" ry="3.5" fill="#06132B" fillOpacity="0.35" />

        {/* Lower back wing (depth layer) */}
        <path
          d="M40 50L55 66L74 22L40 50Z"
          fill={`url(#${uid}-wing-bottom)`}
        />

        {/* Central golden origami crease */}
        <path
          d="M31 45L74 22L40 50L38 62L31 45Z"
          fill={`url(#${uid}-wing-fold)`}
        />

        {/* Sunlit upper left wing */}
        <path
          d="M13 38L74 22L31 45L13 38Z"
          fill={`url(#${uid}-wing-top)`}
        />

        {/* Specular leading edge highlight */}
        <path
          d="M14 38L73 22.4"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeOpacity="0.9"
        />

        {/* Occasional 4-point sparkles */}
        <path
          d="M73 10L74.5 14L78.5 15.5L74.5 17L73 21L71.5 17L67.5 15.5L71.5 14L73 10Z"
          fill="#FDE68A"
          className="ofu-sparkle"
        />
        <path
          d="M21 20L22 22.6L24.6 23.6L22 24.6L21 27.2L20 24.6L17.4 23.6L20 22.6L21 20Z"
          fill="#FFFFFF"
          className="ofu-sparkle-delay"
        />
      </svg>
    </div>
  );
}

/**
 * 3D Illuminated Lightbulb — volumetric warm gold glass bulb, inner filament glow, brushed metallic base.
 */
export function FloatingLightbulb3D({ className = '' }: FloatingIllustrationProps) {
  const uid = useId().replace(/:/g, '');

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none ofu-float-sway ${className}`}
    >
      <svg
        viewBox="0 0 88 88"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full drop-shadow-[0_10px_18px_rgba(6,19,43,0.42)]"
      >
        <defs>
          <radialGradient id={`${uid}-halo`} cx="50%" cy="42%" r="48%">
            <stop offset="0%" stopColor="#FCA311" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#FCA311" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${uid}-glass`} cx="38%" cy="32%" r="65%">
            <stop offset="0%" stopColor="#FFFBEB" />
            <stop offset="45%" stopColor="#FDE68A" />
            <stop offset="82%" stopColor="#FCA311" />
            <stop offset="100%" stopColor="#D97706" />
          </radialGradient>
          <linearGradient id={`${uid}-screw`} x1="34" y1="58" x2="54" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#94A3B8" />
            <stop offset="40%" stopColor="#F8FAFC" />
            <stop offset="100%" stopColor="#475569" />
          </linearGradient>
        </defs>

        {/* Soft ambient aura */}
        <circle cx="44" cy="37" r="32" fill={`url(#${uid}-halo)`} />

        {/* Soft shadow */}
        <ellipse cx="44" cy="79" rx="13" ry="3" fill="#06132B" fillOpacity="0.35" />

        {/* Volumetric 3D glass sphere & neck */}
        <path
          d="M44 14C31.85 14 22 23.85 22 36C22 43.3 25.55 49.76 31.02 53.76C32.92 55.15 34.25 57.25 34.65 59.6H53.35C53.75 57.25 55.08 55.15 56.98 53.76C62.45 49.76 66 43.3 66 36C66 23.85 56.15 14 44 14Z"
          fill={`url(#${uid}-glass)`}
        />

        {/* Glass rim specular reflection */}
        <path
          d="M30 27.5C32.2 22.8 36.8 19.6 42.2 19"
          stroke="#FFFFFF"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeOpacity="0.88"
        />

        {/* Glowing inner filament */}
        <path
          d="M39 58V44.5C39 42.8 37.3 41.5 37.3 39.5C37.3 37.7 38.7 36.5 40.4 36.5C41.8 36.5 42.8 37.5 44 37.5C45.2 37.5 46.2 36.5 47.6 36.5C49.3 36.5 50.7 37.7 50.7 39.5C50.7 41.5 49 42.8 49 44.5V58"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity="0.92"
        />

        {/* Layered 3D screw base */}
        <rect x="34.5" y="59" width="19" height="4.2" rx="2.1" fill={`url(#${uid}-screw)`} />
        <rect x="35.5" y="64.5" width="17" height="4" rx="2" fill={`url(#${uid}-screw)`} />
        <path d="M38.5 69.5H49.5L47.3 73.5C46.8 74.4 45.8 75 44.7 75H43.3C42.2 75 41.2 74.4 40.7 73.5L38.5 69.5Z" fill="#334155" />

        {/* Subtle sparkles */}
        <path
          d="M70 17L71.4 20.6L75 22L71.4 23.4L70 27L68.6 23.4L65 22L68.6 20.6L70 17Z"
          fill="#FDE68A"
          className="ofu-sparkle"
        />
        <path
          d="M17 24L18 26.5L20.5 27.5L18 28.5L17 31L16 28.5L13.5 27.5L16 26.5L17 24Z"
          fill="#FFFFFF"
          className="ofu-sparkle-delay"
        />
      </svg>
    </div>
  );
}

/**
 * 3D Opportunity Document — layered card stack with folded corner, verified gold ribbon seal & sparkles.
 */
export function FloatingDocument3D({ className = '' }: FloatingIllustrationProps) {
  const uid = useId().replace(/:/g, '');

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none ofu-float-sway-alt ${className}`}
    >
      <svg
        viewBox="0 0 88 88"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full drop-shadow-[0_10px_18px_rgba(6,19,43,0.42)]"
      >
        <defs>
          <linearGradient id={`${uid}-back-sheet`} x1="20" y1="16" x2="64" y2="70" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6B8DE3" />
            <stop offset="100%" stopColor="#2B4584" />
          </linearGradient>
          <linearGradient id={`${uid}-front-sheet`} x1="24" y1="14" x2="66" y2="72" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#E2E8F0" />
          </linearGradient>
          <linearGradient id={`${uid}-seal`} x1="50" y1="48" x2="68" y2="66" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="50%" stopColor="#FCA311" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
        </defs>

        {/* Soft ground shadow */}
        <ellipse cx="45" cy="77" rx="20" ry="3.2" fill="#06132B" fillOpacity="0.35" />

        {/* Back layered sheet for 3D depth */}
        <rect
          x="18"
          y="20"
          width="42"
          height="52"
          rx="6"
          transform="rotate(-7 18 20)"
          fill={`url(#${uid}-back-sheet)`}
          fillOpacity="0.92"
        />

        {/* Crisp front opportunity document with folded dog-ear corner */}
        <path
          d="M29 14H53L65 26V66C65 69.3137 62.3137 72 59 72H29C25.6863 72 23 69.3137 23 66V20C23 16.6863 25.6863 14 29 14Z"
          fill={`url(#${uid}-front-sheet)`}
        />

        {/* Folded corner flap */}
        <path
          d="M53 14V22C53 24.2091 54.7909 26 57 26H65L53 14Z"
          fill="#CBD5E1"
        />

        {/* Clean document lines */}
        <rect x="30" y="25" width="16" height="4" rx="2" fill="#0B1F44" />
        <rect x="30" y="34" width="27" height="3.2" rx="1.6" fill="#4B6CB7" fillOpacity="0.55" />
        <rect x="30" y="41" width="24" height="3.2" rx="1.6" fill="#94A3B8" fillOpacity="0.65" />
        <rect x="30" y="48" width="18" height="3.2" rx="1.6" fill="#94A3B8" fillOpacity="0.65" />
        <rect x="30" y="57" width="14" height="5" rx="2.5" fill="#EEF2FA" stroke="#4B6CB7" strokeOpacity="0.35" strokeWidth="1" />

        {/* 3D Gold Verified Badge / Seal */}
        <circle cx="59" cy="59" r="9.5" fill={`url(#${uid}-seal)`} stroke="#FFFFFF" strokeWidth="1.5" />
        <path
          d="M55.2 59.2L57.8 61.8L63 56.4"
          stroke="#0B1F44"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Sparkles */}
        <path
          d="M69 14L70.3 17.3L73.6 18.6L70.3 19.9L69 23.2L67.7 19.9L64.4 18.6L67.7 17.3L69 14Z"
          fill="#FDE68A"
          className="ofu-sparkle"
        />
        <path
          d="M15 47L16 49.4L18.4 50.4L16 51.4L15 53.8L14 51.4L11.6 50.4L14 49.4L15 47Z"
          fill="#FFFFFF"
          className="ofu-sparkle-delay"
        />
      </svg>
    </div>
  );
}

/**
 * 3D Global Opportunity Globe — lit slate sphere, stylized warm gold landmasses, orbital arc & sparkles.
 */
export function FloatingGlobe3D({ className = '' }: FloatingIllustrationProps) {
  const uid = useId().replace(/:/g, '');

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none ofu-float-sway-alt ${className}`}
    >
      <svg
        viewBox="0 0 88 88"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full drop-shadow-[0_12px_20px_rgba(6,19,43,0.48)]"
      >
        <defs>
          <radialGradient id={`${uid}-ocean`} cx="35%" cy="30%" r="72%">
            <stop offset="0%" stopColor="#93C5FD" />
            <stop offset="42%" stopColor="#4B6CB7" />
            <stop offset="82%" stopColor="#1E3A8A" />
            <stop offset="100%" stopColor="#09193A" />
          </radialGradient>
          <linearGradient id={`${uid}-land`} x1="26" y1="22" x2="62" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FEF3C7" />
            <stop offset="55%" stopColor="#FCA311" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>
          <clipPath id={`${uid}-sphere-clip`}>
            <circle cx="44" cy="44" r="24" />
          </clipPath>
        </defs>

        {/* Ground shadow */}
        <ellipse cx="44" cy="76" rx="17" ry="3.2" fill="#06132B" fillOpacity="0.38" />

        {/* 3D Ocean Sphere */}
        <circle cx="44" cy="44" r="24" fill={`url(#${uid}-ocean)`} />

        {/* Stylized Continents clipped inside 3D sphere */}
        <g clipPath={`url(#${uid}-sphere-clip)`}>
          {/* Meridian & latitude sheen lines */}
          <ellipse cx="44" cy="44" rx="12" ry="24" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="1" />
          <path d="M20 44H68" stroke="#FFFFFF" strokeOpacity="0.2" strokeWidth="1" />
          <path d="M23 33H65" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1" />
          <path d="M23 55H65" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="1" />

          {/* Stylized Africa / Europe / Eurasia & Americas */}
          <path
            d="M42 25C45.5 24 52 25 54 29C55.5 32 51.5 35 49.5 37.5C52.5 40 57 42 56.5 47C56 52 50 61 46.5 60.5C43.5 60 43.5 53 41 49.5C38.5 46 35 43 36.5 38C37.5 34.5 39 26 42 25Z"
            fill={`url(#${uid}-land)`}
            fillOpacity="0.94"
          />
          <path
            d="M22 30C26 28 31 30 32 34.5C33 38.5 29.5 42 28.5 45.5C27.5 49 30.5 54 27.5 57C24 56 20 47 21 39C21.4 35.5 20.5 31.5 22 30Z"
            fill={`url(#${uid}-land)`}
            fillOpacity="0.88"
          />
        </g>

        {/* Crisp specular rim highlight */}
        <path
          d="M28.5 29.5C32.5 24.8 38.2 22.2 44.5 22.2"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />

        {/* Delicate tilted orbital ring + satellite dot */}
        <ellipse
          cx="44"
          cy="44"
          rx="31"
          ry="10.5"
          transform="rotate(-22 44 44)"
          stroke="#FCA311"
          strokeWidth="1.4"
          strokeOpacity="0.72"
          strokeDasharray="4 4"
        />
        <circle cx="71" cy="33" r="2.6" fill="#FDE68A" />

        {/* Sparkles */}
        <path
          d="M71 15L72.3 18.4L75.7 19.7L72.3 21L71 24.4L69.7 21L66.3 19.7L69.7 18.4L71 15Z"
          fill="#FDE68A"
          className="ofu-sparkle"
        />
        <path
          d="M17 60L18 62.5L20.5 63.5L18 64.5L17 67L16 64.5L13.5 63.5L16 62.5L17 60Z"
          fill="#FFFFFF"
          className="ofu-sparkle-delay"
        />
      </svg>
    </div>
  );
}
