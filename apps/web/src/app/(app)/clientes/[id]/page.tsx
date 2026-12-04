import type { Metadata } from 'next';
import { CustomerPage } from '@/features/customers/customer-screen';

export const metadata: Metadata = { title: 'Cliente' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CustomerPage key={id} param={id} />;
}
