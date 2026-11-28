'use client';

import {
  Home,
  type LucideIcon,
  Package,
  Plus,
  ShoppingBasket,
  Users,
  ClipboardList,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { messages } from '@/messages/pt-BR';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const items: NavItem[] = [
  { href: '/', label: messages.nav.dashboard, icon: Home },
  { href: '/pedidos', label: messages.nav.orders, icon: ClipboardList },
  { href: '/compras', label: messages.nav.purchasing, icon: ShoppingBasket },
  { href: '/clientes', label: messages.nav.customers, icon: Users },
  { href: '/produtos', label: messages.nav.products, icon: Package },
];

function isActive(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname.startsWith(href);
}

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="hidden w-[232px] shrink-0 flex-col border-r border-border bg-bg p-3 md:flex">
      <div className="px-2 py-3 text-lg font-semibold">{messages.brand}</div>
      <Link
        href="/pedidos/novo"
        className="mb-3 flex h-8 items-center gap-2 rounded-sm bg-accent px-3 text-sm font-medium text-white hover:bg-accent-hover dark:text-bg"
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
              className={`flex h-8 items-center gap-2 rounded-sm px-2 text-sm ${
                active
                  ? 'bg-accent-subtle font-medium text-accent'
                  : 'text-text-muted hover:bg-surface-subtle hover:text-text'
              }`}
            >
              <Icon size={16} aria-hidden /> {label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const [dashboard, orders, purchasing, customers] = items;
  const visible = [dashboard, orders, purchasing, customers].filter(
    (item): item is NavItem => item !== undefined,
  );
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {visible.slice(0, 2).map((item) => (
        <BottomLink key={item.href} item={item} active={isActive(pathname, item.href)} />
      ))}
      <Link
        href="/pedidos/novo"
        aria-label={messages.nav.newOrder}
        className="flex h-14 items-center justify-center"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-md bg-accent text-white dark:text-bg">
          <Plus size={20} aria-hidden />
        </span>
      </Link>
      {visible.slice(2).map((item) => (
        <BottomLink key={item.href} item={item} active={isActive(pathname, item.href)} />
      ))}
    </nav>
  );
}

function BottomLink({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      className={`flex h-14 flex-col items-center justify-center gap-0.5 text-xs ${
        active ? 'font-medium text-accent' : 'text-text-muted'
      }`}
    >
      <Icon size={20} aria-hidden /> {item.label}
    </Link>
  );
}
