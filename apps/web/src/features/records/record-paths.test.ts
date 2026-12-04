import { describe, expect, it } from 'vitest';
import { isRecordId, isRecordNumber, recordPath } from './record-paths';

describe('record addresses', () => {
  it('builds the short address of each record', () => {
    expect(recordPath('order', 41)).toBe('/pedidos/41');
    expect(recordPath('order', 41, '/editar')).toBe('/pedidos/41/editar');
    expect(recordPath('customer', 7)).toBe('/clientes/7');
    expect(recordPath('product', 12)).toBe('/produtos/12');
    expect(recordPath('cycle', 3)).toBe('/compras/3');
  });

  it('tells a number from the id of old links', () => {
    expect(isRecordNumber('41')).toBe(true);
    expect(isRecordNumber('0')).toBe(false);
    expect(isRecordNumber('041')).toBe(false);
    expect(isRecordNumber('12345678901')).toBe(false);
    expect(isRecordNumber('abc')).toBe(false);
    expect(isRecordId('01a24147-c404-75a2-a11e-c8b1b4d3474e')).toBe(true);
    expect(isRecordId('41')).toBe(false);
  });
});
