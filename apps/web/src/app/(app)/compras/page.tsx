import type { Metadata } from 'next';
import { EmptyState, PageHeader } from '@/components/page-header';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.purchasing };

export default function Page() {
  return (
    <>
      <PageHeader title={messages.nav.purchasing} />
      <EmptyState>{messages.empty.purchasing}</EmptyState>
    </>
  );
}
