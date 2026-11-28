import type { Metadata } from 'next';
import { AcceptInvitation } from '@/features/auth/accept-invitation';

export const metadata: Metadata = { title: 'Convite', robots: { index: false } };

export default function Page() {
  return <AcceptInvitation />;
}
