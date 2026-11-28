'use client';

import { invitationPreviewSchema } from '@ordely/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { useMe } from '@/features/session/use-me';
import { ApiError, api } from '@/lib/api';
import { auth } from './api';
import { AuthShell, FormError } from './auth-shell';

const STORAGE_KEY = 'ordely:convite';

/**
 * O token chega no fragmento do endereço. Ele é guardado no navegador para sobreviver à
 * criação da conta e à confirmação do e-mail, que podem abrir outra aba.
 */
function readToken(): string {
  const fromLink = window.location.hash.slice(1);
  try {
    if (fromLink) window.localStorage.setItem(STORAGE_KEY, fromLink);
    return fromLink || (window.localStorage.getItem(STORAGE_KEY) ?? '');
  } catch {
    return fromLink;
  }
}

const forgetToken = () => {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Armazenamento indisponível: não há o que limpar.
  }
};

const subscribeToHash = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

const linkClass = 'py-2 font-semibold text-accent-text';

export function AcceptInvitation() {
  const router = useRouter();
  const queryClient = useQueryClient();
  // `null` no servidor: o token só existe no navegador.
  const token = useSyncExternalStore(subscribeToHash, readToken, () => null);
  const me = useMe();
  const preview = useQuery({
    queryKey: ['invitation', token],
    enabled: Boolean(token),
    retry: false,
    queryFn: async () =>
      invitationPreviewSchema.parse(await api.post('/invitations/preview', { token })),
  });
  const accept = useMutation({
    mutationFn: () => api.post('/invitations/accept', { token }),
    onSuccess: () => {
      forgetToken();
      // `clear` não refaz as consultas ativas: o convite acabou de deixar de valer.
      queryClient.clear();
      router.replace('/');
    },
  });
  const signOut = useMutation({
    mutationFn: auth.signOut,
    onSuccess: () => queryClient.resetQueries(),
  });

  if (token === '' || preview.isError) {
    const message =
      preview.error instanceof ApiError
        ? preview.error.message
        : 'Abra o link recebido por e-mail.';
    return (
      <AuthShell title="Convite indisponível" description={message}>
        <Link href="/" className={linkClass} onClick={forgetToken}>
          Ir para a Ordely
        </Link>
      </AuthShell>
    );
  }
  if (!preview.data || me.isLoading) {
    return (
      <AuthShell title="Convite">
        <p role="status" className="text-text-muted">
          Carregando…
        </p>
      </AuthShell>
    );
  }

  const { organizationName, email } = preview.data;
  const user = me.data?.user;
  const rightAccount = user?.email.toLowerCase() === email;

  return (
    <AuthShell
      title={`Entrar em ${organizationName}`}
      description={`Este convite é para ${email}.`}
    >
      {!user ? (
        <>
          <p>Entre ou crie uma conta com esse e-mail para aceitar.</p>
          <div className="flex flex-wrap gap-x-6">
            <Link href="/entrar?voltar=/convite" className={linkClass}>
              Entrar
            </Link>
            <Link href="/criar-conta?voltar=/convite" className={linkClass}>
              Criar conta
            </Link>
          </div>
        </>
      ) : rightAccount ? (
        <>
          <FormError message={accept.error?.message} />
          <Button variant="primary" disabled={accept.isPending} onClick={() => accept.mutate()}>
            {accept.isPending ? 'Entrando…' : 'Aceitar convite'}
          </Button>
        </>
      ) : (
        <>
          <p>
            Você está conectado como <strong>{user.email}</strong>.
          </p>
          <Button disabled={signOut.isPending} onClick={() => signOut.mutate()}>
            Sair e usar outra conta
          </Button>
        </>
      )}
    </AuthShell>
  );
}
