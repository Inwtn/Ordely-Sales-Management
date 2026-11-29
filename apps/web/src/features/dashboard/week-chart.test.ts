import { describe, expect, it } from 'vitest';
import { niceCeiling } from './week-chart';

describe('niceCeiling', () => {
  it('rounds the chart scale up to a readable value', () => {
    expect([0, 1, 360, 6536, 10_000, 12_000].map(niceCeiling)).toEqual([
      1, 1, 400, 8000, 10_000, 15_000,
    ]);
  });
});
