import type { WeekFiguresDto } from '@ordely/contracts';

const WIDTH = 620;
const BASE = 232;
const TOP = 20;
const LEFT = 52;
const BAR = 36;

const SERIES = [
  { key: 'salesMinor', label: 'Vendido', color: 'var(--chart-sold)' },
  { key: 'receivedMinor', label: 'Recebido', color: 'var(--chart-received)' },
] as const;

/** Topo "redondo" da escala, um pouco acima do maior valor. */
export function niceCeiling(value: number): number {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 1.5, 2, 3, 4, 5, 6, 8, 10].find((factor) => factor * power >= value)!;
  return step * power;
}

const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });

/** Barra com o topo arredondado, apoiada na linha de base. */
function barPath(x: number, height: number) {
  const radius = Math.min(4, height);
  const top = BASE - height;
  return `M${x} ${BASE}V${top + radius}q0-${radius} ${radius}-${radius}h${BAR - radius * 2}q${radius} 0 ${radius} ${radius}V${BASE}z`;
}

/**
 * Vendido e recebido por semana. Os valores exatos ficam numa tabela para leitores de tela e
 * aparecem ao passar o ponteiro; estorno maior que o recebido conta como zero no desenho.
 */
export function WeekChart({
  weeks,
  amount,
}: {
  weeks: WeekFiguresDto[];
  amount: (minor: string) => string;
}) {
  // Só o desenho usa número comum: os valores mostrados saem do texto em unidades mínimas.
  const value = (minor: string) => Math.max(0, Number(minor) / 100);
  const top = niceCeiling(
    Math.max(...weeks.flatMap((week) => SERIES.map((series) => value(week[series.key])))),
  );
  const y = (n: number) => BASE - (n / top) * (BASE - TOP);
  const slot = (WIDTH - LEFT) / weeks.length;
  const days = (week: WeekFiguresDto) => `${week.fromDay} a ${week.toDay}`;

  return (
    <figure>
      <figcaption className="mb-2 flex justify-end gap-4 text-[13px]">
        {SERIES.map((series) => (
          <span key={series.key} className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="h-2.5 w-2.5 rounded-[3px]"
              style={{ background: series.color }}
            />
            {series.label}
          </span>
        ))}
      </figcaption>
      <svg viewBox={`0 0 ${WIDTH} 260`} className="w-full" aria-hidden>
        {[0, 0.5, 1].map((part) => (
          <g key={part}>
            <path
              d={`M${LEFT} ${y(top * part)}H${WIDTH}`}
              stroke={part === 0 ? 'var(--border-strong)' : 'var(--border)'}
            />
            <text
              x={LEFT - 8}
              y={y(top * part) + 4}
              textAnchor="end"
              fontSize="13"
              fill="var(--text-muted)"
            >
              {compact.format(top * part)}
            </text>
          </g>
        ))}
        {weeks.map((week, index) => {
          const start = LEFT + index * slot + (slot - BAR * 2 - 4) / 2;
          return (
            <g key={week.fromDay}>
              {SERIES.map((series, position) => {
                const height = BASE - y(value(week[series.key]));
                return height > 0 ? (
                  <path
                    key={series.key}
                    d={barPath(start + position * (BAR + 4), height)}
                    fill={series.color}
                  >
                    <title>{`${series.label}, dias ${days(week)}: ${amount(week[series.key])}`}</title>
                  </path>
                ) : null;
              })}
              <text
                x={start + BAR + 2}
                y={252}
                textAnchor="middle"
                fontSize="13"
                fill="var(--text-muted)"
              >
                {days(week)}
              </text>
            </g>
          );
        })}
      </svg>
      <table className="sr-only">
        <caption>Vendido e recebido por semana</caption>
        <thead>
          <tr>
            <th scope="col">Dias</th>
            {SERIES.map((series) => (
              <th key={series.key} scope="col">
                {series.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week.fromDay}>
              <th scope="row">{days(week)}</th>
              {SERIES.map((series) => (
                <td key={series.key}>{amount(week[series.key])}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
