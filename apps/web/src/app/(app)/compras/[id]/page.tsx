import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CyclePage } from '@/features/purchasing/cycle-screen';

export const metadata: Metadata = { title: 'Lista de compras' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <CyclePage key={id} param={id} />
    </Suspense>
  );
}
