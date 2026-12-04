'use client';

import {
  type PublicPaymentPageDto,
  checkoutSchema,
  publicPaymentPageSchema,
} from '@ordely/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormError } from '@/features/auth/auth-shell';
import { amountIn } from '@/features/orders/labels';
import { providerNames } from '@/features/settings/payments-api';
import { ApiError, api } from '@/lib/api';

const REFUSALS: Record<NonNullable<PublicPaymentPageDto['refusal']>, string> = {
  paid: 'Este pedido já está pago. Obrigado!',
  revoked: 'Este link não vale mais. Peça um novo à loja.',
  draft: 'Este pedido ainda não foi confirmado pela loja.',
  cancelled: 'Este pedido foi cancelado.',
  below_minimum: 'O saldo deste pedido é menor que o mínimo para pagar pelo link. Fale com a loja.',
};

/** Depois de pagar, o aviso do provedor pode levar alguns segundos: a página confere sozinha. */
const WATCH_MS = 5_000;
const WATCH_LIMIT = 12;

/**
 * A página que o cliente da loja abre pelo link (PRODUCT §6.15): o pedido, o saldo e um botão
 * que leva à página do provedor. Sem conta, sem custo e sem dados de outros pedidos.
 */
export function PaymentPage({ token }: { token: string }) {
  const [returned] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('retorno'),
  );
  const page = useQuery({
    queryKey: ['public-payment', token],
    queryFn: () => api.get(`/public/payment-links/${token}`, publicPaymentPageSchema),
    retry: (count, error) => !(error instanceof ApiError && error.status === 404) && count < 2,
    refetchInterval: (query) =>
      returned &&
      query.state.data?.refusal !== 'paid' &&
      query.state.dataUpdateCount < WATCH_LIMIT
        ? WATCH_MS
        : false,
  });

  return (
    <div className="flex min-h-dvh flex-col bg-surface-subtle">
      <main id="conteudo" className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-4 px-4 py-8">
        {page.data ? (
          <Order token={token} view={page.data} returned={returned} />
        ) : page.error ? (
          <Card>
            <p className="font-semibold">Link não encontrado</p>
            <p className="mt-1 text-text-muted">
              {page.error instanceof ApiError && page.error.status === 404
                ? 'Confira o endereço com a loja que o enviou.'
                : page.error.message}
            </p>
          </Card>
        ) : (
          <Card>
            <p className="text-text-muted">Carregando o pedido…</p>
          </Card>
        )}
      </main>
      <footer className="px-4 pb-6 text-center text-[12px] text-text-muted">
        Pedido organizado com a Ordely. O pagamento é feito na página do provedor.
      </footer>
    </div>
  );
}

function Card({ children }: { children: ReactNode }) {
  return <section className="rounded-lg border border-border bg-surface p-5">{children}</section>;
}

function Order({
  token,
  view,
  returned,
}: {
  token: string;
  view: PublicPaymentPageDto;
  returned: boolean;
}) {
  const { store, order } = view;
  const amount = amountIn(order.currency);
  const pay = useMutation({
    mutationFn: async () =>
      checkoutSchema.parse(await api.post(`/public/payment-links/${token}/checkout`)),
    // A página do provedor abre no lugar desta; ao terminar, ele volta para cá.
    onSuccess: ({ url }) => window.location.assign(url),
  });
  const partial = view.amountMinor !== order.balanceMinor;

  return (
    <>
      <header className="flex items-center gap-3">
        {store.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={store.logoUrl}
            alt=""
            width={48}
            height={48}
            className="size-12 rounded-md border border-border bg-surface object-contain"
          />
        ) : null}
        <div className="min-w-0">
          <p className="truncate text-[17px] font-semibold">{store.name}</p>
          <p className="text-[13px] text-text-muted">
            Pedido #{order.number} · {order.customerFirstName}
          </p>
        </div>
      </header>

      {returned && view.refusal !== 'paid' ? (
        <p role="status" className="rounded-md border border-border bg-surface p-4 text-[14px]">
          Se o pagamento foi concluído, a confirmação chega em instantes e aparece aqui.
        </p>
      ) : null}

      <Card>
        <ul className="flex flex-col gap-2">
          {order.items.map((item, index) => (
            // Os itens não têm id na página pública; a ordem é a do pedido.
            <li key={index} className="flex justify-between gap-3 text-[14px]">
              <span className="min-w-0">
                {item.quantity}× {item.name}
              </span>
              <span className="tabular-nums">{amount(item.totalMinor)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 flex flex-col gap-1 border-t border-border pt-3 text-[14px]">
          {order.discountMinor !== '0' ? (
            <Row label="Desconto" value={`− ${amount(order.discountMinor)}`} />
          ) : null}
          <Row label="Total" value={amount(order.totalMinor)} />
          {order.paidMinor !== '0' ? <Row label="Já pago" value={amount(order.paidMinor)} /> : null}
          <Row label="Saldo" value={amount(order.balanceMinor)} strong />
        </dl>
      </Card>

      {view.refusal ? (
        <Card>
          <p className={view.refusal === 'paid' ? 'font-semibold text-success' : 'font-semibold'}>
            {REFUSALS[view.refusal]}
          </p>
          {store.phone && view.refusal !== 'paid' ? (
            <p className="mt-1 text-text-muted">Contato da loja: {store.phone}</p>
          ) : null}
        </Card>
      ) : (
        <div className="flex flex-col gap-2">
          <Button
            variant="primary"
            className="h-12 w-full text-[16px]"
            disabled={pay.isPending}
            onClick={() => pay.mutate()}
          >
            {pay.isPending ? 'Abrindo o pagamento…' : `Pagar ${amount(view.amountMinor)}`}
          </Button>
          <p className="text-center text-[13px] text-text-muted">
            {partial ? 'Valor combinado com a loja. ' : ''}Pix ou cartão, na página da{' '}
            {providerNames[view.provider]}.
          </p>
          <FormError message={pay.error?.message} />
        </div>
      )}
    </>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${strong ? 'font-semibold' : 'text-text-muted'}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
