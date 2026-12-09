import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Logo } from '../components/ui/Logo';
import { Button } from '../components/ui/Button';
import {
  DemoCard,
  DemoCall,
  DemoEscrow,
  DemoMask,
  DemoOffline,
  DemoProblem,
  DemoProofs,
  DemoTimeline,
  DemoTypes,
  HeroRail,
  InstallSection,
  LandingFooter,
  Profiles,
  Reveal,
} from '../components/landing/LandingParts';
import { IconPin, IconLock, IconArrowRight, IconMenu, IconX } from '../components/ui/icons';
import { getSession } from '../lib/session';

function homeFor(role: string): string {
  if (role === 'provider') return '/demandes';
  if (role === 'manager' || role === 'admin') return '/gestion';
  return '/missions';
}

const anchorLinks = [
  { href: '#fonctionnement', label: 'Comment ça marche' },
  { href: '#services', label: 'Services' },
  { href: '#securite', label: 'Sécurité' },
  { href: '#installer', label: 'Installer' },
];

const steps = [
  { n: '01', title: 'Publiez', text: 'Décrivez votre besoin en quelques minutes : course, service, maison vide ou construction.' },
  { n: '02', title: 'Choisissez une offre', text: 'Comparez prix et délais d’intervenants vérifiés, sans jamais voir leurs coordonnées.' },
  { n: '03', title: 'Suivez', text: 'Frise en direct, preuves photo et chat protégé : chaque étape est tracée.' },
  { n: '04', title: 'Payez et confirmez', text: 'Le paiement est séquestré puis libéré sur votre confirmation. Litige possible, reçu PDF.' },
];

function InlineIcon({ children }: { children: React.ReactNode }) {
  return (
    <span className="mx-1.5 inline-flex h-7 w-7 -translate-y-0.5 items-center justify-center rounded-lg bg-or-doux align-middle text-orange-fonce">
      {children}
    </span>
  );
}

