import { NavLink, Outlet } from 'react-router-dom';
import { Logo } from './Logo';

export interface NavItem {
  to: string;
  label: string;
  icon: string;
  end?: boolean;
}

export function Layout({ items }: { items: NavItem[] }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col sm:max-w-2xl">
      <header className="sticky top-0 z-40 border-b border-ligne bg-creme/95 backdrop-blur">
        <div className="flex h-14 items-center justify-between px-4">
          <Logo />
          <span className="font-display text-sm font-bold tracking-tight text-vert">
            Relais Diaspora
          </span>
        </div>
      </header>
      <main id="contenu" className="flex-1 px-4 pb-28 pt-5">
        <Outlet />
      </main>
      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-ligne bg-white/95 backdrop-blur"
      >
        <ul className="mx-auto flex max-w-lg">
          {items.map((item) => (
            <li key={item.to} className="flex-1">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                    isActive ? 'text-vert' : 'text-gris'
                  }`
                }
              >
                <span aria-hidden="true" className="text-lg leading-none">
                  {item.icon}
                </span>
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-10">
      <div className="mb-8 flex flex-col items-center gap-3 text-center">
        <Logo size={56} />
        <h1 className="font-display text-2xl font-bold text-encre">Relais Diaspora</h1>
        <p className="text-sm text-gris">
          Des courses et services au pays, suivis et payés depuis l'étranger — sans jamais
          échanger de contacts.
        </p>
      </div>
      {children}
    </div>
  );
}
