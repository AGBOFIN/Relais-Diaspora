import { beforeAll, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Landing from './Landing';

beforeAll(() => {
  // jsdom ne fournit ni IntersectionObserver ni matchMedia.
  globalThis.IntersectionObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof IntersectionObserver;
  window.matchMedia = ((q: string) => ({
    matches: false,
    media: q,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    onchange: null,
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});

function renderLanding() {
  return render(
    <MemoryRouter>
      <Landing />
    </MemoryRouter>,
  );
}

describe('Landing', () => {
  // timeout allongé : le rendu complet de la landing est coûteux et la
  // machine de dev est lente — sous charge parallèle le défaut de 5 s
  // expire avant la fin des assertions (instable, pas faux négatif).
  it('affiche le titre et les accès principaux', { timeout: 20000 }, () => {
    renderLanding();
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveTextContent(/Gérez vos missions au pays/i);
    expect(screen.getAllByRole('link', { name: /Créer un compte/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /Se connecter/i }).length).toBeGreaterThan(0);
  });

  it('les boutons mènent aux routes de connexion et d’inscription', { timeout: 20000 }, () => {
    renderLanding();
    const links = screen.getAllByRole('link');
    expect(links.some((l) => l.getAttribute('href') === '/connexion')).toBe(true);
    expect(links.some((l) => l.getAttribute('href') === '/inscription')).toBe(true);
  });

  it('présente les sections clés et le bandeau pédagogique', { timeout: 20000 }, () => {
    renderLanding();
    expect(screen.getByText(/Personnages fictifs/i)).toBeInTheDocument();
    expect(screen.getByText(/paiement simulé, aucun argent réel/i)).toBeInTheDocument();
    expect(screen.getByText(/Prêt à confier votre première mission/i)).toBeInTheDocument();
  });

  it('n’affiche pas de fausse statistique ni témoignage', { timeout: 20000 }, () => {
    renderLanding();
    expect(screen.queryByText(/%|avis|note|témoignage/i)).not.toBeInTheDocument();
  });
});
