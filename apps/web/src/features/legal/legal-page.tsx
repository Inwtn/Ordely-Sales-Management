import Link from 'next/link';
import type { ReactNode } from 'react';
import { Brand } from '@/components/brand';

/** Quem responde pela Ordely: aparece na política e nos termos. */
export const responsible = {
  name: 'Thiago Filipe de Souza Moraes Antunes',
  document: 'CPF 020.530.146-01',
  address: 'Rua Fênix, 277, apto 302, Arvoredo, Contagem, MG',
  email: 'ordelysales@gmail.com',
  city: 'Contagem, MG',
};

export const LEGAL_UPDATED_AT = '03/12/2026';

/**
 * Página pública de texto legal (política de privacidade e termos de uso), aberta sem conta,
 * para quem vai se cadastrar e para o Google, que exige os links para liberar a entrada com ele.
 */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-surface">
      <header className="ink-surface px-4 py-4">
        <div className="mx-auto flex max-w-[720px] items-center justify-between gap-4">
          <Link href="/entrar" aria-label="Ordely, ir para a entrada">
            <Brand />
          </Link>
          <nav aria-label="Documentos" className="flex gap-4 text-[13px] font-medium">
            <Link href="/privacidade" className="py-2 text-text-muted hover:text-text">
              Privacidade
            </Link>
            <Link href="/termos" className="py-2 text-text-muted hover:text-text">
              Termos
            </Link>
          </nav>
        </div>
      </header>
      <main id="conteudo" className="mx-auto max-w-[720px] px-4 py-10">
        <h1 className="text-[26px] font-semibold leading-tight tracking-tight">{title}</h1>
        <p className="mt-1 text-[13px] text-text-muted">Atualizado em {LEGAL_UPDATED_AT}</p>
        <div className="mt-8 flex flex-col gap-6 text-[15px] leading-relaxed">{children}</div>
      </main>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-[17px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function ContactEmail() {
  return (
    <a href={`mailto:${responsible.email}`} className="font-medium text-accent-text underline">
      {responsible.email}
    </a>
  );
}
