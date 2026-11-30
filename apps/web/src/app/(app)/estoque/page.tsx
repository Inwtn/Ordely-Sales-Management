import type { Metadata } from 'next';
import { StockScreen } from '@/features/stock/stock-screen';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.stock };

export default function Page() {
  return <StockScreen />;
}
