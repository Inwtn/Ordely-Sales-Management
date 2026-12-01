import { randomUUID } from 'node:crypto';
import type { CycleDto, LeftoverListDto, OrderDto } from '@ordely/contracts';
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

describe.skipIf(!databaseUrl)('purchasing, allocation and delivery', () => {
  let context: TestApp;
  let ana: Client;
  let fone: string;
  let relogio: string;
  /** João 2, Maria 1 e Pedro 3, confirmados nesta ordem (PRODUCT §6.6). */
  let joao: OrderDto;
  let maria: OrderDto;
  let pedro: OrderDto;

  beforeAll(async () => {
    context = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(context.prisma);
    ana = await signUp(context, 'ana@teste.dev');
    await createOrganization(ana, 'Loja da Ana');
    fone = await createResource(ana, 'products', { name: 'Fone' });
    relogio = await createResource(ana, 'products', { name: 'Relógio' });
    joao = await order('João', [[fone, 2]]);
    maria = await order('Maria', [[fone, 1]]);
    pedro = await order('Pedro', [[fone, 3]]);
  });
  afterAll(() => context.app.close());

  const post = (path: string, body: object = {}, key: string = randomUUID()) =>
    ana.post(`/api/v1/${path}`).set('Idempotency-Key', key).send(body);
  const read = async <Body = OrderDto>(path: string) =>
    (await ana.get(`/api/v1/${path}`).expect(200)).body as Body;
  const reread = (previous: OrderDto) => read(`orders/${previous.id}`);

  async function order(
    name: string,
    items: [productId: string, quantity: number][],
    extra: object = {},
  ): Promise<OrderDto> {
    const customerId = await createResource(ana, 'customers', { name });
    const response = await post('orders', {
      customerId,
      items: items.map(([productId, quantity]) => ({ productId, quantity, unitPriceMinor: '100' })),
      ...extra,
    }).expect(201);
    return response.body as OrderDto;
  }

  const newCycle = async (name = 'Viagem', extra: object = {}) =>
    (await post('purchase-cycles', { name, startsOn: '2026-12-12', ...extra }).expect(201))
      .body as CycleDto;
  const cycleOf = (cycle: CycleDto) => read<CycleDto>(`purchase-cycles/${cycle.id}`);
  const purchase = (quantity: number, productId = fone, amountMinor = '5000') => ({
    productId,
    quantity,
    unitCost: { amountMinor, currency: 'BRL' },
  });
  const buy = (cycle: CycleDto, quantity: number, productId = fone, key?: string) =>
    post(`purchase-cycles/${cycle.id}/purchases`, purchase(quantity, productId), key);
  const allocated = async () =>
    Promise.all(
      [joao, maria, pedro].map(async (o) => (await reread(o)).items[0]!.allocatedQuantity),
    );
  const row = (cycle: CycleDto, productId = fone) =>
    cycle.rows.find((r) => r.productId === productId)!;
  const surplusOf = async (productId = fone) =>
    (await read<LeftoverListDto>('leftovers')).items.find((i) => i.productId === productId)
      ?.available ?? 0;
  const deliver = (o: OrderDto, body: object = {}, key?: string) =>
    post(`orders/${o.id}/deliveries`, body, key);

  it('gathers the demand of confirmed orders into one list', async () => {
    await order('Rascunho', [[fone, 9]], { draft: true });
    const proposal = await read<{ orders: { customerName: string }[] }>('purchase-cycles/proposal');
    expect(proposal.orders.map((o) => o.customerName)).toEqual(['João', 'Maria', 'Pedro']);
    const cycle = await newCycle();
    expect(cycle).toMatchObject({
      neededUnits: 6,
      missingUnits: 6,
      productsWithoutEstimate: 1,
      ordersOutside: 0,
    });
    expect(row(cycle)).toMatchObject({ needed: 6, missing: 6, bought: 0, state: 'not_bought' });
    expect(row(cycle).demands.map((d) => d.customerName)).toEqual(['João', 'Maria', 'Pedro']);
  });

  it('allocates a purchase to the oldest orders first', async () => {
    const cycle = await newCycle();
    await buy(cycle, 5).expect(201);
    expect(await allocated()).toEqual([2, 1, 2]);
    const after = await cycleOf(cycle);
    expect(row(after)).toMatchObject({ missing: 1, bought: 5, state: 'partially_bought' });
    expect(after.spentMinor).toBe('25000');
    expect((await reread(joao)).fulfillmentStatus).toBe('ready_for_delivery');
    expect((await reread(pedro)).fulfillmentStatus).toBe('partially_fulfilled');
  });

  it('never allocates more than the demand when two purchases arrive together', async () => {
    const cycle = await newCycle();
    await Promise.all([buy(cycle, 5).expect(201), buy(cycle, 5).expect(201)]);
    expect(await allocated()).toEqual([2, 1, 3]);
    expect(await surplusOf()).toBe(4);
    expect(row(await cycleOf(cycle))).toMatchObject({ missing: 0, bought: 10, state: 'bought' });
  });

  it('records a repeated purchase once', async () => {
    const cycle = await newCycle();
    const key = randomUUID();
    await Promise.all([buy(cycle, 4, fone, key).expect(201), buy(cycle, 4, fone, key).expect(201)]);
    expect(await context.prisma.purchaseLine.count()).toBe(1);
    await buy(cycle, 5, fone, key).expect(409);
    await ana.post(`/api/v1/purchase-cycles/${cycle.id}/purchases`).send(purchase(1)).expect(400);
  });

  it('records several purchases at once, allocating them to the oldest orders', async () => {
    await order('Ana', [[relogio, 2]]);
    const cycle = await newCycle();
    const key = randomUUID();
    const send = (purchases: object[], withKey = key) =>
      post(`purchase-cycles/${cycle.id}/purchases/batch`, { purchases }, withKey);
    const batch = [purchase(5), purchase(3, relogio, '900')];

    const first = await send(batch).expect(201);
    expect(first.body.ids).toHaveLength(2);
    expect(await allocated()).toEqual([2, 1, 2]);
    const after = await cycleOf(cycle);
    expect(row(after)).toMatchObject({ missing: 1, bought: 5 });
    expect(row(after, relogio)).toMatchObject({ missing: 0, bought: 3 });
    expect(await surplusOf(relogio)).toBe(1);

    // Repetir o envio devolve as mesmas compras; outro conteúdo na mesma chave é recusado.
    const again = await send(batch).expect(201);
    expect(again.body.ids).toEqual(first.body.ids);
    await send([purchase(5)]).expect(409);
    await send([purchase(4), batch[1]!]).expect(409);
    expect(await context.prisma.purchaseLine.count()).toBe(2);
  });

  it('records none of the purchases when one of them is refused', async () => {
    const cycle = await newCycle();
    const path = `purchase-cycles/${cycle.id}/purchases/batch`;
    const dollars = { ...purchase(1), unitCost: { amountMinor: '100', currency: 'USD' } };
    const refused = await post(path, { purchases: [purchase(5), dollars] }).expect(400);
    expect(refused.body.errors).toEqual([
      { path: 'purchases.1.exchangeRate', message: 'Informe a taxa de câmbio.' },
    ]);
    expect(await context.prisma.purchaseLine.count()).toBe(0);
    expect(await allocated()).toEqual([0, 0, 0]);
    await post(path, { purchases: [] }).expect(400);

    await post(`purchase-cycles/${cycle.id}/close`).expect(200);
    await post(path, { purchases: [purchase(1)] }).expect(409);
  });

  it('accepts a product that was not on the list', async () => {
    const cycle = await newCycle();
    await buy(cycle, 2, relogio).expect(201);
    expect(row(await cycleOf(cycle), relogio)).toMatchObject({
      needed: 0,
      bought: 2,
      state: 'bought',
    });
    expect(await surplusOf(relogio)).toBe(2);
  });

  it('keeps pending demand in at most one open list, freeing it on close', async () => {
    const first = await newCycle('Primeira', { excludeOrderIds: [pedro.id] });
    expect(first).toMatchObject({ neededUnits: 3, ordersOutside: 1 });
    const second = await newCycle('Segunda');
    expect(second.neededUnits).toBe(3);
    const clash = await post(`purchase-cycles/${second.id}/orders`, { orderIds: [joao.id] });
    expect(clash.body.code).toBe('ITEM_IN_OTHER_CYCLE');

    await buy(first, 2).expect(201);
    await post(`purchase-cycles/${first.id}/close`).expect(200);
    // O que faltou de Maria volta a ficar livre; o histórico da lista fechada não muda.
    await post(`purchase-cycles/${second.id}/orders`, { orderIds: [maria.id] }).expect(201);
    const closed = await cycleOf(first);
    expect(closed).toMatchObject({ status: 'closed', neededUnits: 3, missingUnits: 1 });
    expect((await buy(first, 1).expect(409)).body.code).toBe('CYCLE_CLOSED');
    await post(`purchase-cycles/${first.id}/close`).expect(409);
    expect(row(await cycleOf(second))).toMatchObject({ needed: 4, missing: 4 });
  });

  it('adds and removes orders from an open list', async () => {
    const cycle = await newCycle('Viagem', { excludeOrderIds: [pedro.id] });
    const added = await post(`purchase-cycles/${cycle.id}/orders`, { orderIds: [pedro.id] });
    expect(added.body.neededUnits).toBe(6);
    const removed = await ana
      .delete(`/api/v1/purchase-cycles/${cycle.id}/orders/${pedro.id}`)
      .expect(200);
    expect(removed.body).toMatchObject({ neededUnits: 3, ordersOutside: 1 });
  });

  it('offers leftovers instead of taking them, oldest purchase first', async () => {
    const cycle = await newCycle();
    await buy(cycle, 8).expect(201);
    expect(await surplusOf()).toBe(2);
    const ana2 = await order('Ana Paula', [[fone, 3]]);
    expect(ana2).toMatchObject({ fulfillmentStatus: 'awaiting_purchase' });
    expect(ana2.items[0]!.leftoverAvailable).toBe(2);
    const used = (await post(`orders/${ana2.id}/use-leftovers`).expect(200)).body as OrderDto;
    expect(used.items[0]).toMatchObject({ allocatedQuantity: 2, leftoverAvailable: 0 });
    await post(`orders/${ana2.id}/use-leftovers`).expect(409);
    expect(await surplusOf()).toBe(0);
  });

  it('keeps initial stock as a standalone purchase until someone allocates it', async () => {
    await post('purchases', purchase(4)).expect(201);
    expect(await allocated()).toEqual([0, 0, 0]);
    const leftovers = await read<LeftoverListDto>('leftovers');
    expect(leftovers.items[0]).toMatchObject({
      available: 4,
      pending: 6,
      lines: [{ standalone: true, cycleName: null }],
    });
    await post(`leftovers/${fone}/allocate`).expect(204);
    expect(await allocated()).toEqual([2, 1, 1]);
    await post(`leftovers/${fone}/allocate`).expect(409);
  });

  it('redoes the allocations when a purchase is corrected or deleted', async () => {
    const cycle = await newCycle();
    const id = (await buy(cycle, 6).expect(201)).body.id as string;
    await ana.patch(`/api/v1/purchases/${id}`).send({ quantity: 3 }).expect(204);
    expect(await allocated()).toEqual([2, 1, 0]);
    await ana.patch(`/api/v1/purchases/${id}`).send({ quantity: 5 }).expect(204);
    expect(await allocated()).toEqual([2, 1, 2]);
    await ana.delete(`/api/v1/purchases/${id}`).expect(204);
    expect(await allocated()).toEqual([0, 0, 0]);
    expect(row(await cycleOf(cycle)).state).toBe('not_bought');
  });

  it('refills the demand from another purchase when one is deleted', async () => {
    const cycle = await newCycle();
    const first = (await buy(cycle, 6).expect(201)).body.id as string;
    await buy(cycle, 4).expect(201);
    await ana.delete(`/api/v1/purchases/${first}`).expect(204);
    expect(await allocated()).toEqual([2, 1, 1]);
  });

  it('moves units between orders without losing the origin', async () => {
    const cycle = await newCycle();
    await buy(cycle, 3).expect(201);
    const move = (from: OrderDto, to: OrderDto, quantity: number) =>
      post('allocations/move', {
        fromItemId: from.items[0]!.id,
        toItemId: to.items[0]!.id,
        quantity,
      });
    await move(joao, pedro, 2).expect(204);
    expect(await allocated()).toEqual([0, 1, 2]);
    expect((await move(joao, pedro, 1).expect(409)).body.code).toBe('MOVE_ABOVE_ALLOCATED');
    expect((await move(pedro, maria, 1).expect(409)).body.code).toBe('MOVE_ABOVE_PENDING');
    await move(pedro, pedro, 1).expect(400);
    const history = await read<{ action: string }[]>(`orders/${pedro.id}/history`);
    expect(history.map((event) => event.action)).toContain('allocation.moved');
  });

  it('delivers partially, completely, and undoes', async () => {
    const cycle = await newCycle();
    await buy(cycle, 6).expect(201);
    const itemId = pedro.items[0]!.id;
    const partial = (await deliver(pedro, { items: [{ itemId, quantity: 1 }] }).expect(201))
      .body as OrderDto;
    expect(partial).toMatchObject({ fulfillmentStatus: 'ready_for_delivery' });
    expect(partial.items[0]!.deliveredQuantity).toBe(1);

    const key = randomUUID();
    await deliver(pedro, {}, key).expect(201);
    const done = (await deliver(pedro, {}, key).expect(201)).body as OrderDto;
    expect(done.fulfillmentStatus).toBe('delivered');
    expect(done.deliveries).toHaveLength(2);
    expect(done.deliveries[1]).toMatchObject({
      deliveredByName: 'ana',
      items: [{ productName: 'Fone', quantity: 2 }],
    });
    expect((await deliver(pedro).expect(409)).body.code).toBe('NOTHING_TO_DELIVER');

    const last = done.deliveries[1]!.id;
    const undone = await post(`orders/${pedro.id}/deliveries/${last}/revert`).expect(200);
    expect(undone.body).toMatchObject({ fulfillmentStatus: 'ready_for_delivery' });
    expect(undone.body.items[0].deliveredQuantity).toBe(1);
    await post(`orders/${pedro.id}/deliveries/${last}/revert`).expect(409);
    await post(`orders/${joao.id}/deliveries/${last}/revert`).expect(404);
  });

  it('delivers only what was bought for the order', async () => {
    const itemId = joao.items[0]!.id;
    await deliver(joao).expect(409);
    await buy(await newCycle(), 1).expect(201);
    expect((await deliver(joao, { items: [{ itemId, quantity: 2 }] }).expect(409)).body.code).toBe(
      'DELIVERY_ABOVE_ALLOCATED',
    );
    await deliver(joao, {
      items: [
        { itemId, quantity: 1 },
        { itemId, quantity: 1 },
      ],
    }).expect(409);
    const draft = await order('Rascunho', [[fone, 1]], { draft: true });
    await deliver(draft).expect(409);
  });

  it('protects delivered units from changes to their purchase', async () => {
    const cycle = await newCycle();
    const id = (await buy(cycle, 3).expect(201)).body.id as string;
    await deliver(joao).expect(201);
    const code = async (body: object) =>
      (await ana.patch(`/api/v1/purchases/${id}`).send(body).expect(409)).body.code;
    expect(await code({ quantity: 1 })).toBe('PURCHASE_DELIVERED');
    expect(await code({ unitCost: { amountMinor: '1', currency: 'BRL' } })).toBe(
      'PURCHASE_DELIVERED',
    );
    expect((await ana.delete(`/api/v1/purchases/${id}`).expect(409)).body.code).toBe(
      'PURCHASE_DELIVERED',
    );
    // Dá para diminuir até o que já saiu.
    await ana.patch(`/api/v1/purchases/${id}`).send({ quantity: 2 }).expect(204);
    expect(await allocated()).toEqual([2, 0, 0]);
    await post(`orders/${joao.id}/cancel`).expect(409);
  });

  it('turns the units of a cancelled or reduced order into leftovers', async () => {
    const cycle = await newCycle();
    await buy(cycle, 6).expect(201);
    await post(`orders/${joao.id}/cancel`).expect(200);
    const leftovers = await read<LeftoverListDto>('leftovers');
    expect(leftovers.items[0]).toMatchObject({
      available: 2,
      lines: [{ unitCost: { amountMinor: '5000', currency: 'BRL' }, cycleName: 'Viagem' }],
    });

    const current = await reread(pedro);
    const [line] = current.items;
    const lower = {
      items: [{ id: line!.id, productId: fone, quantity: 1, unitPriceMinor: '100' }],
    };
    const patch = (version: string) =>
      ana.patch(`/api/v1/orders/${pedro.id}`).set('If-Match', version).send(lower);
    expect((await patch(current.version).expect(409)).body.code).toBe('ORDER_ITEM_BELOW_ALLOCATED');
    const release = (quantity: number) =>
      post(`orders/${pedro.id}/items/${line!.id}/release`, { quantity });
    await release(4).expect(409);
    const released = (await release(2).expect(200)).body as OrderDto;
    await patch(released.version).expect(200);
    expect(await surplusOf()).toBe(4);
  });

  it('writes off lost units from the leftovers', async () => {
    await post('purchases', purchase(3, relogio)).expect(201);
    const writeOff = (quantity: number) =>
      post(`leftovers/${relogio}/write-off`, { quantity, reason: 'Quebrou' });
    await writeOff(4).expect(409);
    await writeOff(2).expect(204);
    expect(await surplusOf(relogio)).toBe(1);
    const id = (await context.prisma.purchaseLine.findFirstOrThrow()).id;
    await ana.patch(`/api/v1/purchases/${id}`).send({ quantity: 1 }).expect(409);
    await ana.delete(`/api/v1/purchases/${id}`).expect(409);
  });

  it('converts other currencies with the rate of each purchase', async () => {
    await ana
      .patch(`/api/v1/products/${fone}`)
      .send({ estimatedCost: { amountMinor: '1000', currency: 'USD' } })
      .expect(200);
    const cycle = await newCycle();
    // Sem taxa conhecida, a estimativa em dólar não vira reais.
    expect(cycle).toMatchObject({ remainingEstimateMinor: '0', productsWithoutEstimate: 1 });
    const body = {
      productId: fone,
      quantity: 2,
      unitCost: { amountMinor: '999', currency: 'USD' },
    };
    await post(`purchase-cycles/${cycle.id}/purchases`, body).expect(400);
    await post(`purchase-cycles/${cycle.id}/purchases`, { ...body, exchangeRate: '0' }).expect(400);
    await post(`purchase-cycles/${cycle.id}/purchases`, {
      ...body,
      exchangeRate: '5.4321',
    }).expect(201);
    const after = await cycleOf(cycle);
    expect(after.suggestedRates).toEqual({ USD: '5.4321' });
    // 19,98 USD × 5,4321 e, para as 4 que faltam, 40,00 USD × 5,4321.
    expect(after).toMatchObject({
      spentMinor: '10853',
      remainingEstimateMinor: '21728',
      productsWithoutEstimate: 0,
    });
    const typed = await ana
      .patch(`/api/v1/purchase-cycles/${cycle.id}/products/${fone}`)
      .send({ estimatedCost: { amountMinor: '5000', currency: 'BRL' } })
      .expect(200);
    expect(typed.body).toMatchObject({ remainingEstimateMinor: '20000' });
    expect(row(typed.body).estimateFromList).toBe(true);
  });

  it('marks a product as unavailable until it is bought', async () => {
    const cycle = await newCycle();
    const path = `/api/v1/purchase-cycles/${cycle.id}/products/${fone}`;
    const marked = await ana.patch(path).send({ unavailable: true }).expect(200);
    expect(marked.body).toMatchObject({ missingUnits: 0, productsWithoutEstimate: 0 });
    expect(row(marked.body)).toMatchObject({ state: 'unavailable', missing: 6 });
    await buy(cycle, 1).expect(201);
    expect(row(await cycleOf(cycle)).state).toBe('partially_bought');
  });

  it('keeps counters equal to a recalculation, with the database as last barrier', async () => {
    const cycle = await newCycle();
    const id = (await buy(cycle, 5).expect(201)).body.id as string;
    await buy(cycle, 3).expect(201);
    await deliver(joao).expect(201);
    await post(`orders/${maria.id}/cancel`).expect(200);
    await ana.patch(`/api/v1/purchases/${id}`).send({ quantity: 4 }).expect(204);
    await post(`leftovers/${fone}/write-off`, { quantity: 1, reason: 'Sumiu' });

    const lines = await context.prisma.purchaseLine.findMany({
      include: { allocations: true, writeOffs: true },
    });
    for (const line of lines) {
      expect(line.allocatedQuantity).toBe(line.allocations.reduce((s, a) => s + a.quantity, 0));
      expect(line.writtenOffQuantity).toBe(line.writeOffs.reduce((s, w) => s + w.quantity, 0));
      expect(line.allocatedQuantity + line.writtenOffQuantity).toBeLessThanOrEqual(line.quantity);
    }
    const items = await context.prisma.orderItem.findMany({
      include: { allocations: true, deliveries: { include: { delivery: true } } },
    });
    for (const item of items) {
      expect(item.allocatedQuantity).toBe(item.allocations.reduce((s, a) => s + a.quantity, 0));
      expect(item.deliveredQuantity).toBe(
        item.deliveries.filter((d) => !d.delivery.revertedAt).reduce((s, d) => s + d.quantity, 0),
      );
      expect(item.deliveredQuantity).toBeLessThanOrEqual(item.allocatedQuantity);
      expect(item.allocatedQuantity).toBeLessThanOrEqual(item.quantity);
    }
    await expect(
      context.prisma.purchaseLine.update({ where: { id }, data: { allocatedQuantity: 99 } }),
    ).rejects.toThrow();
    await expect(
      context.prisma.orderItem.update({
        where: { id: pedro.items[0]!.id },
        data: { deliveredQuantity: 99 },
      }),
    ).rejects.toThrow();
  });
});
