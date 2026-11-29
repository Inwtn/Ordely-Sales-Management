import type { Metadata } from 'next';
import { TeamScreen } from '@/features/settings/team-screen';

export const metadata: Metadata = { title: 'Equipe' };

export default function Page() {
  return <TeamScreen />;
}
