'use client';

import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Facts } from '@/components/ui/key-figures';
import { useToast } from '@/components/ui/toast';
import { downloadStoreData } from '@/features/plans/api';
import { featureLabels, statusLabels } from '@/features/plans/labels';
import { useSubscription } from '@/features/plans/use-subscription';
import { useSession } from '@/features/session/session-gate';
import { amountIn } from '@/features/orders/labels';
import { formatShortDate } from '@/lib/format';
import { QueryState, Section } from './section';

const limit = (value: number | null) => (value === null ? 'sem limite' : String(value));

function Usage({ label, used, max }: { label: string; used: number; max: number | null }) {
  return (
    <div className="py-2">
      <div className="flex justify-between gap-3 text-[13px]">
        <span className="text-text-muted">{label}</span>
        <span>
          {used} de {limit(max)}
        </span>
      </div>
      {max === null ? null : (
        <progress
          aria-label={`${label}: ${used} de ${max}`}
          className="cycle-progress mt-1.5"
          max={max}
          value={Math.min(used, max)}
        />
      )}
    </div>
  );
}

/** O plano da loja: o que libera, o que já foi usado e a exportação dos dados. */
export function PlanSection() {
  const { can } = useSession();
  const notify = useToast();
  const subscription = useSubscription();
  const exporting = useMutation({
    mutationFn: downloadStoreData,
    onSuccess: () => notify('Arquivo gerado.'),
    onError: (error) => notify(error.message, 'error'),
  });
  const data = subscription.data;
  return (
    <Section title="Plano">
      {data ? (
        <>
          <Facts
            facts={[
              ['Plano', data.planName],
              ['Situação', statusLabels[data.status]],
              ...(data.priceMonthlyMinor
                ? ([['Preço', `${amountIn('BRL')(data.priceMonthlyMinor)} por mês`]] as [
                    string,
                    string,
                  ][])
                : []),
              ...(data.trialEndsAt
                ? ([['Teste até', formatShortDate(new Date(data.trialEndsAt))]] as [
                    string,
                    string,
                  ][])
                : []),
              ...(data.periodEndsAt
                ? ([['Período até', formatShortDate(new Date(data.periodEndsAt))]] as [
                    string,
                    string,
                  ][])
                : []),
            ]}
          />
          <div className="divide-y divide-border border-t border-border">
            <Usage
              label="Pessoas"
              used={data.usage.people + data.usage.pendingInvitations}
              max={data.limits.people}
            />
            <Usage
              label="Pedidos neste mês"
              used={data.usage.ordersThisMonth}
              max={data.limits.ordersPerMonth}
            />
          </div>
          <p className="pt-3 text-[13px] font-semibold">O plano inclui</p>
          <ul className="list-disc pb-2 pl-5 text-[13px]">
            <li>Pedidos, compras, entregas, clientes, produtos e estoque</li>
            {data.features.map((feature) => (
              <li key={feature}>{featureLabels[feature]}</li>
            ))}
          </ul>
          {data.billingActive ? null : (
            <p className="pb-2 text-[13px] text-text-muted">
              {data.status === 'pilot'
                ? 'Durante o piloto, a loja não paga e tem tudo liberado, sem limites. '
                : ''}
              A cobrança ainda não está ativa: não há como assinar nem trocar de plano por aqui.
            </p>
          )}
          {can('organization.own') ? (
            <div className="py-3">
              <Button disabled={exporting.isPending} onClick={() => exporting.mutate()}>
                Exportar meus dados
              </Button>
              <p className="pt-1.5 text-xs text-text-muted">
                Um arquivo com tudo o que a loja registrou, sem as fotos. Funciona também com a
                assinatura vencida.
              </p>
            </div>
          ) : null}
        </>
      ) : (
        <QueryState error={subscription.error} onRetry={() => subscription.refetch()} />
      )}
    </Section>
  );
}
