'use client';

import {
  ClipboardList,
  Home,
  type LucideIcon,
  Package,
  Plus,
  ShoppingBasket,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { messages } from '@/messages/pt-BR';
import { Brand } from './brand';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const appItems: NavItem[] = [
  { href: '/', label: messages.nav.dashboard, icon: Home },
  { href: '/pedidos', label: messages.nav.orders, icon: ClipboardList },
  { href: '/compras', label: messages.nav.purchasing, icon: ShoppingBasket },
  { href: '/clientes', label: messages.nav.customers, icon: Users },
  { href: '/produtos', label: messages.nav.products, icon: Package },
];

const ROOTS = new Set(['/', '/prototipo']);

function isActive(pathname: string, href: string): boolean {
  return ROOTS.has(href) ? pathname === href : pathname.startsWith(href);
}

interface NavigationProps {
  items?: NavItem[];
  newOrderHref?: string;
}

export function Sidebar({ items = appItems, newOrderHref = '/pedidos/novo' }: NavigationProps) {
  const pathname = usePathname();
  return (
    <aside className="ink-surface sticky top-0 hidden h-dvh w-[208px] shrink-0 flex-col p-3 md:flex">
      <div className="px-2 py-2">
        <Brand />
      </div>
      <Link
        href={newOrderHref}
        className="my-3 flex h-9 items-center justify-center gap-2 rounded-sm bg-accent text-[13px] font-semibold text-on-accent hover:bg-accent-hover"
      >
        <Plus size={16} aria-hidden /> {messages.nav.newOrder}
      </Link>
      <nav aria-label="Principal" className="flex flex-col gap-0.5">
        {items.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`flex h-9 items-center gap-2.5 rounded-sm px-2.5 text-[13px] ${
                active
                  ? 'bg-surface-subtle font-semibold text-text'
                  : 'text-text-muted hover:bg-surface hover:text-text'
              }`}
            >
              <Icon size={16} aria-hidden className={active ? 'text-accent-text' : ''} /> {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

const mobileItems = appItems.slice(0, 4);

export function BottomNav({
  items = mobileItems,
  newOrderHref = '/pedidos/novo',
}: NavigationProps) {
  const pathname = usePathname();
  const middle = Math.ceil(items.length / 2);
  const renderLink = ({ href, label, icon: Icon }: NavItem) => {
    const active = isActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? 'page' : undefined}
        className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] ${
          active ? 'font-semibold text-text' : 'text-text-muted'
        }`}
      >
        <Icon size={20} aria-hidden className={active ? 'text-accent-text' : ''} /> {label}
      </Link>
    );
  };
  return (
    <nav
      aria-label="Principal"
      className="ink-surface fixed inset-x-0 bottom-0 z-20 grid auto-cols-fr grid-flow-col pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {items.slice(0, middle).map(renderLink)}
      <Link
        href={newOrderHref}
        aria-label={messages.nav.newOrder}
        className="flex h-14 items-center justify-center bg-accent text-on-accent"
      >
        <Plus size={24} aria-hidden />
      </Link>
      {items.slice(middle).map(renderLink)}
    </nav>
  );
}
