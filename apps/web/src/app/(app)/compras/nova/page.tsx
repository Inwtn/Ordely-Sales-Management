import type { Metadata } from 'next';
import { NewCycleScreen } from '@/features/purchasing/new-cycle-screen';

export const metadata: Metadata = { title: 'Nova lista de compras' };

export default function Page() {
  return <NewCycleScreen />;
}