export default function Landing() {
  const [menuOpen, setMenuOpen] = useState(false);
  const session = getSession();

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (session?.user) {
    return <Navigate to={homeFor(session.user.role)} replace />;
  }

  return (
    <div className="min-h-dvh bg-gradient-to-b from-creme via-[#f6f4ee] to-white text-encre">
      {/* ===== En-tête vitré ===== */}
      <header className="sticky top-0 z-40 border-b border-encre/5 bg-creme/70 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5">
          <Logo size={40} />
          <nav className="hidden items-center gap-7 text-sm font-semibold text-gris md:flex" aria-label="Navigation principale">
            {anchorLinks.map((l) => (
              <a key={l.href} href={l.href} className="transition-colors hover:text-vert">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <Link
              to="/connexion"
              className="hidden text-sm font-semibold text-gris transition-colors hover:text-vert sm:inline-flex min-h-11 items-center"
            >
              Se connecter
            </Link>
            <Link to="/inscription">
              <Button variant="gold">Créer un compte</Button>
            </Link>
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-encre md:hidden"
              aria-expanded={menuOpen}
              aria-controls="menu-mobile"
              aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <IconX className="h-6 w-6" /> : <IconMenu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Feuille mobile */}
        {menuOpen && (
          <div id="menu-mobile" className="border-t border-encre/5 bg-creme/95 px-5 pb-6 pt-3 backdrop-blur-xl md:hidden">
            <nav className="flex flex-col" aria-label="Menu mobile">
              {anchorLinks.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-11 items-center border-b border-encre/5 text-base font-semibold text-encre last:border-0"
                >
                  {l.label}
                </a>
              ))}
              <Link
                to="/connexion"
                onClick={() => setMenuOpen(false)}
                className="mt-3 flex min-h-11 items-center justify-center rounded-xl border border-vert/30 text-sm font-bold text-vert"
              >
                Se connecter
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-6xl px-5">
        {/* ===== Héros ===== */}
        <section className="grid items-center gap-10 pb-16 pt-12 sm:pt-20 lg:grid-cols-[1.05fr_1fr]">
          <Reveal>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-or/40 bg-or-doux px-4 py-1.5 text-xs font-semibold text-orange-fonce">
              <IconPin className="h-3.5 w-3.5" /> La diaspora relie le monde au Togo
            </p>
            <h1 className="font-display text-4xl font-bold tracking-tight text-balance leading-[1.08] text-encre sm:text-5xl lg:text-6xl">
              Gérez vos missions au pays,
              <br />
              depuis n’importe où
              <InlineIcon><IconLock className="h-4 w-4" /></InlineIcon>
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-gris">
              Commandez, suivez et payez en confiance des courses et services au Togo — sans
              jamais échanger vos contacts.
            </p>
            <div className="mt-9 flex flex-col gap-4 sm:flex-row sm:items-center">
              <Link to="/inscription">
                <Button variant="gold" size="lg" className="group w-full sm:w-auto">
                  Commencer
                  <IconArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                </Button>
              </Link>
              <a
                href="#fonctionnement"
                className="inline-flex min-h-11 items-center justify-center text-sm font-bold text-vert underline-offset-4 hover:underline"
              >
                Voir comment ça marche
              </a>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <HeroRail />
          </Reveal>
        </section>

        {/* ===== Bento ===== */}
        <section id="services" className="scroll-mt-24 pb-8">
          <Reveal>
            <h2 className="font-display text-3xl font-bold tracking-tight text-balance text-encre sm:text-4xl">
              Tout ce qu’il faut pour agir à distance
            </h2>
            <p className="mt-3 max-w-xl text-gris">
              Une seule plateforme pour décrire, comparer, suivre et payer — sans jamais donner
              votre numéro.
            </p>
          </Reveal>

          <div className="mt-10 grid gap-5 md:grid-cols-6">
            <Reveal className="md:col-span-4" delay={0}>
              <DemoCard title="Le problème, résolu" className="h-full" demo={<DemoProblem />}>
                Aujourd’hui, un proche sert d’intermédiaire, les nouvelles sont dispersées et
                l’argent part avant le travail. Ici, tout est tracé.
              </DemoCard>
            </Reveal>
            <Reveal className="md:col-span-2" delay={80}>
              <DemoCard title="Quatre types de demandes" className="h-full" demo={<DemoTypes />}>
                Course, service, maison vide, construction.
              </DemoCard>
            </Reveal>
            <Reveal className="md:col-span-2" delay={0}>
              <DemoCard title="Suivi en temps réel" demo={<DemoTimeline />}>
                Chaque étape s’affiche au fur et à mesure.
              </DemoCard>
            </Reveal>
            <Reveal className="md:col-span-2" delay={80}>
              <DemoCard title="Vos contacts restent privés" demo={<DemoMask />}>
                Coordonnées masquées automatiquement.
              </DemoCard>
            </Reveal>
            <Reveal className="md:col-span-2" delay={160}>
              <DemoCard title="Paiement en séquestre" demo={<DemoEscrow />}>
                Séquestre, versement, confirmation.
              </DemoCard>
            </Reveal>
            <Reveal className="md:col-span-2" delay={0}>
              <DemoCard title="Chat et appel sans numéro" demo={<DemoCall />}>
                Parlez sans révéler vos coordonnées.
              </DemoCard>
            </Reveal>
            <Reveal className="md:col-span-2" delay={80}>
              <DemoCard title="Preuves photo et code de remise" demo={<DemoProofs />}>
                Prouvez la livraison, encaissez sereinement.
              </DemoCard>
            </Reveal>
            <Reveal className="md:col-span-2" delay={160}>
              <DemoCard title="Fonctionne hors connexion" demo={<DemoOffline />}>
                Vos missions restent consultables sans réseau.
              </DemoCard>
            </Reveal>
          </div>
        </section>

        {/* ===== Comment ça marche ===== */}
        <section id="fonctionnement" className="scroll-mt-24 py-20">
          <Reveal>
            <h2 className="font-display text-3xl font-bold tracking-tight text-balance text-encre sm:text-4xl">
              Comment ça marche
            </h2>
          </Reveal>
          <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <Reveal key={s.n} as="li" delay={i * 80} className="glass h-full rounded-[2rem] p-6">
                <span className="font-display text-sm font-bold text-or">{s.n}</span>
                <h3 className="mt-2 font-display text-lg font-bold tracking-tight text-encre">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-gris">{s.text}</p>
              </Reveal>
            ))}
          </ol>
        </section>

        {/* ===== Sécurité ===== */}
        <section id="securite" className="scroll-mt-24 pb-8">
          <Reveal>
            <div className="glass rounded-[2rem] p-8 sm:p-10">
              <div className="grid items-center gap-8 lg:grid-cols-[1fr_auto]">
                <div>
                  <h2 className="font-display text-3xl font-bold tracking-tight text-balance text-encre">
                    La sécurité, au cœur de chaque échange
                  </h2>
                  <ul className="mt-5 grid gap-3 text-sm text-gris sm:grid-cols-2">
                    {[
                      'Coordonnées masquées dans le chat',
                      'Appel audio avec pseudonyme',
                      'Paiement séquestré jusqu’à confirmation',
                      'Intervenants vérifiés par l’équipe',
                      'Données protégées (loi togolaise 2019-014)',
                      'Suppression de compte à tout moment',
                    ].map((item) => (
                      <li key={item} className="flex gap-2.5">
                        <IconLock className="mt-0.5 h-4 w-4 shrink-0 text-vert" />
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
                <Link to="/inscription" className="shrink-0">
                  <Button variant="gold" size="lg">Commencer</Button>
                </Link>
              </div>
            </div>
          </Reveal>
        </section>

        {/* ===== Profils ===== */}
        <section className="py-16">
          <Reveal>
            <h2 className="font-display text-3xl font-bold tracking-tight text-balance text-encre sm:text-4xl">
              Pensé pour trois profils
            </h2>
            <p className="mt-2 text-sm font-semibold text-gris-clair">Personnages fictifs</p>
          </Reveal>
          <div className="mt-8">
            <Profiles />
          </div>
        </section>

        {/* ===== Installation ===== */}
        <section id="installer" className="scroll-mt-24 pb-8">
          <Reveal>
            <h2 className="font-display text-3xl font-bold tracking-tight text-balance text-encre sm:text-4xl">
              Installer l’application
            </h2>
            <p className="mt-3 max-w-xl text-gris">
              Relais Diaspora s’installe sur votre téléphone ou votre ordinateur comme une vraie
              application — elle fonctionne même avec une connexion faible.
            </p>
          </Reveal>
          <Reveal delay={100} className="mt-8">
            <InstallSection />
          </Reveal>
        </section>

        {/* ===== CTA final ===== */}
        <section className="pb-10 pt-10">
          <Reveal>
            <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-vert to-vert-fonce px-6 py-14 text-center text-white sm:px-12">
              <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-or/20 blur-3xl" />
              <h2 className="relative font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">
                Prêt à confier votre première mission ?
              </h2>
              <p className="relative mx-auto mt-4 max-w-md text-white/80">
                Créez votre compte en quelques minutes et passez votre première commande en toute
                confiance.
              </p>
              <Link to="/inscription" className="relative mt-8 inline-block">
                <Button variant="gold" size="lg">Créer un compte</Button>
              </Link>
            </div>
          </Reveal>
        </section>

        <LandingFooter />
      </main>
    </div>
  );
}
