import type { Property } from './data';

/** Small hand-drawn postcard illustrations, one per property. */
export function Scene({ kind, className }: { kind: Property['scene']; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {kind === 'sea' && (
        <>
          <defs>
            <linearGradient id="sea-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f6d6b8" />
              <stop offset="1" stopColor="#f9ecd9" />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill="url(#sea-sky)" />
          <circle cx="232" cy="74" r="26" fill="#e9895f" />
          <path d="M0 108 Q80 98 160 106 T320 104 V180 H0Z" fill="#2f7f86" />
          <path d="M0 122 Q60 114 120 122 T240 120 T320 122 V180 H0Z" fill="#256b72" />
          <path d="M0 140 Q50 134 100 140 T200 140 T320 140 V180 H0Z" fill="#e8d3b0" />
          <g fill="#fbf6ee">
            <rect x="46" y="86" width="56" height="34" rx="2" />
            <path d="M40 88 L74 66 L108 88Z" fill="#c8553d" />
            <rect x="58" y="98" width="10" height="10" fill="#2f6f9f" />
            <rect x="80" y="98" width="10" height="10" fill="#2f6f9f" />
          </g>
          <path d="M150 60 q8 -6 16 0 q8 -6 16 0" stroke="#7a5c4c" strokeWidth="2" fill="none" />
        </>
      )}
      {kind === 'city' && (
        <>
          <defs>
            <linearGradient id="city-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#2c3a55" />
              <stop offset="1" stopColor="#d98b6b" />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill="url(#city-sky)" />
          <circle cx="250" cy="52" r="14" fill="#f7e7c6" />
          <g fill="#1d2433">
            <rect x="10" y="80" width="40" height="100" />
            <rect x="56" y="54" width="34" height="126" />
            <rect x="96" y="96" width="44" height="84" />
            <rect x="146" y="38" width="28" height="142" />
            <path d="M160 18 l6 20 h-12z" />
            <rect x="180" y="70" width="46" height="110" />
            <rect x="232" y="104" width="38" height="76" />
            <rect x="276" y="84" width="40" height="96" />
          </g>
          <g fill="#f5c26b" opacity="0.85">
            {Array.from({ length: 34 }, (_, i) => (
              <rect key={i} x={16 + ((i * 37) % 290)} y={92 + ((i * 23) % 70)} width="4" height="5" />
            ))}
          </g>
        </>
      )}
      {kind === 'mountain' && (
        <>
          <defs>
            <linearGradient id="mt-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#b9d3e3" />
              <stop offset="1" stopColor="#eef3f2" />
            </linearGradient>
          </defs>
          <rect width="320" height="180" fill="url(#mt-sky)" />
          <path d="M70 150 L170 30 L196 62 L214 50 L300 150Z" fill="#6c7f8f" />
          <path d="M170 30 L150 54 L162 52 L172 62 L184 50 L196 62Z" fill="#fbfbf8" />
          <path d="M0 150 L60 96 L110 150Z" fill="#8396a3" />
          <path d="M0 160 Q160 132 320 158 V180 H0Z" fill="#f7f8f5" />
          <g>
            <rect x="214" y="128" width="54" height="34" fill="#8a5a3c" />
            <path d="M206 132 L241 106 L276 132Z" fill="#5c3a26" />
            <rect x="234" y="140" width="12" height="22" fill="#f5c26b" />
          </g>
          <g fill="#2f5a46">
            <path d="M30 168 l10 -26 l10 26z" />
            <path d="M52 170 l8 -20 l8 20z" />
            <path d="M286 170 l9 -24 l9 24z" />
          </g>
        </>
      )}
    </svg>
  );
}
