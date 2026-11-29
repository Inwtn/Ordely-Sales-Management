import { randomUUID } from 'node:crypto';
import { type MeDto, organizationSchema } from '@ordely/contracts';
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

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

describe.skipIf(!databaseUrl)('store settings', () => {
  let context: TestApp;
  let ana: Client;
  beforeAll(async () => {
    context = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(context.prisma);
    ana = await signUp(context, 'ana@teste.dev');
    await createOrganization(ana, 'Loja da Ana');
  });
  afterAll(() => context.app.close());

  const base = { name: 'Loja da Ana', baseCurrency: 'BRL' };
  const patch = (changes: object) =>
    ana.patch('/api/v1/organizations/current').send({ ...base, ...changes });
  const current = async () =>
    organizationSchema.parse((await ana.get('/api/v1/organizations/current')).body);

  it('keeps contact data, messages and preferences, and clears empty text', async () => {
    await patch({
      contactPhone: '(45) 99988-7766',
      contactEmail: 'loja@teste.dev',
      address: 'Rua A, 1',
      paymentMethods: ['pix', 'cash', 'pix'],
      defaultLeadDays: 7,
      messageGreeting: 'Oi, {nome}!',
      messageFooter: 'Pix: loja@teste.dev',
    }).expect(200);
    expect(await current()).toMatchObject({
      contactEmail: 'loja@teste.dev',
      paymentMethods: ['pix', 'cash'],
      defaultLeadDays: 7,
      messageFooter: 'Pix: loja@teste.dev',
    });
    // O que não vem não muda; texto vazio apaga.
    await patch({ messageFooter: '' }).expect(200);
    expect(await current()).toMatchObject({ messageFooter: null, defaultLeadDays: 7 });
    const me = (await ana.get('/api/v1/me')).body as MeDto;
    expect(me.organizations[0]!.messageGreeting).toBe('Oi, {nome}!');
  });

  it.each([
    [{ paymentMethods: [] }],
    [{ defaultLeadDays: -1 }],
    [{ defaultLeadDays: 400 }],
    [{ contactEmail: 'sem-arroba' }],
    [{ messageFooter: 'x'.repeat(501) }],
  ])('refuses invalid settings %j', async (changes) => {
    await patch(changes).expect(400);
  });

  it('receives only the accepted payment methods', async () => {
    const customerId = await createResource(ana, 'customers', { name: 'João' });
    const productId = await createResource(ana, 'products', { name: 'Fone' });
    await patch({ paymentMethods: ['pix'] }).expect(200);
    const order = { customerId, items: [{ productId, quantity: 1, unitPriceMinor: '100' }] };
    const refused = await ana
      .post('/api/v1/orders')
      .send({ ...order, advance: { amountMinor: '10', method: 'cash' } })
      .expect(400);
    expect(refused.body.errors[0].path).toBe('method');
    expect(await context.prisma.order.count()).toBe(0);
    const created = await ana.post('/api/v1/orders').send(order).expect(201);
    const pay = (method: string) =>
      ana
        .post(`/api/v1/orders/${created.body.id}/payments`)
        .set('Idempotency-Key', randomUUID())
        .send({ amountMinor: '10', method });
    await pay('card').expect(400);
    await pay('pix').expect(201);
  });

  const upload = (body: Buffer, type = 'image/png') =>
    ana.put('/api/v1/organizations/current/logo').set('Content-Type', type).send(body);

  it('stores the logo, serves it with the real type and removes it', async () => {
    await ana.get('/api/v1/organizations/current/logo').expect(404);
    expect((await current()).logoVersion).toBeNull();
    // O tipo declarado não vale: o arquivo é um PNG.
    await upload(PNG, 'image/jpeg').expect(204);
    const logo = await ana.get('/api/v1/organizations/current/logo').expect(200);
    expect(logo.headers['content-type']).toBe('image/png');
    expect(logo.headers['x-content-type-options']).toBe('nosniff');
    expect(Buffer.compare(logo.body as Buffer, PNG)).toBe(0);
    expect((await current()).logoVersion).not.toBeNull();
    await ana.delete('/api/v1/organizations/current/logo').expect(204);
    expect((await current()).logoVersion).toBeNull();
  });

  it('refuses anything that is not a small image', async () => {
    await upload(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>')).expect(
      400,
    );
    await upload(Buffer.from('texto')).expect(400);
    await ana
      .put('/api/v1/organizations/current/logo')
      .set('Content-Type', 'image/svg+xml')
      .send('<svg/>')
      .expect(400);
    await upload(Buffer.concat([PNG, Buffer.alloc(300 * 1024)])).expect(413);
    expect(await context.prisma.organizationLogo.count()).toBe(0);
  });
});
