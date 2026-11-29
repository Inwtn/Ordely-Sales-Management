'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  type OrganizationDto,
  type OrganizationInput,
  organizationInputSchema,
} from '@ordely/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { useToast } from '@/components/ui/toast';
import { FormError } from '@/features/auth/auth-shell';
import { ME_KEY } from '@/features/session/use-me';
import { settingsApi } from './api';
import { OrganizationFields } from './organization-fields';
import { QueryState, Section } from './section';

export function OrganizationSection({ canEdit }: { canEdit: boolean }) {
  const organization = useQuery({
    queryKey: ['organization'],
    queryFn: settingsApi.organization,
  });
  return (
    <Section title="Organização">
      {organization.data ? (
        <OrganizationForm organization={organization.data} canEdit={canEdit} />
      ) : (
        <QueryState error={organization.error} onRetry={() => organization.refetch()} />
      )}
    </Section>
  );
}

function OrganizationForm({
  organization,
  canEdit,
}: {
  organization: OrganizationDto;
  canEdit: boolean;
}) {
  const queryClient = useQueryClient();
  const notify = useToast();
  const form = useForm<OrganizationInput>({
    resolver: zodResolver(organizationInputSchema),
    values: {
      name: organization.name,
      baseCurrency: organization.baseCurrency,
      skuPrefix: organization.skuPrefix,
    },
  });
  const save = useMutation({
    mutationFn: settingsApi.updateOrganization,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['organization'] }),
        queryClient.invalidateQueries({ queryKey: ME_KEY }),
      ]);
      notify('Organização atualizada.');
    },
  });
  return (
    <form
      noValidate
      className="flex flex-col gap-4 px-4 pt-2 pb-4 md:px-5"
      onSubmit={form.handleSubmit((values) => save.mutate(values))}
    >
      <OrganizationFields form={form} disabled={!canEdit} />
      <Field
        label="Prefixo do SKU"
        hint={
          form.formState.errors.skuPrefix ? (
            <FormError message={form.formState.errors.skuPrefix.message} />
          ) : (
            'Vale para os produtos novos. Com “P”, os códigos são P01, P02…'
          )
        }
      >
        <Input
          autoComplete="off"
          spellCheck={false}
          maxLength={6}
          className="font-mono"
          disabled={!canEdit}
          {...form.register('skuPrefix')}
        />
      </Field>
      <FormError message={save.error?.message} />
      {canEdit ? (
        <Button
          type="submit"
          className="self-start"
          disabled={save.isPending || !form.formState.isDirty}
        >
          {save.isPending ? 'Salvando…' : 'Salvar alterações'}
        </Button>
      ) : (
        <p className="text-xs text-text-muted">Só um proprietário pode alterar estes dados.</p>
      )}
    </form>
  );
}
