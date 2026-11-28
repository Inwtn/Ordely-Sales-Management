import type { Metadata } from 'next';
import { OrderScreen } from '@/features/orders/order-screen';

export const metadata: Metadata = { title: 'Pedido' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderScreen key={id} id={id} />;
}
