import type { Metadata } from 'next';
import { EmptyState, PageHeader } from '@/components/page-header';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.dashboard };

export default function DashboardPage() {
  return (
    <>
      <PageHeader title={messages.nav.dashboard} />
      <h2 className="mb-3 text-lg font-semibold">{messages.dashboard.attention}</h2>
      <EmptyState>{messages.dashboard.attentionEmpty}</EmptyState>
    </>
  );
}
