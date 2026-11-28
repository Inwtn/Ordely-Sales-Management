import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'prisma/config';

const envFile = resolve(__dirname, '../../.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Migrations usam a conexão direta quando o provedor entrega também uma com agrupador.
  datasource: {
    url: process.env['DATABASE_URL_UNPOOLED'] || process.env['DATABASE_URL'] || '',
  },
});
