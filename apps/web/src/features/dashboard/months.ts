const format = new Intl.DateTimeFormat('pt-BR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export const currentMonth = (now = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(now).slice(0, 7);

export function shiftMonth(month: string, by: number): string {
  const [year, index] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(year, index - 1 + by, 1)).toISOString().slice(0, 7);
}

/** "novembro de 2026" */
export const monthName = (month: string): string =>
  format.format(new Date(`${month}-15T12:00:00Z`));

const short = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' });

/** "nov", para o eixo dos gráficos. */
export const shortMonthName = (month: string): string =>
  short.format(new Date(`${month}-15T12:00:00Z`)).replace('.', '');

/** Os últimos meses para escolher, do atual para trás. */
export const recentMonths = (count: number, now = new Date()): string[] =>
  Array.from({ length: count }, (_, i) => shiftMonth(currentMonth(now), -i));
