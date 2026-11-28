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
    values: { name: organization.name, baseCurrency: organization.baseCurrency },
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
      className="flex flex-col gap-3 px-4 py-3 md:px-3"
      onSubmit={form.handleSubmit((values) => save.mutate(values))}
    >
      <OrganizationFields form={form} disabled={!canEdit} />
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
