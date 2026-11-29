'use client';

import { PageHeader } from '@/components/page-header';
import { asCurrency } from '@/features/orders/labels';
import { RatesSection } from '@/features/results/rates-section';
import { useSession } from '@/features/session/session-gate';
import { messages } from '@/messages/pt-BR';
import { roleLabels } from './api';
import { InvitationsSection } from './invitations-section';
import { MembersSection } from './members-section';
import { OrganizationSection } from './organization-section';

export function SettingsScreen() {
  const { me, organization } = useSession();
  const owner = organization.role === 'owner';
  return (
    <>
      <PageHeader title={messages.nav.settings} description={roleLabels[organization.role]} />
      <div className="grid items-start gap-x-4 xl:grid-cols-2">
        <div className="min-w-0">
          <OrganizationSection key={organization.id} canEdit={owner} />
          {owner ? (
            <>
              <MembersSection currentUserId={me.user.id} />
              <InvitationsSection />
            </>
          ) : null}
        </div>
        <div className="min-w-0">
          <RatesSection
            key={organization.baseCurrency}
            base={asCurrency(organization.baseCurrency)}
          />
        </div>
      </div>
    </>
  );
}
