import {
  type CycleInput,
  type CycleProductUpdate,
  type MoveAllocationInput,
  type PurchaseBatchInput,
  type PurchaseInput,
  type PurchaseUpdate,
  type WriteOffInput,
  createdPurchasesSchema,
  createdSchema,
  cycleListSchema,
  cycleSchema,
  leftoverListSchema,
  proposalSchema,
} from '@ordely/contracts';
import { api } from '@/lib/api';

export const CYCLES_KEY = ['purchasing', 'cycles'] as const;
export const cycleKey = (id: string) => ['purchasing', 'cycle', id] as const;
export const PROPOSAL_KEY = ['purchasing', 'proposal'] as const;
export const LEFTOVERS_KEY = ['purchasing', 'leftovers'] as const;

const once = (key: string) => ({ 'Idempotency-Key': key });
const asCycle = async (request: Promise<unknown>) => cycleSchema.parse(await request);

export const purchasingApi = {
  cycles: () => api.get('/purchase-cycles', cycleListSchema),
  proposal: () => api.get('/purchase-cycles/proposal', proposalSchema),
  cycle: (id: string) => api.get(`/purchase-cycles/${id}`, cycleSchema),
  createCycle: (input: CycleInput) => asCycle(api.post('/purchase-cycles', input)),
  addOrders: (cycleId: string, orderIds: string[]) =>
    asCycle(api.post(`/purchase-cycles/${cycleId}/orders`, { orderIds })),
  updateProduct: (cycleId: string, productId: string, input: CycleProductUpdate) =>
    asCycle(api.patch(`/purchase-cycles/${cycleId}/products/${productId}`, input)),
  close: (cycleId: string) => asCycle(api.post(`/purchase-cycles/${cycleId}/close`)),
  /** Sem ciclo, é uma compra avulsa. */
  buy: async (cycleId: string | null, input: PurchaseInput, key: string) =>
    createdSchema.parse(
      await api.post(
        cycleId ? `/purchase-cycles/${cycleId}/purchases` : '/purchases',
        input,
        once(key),
      ),
    ),
  /** Várias compras da lista: todas gravadas, ou nenhuma. */
  buyMany: async (cycleId: string, input: PurchaseBatchInput, key: string) =>
    createdPurchasesSchema.parse(
      await api.post(`/purchase-cycles/${cycleId}/purchases/batch`, input, once(key)),
    ),
  updatePurchase: (id: string, input: PurchaseUpdate) => api.patch(`/purchases/${id}`, input),
  removePurchase: (id: string) => api.delete(`/purchases/${id}`),
  move: (input: MoveAllocationInput) => api.post('/allocations/move', input),
  leftovers: () => api.get('/leftovers', leftoverListSchema),
  allocateLeftovers: (productId: string) => api.post(`/leftovers/${productId}/allocate`),
  writeOff: (productId: string, input: WriteOffInput) =>
    api.post(`/leftovers/${productId}/write-off`, input),
};
