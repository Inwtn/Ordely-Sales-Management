import type { ReactNode } from 'react';
import { Brand } from '@/components/brand';
import { messages } from '@/messages/pt-BR';

/** Telas fora da área autenticada: marca sobre fundo escuro e um formulário. */
export function AuthShell({
  title,
  description,
  children,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <div className="ink-surface flex shrink-0 flex-col justify-between px-4 py-4 md:w-[40%] md:max-w-[480px] md:p-10">
        <Brand />
        <p className="hidden max-w-[16em] text-[28px] font-semibold leading-9 tracking-tight text-balance md:block">
          {messages.tagline}
        </p>
        <span className="hidden md:block" />
      </div>
      <main id="conteudo" className="flex flex-1 justify-center px-4 py-8 md:items-center">
        <div className="w-full max-w-[400px]">
          <h1 className="text-[22px] font-bold leading-7">{title}</h1>
          {description ? <p className="mt-1 text-text-muted">{description}</p> : null}
          <div className="mt-6 flex flex-col gap-4">{children}</div>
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
