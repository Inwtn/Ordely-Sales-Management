import { type OrganizationInput, currencySchema } from '@ordely/contracts';
import type { UseFormReturn } from 'react-hook-form';
import { Field, Input, controlClass } from '@/components/ui/field';
import { FormError } from '@/features/auth/auth-shell';

const currencyNames = new Intl.DisplayNames('pt-BR', { type: 'currency' });

export function OrganizationFields({
  form,
  disabled = false,
}: {
  form: UseFormReturn<OrganizationInput>;
  disabled?: boolean;
}) {
  const { errors } = form.formState;
  return (
    <>
      <Field label="Nome do negócio" hint={<FormError message={errors.name?.message} />}>
        <Input
          autoComplete="organization"
          disabled={disabled}
          aria-invalid={Boolean(errors.name)}
          {...form.register('name')}
        />
      </Field>
      <Field label="Moeda em que você vende" hint="Pedidos e resultados são nesta moeda.">
        <select className={controlClass} disabled={disabled} {...form.register('baseCurrency')}>
          {currencySchema.options.map((code) => (
            <option key={code} value={code}>
              {code} · {currencyNames.of(code)}
            </option>
          ))}
        </select>
      </Field>
    </>
  );
}
