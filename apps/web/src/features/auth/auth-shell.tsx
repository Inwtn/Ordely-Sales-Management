import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Brand } from '@/components/brand';
import { type Back, BackButton } from '@/components/ui/back-button';
import { messages } from '@/messages/pt-BR';

/**
 * Telas fora da área autenticada. No desktop largo, a arte da marca ocupa o painel lateral;
 * em telas menores, onde ela ficaria ilegível, resta o cabeçalho com a marca.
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
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <div className="ink-surface shrink-0 px-4 py-4 lg:hidden">
        <Brand />
      </div>
      {/* A cor de fundo é a das bordas da arte, que se dissolvem nela. */}
      <div className="sticky top-0 hidden h-dvh flex-[3] items-center bg-[#171a21] lg:flex">
        <Image
          src="/login.webp"
          width={1536}
          height={1024}
          alt={`Ordely. ${messages.tagline} Pedidos viram uma lista de compras e depois pedidos atendidos.`}
          className="max-h-full w-full object-contain [mask-image:linear-gradient(to_bottom,transparent,black_9%,black_91%,transparent)]"
        />
      </div>
      <main
        id="conteudo"
        className="flex flex-1 justify-center px-4 py-8 lg:min-w-[440px] lg:flex-[2] lg:items-center"
      >
        <div className="w-full max-w-[400px]">
          {back ? (
            <div className="mb-4">
              <BackButton {...back} />
            </div>
          ) : null}
          <h1 className="text-[24px] font-bold leading-8 tracking-tight">{title}</h1>
          {description ? <p className="mt-1 text-text-muted">{description}</p> : null}
          <div className="mt-6 flex flex-col gap-4">{children}</div>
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
