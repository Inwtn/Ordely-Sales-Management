import type { Metadata } from 'next';
import { EmptyState, Summary } from '@/components/page-header';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.dashboard };

export default function DashboardPage() {
  return (
    <>
      <Summary title={messages.nav.dashboard} />
      <h2 className="mb-2 text-[13px] font-bold">{messages.dashboard.attention}</h2>
      <EmptyState>{messages.dashboard.attentionEmpty}</EmptyState>
    </>
  );
}
