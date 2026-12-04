import { beforeEach, describe, expect, it, vi } from 'vitest';

const sentry = vi.hoisted(() => {
  const scope = { setTag: vi.fn() };
  return {
    scope,
    init: vi.fn(),
    captureException: vi.fn(),
    flush: vi.fn(() => Promise.resolve(true)),
    withScope: vi.fn((callback: (s: typeof scope) => void) => callback(scope)),
  };
});
vi.mock('@sentry/node', () => sentry);

const load = async () => {
  vi.resetModules();
  return import('./error-reporting.js');
};
const env = (dsn?: string) =>
  ({ NODE_ENV: 'production', SENTRY_DSN: dsn }) as Parameters<
    Awaited<ReturnType<typeof load>>['initErrorReporting']
  >[0];

describe('envio de erros ao Sentry', () => {
  beforeEach(() => vi.clearAllMocks());

  it('não liga nem envia nada sem o DSN', async () => {
    const { initErrorReporting, reportError } = await load();
    initErrorReporting(env());
    reportError(new Error('falhou'), { requestId: '1', route: 'GET /orders' });
    expect(sentry.init).not.toHaveBeenCalled();
    expect(sentry.captureException).not.toHaveBeenCalled();
  });

  it('com o DSN, envia o erro com a rota e o requestId, sem dados pessoais', async () => {
    const { initErrorReporting, reportError } = await load();
    initErrorReporting(env('https://chave@o1.ingest.sentry.io/1'));
    expect(sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({ defaultIntegrations: false }),
    );
    const error = new Error('falhou');
    reportError(error, { requestId: 'abc', route: 'POST /orders/:orderId/payments' });
    expect(sentry.captureException).toHaveBeenCalledWith(error);
    expect(sentry.scope.setTag).toHaveBeenCalledWith('requestId', 'abc');
    expect(sentry.scope.setTag).toHaveBeenCalledWith('route', 'POST /orders/:orderId/payments');
    expect(sentry.flush).toHaveBeenCalled();
  });
});
