import { describe, expect, it } from 'vitest';
import { currentMonth, monthName, recentMonths } from './months';

describe('months', () => {
  it('uses the month in Brazil', () => {
    expect(currentMonth(new Date('2026-12-01T02:00:00Z'))).toBe('2026-11');
  });

  it('lists recent months across a year change', () => {
    expect(recentMonths(3, new Date('2027-01-15T12:00:00Z'))).toEqual([
      '2027-01',
      '2026-12',
      '2026-11',
    ]);
    expect(monthName('2026-11')).toBe('novembro de 2026');
  });
});
