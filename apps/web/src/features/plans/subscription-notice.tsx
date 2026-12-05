'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button, buttonClass } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { useSession } from '@/features/session/session-gate';
import { formatShortDate } from '@/lib/format';
import { downloadStoreData } from './api';
import { useSubscription } from './use-subscription';

const DAY_MS = 24 * 60 * 60 * 1000;
const daysUntil = (iso: string) =>
  Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / DAY_MS));
const days = (count: number) => (count === 1 ? '1 dia' : `${count} dias`);

const plans = (
  <Link href="/configuracoes/plano" className={buttonClass('secondary', 'sm')}>
    Ver planos
  </Link>
);

function Notice({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div
      role="status"
      className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md bg-accent-subtle px-4 py-3 text-[14px] md:mt-1"
    >
      <p className="min-w-0">{children}</p>
      {action}
    </div>
  );
}

/**
 * O que a assinatura da loja pede de atenção, no alto de toda tela. Loja só para leitura todos
 * veem; os avisos de prazo e de limite são de quem cuida da loja.
 */
export function SubscriptionNotice() {
  const { can, readOnly, organization } = useSession();
  const owner = can('organization.own');
  const notify = useToast();
  const exporting = useMutation({
    mutationFn: downloadStoreData,
    onError: (error) => notify(error.message, 'error'),
  });
  const manages = can('store.manage');
  const subscription = useSubscription();
  const data = subscription.data;

  if (readOnly) {
    return (
      <Notice
        action={
          owner ? (
            <Button size="sm" disabled={exporting.isPending} onClick={() => exporting.mutate()}>
              Exportar meus dados
            </Button>
          ) : null
        }
      >
        A assinatura de {organization.name} venceu: a loja só pode ser lida, e nada foi apagado.{' '}
        {owner ? 'Seus dados podem ser exportados.' : 'Fale com o proprietário.'}
      </Notice>
    );
  }
  if (!manages || !data) return null;

  if (data.status === 'trialing' && data.trialEndsAt) {
    const left = daysUntil(data.trialEndsAt);
    return (
      <Notice action={plans}>
        {left === 0 ? 'O teste termina hoje.' : `Faltam ${days(left)} do teste.`} Depois dele, a
        loja passa a só poder ser lida.
      </Notice>
    );
  }
  if (data.status === 'past_due' && data.readOnlyFrom) {
    return (
      <Notice action={plans}>
        O pagamento está atrasado. A loja passa a só poder ser lida em{' '}
        {formatShortDate(new Date(data.readOnlyFrom))}.
      </Notice>
    );
  }
  const { level, percent } = data.ordersLimit;
  if (level === 'blocked') {
    return (
      <Notice action={plans}>
        A loja chegou ao limite de {data.limits.ordersPerMonth} pedidos por mês e não cria mais
        pedidos até o mês virar ou o plano mudar.
      </Notice>
    );
  }
  if (level === 'over') {
    return (
      <Notice action={plans}>
        A loja passou do limite de {data.limits.ordersPerMonth} pedidos por mês. Troque de plano:
        {data.ordersLimit.blockedFrom
          ? ` a criação de pedidos novos para em ${formatShortDate(new Date(data.ordersLimit.blockedFrom))}.`
          : ''}
      </Notice>
    );
  }
  if (level === 'warning') {
    return (
      <Notice action={plans}>
        A loja usou {percent}% dos {data.limits.ordersPerMonth} pedidos do mês no plano{' '}
        {data.planName}.
      </Notice>
    );
  }
  return null;
}
