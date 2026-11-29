import { randomUUID } from 'node:crypto';
import type {
  CycleResultDto,
  DashboardDto,
  OrderOverviewDto,
  OrderResultDto,
  ProductDto,
} from '@ordely/contracts';
import { ROLES, type Role, canAny } from '@ordely/domain';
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
import { discoverRoutes, label } from './support/routes.js';

const routes = databaseUrl ? await discoverRoutes() : [];
const protectedRoutes = routes.filter((route) => !route.isPublic && !route.noTenant);
const everyCase = ROLES.flatMap((role) =>
  protectedRoutes.map((route) => ({ role, name: label(route), route })),
);

describe.skipIf(!databaseUrl)('permissions by profile', () => {
  let context: TestApp;
  const people = {} as Record<Role, Client>;
  let ids: { product: string; order: string; cycle: string; customer: string };

  beforeAll(async () => {
    context = await createTestApp();
    await resetDatabase(context.prisma);
    people.owner = await signUp(context, 'ana@teste.dev');
    await createOrganization(people.owner, 'Loja da Ana');
    for (const role of ['manager', 'seller', 'buyer'] as const) {
      people[role] = await addMember(context, people.owner, `${role}@teste.dev`, role);
    }
    const ana = people.owner;
    const product = await createResource(ana, 'products', {
      name: 'Fone',
      estimatedCost: { amountMinor: '4000', currency: 'BRL' },
    });
    const customer = await createResource(ana, 'customers', { name: 'João' });
    const send = (path: string, body: object) =>
      ana.post(`/api/v1/${path}`).set('Idempotency-Key', randomUUID()).send(body).expect(201);
    const order = await send('orders', {
      customerId: customer,
      items: [{ productId: product, quantity: 2, unitPriceMinor: '10000' }],
      advance: { amountMinor: '5000', method: 'pix' },
    });
    const cycle = await send('purchase-cycles', { name: 'Viagem', startsOn: '2026-12-12' });
    await send(`purchase-cycles/${cycle.body.id}/purchases`, {
      productId: product,
      quantity: 2,
      unitCost: { amountMinor: '4100', currency: 'BRL' },
    });
    await send(`orders/${order.body.id}/deliveries`, {});
    ids = { product, customer, order: order.body.id, cycle: cycle.body.id };
  });
  afterAll(() => context.app.close());

  it('has a declared permission on every route of an organization', () => {
    expect(protectedRoutes.length).toBeGreaterThan(40);
    expect(protectedRoutes.filter((route) => route.permissions.length === 0).map(label)).toEqual(
      [],
    );
  });

  // Identificadores que não existem: quem pode recebe outra recusa; quem não pode, 403.
  it.each(everyCase)('$role: $name', async ({ role, route }) => {
    const path = route.path.replace(/:\w+/g, () => randomUUID());
    const response = await people[role][route.method](path)
      .set('Idempotency-Key', randomUUID())
      .set('If-Match', new Date().toISOString())
      .send({});
    if (canAny(role, route.permissions)) expect(response.status).not.toBe(403);
    else {
      expect(response.status).toBe(403);
      expect(response.body.code).toBe('FORBIDDEN');
    }
  });

  const read = async <T extends object>(role: Role, path: string) =>
    (await people[role].get(`/api/v1/${path}`).expect(200)).body as T;

  it('sends product cost only to who may see it', async () => {
    for (const role of ['owner', 'manager', 'buyer'] as const) {
      expect(
        (await read<ProductDto>(role, `products/${ids.product}`)).estimatedCost,
      ).not.toBeNull();
    }
    const one = await read<ProductDto>('seller', `products/${ids.product}`);
    const list = await read<{ items: ProductDto[] }>('seller', 'products');
    const found = await read<{ items: ProductDto[] }>('seller', 'products?search=fone');
    expect([one, ...list.items, ...found.items].map((p) => p.estimatedCost)).toEqual([
      null,
      null,
      null,
    ]);
    // Cadastrar sem custo pode; informar custo, não.
    await people.seller.post('/api/v1/products').send({ name: 'Capa' }).expect(201);
    await people.seller
      .post('/api/v1/products')
      .send({ name: 'Cabo', estimatedCost: { amountMinor: '1', currency: 'BRL' } })
      .expect(403);
  });

  it('shows a buyer the cost, but never the profit or the revenue', async () => {
    const order = await read<OrderResultDto>('buyer', `orders/${ids.order}/result`);
    expect(order.realizedCostMinor).toBe('8200');
    expect([order.estimatedProfitMinor, order.realizedProfitMinor]).toEqual([null, null]);
    const cycle = await read<CycleResultDto>('buyer', `purchase-cycles/${ids.cycle}/result`);
    expect(cycle.spentMinor).toBe('8200');
    expect([cycle.revenueMinor, cycle.marginMinor]).toEqual([null, null]);
    const owner = await read<OrderResultDto>('owner', `orders/${ids.order}/result`);
    expect(owner.realizedProfitMinor).toBe('11800');
  });

  it.each(['seller', 'buyer'] as const)('hides the business totals from a %s', async (role) => {
    const dashboard = await read<DashboardDto>(role, 'dashboard');
    expect(dashboard).toMatchObject({
      receivableMinor: null,
      weeks: [],
      debtors: [],
      period: { salesMinor: null, receivedMinor: null, realizedProfitMinor: null },
      previous: { salesMinor: null, receivedMinor: null, realizedProfitMinor: null },
    });
    const overview = await read<OrderOverviewDto>(role, 'orders/overview');
    expect(overview).toMatchObject({ purchasedMinor: null, receivableMinor: null });
    // O saldo de um cliente continua visível: é o que se cobra dele.
    const one = await read<OrderOverviewDto>(role, `orders/overview?customerId=${ids.customer}`);
    expect(one.receivableMinor).toBe('15000');
  });

  it('shows the totals to an owner and a manager', async () => {
    for (const role of ['owner', 'manager'] as const) {
      const dashboard = await read<DashboardDto>(role, 'dashboard');
      expect(dashboard.receivableMinor).toBe('15000');
      expect(dashboard.period.realizedProfitMinor).toBe('11800');
    }
  });
});
