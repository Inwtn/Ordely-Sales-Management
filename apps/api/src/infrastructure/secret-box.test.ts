import { describe, expect, it } from 'vitest';
import { open, seal } from './secret-box.js';

const secret = 'segredo-usado-somente-nos-testes-automatizados';

describe('secret box', () => {
  const sealed = seal('abcdefghijklmnop', secret, 'email', 'loja-1');

  it('opens what it sealed, with a different result each time', () => {
    expect(open(sealed, secret, 'email', 'loja-1')).toBe('abcdefghijklmnop');
    expect(sealed).not.toContain('abcdefghijklmnop');
    expect(seal('abcdefghijklmnop', secret, 'email', 'loja-1')).not.toBe(sealed);
  });

  it.each([
    ['another organization', secret, 'email', 'loja-2'],
    ['another purpose', secret, 'outro', 'loja-1'],
    ['another secret', `${secret}x`, 'email', 'loja-1'],
  ])('refuses %s', (_label, key, purpose, context) => {
    expect(() => open(sealed, key, purpose, context)).toThrow();
  });

  it('refuses a changed value', () => {
    const bytes = Buffer.from(sealed, 'base64');
    bytes[bytes.length - 1]! ^= 1;
    expect(() => open(bytes.toString('base64'), secret, 'email', 'loja-1')).toThrow();
  });
});
