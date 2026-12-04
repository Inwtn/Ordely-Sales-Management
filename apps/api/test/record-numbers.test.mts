import { randomUUID } from 'node:crypto';
import type { CustomerDto, OrderDto } from '@ordely/contracts';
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

describe.skipIf(!databaseUrl)('record numbers in addresses', () => {
  let context: TestApp;
  let ana: Client;
  let beto: Client;

  beforeAll(async () => {
    context = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(context.prisma);
    ana = await signUp(context, 'ana@teste.dev');
    await createOrganization(ana, 'Loja da Ana');
    beto = await signUp(context, 'beto@teste.dev');
    await createOrganization(beto, 'Loja do Beto');
  });
  afterAll(() => context.app.close());

  const lookup = (client: Client, kind: string, number: number | string) =>
    client.get(`/api/v1/lookup/${kind}/${number}`);

  it('numbers customers, products and lists per store, in order', async () => {
    const first = await createResource(ana, 'customers', { name: 'João' });
    const second = await createResource(ana, 'customers', { name: 'Maria' });
    const other = await createResource(beto, 'customers', { name: 'Pedro' });
    const read = async (client: Client, id: string) =>
      ((await client.get(`/api/v1/customers/${id}`).expect(200)).body as CustomerDto).number;
    expect([await read(ana, first), await read(ana, second), await read(beto, other)]).toEqual([
      1, 2, 1,
    ]);
    const product = await createResource(ana, 'products', { name: 'Fone' });
    expect((await ana.get(`/api/v1/products/${product}`).expect(200)).body.number).toBe(1);
    const cycle = await ana
      .post('/api/v1/purchase-cycles')
      .set('Idempotency-Key', randomUUID())
      .send({ name: 'Lista', startsOn: '2026-12-12' })
      .expect(201);
    expect(cycle.body.number).toBe(1);
  });

  it('turns a number into the id of this store’s record only', async () => {
    const anaCustomer = await createResource(ana, 'customers', { name: 'João' });
    const betoCustomer = await createResource(beto, 'customers', { name: 'Pedro' });
    expect((await lookup(ana, 'customers', 1).expect(200)).body).toEqual({ id: anaCustomer });
    expect((await lookup(beto, 'customers', 1).expect(200)).body).toEqual({ id: betoCustomer });
    await lookup(ana, 'customers', 2).expect(404);
    await lookup(ana, 'customers', 'abc').expect(404);
    await lookup(ana, 'customers', 0).expect(404);
    await lookup(ana, 'customers', '99999999999').expect(404);

    const productId = await createResource(ana, 'products', { name: 'Fone' });
    const order = (
      await ana
        .post('/api/v1/orders')
        .set('Idempotency-Key', randomUUID())
        .send({ customerId: anaCustomer, items: [{ productId, quantity: 1, unitPriceMinor: '100' }] })
        .expect(201)
    ).body as OrderDto;
    expect((await lookup(ana, 'orders', order.number).expect(200)).body).toEqual({ id: order.id });
    await lookup(beto, 'orders', order.number).expect(404);
    expect((await lookup(ana, 'products', 1).expect(200)).body).toEqual({ id: productId });
  });
});
