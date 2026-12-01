import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  checkDatabase,
  expectedMigrations,
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore: script em JavaScript, sem tipos
} from '../scripts/check-database.mjs';
import {
  type TestApp,
  createOrganization,
  createResource,
  createTestApp,
  databaseUrl,
  resetDatabase,
  signUp,
} from './support/app.js';

describe.skipIf(!databaseUrl)('database check after a restore', () => {
  let context: TestApp;
  let client: pg.Client;
  beforeAll(async () => {
    context = await createTestApp();
    await resetDatabase(context.prisma);
    client = new pg.Client({ connectionString: databaseUrl! });
    await client.connect();
  });
  afterAll(async () => {
    await client.end();
    await context.app.close();
  });

  it('finds the migrations, the data and consistent counters in a healthy database', async () => {
    const owner = await signUp(context, 'ana@teste.dev');
    await createOrganization(owner, 'Loja da Ana');
    const customerId = await createResource(owner, 'customers', { name: 'João' });
    const productId = await createResource(owner, 'products', { name: 'Fone' });
    await owner
      .post('/api/v1/orders')
      .set('Idempotency-Key', 'conferencia-de-restauracao')
      .send({
        customerId,
        items: [{ productId, quantity: 2, unitPriceMinor: '1000' }],
        advance: { amountMinor: '500', method: 'pix' },
      })
      .expect(201);

    const result = await checkDatabase(client);
    expect(result.problems).toEqual([]);
    expect(result.migrations).toBe(expectedMigrations().length);
    expect(result.counts).toMatchObject({ organizations: 1, orders: 1, payments: 1 });
    expect(new Date(result.latest.lastPayment).getTime()).toBeGreaterThan(0);
  });

  it('points out a migration that the database does not have', async () => {
    const result = await checkDatabase(client, [...expectedMigrations(), '29991231000000_futura']);
    expect(result.problems).toEqual(['Migrations não aplicadas: 29991231000000_futura']);
  });
});
