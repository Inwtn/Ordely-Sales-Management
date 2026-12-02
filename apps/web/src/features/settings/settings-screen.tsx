'use client';

import { asCurrency } from '@/features/orders/labels';
import { RatesSection } from '@/features/results/rates-section';
import { useSession } from '@/features/session/session-gate';
import { AccountScreen } from './account-screen';
import { EmailSection } from './email-section';
import { IntegrationsSection } from './integrations-section';
import { OrganizationSection } from './organization-section';
import { SettingsHeader } from './settings-header';
import { LogoSection, StoreSections } from './store-sections';

/** Quem cuida da loja começa por ela; os demais, pela própria conta. */
export function SettingsScreen() {
  const { organization, can } = useSession();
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
          <LogoSection />
          <IntegrationsSection />
          {can('organization.own') ? <EmailSection /> : null}
          <RatesSection
            key={organization.baseCurrency}
            base={asCurrency(organization.baseCurrency)}
          />
        </div>
      </div>
    </>
  );
}
