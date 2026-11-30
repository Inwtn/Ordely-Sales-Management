import type { Metadata } from 'next';
import { NewOrderScreen } from '@/features/orders/new-order-screen';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.newOrder };

type Search = Promise<Record<string, string | string[] | undefined>>;

const one = (value: string | string[] | undefined) =>
  typeof value === 'string' ? value : undefined;

export default async function Page({ searchParams }: { searchParams: Search }) {
  const { cliente, produto, copiar } = await searchParams;
  return <NewOrderScreen customerId={one(cliente)} productId={one(produto)} copyOf={one(copiar)} />;
}
