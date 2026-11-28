import type { Metadata } from 'next';
import { OrderForm } from '@/features/orders/order-form';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.newOrder };

export default function Page() {
  return <OrderForm />;
}
