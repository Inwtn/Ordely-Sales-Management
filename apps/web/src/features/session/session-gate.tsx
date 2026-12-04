'use client';

import type { MeDto } from '@ordely/contracts';
import { type Feature, type Permission, can, hasFeature, planAllows } from '@ordely/domain';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, createContext, useContext, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { AppLoader } from '@/components/ui/loading';
import { ApiError } from '@/lib/api';
import { withReturn } from '@/lib/safe-path';
import { useMe } from './use-me';

type Organization = MeDto['organizations'][number];
interface Session {
  me: MeDto;
  organization: Organization;
  /** O que o perfil na organização ativa permite e o plano da loja libera. A API confere de novo. */
  can: (permission: Permission) => boolean;
  /** O plano da loja inclui o recurso? */
  hasFeature: (feature: Feature) => boolean;
  /** Assinatura vencida: a loja só pode ser lida. */
  readOnly: boolean;
}

const SessionContext = createContext<Session | null>(null);

/**
 * Tempo mínimo da abertura, ao carregar o app: sem ele, uma sessão rápida mostra o símbolo só por
 * um piscar. Navegar dentro do app não remonta o portão, então isso só acontece uma vez.
 */
const OPENING_MS = 1_400;

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useSession must be used inside SessionGate');
  return session;
}

/**
 * Libera a área autenticada só com sessão e organização ativa. É conveniência de interface:
 * quem protege os dados é a API.
 */
export function SessionGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: me, error, refetch, isFetching } = useMe();
  const organization = me?.organizations.find((o) => o.id === me.activeOrganizationId);
  const signedOut = error instanceof ApiError && error.status === 401;
  const needsOrganization = Boolean(me) && !organization;
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setOpened(true), OPENING_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (signedOut) router.replace(withReturn('/entrar', pathname));
    else if (needsOrganization) router.replace('/criar-organizacao');
  }, [signedOut, needsOrganization, pathname, router]);

  if (me && organization && opened) {
    return (
      <SessionContext.Provider
        value={{
          me,
          organization,
          can: (permission) =>
            can(organization.role, permission) && planAllows(organization.subscription, permission),
          hasFeature: (feature) => hasFeature(organization.subscription, feature),
          readOnly: organization.subscription.mode === 'read_only',
        }}
      >
        {children}
      </SessionContext.Provider>
    );
  }
  if (error && !signedOut) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
        <p role="alert">Não foi possível carregar sua conta.</p>
        <Button onClick={() => refetch()} disabled={isFetching}>
          Tentar novamente
        </Button>
      </div>
    );
  }
  return <AppLoader />;
}
