import React from 'react';

export const BrandLogo: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="Gamma Index Logo"
  >
    <rect x="2" y="2" width="36" height="36" rx="10" fill="url(#giGrad)" />
    <path
      d="M7 29C11 29 12.5 11 16 11C19.5 11 21 20 25 24C28.5 27.5 31.5 28.5 34 29"
      stroke="white"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <ellipse
      cx="16"
      cy="11"
      rx="5"
      ry="3.5"
      stroke="#fde047"
      strokeWidth="1.6"
      strokeDasharray="2 1.5"
    />
    <circle cx="16" cy="11" r="2" fill="#fde047" />
    <defs>
      <linearGradient id="giGrad" x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
        <stop stopColor="#2563eb" />
        <stop offset="1" stopColor="#0284c7" />
      </linearGradient>
    </defs>
  </svg>
);

export const GammaGeometrySvg: React.FC = () => (
  <svg viewBox="0 0 380 200" className="w-full h-auto max-w-md mx-auto" xmlns="http://www.w3.org/2000/svg">
    {/* Axes */}
    <line x1="45" y1="165" x2="355" y2="165" stroke="currentColor" strokeWidth="1.5" opacity="0.6" />
    <line x1="45" y1="20" x2="45" y2="165" stroke="currentColor" strokeWidth="1.5" opacity="0.6" />
    <text x="340" y="182" fontSize="11" fill="currentColor" opacity="0.8">r (mm)</text>
    <text x="12" y="30" fontSize="11" fill="currentColor" opacity="0.8">D (%)</text>

    {/* Reference curve */}
    <path
      d="M 60 140 Q 120 40, 190 45 T 335 125"
      fill="none"
      stroke="#2563eb"
      strokeWidth="2.5"
    />
    <text x="275" y="90" fontSize="10" fill="#2563eb" fontWeight="bold">Reference</text>

    {/* Evaluation curve */}
    <path
      d="M 75 142 Q 135 48, 205 52 T 345 130"
      fill="none"
      stroke="#dc2626"
      strokeWidth="2.2"
      strokeDasharray="5 3"
    />
    <text x="275" y="138" fontSize="10" fill="#dc2626" fontWeight="bold">Evaluation</text>

    {/* Acceptance Ellipse around reference point (185, 58) */}
    <ellipse
      cx="185"
      cy="58"
      rx="36"
      ry="24"
      fill="#16a34a"
      fillOpacity="0.14"
      stroke="#16a34a"
      strokeWidth="1.6"
      strokeDasharray="3 2"
    />
    <circle cx="185" cy="58" r="3.5" fill="#2563eb" />
    <text x="163" y="47" fontSize="9.5" fill="currentColor" fontWeight="600">(rᵣ, Dᵣ)</text>

    {/* DTA & DD arrows */}
    <line x1="185" y1="58" x2="221" y2="58" stroke="#16a34a" strokeWidth="1.5" />
    <text x="195" y="54" fontSize="9" fill="#16a34a" fontWeight="bold">Δd</text>
    <line x1="185" y1="58" x2="185" y2="82" stroke="#16a34a" strokeWidth="1.5" />
    <text x="188" y="75" fontSize="9" fill="#16a34a" fontWeight="bold">ΔD</text>

    {/* Closest eval point */}
    <circle cx="196" cy="53" r="3.2" fill="#dc2626" />
    <line x1="185" y1="58" x2="196" y2="53" stroke="#f59e0b" strokeWidth="1.8" />
    <text x="115" y="102" fontSize="10" fill="#16a34a" fontWeight="600">γ ≤ 1 inside ellipsoid</text>
  </svg>
);

export const BeamMetricsSvg: React.FC<{ kind: 'PDD' | 'Profile' }> = ({ kind }) => {
  if (kind === 'PDD') {
    return (
      <svg viewBox="0 0 380 185" className="w-full h-auto max-w-md mx-auto" xmlns="http://www.w3.org/2000/svg">
        <line x1="40" y1="155" x2="355" y2="155" stroke="currentColor" strokeWidth="1.5" opacity="0.6" />
        <line x1="40" y1="20" x2="40" y2="155" stroke="currentColor" strokeWidth="1.5" opacity="0.6" />
        <path
          d="M 40 110 Q 58 32, 85 32 C 130 32, 230 85, 345 128"
          fill="none"
          stroke="#2563eb"
          strokeWidth="2.5"
        />
        <line x1="78" y1="32" x2="78" y2="155" stroke="#0284c7" strokeDasharray="3 3" strokeWidth="1.3" />
        <circle cx="78" cy="32" r="3.5" fill="#0284c7" />
        <text x="72" y="23" fontSize="10" fill="#0284c7" fontWeight="bold">dmax (100%)</text>
        <line x1="168" y1="58" x2="168" y2="155" stroke="#16a34a" strokeDasharray="3 3" strokeWidth="1.3" />
        <text x="158" y="168" fontSize="9.5" fill="#16a34a" fontWeight="bold">R80</text>
        <line x1="255" y1="93" x2="255" y2="155" stroke="#ea580c" strokeDasharray="3 3" strokeWidth="1.3" />
        <text x="245" y="168" fontSize="9.5" fill="#ea580c" fontWeight="bold">R50</text>
        <text x="310" y="170" fontSize="10" fill="currentColor" opacity="0.7">Depth (mm)</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 380 185" className="w-full h-auto max-w-md mx-auto" xmlns="http://www.w3.org/2000/svg">
      <line x1="30" y1="155" x2="355" y2="155" stroke="currentColor" strokeWidth="1.5" opacity="0.6" />
      <line x1="192" y1="20" x2="192" y2="155" stroke="currentColor" strokeWidth="1" strokeDasharray="4 3" opacity="0.4" />
      <path
        d="M 45 148 L 80 146 C 95 144, 102 42, 118 36 Q 192 32, 266 36 C 282 42, 289 144, 304 146 L 340 148"
        fill="none"
        stroke="#2563eb"
        strokeWidth="2.5"
      />
      {/* 50% FWHM */}
      <line x1="100" y1="92" x2="284" y2="92" stroke="#16a34a" strokeWidth="1.6" />
      <circle cx="100" cy="92" r="3" fill="#16a34a" />
      <circle cx="284" cy="92" r="3" fill="#16a34a" />
      <text x="166" y="86" fontSize="10" fill="#16a34a" fontWeight="bold">FWHM (50%)</text>
      {/* 80% Flatness region */}
      <rect x="118" y="30" width="148" height="125" fill="#0284c7" fillOpacity="0.07" />
      <text x="155" y="50" fontSize="9.5" fill="#0284c7" fontWeight="bold">80% Flatness Zone</text>
      {/* Penumbra */}
      <line x1="90" y1="128" x2="108" y2="54" stroke="#ea580c" strokeWidth="1.5" />
      <text x="48" y="65" fontSize="9" fill="#ea580c" fontWeight="bold">Penumbra</text>
      <text x="48" y="76" fontSize="8.5" fill="#ea580c">(80%–20%)</text>
    </svg>
  );
};
