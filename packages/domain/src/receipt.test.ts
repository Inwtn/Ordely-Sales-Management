import { describe, expect, it } from 'vitest';
import { type OpenBalance, distributeReceipt } from './index.js';

const open = (orderId: string, orderNumber: number, balance: number): OpenBalance => ({
  orderId,
  orderNumber,
  balanceMinor: BigInt(balance),
});

const three = [open('c', 3, 400), open('a', 1, 500), open('b', 2, 300)];

describe('distributeReceipt', () => {
  it('pays the oldest order first, then the next', () => {
    const { shares, leftoverMinor } = distributeReceipt(700n, three);
    expect(shares).toEqual([
      { orderId: 'a', amountMinor: 500n },
      { orderId: 'b', amountMinor: 200n },
    ]);
    expect(leftoverMinor).toBe(0n);
  });

  it('settles everything when the value equals the sum of the balances', () => {
    const { shares, leftoverMinor } = distributeReceipt(1200n, three);
    expect(shares.map((share) => share.amountMinor)).toEqual([500n, 300n, 400n]);
    expect(leftoverMinor).toBe(0n);
  });

  it('never exceeds a balance and returns what does not fit', () => {
    const { shares, leftoverMinor } = distributeReceipt(1500n, three);
    expect(shares.reduce((sum, share) => sum + share.amountMinor, 0n)).toBe(1200n);
    expect(leftoverMinor).toBe(300n);
  });

  it('skips orders without balance and creates no empty payment', () => {
    const { shares } = distributeReceipt(100n, [open('paid', 1, 0), open('owing', 2, 250)]);
    expect(shares).toEqual([{ orderId: 'owing', amountMinor: 100n }]);
  });

  it('returns nothing for a zero value', () => {
    expect(distributeReceipt(0n, three)).toEqual({ shares: [], leftoverMinor: 0n });
  });

  it('does not change the list it receives', () => {
    const before = three.map((item) => item.orderId);
    distributeReceipt(100n, three);
    expect(three.map((item) => item.orderId)).toEqual(before);
  });

  it('rejects a negative value', () => {
    expect(() => distributeReceipt(-1n, three)).toThrow(RangeError);
  });
});
