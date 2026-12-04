import type { NextConfig } from 'next';

// Fora do desenvolvimento local, só há proxy quando a API tem endereço: na Vercel o protótipo
// é publicado sem API.
const apiUrl = process.env['API_URL'] ?? (process.env['VERCEL'] ? null : 'http://localhost:3001');
const development = process.env['NODE_ENV'] === 'development';

// Os erros da página vão ao Sentry só com o DSN, e só então a origem dele entra no connect-src
// (mesma regra de src/lib/error-reporting.ts, que a página usa).
const sentryOrigin = (() => {
  const dsn = process.env['NEXT_PUBLIC_SENTRY_DSN'];
  try {
    return dsn ? new URL(dsn).origin : null;
  } catch {
    return null;
  }
})();

// Tudo vem do próprio endereço. Os scripts embutidos do Next exigem 'unsafe-inline'
// (um nonce obrigaria a gerar cada página no servidor); o modo de desenvolvimento também
// precisa de 'unsafe-eval' e do canal de recarga.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${sentryOrigin ? ` ${sentryOrigin}` : ''}${development ? ' ws:' : ''}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
];

const config: NextConfig = {
  poweredByHeader: false,
  // Com Services, a Vercel não expõe o otimizador (`/_next/image` responde 404): as imagens
  // são servidas como estão em `public/` e precisam chegar lá já comprimidas.
  images: { unoptimized: true },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  // Os primeiros links de pagamento usavam /pagar/<código>.
  async redirects() {
    return [{ source: '/pagar/:token', destination: '/p/:token', permanent: true }];
  },
  async rewrites() {
    return apiUrl ? [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }] : [];
  },
};

export default config;
