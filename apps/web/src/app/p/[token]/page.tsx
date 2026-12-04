import type { Metadata } from 'next';
import { PaymentPage } from '@/features/pay/payment-page';

// O endereço leva um código de acesso: não vai para buscadores nem para outros sites.
export const metadata: Metadata = {
  title: 'Pagamento do pedido',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <PaymentPage token={token} />;
}
