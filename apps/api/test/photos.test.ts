import { randomUUID } from 'node:crypto';
import type {
  CustomerRowDto,
  CycleDto,
  OrderDto,
  OrderSummaryDto,
  ProductDto,
} from '@ordely/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

describe.skipIf(!databaseUrl)('product photos and list summaries', () => {
  let context: TestApp;
  let ana: Client;
  let seller: Client;
  let fone: string;
  let capa: string;
  let joao: string;
  let order: OrderDto;

  const read = async <T>(client: Client, path: string) =>
    (await client.get(`/api/v1/${path}`).expect(200)).body as T;
  const upload = (client: Client, body: Buffer) =>
    client.put(`/api/v1/products/${fone}/photo`).set('Content-Type', 'image/png').send(body);

  beforeAll(async () => {
    context = await createTestApp();
    await resetDatabase(context.prisma);
    ana = await signUp(context, 'ana@teste.dev');
    await createOrganization(ana, 'Loja da Ana');
    seller = await addMember(context, ana, 'vitor@teste.dev', 'seller');
    fone = await createResource(ana, 'products', { name: 'Fone' });
    capa = await createResource(ana, 'products', { name: 'Capa' });
    joao = await createResource(ana, 'customers', { name: 'João' });
    order = (
      await ana
        .post('/api/v1/orders')
        .set('Idempotency-Key', randomUUID())
        .send({
          customerId: joao,
          items: [
            { productId: fone, quantity: 2, unitPriceMinor: '10000' },
            { productId: capa, quantity: 1, unitPriceMinor: '3000' },
          ],
          advance: { amountMinor: '5000', method: 'pix' },
        })
        .expect(201)
    ).body as OrderDto;
  });

  afterAll(() => context.app.close());

  it('stores the photo, serves it with the real type and removes it', async () => {
    expect((await read<ProductDto>(ana, `products/${fone}`)).photoVersion).toBeNull();
    await ana.get(`/api/v1/products/${fone}/photo`).expect(404);
    const saved = (await upload(ana, PNG).expect(200)).body as ProductDto;
    expect(saved.photoVersion).not.toBeNull();
    const photo = await seller.get(`/api/v1/products/${fone}/photo`).expect(200);
    expect(photo.headers['content-type']).toBe('image/png');
    expect(Buffer.compare(photo.body as Buffer, PNG)).toBe(0);
    expect(photo.headers['cache-control']).toBe('private, max-age=604800, immutable');
    // Quem vende vê a foto, mas não troca.
    await upload(seller, PNG).expect(403);
    await upload(ana, Buffer.from('texto')).expect(400);
  });

  it('shows the photo where the product appears', async () => {
    const { photoVersion } = await read<ProductDto>(ana, `products/${fone}`);
    const detail = await read<OrderDto>(ana, `orders/${order.id}`);
    expect(detail.items.map((item) => item.photoVersion)).toEqual([photoVersion, null]);

    const { items } = await read<{ items: OrderSummaryDto[] }>(ana, 'orders?filter=all');
    expect(items[0]).toMatchObject({
      itemCount: 2,
      units: 3,
      allocatedUnits: 0,
      deliveredUnits: 0,
      preview: [
        { productId: fone, name: 'Fone', quantity: 2, photoVersion },
        { productId: capa, name: 'Capa', quantity: 1, photoVersion: null },
      ],
    });

    const cycle = (
      await ana
        .post('/api/v1/purchase-cycles')
        .set('Idempotency-Key', randomUUID())
        .send({ name: 'Viagem', startsOn: '2026-12-12' })
        .expect(201)
    ).body as CycleDto;
    const list = await read<CycleDto>(ana, `purchase-cycles/${cycle.id}`);
    expect(list.rows.find((row) => row.productId === fone)?.photoVersion).toBe(photoVersion);
  });

  it('sums what each customer owes and lists what they buy most', async () => {
    const { items } = await read<{ items: CustomerRowDto[] }>(seller, 'customers?status=owing');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      name: 'João',
      orders: 1,
      purchasedMinor: '23000',
      balanceMinor: '18000',
      products: [{ productId: fone, name: 'Fone' }, { productId: capa }],
    });
    expect(items[0]!.lastOrderOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('splits orders by the step they are in', async () => {
    const count = async (filter: string) =>
      (await read<{ items: OrderSummaryDto[] }>(ana, `orders?filter=${filter}`)).items.length;
    expect(await count('awaiting')).toBe(1);
    expect(await count('to_receive')).toBe(0);
    expect(await count('done')).toBe(0);
  });

  it('drops the photo', async () => {
    const removed = (await ana.delete(`/api/v1/products/${fone}/photo`).expect(200))
      .body as ProductDto;
    expect(removed.photoVersion).toBeNull();
    await ana.get(`/api/v1/products/${fone}/photo`).expect(404);
  });
});
