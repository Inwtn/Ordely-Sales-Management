'use client';

import type { ProductDto } from '@ordely/contracts';
import { type CurrencyCode, isCurrencyCode, money } from '@ordely/domain';
import { useQuery } from '@tanstack/react-query';
import { Plus, Tags } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { SearchField } from '@/components/ui/field';
import { FilterTabs } from '@/components/ui/filter-tabs';
import { RecordList } from '@/components/ui/record-list';
import { Select } from '@/components/ui/select';
import { PagedList, usePagedList } from '@/features/list/paged-list';
import { useFilters, useSearchShortcut } from '@/features/list/use-filters';
import { useSession } from '@/features/session/session-gate';
import { formatMoney } from '@/lib/format';
import { messages } from '@/messages/pt-BR';
import { CATEGORIES_KEY, catalogApi } from './api';
import { CategoriesSheet } from './categories-sheet';
import { ProductForm } from './product-form';

const amount = (amountMinor: string, currency: string) =>
  isCurrencyCode(currency) ? formatMoney(money(BigInt(amountMinor), currency)) : '';

interface Editing {
  product: ProductDto | null;
  template?: ProductDto;
}

export function ProductsScreen() {
  const { organization, can } = useSession();
  const creating = can('products.create');
  const managing = can('products.manage');
  const baseCurrency = organization.baseCurrency as CurrencyCode;
  const { params, set, search, setSearch, term } = useFilters();
  const searchRef = useSearchShortcut();
  const status = params.get('situacao') === 'inativos' ? 'inactive' : 'active';
  const categoryId = params.get('categoria') ?? '';
  const [editing, setEditing] = useState<Editing>();
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  const categories = useQuery({ queryKey: CATEGORIES_KEY, queryFn: catalogApi.categories });
  const list = usePagedList(['products', 'list', status, term, categoryId], (offset) =>
    catalogApi.products({ status, search: term, categoryId, offset }),
  );
  const counts = useQuery({
    queryKey: ['products', 'counts', term, categoryId],
    queryFn: async () => {
      const [active, inactive] = await Promise.all(
        (['active', 'inactive'] as const).map((value) =>
          catalogApi.products({ status: value, search: term, categoryId, limit: 1 }),
        ),
      );
      return { active: active!.total, inactive: inactive!.total };
    },
  });

  const price = (product: ProductDto) =>
    product.suggestedPriceMinor ? amount(product.suggestedPriceMinor, baseCurrency) : '';
  const cost = (product: ProductDto) =>
    product.estimatedCost
      ? `≈ ${amount(product.estimatedCost.amountMinor, product.estimatedCost.currency)}`
      : '';
  const filtered = Boolean(term || categoryId);

  return (
    <>
      <PageHeader
        title={messages.nav.products}
        description={
          counts.data
            ? `${counts.data.active} ${filtered ? 'encontrados' : 'produtos ativos'}`
            : undefined
        }
        actions={
          <>
            {managing ? (
              <Button aria-label="Gerenciar categorias" onClick={() => setCategoriesOpen(true)}>
                <Tags size={16} aria-hidden /> Categorias
              </Button>
            ) : null}
            {creating ? (
              <Button variant="primary" onClick={() => setEditing({ product: null })}>
                <Plus size={16} aria-hidden /> Novo produto
              </Button>
            ) : null}
          </>
        }
      />
      <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center">
        <SearchField
          ref={searchRef}
          label="Buscar por nome ou SKU"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Select
          label="Categoria"
          className="lg:w-56!"
          value={categoryId}
          options={[
            { value: '', label: 'Todas as categorias' },
            ...(categories.data ?? []).map(({ id, name }) => ({ value: id, label: name })),
          ]}
          onChange={(value) => set('categoria', value)}
        />
        <div className="min-w-0 lg:ml-auto">
          <FilterTabs
            label="Situação"
            value={status}
            onChange={(value) => set('situacao', value === 'inactive' ? 'inativos' : '')}
            options={[
              { value: 'active', label: 'Ativos', count: counts.data?.active ?? 0 },
              { value: 'inactive', label: 'Inativos', count: counts.data?.inactive ?? 0 },
            ]}
          />
        </div>
      </div>
      <PagedList
        list={list}
        empty={
          filtered ? (
            <>
              <p>Nenhum produto com esses filtros.</p>
              <Button
                className="mt-3"
                onClick={() => {
                  setSearch('');
                  set('categoria', '');
                }}
              >
                Limpar filtros
              </Button>
            </>
          ) : status === 'inactive' ? (
            'Nenhum produto inativo.'
          ) : (
            'Cadastre o primeiro produto: só o nome é obrigatório.'
          )
        }
      >
        {(items) => (
          <RecordList
            label={messages.nav.products}
            rows={items}
            onOpen={(product) => setEditing({ product })}
            columns={[
              { header: 'Produto', cell: (product) => product.name },
              {
                header: 'SKU',
                cell: (product) => <span className="font-mono">{product.sku}</span>,
              },
              { header: 'Categoria', cell: (product) => product.category?.name },
              ...(can('cost.read')
                ? [{ header: 'Custo estimado', cell: cost, numeric: true }]
                : []),
              { header: 'Preço sugerido', cell: price, numeric: true },
            ]}
            summary={(product) => ({
              title: product.name,
              value: price(product),
              meta: [product.sku, product.category?.name, cost(product)]
                .filter(Boolean)
                .join(' · '),
            })}
          />
        )}
      </PagedList>
      {editing ? (
        <ProductForm
          key={editing.product?.id ?? `new-${editing.template?.id ?? ''}`}
          product={editing.product}
          template={editing.template}
          baseCurrency={baseCurrency}
          onClose={() => setEditing(undefined)}
          onOpen={(product) => setEditing({ product })}
          onDuplicate={(template) => setEditing({ product: null, template })}
        />
      ) : null}
      {categoriesOpen ? <CategoriesSheet onClose={() => setCategoriesOpen(false)} /> : null}
    </>
  );
}
