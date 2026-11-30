import { describe, expect, it } from 'vitest';
import { change } from './change';

describe('change', () => {
  it('compares with the previous value', () => {
    expect(change('150', '100')).toBe(50);
    expect(change('75', '100')).toBe(-25);
    expect(change('100', '100')).toBe(0);
  });

  it('treats a smaller loss as an improvement', () => {
    expect(change('-50', '-100')).toBe(50);
    expect(change('100', '-100')).toBe(200);
  });

  it('has nothing to say without a base', () => {
    expect(change('100', '0')).toBeNull();
  });
});
