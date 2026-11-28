import type { Metadata } from 'next';
import { LeftoversScreen } from '@/features/purchasing/leftovers-screen';

export const metadata: Metadata = { title: 'Sobras' };

export default function Page() {
  return <LeftoversScreen />;
}
