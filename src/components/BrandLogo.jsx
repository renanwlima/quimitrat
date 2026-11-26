import React from 'react';

export default function BrandLogo({ size = 34, compact = false }) {
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '11px', userSelect: 'none' }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="qmHexGrad" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#00C896" />
            <stop offset="100%" stopColor="#0EA5A4" />
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="13" fill="#0D141C" stroke="rgba(0, 200, 150, 0.35)" strokeWidth="1.5" />
        {/* Molecular Carbon Hexagon */}
        <polygon
          points="24,8 37.5,15.8 37.5,32.2 24,40 10.5,32.2 10.5,15.8"
          stroke="url(#qmHexGrad)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Inner Benzene Ring Accent & Central Node */}
        <circle cx="24" cy="24" r="6.5" stroke="#5EEAD4" strokeWidth="1.8" strokeDasharray="3 2.5" />
        <circle cx="24" cy="24" r="2.8" fill="#00C896" />
        <circle cx="24" cy="8.5" r="2.2" fill="#00C896" />
        <circle cx="37.2" cy="31.8" r="2.2" fill="#0EA5A4" />
        <circle cx="10.8" cy="31.8" r="2.2" fill="#0EA5A4" />
      </svg>

      {!compact && (
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
          <span
            style={{
              fontFamily: 'var(--font-display)',
              fontWeight: 800,
              fontSize: '1.18rem',
              letterSpacing: '0.03em',
              color: '#FFFFFF',
            }}
          >
            QUIMI<span style={{ color: '#00C896' }}>TRAT</span>
          </span>
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.62rem',
              letterSpacing: '0.16em',
              textTransform: 'uppercase',
              color: '#94A3B8',
              marginTop: '3px',
            }}
          >
            Carvão Ativado
          </span>
        </div>
      )}
    </div>
  );
}
