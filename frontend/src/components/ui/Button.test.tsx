import { describe, expect, it } from 'vitest';
import { detectContact } from '../../mocks/handlers';
import { Button } from './Button';
import { render, screen } from '@testing-library/react';

describe('detectContact (règle métier n°1)', () => {
  it('bloque un numéro de téléphone', () => {
    expect(detectContact('Appelle-moi au +228 90 12 34 56').blocked).toBe(true);
  });
  it('bloque un e-mail', () => {
    expect(detectContact('Écris-moi sur contact@exemple.com').blocked).toBe(true);
  });
  it('bloque une demande de contournement', () => {
    expect(detectContact('On peut se parler hors de la plateforme ?').blocked).toBe(true);
  });
  it('laisse passer un prix et des quantités', () => {
    expect(detectContact('12 500 FCFA pour 3 kg de riz, livraison à 14 h').blocked).toBe(false);
  });
});

describe('Button', () => {
  it('se désactive pendant le chargement', () => {
    render(<Button loading>Payer</Button>);
    const btn = screen.getByRole('button', { name: /payer/i });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
  });
});
