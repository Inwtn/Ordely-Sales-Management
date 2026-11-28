'use client';

import type { OrderDto, PaymentDto, PaymentMethodDto } from '@ordely/contracts';
import { useMutation } from '@tanstack/react-query';
import { type FormEvent, type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, controlClass } from '@/components/ui/field';
import { MoneyInput } from '@/components/ui/money-input';
import { Sheet } from '@/components/ui/sheet';
import { FormError } from '@/features/auth/auth-shell';
import { ordersApi } from './api';
import { amountIn, asCurrency, balanceOf, paymentMethodLabels } from './labels';

const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

interface SheetProps {
  order: OrderDto;
  onClose: () => void;
  onSaved: (order: OrderDto, message: string) => void;
}

function ActionSheet({
  title,
  submit,
  pending,
  error,
  destructive = false,
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  submit: string;
  pending: boolean;
  error: string | undefined;
  destructive?: boolean;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
}) {
  const send = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <Sheet
      open
      title={title}
      onClose={onClose}
      footer={
        <Button
          type="submit"
          form="order-action"
          variant={destructive ? 'destructive' : 'primary'}
          disabled={pending}
        >
          {pending ? 'Salvando…' : submit}
        </Button>
      }
    >
      <form id="order-action" noValidate className="flex flex-col gap-3" onSubmit={send}>
        {children}
        <FormError message={error} />
      </form>
    </Sheet>
  );
}

export function PaymentSheet({ order, onClose, onSaved }: SheetProps) {
  const balance = balanceOf(order);
  const [value, setValue] = useState(balance);
  const [method, setMethod] = useState<PaymentMethodDto>('pix');
  const [date, setDate] = useState(today);
  const [notes, setNotes] = useState('');
  // Vale para esta folha: repetir o envio não registra o pagamento duas vezes.
  const [key] = useState(() => crypto.randomUUID());
  const pay = useMutation({
    mutationFn: () =>
      ordersApi.pay(
        order.id,
        {
          amountMinor: String(value),
          method,
          // Meio-dia mantém a data escolhida em qualquer fuso do Brasil.
          ...(date && date !== today()
            ? { paidAt: new Date(`${date}T12:00:00-03:00`).toISOString() }
            : {}),
          notes,
        },
        key,
      ),
    onSuccess: (saved) => onSaved(saved, 'Pagamento registrado.'),
  });
  const amount = amountIn(order.currency);
  const tooMuch = value > balance;

  return (
    <ActionSheet
      title="Registrar pagamento"
      submit="Registrar pagamento"
      pending={pay.isPending}
      error={tooMuch ? `O saldo é ${amount(balance)}.` : (pay.error?.message ?? undefined)}
      onClose={onClose}
      onSubmit={() => {
        if (value > 0n && !tooMuch) pay.mutate();
      }}
    >
      <Field label="Valor" hint={`Saldo do pedido: ${amount(balance)}`}>
        <MoneyInput
          label="Valor"
          currency={asCurrency(order.currency)}
          value={value}
          onChange={setValue}
        />
      </Field>
      <Field label="Forma">
        <select
          className={controlClass}
          value={method}
          onChange={(event) => setMethod(event.target.value as PaymentMethodDto)}
        >
          {Object.entries(paymentMethodLabels).map(([option, label]) => (
            <option key={option} value={option}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Data">
        <Input
          type="date"
          max={today()}
          value={date}
          onChange={(event) => setDate(event.target.value)}
        />
      </Field>
      <Field label="Observação">
        <Input maxLength={300} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </Field>
    </ActionSheet>
  );
}

export function RefundSheet({
  order,
  payment,
  onClose,
  onSaved,
}: SheetProps & { payment: PaymentDto }) {
  const rest = BigInt(payment.refundableMinor);
  const [value, setValue] = useState(rest);
  const [notes, setNotes] = useState('');
  const [key] = useState(() => crypto.randomUUID());
  const refund = useMutation({
    mutationFn: () =>
      ordersApi.refund(order.id, payment.id, { amountMinor: String(value), notes }, key),
    onSuccess: (saved) => onSaved(saved, 'Estorno registrado.'),
  });
  const amount = amountIn(order.currency);
  const tooMuch = value > rest;

  return (
    <ActionSheet
      title="Registrar estorno"
      submit="Registrar estorno"
      pending={refund.isPending}
      error={
        tooMuch ? `Resta ${amount(rest)} deste pagamento.` : (refund.error?.message ?? undefined)
      }
      onClose={onClose}
      onSubmit={() => {
        if (value > 0n && !tooMuch) refund.mutate();
      }}
    >
      <p className="text-text-muted">
        O pagamento continua registrado, e o estorno entra com sinal negativo.
      </p>
      <Field label="Valor devolvido" hint={`Resta deste pagamento: ${amount(rest)}`}>
        <MoneyInput
          label="Valor devolvido"
          currency={asCurrency(order.currency)}
          value={value}
          onChange={setValue}
        />
      </Field>
      <Field label="Motivo">
        <Input maxLength={300} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </Field>
    </ActionSheet>
  );
}

export function CancelSheet({ order, onClose, onSaved }: SheetProps) {
  const paid = BigInt(order.paidMinor);
  const [decision, setDecision] = useState<'refund' | 'keep' | null>(null);
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<string>();
  const cancel = useMutation({
    mutationFn: () =>
      ordersApi.cancel(order.id, {
        ...(paid > 0n && decision ? { paid: decision } : {}),
        reason,
      }),
    onSuccess: (saved) => onSaved(saved, 'Pedido cancelado.'),
  });
  const amount = amountIn(order.currency);

  return (
    <ActionSheet
      title={`Cancelar pedido #${order.number}?`}
      submit="Cancelar pedido"
      destructive
      pending={cancel.isPending}
      error={problem ?? cancel.error?.message}
      onClose={onClose}
      onSubmit={() => {
        const found =
          paid > 0n && !decision
            ? 'Escolha o que fazer com o valor pago.'
            : decision === 'keep' && !reason.trim()
              ? 'Diga por que o valor fica retido.'
              : undefined;
        setProblem(found);
        if (!found) cancel.mutate();
      }}
    >
      <p className="text-text-muted">O pedido sai da lista de compras. Isso não se desfaz.</p>
      {paid > 0n ? (
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 font-semibold">Já foram pagos {amount(paid)}</legend>
          {(
            [
              ['refund', `Estornar ${amount(paid)}`],
              ['keep', 'Manter o valor recebido'],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex min-h-11 items-center gap-2 md:min-h-8">
              <input
                type="radio"
                name="paid"
                className="h-4 w-4 accent-[var(--accent-text)]"
                checked={decision === value}
                onChange={() => {
                  setDecision(value);
                  setProblem(undefined);
                }}
              />
              {label}
            </label>
          ))}
        </fieldset>
      ) : null}
      <Field label={decision === 'keep' ? 'Motivo (obrigatório)' : 'Motivo'}>
        <Input maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
      </Field>
    </ActionSheet>
  );
}
