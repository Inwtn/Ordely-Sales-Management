'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { BottomNav, Sidebar } from '@/components/navigation';
import { AccountButton, AccountPanel } from './account-menu';
import { SessionGate } from './session-gate';

/** Telas de preenchimento, em que o rodapé do celular é do botão de salvar. */
const FORM_ROUTES = /^\/pedidos\/(novo|[^/]+\/editar)$/;

export function AppFrame({ children }: { children: ReactNode }) {
  const filling = FORM_ROUTES.test(usePathname());
  return (
    <SessionGate>
      <div className="flex min-h-dvh">
        <Sidebar account={<AccountButton />} />
        <main id="conteudo" className="min-w-0 flex-1 px-4 pb-24 md:px-6 md:pb-10 md:pt-4">
          <div className="mx-auto max-w-[1240px]">{children}</div>
        </main>
        {filling ? null : <BottomNav account={<AccountPanel />} />}
      </div>
    </SessionGate>
  );
}
