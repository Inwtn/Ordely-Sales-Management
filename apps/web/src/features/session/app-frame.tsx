'use client';

import type { ReactNode } from 'react';
import { BottomNav, Sidebar } from '@/components/navigation';
import { AccountMenu } from './account-menu';
import { SessionGate } from './session-gate';

export function AppFrame({ children }: { children: ReactNode }) {
  return (
    <SessionGate>
      <div className="flex min-h-dvh">
        <Sidebar account={<AccountMenu />} />
        <main id="conteudo" className="min-w-0 flex-1 px-4 pb-24 md:pb-8 md:pt-4">
          <div className="mx-auto max-w-[1280px]">{children}</div>
        </main>
        <BottomNav account={<AccountMenu />} />
      </div>
    </SessionGate>
  );
}
