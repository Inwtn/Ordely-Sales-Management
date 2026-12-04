import * as Sentry from '@sentry/node';
import type { Env } from './env.js';

let enabled = false;

/**
 * Liga o envio de erros ao Sentry quando há DSN. Só erros: a API é empacotada num arquivo único,
 * e a instrumentação automática do Sentry (que mede desempenho) não funciona assim. Nada de
 * cabeçalhos, corpo ou IP vai junto, como nos logs (ARCHITECTURE §10).
 */
export function initErrorReporting(env: Env): void {
  if (!env.SENTRY_DSN || enabled) return;
  Sentry.init({
    dsn: env.SENTRY_DSN,
    environment: process.env['VERCEL_ENV'] ?? env.NODE_ENV,
    release: process.env['VERCEL_GIT_COMMIT_SHA'],
    // Sem as integrações padrão, nada da requisição (cabeçalhos, corpo, IP) é coletado.
    defaultIntegrations: false,
    // No SDK 11, sem `dataCollection` o padrão coleta usuário, cookies, cabeçalhos e corpos.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
      genAI: { inputs: false, outputs: false },
    },
    tracesSampleRate: 0,
  });
  enabled = true;
}

/** Um erro inesperado (500). O `requestId` liga o evento à linha do log e à resposta. */
export function reportError(error: unknown, context: { requestId: string; route: string }): void {
  if (!enabled) return;
  Sentry.withScope((scope) => {
    scope.setTag('requestId', context.requestId);
    scope.setTag('route', context.route);
    Sentry.captureException(error);
  });
  // Numa função da Vercel o processo pode congelar logo depois da resposta: envia já.
  void Sentry.flush(2000);
}
