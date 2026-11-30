import { randomUUID } from 'node:crypto';
import type {
  CustomerActivityDto,
  CycleDto,
  OrderDto,
  OrderEventDto,
  OrderResultDto,
  ProductActivityDto,
} from '@ordely/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { businessDay } from '../src/infrastructure/business-time.js';
import {
  type Client,
  type TestApp,
  addMember,
  createOrganization,
  createResource,
  createTestApp,
  databaseUrl,
  resetDatabase,
  signUp,
} from './support/app.js';

describe.skipIf(!databaseUrl)('records of customers, products, orders and lists', () => {
  let context: TestApp;
  let ana: Client;
  let seller: Client;
  let buyer: Client;
  let fone: string;
  let joao: string;
  let first: OrderDto;
  let second: OrderDto;
  let cycle: CycleDto;

  const post = (path: string, body: object = {}) =>
    ana.post(`/api/v1/${path}`).set('Idempotency-Key', randomUUID()).send(body);
  const read = async <T>(client: Client, path: string) =>
    (await client.get(`/api/v1/${path}`).expect(200)).body as T;

  beforeAll(async () => {
    context = await createTestApp();
    await resetDatabase(context.prisma);
    ana = await signUp(context, 'ana@teste.dev');
    await createOrganization(ana, 'Loja da Ana');
    seller = await addMember(context, ana, 'vitor@teste.dev', 'seller');
    buyer = await addMember(context, ana, 'caio@teste.dev', 'buyer');
    fone = await createResource(ana, 'products', { name: 'Fone', suggestedPriceMinor: '10000' });
    const capa = await createResource(ana, 'products', { name: 'Capa' });
    joao = await createResource(ana, 'customers', { name: 'João' });
    // Um pedido com desconto, pago em parte, e outro sem pagamento.
    first = (
      await post('orders', {
        customerId: joao,
        items: [
          { productId: fone, quantity: 2, unitPriceMinor: '10000' },
          { productId: capa, quantity: 1, unitPriceMinor: '10000' },
        ],
        discount: { type: 'amount', amountMinor: '1000' },
        advance: { amountMinor: '5000', method: 'pix' },
      }).expect(201)
    ).body;
    second = (
      await post('orders', {
        customerId: joao,
        items: [{ productId: fone, quantity: 1, unitPriceMinor: '12000' }],
      }).expect(201)
    ).body;
    await post('orders', {
      customerId: joao,
      items: [{ productId: fone, quantity: 9, unitPriceMinor: '1' }],
      draft: true,
    }).expect(201);
    cycle = (await post('purchase-cycles', { name: 'Viagem', startsOn: '2026-12-12' }).expect(201))
      .body;
    // Compra três fones: dois para o primeiro pedido e um para o segundo; uma capa sobra à parte.
    await post(`purchase-cycles/${cycle.id}/purchases`, {
      productId: fone,
      quantity: 3,
      unitCost: { amountMinor: '1000', currency: 'USD' },
      exchangeRate: '5',
    }).expect(201);
    await post('purchases', {
      productId: capa,
      quantity: 2,
      unitCost: { amountMinor: '300', currency: 'BRL' },
    }).expect(201);
  });
  afterAll(() => context.app.close());

  it('summarizes what a customer bought, paid and still owes', async () => {
    const body = await read<CustomerActivityDto>(ana, `customers/${joao}/activity`);
    const today = businessDay(new Date());
    expect(body).toMatchObject({
      orders: 2,
      lastOrderOn: today,
      owingSince: today,
      oldestOwingOrderId: first.id,
    });
    expect(body.payments).toEqual([
      expect.objectContaining({ orderId: first.id, amountMinor: '5000', method: 'pix' }),
    ]);
    // O desconto é repartido: as partes somam o que o cliente comprou (29000 + 12000).
    expect(body.products.map((p) => [p.name, p.units, p.salesMinor])).toEqual([
      ['Fone', 3, '31333'],
      ['Capa', 1, '9667'],
    ]);
  });

  it('shows a product’s orders, purchases and stock only to who may see each', async () => {
    const owner = await read<ProductActivityDto>(ana, `products/${fone}/activity`);
    expect(owner.sold).toEqual({ units: 3, salesMinor: '31333' });
    expect(owner.stock).toEqual({ surplus: 0, toDeliver: 3, pending: 0 });
    expect(owner.orders.map((o) => [o.orderId, o.quantity, o.unitPriceMinor])).toEqual([
      [second.id, 1, '12000'],
      [first.id, 2, '10000'],
    ]);
    expect(owner.purchases).toEqual([
      expect.objectContaining({
        quantity: 3,
        unitCostBaseMinor: '5000',
        cycleId: cycle.id,
        cycleName: 'Viagem',
      }),
    ]);
    const sales = await read<ProductActivityDto>(seller, `products/${fone}/activity`);
    expect(sales).toMatchObject({ stock: null, purchases: null, sold: { salesMinor: null } });
    const buying = await read<ProductActivityDto>(buyer, `products/${fone}/activity`);
    expect(buying.sold.salesMinor).toBeNull();
    expect(buying.purchases).toHaveLength(1);
    expect(buying.stock).not.toBeNull();
  });

  it('tells which list and which purchases served each order item', async () => {
    const order = await read<OrderDto>(ana, `orders/${first.id}`);
    expect(order.items.map((item) => item.cycle?.name ?? null)).toEqual(['Viagem', 'Viagem']);
    const result = await read<OrderResultDto>(ana, `orders/${first.id}/result`);
    expect(result.items[0]!.sources).toEqual([
      { quantity: 2, unitCost: { amountMinor: '1000', currency: 'USD' }, exchangeRate: '5' },
    ]);
    expect(result.items[1]!.sources).toEqual([]);
  });

  it('lists the orders of a purchase list with what was bought for each', async () => {
    const body = await read<CycleDto>(ana, `purchase-cycles/${cycle.id}`);
    expect(body.orders).toEqual([
      expect.objectContaining({
        orderId: first.id,
        units: 3,
        allocated: 2,
        totalMinor: '29000',
        balanceMinor: '24000',
      }),
      expect.objectContaining({ orderId: second.id, units: 1, allocated: 1 }),
    ]);
  });

  it('adds a note to the history without changing the order', async () => {
    const before = await read<OrderDto>(ana, `orders/${second.id}`);
    const events = (
      await seller
        .post(`/api/v1/orders/${second.id}/notes`)
        .send({ text: '  Cliente prefere preto  ' })
        .expect(201)
    ).body as OrderEventDto[];
    expect(events.at(-1)).toMatchObject({
      action: 'order.note_added',
      data: { text: 'Cliente prefere preto' },
    });
    expect((await read<OrderDto>(ana, `orders/${second.id}`)).version).toBe(before.version);
    await ana.post(`/api/v1/orders/${second.id}/notes`).send({ text: ' ' }).expect(400);
    await buyer.post(`/api/v1/orders/${second.id}/notes`).send({ text: 'x' }).expect(403);
  });
});
