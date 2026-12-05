/** Remove tokens de acesso que aparecem no endereço antes de a requisição ir para o log. */
export function redactRequestUrl(url: string): string {
  return url
    .replace(/(\/reset-password\/)[^/?]+/, '$1[redacted]')
    // O token do link de pagamento abre a página do pedido para quem o tiver.
    .replace(/(\/payment-links\/)[^/?]+/, '$1[redacted]')
    .replace(/([?&](?:token|code|state)=)[^&]+/g, '$1[redacted]');
}

interface LoggableRequest {
  id?: unknown;
  method: string;
  url: string;
  headers: Record<string, unknown>;
}

/**
 * Lista do que entra no log, e não do que sai: os cabeçalhos trazem cookies, credenciais
 * da hospedagem e a localização do visitante, e `query` e `params` repetem os tokens do endereço.
 */
export function serializeRequest({ id, method, url, headers }: LoggableRequest) {
  return {
    id,
    method,
    url: redactRequestUrl(url),
    userAgent: headers['user-agent'],
    hostingRequestId: headers['x-vercel-id'],
  };
}

export function serializeResponse({ statusCode }: { statusCode: number }) {
  return { statusCode };
}
