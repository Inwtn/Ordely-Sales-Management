/**
 * Confere um banco depois de uma restauração (docs/OPERATIONS.md, "Backup e restauração"):
 * migrations aplicadas, contagens, até quando vão os dados e se os contadores batem com o que
 * os registros dizem. Só lê; pode apontar para o banco de produção ou para uma cópia.
 *
 *   node scripts/check-database.mjs
 *
 * Usa DATABASE_URL_UNPOOLED ou DATABASE_URL. Sai com erro se algo não bater.
 */
import { readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import pg from 'pg';

const MIGRATIONS = fileURLToPath(new URL('../prisma/migrations', import.meta.url));

/** Cada contador gravado tem de ser igual à soma dos registros que ele resume. */
const COUNTERS = [
  [
    'pago de cada pedido',
    `SELECT o.id FROM orders o
     WHERE o.paid_minor <> COALESCE((SELECT sum(p.amount_minor) FROM payments p WHERE p.order_id = o.id), 0)`,
  ],
  [
    'unidades alocadas de cada compra',
    `SELECT l.id FROM purchase_lines l
     WHERE l.allocated_quantity <> COALESCE((SELECT sum(a.quantity) FROM allocations a WHERE a.purchase_line_id = l.id), 0)`,
  ],
  [
    'unidades baixadas de cada compra',
    `SELECT l.id FROM purchase_lines l
     WHERE l.written_off_quantity <> COALESCE((SELECT sum(w.quantity) FROM write_offs w WHERE w.purchase_line_id = l.id), 0)`,
  ],
  [
    'unidades alocadas de cada item de pedido',
    `SELECT i.id FROM order_items i
     WHERE i.allocated_quantity <> COALESCE((SELECT sum(a.quantity) FROM allocations a WHERE a.order_item_id = i.id), 0)`,
  ],
  [
    'unidades entregues de cada item de pedido',
    `SELECT i.id FROM order_items i
     WHERE i.delivered_quantity <> COALESCE((
       SELECT sum(di.quantity) FROM delivery_items di
       JOIN deliveries d ON d.id = di.delivery_id AND d.reverted_at IS NULL
       WHERE di.order_item_id = i.id), 0)`,
  ],
];

const TABLES = [
  'organizations',
  'users',
  'memberships',
  'customers',
  'products',
  'orders',
  'payments',
  'purchase_lines',
  'audit_events',
];

/** Os nomes das migrations do código, na ordem em que são aplicadas. */
export const expectedMigrations = () =>
  readdirSync(MIGRATIONS, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

/**
 * Devolve o que foi visto e o que está errado (`problems`, vazio se estiver tudo certo).
 * `expected` existe para os testes; a linha de comando usa as migrations do repositório.
 */
export async function checkDatabase(client, expected = expectedMigrations()) {
  const problems = [];

  const { rows: applied } = await client.query(
    'SELECT migration_name AS name, finished_at, rolled_back_at FROM _prisma_migrations',
  );
  const done = new Set(
    applied.filter((row) => row.finished_at && !row.rolled_back_at).map((row) => row.name),
  );
  const missing = expected.filter((name) => !done.has(name));
  if (missing.length > 0) problems.push(`Migrations não aplicadas: ${missing.join(', ')}`);
  const unfinished = applied.filter((row) => !row.finished_at && !row.rolled_back_at);
  if (unfinished.length > 0) {
    problems.push(`Migrations incompletas: ${unfinished.map((row) => row.name).join(', ')}`);
  }

  const counts = {};
  for (const table of TABLES) {
    counts[table] = Number((await client.query(`SELECT count(*) AS n FROM ${table}`)).rows[0].n);
  }

  // Até onde vão os dados: é o que mostra se a restauração voltou ao instante pedido.
  const { rows } = await client.query(`
    SELECT (SELECT max(created_at) FROM orders) AS "lastOrder",
           (SELECT max(paid_at) FROM payments) AS "lastPayment",
           (SELECT max(occurred_at) FROM audit_events) AS "lastEvent"`);
  const latest = rows[0];

  for (const [what, sql] of COUNTERS) {
    const { rows: wrong } = await client.query(sql);
    if (wrong.length > 0) {
      problems.push(`${wrong.length} com ${what} diferente da soma dos registros`);
    }
  }

  return { counts, latest, migrations: done.size, problems };
}

const when = (value) => (value ? new Date(value).toISOString() : 'nenhum registro');

async function main() {
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL,
  });
  await client.connect();
  try {
    const result = await checkDatabase(client);
    const out = process.stdout;
    out.write(`Migrations aplicadas: ${result.migrations}\n`);
    for (const [table, count] of Object.entries(result.counts)) {
      out.write(`${table.padEnd(16)} ${count}\n`);
    }
    out.write(`Último pedido:    ${when(result.latest.lastOrder)}\n`);
    out.write(`Último pagamento: ${when(result.latest.lastPayment)}\n`);
    out.write(`Último evento:    ${when(result.latest.lastEvent)}\n`);
    if (result.problems.length > 0) {
      out.write(`\nPROBLEMAS\n${result.problems.map((line) => `- ${line}`).join('\n')}\n`);
      process.exitCode = 1;
    } else {
      out.write('\nTudo certo: migrations em dia e contadores iguais aos registros.\n');
    }
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
