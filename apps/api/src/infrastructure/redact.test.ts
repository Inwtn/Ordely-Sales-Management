import { describe, expect, it } from 'vitest';
import { serializeRequest, serializeResponse } from './redact.js';

describe('log de requisições', () => {
  it('não grava cabeçalhos, query nem tokens', () => {
    const logged = serializeRequest({
      id: 1,
      method: 'GET',
      url: '/api/v1/auth/reset-password/segredo-no-caminho?token=segredo-na-query',
      headers: {
        'user-agent': 'navegador',
        'x-vercel-id': 'gru1::abc',
        cookie: 'segredo-no-cookie',
        authorization: 'Bearer ordely_segredo-da-chave-de-api',
        'x-vercel-oidc-token': 'segredo-da-hospedagem',
        'x-forwarded-for': '203.0.113.9',
      },
      query: { token: 'segredo-na-query' },
      params: { splat: ['auth', 'reset-password', 'segredo-no-caminho'] },
    } as Parameters<typeof serializeRequest>[0]);

    expect(JSON.stringify(logged)).not.toMatch(/segredo|203\.0\.113\.9/);
    expect(logged).toMatchObject({
      method: 'GET',
      userAgent: 'navegador',
      hostingRequestId: 'gru1::abc',
    });
  });

  it('esconde o token do link de pagamento, mantendo o resto do caminho', () => {
    const url = (path: string) => serializeRequest({ method: 'GET', url: path, headers: {} }).url;
    expect(url('/api/v1/public/payment-links/segredoDoLink123/items/2/photo')).toBe(
      '/api/v1/public/payment-links/[redacted]/items/2/photo',
    );
    expect(url('/api/v1/public/payment-links/segredoDoLink123')).toBe(
      '/api/v1/public/payment-links/[redacted]',
    );
    expect(url('/api/v1/orders/abc/payment-link')).toBe('/api/v1/orders/abc/payment-link');
  });

  it('da resposta, grava só o status', () => {
    const response = { statusCode: 302, headers: { location: '/?token=segredo' } };
    expect(serializeResponse(response)).toEqual({ statusCode: 302 });
  });
});
