import { Check, X } from 'lucide-react';

export type TileState = 'pending' | 'done' | 'unavailable' | 'draft';

const styles: Record<TileState, string> = {
  pending: 'bg-accent-subtle text-accent-text',
  done: 'text-success',
  unavailable: 'text-danger',
  draft: 'border border-dashed border-border-strong text-text-muted',
};

/** Quadro à esquerda de cada linha: fundo só quando há unidades a comprar. */
export function Tile({ state, count, label }: { state: TileState; count: number; label: string }) {
  return (
    <span
      role="img"
      aria-label={label}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md font-mono text-[16px] font-semibold ${styles[state]}`}
    >
      {state === 'done' ? (
        <Check size={20} strokeWidth={2.5} aria-hidden />
      ) : state === 'unavailable' ? (
        <X size={20} strokeWidth={2.5} aria-hidden />
      ) : (
        count
      )}
    </span>
  );
}
