import type { OrderDto } from '@ordely/contracts';
import { describe, expect, it } from 'vitest';
import { stagesOf } from './order-stages';

const order = (allocated: number, delivered: number, paid: string, lifecycle = 'confirmed') =>
  ({
    lifecycle,
    createdAt: '2026-11-17T12:00:00.000Z',
    totalMinor: '20000',
    paidMinor: paid,
    items: [{ quantity: 2, allocatedQuantity: allocated, deliveredQuantity: delivered }],
  }) as OrderDto;

const current = (subject: OrderDto) =>
  stagesOf(subject, String).find((stage) => stage.current)?.title ?? null;

describe('order stages', () => {
  it('highlights the step that asks for action', () => {
    expect(current(order(0, 0, '0'))).toBe('Compra');
    // O que já foi comprado pede entrega antes do resto ser comprado.
    expect(current(order(1, 0, '0'))).toBe('Entrega');
    expect(current(order(2, 2, '10000'))).toBe('Recebimento');
    expect(current(order(2, 2, '20000'))).toBeNull();
  });

  it('keeps a draft at the first step', () => {
    expect(current(order(0, 0, '0', 'draft'))).toBe('Pedido');
  });

  it('says what is left in each step', () => {
    expect(stagesOf(order(1, 0, '5000'), String).map((stage) => stage.note)).toEqual([
      'registrado em 17/11',
      '1 de 2 un.',
      '0 de 2 un.',
      'falta 15000',
    ]);
  });
});
