'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type CustomerDto, customerInputSchema } from '@ordely/contracts';
import { normalizePhone } from '@ordely/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/confirm';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import { FormError } from '@/features/auth/auth-shell';
import { useSession } from '@/features/session/session-gate';
import { formatPhone } from '@/lib/format';
import { customersApi } from './api';

const FORM_ID = 'customer-form';
const MINIMUM_PHONE_DIGITS = 8;

type Values = z.input<typeof customerInputSchema>;

const valuesOf = (customer: CustomerDto | null, name = ''): Values => ({
  name: customer?.name ?? name,
  phone: customer?.phone ? formatPhone(customer.phone) : '',
  whatsapp: customer?.whatsapp ? formatPhone(customer.whatsapp) : '',
  email: customer?.email ?? '',
  address: customer?.address ?? '',
  notes: customer?.notes ?? '',
});

/** Folha de cadastro e edição; sem `customer`, cria um novo. */
export function CustomerForm({
  customer,
  initialName,
  onClose,
  onSaved,
}: {
  customer: CustomerDto | null;
  /** O que foi digitado na busca, para o cadastro começar com o nome. */
  initialName?: string | undefined;
  onClose: () => void;
  /** Quem abriu a folha recebe o cliente salvo: um pedido passa a usá-lo. */
  onSaved?: ((customer: CustomerDto) => void) | undefined;
}) {
  const queryClient = useQueryClient();
  const notify = useToast();
  const form = useForm<Values, unknown, z.output<typeof customerInputSchema>>({
    resolver: zodResolver(customerInputSchema),
    defaultValues: valuesOf(customer, initialName),
  });
  const { errors, isDirty } = form.formState;

  const done = async (message: string) => {
    await queryClient.invalidateQueries({ queryKey: ['customers'] });
    notify(message);
    onClose();
  };
  const save = useMutation({
    mutationFn: (input: z.output<typeof customerInputSchema>) =>
      customer ? customersApi.update(customer.id, input) : customersApi.create(input),
    onSuccess: async (saved) => {
      onSaved?.(saved);
      await done(customer ? 'Cliente atualizado.' : 'Cliente cadastrado.');
    },
  });
  // Aviso, não bloqueio: familiares podem compartilhar um número (PRODUCT §6.2).
  const [phone, setPhone] = useState('');
  const normalized = normalizePhone(phone) ?? '';
  const sameNumber = useQuery({
    queryKey: ['customers', 'phone', normalized],
    queryFn: () => customersApi.withPhone(normalized),
    enabled: normalized.length >= MINIMUM_PHONE_DIGITS,
  });
  const others = sameNumber.data?.items.filter((item) => item.id !== customer?.id) ?? [];

  const ask = useConfirm();
  // Cadastro com os dados apagados (LGPD) não volta a receber dados.
  const editable = useSession().can('sales.write') && !customer?.anonymized;
  const phoneField = (name: 'phone' | 'whatsapp', label: string) => (
    <Field label={label} error={errors[name]?.message}>
      <Input
        type="tel"
        inputMode="tel"
        autoComplete="off"
        {...form.register(name, { onBlur: (event) => setPhone(event.target.value) })}
      />
    </Field>
  );

  async function leave() {
    const sure =
      !isDirty ||
      (await ask({
        title: 'Descartar as alterações?',
        confirm: 'Descartar',
        keep: 'Continuar editando',
      }));
    if (sure) onClose();
  }

  return (
    <Sheet
      open
      title={!customer ? 'Novo cliente' : editable ? 'Editar cliente' : 'Cliente'}
      onClose={leave}
      footer={
        !editable ? null : (
          <Button type="submit" form={FORM_ID} variant="primary" disabled={save.isPending}>
            {save.isPending ? 'Salvando…' : 'Salvar cliente'}
          </Button>
        )
      }
    >
      <form
        id={FORM_ID}
        noValidate
        className="flex flex-col gap-3"
        onSubmit={form.handleSubmit((values) => save.mutate(values))}
      >
        {/* Quem só consulta vê os mesmos campos, sem poder mudá-los. */}
        <fieldset disabled={!editable} className="contents">
          <Field label="Nome" error={errors.name?.message}>
            <Input
              autoComplete="off"
              aria-invalid={Boolean(errors.name)}
              {...form.register('name')}
            />
          </Field>
          {phoneField('whatsapp', 'WhatsApp')}
          {phoneField('phone', 'Telefone')}
          <p role="status" className="text-[13px] text-warning empty:hidden">
            {others.length > 0
              ? `Este número já está em: ${others.map((item) => item.name).join(', ')}. Dá para salvar mesmo assim.`
              : null}
          </p>
          <Field label="E-mail" error={errors.email?.message}>
            <Input type="email" autoComplete="off" {...form.register('email')} />
          </Field>
          <Field label="Endereço" error={errors.address?.message}>
            <Textarea {...form.register('address')} />
          </Field>
          <Field label="Observações" error={errors.notes?.message}>
            <Textarea {...form.register('notes')} />
          </Field>
        </fieldset>
        <FormError message={save.error?.message} />
      </form>
    </Sheet>
  );
}
