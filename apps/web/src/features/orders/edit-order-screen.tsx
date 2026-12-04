'use client';

import { useQuery } from '@tanstack/react-query';
import { PageSkeleton } from '@/components/ui/loading';
import { QueryState } from '@/features/settings/section';
import { orderKey, ordersApi } from './api';
import { OrderForm } from './order-form';
import { RecordAddress, useCanonicalAddress } from '@/features/records/record-address';
import { recordPath } from '@/features/records/record-paths';

export function EditOrderScreen({ id }: { id: string }) {
  const order = useQuery({
    queryKey: orderKey(id),
    queryFn: () => ordersApi.get(id),
    // A edição parte sempre da versão mais recente.
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  useCanonicalAddress(order.data ? recordPath('order', order.data.number, '/editar') : null);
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
    <PageSkeleton />
  );
}

/** A ficha pelo endereço: o número na loja ou o id dos links antigos. */
export function EditOrderPage({ param }: { param: string }) {
  return (
    <RecordAddress kind="order" param={param}>
      {(id) => <EditOrderScreen key={id} id={id} />}
    </RecordAddress>
  );
}
