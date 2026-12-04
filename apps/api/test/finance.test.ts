import { randomUUID } from 'node:crypto';
import type {
  CycleDto,
  DashboardDto,
  FinanceDto,
  InsightsDto,
  LeftoverListDto,
  OrderDto,
} from '@ordely/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { businessMonth } from '../src/infrastructure/business-time.js';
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

// Novembro de 2026 no horário de Brasília.
const START = '2026-11-01T03:00:00Z';
const END = '2026-12-01T03:00:00Z';

describe.skipIf(!databaseUrl)('finance and stock', () => {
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
  const finance = async (month = '2026-11') =>
    (await ana.get('/api/v1/finance').query({ month }).expect(200)).body as FinanceDto;
  const stock = async () =>
    (await ana.get('/api/v1/leftovers').expect(200)).body as LeftoverListDto;
  const reference = async (query: string) => {
    const [row] = await context.prisma.$queryRawUnsafe<{ value: bigint | null }[]>(query);
    return String(row?.value ?? 0n);
  };

  async function sell(name: string, productId: string, quantity: number, extra: object = {}) {
    const customerId = await createResource(ana, 'customers', { name });
    const response = await post('orders', {
      customerId,
      items: [{ productId, quantity, unitPriceMinor: '10000' }],
      ...extra,
    }).expect(201);
    return response.body as OrderDto;
  }
  const paid = (amountMinor: string, paidAt: string) => ({
    advance: { amountMinor, method: 'pix', paidAt },
  });

  /** Dinheiro entrando e saindo, dentro e fora do mês, em duas moedas. */
  async function scenario() {
    const joao = await sell('João', fone, 3, paid('5000', '2026-11-10T12:00:00.000Z'));
    // 1º de novembro às 02h59 UTC ainda é outubro no Brasil.
    const maria = await sell('Maria', fone, 1, paid('10000', '2026-11-01T02:59:00.000Z'));
    const kept = await sell('Retido', caixa, 1, paid('1500', '2026-11-12T12:00:00.000Z'));
    await post(`orders/${kept.id}/cancel`, { paid: 'keep', reason: 'Sinal' }).expect(200);
    await sell('Rascunho', fone, 1, { draft: true });

    const cycle = (
      await post('purchase-cycles', { name: 'Viagem', startsOn: '2026-11-15' }).expect(201)
    ).body as CycleDto;
    const buy = (path: string, productId: string, quantity: number, purchasedAt: string) =>
      post(path, {
        productId,
        quantity,
        unitCost: { amountMinor: '1000', currency: 'USD' },
        exchangeRate: '5.5',
        purchasedAt,
      }).expect(201);
    // Três vão para João e uma para Maria; uma sobra.
    await buy(`purchase-cycles/${cycle.id}/purchases`, fone, 5, '2026-11-16T12:00:00.000Z');
    // Avulsa de outubro: não pesa em novembro.
    await buy('purchases', caixa, 2, '2026-10-20T12:00:00.000Z');
    const spend = (cycleId: string | null, amountMinor: string, incurredOn: string) =>
      post('expenses', {
        cycleId,
        description: 'Frete',
        amount: { amountMinor, currency: 'BRL' },
        incurredOn,
      }).expect(201);
    await spend(cycle.id, '900', '2026-11-15');
    await spend(null, '1000', '2026-11-30');
    await spend(null, '7777', '2026-10-31');
    return { joao, maria, kept, cycle };
  }

  it('matches reference queries for every financial total', async () => {
    await scenario();
    const body = await finance();
    const received = (lifecycle: string) =>
      reference(`SELECT sum(p.amount_minor)::bigint AS value
        FROM payments p JOIN orders o ON o.id = p.order_id
        WHERE o.lifecycle = '${lifecycle}' AND p.paid_at >= '${START}' AND p.paid_at < '${END}'`);

    expect(body.receivedMinor).toBe(await received('confirmed'));
    expect(body.receivedMinor).toBe('5000');
    expect(body.retainedMinor).toBe(await received('cancelled'));
    expect(body.retainedMinor).toBe('1500');
    expect(body.purchasesMinor).toBe(
      await reference(`SELECT sum(round(quantity * unit_cost_minor * exchange_rate))::bigint
        AS value FROM purchase_lines
        WHERE purchased_at >= '${START}' AND purchased_at < '${END}'`),
    );
    expect(body.purchasesMinor).toBe('27500');
    expect(body.expensesMinor).toBe(
      await reference(`SELECT sum(amount_minor)::bigint AS value FROM expenses
        WHERE incurred_on >= '2026-11-01' AND incurred_on < '2026-12-01'`),
    );
    expect(body.expensesMinor).toBe('1900');
    expect(body.inflowMinor).toBe('6500');
    expect(body.outflowMinor).toBe('29400');
    expect(body.netMinor).toBe('-22900');
    expect(body.receivableMinor).toBe(
      await reference(`SELECT sum(total_minor - paid_minor)::bigint AS value
        FROM orders WHERE lifecycle = 'confirmed'`),
    );

    // O painel e o financeiro mostram os mesmos números.
    const dashboard = (await ana.get('/api/v1/dashboard').query({ month: '2026-11' }).expect(200))
      .body as DashboardDto;
    expect(body.receivedMinor).toBe(dashboard.period.receivedMinor);
    expect(body.receivableMinor).toBe(dashboard.receivableMinor);
  });

  it('lists who owes and every movement of the month, adding up to the totals', async () => {
    const { joao, kept, cycle } = await scenario();
    const body = await finance();
    expect(body.receivables.map((r) => [r.customerName, r.balanceMinor, r.orders])).toEqual([
      ['João', '25000', 1],
    ]);
    expect(body.entries.reduce((sum, e) => sum + BigInt(e.amountMinor), 0n)).toBe(
      BigInt(body.netMinor),
    );
    expect(body.entries.map((e) => e.date)).toEqual(
      [...body.entries.map((e) => e.date)].sort().reverse(),
    );
    expect(body.entries).toHaveLength(5);
    expect(body.entries).toContainEqual(
      expect.objectContaining({ kind: 'payment', orderId: joao.id, cancelledOrder: false }),
    );
    expect(body.entries).toContainEqual(
      expect.objectContaining({ kind: 'payment', orderId: kept.id, cancelledOrder: true }),
    );
    expect(body.entries).toContainEqual(
      expect.objectContaining({
        kind: 'purchase',
        title: 'Fone',
        cycleId: cycle.id,
        cycleName: 'Viagem',
        quantity: 5,
        amountMinor: '-27500',
        foreign: { amountMinor: '5000', currency: 'USD' },
      }),
    );

    const october = await finance('2026-10');
    expect(october).toMatchObject({
      receivedMinor: '10000',
      purchasesMinor: '11000',
      expensesMinor: '7777',
      // A receber não depende do mês.
      receivableMinor: body.receivableMinor,
    });
  });

  it('records a refund as money going out of the entries', async () => {
    const order = await sell('João', fone, 1, paid('4000', '2026-11-10T12:00:00.000Z'));
    await post(`orders/${order.id}/cancel`, { paid: 'refund' }).expect(200);
    const month = businessMonth(new Date());
    const refunds = (await finance(month)).entries.filter((e) => e.kind === 'refund');
    expect(refunds).toEqual([
      expect.objectContaining({ amountMinor: '-4000', cancelledOrder: true }),
    ]);
  });

  it('shows the transaction code of each payment', async () => {
    const order = await sell('Maria', fone, 1);
    await post(`orders/${order.id}/payments`, {
      amountMinor: '1000',
      method: 'pix',
      transactionId: 'E00000000202612041200abc',
    }).expect(201);
    const { entries } = await finance(businessMonth(new Date()));
    expect(entries.find((e) => e.orderId === order.id)).toMatchObject({
      kind: 'payment',
      transactionId: 'E00000000202612041200abc',
    });
  });

  it('starts empty and defaults to the current month', async () => {
    const response = await ana.get('/api/v1/finance').expect(200);
    expect(response.body).toMatchObject({
      receivableMinor: '0',
      netMinor: '0',
      receivables: [],
      entries: [],
    });
    expect(response.body.month).toMatch(/^\d{4}-\d{2}$/);
    await ana.get('/api/v1/finance').query({ month: '2026-13' }).expect(400);
    expect(await stock()).toMatchObject({ items: [], toDeliver: [] });
  });

  it('keeps the stock equal to what was bought, minus what left', async () => {
    const { joao, maria } = await scenario();
    await post(`orders/${joao.id}/deliveries`, {
      items: [{ itemId: joao.items[0]!.id, quantity: 1 }],
    }).expect(201);
    await post(`leftovers/${caixa}/write-off`, { quantity: 1, reason: 'Quebrou' }).expect(204);

    const body = await stock();
    // Uma Caixa avulsa de US$ 10,00 a 5,5 e um Fone da viagem pelo mesmo custo.
    expect(body.items.map((item) => [item.name, item.costMinor])).toEqual([
      ['Caixa', '5500'],
      ['Fone', '5500'],
    ]);
    const surplus = body.items.reduce((sum, item) => sum + item.available, 0);
    const waiting = body.toDeliver.reduce((sum, item) => sum + item.quantity, 0);
    expect(String(surplus)).toBe(
      await reference(`SELECT sum(quantity - allocated_quantity - written_off_quantity)::bigint
        AS value FROM purchase_lines`),
    );
    expect(String(waiting)).toBe(
      await reference(`SELECT sum(i.allocated_quantity - i.delivered_quantity)::bigint AS value
        FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.lifecycle = 'confirmed'`),
    );
    // Em mãos = comprado − entregue − baixado: 7 − 1 − 1.
    expect(surplus + waiting).toBe(5);
    const waitingFor = (order: OrderDto, customerName: string, quantity: number) => ({
      orderId: order.id,
      orderNumber: order.number,
      customerName,
      quantity,
    });
    expect(body.toDeliver).toEqual([
      expect.objectContaining({
        productId: fone,
        quantity: 3,
        orders: [waitingFor(joao, 'João', 2), waitingFor(maria, 'Maria', 1)],
      }),
    ]);

    // Tudo entregue: ninguém mais espera e a sobra continua.
    await post(`orders/${joao.id}/deliveries`).expect(201);
    await post(`orders/${maria.id}/deliveries`).expect(201);
    const after = await stock();
    expect(after.toDeliver).toEqual([]);
    expect(after.items.map((item) => [item.name, item.available])).toEqual([
      ['Caixa', 1],
      ['Fone', 1],
    ]);
  });

  const insights = async (month = '2026-11') =>
    (await ana.get('/api/v1/dashboard/insights').query({ month }).expect(200)).body as InsightsDto;
  const confirmedOn = (order: OrderDto, at: string) =>
    context.prisma.order.update({ where: { id: order.id }, data: { confirmedAt: new Date(at) } });

  it('shows six months of sales, money and profit, matching the dashboard in each', async () => {
    const { joao, maria, kept } = await scenario();
    for (const order of [joao, maria, kept]) await confirmedOn(order, '2026-11-05T12:00:00Z');
    const done = await post(`orders/${joao.id}/deliveries`).expect(201);
    await context.prisma.delivery.update({
      where: { id: done.body.deliveries[0].id },
      data: { deliveredAt: new Date('2026-11-20T12:00:00Z') },
    });
    const { trend } = await insights();
    expect(trend.map((m) => m.month)).toEqual([
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
    ]);
    for (const month of trend) {
      const { period, periodOrders } = (
        await ana.get('/api/v1/dashboard').query({ month: month.month }).expect(200)
      ).body as DashboardDto;
      expect(month, month.month).toMatchObject({ ...period, orders: periodOrders });
    }
    // Novembro: 30000 − custo 16500 − 675 de frete (3/4) − despesa geral 1000.
    expect(trend.at(-1)!.realizedProfitMinor).toBe('11825');
    // Outubro: só a despesa geral.
    expect(trend.at(-2)!.realizedProfitMinor).toBe('-7777');
  });

  it('breaks the month down into parts that add up to the indicators', async () => {
    await scenario();
    // Um pedido com desconto e duas categorias: o desconto é repartido sem perder centavo.
    const audio = await createResource(ana, 'categories', { name: 'Áudio' });
    await ana.patch(`/api/v1/products/${fone}`).send({ categoryId: audio }).expect(200);
    const customerId = await createResource(ana, 'customers', { name: 'Bia' });
    const discounted = (
      await post('orders', {
        customerId,
        items: [
          { productId: fone, quantity: 1, unitPriceMinor: '10000' },
          { productId: caixa, quantity: 2, unitPriceMinor: '10000' },
        ],
        discount: { type: 'amount', amountMinor: '1000' },
        advance: { amountMinor: '2000', method: 'cash' },
      }).expect(201)
    ).body as OrderDto;
    // Hoje, para a idade dos saldos não depender do dia em que o teste roda.
    const month = businessMonth(new Date());
    await context.prisma.order.updateMany({
      where: { lifecycle: 'confirmed' },
      data: { confirmedAt: new Date() },
    });
    await context.prisma.payment.updateMany({ data: { paidAt: new Date() } });

    const body = await insights(month);
    const dashboard = (await ana.get('/api/v1/dashboard').query({ month }).expect(200))
      .body as DashboardDto;
    const total = (values: string[]) => String(values.reduce((sum, v) => sum + BigInt(v), 0n));
    const sales = dashboard.period.salesMinor;
    // João 30000 + Maria 10000 + Bia 29000.
    expect(sales).toBe('69000');
    expect(total(body.categories.map((c) => c.salesMinor))).toBe(sales);
    expect(total(body.topProducts.map((p) => p.salesMinor))).toBe(sales);
    expect(body.categories).toEqual([
      { name: 'Áudio', others: false, salesMinor: '49667' },
      { name: null, others: false, salesMinor: '19333' },
    ]);
    expect(body.topProducts.map((p) => [p.name, p.units])).toEqual([
      ['Fone', 5],
      ['Caixa', 2],
    ]);
    expect(body.topCustomers.map((c) => [c.name, c.salesMinor, c.orders])).toEqual([
      ['João', '30000', 1],
      ['Bia', '29000', 1],
      ['Maria', '10000', 1],
    ]);
    expect(total(body.aging.map((a) => a.balanceMinor))).toBe(dashboard.receivableMinor);

    // A idade conta da confirmação.
    await confirmedOn(discounted, '2020-01-01T12:00:00Z');
    const { debtors } = (await ana.get('/api/v1/dashboard').expect(200)).body as DashboardDto;
    expect(debtors.find((debtor) => debtor.customerName === 'Bia')?.since).toBe('2020-01-01');
    expect((await insights(month)).aging.at(-1)).toEqual({
      range: 'older',
      orders: 1,
      balanceMinor: '27000',
    });
  });
});
