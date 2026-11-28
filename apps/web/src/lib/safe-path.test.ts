import { describe, expect, it } from 'vitest';
import { safePath } from './safe-path';

describe('safePath', () => {
  it('keeps paths of this site', () => {
    expect(safePath('/pedidos?filtro=ready')).toBe('/pedidos?filtro=ready');
  });

  it.each([null, '', 'pedidos', 'https://fora.test', '//fora.test', '/\\fora.test'])(
    'rejects %j',
    (value) => {
      expect(safePath(value)).toBe('/');
    },
  );
});
