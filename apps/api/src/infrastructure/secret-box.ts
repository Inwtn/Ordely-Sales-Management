import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';

const IV_BYTES = 12;
const TAG_BYTES = 16;

/**
 * As chaves de cifragem dos dados guardados. A primeira de `DATA_ENCRYPTION_KEYS` cifra o que é
 * gravado agora; as outras só abrem o que foi gravado com elas, até a troca terminar
 * (`scripts/rotate-encryption-key.mjs`). Sem nenhuma, vale o segredo das sessões, como antes.
 */
export interface KeyRing {
  readonly current: { readonly id: string; readonly secret: string } | null;
  readonly keys: ReadonlyMap<string, string>;
  /** O segredo das sessões, que cifrava tudo antes das chaves com versão. */
  readonly legacy: string;
}

export interface EncryptionKey {
  readonly id: string;
  readonly secret: string;
}

export function keyRingOf(env: {
  AUTH_SECRET: string;
  DATA_ENCRYPTION_KEYS: readonly EncryptionKey[];
}): KeyRing {
  const [current] = env.DATA_ENCRYPTION_KEYS;
  return {
    current: current ?? null,
    keys: new Map(env.DATA_ENCRYPTION_KEYS.map((key) => [key.id, key.secret])),
    legacy: env.AUTH_SECRET,
  };
}

/** Chave própria para cada uso, derivada do segredo. */
const keyFor = (secret: string, purpose: string) =>
  Buffer.from(hkdfSync('sha256', secret, 'ordely', purpose, 32));

function encrypt(plain: string, secret: string, purpose: string, context: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', keyFor(secret, purpose), iv);
  cipher.setAAD(Buffer.from(context));
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
}

function decrypt(payload: string, secret: string, purpose: string, context: string): string {
  const bytes = Buffer.from(payload, 'base64');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    keyFor(secret, purpose),
    bytes.subarray(0, IV_BYTES),
    { authTagLength: TAG_BYTES },
  );
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  return Buffer.concat([
    decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)),
    decipher.final(),
  ]).toString('utf8');
}

/**
 * Guarda um segredo cifrado (AES-256-GCM) como `<id da chave>.<base64>`; sem chave com versão,
 * só o base64. O contexto, como o identificador da organização, é conferido na leitura: um valor
 * copiado para outro registro não abre.
 */
export function seal(plain: string, ring: KeyRing, purpose: string, context: string): string {
  if (!ring.current) return encrypt(plain, ring.legacy, purpose, context);
  return `${ring.current.id}.${encrypt(plain, ring.current.secret, purpose, context)}`;
}

/** Lança se o valor foi alterado, é de outro contexto ou a chave dele não está mais no anel. */
export function open(sealed: string, ring: KeyRing, purpose: string, context: string): string {
  // O base64 não tem ponto: com ponto, o começo é o id da chave.
  const dot = sealed.indexOf('.');
  if (dot < 0) return decrypt(sealed, ring.legacy, purpose, context);
  const secret = ring.keys.get(sealed.slice(0, dot));
  if (!secret) throw new Error('The key of this sealed value is not configured');
  return decrypt(sealed.slice(dot + 1), secret, purpose, context);
}

/** O valor ainda está numa chave antiga (ou no segredo das sessões) e pode ser cifrado de novo. */
export function needsResealing(sealed: string, ring: KeyRing): boolean {
  return ring.current !== null && !sealed.startsWith(`${ring.current.id}.`);
}

/**
 * Cada coluna cifrada: a tabela, a chave da linha, a coluna e o uso da chave. O contexto é sempre
 * a organização da linha.
 */
export const SEALED_COLUMNS = [
  {
    table: 'organization_email_senders',
    key: 'organization_id',
    column: 'secret',
    purpose: 'email-sender',
  },
  { table: 'payment_connections', key: 'id', column: 'secret', purpose: 'payment-provider' },
  { table: 'payment_links', key: 'id', column: 'token', purpose: 'payment-link' },
] as const;

interface Queryable {
  query(sql: string, values?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>;
}

/**
 * Cifra de novo, com a chave atual, tudo o que ainda está numa chave anterior. Cada valor é
 * aberto antes de ser trocado: uma chave errada para tudo sem gravar nada pela metade numa linha.
 * Pode rodar de novo sem efeito. Devolve quantos valores trocou em cada tabela.
 */
export async function resealAll(db: Queryable, ring: KeyRing): Promise<Record<string, number>> {
  if (!ring.current) throw new Error('Set DATA_ENCRYPTION_KEYS before resealing');
  const counts: Record<string, number> = {};
  for (const { table, key, column, purpose } of SEALED_COLUMNS) {
    const { rows } = await db.query(
      `SELECT ${key}::text AS id, organization_id::text AS context, ${column} AS sealed
       FROM ${table} WHERE ${column} IS NOT NULL`,
    );
    let changed = 0;
    for (const row of rows) {
      const sealed = String(row['sealed']);
      if (!needsResealing(sealed, ring)) continue;
      const context = String(row['context']);
      const plain = open(sealed, ring, purpose, context);
      await db.query(
        `UPDATE ${table} SET ${column} = $1 WHERE ${key}::text = $2 AND ${column} = $3`,
        [seal(plain, ring, purpose, context), row['id'], sealed],
      );
      changed += 1;
    }
    counts[table] = changed;
  }
  return counts;
}
