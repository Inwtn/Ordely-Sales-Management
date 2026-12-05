'use client';

import { asCurrency } from '@/features/orders/labels';
import { RatesSection } from '@/features/results/rates-section';
import { useSession } from '@/features/session/session-gate';
import { AccountScreen } from './account-screen';
import { EmailSection } from './email-section';
import { IntegrationsSection } from './integrations-section';
import { Section } from './section';
import { OrganizationSection } from './organization-section';
import { PaymentsSection } from './payments-section';
import { PlanSection } from './plan-section';
import { SettingsHeader } from './settings-header';
import { LogoSection, StoreSections } from './store-sections';

/** Quem cuida da loja começa por ela; os demais, pela própria conta. */
export function SettingsScreen() {
  const { organization, can, hasFeature } = useSession();
  if (!can('store.manage')) return <AccountScreen />;
  return (
    <>
      <SettingsHeader />
      <div className="grid items-start gap-x-8 xl:grid-cols-2">
        <div className="min-w-0">
          <OrganizationSection key={organization.id} />
          <StoreSections key={`dados-${organization.id}`} />
        </div>
        <div className="min-w-0">
          <PlanSection />
          <LogoSection />
          {hasFeature('siteOrders') ? <IntegrationsSection /> : <SiteOrdersLocked />}
          {can('organization.own') ? <EmailSection /> : null}
          {can('organization.own') ? <PaymentsSection /> : null}
          <RatesSection
            key={organization.baseCurrency}
            base={asCurrency(organization.baseCurrency)}
          />
        </div>
      </div>
    </>
  );
}

/** O plano da loja não inclui os pedidos do site: a chave nem é oferecida. */
function SiteOrdersLocked() {
  return (
    <Section title="Pedidos do site">
      <p className="pb-3 text-[13px] text-text-muted">
        Receber na Ordely os pedidos feitos no site da loja é um recurso do plano Equipe.
      </p>
    </Section>
  );
}
