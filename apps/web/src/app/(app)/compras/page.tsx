import type { Metadata } from 'next';
import { EmptyState, Summary } from '@/components/page-header';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.purchasing };

export default function Page() {
  return (
    <>
      <Summary title={messages.nav.purchasing} />
      <EmptyState>{messages.empty.purchasing}</EmptyState>
    </>
  );
}
