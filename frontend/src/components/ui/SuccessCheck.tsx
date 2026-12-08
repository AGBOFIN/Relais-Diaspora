// Coche de réussite animée (paiement clôturé, OTP validé, envoi confirmé).
// SVG inline : cercle + tracé, animation CSS pure (transform/opacity).
export function SuccessCheck({
  label,
  size = 56,
}: {
  label?: string;
  size?: number;
}) {
  return (
    <span className="inline-flex flex-col items-center gap-2" role="status">
      <svg
        width={size}
        height={size}
        viewBox="0 0 52 52"
        aria-hidden="true"
        className="animate-check"
      >
        <circle
          cx="26"
          cy="26"
          r="24"
          fill="none"
          stroke="var(--color-vert)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="151"
          strokeDashoffset="151"
          style={
            {
              '--dash': '151',
              animation: 'draw-line 0.5s ease-out 0.1s forwards',
            } as React.CSSProperties
          }
        />
        <path
          d="M15 27 l7.5 7.5 L37 20"
          fill="none"
          stroke="var(--color-vert)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="30"
          strokeDashoffset="30"
          style={
            {
              '--dash': '30',
              animation: 'draw-line 0.3s ease-out 0.45s forwards',
            } as React.CSSProperties
          }
        />
      </svg>
      {label && <span className="text-sm font-semibold text-vert">{label}</span>}
    </span>
  );
}
