import { productInputSchema } from '@ordely/contracts';
import { describe, expect, it } from 'vitest';
import { inputOf, valuesOf } from './product-values';

describe('product form values', () => {
  it('sends only the name of a new product', () => {
    const input = productInputSchema.parse(inputOf({ ...valuesOf(null, 'BRL'), name: 'Fone' }));
    expect(input).toEqual({
      name: 'Fone',
      brand: null,
      description: null,
      categoryId: null,
      suggestedPriceMinor: null,
      estimatedCost: null,
    });
  });

  it('keeps money exact through the form', () => {
    const values = valuesOf(
      {
        id: '019a0000-0000-7000-8000-000000000000',
        number: 7,
        name: 'Notebook',
        sku: 'P07',
        brand: null,
        description: null,
        category: null,
        estimatedCost: { amountMinor: '999999999999999', currency: 'PYG' },
        suggestedPriceMinor: '459990',
        active: true,
        photoVersion: null,
      },
      'BRL',
    );
    expect(values.costCurrency).toBe('PYG');
    expect(inputOf(values)).not.toHaveProperty('sku');
    expect(inputOf(values)).toMatchObject({
      suggestedPriceMinor: '459990',
      estimatedCost: { amountMinor: '999999999999999', currency: 'PYG' },
    });
  });
});
