import Link from 'next/link';
import type { ReactNode } from 'react';
import { Brand } from '@/components/brand';
import { type Back, BackButton } from '@/components/ui/back-button';
import { messages } from '@/messages/pt-BR';
import { AuthIllustration } from './auth-illustration';

/**
 * Telas fora da área autenticada, sempre no tema escuro. No desktop largo, a ilustração ocupa
 * metade da tela de ponta a ponta; em telas menores resta o formulário com a marca no topo.
 */
export function AuthShell({
  title,
  back,
  description,
  children,
}: {
  title: string;
  back?: Back | undefined;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="ink-surface flex min-h-dvh flex-col lg:flex-row">
      <div className="sticky top-0 hidden h-dvh flex-1 overflow-hidden bg-[#160b3a] lg:block">
        <AuthIllustration
          label={`Ordely. ${messages.tagline} Pedidos saem do armazém, passam pela esteira e viram caixas atendidas.`}
        />
      </div>
      <main
        id="conteudo"
        className="flex flex-1 flex-col px-6 py-6 lg:min-w-[440px] lg:px-10 lg:py-8"
      >
        <Brand />
        <div className="mx-auto flex w-full max-w-[380px] flex-1 flex-col justify-center py-10">
          {back ? (
            <div className="mb-4">
              <BackButton {...back} />
            </div>
          ) : null}
          <h1 className="text-center text-[32px] font-bold leading-10 tracking-tight">{title}</h1>
          {description ? <p className="mt-2 text-center text-text-muted">{description}</p> : null}
          <div className="mt-8 flex flex-col gap-4">{children}</div>
          {/* Links públicos exigidos pelo Google para liberar a entrada com ele. */}
          <p className="mt-8 flex flex-wrap justify-center gap-x-4 text-[12px] text-text-muted">
            <Link href="/conheca" className="py-2 hover:text-text">
              Conheça a Ordely
            </Link>
            <Link href="/ajuda" className="py-2 hover:text-text">
              Ajuda
            </Link>
            <Link href="/privacidade" className="py-2 hover:text-text">
              Política de privacidade
            </Link>
            <Link href="/termos" className="py-2 hover:text-text">
              Termos de uso
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export function FormError({ message }: { message: string | null | undefined }) {
  return (
    <p role="alert" className="text-[13px] text-danger empty:hidden">
      {message}
    </p>
  );
}
