import type { Metadata } from 'next';
import { AdminScreen } from '@/features/admin/admin-screen';

export const metadata: Metadata = { title: 'Administração' };

export default function Page() {
  return <AdminScreen />;
}
