import type { AcquisitionState, FinancialStatus, FulfillmentStatus } from '@ordely/domain';

type Tone = 'faint' | 'outline' | 'warning' | 'half' | 'ready' | 'success' | 'danger';

const dots: Record<Tone, string> = {
  faint: 'bg-text-faint',
  outline: 'border border-text-faint',
  warning: 'bg-warning',
  half: 'border border-warning bg-[linear-gradient(90deg,var(--warning)_50%,transparent_50%)]',
  ready: 'border-[1.5px] border-success',
  success: 'bg-success',
  danger: 'bg-danger',
};

const fulfillment: Record<FulfillmentStatus, [string, Tone]> = {
  draft: ['Rascunho', 'outline'],
  awaiting_purchase: ['Aguardando compra', 'warning'],
  partially_fulfilled: ['Parcialmente atendido', 'half'],
  ready_for_delivery: ['Pronto para entrega', 'ready'],
  delivered: ['Entregue', 'success'],
  cancelled: ['Cancelado', 'faint'],
};

const financial: Record<FinancialStatus, [string, Tone]> = {
  pending: ['Pendente', 'faint'],
  partially_paid: ['Parcialmente pago', 'warning'],
  paid: ['Pago', 'success'],
  refunded: ['Estornado', 'faint'],
};

const acquisition: Record<AcquisitionState, [string, Tone]> = {
  not_bought: ['Não comprado', 'faint'],
  partially_bought: ['Parcial', 'half'],
  bought: ['Comprado', 'success'],
  unavailable: ['Indisponível', 'danger'],
};

function Indicator({ label, tone }: { label: string; tone: Tone }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap align-middle text-xs text-text-muted">
      <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${dots[tone]}`} />
      {label}
    </span>
  );
}

export function FulfillmentIndicator({ status }: { status: FulfillmentStatus }) {
  const [label, tone] = fulfillment[status];
  return <Indicator label={label} tone={tone} />;
}

export function FinancialIndicator({ status }: { status: FinancialStatus }) {
  const [label, tone] = financial[status];
  return <Indicator label={label} tone={tone} />;
}

export function AcquisitionIndicator({ state }: { state: AcquisitionState }) {
  const [label, tone] = acquisition[state];
  return <Indicator label={label} tone={tone} />;
}
