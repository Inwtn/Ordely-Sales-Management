import type { Metadata } from 'next';
import { EditOrderPage } from '@/features/orders/edit-order-screen';

export const metadata: Metadata = { title: 'Editar pedido' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EditOrderPage key={id} param={id} />;
}
