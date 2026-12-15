/**
 * Decorative lighthouse for the landing page. The beam sweeps by scaling
 * on the x axis (1 → 0 → -1 → 0 → 1), which reads as a light turning
 * toward and away from the viewer. Motion stops for reduced-motion users.
 */
export function Lighthouse() {
  return (
    <svg
      aria-hidden="true"
      className="lighthouse"
      focusable="false"
      viewBox="0 0 600 360"
    >
      <defs>
        <linearGradient id="lh-beam" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff6c7" stopOpacity="0.75" />
          <stop offset="1" stopColor="#fff6c7" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="lh-glow">
          <stop offset="0" stopColor="#fff3b0" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fff3b0" stopOpacity="0" />
        </radialGradient>
        <clipPath id="lh-tower">
          <polygon points="284,300 316,300 309,132 291,132" />
        </clipPath>
      </defs>

      <polygon
        className="lighthouse__beam"
        fill="url(#lh-beam)"
        points="300,109 600,70 600,148"
      />
      <circle className="lighthouse__glow" cx="300" cy="109" fill="url(#lh-glow)" r="46" />

      {/* Rock */}
      <path
        d="M196 360 C214 322 246 304 272 298 C296 292 330 294 352 302 C378 312 398 334 410 360 Z"
        fill="#16213a"
      />
      <path d="M236 330 C258 316 284 312 300 314" fill="none" stroke="#24324f" strokeWidth="4" />

      {/* Tower with red bands */}
      <g clipPath="url(#lh-tower)">
        <rect fill="#f3ead8" height="170" width="60" x="270" y="130" />
        <rect fill="#b3312c" height="26" width="60" x="270" y="160" />
        <rect fill="#b3312c" height="26" width="60" x="270" y="216" />
        <rect fill="#b3312c" height="26" width="60" x="270" y="272" />
      </g>
      <rect fill="#1d2a45" height="14" rx="2" width="8" x="296" y="250" />

      {/* Gallery, lamp room and roof */}
      <rect fill="#1d2a45" height="7" rx="2" width="44" x="278" y="124" />
      <rect fill="#2a3b5f" height="4" width="36" x="282" y="120" />
      <rect fill="#ffe58a" height="22" width="24" x="288" y="98" />
      <line stroke="#1d2a45" strokeWidth="2" x1="300" x2="300" y1="98" y2="120" />
      <polygon fill="#b3312c" points="282,99 300,80 318,99" />
      <circle cx="300" cy="77" fill="#1d2a45" r="3" />
    </svg>
  );
}
