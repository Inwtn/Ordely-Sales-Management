import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ProductsScreen } from '@/features/catalog/products-screen';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.products };

export default function Page() {
  return (
    <Suspense>
      <ProductsScreen />
    </Suspense>
  );
}
