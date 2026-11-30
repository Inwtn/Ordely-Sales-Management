import type { OrderSummaryDto } from '@ordely/contracts';
import { describe, expect, it } from 'vitest';
import { itemsText, nextStep } from './next-step';

const now = new Date('2026-11-30T15:00:00Z');
const order = (change: Partial<OrderSummaryDto>) =>
  ({
    lifecycle: 'confirmed',
    createdAt: '2026-11-20T12:00:00.000Z',
    totalMinor: '20000',
    paidMinor: '0',
    units: 3,
    allocatedUnits: 0,
    deliveredUnits: 0,
    ...change,
  }) as OrderSummaryDto;

describe('next step of an order', () => {
  it('asks to buy what is missing', () => {
    expect(nextStep(order({}), now)).toEqual({ title: 'Comprar 3 un.', note: 'pedido há 10 dias' });
  });

  it('puts delivering what already arrived before buying the rest', () => {
    expect(nextStep(order({ allocatedUnits: 1 }), now)).toEqual({
      title: 'Entregar 1 un.',
      note: '2 ainda a comprar',
    });
    expect(nextStep(order({ allocatedUnits: 1, deliveredUnits: 1 }), now)).toEqual({
      title: 'Comprar 2 un.',
      note: '1 já entregues',
    });
  });

  it('warns about money still due after delivery, and closes when paid', () => {
    const delivered = { allocatedUnits: 3, deliveredUnits: 3 };
    expect(nextStep(order(delivered), now)).toMatchObject({ title: 'Receber', warn: true });
    expect(nextStep(order({ ...delivered, paidMinor: '20000' }), now).title).toBe('Concluído');
  });

  it('handles drafts and cancelled orders', () => {
    expect(nextStep(order({ lifecycle: 'draft' }), now).title).toBe('Confirmar');
    expect(nextStep(order({ lifecycle: 'cancelled' }), now).title).toBe('Cancelado');
  });

  it('names the first products and counts the others', () => {
    const preview = [
      { productId: 'a', name: 'Fone', quantity: 2, photoVersion: null },
      { productId: 'b', name: 'Capa', quantity: 1, photoVersion: null },
    ];
    expect(itemsText({ preview, itemCount: 4 })).toBe('Fone × 2, Capa e mais 2');
  });
});
