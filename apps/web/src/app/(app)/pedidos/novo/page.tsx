import type { Metadata } from 'next';
import { EmptyState, PageHeader } from '@/components/page-header';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.newOrder };

export default function NewOrderPage() {
  return (
    <>
      <PageHeader title={messages.nav.newOrder} />
      <EmptyState>A criação de pedidos chega na entrega E4.</EmptyState>
    </>
  );
}
