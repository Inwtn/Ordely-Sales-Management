import { describe, expect, it } from 'vitest';
import type { PrototypeState } from './model';
import { reducer } from './reducer';
import { PROTOTYPE_NOW, buildSeed } from './seed';
import {
  allocatedQuantity,
  dashboard,
  leftoverQuantity,
  orderView,
  purchaseRows,
} from './selectors';

function expectInvariants(state: PrototypeState) {
  for (const item of state.orders.flatMap((order) => order.items)) {
    const allocated = allocatedQuantity(state, item.id);
    expect(allocated).toBeLessThanOrEqual(item.quantity);
    expect(item.deliveredQuantity).toBeLessThanOrEqual(allocated);
  }
  for (const product of state.products) {
    expect(leftoverQuantity(state, product.id)).toBeGreaterThanOrEqual(0);
  }
  for (const order of state.orders) {
    const view = orderView(state, order);
    expect(view.paidMinor <= view.totalMinor).toBe(true);
  }
}

describe('prototype seed', () => {
  const seed = buildSeed();

  it('has enough products to evaluate list density', () => {
    expect(purchaseRows(seed).length).toBeGreaterThanOrEqual(40);
  });

  it('respects the quantity and payment invariants', () => {
    expectInvariants(seed);
  });

  it('covers every acquisition state', () => {
    const states = new Set(purchaseRows(seed).map((row) => row.state));
    expect(states).toEqual(new Set(['not_bought', 'partially_bought', 'bought', 'unavailable']));
  });
});

describe('registering a purchase', () => {
  const next = reducer(buildSeed(), {
    type: 'registerPurchase',
    productId: 'product-0',
    quantity: 5,
    unitCostMinor: 2900n,
    currency: 'USD',
    exchangeRate: '5.42',
    at: PROTOTYPE_NOW,
  });

  it('allocates to the oldest orders first', () => {
    const row = purchaseRows(next).find((r) => r.product.id === 'product-0')!;
    expect(row.linked.map((link) => [link.orderNumber, link.allocated])).toEqual([
      [101, 2],
      [102, 1],
      [103, 2],
    ]);
    expect(row.missing).toBe(1);
    expect(row.state).toBe('partially_bought');
    expectInvariants(next);
  });
});

describe('creating an order with leftovers', () => {
  it('uses the leftover only when asked', () => {
    const seed = buildSeed();
    const create = (useLeftover: boolean) =>
      reducer(seed, {
        type: 'createOrder',
        id: 'order-new',
        customerId: 'customer-0',
        draft: false,
        items: [{ productId: 'product-29', quantity: 1, unitPriceMinor: 21900n, useLeftover }],
        discountMinor: 0n,
        expectedDate: null,
        notes: '',
        advance: null,
        at: PROTOTYPE_NOW,
      });
    expect(allocatedQuantity(create(false), 'order-new-item-0')).toBe(0);
    const used = create(true);
    expect(allocatedQuantity(used, 'order-new-item-0')).toBe(1);
    expectInvariants(used);
  });
});

describe('undoing a purchase', () => {
  const buy = reducer(buildSeed(), {
    type: 'registerPurchase',
    productId: 'product-0',
    quantity: 5,
    unitCostMinor: 2900n,
    currency: 'USD',
    exchangeRate: '5.42',
    at: PROTOTYPE_NOW,
  });
  const purchaseId = buy.purchases.at(-1)!.id;
  const undo = (state: PrototypeState) =>
    reducer(state, { type: 'undoPurchase', purchaseId, at: PROTOTYPE_NOW });

  it('returns the demand to pending', () => {
    const undone = undo(buy);
    const row = purchaseRows(undone).find((r) => r.product.id === 'product-0')!;
    expect(row.missing).toBe(6);
    expect(undone.purchases.some((p) => p.id === purchaseId)).toBe(false);
    expectInvariants(undone);
  });

  it('is refused once units were delivered', () => {
    const order = buy.orders.find((o) => o.number === 101)!;
    const delivered = reducer(buy, {
      type: 'confirmDelivery',
      orderId: order.id,
      quantities: { [order.items[0]!.id]: 2 },
      at: PROTOTYPE_NOW,
    });
    expect(undo(delivered)).toBe(delivered);
  });
});

describe('dashboard', () => {
  const seed = buildSeed();
  const result = dashboard(seed, PROTOTYPE_NOW);

  it('sums the open balances', () => {
    const expected = seed.orders.reduce(
      (total, order) => total + orderView(seed, order).balanceMinor,
      0n,
    );
    expect(result.receivableMinor).toBe(expected);
  });

  it('has something in the attention list', () => {
    expect(result.overdue.length).toBeGreaterThan(0);
    expect(result.ready.length).toBeGreaterThan(0);
    expect(result.unavailable.length).toBeGreaterThan(0);
  });
});
