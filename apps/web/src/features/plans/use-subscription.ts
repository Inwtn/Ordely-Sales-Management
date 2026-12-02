'use client';

import { useQuery } from '@tanstack/react-query';
import { SUBSCRIPTION_KEY, plansApi } from './api';

/** A assinatura da loja com o uso. A tela muda a cada troca de organização. */
export function useSubscription() {
  return useQuery({
    queryKey: SUBSCRIPTION_KEY,
    queryFn: plansApi.subscription,
    staleTime: 60_000,
  });
}
