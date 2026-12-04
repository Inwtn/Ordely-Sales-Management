'use client';

import type { OrderDto, PaymentLinkDto } from '@ordely/contracts';
import { MIN_LINK_AMOUNT_MINOR } from '@ordely/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { Button, buttonClass } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm';
import { Field } from '@/components/ui/field';
import { MoneyInput } from '@/components/ui/money-input';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import { FormError } from '@/features/auth/auth-shell';
import { paymentsApi, providerNames } from '@/features/settings/payments-api';
import { useSession } from '@/features/session/session-gate';
import { ApiError } from '@/lib/api';
import { amountIn, asCurrency, balanceOf } from './labels';
import { paymentLinkText } from './payment-link';
import { whatsappUrl } from './share';

const linkKey = (orderId: string) => ['payment-link', orderId];

/**
 * Cria, copia e envia o link de pagamento do pedido (PRODUCT §6.15). O cliente paga na página do
 * provedor e o pagamento entra no pedido sozinho.
 */
export function PaymentLinkSheet({ order, onClose }: { order: OrderDto; onClose: () => void }) {
  const current = useQuery({
    queryKey: linkKey(order.id),
    queryFn: () => paymentsApi.link(order.id),
  });
  return (
    <Sheet open title="Link de pagamento" onClose={onClose}>
      {current.data ? (
        current.data.link ? (
          <Existing order={order} link={current.data.link} />
        ) : (
          <Create order={order} />
        )
      ) : current.error ? (
        <FormError message={current.error.message} />
      ) : (
        <p className="text-text-muted">Carregando…</p>
      )}
    </Sheet>
  );
}

function Create({ order }: { order: OrderDto }) {
  const balance = balanceOf(order);
  const [value, setValue] = useState(balance);
  const queryClient = useQueryClient();
  const { can } = useSession();
  const amount = amountIn(order.currency);
  const create = useMutation({
    mutationFn: () =>
      paymentsApi.createLink(order.id, { amountMinor: value === balance ? null : String(value) }),
    onSuccess: (saved) => queryClient.setQueryData(linkKey(order.id), saved),
  });
  const invalid = value < MIN_LINK_AMOUNT_MINOR || value > balance;
  const missing = create.error instanceof ApiError && create.error.code === 'PAYMENT_PROVIDER_MISSING';

  if (missing) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p>Para receber por link, a loja precisa conectar o Mercado Pago ou a InfinitePay.</p>
        {can('organization.own') ? (
          <Link href="/configuracoes" className={buttonClass('primary')}>
            Conectar nas configurações
          </Link>
        ) : (
          <p className="text-text-muted">Peça ao proprietário da loja para conectar.</p>
        )}
      </div>
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (!invalid) create.mutate();
      }}
    >
      <p className="text-text-muted">
        O cliente paga com Pix ou cartão e o pagamento entra no pedido sozinho. Para cobrar só um
        sinal, diminua o valor.
      </p>
      <Field label="Valor do link" hint={`Saldo do pedido: ${amount(balance)}`}>
        <MoneyInput
          label="Valor do link"
          currency={asCurrency(order.currency)}
          value={value}
          onChange={setValue}
        />
      </Field>
      <FormError
        message={
          invalid
            ? `O valor precisa ser de ${amount(MIN_LINK_AMOUNT_MINOR)} até ${amount(balance)}.`
            : (create.error?.message ?? undefined)
        }
      />
      <Button type="submit" variant="primary" disabled={create.isPending}>
        {create.isPending ? 'Gerando…' : 'Gerar link'}
      </Button>
    </form>
  );
}

function Existing({ order, link }: { order: OrderDto; link: PaymentLinkDto }) {
  const notify = useToast();
  const ask = useConfirm();
  const queryClient = useQueryClient();
  const { organization } = useSession();
  const amount = amountIn(order.currency);
  const phone = order.customer.whatsapp ?? order.customer.phone;
  const text = paymentLinkText(order, organization, link);
  const revoke = useMutation({
    mutationFn: () => paymentsApi.revokeLink(order.id),
    onSuccess: () => {
      queryClient.setQueryData(linkKey(order.id), { link: null });
      notify('Link desativado.');
    },
    onError: (error) => notify(error.message, 'error'),
  });
  const copy = async (value: string, message: string) => {
    try {
      await navigator.clipboard.writeText(value);
      notify(message);
    } catch {
      notify('Não foi possível copiar. Selecione o endereço e copie.', 'error');
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="select-all break-all rounded-sm border border-border bg-surface-subtle px-3 py-2 font-mono text-[13px]">
          {link.url}
        </p>
        <p className="text-[13px] text-text-muted">
          {link.amountMinor ? `Cobra ${amount(link.amountMinor)}` : 'Cobra o saldo do pedido'} pela{' '}
          {providerNames[link.provider]}
          {link.createdByName ? ` · criado por ${link.createdByName}` : ''}.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <a
          href={whatsappUrl(phone, text)}
          target="_blank"
          rel="noreferrer"
          className={buttonClass('primary')}
        >
          Enviar no WhatsApp
        </a>
        <Button onClick={() => copy(link.url, 'Link copiado.')}>Copiar link</Button>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-border pt-3">
        <Button
          size="sm"
          variant="ghost"
          onClick={async () => {
            const sure = await ask({
              title: 'Gerar outro link?',
              text: 'Você escolhe o valor do novo. Quando ele for gerado, o atual para de funcionar.',
              confirm: 'Gerar outro',
            });
            if (sure) queryClient.setQueryData(linkKey(order.id), { link: null });
          }}
        >
          Mudar o valor
        </Button>
        <Button
          size="sm"
          variant="danger"
          disabled={revoke.isPending}
          onClick={async () => {
            const sure = await ask({
              title: 'Desativar o link?',
              text: 'Quem abrir o endereço verá que o link não vale mais.',
              confirm: 'Desativar',
            });
            if (sure) revoke.mutate();
          }}
        >
          Desativar
        </Button>
      </div>
    </div>
  );
}
