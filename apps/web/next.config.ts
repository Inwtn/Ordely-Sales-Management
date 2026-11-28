import type { NextConfig } from 'next';

// Fora do desenvolvimento local, só há proxy quando a API tem endereço: na Vercel o protótipo
// é publicado sem API.
const apiUrl = process.env['API_URL'] ?? (process.env['VERCEL'] ? null : 'http://localhost:3001');

const config: NextConfig = {
  poweredByHeader: false,
  // Com Services, a Vercel não expõe o otimizador (`/_next/image` responde 404): as imagens
  // são servidas como estão em `public/` e precisam chegar lá já comprimidas.
  images: { unoptimized: true },
  async rewrites() {
    return apiUrl ? [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }] : [];
  },
};

export default config;
