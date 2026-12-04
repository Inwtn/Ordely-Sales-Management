'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { buttonClass } from '@/components/ui/button';
import { catalogApi } from '@/features/catalog/api';
import { useSession } from '@/features/session/session-gate';
import { settingsApi } from '@/features/settings/api';
import { firstSteps, nextStep } from './first-steps-logic';

/**
 * O painel de uma loja sem pedidos: os primeiros passos, numerados, em texto (DESIGN §7). O
 * próximo passo tem o botão principal; os outros, um link. Some quando chega o primeiro pedido.
 */
export function FirstSteps() {
  const { organization, can } = useSession();
  const products = useQuery({
    queryKey: ['products', 'first-steps'],
    queryFn: () => catalogApi.products({ status: 'all', search: '', limit: 1 }),
    enabled: can('products.create'),
  });
  const members = useQuery({
    queryKey: ['members'],
    queryFn: settingsApi.members,
    enabled: can('team.manage'),
  });
  const steps = firstSteps(
    {
      storeReady: Boolean(organization.logoVersion || organization.contactPhone),
      products: products.data?.total ?? 0,
      members: members.data?.length ?? 1,
    },
    can,
  );
  const next = nextStep(steps);

  return (
    <section aria-labelledby="primeiros-passos" className="max-w-[640px]">
      <h2 id="primeiros-passos" className="text-[14px] font-semibold">
        Primeiros passos
      </h2>
      <p className="mt-1 text-text-muted">
        O painel começa a falar quando houver pedidos. Até lá, este é o caminho.
      </p>
      <ol className="mt-5 divide-y divide-border border-y border-border">
        {steps.map((step, index) => {
          const current = step === next;
          return (
            <li key={step.id} className="flex items-start gap-4 py-4">
              <span
                aria-hidden
                className={`w-5 shrink-0 pt-px text-right font-mono text-[13px] ${
                  current ? 'font-semibold text-text' : 'text-text-muted'
                }`}
              >
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={step.done ? 'text-text-muted' : 'font-medium'}>
                  {step.title}
                  {step.done ? <span className="ml-2 text-[13px]">· feito</span> : null}
                </p>
                {step.done ? null : (
                  <p className="mt-0.5 text-[13px] text-text-muted">{step.detail}</p>
                )}
                {current ? (
                  <Link href={step.href} className={buttonClass('primary', 'md', 'mt-3')}>
                    {step.action}
                  </Link>
                ) : step.done ? null : (
                  <Link
                    href={step.href}
                    className="mt-1 inline-block py-1 text-[13px] font-medium text-accent-text"
                  >
                    {step.action}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
