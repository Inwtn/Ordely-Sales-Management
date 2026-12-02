'use client';

import type { CustomerDto, ProductDto } from '@ordely/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Combobox } from '@/components/ui/combobox';
import { ProductPhoto } from '@/components/ui/product-photo';
import { FormError } from '@/features/auth/auth-shell';
import { catalogApi } from '@/features/catalog/api';
import { customersApi } from '@/features/customers/api';
import { useDebounced } from '@/features/list/use-filters';
import { formatPhone } from '@/lib/format';
import { amountIn } from './labels';

const OPTIONS = 6;
const DELAY_MS = 150;

function useSearchTerm() {
  const [query, setQuery] = useState('');
  const term = useDebounced(query.trim(), DELAY_MS);
  return { setQuery, term, typing: query.trim() !== term };
}

/** Busca o cliente no servidor ou cria um novo só com o nome. */
export function CustomerPicker({
  defaultOpen,
  onPick,
}: {
  defaultOpen: boolean;
  onPick: (customer: CustomerDto) => void;
}) {
  const queryClient = useQueryClient();
  const { setQuery, term, typing } = useSearchTerm();
  const found = useQuery({
    queryKey: ['customers', 'pick', term],
    // Sem busca, quem comprou há pouco vem primeiro: o cliente de agora costuma ser o de ontem.
    queryFn: () =>
      customersApi.list({ status: 'active', search: term, limit: OPTIONS, sort: 'recent' }),
  });
  const create = useMutation({
    mutationFn: (name: string) => customersApi.create({ name }),
    onSuccess: async (customer) => {
      onPick(customer);
      await queryClient.invalidateQueries({ queryKey: ['customers'] });
    },
  });

  return (
    <>
      <Combobox
        label="Cliente"
        placeholder={create.isPending ? 'Criando…' : 'Buscar ou criar cliente'}
        defaultOpen={defaultOpen}
        searching={typing || found.isFetching}
        onSearch={setQuery}
        options={(found.data?.items ?? []).map((customer) => {
          const phone = customer.whatsapp ?? customer.phone;
          return {
            id: customer.id,
            label: customer.name,
            ...(phone ? { detail: formatPhone(phone) } : {}),
          };
        })}
        onSelect={(id) => {
          const customer = found.data?.items.find((item) => item.id === id);
          if (customer) onPick(customer);
        }}
        onCreate={(name) => create.mutate(name)}
      />
      <FormError message={create.error?.message ?? found.error?.message} />
    </>
  );
}

/** Busca o produto ativo por nome ou SKU, ou cria um novo só com o nome. */
export function ProductPicker({
  currency,
  onPick,
  inOrder,
  leftovers,
}: {
  currency: string;
  onPick: (product: ProductDto) => void;
  /** Quantas unidades de cada produto já estão no pedido. */
  inOrder?: ReadonlyMap<string, number>;
  /** Sobras por produto; só quem cuida de compras as vê. */
  leftovers?: ReadonlyMap<string, number>;
}) {
  const queryClient = useQueryClient();
  const { setQuery, term, typing } = useSearchTerm();
  const found = useQuery({
    queryKey: ['products', 'pick', term],
    queryFn: () => catalogApi.products({ status: 'active', search: term, limit: OPTIONS }),
  });
  const create = useMutation({
    mutationFn: (name: string) => catalogApi.createProduct({ name }),
    onSuccess: async (product) => {
      onPick(product);
      await queryClient.invalidateQueries({ queryKey: ['products'] });
    },
  });
  const amount = amountIn(currency);

  return (
    <>
      <Combobox
        label="Adicionar produto"
        placeholder={create.isPending ? 'Criando…' : 'Adicionar produto'}
        searching={typing || found.isFetching}
        onSearch={setQuery}
        // A lista continua aberta: quatro produtos não são quatro vezes abrir, buscar e escolher.
        keepOpen
        options={(found.data?.items ?? []).map((product) => {
          const added = inOrder?.get(product.id);
          const spare = leftovers?.get(product.id);
          return {
            id: product.id,
            label: product.name,
            lead: (
              <ProductPhoto
                size="sm"
                product={{
                  productId: product.id,
                  name: product.name,
                  photoVersion: product.photoVersion,
                }}
              />
            ),
            detail: [
              added ? `${added} no pedido` : null,
              spare ? `${spare} em sobra` : null,
              product.suggestedPriceMinor ? amount(product.suggestedPriceMinor) : product.sku,
            ]
              .filter(Boolean)
              .join(' · '),
          };
        })}
        onSelect={(id) => {
          const product = found.data?.items.find((item) => item.id === id);
          if (product) onPick(product);
        }}
        onCreate={(name) => create.mutate(name)}
      />
      <FormError message={create.error?.message ?? found.error?.message} />
    </>
  );
}
