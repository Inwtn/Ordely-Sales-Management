/**
 * Telefone em E.164 quando dá para saber o país: número já com `+`, ou número brasileiro com
 * DDD. Nos demais casos ficam os dígitos como foram informados.
 */
export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return null;
  if (raw.trim().startsWith('+')) return `+${digits}`;
  if (digits.length === 10 || digits.length === 11) return `+55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55'))
    return `+${digits}`;
  return digits;
}
