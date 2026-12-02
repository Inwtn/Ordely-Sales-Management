import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ORGANIZATION_TABLES,
  deleteOrganization,
  exportOrganization,
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore: script em JavaScript, sem tipos
} from '../scripts/organization-data.mjs';
import { EXPORT_TABLES } from '../src/modules/identity/data-export.service.js';
import {
  type TestApp,
  createOrganization,
  createResource,
  createTestApp,
  databaseUrl,
  resetDatabase,
  signUp,
} from './support/app.js';

describe.skipIf(!databaseUrl)('organization data requests (LGPD)', () => {
  let context: TestApp;
  beforeAll(async () => {
    context = await createTestApp();
    await resetDatabase(context.prisma);
  });
  afterAll(() => context.app.close());

  it('knows every table that belongs to an organization', async () => {
    const rows = await context.prisma.$queryRaw<{ table: string }[]>`
      SELECT table_name AS "table" FROM information_schema.columns
      WHERE table_schema = 'public' AND column_name = 'organization_id' ORDER BY table_name`;
    expect(rows.map((row) => row.table)).toEqual(ORGANIZATION_TABLES);
  });

  it('exports the same tables as the store export in the app', () => {
    expect([...EXPORT_TABLES]).toEqual(ORGANIZATION_TABLES);
  });

  it('exports everything and deletes only the requested organization', async () => {
    const ids: string[] = [];
    for (const name of ['Sai', 'Fica']) {
      const owner = await signUp(context, `${name.toLowerCase()}@teste.dev`);
      ids.push(await createOrganization(owner, name));
      const customerId = await createResource(owner, 'customers', { name: `Cliente ${name}` });
      const productId = await createResource(owner, 'products', { name: `Produto ${name}` });
      const send = (path: string, body: object) =>
        owner.post(`/api/v1/${path}`).set('Idempotency-Key', randomUUID()).send(body).expect(201);
      const order = await send('orders', {
        customerId,
        items: [{ productId, quantity: 1, unitPriceMinor: '100' }],
        advance: { amountMinor: '50', method: 'pix' },
      });
      const cycle = await send('purchase-cycles', { name: 'Lista', startsOn: '2026-12-12' });
      await send(`purchase-cycles/${cycle.body.id}/purchases`, {
        productId,
        quantity: 2,
        unitCost: { amountMinor: '10', currency: 'BRL' },
      });
      await send(`orders/${order.body.id}/deliveries`, {});
    }
    const [gone, kept] = ids as [string, string];

    // Uma conexão só: o banco embutido não aceita outra ao mesmo tempo.
    await context.prisma.$disconnect();
    const client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();
    try {
      const data = await exportOrganization(client, gone);
      expect(data.users).toEqual([expect.objectContaining({ email: 'sai@teste.dev' })]);
      for (const table of ['customers', 'orders', 'payments', 'allocations', 'delivery_items']) {
        expect(data[table].length).toBeGreaterThan(0);
      }
      expect(JSON.stringify(data)).not.toMatch(/Fica|password|token/i);

      await expect(deleteOrganization(client, gone, 'Outro nome')).rejects.toThrow('nome');
      await deleteOrganization(client, gone, 'Sai');
      for (const table of ORGANIZATION_TABLES) {
        const result = await client.query(
          `SELECT organization_id, count(*)::int AS total FROM ${table} GROUP BY organization_id`,
        );
        expect(result.rows.map((row) => row.organization_id)).not.toContain(gone);
      }
      const left = await client.query('SELECT id FROM organizations');
      expect(left.rows).toEqual([{ id: kept }]);
      // A proteção da auditoria voltou.
      await expect(client.query('DELETE FROM audit_events')).rejects.toThrow('append-only');
    } finally {
      await client.end();
    }
  });
});
