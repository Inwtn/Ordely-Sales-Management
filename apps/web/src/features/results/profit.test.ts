import { describe, expect, it } from 'vitest';
import { bestFigure } from './profit';

describe('bestFigure', () => {
  it('prefers the realized value and always names it', () => {
    expect(bestFigure('10', '12')).toEqual({ minor: '10', kind: 'realizado' });
    expect(bestFigure(null, '12')).toEqual({ minor: '12', kind: 'estimado' });
    expect(bestFigure(null, null)).toEqual({ minor: null, kind: 'estimado' });
    expect(bestFigure('0', null)).toEqual({ minor: '0', kind: 'realizado' });
  });
});
