/**
 * Variação percentual entre dois valores em unidades mínimas, arredondada. `null` quando o
 * anterior é zero: não há base para comparar.
 */
export function change(current: string, previous: string): number | null {
  const before = BigInt(previous);
  if (before === 0n) return null;
  const size = before < 0n ? -before : before;
  // Só o percentual mostrado vira número comum.
  return Math.round(Number(((BigInt(current) - before) * 1000n) / size) / 10);
}
