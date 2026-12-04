'use client';

import {
  type PublicPaymentPageDto,
  checkoutSchema,
  publicPaymentPageSchema,
} from '@ordely/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { type ReactNode, useState } from 'react';
import { BrandMark } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { Shimmer } from '@/components/ui/loading';
import { FormError } from '@/features/auth/auth-shell';
import { amountIn } from '@/features/orders/labels';
import { providerNames } from '@/features/settings/payments-api';
import { ApiError, api } from '@/lib/api';

type Refusal = NonNullable<PublicPaymentPageDto['refusal']>;

const REFUSALS: Record<Refusal, { title: string; text: string }> = {
  paid: { title: 'Pedido pago', text: 'Recebemos o pagamento. Obrigado!' },
  revoked: { title: 'Link desativado', text: 'Este link não vale mais. Peça um novo à loja.' },
  draft: { title: 'Pedido em preparo', text: 'A loja ainda não confirmou este pedido.' },
  cancelled: { title: 'Pedido cancelado', text: 'Este pedido foi cancelado pela loja.' },
  below_minimum: {
    title: 'Fale com a loja',
    text: 'O saldo é menor que o mínimo para pagar pelo link.',
  },
};

/** Depois de pagar, o aviso do provedor pode levar alguns segundos: a página confere sozinha. */
const WATCH_MS = 5_000;
const WATCH_LIMIT = 12;

