import type { Metadata } from 'next';
import { PlanScreen } from '@/features/plans/plan-screen';

export const metadata: Metadata = { title: 'Plano' };

export default function Page() {
  return <PlanScreen />;
}
