import type { NestExpressApplication } from '@nestjs/platform-express';
import { toNodeHandler } from 'better-auth/node';
import { TenantContext } from './infrastructure/tenant-context.js';
import { AUTH, AUTH_BASE_PATH, type Auth } from './modules/identity/auth.js';

/**
 * Configuração HTTP compartilhada pela aplicação e pelos testes. A aplicação precisa ser
 * criada com `bodyParser: false`.
 */
export function configureApp(app: NestExpressApplication): void {
  app.disable('x-powered-by');
  // A Better Auth lê o corpo bruto: o handler dela vem antes do parser de JSON.
  app
    .getHttpAdapter()
    .getInstance()
    .all(`${AUTH_BASE_PATH}/{*path}`, toNodeHandler(app.get<Auth>(AUTH)));
  app.useBodyParser('json', { limit: '100kb' });
  // Depois do parser, para o contexto assíncrono não se perder na leitura do corpo.
  const tenant = app.get(TenantContext);
  app.use((_request: unknown, _response: unknown, next: () => void) => tenant.run(next));
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();
}
