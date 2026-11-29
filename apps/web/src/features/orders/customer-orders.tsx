'use client';

import type { CustomerDto } from '@ordely/contracts';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Button, buttonClass } from '@/components/ui/button';
import { useSession } from '@/features/session/session-gate';
import { ordersApi } from './api';
import { amountIn } from './labels';
import { balanceText } from './share';
import { ShareSheet } from './share-sheet';

const OPEN_ORDERS = 100;

/** Quanto o cliente comprou e quanto deve, calculados a partir dos pedidos (PRODUCT §6.2). */
export function CustomerOrders({ customer }: { customer: CustomerDto }) {
  const { organization } = useSession();
  const amount = amountIn(organization.baseCurrency);
  const overview = useQuery({
    queryKey: ['orders', 'overview', customer.id],
    queryFn: () => ordersApi.overview(customer.id),
  });
  const open = useQuery({
    queryKey: ['orders', 'open', customer.id],
    queryFn: () =>
      ordersApi.list({ customerId: customer.id, filter: 'with_balance', limit: OPEN_ORDERS }),
  });
  const [sharing, setSharing] = useState(false);
  if (!overview.data || overview.data.counts.all === 0) return null;
  // O saldo de um cliente vem para todo perfil que atende.
  const owes = overview.data.receivableMinor !== '0';

  return (
    <section aria-label="Pedidos do cliente" className="border-y border-border py-3">
      <dl className="grid grid-cols-2 gap-2">
        <div>
          <dt className="text-xs text-text-muted">Saldo devedor</dt>
          <dd className="font-mono text-[20px] font-semibold text-accent-text">
            {amount(overview.data.receivableMinor ?? '0')}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-text-muted">Total comprado</dt>
          <dd className="font-mono text-[20px]">{amount(overview.data.purchasedMinor ?? '0')}</dd>
        </div>
      </dl>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        {owes ? (
          <Button size="sm" disabled={!open.data} onClick={() => setSharing(true)}>
            Enviar saldo
          </Button>
        ) : null}
        <Link href={`/pedidos?cliente=${customer.id}`} className={buttonClass('ghost', 'sm')}>
          Ver pedidos ({overview.data.counts.all})
        </Link>
      </div>
      {sharing && open.data ? (
        <ShareSheet
          title="Enviar saldo"
          text={balanceText(
            customer.name,
            open.data.items,
            organization,
            overview.data.receivableMinor!,
          )}
          phone={customer.whatsapp ?? customer.phone}
          onClose={() => setSharing(false)}
        />
      ) : null}
    </section>
  );
}
