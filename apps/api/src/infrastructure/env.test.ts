import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.js';

const base = {
  DATABASE_URL: 'postgres://usuario:senha@host/banco',
  AUTH_SECRET: 'segredo-usado-somente-nos-testes-automatizados',
};

describe('loadEnv', () => {
  it('derives the web address from the Vercel production domain', () => {
    const env = loadEnv({
      ...base,
      NODE_ENV: 'production',
      VERCEL_PROJECT_PRODUCTION_URL: 'ordely.vercel.app',
    });
    expect(env.APP_URL).toBe('https://ordely.vercel.app');
  });

  it('prefers an explicit address', () => {
    const env = loadEnv({
      ...base,
      APP_URL: 'https://app.ordely.test',
      VERCEL_PROJECT_PRODUCTION_URL: 'ordely.vercel.app',
    });
    expect(env.APP_URL).toBe('https://app.ordely.test');
  });

  it('refuses a production setup without HTTPS', () => {
    expect(() => loadEnv({ ...base, NODE_ENV: 'production' })).toThrow('APP_URL');
  });

  it('refuses half of the e-mail configuration', () => {
    expect(() => loadEnv({ ...base, RESEND_API_KEY: 're_teste' })).toThrow('EMAIL_FROM');
  });
});
