import type { NextConfig } from 'next';

// Fora do desenvolvimento local, só há proxy quando a API tem endereço: na Vercel o protótipo
// é publicado sem API.
const apiUrl = process.env['API_URL'] ?? (process.env['VERCEL'] ? null : 'http://localhost:3001');
// A política de conteúdo leva um nonce novo a cada página: fica em src/proxy.ts.
const securityHeaders = [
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
