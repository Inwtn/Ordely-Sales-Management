import type { Metadata } from 'next';
import { EmptyState, PageHeader } from '@/components/page-header';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.products };

export default function Page() {
  return (
    <>
      <PageHeader title={messages.nav.products} />
      <EmptyState>{messages.empty.products}</EmptyState>
    </>
  );
}
