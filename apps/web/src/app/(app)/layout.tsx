import type { ReactNode } from 'react';
import { BottomNav, Sidebar } from '@/components/navigation';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <Sidebar />
      <main id="conteudo" className="min-w-0 flex-1 px-4 pb-24 md:pb-8 md:pt-4">
        <div className="mx-auto max-w-[1280px]">{children}</div>
      </main>
      <BottomNav />
    </div>
  );
}
