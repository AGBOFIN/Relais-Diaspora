import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Stepper } from './Stepper';

const steps = [
  { key: 'a', label: 'Attribuée', done: true, at: '09:12' },
  { key: 'b', label: 'En cours', done: true, current: true, at: '09:40' },
  { key: 'c', label: 'Livrée', done: false },
];

describe('Stepper (frise)', () => {
  it('affiche toutes les étapes', () => {
    render(<Stepper steps={steps} title="Frise" />);
    expect(screen.getByText('Attribuée')).toBeInTheDocument();
    expect(screen.getByText('En cours')).toBeInTheDocument();
    expect(screen.getByText('Livrée')).toBeInTheDocument();
    expect(screen.getByText('09:12')).toBeInTheDocument();
  });
  it('est une liste ordonnée accessible', () => {
    render(<Stepper steps={steps} />);
    expect(screen.getByRole('list')).toBeInTheDocument();
  });
});
