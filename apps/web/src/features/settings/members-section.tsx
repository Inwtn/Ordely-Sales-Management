'use client';

import type { MemberDto, RoleDto } from '@ordely/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { controlClass } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { ME_KEY } from '@/features/session/use-me';
import { roleLabels, settingsApi } from './api';
import { ConfirmSheet } from './confirm-sheet';
import { QueryState, Section } from './section';

export function MembersSection({ currentUserId }: { currentUserId: string }) {
  const queryClient = useQueryClient();
  const notify = useToast();
  const members = useQuery({ queryKey: ['members'], queryFn: settingsApi.members });
  const [removing, setRemoving] = useState<MemberDto | null>(null);

  // O próprio papel pode ter mudado: a sessão é relida junto com a lista.
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['members'] }),
      queryClient.invalidateQueries({ queryKey: ME_KEY }),
    ]);
  const changeRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: RoleDto }) => settingsApi.changeRole(id, role),
    onSuccess: async () => {
      await refresh();
      notify('Papel atualizado.');
    },
    onError: (error) => notify(error.message),
  });
  const remove = useMutation({
    mutationFn: (id: string) => settingsApi.removeMember(id),
    onSuccess: async () => {
      setRemoving(null);
      await refresh();
      notify('Acesso removido.');
    },
  });

  return (
    <Section title="Pessoas" count={members.data?.length}>
      {members.data ? (
        <ul className="divide-y divide-border">
          {members.data.map((member) => (
            <li key={member.id} className="flex flex-wrap items-center gap-2 px-4 py-2 md:px-3">
              <span className="min-w-0 flex-1 basis-48">
                <span className="block truncate font-semibold">
                  {member.name}
                  {member.userId === currentUserId ? ' (você)' : ''}
                </span>
                <span className="block truncate text-xs text-text-muted">{member.email}</span>
              </span>
              <select
                aria-label={`Papel de ${member.name}`}
                className={`${controlClass} w-40!`}
                value={member.role}
                disabled={changeRole.isPending}
                onChange={(event) =>
                  changeRole.mutate({ id: member.id, role: event.target.value as RoleDto })
                }
              >
                {Object.entries(roleLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <Button
                variant="ghost"
                onClick={() => {
                  remove.reset();
                  setRemoving(member);
                }}
              >
                Remover
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <QueryState error={members.error} onRetry={() => members.refetch()} />
      )}
      {removing ? (
        <ConfirmSheet
          title={`Remover ${removing.name}?`}
          confirmLabel="Remover acesso"
          pending={remove.isPending}
          error={remove.error?.message}
          onClose={() => setRemoving(null)}
          onConfirm={() => remove.mutate(removing.id)}
        >
          A pessoa deixa de acessar esta organização imediatamente.
        </ConfirmSheet>
      ) : null}
    </Section>
  );
}
