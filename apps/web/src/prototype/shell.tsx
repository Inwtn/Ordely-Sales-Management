'use client';

import { ClipboardList, Info, ShoppingBasket } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { BottomNav, type NavItem, Sidebar } from '@/components/navigation';

const items: NavItem[] = [
  { href: '/prototipo', label: 'Sobre', icon: Info },
  { href: '/prototipo/pedidos', label: 'Pedidos', icon: ClipboardList },
  { href: '/prototipo/compras', label: 'Compras', icon: ShoppingBasket },
];

const NEW_ORDER = '/prototipo/pedidos/novo';

type Theme = 'system' | 'light' | 'dark';
const themeLabels: Record<Theme, string> = { system: 'Sistema', light: 'Claro', dark: 'Escuro' };
const nextTheme: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' };

export function PrototypeShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [theme, setTheme] = useState<Theme>('system');
  const focused = pathname === NEW_ORDER;

  function cycleTheme() {
    const next = nextTheme[theme];
    if (next === 'system') delete document.documentElement.dataset['theme'];
    else document.documentElement.dataset['theme'] = next;
    setTheme(next);
  }

  // As direções visuais trazem a própria navegação.
  if (pathname.startsWith('/prototipo/direcoes/')) return <>{children}</>;

  return (
    <div className="flex min-h-dvh">
      <div className="sticky top-0 hidden h-dvh md:flex">
        <Sidebar items={items} newOrderHref={NEW_ORDER} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center justify-between gap-3 border-b border-border bg-surface-subtle px-4 py-1.5 text-xs text-text-muted md:px-8">
          <span>Protótipo com dados fictícios. Recarregar a página restaura tudo.</span>
          <button type="button" onClick={cycleTheme} className="shrink-0 font-medium text-accent">
            Tema: {themeLabels[theme]}
          </button>
        </p>
        <main className={`px-4 pt-5 md:px-8 md:pb-8 ${focused ? 'pb-40' : 'pb-24'}`}>
          <div className="mx-auto max-w-[1280px]">{children}</div>
        </main>
      </div>
      {focused ? null : <BottomNav items={items} newOrderHref={NEW_ORDER} />}
    </div>
  );
}
