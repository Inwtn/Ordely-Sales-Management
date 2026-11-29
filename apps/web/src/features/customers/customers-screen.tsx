'use client';

import type { CustomerDto } from '@ordely/contracts';
import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { SearchField } from '@/components/ui/field';
import { FilterTabs } from '@/components/ui/filter-tabs';
import { RecordList } from '@/components/ui/record-list';
import { PagedList, usePagedList } from '@/features/list/paged-list';
import { useFilters, useSearchShortcut } from '@/features/list/use-filters';
import { formatPhone } from '@/lib/format';
import { messages } from '@/messages/pt-BR';
import { type CustomerStatus, customersApi } from './api';
import { CustomerForm } from './customer-form';

const contactOf = (customer: CustomerDto) => {
  const number = customer.whatsapp ?? customer.phone;
  return number ? formatPhone(number) : '';
};

export function CustomersScreen() {
  const { params, set, search, setSearch, term } = useFilters();
  const searchRef = useSearchShortcut();
  const status: CustomerStatus = params.get('situacao') === 'arquivados' ? 'archived' : 'active';
  // `null` é um cadastro novo; `undefined`, folha fechada.
  const [editing, setEditing] = useState<CustomerDto | null>();

  const list = usePagedList(['customers', 'list', status, term], (offset) =>
    customersApi.list({ status, search: term, offset }),
  );
  const counts = useQuery({
    queryKey: ['customers', 'counts', term],
    queryFn: async () => {
      const [active, archived] = await Promise.all(
        (['active', 'archived'] as const).map((value) =>
          customersApi.list({ status: value, search: term, limit: 1 }),
        ),
      );
      return { active: active!.total, archived: archived!.total };
    },
  });

  const newCustomer = (
    <Button variant="primary" onClick={() => setEditing(null)}>
      <Plus size={16} aria-hidden /> Novo cliente
    </Button>
  );

  return (
    <>
      <PageHeader
        title={messages.nav.customers}
        description={
          counts.data
            ? `${counts.data.active} ${term ? 'encontrados' : 'clientes ativos'}`
            : undefined
        }
        actions={newCustomer}
      />
      <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <SearchField
          ref={searchRef}
          label="Buscar por nome ou telefone"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <FilterTabs
          label="Situação"
          value={status}
          onChange={(value) => set('situacao', value === 'archived' ? 'arquivados' : '')}
          options={[
            { value: 'active', label: 'Ativos', count: counts.data?.active ?? 0 },
            { value: 'archived', label: 'Arquivados', count: counts.data?.archived ?? 0 },
          ]}
        />
      </div>
      <PagedList
        list={list}
        empty={
          term ? (
            <>
              <p>Nenhum cliente encontrado para “{term}”.</p>
              <Button className="mt-3" onClick={() => setSearch('')}>
                Limpar busca
              </Button>
            </>
          ) : status === 'archived' ? (
            'Nenhum cliente arquivado.'
          ) : (
            'Cadastre o primeiro cliente: só o nome é obrigatório.'
          )
        }
      >
        {(items) => (
          <RecordList
            label={messages.nav.customers}
            rows={items}
            onOpen={setEditing}
            columns={[
              {
                header: 'Nome',
                cell: (customer) => (
                  <span className="flex items-center gap-3">
                    <Avatar name={customer.name} />
                    <span className="truncate">{customer.name}</span>
                  </span>
                ),
              },
              { header: 'Contato', cell: contactOf },
              { header: 'E-mail', cell: (customer) => customer.email },
            ]}
            summary={(customer) => ({
              title: customer.name,
              meta: contactOf(customer) || customer.email || 'Sem contato',
            })}
          />
        )}
      </PagedList>
      {editing === undefined ? null : (
        <CustomerForm
          key={editing?.id ?? 'new'}
          customer={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  );
}
