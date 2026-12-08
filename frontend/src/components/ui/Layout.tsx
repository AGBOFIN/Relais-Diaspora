import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Logo } from './Logo';

export interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
  badge?: number;
  /** Action centrale mise en valeur (ex. « Nouvelle demande »). */
  primary?: boolean;
}

interface Pill {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Pilule active unique qui glisse d'un onglet à l'autre.
 * Mesurée via getBoundingClientRect (robuste portrait/paysage,
 * redimensionnement, sidebar verticale). Sans animation sous
 * prefers-reduced-motion.
 */
function useSlidingPill(deps: unknown[]) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<Pill | null>(null);

  const update = () => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const active = wrap.querySelector<HTMLElement>('a[aria-current="page"]');
    if (!active) {
      setPill(null);
      return;
    }
    const wr = wrap.getBoundingClientRect();
    const ar = active.getBoundingClientRect();
    setPill({
      left: ar.left - wr.left,
      top: ar.top - wr.top,
      width: ar.width,
      height: ar.height,
    });
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(update, deps);

  useEffect(() => {
    window.addEventListener('resize', update);
    const ro = new ResizeObserver(update);
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => {
      window.removeEventListener('resize', update);
      ro.disconnect();
    };
  }, []);

  return { wrapRef, pill };
}

function Badge({ count }: { count: number }) {
  return (
    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold leading-none text-white">
      {count > 9 ? '9+' : count}
      <span className="sr-only">
        {' '}
        notification{count > 1 ? 's' : ''} non lue{count > 1 ? 's' : ''}
      </span>
    </span>
  );
}

const pillStyle = (pill: Pill | null): CSSProperties => ({
  left: pill?.left ?? 0,
  top: pill?.top ?? 0,
  width: pill?.width ?? 0,
  height: pill?.height ?? 0,
  opacity: pill ? 1 : 0,
});

/** Barre inférieure flottante (mobile + paysage téléphone). */
function MobileNav({ items }: { items: NavItem[] }) {
  const location = useLocation();
  const { wrapRef, pill } = useSlidingPill([location.pathname]);
  // Clavier virtuel : si le viewport visuel perd > 150 px de hauteur,
  // la barre se replie pour ne pas recouvrir le champ actif.
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => setKeyboardOpen(window.innerHeight - vv.height > 150);
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, []);

  const regular = items.filter((i) => !i.primary);
  const primary = items.find((i) => i.primary);
  const mid = Math.ceil(regular.length / 2);
  const leftItems = regular.slice(0, mid);
  const rightItems = regular.slice(mid);
  // Centrage du FAB : les flex gauche/droite sont croisés pour que la
  // colonne centrale tombe exactement au milieu (ex. client 2+1 items).
  const leftFlex = primary ? Math.max(rightItems.length, 1) : 1;
  const rightFlex = primary ? Math.max(leftItems.length, 1) : 1;

  return (
    <nav
      aria-label="Navigation principale"
      className={`fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2 transition-all duration-200 motion-reduce:transition-none lg:hidden ${
        keyboardOpen ? 'pointer-events-none translate-y-[120%] opacity-0' : 'translate-y-0 opacity-100'
      }`}
    >
      <div
        ref={wrapRef}
        className="relative mx-auto w-full max-w-md rounded-[1.5rem] border border-ligne/70 bg-white/85 shadow-[0_10px_35px_-12px_rgb(18_48_42/0.25)] backdrop-blur-xl"
      >
        {/* Pilule active : glisse d'un onglet à l'autre. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute rounded-full bg-vert/10 transition-[left,top,width,height] duration-300 ease-out motion-reduce:transition-none"
          style={pillStyle(pill)}
        />
        <ul className="relative z-10 flex items-stretch">
          {leftItems.map((item) => (
            <li key={item.to} className="flex-1" style={{ flex: leftFlex }}>
              <MobileItem item={item} />
            </li>
          ))}
          {/* Emplacement réservé à l'action centrale (FAB en absolute). */}
          {primary && <li className="flex-1" aria-hidden="true" />}
          {rightItems.map((item) => (
            <li key={item.to} className="flex-1" style={{ flex: rightFlex }}>
              <MobileItem item={item} />
            </li>
          ))}
        </ul>
        {primary && (
          <div className="pointer-events-none absolute inset-y-0 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center">
            <NavLink
              to={primary.to}
              end={primary.end}
              aria-label={primary.label}
              className="pointer-events-auto flex h-full w-20 flex-col items-center justify-start"
            >
              {({ isActive }) => (
                <>
                  <span
                    aria-hidden="true"
                    className={`-mt-7 flex h-12 w-12 -translate-y-1 items-center justify-center rounded-full text-white shadow-lg ring-4 ring-white/90 transition-transform duration-150 active:scale-90 motion-reduce:transition-none ${
                      isActive ? 'bg-vert-fonce' : 'bg-gradient-to-br from-vert to-vert-fonce'
                    }`}
                  >
                    {primary.icon}
                  </span>
                  <span
                    className={`mt-auto pb-1.5 text-[10px] font-semibold ${
                      isActive ? 'text-vert' : 'text-vert/80'
                    }`}
                  >
                    {primary.label}
                  </span>
                </>
              )}
            </NavLink>
          </div>
        )}
      </div>
    </nav>
  );
}

