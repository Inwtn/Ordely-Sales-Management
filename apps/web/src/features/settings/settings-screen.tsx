'use client';

import { Summary } from '@/components/page-header';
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
      <Summary title={messages.nav.settings} aside={roleLabels[organization.role]} />
      <div className="max-w-[760px]">
        <OrganizationSection key={organization.id} canEdit={owner} />
        {owner ? (
          <>
            <MembersSection currentUserId={me.user.id} />
            <InvitationsSection />
          </>
        ) : null}
      </div>
    </>
  );
}
