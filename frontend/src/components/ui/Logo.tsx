// Symbole rond : arc doré entre un point et un repère de localisation.
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label="Logo Relais Diaspora"
      className="shrink-0"
    >
      <circle cx="24" cy="24" r="22" fill="#0B5D4B" />
      {/* point de départ */}
      <circle cx="15" cy="32" r="3.5" fill="#F2B134" />
      {/* arc doré vers le repère */}
      <path
        d="M 17.5 29.5 A 12 12 0 0 1 33 17"
        fill="none"
        stroke="#F2B134"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* repère de localisation */}
      <g transform="translate(31 14)">
        <path
          d="M0 6 C-4 6 -6.5 3.6 -6.5 0.5 C-6.5 -2.2 -4 -4.5 0 -4.5 C4 -4.5 6.5 -2.2 6.5 0.5 C6.5 3.6 4 6 0 6 Z"
          fill="#FAF8F2"
          transform="translate(0 -1.5) scale(0.85) translate(1.2 2.5)"
        />
        <circle cx="0" cy="-1" r="1.8" fill="#0B5D4B" />
      </g>
    </svg>
  );
}
