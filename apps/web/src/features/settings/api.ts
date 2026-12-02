import {
  type InvitationInput,
  type MemberUpdateInput,
  type OrganizationUpdate,
  type ApiKeyInput,
  type EmailSenderInput,
  apiKeyListSchema,
  createdApiKeySchema,
  createdInvitationSchema,
  emailSenderSchema,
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
  invite: async (input: InvitationInput) =>
    createdInvitationSchema.parse(await api.post('/invitations', input)),
  emailSender: () => api.get('/organizations/current/email-sender', emailSenderSchema),
  connectEmail: async (input: EmailSenderInput) =>
    emailSenderSchema.parse(await api.put('/organizations/current/email-sender', input)),
  disconnectEmail: () => api.delete('/organizations/current/email-sender'),
  revokeInvitation: (id: string) => api.delete(`/invitations/${id}`),
  apiKeys: () => api.get('/api-keys', apiKeyListSchema),
  createApiKey: async (input: ApiKeyInput) =>
    createdApiKeySchema.parse(await api.post('/api-keys', input)),
  revokeApiKey: (id: string) => api.delete(`/api-keys/${id}`),
};
