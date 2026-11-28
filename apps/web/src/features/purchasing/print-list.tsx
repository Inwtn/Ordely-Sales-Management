import type { CycleDto } from '@ordely/contracts';
import { formatShortDate } from '@/lib/format';
import { byCategory, waitingFor } from './list-logic';

/** A lista no papel: alto contraste, sem cor, com caixas para marcar (DESIGN §9). */
export function PrintList({ cycle }: { cycle: CycleDto }) {
  const rows = cycle.rows.filter((row) => row.missing > 0 && !row.unavailable);
  return (
    <section aria-hidden className="print-list hidden print:block">
      <h1>
        {cycle.name} · {formatShortDate(new Date(`${cycle.startsOn}T12:00:00Z`))}
      </h1>
      {byCategory(rows).map(([category, group]) => (
        <table key={category}>
          <caption>{category}</caption>
          <tbody>
            {group.map((row) => (
              <tr key={row.productId}>
                <td className="print-box" />
                <td className="print-quantity">{row.missing}</td>
                <td>
                  <strong>{row.name}</strong> {row.sku}
                  <br />
                  {waitingFor(row)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
      {rows.length === 0 ? <p>Não falta comprar nada.</p> : null}
    </section>
  );
}
