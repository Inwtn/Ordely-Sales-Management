import type { OrderDto, OrganizationDto } from '@ordely/contracts';
import { formatPhone, formatShortDate } from '@/lib/format';
import { balanceOf, paymentMethodLabels } from './labels';

/**
 * O comprovante que vai para o papel ou para um PDF: o pedido, o que foi pago e o saldo. Não é
 * documento fiscal, e diz isso.
 */
export function Receipt({
  order,
  store,
  amount,
}: {
  order: OrderDto;
  store: OrganizationDto;
  amount: (minor: string | bigint) => string;
}) {
  return (
    <section aria-label="Comprovante" className="print-list hidden print:block">
      <h1>
        {store.name} · Pedido #{order.number}
      </h1>
      <p>
        {[store.contactPhone ? formatPhone(store.contactPhone) : null, store.address]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <p>
        Cliente: {order.customer.name} · {formatShortDate(new Date(order.createdAt))}
      </p>
      <table>
        <caption>Itens</caption>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id}>
              <td className="print-quantity">{item.quantity}</td>
              <td>{item.productName}</td>
              <td>{amount(item.unitPriceMinor)}</td>
              <td>{amount(item.subtotalMinor)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {order.discountMinor !== '0' ? <p>Desconto: {amount(order.discountMinor)}</p> : null}
      <p>Total: {amount(order.totalMinor)}</p>
      {order.payments.map((payment) => (
        <p key={payment.id}>
          {payment.refundOfPaymentId ? 'Estorno' : 'Pago'} em{' '}
          {formatShortDate(new Date(payment.paidAt))} ({paymentMethodLabels[payment.method]}):{' '}
          {amount(payment.amountMinor)}
        </p>
      ))}
      <p>Saldo: {amount(balanceOf(order))}</p>
      <p>Comprovante sem valor fiscal.</p>
    </section>
  );
}
