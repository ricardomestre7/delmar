import type { MetadataRoute } from 'next';
import { STORE_PROFILE } from '@/lib/store-data';

/** Torna o site instalável como aplicação no telemóvel dos clientes. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: STORE_PROFILE.name,
    short_name: 'Delmar',
    description: STORE_PROFILE.tagline,
    lang: 'pt-PT',
    start_url: '/?origem=app',
    scope: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#ed1b28',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
