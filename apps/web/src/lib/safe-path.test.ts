import { describe, expect, it } from 'vitest';
import { safePath, withReturn } from './safe-path';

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

describe('withReturn', () => {
  it('não põe destino quando ele é o painel', () => {
    expect(withReturn('/entrar', '/')).toBe('/entrar');
    expect(withReturn('/entrar', null)).toBe('/entrar');
    expect(withReturn('/entrar', '//fora.com')).toBe('/entrar');
  });

  it('mantém as barras legíveis e codifica só o que quebraria a query', () => {
    expect(withReturn('/entrar', '/pedidos/12')).toBe('/entrar?voltar=/pedidos/12');
    expect(withReturn('/criar-conta', '/a b&c')).toBe('/criar-conta?voltar=/a%20b%26c');
  });
});
