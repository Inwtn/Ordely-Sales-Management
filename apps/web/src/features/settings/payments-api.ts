import {
  type InfinitePayInput,
  type PaymentLinkInput,
  orderPaymentLinkSchema,
  paymentProvidersSchema,
  providerAuthorizationSchema,
} from '@ordely/contracts';
import type { PaymentProvider } from '@ordely/domain';
import { api } from '@/lib/api';

/** As contas de recebimento da loja e o link de cada pedido (ROADMAP E11). */
export const paymentsApi = {
  providers: () => api.get('/payment-providers', paymentProvidersSchema),
  connectInfinitePay: async (input: InfinitePayInput) =>
    paymentProvidersSchema.parse(await api.put('/payment-providers/infinitepay', input)),
  authorizeMercadoPago: async () =>
    providerAuthorizationSchema.parse(await api.post('/payment-providers/mercadopago/authorization')),
  setActive: async (provider: PaymentProvider) =>
    paymentProvidersSchema.parse(await api.put('/payment-providers/active', { provider })),
  disconnect: async (provider: PaymentProvider) =>
    paymentProvidersSchema.parse(await api.delete(`/payment-providers/${provider}`)),
  link: (orderId: string) => api.get(`/orders/${orderId}/payment-link`, orderPaymentLinkSchema),
  createLink: async (orderId: string, input: PaymentLinkInput) =>
    orderPaymentLinkSchema.parse(await api.post(`/orders/${orderId}/payment-link`, input)),
  revokeLink: (orderId: string) => api.delete(`/orders/${orderId}/payment-link`),
};

export const providerNames: Record<PaymentProvider, string> = {
  mercadopago: 'Mercado Pago',
  infinitepay: 'InfinitePay',
};
