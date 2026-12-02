import { randomUUID } from 'node:crypto';
import {
  type ApiKeyDto,
  type CreatedApiKeyDto,
  EXTERNAL_REQUESTS_PER_MINUTE,
  type ExternalOrderResultDto,
  MAX_API_KEYS,
  type OrderDto,
} from '@ordely/contracts';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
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
import { discoverRoutes, label } from './support/routes.js';

const routes = databaseUrl ? await discoverRoutes() : [];

describe.skipIf(!databaseUrl)('orders from the seller’s site', () => {
  let context: TestApp;
  let ana: Client;
  let key: string;
  let fone: { id: string; sku: string };

  beforeAll(async () => {
    context = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(context.prisma);
    ana = await signUp(context, 'ana@teste.dev');
    await createOrganization(ana, 'Loja da Ana');
    fone = await product(ana, 'Fone');
    key = (await newKey(ana, 'Site')).key;
  });
  afterAll(() => context.app.close());

  async function product(client: Client, name: string) {
    const id = await createResource(client, 'products', { name });
    const { sku } = (await client.get(`/api/v1/products/${id}`).expect(200)).body as {
      sku: string;
    };
    return { id, sku };
  }
  async function newKey(client: Client, name: string) {
    const response = await client.post('/api/v1/api-keys').send({ name }).expect(201);
    return response.body as CreatedApiKeyDto;
  }
  /** O servidor do site: sem cookie e sem origem de navegador. */
  const site = (withKey: string | null = key) => {
    const call = request(context.app.getHttpServer()).post('/api/v1/integrations/orders');
    return withKey === null ? call : call.set('Authorization', `Bearer ${withKey}`);
  };
  const external = (extra: object = {}) => ({
    reference: '1001',
    source: 'shopify',
    customer: { name: 'João da Silva', phone: '(45) 99988-7766', email: 'joao@teste.dev' },
    items: [{ sku: fone.sku, name: 'Fone', quantity: 2, unitPriceMinor: '15000' }],
    ...extra,
  });
  const orderOf = async (client: Client, id: string) =>
    (await client.get(`/api/v1/orders/${id}`).expect(200)).body as OrderDto;

  it('receives the order as a draft, with the customer and the items matched by SKU', async () => {
    const response = await site().send(external()).expect(201);
    const result = response.body as ExternalOrderResultDto;
    expect(result).toMatchObject({ status: 'draft', repeated: false, matchedItems: 1 });
    expect(result.unmatchedItems).toEqual([]);

    const order = await orderOf(ana, result.id);
    expect(order).toMatchObject({
      lifecycle: 'draft',
      fulfillmentStatus: 'draft',
      totalMinor: '30000',
      customer: { name: 'João da Silva', phone: '+5545999887766' },
      payments: [],
    });
    expect(order.items.map((item) => [item.productId, item.quantity, item.unitPriceMinor])).toEqual(
      [[fone.id, 2, '15000']],
    );
    expect(order.external).toMatchObject({ source: 'shopify', reference: '1001', unmatched: [] });
    const history = (await ana.get(`/api/v1/orders/${order.id}/history`).expect(200)).body as {
      action: string;
      data: { source?: string; reference?: string } | null;
    }[];
    expect(history.find((event) => event.action === 'order.created')?.data).toMatchObject({
      source: 'shopify',
      reference: '1001',
    });
  });

  it('matches the SKU in any case and flags what it does not recognize', async () => {
    const inactive = await product(ana, 'Capa');
    await ana.patch(`/api/v1/products/${inactive.id}`).send({ active: false }).expect(200);
    const response = await site()
      .send(
        external({
          items: [
            { sku: fone.sku.toLowerCase(), quantity: 1, unitPriceMinor: '1000' },
            { sku: 'NAO-EXISTE', name: 'Camiseta', quantity: 3, unitPriceMinor: '5000' },
            { sku: inactive.sku, quantity: 1, unitPriceMinor: '700' },
          ],
        }),
      )
      .expect(201);
    expect(response.body).toMatchObject({
      matchedItems: 1,
      unmatchedItems: [
        { sku: 'NAO-EXISTE', quantity: 3, reason: 'unknown' },
        { sku: inactive.sku, quantity: 1, reason: 'inactive' },
      ],
    });
    const order = await orderOf(ana, response.body.id);
    expect(order.totalMinor).toBe('1000');
    expect(order.external?.unmatched).toEqual([
      {
        sku: 'NAO-EXISTE',
        name: 'Camiseta',
        quantity: 3,
        unitPriceMinor: '5000',
        reason: 'unknown',
      },
      { sku: inactive.sku, name: null, quantity: 1, unitPriceMinor: '700', reason: 'inactive' },
    ]);
  });

  it('keeps an order with no recognized item, so the seller still sees it', async () => {
    const response = await site()
      .send(external({ items: [{ sku: 'X', quantity: 1, unitPriceMinor: '100' }] }))
      .expect(201);
    const order = await orderOf(ana, response.body.id);
    expect(order).toMatchObject({ lifecycle: 'draft', items: [], totalMinor: '0' });
    expect(order.external?.unmatched).toHaveLength(1);
  });

  it('does not create the same order twice, but tells sources apart', async () => {
    const first = await site().send(external()).expect(201);
    const again = await site()
      .send(external({ notes: 'mudou' }))
      .expect(200);
    expect(again.body).toMatchObject({ id: first.body.id, repeated: true, matchedItems: 1 });
    expect(await context.prisma.order.count()).toBe(1);
    expect(await context.prisma.customer.count()).toBe(1);

    await site()
      .send(external({ source: 'woocommerce' }))
      .expect(201);
    await site()
      .send(external({ reference: '1002' }))
      .expect(201);
    expect(await context.prisma.order.count()).toBe(3);
    await Promise.all([
      site().send(external({ reference: '2000' })),
      site().send(external({ reference: '2000' })),
    ]);
    expect(
      await context.prisma.order.count({
        where: { external: { path: ['reference'], equals: '2000' } },
      }),
    ).toBe(1);
  });

  it('reuses the customer with the same phone or e-mail', async () => {
    const known = await createResource(ana, 'customers', {
      name: 'João',
      phone: '45 9 9988-7766',
    });
    const byPhone = await site().send(external()).expect(201);
    expect((await orderOf(ana, byPhone.body.id)).customer.id).toBe(known);
    const byEmail = await createResource(ana, 'customers', {
      name: 'Maria',
      email: 'Maria@Teste.dev',
    });
    const second = await site()
      .send(
        external({ reference: '1002', customer: { name: 'Maria S.', email: 'maria@teste.dev' } }),
      )
      .expect(201);
    expect((await orderOf(ana, second.body.id)).customer.id).toBe(byEmail);
    expect(await context.prisma.customer.count()).toBe(2);
  });

  it('shows what the site says it received, without recording a payment', async () => {
    const response = await site()
      .send(external({ paid: { amountMinor: '30000', method: 'pix' }, discountMinor: '99999' }))
      .expect(201);
    const order = await orderOf(ana, response.body.id);
    expect(order.payments).toEqual([]);
    expect(order.discountMinor).toBe('0');
    expect(order.external).toMatchObject({
      paid: { amountMinor: '30000', method: 'pix', paidAt: null },
      discountIgnored: true,
    });
    const discounted = await site()
      .send(external({ reference: '1002', discountMinor: '5000' }))
      .expect(201);
    expect(await orderOf(ana, discounted.body.id)).toMatchObject({
      discountMinor: '5000',
      totalMinor: '25000',
    });
  });

  it('validates the body and says which field is wrong', async () => {
    const response = await site()
      .send(external({ items: [{ sku: fone.sku, quantity: 0, unitPriceMinor: '1,50' }] }))
      .expect(400);
    expect(response.body.errors.map((error: { path: string }) => error.path)).toEqual([
      'items.0.quantity',
      'items.0.unitPriceMinor',
    ]);
    await site().send({ reference: '1' }).expect(400);
    expect(await context.prisma.order.count()).toBe(0);
  });

  it('refuses a missing, unknown, malformed or revoked key', async () => {
    const refused = async (call: request.Test) => {
      const response = await call.send(external()).expect(401);
      expect(response.body.code).toBe('API_KEY_INVALID');
    };
    await refused(site(null));
    await refused(site('ordely_chave-que-nao-existe'));
    await refused(site('sem-o-prefixo'));
    await refused(
      request(context.app.getHttpServer())
        .post('/api/v1/integrations/orders')
        .set('Authorization', `Basic ${key}`),
    );

    const created = await newKey(ana, 'Outra');
    await site(created.key).send(external()).expect(201);
    await ana.delete(`/api/v1/api-keys/${created.id}`).expect(204);
    await refused(site(created.key));
    expect(await context.prisma.order.count()).toBe(1);
  });

  it('stops working when who created the key leaves the store', async () => {
    const manager = await addMember(context, ana, 'gerente@teste.dev', 'manager');
    const theirs = (await newKey(manager, 'Do gerente')).key;
    await site(theirs).send(external()).expect(201);
    await context.prisma.membership.updateMany({
      where: { user: { email: 'gerente@teste.dev' } },
      data: { deactivatedAt: new Date() },
    });
    await site(theirs)
      .send(external({ reference: '1002' }))
      .expect(401);
    // As chaves de quem continua na loja seguem valendo.
    await site()
      .send(external({ reference: '1003' }))
      .expect(201);
  });

  it('limits the requests of each key per minute', async () => {
    const other = (await newKey(ana, 'Outra')).key;
    for (let call = 1; call <= EXTERNAL_REQUESTS_PER_MINUTE; call += 1) {
      const response = await site().send(external());
      expect(response.status).toBe(call === 1 ? 201 : 200);
    }
    const blocked = await site().send(external()).expect(429);
    expect(blocked.body.code).toBe('TOO_MANY_REQUESTS');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    expect(blocked.headers['x-ratelimit-remaining']).toBe('0');
    // O limite é de cada chave.
    await site(other)
      .send(external({ reference: '9' }))
      .expect(201);
  });

  it('never reads or writes another store’s data with a key', async () => {
    const beto = await signUp(context, 'beto@teste.dev');
    await createOrganization(beto, 'Loja do Beto');
    const betoFone = await product(beto, 'Fone do Beto');
    const betoOnly = await product(beto, 'Capa do Beto');
    const betoKey = (await newKey(beto, 'Site do Beto')).key;
    expect(betoFone.sku).toBe(fone.sku);

    // O mesmo SKU e o mesmo pedido, nas duas lojas: cada chave só enxerga a própria.
    const mine = await site().send(external()).expect(201);
    const theirs = await site(betoKey).send(external()).expect(201);
    expect(mine.body.id).not.toBe(theirs.body.id);
    expect((await orderOf(ana, mine.body.id)).items[0]?.productId).toBe(fone.id);
    expect((await orderOf(beto, theirs.body.id)).items[0]?.productId).toBe(betoFone.id);
    await ana.get(`/api/v1/orders/${theirs.body.id}`).expect(404);

    // Um SKU que só existe na outra loja não é reconhecido.
    const foreign = await site()
      .send(
        external({
          reference: '1002',
          items: [{ sku: betoOnly.sku, quantity: 1, unitPriceMinor: '100' }],
        }),
      )
      .expect(201);
    expect(foreign.body.unmatchedItems).toHaveLength(betoOnly.sku === fone.sku ? 0 : 1);
    const list = (await ana.get('/api/v1/orders').expect(200)).body as { items: { id: string }[] };
    expect(list.items.map((order) => order.id)).not.toContain(theirs.body.id);

    // A chave de uma loja não abre as rotas da loja, nem apaga a chave de outra.
    await request(context.app.getHttpServer())
      .get('/api/v1/orders')
      .set('Authorization', `Bearer ${key}`)
      .expect(401);
    const betoKeys = (await beto.get('/api/v1/api-keys').expect(200)).body as ApiKeyDto[];
    await ana.delete(`/api/v1/api-keys/${betoKeys[0]!.id}`).expect(404);
    await site(betoKey)
      .send(external({ reference: '1003' }))
      .expect(201);
  });

  it('shows the key once, keeps only its hash and lists it without secrets', async () => {
    const created = await newKey(ana, 'Segunda');
    expect(created.key).toMatch(/^ordely_[A-Za-z0-9_-]{43}$/);
    expect(created.key.startsWith(created.prefix)).toBe(true);
    const row = await context.prisma.apiKey.findUniqueOrThrow({ where: { id: created.id } });
    expect(row.keyHash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(row)).not.toContain(created.key);

    const listed = (await ana.get('/api/v1/api-keys').expect(200)).body as ApiKeyDto[];
    expect(listed.map((item) => item.name)).toEqual(['Segunda', 'Site']);
    expect(JSON.stringify(listed)).not.toContain(created.key);
    expect(listed[0]).toMatchObject({ createdByName: 'ana', lastUsedAt: null });

    await site(created.key).send(external()).expect(201);
    const used = (await ana.get('/api/v1/api-keys').expect(200)).body as ApiKeyDto[];
    expect(used.find((item) => item.id === created.id)?.lastUsedAt).not.toBeNull();
    await ana.delete(`/api/v1/api-keys/${created.id}`).expect(204);
    await ana.delete(`/api/v1/api-keys/${created.id}`).expect(404);
    expect(
      ((await ana.get('/api/v1/api-keys').expect(200)).body as ApiKeyDto[]).map(
        (item) => item.name,
      ),
    ).toEqual(['Site']);
    const audit = await context.prisma.auditEvent.findMany({ where: { entityType: 'api_key' } });
    expect(audit.map((event) => event.action).sort()).toEqual([
      'api_key.created',
      'api_key.created',
      'api_key.revoked',
    ]);
    expect(JSON.stringify(audit)).not.toContain(created.key);
  });

  it('limits how many keys a store keeps active', async () => {
    for (let index = 1; index < MAX_API_KEYS; index += 1) await newKey(ana, `Chave ${index}`);
    const refused = await ana.post('/api/v1/api-keys').send({ name: 'Demais' }).expect(409);
    expect(refused.body.code).toBe('TOO_MANY_API_KEYS');
    const [first] = (await ana.get('/api/v1/api-keys').expect(200)).body as ApiKeyDto[];
    await ana.delete(`/api/v1/api-keys/${first!.id}`).expect(204);
    await newKey(ana, 'Cabe de novo');
    await ana.post('/api/v1/api-keys').send({ name: '' }).expect(400);
  });

  it('publishes the OpenAPI document without a session or a key', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/api/v1/integrations/openapi.json')
      .expect(200);
    expect(response.body.openapi).toBe('3.1.0');
    expect(Object.keys(response.body.paths)).toEqual(['/integrations/orders']);
    const schemas = response.body.components.schemas;
    expect(Object.keys(schemas).sort()).toEqual([
      'ExternalOrder',
      'ExternalOrderResult',
      'Problem',
    ]);
    expect(schemas.ExternalOrder.required).toEqual(['reference', 'customer', 'items']);
    expect(JSON.stringify(response.body)).not.toContain('$schema');
  });

  it('keeps every key-authenticated route behind a key', async () => {
    const withKey = routes.filter((route) => route.apiKey);
    // Uma rota nova com chave obriga a conferir aqui o que ela recusa.
    expect(withKey.map(label)).toEqual(['POST /api/v1/integrations/orders']);
    for (const route of withKey) {
      const path = route.path.replace(/:\w+/g, () => randomUUID());
      await request(context.app.getHttpServer())[route.method](path).send({}).expect(401);
      // Um navegador com sessão e origem não passa sem a chave.
      await ana[route.method](path).send(external()).expect(401);
    }
  });
});
