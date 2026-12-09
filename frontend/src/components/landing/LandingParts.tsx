import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Logo } from '../ui/Logo';
import { InstallButton } from '../InstallButton';
import {
  IconPackage,
  IconHome,
  IconPin,
  IconChat,
  IconLock,
  IconPhone,
  IconCamera,
  IconCard,
  IconDownload,
  IconShare,
  IconUser,
  IconClipboardList,
  IconPlane,
  IconShield,
} from '../ui/icons';

/* ---------- Révélation au défilement ---------- */
export function Reveal({ children, className = '', delay = 0, as: Tag = 'div' }: { children: ReactNode; className?: string; delay?: number; as?: 'div' | 'li' }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && el.classList.add('is-visible')),
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    <Tag ref={ref as any} className={`reveal ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </Tag>
  );
}

/* Carte qui active ses micro-démos une fois visible. */
export function DemoCard({ title, children, className = '', demo }: { title: string; children: ReactNode; className?: string; demo?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && el.classList.add('demo-live')),
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`demo-anim glass rounded-[2rem] p-6 ${className}`}>
      <h3 className="font-display text-lg font-bold tracking-tight text-encre">{title}</h3>
      {demo && <div className="demo-anim mt-3">{demo}</div>}
      {children && <div className="mt-3 text-sm leading-relaxed text-gris">{children}</div>}
    </div>
  );
}

/* ---------- Héros : rail vitré animé (SVG + CSS, zéro bitmap) ---------- */
const RAIL_PATH =
  'M -40 120 C 120 20, 260 190, 420 90 S 640 10, 760 110 S 980 190, 1100 90';

function Tile({ Icon, className, dur, delay, rev }: { Icon: (p: { className?: string }) => ReactNode; className?: string; dur: number; delay: number; rev?: boolean }) {
  return (
    <span
      data-anim
      className={`rail-tile ${rev ? 'rev' : ''} flex h-12 w-12 items-center justify-center rounded-2xl border border-white/60 bg-white/70 text-vert shadow-lift backdrop-blur-md ${className ?? ''}`}
      style={{ offsetPath: `path('${RAIL_PATH}')`, animationDuration: `${dur}s`, animationDelay: `${delay}s` }}
    >
      <Icon className="h-6 w-6" />
    </span>
  );
}

export function HeroRail() {
  return (
    <div className="relative mx-auto h-56 w-full max-w-xl overflow-hidden sm:h-64" aria-hidden="true">
      <svg viewBox="0 0 1100 220" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
        <path d={RAIL_PATH} fill="none" stroke="rgb(18 48 42 / 0.18)" strokeWidth="10" strokeLinecap="round" />
        <path d={RAIL_PATH} fill="none" stroke="rgb(255 255 255 / 0.8)" strokeWidth="4" strokeLinecap="round" strokeDasharray="2 14" />
      </svg>
      <Tile Icon={IconPackage} dur={22} delay={0} />
      <Tile Icon={IconHome} dur={22} delay={-7} rev />
      <Tile Icon={IconPin} dur={26} delay={-13} />
      <Tile Icon={IconChat} dur={26} delay={-4} rev />
      <Tile Icon={IconLock} dur={22} delay={-15} />
      <Tile Icon={IconPhone} dur={26} delay={-20} rev />
      <Tile Icon={IconCard} dur={22} delay={-10} />
    </div>
  );
}

/* ---------- Micro-démos des cartes bento ---------- */

export function DemoProblem() {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2 rounded-xl bg-white/70 px-3 py-2 text-xs text-gris">
        <IconUser className="h-4 w-4 text-gris-clair" /> Votre proche relaie les nouvelles…
      </div>
      <div className="flex items-center gap-2 rounded-xl bg-white/70 px-3 py-2 text-xs text-gris">
        <IconChat className="h-4 w-4 text-gris-clair" /> …sur WhatsApp, en retard…
      </div>
      <div className="flex items-center gap-2 rounded-xl bg-vert-doux px-3 py-2 text-xs font-semibold text-vert-fonce">
        <IconClipboardList className="h-4 w-4" /> Ici : chaque étape est tracée en direct
      </div>
    </div>
  );
}

export function DemoTypes() {
  const items = [
    { Icon: IconPackage, label: 'Course' },
    { Icon: IconClipboardList, label: 'Service' },
    { Icon: IconHome, label: 'Maison vide' },
    { Icon: IconCard, label: 'Construction' },
  ];
  return (
    <div className="grid grid-cols-4 gap-2">
      {items.map(({ Icon, label }, i) => (
        <div key={label} className="tile-pop flex flex-col items-center gap-1.5 rounded-2xl bg-white/70 px-1 py-3" style={{ animationDelay: `${i * 0.35}s` }}>
          <Icon className="h-6 w-6 text-vert" />
          <span className="text-center text-[11px] font-semibold leading-tight text-gris">{label}</span>
        </div>
      ))}
    </div>
  );
}

export function DemoTimeline() {
  const steps = ['Reçue', 'En cours', 'Preuve', 'Terminée'];
  return (
    <div>
      <div className="relative h-2 rounded-full bg-ligne">
        <div data-anim className="demo-fill absolute inset-0 rounded-full bg-vert" />
      </div>
      <div className="mt-3 flex justify-between">
        {steps.map((s) => (
          <span key={s} className="text-[11px] font-semibold text-gris">{s}</span>
        ))}
      </div>
    </div>
  );
}

export function DemoMask() {
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-white/70 p-3 text-xs">
      <p className="text-gris">« Envoie-moi ton numéro, on s’appelle »</p>
      <p data-anim className="demo-mask font-mono font-semibold text-encre">+228 90 12 34 56</p>
      <p className="font-semibold text-vert-fonce">→ coordonnée masquée automatiquement</p>
    </div>
  );
}

export function DemoEscrow() {
  const states = ['Séquestre', 'Versement', 'Confirmation'];
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        {states.map((s, i) => (
          <span
            key={s}
            data-anim
            className="seq-step flex-1 rounded-xl bg-white/70 px-2 py-2 text-center text-[11px] font-bold text-gris"
            style={{ animation: `seq-spot 6s ease-in-out ${i * 2}s infinite` }}
          >
            {s}
          </span>
        ))}
      </div>
      <p className="text-[11px] text-gris-clair">Paiement simulé — aucun argent réel n’est manipulé.</p>
    </div>
  );
}

export function DemoCall() {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white/70 p-3">
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-vert-doux text-vert">
        <IconPhone className="h-4 w-4" />
      </span>
      <div className="flex h-8 flex-1 items-center justify-center gap-1">
        {[0.9, 0.5, 1.1, 0.7, 0.4, 0.9, 0.6, 0.8, 0.45, 1, 0.6, 0.75].map((d, i) => (
          <span
            key={i}
            data-anim
            className="wave-bar h-full w-1.5 rounded-full bg-vert"
            style={{ animationDelay: `${i * 0.09}s`, animationDuration: `${d}s` }}
          />
        ))}
      </div>
      <span className="text-[11px] font-semibold text-gris">pseudonyme</span>
    </div>
  );
}

export function DemoProofs() {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-vert-doux text-vert">
        <IconCamera className="h-6 w-6" />
      </span>
      <div className="flex gap-1.5">
        {'4821'.split('').map((d, i) => (
          <span key={i} data-anim className="code-blink flex h-9 w-8 items-center justify-center rounded-lg border border-ligne bg-white font-display text-sm font-bold text-encre" style={{ animationDelay: `${i * 0.4}s` }}>
            {d}
          </span>
        ))}
      </div>
      <span className="text-[11px] font-semibold text-gris">code de remise</span>
    </div>
  );
}

export function DemoOffline() {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white/70 p-3">
      <IconDownload className="h-6 w-6 text-vert" />
      <p className="text-xs font-medium text-gris">3 missions consultables sans réseau</p>
      <span data-anim className="sync-dot ml-auto h-2.5 w-2.5 rounded-full bg-vert" />
    </div>
  );
}

/* ---------- Profils ---------- */
const profiles = [
  {
    name: 'Akouvi',
    role: 'Cliente à l’étranger',
    Icon: IconPlane,
    points: ['Commande courses et services au Togo', 'Suit chaque étape depuis Paris', 'Paie sans jamais donner son numéro'],
  },
  {
    name: 'Kofi',
    role: 'Livreur au Togo',
    Icon: IconPackage,
    points: ['Voit les demandes près de chez lui', 'Propose son prix et son délai', 'Est payé après confirmation, sans révéler ses coordonnées'],
  },
  {
    name: 'Responsable plateforme',
    role: 'Équipe Relais',
    Icon: IconShield,
    points: ['Vérifie les intervenants', 'Traite les litiges', 'Garantit la qualité du service'],
  },
];

export function Profiles() {
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {profiles.map(({ name, role, Icon, points }) => (
        <Reveal key={name} className="glass rounded-[2rem] p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-vert-doux text-vert">
              <Icon className="h-6 w-6" />
            </span>
            <div>
              <p className="font-display text-lg font-bold tracking-tight text-encre">{name}</p>
              <p className="text-xs font-semibold text-gris">{role}</p>
            </div>
          </div>
          <ul className="mt-4 space-y-2 text-sm text-gris">
            {points.map((p) => (
              <li key={p} className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-or" />
                {p}
              </li>
            ))}
          </ul>
        </Reveal>
      ))}
    </div>
  );
}

/* ---------- Installation ---------- */
export function InstallSection() {
  const [tab, setTab] = useState<'iphone' | 'android' | 'desktop'>('iphone');
  const [installed] = useState(
    () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as { standalone?: boolean }).standalone === true,
  );

  const tabs = [
    { id: 'iphone' as const, label: 'iPhone', steps: ['Ouvrez Relais Diaspora dans Safari', 'Touchez Partager', 'Choisissez « Sur l’écran d’accueil »'] },
    { id: 'android' as const, label: 'Android', steps: ['Ouvrez Relais Diaspora dans Chrome', 'Touchez le menu ⋮', 'Choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil »'] },
    { id: 'desktop' as const, label: 'Ordinateur', steps: ['Ouvrez Relais Diaspora dans Chrome ou Edge', 'Cliquez sur l’icône d’installation dans la barre d’adresse', 'L’application s’installe comme un programme'] },
  ];
  const active = tabs.find((t) => t.id === tab)!;

  return (
    <div className="glass rounded-[2rem] p-6 sm:p-8">
      {!installed && (
        <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Plateforme">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`min-h-11 rounded-full px-5 text-sm font-bold transition-colors ${
                tab === t.id ? 'bg-vert text-white' : 'bg-white/70 text-gris hover:bg-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      {installed ? (
        <p className="flex items-center gap-2 text-sm font-semibold text-vert-fonce">
          <IconDownload className="h-5 w-5" /> L’application est déjà installée sur cet appareil.
        </p>
      ) : (
        <>
          <ol className="space-y-2.5">
            {active.steps.map((s, i) => (
              <li key={s} className="flex items-center gap-3 text-sm text-encre">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-or-doux font-display text-xs font-bold text-orange-fonce">
                  {i + 1}
                </span>
                {s}
              </li>
            ))}
          </ol>
          {tab === 'iphone' && (
            <p className="mt-4 flex items-center gap-2 rounded-xl bg-or-doux px-3 py-2 text-xs font-semibold text-orange-fonce">
              <IconShare className="h-4 w-4" /> Partager puis « Sur l’écran d’accueil »
            </p>
          )}
          <div className="mt-5">
            <InstallButton className="w-full sm:w-auto" />
          </div>
        </>
      )}
    </div>
  );
}

/* ---------- Pied de page ---------- */
export function LandingFooter() {
  return (
    <footer className="mt-20 border-t border-encre/10 pt-8">
      <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <Logo size={36} />
        <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-medium text-gris" aria-label="Pied de page">
          <a href="#fonctionnement" className="hover:text-vert">Comment ça marche</a>
          <a href="#services" className="hover:text-vert">Services</a>
          <a href="#securite" className="hover:text-vert">Sécurité</a>
          <a href="#installer" className="hover:text-vert">Installer</a>
          <a href="/confidentialite" className="hover:text-vert">Confidentialité</a>
        </nav>
        <p className="text-center text-xs text-gris sm:text-right">
          Projet pédagogique : paiement simulé, aucun argent réel.
        </p>
      </div>
    </footer>
  );
}
