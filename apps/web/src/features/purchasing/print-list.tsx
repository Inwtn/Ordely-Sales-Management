import type { CycleDto } from '@ordely/contracts';
import { useSession } from '@/features/session/session-gate';
import { StoreLogo } from '@/features/session/store-logo';
import { formatShortDate } from '@/lib/format';
import { byCategory, waitingFor } from './list-logic';

/** A lista no papel: alto contraste, sem cor, com caixas para marcar (DESIGN §9). */
export function PrintList({ cycle }: { cycle: CycleDto }) {
  const rows = cycle.rows.filter((row) => row.missing > 0 && !row.unavailable);
  const { organization } = useSession();
  return (
    <section aria-hidden className="print-list hidden print:block">
      <div className="mb-3 flex items-center gap-3">
        <StoreLogo organization={organization} className="h-12 w-12" />
        <p>
          <strong>{organization.name}</strong>
          <br />
          {[organization.contactPhone, organization.address].filter(Boolean).join(' · ')}
        </p>
      </div>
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
