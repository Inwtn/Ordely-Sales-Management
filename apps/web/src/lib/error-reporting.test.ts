import { describe, expect, it } from 'vitest';
import { scrubUrl, sentryOrigin } from './error-reporting';

describe('envio de erros da página', () => {
  it('libera só a origem do DSN, e nada sem ele', () => {
    expect(sentryOrigin('https://chave@o123.ingest.us.sentry.io/456')).toBe(
      'https://o123.ingest.us.sentry.io',
    );
    expect(sentryOrigin(undefined)).toBeNull();
    expect(sentryOrigin('não é endereço')).toBeNull();
  });

  it('manda o caminho sem ids, query nem tokens', () => {
    expect(
      scrubUrl('https://ordely-app.vercel.app/pedidos/cm9x1y2z30000abcd?token=segredo#topo'),
    ).toBe('/pedidos/:id');
    expect(scrubUrl('https://ordely-app.vercel.app/redefinir-senha?token=segredo')).toBe(
      '/redefinir-senha',
    );
    expect(scrubUrl('/compras/novo')).toBe('/compras/novo');
  });
});
