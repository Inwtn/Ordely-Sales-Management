'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type InvitationDto, type InvitationInput, invitationInputSchema } from '@ordely/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { FormError } from '@/features/auth/auth-shell';
import { formatShortDate } from '@/lib/format';
import { roleLabels, roleOptions, settingsApi } from './api';
import { ConfirmSheet } from './confirm-sheet';
import { QueryState, Section } from './section';

export function InvitationsSection() {
  const queryClient = useQueryClient();
  const notify = useToast();
  const invitations = useQuery({ queryKey: ['invitations'], queryFn: settingsApi.invitations });
  const [revoking, setRevoking] = useState<InvitationDto | null>(null);
  const form = useForm<InvitationInput>({
    resolver: zodResolver(invitationInputSchema),
    defaultValues: { email: '', role: 'member' },
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['invitations'] });
  const invite = useMutation({
    mutationFn: settingsApi.invite,
    onSuccess: async (_result, input) => {
      form.reset();
      await refresh();
      notify(`Convite enviado para ${input.email}.`);
    },
    // O convite pode ter sido gravado mesmo que o e-mail tenha falhado.
    onError: refresh,
  });
  const revoke = useMutation({
    mutationFn: (id: string) => settingsApi.revokeInvitation(id),
    onSuccess: async () => {
      setRevoking(null);
      await refresh();
      notify('Convite cancelado.');
    },
  });
  const error = form.formState.errors.email?.message;

  return (
    <Section title="Convites pendentes" count={invitations.data?.length}>
      <form
        noValidate
        className="flex flex-col gap-3 border-b border-border px-4 pt-2 pb-4 md:flex-row md:items-start md:px-5"
        onSubmit={form.handleSubmit((values) => invite.mutate(values))}
      >
        <div className="flex-1">
          <Field label="E-mail da pessoa" hint={<FormError message={error} />}>
            <Input
              type="email"
              autoComplete="off"
              spellCheck={false}
              aria-invalid={Boolean(error)}
              {...form.register('email')}
            />
          </Field>
        </div>
        <div className="md:w-44">
          <Controller
            control={form.control}
            name="role"
            render={({ field }) => (
              <Select
                showLabel
                label="Papel"
                value={field.value}
                options={roleOptions}
                onChange={field.onChange}
              />
            )}
          />
        </div>
        <Button
          type="submit"
          variant="primary"
          className="md:mt-[25px]"
          disabled={invite.isPending}
        >
          {invite.isPending ? 'Enviando…' : 'Convidar'}
        </Button>
      </form>
      <div className="px-4 empty:hidden md:px-5">
        <FormError message={invite.error?.message} />
      </div>
      {invitations.data ? (
        <ul className="divide-y divide-border">
          {invitations.data.map((invitation) => (
            <li key={invitation.id} className="flex items-center gap-2 px-4 py-2.5 md:px-5">
              <span className="min-w-0 flex-1">
                <span className="block truncate">{invitation.email}</span>
                <span className="block text-xs text-text-muted">
                  {roleLabels[invitation.role]} · vale até{' '}
                  {formatShortDate(new Date(invitation.expiresAt))}
                </span>
              </span>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  revoke.reset();
                  setRevoking(invitation);
                }}
              >
                Cancelar convite
              </Button>
            </li>
          ))}
          {invitations.data.length === 0 ? (
            <li className="px-4 py-3 text-text-muted md:px-5">Nenhum convite pendente.</li>
          ) : null}
        </ul>
      ) : (
        <QueryState error={invitations.error} onRetry={() => invitations.refetch()} />
      )}
      {revoking ? (
        <ConfirmSheet
          title="Cancelar convite?"
          confirmLabel="Cancelar convite"
          keepLabel="Manter convite"
          pending={revoke.isPending}
          error={revoke.error?.message}
          onClose={() => setRevoking(null)}
          onConfirm={() => revoke.mutate(revoking.id)}
        >
          O link enviado para {revoking.email} deixa de funcionar.
        </ConfirmSheet>
      ) : null}
    </Section>
  );
}
