import type { Feature, SubscriptionStatus } from '@ordely/domain';

export const statusLabels: Record<SubscriptionStatus, string> = {
  pilot: 'Gratuito',
  trialing: 'Em teste',
  active: 'Em dia',
  past_due: 'Pagamento atrasado',
  canceled: 'Cancelada',
};

export const featureLabels: Record<Feature, string> = {
  finance: 'Financeiro, lucro e gráficos',
  paymentLink: 'Link de pagamento',
  accessProfiles: 'Perfis de acesso',
  siteOrders: 'Pedidos do site',
};
