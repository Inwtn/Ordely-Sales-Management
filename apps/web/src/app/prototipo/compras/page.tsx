import { Suspense } from 'react';
import { PurchaseList } from '@/prototype/purchase-list';

export default function PurchasesPrototypePage() {
  return (
    <Suspense>
      <PurchaseList />
    </Suspense>
  );
}
