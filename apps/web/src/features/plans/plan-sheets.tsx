'use client';

import type { SubscriptionDto } from '@ordely/contracts';
import { CANCEL_REASONS } from '@ordely/contracts';
import { type BillingPeriod, PLANS, type PlanId } from '@ordely/domain';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChoiceGroup } from '@/components/ui/choice';
import { Facts } from '@/components/ui/key-figures';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import { formatShortDate } from '@/lib/format';
import { SUBSCRIPTION_KEY, plansApi } from './api';
import { firstCharge, planAction, reais } from './standing';

const NOT_YET =
  'A cobrança ainda não está ativa. Por enquanto a loja continua gratuita, com tudo liberado.';

const periodLabels: Record<BillingPeriod, string> = { monthly: 'Mensal', annual: 'Anual' };

/** Antes de ir ao Mercado Pago: o plano, o valor e a data da primeira cobrança (PRODUCT §6.12). */
export function SubscribeSheet({
  subscription,
  choice,
  onClose,
}: {
  subscription: SubscriptionDto;
  choice: { plan: PlanId; period: BillingPeriod };
  onClose: () => void;
}) {
  const notify = useToast();
  const checkout = useMutation({
    mutationFn: plansApi.checkout,
    onSuccess: ({ url }) => window.location.assign(url),
    onError: (error) => notify(error.message, 'error'),
  });
  const plan = PLANS[choice.plan];
  const change = planAction(subscription, choice.plan) === 'change';
  const now = new Date();
  const charge = firstCharge(subscription, choice.plan, choice.period, now);
  const per = choice.period === 'annual' ? 'por ano' : 'por mês';
  return (
    <Sheet
      open
      title={change ? `Mudar para o ${plan.name}` : `Assinar o ${plan.name}`}
      description={`${reais(charge.amountMinor)} ${per}`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Voltar</Button>
          <Button
            variant="primary"
            disabled={!subscription.billingActive || checkout.isPending}
            onClick={() => checkout.mutate(choice)}
          >
            Continuar para o Mercado Pago
          </Button>
        </>
      }
    >
      <Facts
        facts={[
          ['Plano', plan.name],
          ['Cobrança', periodLabels[choice.period]],
          ['Valor', `${reais(charge.amountMinor)} ${per}`],
          [
            charge.trial
              ? 'Teste grátis até'
              : change
                ? 'Novo valor a partir de'
                : 'Primeira cobrança',
            charge.date.getTime() <= now.getTime() ? 'hoje' : formatShortDate(charge.date),
          ],
        ]}
      />
      <h3 className="pt-5 pb-2 text-[14px] font-semibold">Como continua</h3>
      <ol className="flex list-decimal flex-col gap-2 pl-5 text-[13px]">
        <li>
          Você vai para a página do Mercado Pago e cadastra o cartão lá. A Ordely não recebe nem
          guarda os dados do cartão.
        </li>
        <li>
          {charge.trial
            ? `Nada é cobrado agora. A primeira cobrança, de ${reais(charge.amountMinor)}, sai em ${formatShortDate(charge.date)}, e um e-mail avisa antes.`
            : change
              ? 'O plano novo vale na hora. O valor novo entra na próxima cobrança.'
              : 'A cobrança sai hoje e se repete a cada período, com aviso por e-mail antes.'}
        </li>
        <li>Você volta para a Ordely com o plano ativo. Dá para cancelar aqui, quando quiser.</li>
      </ol>
      {subscription.billingActive ? null : (
        <p role="note" className="mt-5 border-t border-border pt-3 text-[13px] text-text-muted">
          {NOT_YET}
        </p>
      )}
    </Sheet>
  );
}

const reasonLabels: Record<(typeof CANCEL_REASONS)[number], string> = {
  price: 'Está caro para a loja agora',
  missing: 'Falta algo de que preciso',
  stopped: 'Parei de vender',
  other: 'Outro motivo',
};

/** Cancelar diz o que acontece antes de confirmar; o motivo é opcional. */
export function CancelSheet({
  subscription,
  open,
  onClose,
}: {
  subscription: SubscriptionDto;
  open: boolean;
  onClose: () => void;
}) {
  const notify = useToast();
  const queryClient = useQueryClient();
  const [reason, setReason] = useState<(typeof CANCEL_REASONS)[number] | null>(null);
  const cancel = useMutation({
    mutationFn: plansApi.cancel,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_KEY });
      notify('Assinatura cancelada.');
      onClose();
    },
    onError: (error) => notify(error.message, 'error'),
  });
  const until = subscription.periodEndsAt ?? subscription.trialEndsAt;
  return (
    <Sheet
      open={open}
      title="Cancelar assinatura"
      description={`Plano ${subscription.planName}`}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Manter assinatura</Button>
          <Button
            variant="destructive"
            disabled={!subscription.billingActive || cancel.isPending}
            onClick={() => cancel.mutate({ reason })}
          >
            Cancelar assinatura
          </Button>
        </>
      }
    >
      <ul className="flex list-disc flex-col gap-2 pl-5 text-[13px]">
        <li>
          {until
            ? `Nenhuma cobrança nova. A loja continua completa até ${formatShortDate(new Date(until))}.`
            : 'Nenhuma cobrança nova.'}
        </li>
        <li>Depois, a loja fica só para consulta. Nada é apagado.</li>
        <li>Os dados podem ser exportados a qualquer momento, nesta tela.</li>
        <li>Para voltar, basta assinar de novo: tudo continua onde estava.</li>
      </ul>
      <div className="mt-5 border-t border-border pt-4">
        <ChoiceGroup
          label="Por que você está cancelando? (opcional)"
          value={reason}
          options={CANCEL_REASONS.map((value) => ({ value, label: reasonLabels[value] }))}
          onChange={setReason}
          stacked
        />
      </div>
      {subscription.billingActive ? null : (
        <p role="note" className="mt-5 border-t border-border pt-3 text-[13px] text-text-muted">
          {NOT_YET}
        </p>
      )}
    </Sheet>
  );
}
