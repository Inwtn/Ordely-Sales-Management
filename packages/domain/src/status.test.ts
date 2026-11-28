import { describe, expect, it } from 'vitest';
import { financialStatus, formatSku, fulfillmentStatus } from './index.js';

const item = (quantity: number, allocatedQuantity: number, deliveredQuantity: number) => ({
  quantity,
  allocatedQuantity,
  deliveredQuantity,
});

describe('fulfillmentStatus', () => {
  it.each([
    [[item(2, 0, 0)], 'awaiting_purchase'],
    [[item(2, 1, 0)], 'partially_fulfilled'],
    [[item(2, 2, 0), item(1, 0, 0)], 'partially_fulfilled'],
    [[item(2, 2, 1)], 'ready_for_delivery'],
    [[item(2, 2, 2)], 'delivered'],
  ])('derives %j as %s', (items, expected) => {
    expect(fulfillmentStatus('confirmed', items)).toBe(expected);
  });

  it('keeps user-defined lifecycle states', () => {
    expect(fulfillmentStatus('draft', [item(1, 1, 1)])).toBe('draft');
    expect(fulfillmentStatus('cancelled', [item(1, 0, 0)])).toBe('cancelled');
  });
});

describe('financialStatus', () => {
  const status = (totalMinor: bigint, paidMinor: bigint) =>
    financialStatus({ lifecycle: 'confirmed', totalMinor, paidMinor, hasRefunds: false });

  it('derives from the paid amount', () => {
    expect(status(100n, 0n)).toBe('pending');
    expect(status(100n, 40n)).toBe('partially_paid');
    expect(status(100n, 100n)).toBe('paid');
  });

  it('treats a zero-total confirmed order as paid', () => {
    expect(status(0n, 0n)).toBe('paid');
  });

  it('marks fully refunded cancelled orders', () => {
    expect(
      financialStatus({
        lifecycle: 'cancelled',
        totalMinor: 100n,
        paidMinor: 0n,
        hasRefunds: true,
      }),
    ).toBe('refunded');
  });
});

describe('formatSku', () => {
  it('pads the sequence to at least two digits', () => {
    expect(formatSku('P', 1)).toBe('P01');
    expect(formatSku('P', 42)).toBe('P42');
    expect(formatSku('P', 100)).toBe('P100');
  });

  it('rejects invalid input', () => {
    expect(() => formatSku('P-', 1)).toThrow(RangeError);
    expect(() => formatSku('P', 0)).toThrow(RangeError);
  });
});
