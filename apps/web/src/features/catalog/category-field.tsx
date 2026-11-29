'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Combobox } from '@/components/ui/combobox';
import { FormError } from '@/features/auth/auth-shell';
import { CATEGORIES_KEY, catalogApi } from './api';

/** Escolhe ou cria a categoria sem sair do cadastro do produto. */
export function CategoryField({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const queryClient = useQueryClient();
  const categories = useQuery({ queryKey: CATEGORIES_KEY, queryFn: catalogApi.categories });
  const create = useMutation({
    mutationFn: catalogApi.createCategory,
    onSuccess: async (category) => {
      await queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY });
      onChange(category.id);
    },
  });
  const selected = categories.data?.find((category) => category.id === value)?.name;

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-text">Categoria</span>
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <Combobox
            label="Categoria"
            placeholder={create.isPending ? 'Criando…' : 'Buscar ou criar'}
            selected={selected}
            options={(categories.data ?? []).map(({ id, name }) => ({ id, label: name }))}
            onSelect={onChange}
            onCreate={(name) => create.mutate(name)}
          />
        </div>
        {value ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Tirar a categoria"
            onClick={() => onChange(null)}
          >
            <X size={16} aria-hidden />
          </Button>
        ) : null}
      </div>
      <FormError message={create.error?.message ?? categories.error?.message} />
    </div>
  );
}
