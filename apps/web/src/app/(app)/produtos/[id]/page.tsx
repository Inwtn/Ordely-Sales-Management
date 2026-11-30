import type { Metadata } from 'next';
import { ProductScreen } from '@/features/catalog/product-screen';

export const metadata: Metadata = { title: 'Produto' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProductScreen id={id} />;
}
