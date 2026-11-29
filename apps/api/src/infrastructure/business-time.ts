/**
 * As datas do negócio seguem o horário de Brasília (os vendedores estão no Brasil), que não
 * tem horário de verão.
 */
const OFFSET = '-03:00';

export const businessDay = (instant: Date): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(instant);

export const businessMonth = (instant: Date): string => businessDay(instant).slice(0, 7);

export function shiftMonth(month: string, by: number): string {
  const [year, index] = month.split('-').map(Number) as [number, number];
  const date = new Date(Date.UTC(year, index - 1 + by, 1));
  return date.toISOString().slice(0, 7);
}

/** Instantes que começam e terminam o mês no horário de Brasília. */
export function monthInstants(month: string): { gte: Date; lt: Date } {
  return {
    gte: new Date(`${month}-01T00:00:00${OFFSET}`),
    lt: new Date(`${shiftMonth(month, 1)}-01T00:00:00${OFFSET}`),
  };
}

/** O mês em quatro partes: três semanas cheias a partir do dia 1º e o restante. */
export function monthWeeks(month: string) {
  const [year, index] = month.split('-').map(Number) as [number, number];
  const last = new Date(Date.UTC(year, index, 0)).getUTCDate();
  const start = (day: number) =>
    new Date(`${month}-${String(day).padStart(2, '0')}T00:00:00${OFFSET}`);
  return [1, 8, 15, 22].map((fromDay) => {
    const toDay = fromDay === 22 ? last : fromDay + 6;
    return {
      fromDay,
      toDay,
      range: {
        gte: start(fromDay),
        lt: toDay === last ? monthInstants(month).lt : start(toDay + 1),
      },
    };
  });
}

/** O mesmo mês para colunas de data pura, que são gravadas à meia-noite UTC. */
export function monthDates(month: string): { gte: Date; lt: Date } {
  return {
    gte: new Date(`${month}-01T00:00:00Z`),
    lt: new Date(`${shiftMonth(month, 1)}-01T00:00:00Z`),
  };
}
