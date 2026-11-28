import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { PrototypeShell } from '@/prototype/shell';
import { PrototypeProvider } from '@/prototype/store-provider';

export const metadata: Metadata = {
  title: 'Protótipo',
  robots: { index: false, follow: false },
};

export default function PrototypeLayout({ children }: { children: ReactNode }) {
  return (
    <PrototypeProvider>
      <PrototypeShell>{children}</PrototypeShell>
    </PrototypeProvider>
  );
}
