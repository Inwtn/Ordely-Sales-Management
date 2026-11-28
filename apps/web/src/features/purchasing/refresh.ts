'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { ORDERS_KEY } from '@/features/orders/api';

/** Uma compra muda a lista, as sobras e os pedidos: tudo é relido. */
export function useRefreshPurchasing() {
  const queryClient = useQueryClient();
  return useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['purchasing'] }),
        queryClient.invalidateQueries({ queryKey: ORDERS_KEY }),
      ]),
    [queryClient],
  );
}
