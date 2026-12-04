/** O DSN entra no build: sem ele, nada é enviado e a política de conteúdo não muda. */
export const SENTRY_DSN = process.env['NEXT_PUBLIC_SENTRY_DSN'] || undefined;

/** A origem para onde o Sentry envia, liberada no `connect-src` só quando há DSN. */
export function sentryOrigin(dsn: string | undefined): string | null {
  if (!dsn) return null;
  try {
    return new URL(dsn).origin;
  } catch {
    return null;
  }
}

/** Tira ids e tokens do endereço: só o caminho, com cada trecho que parece id trocado. */
export function scrubUrl(url: string): string {
  try {
    const { pathname } = new URL(url, 'http://local');
    return pathname
      .split('/')
      .map((part) => (/\d/.test(part) && part.length >= 8 ? ':id' : part))
      .join('/');
  } catch {
    return '';
  }
}

let started = false;

/**
 * Erros da página, sem dados de quem usa: nada de cookies, IP, formulários ou textos digitados.
 * O SDK só é baixado quando há DSN, para não pesar a página à toa.
 */
export function startErrorReporting(): void {
  if (started || !SENTRY_DSN) return;
  started = true;
  void import('@sentry/browser').then((Sentry) => init(Sentry, SENTRY_DSN!));
}

function init(Sentry: typeof import('@sentry/browser'), dsn: string): void {
  Sentry.init({
    dsn,
    environment: process.env['NEXT_PUBLIC_VERCEL_ENV'] ?? process.env.NODE_ENV,
    // Só o que pega erros não tratados; sem gravação de sessão nem rastros de clique e console.
    defaultIntegrations: false,
    integrations: [Sentry.globalHandlersIntegration(), Sentry.dedupeIntegration()],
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
    beforeSend(event) {
      delete event.user;
      if (event.request) {
        event.request = { url: scrubUrl(event.request.url ?? '') };
      }
      return event;
    },
  });
}
