'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { controlClass } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { auth } from '@/features/auth/api';
import { api } from '@/lib/api';
import { useSession } from './session-gate';

/** Organização ativa, troca entre organizações e saída. */
export function AccountMenu() {
  const { me, organization } = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const notify = useToast();

  const change = useMutation({
    mutationFn: (organizationId: string) => api.post('/session/organization', { organizationId }),
    // Recarregar a página garante que nada da organização anterior sobreviva na memória.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    onSuccess: () => window.location.assign('/'),
    onError: () => notify('Não foi possível trocar de organização.'),
  });
  const signOut = useMutation({
    mutationFn: auth.signOut,
    onSuccess: () => {
      queryClient.clear();
      router.replace('/entrar');
    },
    onError: () => notify('Não foi possível sair. Tente novamente.'),
  });

  return (
    <div className="flex flex-col gap-1.5">
      <select
        aria-label="Organização ativa"
        className={controlClass}
        value={organization.id}
        disabled={change.isPending}
        onChange={(event) => change.mutate(event.target.value)}
      >
        {me.organizations.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
      <Link
        href="/criar-organizacao"
        className="flex min-h-11 items-center px-1 text-[13px] text-text-muted hover:text-text md:min-h-8"
      >
        Nova organização
      </Link>
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="min-w-0 truncate text-[13px] text-text-muted">{me.user.name}</span>
        <button
          type="button"
          disabled={signOut.isPending}
          onClick={() => signOut.mutate()}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-sm px-2 text-[13px] font-semibold md:h-8"
        >
          <LogOut size={16} aria-hidden /> Sair
        </button>
      </div>
    </div>
  );
}