function MobileItem({ item }: { item: NavItem }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        `relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[11px] font-medium transition-colors ${
          isActive ? 'text-vert' : 'text-gris-clair'
        }`
      }
    >
      {() => (
        <>
          <span aria-hidden="true" className="relative flex leading-none">
            <span className="flex transition-transform duration-150 active:scale-75 motion-reduce:transition-none">
              {item.icon}
            </span>
            {item.badge !== undefined && item.badge > 0 && <Badge count={item.badge} />}
          </span>
          {item.label}
        </>
      )}
    </NavLink>
  );
}

/** Barre latérale (≥ 768 px) : même configuration, présentation verticale. */
function SideNav({ items }: { items: NavItem[] }) {
  const location = useLocation();
  const { wrapRef, pill } = useSlidingPill([location.pathname]);

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-ligne/70 bg-white/75 backdrop-blur-xl lg:flex">
      <div className="flex h-16 items-center border-b border-ligne/60 px-5">
        <Logo size={44} />
      </div>
      <div ref={wrapRef} className="relative flex-1 overflow-y-auto px-3 py-4">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute rounded-2xl bg-vert/10 transition-[left,top,width,height] duration-300 ease-out motion-reduce:transition-none"
          style={pillStyle(pill)}
        />
        <nav aria-label="Navigation principale">
          <ul className="relative z-10 flex flex-col gap-1">
            {items.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-11 items-center gap-3 rounded-2xl px-3.5 text-sm font-medium transition-colors ${
                    item.primary
                      ? 'justify-center bg-vert text-white shadow-md hover:bg-vert-fonce'
                      : isActive
                        ? 'text-vert'
                        : 'text-gris hover:bg-creme'
                  }`
                }
              >
                {() => (
                  <>
                    <span aria-hidden="true" className="relative flex shrink-0">
                      {item.icon}
                      {!item.primary && item.badge !== undefined && item.badge > 0 && (
                        <Badge count={item.badge} />
                      )}
                    </span>
                    {item.label}
                  </>
                )}
              </NavLink>
            </li>
            ))}
          </ul>
        </nav>
      </div>
      <p className="px-5 pb-5 text-[11px] leading-snug text-gris-clair">
        Aucune coordonnée échangée entre les parties.
      </p>
    </aside>
  );
}

export function Layout({ items }: { items: NavItem[] }) {
  const location = useLocation();
  return (
    <div className="min-h-dvh">
      {/* Lien d'évitement : premier arrêt de tabulation. */}
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-encre focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white"
      >
        Aller au contenu
      </a>

      {/* En-tête mobile (le logo vit dans la sidebar sur desktop). */}
      <header className="sticky top-0 z-40 border-b border-ligne bg-creme/95 pt-[env(safe-area-inset-top)] backdrop-blur lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Logo size={48} />
        </div>
      </header>

      <SideNav items={items} />

      <main
        id="contenu"
        className="mx-auto w-full max-w-lg px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] pt-5 sm:max-w-2xl lg:ml-60 lg:max-w-3xl lg:pb-12 lg:pl-8 lg:pr-8"
      >
        {/* key=pathname : fondu + léger glissement à chaque navigation. */}
        <div key={location.pathname} className="animate-page">
          <Outlet />
        </div>
      </main>

      <MobileNav items={items} />
    </div>
  );
}

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-10">
      <div className="mb-8 flex flex-col items-center gap-3 text-center">
        <Logo size={56} />
        <h1 className="font-display text-2xl font-bold text-encre">Relais Diaspora</h1>
        <p className="text-sm text-gris">
          Des courses et services au pays, suivis et payés depuis l'étranger — sans jamais échanger
          de contacts.
        </p>
      </div>
      {children}
    </div>
  );
}
