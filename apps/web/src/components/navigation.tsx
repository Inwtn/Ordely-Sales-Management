'use client';

import {
  ClipboardList,
  Home,
  type LucideIcon,
  Menu,
  Settings,
  Package,
  Plus,
  ShoppingBasket,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { messages } from '@/messages/pt-BR';
import { Brand } from './brand';
import { Sheet } from './ui/sheet';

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

export const settingsItem: NavItem = {
  href: '/configuracoes',
  label: messages.nav.settings,
  icon: Settings,
};

const ROOTS = new Set(['/', '/prototipo']);

function isActive(pathname: string, href: string): boolean {
  return ROOTS.has(href) ? pathname === href : pathname.startsWith(href);
}

interface NavigationProps {
  items?: NavItem[];
  newOrderHref?: string;
  /** Destinos secundários: rodapé da barra lateral no desktop, menu "Mais" no celular. */
  footerItems?: NavItem[];
  /** Conta e organização ativa, exibidas junto aos destinos secundários. */
  account?: ReactNode;
}

export function Sidebar({
  items = appItems,
  newOrderHref = '/pedidos/novo',
  footerItems = [settingsItem],
  account,
}: NavigationProps) {
  const pathname = usePathname();
  const renderLink = ({ href, label, icon: Icon }: NavItem) => {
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
  };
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
      <nav aria-label="Principal" className="flex flex-1 flex-col gap-0.5">
        {items.map(renderLink)}
        {footerItems.length > 0 ? (
          <div className="mt-auto flex flex-col gap-0.5 border-t border-border pt-2">
            {footerItems.map(renderLink)}
          </div>
        ) : null}
      </nav>
      {account ? <div className="mt-2 border-t border-border pt-2">{account}</div> : null}
    </aside>
  );
}

const mobileItems = appItems.slice(0, 3);
const mobileMoreItems = [...appItems.slice(3), settingsItem];

export function BottomNav({
  items = mobileItems,
  newOrderHref = '/pedidos/novo',
  footerItems = mobileMoreItems,
  account,
}: NavigationProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const middle = 2;
  const moreActive = footerItems.some((item) => isActive(pathname, item.href));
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
    <>
      <Sheet open={moreOpen} title={messages.nav.more} onClose={() => setMoreOpen(false)}>
        <ul className="-mx-4 -my-4 divide-y divide-border">
          {footerItems.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={isActive(pathname, href) ? 'page' : undefined}
                onClick={() => setMoreOpen(false)}
                className="flex h-14 items-center gap-3 px-4 text-[16px] hover:bg-surface-subtle aria-[current=page]:font-semibold"
              >
                <Icon size={20} aria-hidden className="text-text-muted" /> {label}
              </Link>
            </li>
          ))}
        </ul>
        {account ? (
          <div className="-mx-4 mt-4 border-t border-border px-4 pt-4">{account}</div>
        ) : null}
      </Sheet>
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
        {footerItems.length > 0 ? (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(true)}
            className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] ${
              moreActive ? 'font-semibold text-text' : 'text-text-muted'
            }`}
          >
            <Menu size={20} aria-hidden className={moreActive ? 'text-accent-text' : ''} />
            {messages.nav.more}
          </button>
        ) : null}
      </nav>
    </>
  );
}
