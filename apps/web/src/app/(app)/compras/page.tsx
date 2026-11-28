import type { Metadata } from 'next';
import { CyclesScreen } from '@/features/purchasing/cycles-screen';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.purchasing };

export default function Page() {
  return <CyclesScreen />;
}
