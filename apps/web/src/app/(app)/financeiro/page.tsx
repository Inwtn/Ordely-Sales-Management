import type { Metadata } from 'next';
import { FinanceScreen } from '@/features/finance/finance-screen';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.finance };

export default function Page() {
  return <FinanceScreen />;
}
