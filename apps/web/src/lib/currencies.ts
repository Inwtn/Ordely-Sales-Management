import { SUPPORTED_CURRENCIES } from '@ordely/domain';

const names = new Intl.DisplayNames('pt-BR', { type: 'currency' });

/** Moedas das listas suspensas: o código à vista e o nome na lista aberta. */
export const currencyOptions = SUPPORTED_CURRENCIES.map((code) => ({
  value: code,
  label: code,
  detail: names.of(code) ?? code,
}));
