import { describe, expect, it } from 'vitest';
import { businessDay, monthDates, monthInstants, shiftMonth } from './business-time.js';

describe('business time', () => {
  it('uses the day in Brazil, not in UTC', () => {
    expect(businessDay(new Date('2026-12-01T02:59:00Z'))).toBe('2026-11-30');
    expect(businessDay(new Date('2026-12-01T03:00:00Z'))).toBe('2026-12-01');
  });

  it('walks months across years', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  });

  it('bounds a month for instants and for plain dates', () => {
    expect(monthInstants('2026-12').gte.toISOString()).toBe('2026-12-01T03:00:00.000Z');
    expect(monthInstants('2026-12').lt.toISOString()).toBe('2027-01-01T03:00:00.000Z');
    expect(monthDates('2026-12').gte.toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });
});
