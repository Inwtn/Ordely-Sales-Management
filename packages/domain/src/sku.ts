export const SKU_PREFIX_PATTERN = /^[A-Za-z0-9]{1,6}$/;

export function formatSku(prefix: string, sequence: number): string {
  if (!SKU_PREFIX_PATTERN.test(prefix)) throw new RangeError(`Invalid SKU prefix: "${prefix}"`);
  if (!Number.isSafeInteger(sequence) || sequence < 1) {
    throw new RangeError('SKU sequence must be a positive integer');
  }
  return `${prefix}${String(sequence).padStart(2, '0')}`;
}
