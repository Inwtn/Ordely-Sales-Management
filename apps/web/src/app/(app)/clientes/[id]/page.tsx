import type { Metadata } from 'next';
import { CustomerScreen } from '@/features/customers/customer-screen';

export const metadata: Metadata = { title: 'Cliente' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CustomerScreen id={id} />;
}
