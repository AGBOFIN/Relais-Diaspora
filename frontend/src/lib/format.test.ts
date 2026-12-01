import { describe, expect, it } from 'vitest';
import { formatXof, formatDelay } from './format';

describe('formatXof', () => {
  it('formate un entier FCFA sans décimales', () => {
    expect(formatXof(22000)).toBe('22 000 FCFA');
    expect(formatXof(0)).toBe('0 FCFA');
  });
  it('gère les valeurs nulles', () => {
    expect(formatXof(null)).toBe('—');
    expect(formatXof(undefined)).toBe('—');
  });
});

describe('formatDelay', () => {
  it('formate heures et jours', () => {
    expect(formatDelay(6)).toBe('6 h');
    expect(formatDelay(48)).toBe('2 jours');
    expect(formatDelay(24)).toBe('1 jour');
  });
});
