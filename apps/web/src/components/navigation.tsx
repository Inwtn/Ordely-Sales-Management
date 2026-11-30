'use client';

import {
  Boxes,
  ClipboardList,
  Home,
  type LucideIcon,
  Menu,
  Settings,
  Package,
  Plus,
  ShoppingBasket,
  Users,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { messages } from '@/messages/pt-BR';
import { BrandMark } from './brand';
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
  { href: '/estoque', label: messages.nav.stock, icon: Boxes },
  { href: '/financeiro', label: messages.nav.finance, icon: Wallet },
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
  /** Destinos secundários: rodapé do menu lateral no desktop, menu "Mais" no celular. */
  footerItems?: NavItem[];
  /** Conta e organização ativa, exibidas junto aos destinos secundários. */
  account?: ReactNode;
}

/** Menu lateral estreito, com o nome sob o ícone. */
export function Sidebar({
  items = appItems,
  newOrderHref,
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
        className={`flex min-h-[58px] flex-col items-center justify-center gap-1.5 rounded-sm px-1 text-[11px] leading-none ${
          active
            ? 'bg-surface-subtle font-semibold text-text'
            : 'text-text-muted hover:bg-surface hover:text-text'
        }`}
      >
        <Icon size={20} aria-hidden className={active ? 'text-accent-text' : ''} /> {label}
      </Link>
    );
  };
  return (
    <aside className="ink-surface sticky top-0 hidden h-dvh w-24 shrink-0 flex-col items-stretch gap-1 overflow-y-auto px-2 py-4 md:flex">
      <Link href={items[0]?.href ?? '/'} aria-label={messages.brand} className="mx-auto mb-2">
        <BrandMark size={34} />
      </Link>
      {/* No app, o pedido novo nasce na tela de Pedidos; o protótipo mantém o atalho aqui. */}
      {newOrderHref ? (
        <Link
          href={newOrderHref}
          className="mb-2 flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-sm bg-accent text-[11px] font-semibold leading-none text-on-accent hover:bg-accent-hover"
        >
          <Plus size={22} aria-hidden /> {messages.nav.newOrder}
        </Link>
      ) : null}
      <nav aria-label="Principal" className="flex flex-1 flex-col gap-1">
        {items.map(renderLink)}
        {footerItems.length > 0 ? (
          <div className="mt-auto flex flex-col gap-1">{footerItems.map(renderLink)}</div>
        ) : null}
      </nav>
      {account ? <div className="border-t border-border pt-2">{account}</div> : null}
    </aside>
  );
}

export function BottomNav({
  items = appItems.slice(0, 3),
  newOrderHref,
  footerItems = [...appItems.slice(3), settingsItem],
  account,
}: NavigationProps) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const middle = 2;
  const moreActive = footerItems.some((item) => isActive(pathname, item.href));
  const itemClass = (active: boolean) =>
    `flex h-16 flex-col items-center justify-center gap-1 text-[11px] ${
      active ? 'font-semibold text-text' : 'text-text-muted'
    }`;
  const renderLink = ({ href, label, icon: Icon }: NavItem) => {
    const active = isActive(pathname, href);
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? 'page' : undefined}
        className={itemClass(active)}
      >
        <Icon size={20} aria-hidden className={active ? 'text-accent-text' : ''} /> {label}
      </Link>
    );
  };
  return (
    <>
      <Sheet open={moreOpen} title={messages.nav.more} onClose={() => setMoreOpen(false)}>
        <ul className="flex flex-col gap-1">
          {footerItems.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={isActive(pathname, href) ? 'page' : undefined}
                onClick={() => setMoreOpen(false)}
                className="flex h-13 items-center gap-3 rounded-sm px-3 text-[16px] hover:bg-surface-subtle aria-[current=page]:bg-surface-subtle aria-[current=page]:font-semibold"
              >
                <Icon size={20} aria-hidden className="text-text-muted" /> {label}
              </Link>
            </li>
          ))}
        </ul>
        {account ? <div className="mt-4 border-t border-border pt-4">{account}</div> : null}
      </Sheet>
      <nav
        aria-label="Principal"
        className="ink-surface fixed inset-x-0 bottom-0 z-20 grid auto-cols-fr grid-flow-col pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {items.slice(0, middle).map(renderLink)}
        {newOrderHref ? (
          <Link
            href={newOrderHref}
            aria-label={messages.nav.newOrder}
            className="flex h-16 items-center justify-center"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-sm bg-accent text-on-accent">
              <Plus size={24} aria-hidden />
            </span>
          </Link>
        ) : null}
        {items.slice(middle).map(renderLink)}
        {footerItems.length > 0 ? (
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen(true)}
            className={itemClass(moreActive)}
          >
            <Menu size={20} aria-hidden className={moreActive ? 'text-accent-text' : ''} />
            {messages.nav.more}
          </button>
        ) : null}
      </nav>
    </>
  );
}
