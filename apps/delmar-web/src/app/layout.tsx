import type { Metadata, Viewport } from 'next';
import './globals.css';
import { CartProvider } from '@/components/CartContext';
import { CartDrawer } from '@/components/CartDrawer';
import { AmhMenu } from '@/components/amh/AmhMenu';
import { AmhFooter } from '@/components/amh/AmhFooter';
import { STORE_PROFILE } from '@/lib/store-data';
import ClientAppBar from '@/components/ClientAppBar';

export const metadata: Metadata = {
  title: {
    default: `${STORE_PROFILE.name} — ${STORE_PROFILE.brand}`,
    template: `%s | ${STORE_PROFILE.name}`,
  },
  description: STORE_PROFILE.tagline,
  applicationName: 'Delmar',
  appleWebApp: { capable: true, title: 'Delmar', statusBarStyle: 'default' },
  icons: { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
};

export const viewport: Viewport = { themeColor: '#ed1b28' };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-PT">
      <body className="flex min-h-screen flex-col font-sans antialiased">
        <CartProvider>
          <AmhMenu />
          <CartDrawer />
          <main className="flex-1">{children}</main>
          <AmhFooter />
          <ClientAppBar />
        </CartProvider>
      </body>
    </html>
  );
}

