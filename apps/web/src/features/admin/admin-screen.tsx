'use client';

import type { AdminSubscriptionDto } from '@ordely/contracts';
import { PLANS, PLAN_IDS, SUBSCRIPTION_STATUSES } from '@ordely/domain';
import type { PlanId, SubscriptionStatus } from '@ordely/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { EmptyState, PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { ListSkeleton } from '@/components/ui/record-list';
import { Select } from '@/components/ui/select';
import { Sheet } from '@/components/ui/sheet';
import { useToast } from '@/components/ui/toast';
import { FormError } from '@/features/auth/auth-shell';
import { statusLabels } from '@/features/plans/labels';
import { useSession } from '@/features/session/session-gate';
import { QueryState } from '@/features/settings/section';
import { ApiError } from '@/lib/api';
import { formatShortDate } from '@/lib/format';
import { ADMIN_KEY, adminApi } from './api';

const planOptions = PLAN_IDS.map((id) => ({ value: id, label: PLANS[id].name }));
const statusOptions = SUBSCRIPTION_STATUSES.map((id) => ({ value: id, label: statusLabels[id] }));

/** A administração das assinaturas: só quem cuida da plataforma a vê. */
export function AdminScreen() {
  const { me } = useSession();
  if (!me.platformAdmin) {
    return (
      <div className="pt-6">
        <EmptyState>Esta tela é de quem cuida da plataforma.</EmptyState>
      </div>
    );
  }
  return <Subscribers />;
}

function Subscribers() {
  const [editing, setEditing] = useState<AdminSubscriptionDto>();
  const list = useQuery({ queryKey: ADMIN_KEY, queryFn: adminApi.list });
  return (
    <>
      <PageHeader
        title="Administração"
        description="As assinaturas das lojas. Aqui não aparecem pedidos, clientes nem valores."
      />
      {list.data ? (
        list.data.length === 0 ? (
          <EmptyState>Nenhuma loja ainda.</EmptyState>
        ) : (
          <ul className="divide-y divide-border border-y border-border-strong">
            {list.data.map((store) => (
              <li
                key={store.organizationId}
                className="grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-2.5"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{store.name}</span>
                  <span className="block truncate text-xs text-text-muted">
                    {store.ownerName ?? 'Sem proprietário'}
                    {store.ownerEmail ? ` · ${store.ownerEmail}` : ''}
                  </span>
                  <span className="block text-xs text-text-muted">
                    {PLANS[store.plan].name} · {statusLabels[store.status]}
                    {store.mode === 'read_only' ? ' · só leitura' : ''} · {store.people}{' '}
                    {store.people === 1 ? 'pessoa' : 'pessoas'} · criada em{' '}
                    {formatShortDate(new Date(store.createdAt))}
                  </span>
                </span>
                <Button
                  size="sm"
                  aria-label={`Editar a assinatura de ${store.name}`}
                  onClick={() => setEditing(store)}
                >
                  Editar
                </Button>
              </li>
            ))}
          </ul>
        )
      ) : list.error ? (
        <QueryState error={list.error} onRetry={() => list.refetch()} />
      ) : (
        <ListSkeleton />
      )}
      {editing ? (
        <Edit key={editing.organizationId} store={editing} onClose={() => setEditing(undefined)} />
      ) : null}
    </>
  );
}

const dayOf = (iso: string | null) => (iso ? iso.slice(0, 10) : '');
const instantOf = (day: string) => (day ? `${day}T12:00:00.000Z` : null);

function Edit({ store, onClose }: { store: AdminSubscriptionDto; onClose: () => void }) {
  const notify = useToast();
  const queryClient = useQueryClient();
  const [plan, setPlan] = useState<PlanId>(store.plan);
  const [status, setStatus] = useState<SubscriptionStatus>(store.status);
  const [trialEndsAt, setTrialEndsAt] = useState(dayOf(store.trialEndsAt));
  const [pastDueSince, setPastDueSince] = useState(dayOf(store.pastDueSince));
  const [periodEndsAt, setPeriodEndsAt] = useState(dayOf(store.periodEndsAt));
  const save = useMutation({
    mutationFn: () =>
      adminApi.update(store.organizationId, {
        plan,
        status,
        ...(status === 'trialing' && trialEndsAt ? { trialEndsAt: instantOf(trialEndsAt) } : {}),
        ...(status === 'past_due' && pastDueSince ? { pastDueSince: instantOf(pastDueSince) } : {}),
        ...((status === 'active' || status === 'canceled') && periodEndsAt
          ? { periodEndsAt: instantOf(periodEndsAt) }
          : {}),
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_KEY });
      notify('Assinatura atualizada.');
      onClose();
    },
  });
  const message = save.error
    ? save.error instanceof ApiError
      ? (save.error.fields[0]?.message ?? save.error.message)
      : save.error.message
    : undefined;
  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate();
  }
  return (
    <Sheet
      open
      title="Assinatura"
      description={store.name}
      onClose={onClose}
      footer={
        <Button type="submit" form="admin-subscription" variant="primary" disabled={save.isPending}>
          {save.isPending ? 'Salvando…' : 'Salvar'}
        </Button>
      }
    >
      <form id="admin-subscription" noValidate className="flex flex-col gap-4" onSubmit={submit}>
        <Select showLabel label="Plano" value={plan} options={planOptions} onChange={setPlan} />
        <Select
          showLabel
          label="Situação"
          value={status}
          options={statusOptions}
          onChange={setStatus}
        />
        {status === 'trialing' ? (
          <Field label="Fim do teste" hint="Em branco, são 14 dias a partir de hoje.">
            <Input
              type="date"
              value={trialEndsAt}
              onChange={(event) => setTrialEndsAt(event.target.value)}
            />
          </Field>
        ) : null}
        {status === 'past_due' ? (
          <Field label="Atrasado desde" hint="Sete dias depois, a loja passa a só poder ser lida.">
            <Input
              type="date"
              value={pastDueSince}
              onChange={(event) => setPastDueSince(event.target.value)}
            />
          </Field>
        ) : null}
        {status === 'active' || status === 'canceled' ? (
          <Field label="Fim do período pago">
            <Input
              type="date"
              value={periodEndsAt}
              onChange={(event) => setPeriodEndsAt(event.target.value)}
            />
          </Field>
        ) : null}
        <p className="text-[13px] text-text-muted">
          A mudança vale na hora e fica registrada no histórico da loja. Piloto é tudo liberado, sem
          cobrança.
        </p>
        <FormError message={message} />
      </form>
    </Sheet>
  );
}
