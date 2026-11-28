import { describe, expect, it } from 'vitest';
import { type PendingDemand, acquisitionState, planAllocation } from './index.js';

const demand = (itemId: string, orderNumber: number, day: number, quantity: number) => ({
  itemId,
  orderNumber,
  confirmedAt: new Date(Date.UTC(2026, 10, day)),
  pendingQuantity: quantity,
});

const joaoMariaPedro: PendingDemand[] = [
  demand('pedro', 3, 3, 3),
  demand('joao', 1, 1, 2),
  demand('maria', 2, 2, 1),
];

describe('planAllocation', () => {
  it('serves the oldest orders first (PRODUCT §6.6 example)', () => {
    expect(planAllocation(joaoMariaPedro, 5)).toEqual([
      { itemId: 'joao', quantity: 2 },
      { itemId: 'maria', quantity: 1 },
      { itemId: 'pedro', quantity: 2 },
    ]);
  });

  it('breaks ties by order number', () => {
    const plan = planAllocation([demand('b', 8, 1, 1), demand('a', 7, 1, 1)], 1);
    expect(plan).toEqual([{ itemId: 'a', quantity: 1 }]);
  });

  it('never allocates more than the demand', () => {
    const allocated = planAllocation(joaoMariaPedro, 100).reduce((sum, a) => sum + a.quantity, 0);
    expect(allocated).toBe(6);
  });

  it('skips items without pending demand', () => {
    expect(planAllocation([demand('done', 1, 1, 0)], 4)).toEqual([]);
  });

  it.each([-1, 1.5])('rejects %s available units', (quantity) => {
    expect(() => planAllocation(joaoMariaPedro, quantity)).toThrow(RangeError);
  });
});

describe('acquisitionState', () => {
  const state = (bought: number, markedUnavailable = false) =>
    acquisitionState({ needed: 6, bought, markedUnavailable });

  it('derives the state from quantities', () => {
    expect(state(0)).toBe('not_bought');
    expect(state(5)).toBe('partially_bought');
    expect(state(6)).toBe('bought');
    expect(state(7)).toBe('bought');
  });

  it('lets the unavailable mark win', () => {
    expect(state(2, true)).toBe('unavailable');
  });
});
