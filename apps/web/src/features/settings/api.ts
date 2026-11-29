import {
  type InvitationInput,
  type MemberUpdateInput,
  type OrganizationUpdate,
  invitationListSchema,
  memberListSchema,
  organizationSchema,
} from '@ordely/contracts';
import { api } from '@/lib/api';

export const settingsApi = {
  organization: () => api.get('/organizations/current', organizationSchema),
  updateOrganization: (changes: OrganizationUpdate) => api.patch('/organizations/current', changes),
  saveLogo: (image: Blob) => api.putFile('/organizations/current/logo', image),
  removeLogo: () => api.delete('/organizations/current/logo'),
  members: () => api.get('/members', memberListSchema),
  updateMember: (id: string, change: MemberUpdateInput) => api.patch(`/members/${id}`, change),
  invitations: () => api.get('/invitations', invitationListSchema),
  invite: (input: InvitationInput) => api.post('/invitations', input),
  revokeInvitation: (id: string) => api.delete(`/invitations/${id}`),
};
