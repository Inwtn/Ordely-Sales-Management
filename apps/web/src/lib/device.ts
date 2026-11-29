/** Nome curto de um aparelho a partir do que o navegador informa. */
export function deviceName(userAgent: string | null | undefined): string {
  if (!userAgent) return 'Aparelho desconhecido';
  const find = (names: [RegExp, string][]) => names.find(([test]) => test.test(userAgent))?.[1];
  // A ordem importa: o Edge também se apresenta como Chrome, e o Chrome como Safari.
  const browser = find([
    [/Edg\//, 'Edge'],
    [/OPR\//, 'Opera'],
    [/Firefox\//, 'Firefox'],
    [/Chrome\/|CriOS/, 'Chrome'],
    [/Safari\//, 'Safari'],
  ]);
  const system = find([
    [/iPhone/, 'iPhone'],
    [/iPad/, 'iPad'],
    [/Android/, 'Android'],
    [/Windows/, 'Windows'],
    [/Mac OS X/, 'Mac'],
    [/Linux/, 'Linux'],
  ]);
  if (!browser && !system) return 'Aparelho desconhecido';
  return [browser ?? 'Navegador', system].filter(Boolean).join(' no ');
}
