import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CustomersScreen } from '@/features/customers/customers-screen';
import { messages } from '@/messages/pt-BR';

export const metadata: Metadata = { title: messages.nav.customers };

export default function Page() {
  return (
    <Suspense>
      <CustomersScreen />
    </Suspense>
  );
}
