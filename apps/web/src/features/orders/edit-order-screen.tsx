'use client';

import { useQuery } from '@tanstack/react-query';
import { ListSkeleton } from '@/components/ui/record-list';
import { QueryState } from '@/features/settings/section';
import { orderKey, ordersApi } from './api';
import { OrderForm } from './order-form';

export function EditOrderScreen({ id }: { id: string }) {
  const order = useQuery({
    queryKey: orderKey(id),
    queryFn: () => ordersApi.get(id),
    // A edição parte sempre da versão mais recente.
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  if (order.data && !order.isFetching) {
    return order.data.lifecycle === 'cancelled' ? (
      <p role="alert">Este pedido está cancelado e não pode ser editado.</p>
    ) : (
      <OrderForm order={order.data} />
    );
  }
  return order.error ? (
    <QueryState error={order.error} onRetry={() => order.refetch()} />
  ) : (
    <ListSkeleton />
  );
}
