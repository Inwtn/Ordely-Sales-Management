import type { Metadata } from 'next';
import { EmptyState, Summary } from '@/components/page-header';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.customers };

export default function Page() {
  return (
    <>
      <Summary title={messages.nav.customers} />
      <EmptyState>{messages.empty.customers}</EmptyState>
    </>
  );
}
