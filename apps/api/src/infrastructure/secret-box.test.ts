import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.js';
import { type KeyRing, keyRingOf, needsResealing, open, resealAll, seal } from './secret-box.js';

const AUTH_SECRET = 'segredo-usado-somente-nos-testes-automatizados';
const K1 = 'primeira-chave-de-dados-somente-para-testes';
const K2 = 'segunda-chave-de-dados-somente-para-os-testes';

const ring = (...keys: [string, string][]): KeyRing =>
  keyRingOf({ AUTH_SECRET, DATA_ENCRYPTION_KEYS: keys.map(([id, secret]) => ({ id, secret })) });

describe('secret box', () => {
  const current = ring(['k1', K1]);
  const sealed = seal('abcdefghijklmnop', current, 'email', 'loja-1');

  it('opens what it sealed, with a different result each time, tagged with the key', () => {
    expect(sealed.startsWith('k1.')).toBe(true);
    expect(open(sealed, current, 'email', 'loja-1')).toBe('abcdefghijklmnop');
    expect(sealed).not.toContain('abcdefghijklmnop');
    expect(seal('abcdefghijklmnop', current, 'email', 'loja-1')).not.toBe(sealed);
  });

  it.each([
    ['another organization', current, 'email', 'loja-2'],
    ['another purpose', current, 'outro', 'loja-1'],
    ['another secret under the same id', ring(['k1', `${K1}x`]), 'email', 'loja-1'],
    ['a ring without its key', ring(['k2', K2]), 'email', 'loja-1'],
  ])('refuses %s', (_label, keys, purpose, context) => {
    expect(() => open(sealed, keys, purpose, context)).toThrow();
  });

  it('refuses a changed value', () => {
    const [id, payload] = sealed.split('.') as [string, string];
    const bytes = Buffer.from(payload, 'base64');
    bytes[bytes.length - 1]! ^= 1;
    expect(() => open(`${id}.${bytes.toString('base64')}`, current, 'email', 'loja-1')).toThrow();
  });

  it('still opens what the session secret sealed before the versioned keys', () => {
    const legacy = seal('antigo', ring(), 'email', 'loja-1');
    expect(legacy).not.toContain('.');
    expect(open(legacy, current, 'email', 'loja-1')).toBe('antigo');
    expect(needsResealing(legacy, current)).toBe(true);
    expect(needsResealing(legacy, ring())).toBe(false);
  });

  it('rotates: the new key seals, the old one still opens until everything is resealed', async () => {
    const rotated = ring(['k2', K2], ['k1', K1]);
    expect(open(sealed, rotated, 'email', 'loja-1')).toBe('abcdefghijklmnop');
    expect(needsResealing(sealed, rotated)).toBe(true);

    const rows = new Map<string, { context: string; sealed: string }>([
      ['a', { context: 'loja-1', sealed }],
      ['b', { context: 'loja-2', sealed: seal('outro', ring(), 'email-sender', 'loja-2') }],
    ]);
    const db = {
      async query(sql: string, values: unknown[] = []) {
        if (sql.startsWith('SELECT')) {
          // Só a primeira tabela tem linhas; as outras voltam vazias.
          if (!sql.includes('organization_email_senders')) return { rows: [] };
          return {
            rows: [...rows].map(([id, row]) => ({ id, context: row.context, sealed: row.sealed })),
          };
        }
        const [next, id, previous] = values as [string, string, string];
        const row = rows.get(id)!;
        if (row.sealed === previous) row.sealed = next;
        return { rows: [] };
      },
    };
    rows.get('a')!.sealed = seal('abcdefghijklmnop', current, 'email-sender', 'loja-1');
    expect(await resealAll(db, rotated)).toEqual({
      organization_email_senders: 2,
      payment_connections: 0,
      payment_links: 0,
    });
    const onlyNew = ring(['k2', K2]);
    expect(open(rows.get('a')!.sealed, onlyNew, 'email-sender', 'loja-1')).toBe('abcdefghijklmnop');
    expect(open(rows.get('b')!.sealed, onlyNew, 'email-sender', 'loja-2')).toBe('outro');
    // Rodar de novo não troca nada.
    expect((await resealAll(db, rotated)).organization_email_senders).toBe(0);
    await expect(resealAll(db, ring())).rejects.toThrow();
  });
});

describe('DATA_ENCRYPTION_KEYS', () => {
  const base = { DATABASE_URL: 'postgres://x', AUTH_SECRET };

  it('reads id:secret pairs, the first one being the current key', () => {
    expect(
      loadEnv({ ...base, DATA_ENCRYPTION_KEYS: ` k2:${K2} , k1:${K1}` }).DATA_ENCRYPTION_KEYS,
    ).toEqual([
      { id: 'k2', secret: K2 },
      { id: 'k1', secret: K1 },
    ]);
    expect(loadEnv(base).DATA_ENCRYPTION_KEYS).toEqual([]);
  });

  it.each([`k1:curta`, `k1:${K1},k1:${K2}`, `:${K1}`, `k 1:${K1}`, K1])('refuses %s', (value) => {
    expect(() => loadEnv({ ...base, DATA_ENCRYPTION_KEYS: value })).toThrow(/DATA_ENCRYPTION_KEYS/);
  });
});
