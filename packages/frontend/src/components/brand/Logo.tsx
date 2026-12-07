import { useId } from 'react';

type LogoVariant = 'badge' | 'avatar' | 'plain' | 'inverse';

interface LogoMarkProps {
  size?: number;
  variant?: LogoVariant;
  className?: string;
  title?: string;
}

const CREAM = '#F7F3E7';
const GOLD = '#E4C27C';

/**
 * Bilal Philo identity mark.
 *
 * A Phi (Φ) drawn as an almost-closed circle of knowledge, completed by a
 * single gold point of insight. The vertical stem is the thinking subject.
 * Built from primitives so it stays sharp at favicon sizes.
 */
export function LogoMark({ size = 40, variant = 'badge', className, title }: LogoMarkProps) {
  const rawId = useId();
  const gradientId = `bp-teal-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const isPlain = variant === 'plain';
  const isInverse = variant === 'inverse';
  const radius = variant === 'avatar' ? 30 : 18;
  const stroke = variant === 'avatar' ? 4.7 : 4.3;
  const glyph = isPlain ? 'currentColor' : isInverse ? '#0A4A43' : CREAM;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role={title ? 'img' : 'presentation'}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {!isPlain && (
        <>
          <defs>
            <linearGradient id={gradientId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
              <stop stopColor={isInverse ? '#FFFDF8' : '#0E7265'} />
              <stop offset="1" stopColor={isInverse ? '#EFE8D8' : '#052E2A'} />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="60" height="60" rx={radius} fill={`url(#${gradientId})`} />
          <rect
            x="2.6"
            y="2.6"
            width="58.8"
            height="58.8"
            rx={radius === 30 ? 29.4 : 17.4}
            stroke={isInverse ? '#0A4A43' : '#FFFFFF'}
            strokeOpacity={isInverse ? 0.14 : 0.12}
            strokeWidth="1.2"
          />
        </>
      )}

      {/* Circle of knowledge, open at the insight point */}
      <path
        d="M44.91 27.98A14.25 14.25 0 1 1 41.16 23.08"
        stroke={glyph}
        strokeWidth={stroke}
        strokeLinecap="round"
      />

      {/* Vertical stem of Phi: the thinking subject */}
      <path
        d="M32 13.5v40"
        stroke={glyph}
        strokeWidth={stroke}
        strokeLinecap="round"
      />

      {/* The gold point that completes the circle */}
      <circle cx="46.1" cy="23.16" r={variant === 'avatar' ? 4.15 : 3.75} fill={isInverse ? '#C79A3E' : GOLD} />
    </svg>
  );
}

export function LogoWordmark({
  className = '',
  tone = 'default',
  size = 'md',
}: {
  className?: string;
  tone?: 'default' | 'inverse';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  return (
    <span className={['brand-lockup', `brand-lockup--${tone}`, `brand-lockup--${size}`, className].join(' ')}>
      <span className="brand-wordmark">
        Bilal <span className="brand-wordmark-accent">Philo</span>
        <span className="brand-wordmark-dot" aria-hidden="true" />
      </span>
      <span className="brand-tagline">مصحح الفلسفة الذكي</span>
    </span>
  );
}
