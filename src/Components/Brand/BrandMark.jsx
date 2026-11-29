import React, { useId } from 'react';

/**
 * Shipfolio logo mark: a sailboat whose main sail is a page with a check.
 * Ship it → portfolio → proof. Same artwork as public/logo.svg, inlined so it stays crisp at any size.
 * Pass `title` when the mark is the only content of a link; otherwise it is decorative.
 */
export default function BrandMark({ size = 32, title, className }) {
  const uid = useId().replace(/:/g, '');
  const bg = `sf-bg-${uid}`;
  const glow = `sf-glow-${uid}`;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role={title ? 'img' : undefined}
      aria-label={title || undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        <linearGradient id={bg} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7c3aed" />
          <stop offset="0.55" stopColor="#c026d3" />
          <stop offset="1" stopColor="#f472b6" />
        </linearGradient>
        <radialGradient id={glow} cx="54" cy="58" r="30" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#22d3ee" stopOpacity="0.38" />
          <stop offset="1" stopColor="#22d3ee" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#${bg})`} />
      <rect width="64" height="64" rx="15" fill={`url(#${glow})`} />
      <path d="M31 10 L31 41 L12.5 41 Z" fill="#fff" />
      <path d="M19.5 34 L23 37.5 L28.5 29.5" fill="none" stroke="#9333ea" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M35 17 L35 41 L50.5 41 Z" fill="#fff" fillOpacity="0.78" />
      <path d="M10 45 H54 C52.6 50.6 48.4 54 42.5 54 H21.5 C15.6 54 11.4 50.6 10 45 Z" fill="#fff" />
    </svg>
  );
}
