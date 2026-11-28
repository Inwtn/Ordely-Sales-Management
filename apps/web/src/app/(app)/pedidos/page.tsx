import type { Metadata } from 'next';
import { EmptyState, PageHeader } from '@/components/page-header';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.orders };

export default function Page() {
  return (
    <>
      <PageHeader title={messages.nav.orders} />
      <EmptyState>{messages.empty.orders}</EmptyState>
    </>
  );
}