/**
 * A página que o cliente da loja abre pelo link (PRODUCT §6.15): o pedido, o saldo e um botão
 * que leva à página do provedor. É da loja, não da Ordely (DESIGN, Página de pagamento). Sem
 * conta, sem custo e sem dados de outros pedidos.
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
    <div className="relative flex min-h-dvh flex-col bg-surface-subtle">
      {/* Uma faixa de cor no alto, que some no fundo: a página tem cara de recibo, não de app. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-accent/15 to-transparent"
      />
      <main
        id="conteudo"
        className="relative mx-auto flex w-full max-w-[440px] flex-1 flex-col gap-4 px-4 pt-8 pb-6"
      >
        {page.data ? (
          <Order token={token} view={page.data} returned={returned} />
        ) : page.error ? (
          <Card>
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              <p className="text-[17px] font-semibold">Link não encontrado</p>
              <p className="max-w-[30ch] text-text-muted">
                {page.error instanceof ApiError && page.error.status === 404
                  ? 'Confira o endereço com a loja que o enviou.'
                  : page.error.message}
              </p>
            </div>
          </Card>
        ) : (
          <Loading />
        )}
      </main>
      <footer className="flex items-center justify-center gap-1.5 px-4 pb-6 text-[12px] text-text-muted">
        <BrandMark size={14} />
        Pedido organizado com a Ordely
      </footer>
    </div>
  );
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-xl border border-border bg-surface shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_24px_-12px_rgb(0_0_0/0.12)] ${className}`}
    >
      {children}
    </section>
  );
}

function Loading() {
  return (
    <div role="status" aria-label="Carregando o pedido" className="skeleton flex flex-col gap-4">
      <div className="flex flex-col items-center gap-3 pt-2">
        <Shimmer className="size-16 rounded-2xl" />
        <Shimmer className="h-4" width="10rem" />
        <Shimmer className="h-3" width="7rem" />
      </div>
      <Card className="flex flex-col items-center gap-3 p-6">
        <Shimmer className="h-3" width="6rem" />
        <Shimmer className="h-9" width="11rem" />
        <Shimmer className="mt-2 h-12 w-full rounded-md" />
      </Card>
    </div>
  );
}

/** O logo da loja ou, sem ele, a inicial do nome num quadrado da cor de destaque. */
function StoreBadge({ name, logoUrl }: { name: string; logoUrl: string | null }) {
  return logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={logoUrl}
      alt=""
      width={64}
      height={64}
      className="size-16 rounded-2xl border border-border bg-surface object-contain p-1 shadow-sm"
    />
  ) : (
    <span
      aria-hidden
      className="flex size-16 items-center justify-center rounded-2xl bg-accent text-[26px] font-semibold text-on-accent shadow-sm"
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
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
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <>
      <header className="flex flex-col items-center gap-2 pb-1 text-center">
        <StoreBadge name={store.name} logoUrl={store.logoUrl} />
        <p className="mt-1 text-[19px] font-semibold tracking-tight">{store.name}</p>
        <p className="text-[13px] text-text-muted">
          Pedido #{order.number} · {order.customerFirstName}
        </p>
      </header>

      {returned && view.refusal !== 'paid' ? (
        <p
          role="status"
          className="flex items-center gap-3 rounded-lg border border-accent/25 bg-accent-subtle px-4 py-3 text-[14px]"
        >
          <span className="loader-track shrink-0" style={{ width: 32 }} aria-hidden>
            <span />
          </span>
          Se você concluiu o pagamento, a confirmação aparece aqui em instantes.
        </p>
      ) : null}

      {view.refusal ? (
        <Card className="flex flex-col items-center gap-2 px-6 py-8 text-center">
          {view.refusal === 'paid' ? (
            <span className="paid-check mb-1 flex size-14 items-center justify-center rounded-full bg-success/15 text-success">
              <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden>
                <path
                  d="M5 12.5l4.5 4.5L19 7.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          ) : null}
          <p className="text-[18px] font-semibold">{REFUSALS[view.refusal].title}</p>
          <p className="max-w-[30ch] text-text-muted">{REFUSALS[view.refusal].text}</p>
          {store.phone && view.refusal !== 'paid' ? (
            <p className="mt-2 text-[13px] text-text-muted">
              Contato da loja: <span className="font-medium text-text">{store.phone}</span>
            </p>
          ) : null}
        </Card>
      ) : (
        <Card className="flex flex-col items-center gap-1 px-6 pt-6 pb-5 text-center">
          <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-text-muted">
            {partial ? 'Sinal do pedido' : 'Valor a pagar'}
          </p>
          <p className="text-[40px] font-semibold leading-tight tracking-tight tabular-nums">
            {amount(view.amountMinor)}
          </p>
          {partial ? (
            <p className="text-[13px] text-text-muted">
              Saldo do pedido: {amount(order.balanceMinor)}
            </p>
          ) : null}
          <div className="mt-3 flex gap-2" aria-label="Formas de pagamento">
            {['Pix', 'Cartão'].map((method) => (
              <span
                key={method}
                className="rounded-full border border-border bg-surface-subtle px-3 py-1 text-[12px] font-medium"
              >
                {method}
              </span>
            ))}
          </div>
          <Button
            variant="primary"
            className="mt-5 h-[52px] w-full rounded-lg text-[16px]"
            disabled={pay.isPending}
            onClick={() => pay.mutate()}
          >
            {pay.isPending ? 'Abrindo o pagamento…' : `Pagar ${amount(view.amountMinor)}`}
          </Button>
          <p className="mt-2 text-[12px] text-text-muted">
            Você paga na página da {providerNames[view.provider]}. A Ordely não vê os dados do
            seu cartão.
          </p>
          <FormError message={pay.error?.message} />
        </Card>
      )}

      <Card>
        <details className="group" open={view.refusal !== null}>
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4">
            <span className="font-medium">
              Resumo do pedido
              <span className="ml-1.5 text-[13px] font-normal text-text-muted">
                {itemCount} {itemCount === 1 ? 'item' : 'itens'}
              </span>
            </span>
            <span
              className="text-text-muted transition-transform group-open:rotate-180"
              aria-hidden
            >
              ▾
            </span>
          </summary>
          <div className="border-t border-border px-5 py-4">
            <ul className="flex flex-col gap-2.5">
              {order.items.map((item, index) => (
                // Os itens não têm id na página pública; a ordem é a do pedido.
                <li key={index} className="flex justify-between gap-3 text-[14px]">
                  <span className="min-w-0">
                    <span className="text-text-muted tabular-nums">{item.quantity}×</span>{' '}
                    {item.name}
                  </span>
                  <span className="tabular-nums">{amount(item.totalMinor)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 flex flex-col gap-1.5 border-t border-dashed border-border pt-3 text-[14px]">
              {order.discountMinor !== '0' ? (
                <Row label="Desconto" value={`− ${amount(order.discountMinor)}`} />
              ) : null}
              <Row label="Total" value={amount(order.totalMinor)} />
              {order.paidMinor !== '0' ? (
                <Row label="Já pago" value={amount(order.paidMinor)} />
              ) : null}
              <Row label="Saldo" value={amount(order.balanceMinor)} strong />
            </dl>
          </div>
        </details>
      </Card>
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
