import { mkdirSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

/**
 * Roda sobre o que já foi compilado (`pnpm build`) e um banco migrado. A API usa a porta 3001,
 * que é para onde o web compilado encaminha `/api`.
 */
const WEB_URL = 'http://localhost:3300';
const databaseUrl = process.env['E2E_DATABASE_URL'] ?? process.env['DATABASE_URL'];
if (!databaseUrl) throw new Error('Defina E2E_DATABASE_URL (ou DATABASE_URL) para os testes E2E.');

mkdirSync(new URL('.logs', import.meta.url), { recursive: true });

export default defineConfig({
  testDir: 'tests',
  // Um banco e um limite de tentativas compartilhados: um teste por vez.
  workers: 1,
  // A máquina da CI é mais lenta: cinco segundos de espera por padrão eram pouco para um pedido novo.
  expect: { timeout: 10_000 },
  // Uma segunda tentativa só na CI. Quem passa nela fica marcado como oscilante, e não some.
  retries: process.env['CI'] ? 1 : 0,
  forbidOnly: Boolean(process.env['CI']),
  reporter: process.env['CI'] ? 'github' : 'list',
  use: { baseURL: WEB_URL, locale: 'pt-BR', trace: 'retain-on-failure' },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    { name: 'celular', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 740 } } },
  ],
  webServer: [
    {
      // Sem provedor de e-mail, as mensagens saem no log, de onde os testes leem os links.
      command: 'node ../apps/api/dist/main.js > .logs/api.log 2>&1',
      url: 'http://localhost:3001/api/v1/health',
      reuseExistingServer: false,
      env: {
        PORT: '3001',
        APP_URL: WEB_URL,
        AUTH_SECRET: 'segredo-usado-somente-nos-testes-de-navegador',
        DATABASE_URL: databaseUrl,
        DATABASE_POOL_MAX: process.env['DATABASE_POOL_MAX'] ?? '10',
        GOOGLE_CLIENT_ID: '',
        GOOGLE_CLIENT_SECRET: '',
        GMAIL_USER: '',
        GMAIL_APP_PASSWORD: '',
        RESEND_API_KEY: '',
        EMAIL_FROM: '',
        NODE_ENV: 'development',
      },
    },
    {
      command: 'pnpm --filter @ordely/web exec next start -p 3300',
      url: `${WEB_URL}/entrar`,
      reuseExistingServer: false,
    },
  ],
});
