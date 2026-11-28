import type { Metadata } from 'next';
import { ExpensesScreen } from '@/features/results/expenses-screen';

export const metadata: Metadata = { title: 'Despesas gerais' };

export default function Page() {
  return <ExpensesScreen />;
}
