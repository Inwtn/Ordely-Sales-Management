import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PASSWORD,
  type TestApp,
  createClient,
  createOrganization,
  createTestApp,
  databaseUrl,
  resetDatabase,
  signUp,
} from './support/app.js';

const PRODUCTS = 200;
const ORDERS = 500;
const SAMPLES = 20;
const TARGET_MS = 300;
// O banco embutido é bem mais lento e, de vez em quando, recusa a carga de dados com um erro de
// protocolo (`08P01`): a meta é conferida na CI, com Postgres de verdade, e aqui o teste é pulado.
const embedded = process.env['TEST_DATABASE_POOL_MAX'] === '1';

describe.skipIf(!databaseUrl || embedded)('purchase list performance', () => {
  let context: TestApp;
  beforeAll(async () => {
    context = await createTestApp();
    await resetDatabase(context.prisma);
  });
  afterAll(() => context.app.close());

  it(`reads ${PRODUCTS} products and ${ORDERS} orders under ${TARGET_MS} ms at p95`, async () => {
    const ana = await signUp(context, 'ana@teste.dev');
    const organizationId = await createOrganization(ana, 'Loja grande');
    const { prisma } = context;
    const userId = (await prisma.user.findFirstOrThrow()).id;
    const customerId = randomUUID();
    await prisma.customer.create({
      data: { id: customerId, organizationId, name: 'Cliente', searchName: 'cliente' },
    });
    const products = Array.from({ length: PRODUCTS }, (_, i) => ({
      id: randomUUID(),
      organizationId,
      name: `Produto ${i}`,
      searchName: `produto ${i}`,
      sku: `P${i}`,
    }));
    await prisma.product.createMany({ data: products });
    const cycleId = randomUUID();
    await prisma.purchaseCycle.create({
      data: { id: cycleId, organizationId, name: 'Grande', startsOn: new Date() },
    });
    await prisma.cycleProduct.createMany({
      data: products.map((p) => ({ organizationId, purchaseCycleId: cycleId, productId: p.id })),
    });
    const orders = Array.from({ length: ORDERS }, (_, i) => ({
      id: randomUUID(),
      organizationId,
      number: i + 1,
      customerId,
      lifecycle: 'confirmed' as const,
      fulfillmentStatus: 'partially_fulfilled' as const,
      financialStatus: 'pending' as const,
      currency: 'BRL',
      subtotalMinor: 400n,
      discountMinor: 0n,
      totalMinor: 400n,
      confirmedAt: new Date(Date.now() - (ORDERS - i) * 1000),
    }));
    await prisma.order.createMany({ data: orders });
    const items = orders.flatMap((order, i) =>
      [0, 1].map((position) => ({
        id: randomUUID(),
        organizationId,
        orderId: order.id,
        productId: products[(i * 2 + position) % PRODUCTS]!.id,
        productName: 'Produto',
        unitPriceMinor: 100n,
        quantity: 2,
        allocatedQuantity: 1,
        position,
        purchaseCycleId: cycleId,
      })),
    );
    await prisma.orderItem.createMany({ data: items });
    const lines = products.map((p) => ({
      id: randomUUID(),
      organizationId,
      productId: p.id,
      purchaseCycleId: cycleId,
      quantity: 5,
      allocatedQuantity: 5,
      unitCostMinor: 50n,
      currency: 'BRL',
      exchangeRate: '1',
      purchasedAt: new Date(),
      recordedById: userId,
      idempotencyKey: randomUUID(),
    }));
    await prisma.purchaseLine.createMany({ data: lines });
    const lineOf = new Map(lines.map((line) => [line.productId, line.id]));
    await prisma.allocation.createMany({
      data: items.map((item) => ({
        organizationId,
        purchaseLineId: lineOf.get(item.productId)!,
        orderItemId: item.id,
        quantity: 1,
        allocatedById: userId,
      })),
    });
    await prisma.$executeRawUnsafe('ANALYZE');

    const times: number[] = [];
    for (let sample = 0; sample < SAMPLES; sample += 1) {
      const start = performance.now();
      const response = await ana.get(`/api/v1/purchase-cycles/${cycleId}`).expect(200);
      times.push(performance.now() - start);
      expect(response.body.rows).toHaveLength(PRODUCTS);
      expect(response.body.neededUnits).toBe(ORDERS * 2 * 2);
    }
    const p95 = times.sort((a, b) => a - b)[Math.ceil(SAMPLES * 0.95) - 1]!;
    process.stdout.write(`lista de compras: p95 de ${p95.toFixed(0)} ms\n`);
    expect(p95).toBeLessThan(TARGET_MS);
  }, 120_000);

  it('reads the main screens with 10 thousand orders under the target at p95', async () => {
    const { prisma } = context;
    const organization = await prisma.organization.findFirstOrThrow();
    const customer = await prisma.customer.findFirstOrThrow();
    const product = await prisma.product.findFirstOrThrow();
    const total = 10_000;
    for (let start = ORDERS; start < total; start += 1000) {
      const orders = Array.from({ length: Math.min(1000, total - start) }, (_, i) => ({
        id: randomUUID(),
        organizationId: organization.id,
        number: start + i + 1,
        customerId: customer.id,
        lifecycle: 'confirmed' as const,
        fulfillmentStatus: 'awaiting_purchase' as const,
        financialStatus: 'pending' as const,
        currency: 'BRL',
        subtotalMinor: 100n,
        discountMinor: 0n,
        totalMinor: 100n,
        confirmedAt: new Date(Date.now() - i * 60_000),
      }));
      await prisma.order.createMany({ data: orders });
      await prisma.orderItem.createMany({
        data: orders.map((order) => ({
          organizationId: organization.id,
          orderId: order.id,
          productId: product.id,
          productName: 'Produto',
          unitPriceMinor: 100n,
          quantity: 1,
          position: 0,
        })),
      });
    }
    // Um pagamento por pedido do mês, para o financeiro ter movimentos de verdade.
    const user = await prisma.user.findFirstOrThrow();
    const paid = await prisma.order.findMany({ select: { id: true }, take: 2000 });
    await prisma.payment.createMany({
      data: paid.map((order) => ({
        organizationId: organization.id,
        orderId: order.id,
        amountMinor: 10n,
        currency: 'BRL',
        method: 'pix' as const,
        paidAt: new Date(),
        idempotencyKey: randomUUID(),
        recordedById: user.id,
      })),
    });
    // Em produção, as tabelas têm estatísticas. Sem elas, o planejador pode escolher um plano
    // ruim até o autoanalyze passar, e a medida oscila de uma tela para outra conforme o momento.
    await prisma.$executeRawUnsafe('ANALYZE');
    const ana = createClient(context);
    await ana
      .post('/api/v1/auth/sign-in/email')
      .send({ email: 'ana@teste.dev', password: PASSWORD })
      .expect(200);

    const screens = ['orders', 'orders/overview', 'dashboard', 'dashboard/insights', 'finance'];
    for (const path of [...screens, 'leftovers', 'customers', 'products']) {
      const times: number[] = [];
      for (let sample = 0; sample < SAMPLES; sample += 1) {
        const begin = performance.now();
        await ana.get(`/api/v1/${path}`).expect(200);
        times.push(performance.now() - begin);
      }
      const p95 = times.sort((a, b) => a - b)[Math.ceil(SAMPLES * 0.95) - 1]!;
      process.stdout.write(`${path} com 10 mil pedidos: p95 de ${p95.toFixed(0)} ms\n`);
      expect.soft(p95, path).toBeLessThan(TARGET_MS);
    }
  }, 600_000);
});
