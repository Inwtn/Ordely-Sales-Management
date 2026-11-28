import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Ordely',
    short_name: 'Ordely',
    description: 'Gestão comercial orientada à demanda.',
    start_url: '/',
    display: 'standalone',
    background_color: '#fafaf8',
    theme_color: '#0f5a66',
    lang: 'pt-BR',
  };
}
