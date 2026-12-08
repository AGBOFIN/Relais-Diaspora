import type { ReactNode } from 'react';
import { Logo } from './Logo';
import {
  IconChat,
  IconHome,
  IconLock,
  IconPackage,
  IconPin,
  IconPlane,
} from './icons';

// Tuiles d'icônes flottant autour du logo : position + délai propres à
// chacune pour un mouvement doux et désynchronisé.
const FLOATERS: {
  Icon: (p: { className?: string }) => ReactNode;
  className: string;
  delay: string;
}[] = [
  { Icon: IconPackage, className: 'left-[8%] top-[16%]', delay: '0s' },
  { Icon: IconHome, className: 'right-[9%] top-[12%]', delay: '-1.4s' },
  { Icon: IconPin, className: 'left-[14%] bottom-[30%]', delay: '-2.6s' },
  { Icon: IconChat, className: 'right-[13%] bottom-[34%]', delay: '-0.9s' },
  { Icon: IconLock, className: 'left-[30%] top-[8%]', delay: '-3.4s' },
  { Icon: IconPlane, className: 'right-[30%] top-[6%]', delay: '-2s' },
];

// Illustration originale : trajectoire diaspora (traits pointillés),
// colis, bulle de discussion protégée et repère — aucun personnage.
function DiasporaArt() {
  return (
    <svg
      viewBox="0 0 320 170"
      className="w-full max-w-sm"
      role="img"
      aria-label="Illustration : un colis confié à un proche au pays, suivi à distance"
    >
      {/* Trajectoire pointillée entre l'étranger et le pays */}
      <path
        d="M18 128 C 80 60, 150 40, 214 62 S 292 118, 306 96"
        fill="none"
        stroke="rgba(255,255,255,0.55)"
        strokeWidth="2.5"
        strokeDasharray="1 9"
        strokeLinecap="round"
      />
      {/* Colis */}
      <g transform="translate(120 78)">
        <rect x="0" y="10" width="52" height="44" rx="7" fill="#fff7ec" />
        <path d="M0 20 L26 38 L52 20" fill="none" stroke="#c2410c" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M26 10 V38" stroke="#c2410c" strokeWidth="4" strokeLinecap="round" />
        <rect x="-4" y="6" width="60" height="8" rx="4" fill="#f2b134" />
      </g>
      {/* Bulle de discussion avec bouclier */}
      <g transform="translate(196 18)">
        <rect x="0" y="0" width="86" height="52" rx="14" fill="#fff7ec" />
        <path d="M22 52 l-4 12 14-12 z" fill="#fff7ec" />
        <path
          d="M43 12 l4.5 9 9.8 1.2 -7.2 6.7 1.9 9.7 -8.9 -4.9 -8.9 4.9 1.9 -9.7 -7.2 -6.7 9.8 -1.2 z"
          fill="#f2b134"
        />
        <path d="M30 34 h26 M30 42 h18" stroke="#c2410c" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
      </g>
      {/* Repère d'arrivée */}
      <g transform="translate(268 118)">
        <path d="M0 -22 C 12 -22 20 -14 20 -4 C 20 8 8 20 0 28 C -8 20 -20 8 -20 -4 C -20 -14 -12 -22 0 -22 Z" fill="#fff7ec" />
        <circle cx="0" cy="-4" r="7" fill="#c2410c" />
      </g>
      {/* Petit avion sur la trajectoire */}
      <g transform="translate(160 44) rotate(-18)" opacity="0.9">
        <path
          d="M0 0 L22 -7 L8 0 L22 7 Z"
          fill="#fff7ec"
        />
      </g>
    </svg>
  );
}

// Coquille des écrans d'authentification (connexion, inscription, OTP) :
// en-tête en dégradé avec tuiles d'icônes flottantes et illustration,
// puis feuille claire aux coins arrondis qui monte du bas.
export function AuthScaffold({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <div className="relative overflow-hidden bg-gradient-to-br from-orange-vif via-orange to-orange-fonce pb-16 pt-10">
        {/* Halo décoratif */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-16 h-72 w-72 rounded-full bg-black/10"
        />

        {FLOATERS.map(({ Icon, className, delay }, i) => (
          <span
            key={i}
            aria-hidden="true"
            className={`absolute flex h-11 w-11 animate-float items-center justify-center rounded-2xl bg-white/90 text-vert shadow-lift ${className}`}
            style={{ animationDelay: delay }}
          >
            <Icon className="h-5 w-5" />
          </span>
        ))}

        <div className="relative mx-auto flex w-full max-w-md flex-col items-center gap-5 px-6">
          <div className="rounded-3xl bg-white/95 p-3 shadow-lift">
            <Logo size={56} />
          </div>
          <DiasporaArt />
        </div>
      </div>

      <div className="relative z-10 mx-auto -mt-9 flex w-full max-w-md flex-1 flex-col rounded-t-[2rem] bg-creme px-5 pb-10 pt-7 shadow-lift animate-sheet-up sm:max-w-lg">
        {children}
      </div>
    </div>
  );
}
