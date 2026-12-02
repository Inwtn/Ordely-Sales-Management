import { randomUUID } from 'node:crypto';
import type { CycleDto, DashboardDto, OrderDto } from '@ordely/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  type Client,
  type TestApp,
  createOrganization,
  createResource,
  createTestApp,
  databaseUrl,
  resetDatabase,
  signUp,
} from './support/app.js';

// Novembro de 2026 no horário de Brasília, o mês consultado.
const START = '2026-11-01T03:00:00Z';
const END = '2026-12-01T03:00:00Z';

describe.skipIf(!databaseUrl)('dashboard', () => {
  let context: TestApp;
  let ana: Client;
  let fone: string;
  let caixa: string;

  beforeAll(async () => {
    context = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(context.prisma);
    ana = await signUp(context, 'ana@teste.dev');
    await createOrganization(ana, 'Loja da Ana');
    fone = await createResource(ana, 'products', { name: 'Fone' });
    caixa = await createResource(ana, 'products', { name: 'Caixa' });
  });
  afterAll(() => context.app.close());

  const post = (path: string, body: object = {}) =>
    ana.post(`/api/v1/${path}`).set('Idempotency-Key', randomUUID()).send(body);
  const read = async (month = '2026-11') =>
    (await ana.get('/api/v1/dashboard').query({ month }).expect(200)).body as DashboardDto;

  async function sell(
    name: string,
    productId: string,
    quantity: number,
    price: string,
    extra: object = {},
  ): Promise<OrderDto> {
    const customerId = await createResource(ana, 'customers', { name });
    const response = await post('orders', {
      customerId,
      items: [{ productId, quantity, unitPriceMinor: price }],
      ...extra,
    }).expect(201);
    return response.body as OrderDto;
  }
  const confirmedOn = (order: OrderDto, at: string) =>
    context.prisma.order.update({ where: { id: order.id }, data: { confirmedAt: new Date(at) } });
  const reference = async (query: string) => {
    const [row] = await context.prisma.$queryRawUnsafe<{ value: bigint | null }[]>(query);
    return String(row?.value ?? 0n);
  };

  /** Pedidos em situações diferentes, dentro e fora do mês. */
  async function scenario() {
    const delivered = await sell('Entregue', fone, 2, '10000', {
      advance: { amountMinor: '5000', method: 'pix', paidAt: '2026-11-10T12:00:00.000Z' },
    });
    const ready = await sell('Pronto', fone, 1, '12000', { expectedDate: '2020-01-10' });
    const waiting = await sell('Esperando', caixa, 3, '8000');
    const lastMonth = await sell('Outubro', caixa, 1, '7000', {
      advance: { amountMinor: '7000', method: 'cash', paidAt: '2026-10-31T23:00:00.000Z' },
    });
    const draft = await sell('Rascunho', fone, 1, '99999', { draft: true });
    const cancelled = await sell('Cancelado', fone, 1, '88888', {
      advance: { amountMinor: '100', method: 'pix', paidAt: '2026-11-12T12:00:00.000Z' },
    });
    await post(`orders/${cancelled.id}/cancel`, { paid: 'keep', reason: 'Sinal' }).expect(200);

    await confirmedOn(delivered, '2026-11-05T12:00:00Z');
    await confirmedOn(ready, '2026-11-06T12:00:00Z');
    // 1º de novembro às 02h59 UTC ainda é outubro no Brasil.
    await confirmedOn(waiting, '2026-11-01T03:00:00Z');
    await confirmedOn(lastMonth, '2026-11-01T02:59:00Z');

    const cycle = (
      await post('purchase-cycles', {
        name: 'Viagem',
        startsOn: '2026-11-15',
        excludeOrderIds: [waiting.id, lastMonth.id],
      }).expect(201)
    ).body as CycleDto;
    await post(`purchase-cycles/${cycle.id}/purchases`, {
      productId: fone,
      quantity: 3,
      unitCost: { amountMinor: '4000', currency: 'BRL' },
    }).expect(201);
    const brl = (amountMinor: string) => ({ amountMinor, currency: 'BRL' });
    await post('expenses', {
      cycleId: cycle.id,
      description: 'Frete',
      amount: brl('900'),
      incurredOn: '2026-11-15',
    }).expect(201);
    await post('expenses', {
      description: 'Internet',
      amount: brl('1000'),
      incurredOn: '2026-11-20',
    }).expect(201);
    const done = await post(`orders/${delivered.id}/deliveries`).expect(201);
    await context.prisma.delivery.update({
      where: { id: done.body.deliveries[0].id },
      data: { deliveredAt: new Date('2026-11-20T12:00:00Z') },
    });
    return { delivered, ready, waiting, draft, cycle };
  }

  it('matches reference queries for every indicator', async () => {
    await scenario();
    const dashboard = await read();
    const sales = (from: string, to: string) =>
      reference(`SELECT sum(total_minor)::bigint AS value FROM orders
        WHERE lifecycle = 'confirmed' AND confirmed_at >= '${from}' AND confirmed_at < '${to}'`);
    const received = (from: string, to: string) =>
      reference(`SELECT sum(p.amount_minor)::bigint AS value
        FROM payments p JOIN orders o ON o.id = p.order_id
        WHERE o.lifecycle = 'confirmed' AND p.paid_at >= '${from}' AND p.paid_at < '${to}'`);

    expect(dashboard.period.salesMinor).toBe(await sales(START, END));
    expect(dashboard.period.salesMinor).toBe('56000');
    expect(dashboard.previous.salesMinor).toBe(await sales('2026-10-01T03:00:00Z', START));
    expect(dashboard.previous.salesMinor).toBe('7000');
    expect(dashboard.period.receivedMinor).toBe(await received(START, END));
    expect(dashboard.period.receivedMinor).toBe('5000');
    expect(dashboard.previous.receivedMinor).toBe('7000');
    expect(dashboard.receivableMinor).toBe(
      await reference(`SELECT sum(total_minor - paid_minor)::bigint AS value
        FROM orders WHERE lifecycle = 'confirmed'`),
    );
    expect(String(dashboard.ordersWithoutCycle)).toBe(
      await reference(`SELECT count(DISTINCT o.id)::bigint AS value
        FROM orders o JOIN order_items i ON i.order_id = o.id
        LEFT JOIN purchase_cycles c ON c.id = i.purchase_cycle_id
        WHERE o.lifecycle = 'confirmed' AND i.allocated_quantity < i.quantity
          AND (i.purchase_cycle_id IS NULL OR c.status = 'closed')`),
    );
    expect(dashboard.ordersWithoutCycle).toBe(2);
    expect(String(dashboard.ordersReady)).toBe(
      await reference(`SELECT count(*)::bigint AS value FROM orders
        WHERE fulfillment_status = 'ready_for_delivery'`),
    );
    // O gráfico reparte o mês sem perder nem repetir valor.
    expect(dashboard.weeks.map((week) => [week.fromDay, week.toDay])).toEqual([
      [1, 7],
      [8, 14],
      [15, 21],
      [22, 30],
    ]);
    const total = (key: 'salesMinor' | 'receivedMinor') =>
      String(dashboard.weeks.reduce((sum, week) => sum + BigInt(week[key]), 0n));
    expect(total('salesMinor')).toBe(dashboard.period.salesMinor);
    expect(total('receivedMinor')).toBe(dashboard.period.receivedMinor);
    expect(dashboard.weeks[0]!.salesMinor).toBe(await sales(START, '2026-11-08T03:00:00Z'));
    expect(String(dashboard.periodOrders)).toBe(
      await reference(`SELECT count(*)::bigint AS value FROM orders
        WHERE lifecycle = 'confirmed' AND confirmed_at >= '${START}' AND confirmed_at < '${END}'`),
    );
    expect(String(dashboard.unitsToBuy)).toBe(
      await reference(`SELECT sum(i.quantity - i.allocated_quantity)::bigint AS value
        FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.lifecycle = 'confirmed'`),
    );
    expect(String(dashboard.ordersWithBalance)).toBe(
      await reference(`SELECT count(*)::bigint AS value FROM orders
        WHERE lifecycle = 'confirmed' AND financial_status IN ('pending', 'partially_paid')`),
    );
    expect(dashboard.debtors.map((d) => [d.customerName, d.balanceMinor, d.orders])).toEqual(
      (
        await context.prisma.$queryRawUnsafe<{ name: string; balance: bigint; orders: bigint }[]>(
          `SELECT c.name, sum(o.total_minor - o.paid_minor)::bigint AS balance,
             count(*)::bigint AS orders
           FROM orders o JOIN customers c ON c.id = o.customer_id
           WHERE o.lifecycle = 'confirmed' AND o.financial_status IN ('pending', 'partially_paid')
           GROUP BY c.id, c.name ORDER BY balance DESC LIMIT 5`,
        )
      ).map((row) => [row.name, String(row.balance), Number(row.orders)]),
    );
    // Entregue: 20000 − custo 8000 − 600 de frete (2/3) − 1000 de despesa geral.
    expect(dashboard.period.realizedProfitMinor).toBe('10400');
    expect(dashboard.previous.realizedProfitMinor).toBe('0');
  });

  it('lists what needs attention, with a link target for each', async () => {
    const { delivered, ready, draft, cycle } = await scenario();
    await ana
      .patch(`/api/v1/purchase-cycles/${cycle.id}/products/${fone}`)
      .send({ unavailable: true })
      .expect(200);
    const { attention, orders } = await read();
    expect(orders).toBe(6);
    expect(attention.late).toMatchObject({
      total: 1,
      orders: [{ orderId: ready.id, expectedDate: '2020-01-10' }],
    });
    expect(attention.ready.orders.map((o) => o.orderId)).toEqual([ready.id]);
    expect(attention.unpaid.orders).toEqual([
      expect.objectContaining({ orderId: delivered.id, balanceMinor: '15000' }),
    ]);
    expect(attention.drafts).toMatchObject({
      total: 1,
      orders: [{ orderId: draft.id, customerName: 'Rascunho', balanceMinor: '99999' }],
    });
    expect(attention.unavailable).toEqual([
      expect.objectContaining({ cycleId: cycle.id, productName: 'Fone', waiting: 0 }),
    ]);
  });

  it('starts empty and defaults to the current month', async () => {
    const response = await ana.get('/api/v1/dashboard').expect(200);
    expect(response.body).toMatchObject({
      orders: 0,
      receivableMinor: '0',
      attention: { late: { total: 0 }, drafts: { total: 0 }, unavailable: [] },
    });
    expect(response.body.month).toMatch(/^\d{4}-\d{2}$/);
    await ana.get('/api/v1/dashboard').query({ month: '2026-13' }).expect(400);
  });
});
