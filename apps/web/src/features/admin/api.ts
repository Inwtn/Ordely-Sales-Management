import {
  type AdminSubscriptionUpdate,
  adminSubscriptionListSchema,
  adminSubscriptionSchema,
} from '@ordely/contracts';
import { api } from '@/lib/api';

export const ADMIN_KEY = ['admin', 'subscriptions'] as const;

export const adminApi = {
  list: () => api.get('/admin/subscriptions', adminSubscriptionListSchema),
  update: async (organizationId: string, input: AdminSubscriptionUpdate) =>
    adminSubscriptionSchema.parse(await api.patch(`/admin/subscriptions/${organizationId}`, input)),
};
