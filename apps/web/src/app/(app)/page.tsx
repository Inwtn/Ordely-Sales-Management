import type { Metadata } from 'next';
import { DashboardScreen } from '@/features/dashboard/dashboard-screen';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.dashboard };

export default function DashboardPage() {
  return <DashboardScreen />;
}
