import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Ordely',
    short_name: 'Ordely',
    description: 'Gestão de vendas e pedidos orientada à demanda.',
    start_url: '/',
    display: 'standalone',
    background_color: '#11151b',
    theme_color: '#11151b',
    lang: 'pt-BR',
    icons: [192, 512].map((size) => ({
      src: `/icon-${size}.png`,
      sizes: `${size}x${size}`,
      type: 'image/png',
    })),
  };
}
