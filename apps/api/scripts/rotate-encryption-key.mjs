/**
 * Cifra de novo, com a chave atual de DATA_ENCRYPTION_KEYS, os segredos guardados com uma chave
 * anterior ou com o segredo das sessões (docs/OPERATIONS.md, "Trocar as chaves").
 *
 *   pnpm --filter @ordely/api build
 *   node --env-file=<arquivo com as variáveis de produção> scripts/rotate-encryption-key.mjs
 *
 * Usa DATABASE_URL_UNPOOLED ou DATABASE_URL, AUTH_SECRET e DATA_ENCRYPTION_KEYS. Pode rodar de
 * novo sem efeito. Só depois de ele terminar a chave antiga pode sair da lista.
 */
import pg from 'pg';
import { loadEnv } from '../dist/infrastructure/env.js';
import { keyRingOf, resealAll } from '../dist/infrastructure/secret-box.js';

const env = loadEnv({
  ...process.env,
  DATABASE_URL: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL,
});
const ring = keyRingOf(env);
if (!ring.current) {
  console.error('Defina DATA_ENCRYPTION_KEYS, com a chave nova em primeiro lugar.');
  process.exit(1);
}
const client = new pg.Client({ connectionString: env.DATABASE_URL });
await client.connect();
try {
  await client.query('BEGIN');
  const counts = await resealAll(client, ring);
  await client.query('COMMIT');
  for (const [table, count] of Object.entries(counts)) console.log(`${table}: ${count} trocados`);
  console.log(`Tudo cifrado com a chave "${ring.current.id}".`);
} catch (error) {
  await client.query('ROLLBACK');
  console.error('Nada foi gravado:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end();
}
