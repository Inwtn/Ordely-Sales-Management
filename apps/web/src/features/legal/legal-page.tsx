import type { ReactNode } from 'react';
import { PublicShell } from '@/features/public/public-shell';

export { ContactEmail, responsible } from '@/features/public/public-shell';

export const LEGAL_UPDATED_AT = '03/12/2026';

/**
 * Página pública de texto legal (política de privacidade e termos de uso), aberta sem conta,
 * para quem vai se cadastrar e para o Google, que exige os links para liberar a entrada com ele.
 */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <PublicShell>
      <h1 className="text-[26px] font-semibold leading-tight tracking-tight">{title}</h1>
      <p className="mt-1 text-[13px] text-text-muted">Atualizado em {LEGAL_UPDATED_AT}</p>
      <div className="mt-8 flex flex-col gap-6 text-[15px] leading-relaxed">{children}</div>
    </PublicShell>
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
