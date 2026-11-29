import {
  type InvitationInput,
  type OrganizationInput,
  type RoleDto,
  invitationListSchema,
  memberListSchema,
  organizationSchema,
} from '@ordely/contracts';
import { api } from '@/lib/api';

export const roleLabels: Record<RoleDto, string> = { owner: 'Proprietário', member: 'Membro' };

export const settingsApi = {
  organization: () => api.get('/organizations/current', organizationSchema),
  updateOrganization: (input: OrganizationInput) => api.patch('/organizations/current', input),
  members: () => api.get('/members', memberListSchema),
  changeRole: (id: string, role: RoleDto) => api.patch(`/members/${id}`, { role }),
  removeMember: (id: string) => api.delete(`/members/${id}`),
  invitations: () => api.get('/invitations', invitationListSchema),
  invite: (input: InvitationInput) => api.post('/invitations', input),
  revokeInvitation: (id: string) => api.delete(`/invitations/${id}`),
};

export const roleOptions = (Object.entries(roleLabels) as [RoleDto, string][]).map(
  ([value, label]) => ({ value, label }),
);
