import { BrandMark } from '@/components/brand';

/**
 * Os carregamentos da Ordely (DESIGN §8, Carregamento). Todos esperam um instante antes de
 * aparecer, para uma resposta rápida não piscar na tela.
 */

/** Uma barra cinza com brilho que passa: o lugar de um texto que ainda vai chegar. */
export function Shimmer({ className = '', width }: { className?: string; width?: string }) {
  return (
    <span
      aria-hidden
      className={`shimmer block rounded-sm ${className}`}
      style={width ? { width } : undefined}
    />
  );
}

/** A abertura do aplicativo: o símbolo se monta, peça por peça. */
export function AppLoader({ label = 'Carregando' }: { label?: string }) {
  return (
    <div
      role="status"
      className="loader-in flex min-h-dvh flex-col items-center justify-center gap-5 bg-surface px-4"
    >
      <BrandMark size={56} animated />
      <div className="flex flex-col items-center gap-2">
        <span className="loader-track" aria-hidden>
          <span />
        </span>
        <span className="text-[13px] text-text-muted">{label}</span>
      </div>
    </div>
  );
}

/** Uma seção que ainda carrega: três linhas no lugar do conteúdo. */
export function SectionSkeleton() {
  return (
    <div role="status" aria-label="Carregando" className="skeleton flex flex-col gap-3 py-3">
      <Shimmer className="h-3" width="72%" />
      <Shimmer className="h-3" width="54%" />
      <Shimmer className="h-3" width="63%" />
    </div>
  );
}

/** A ficha de um registro (pedido, cliente, produto, lista) enquanto carrega. */
export function PageSkeleton() {
  return (
    <div role="status" aria-label="Carregando" className="skeleton flex flex-col gap-6">
      <div className="flex flex-col gap-2.5">
        <Shimmer className="h-2.5" width="5rem" />
        <Shimmer className="h-7" width="min(16rem, 70%)" />
        <Shimmer className="h-3" width="9rem" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((tile) => (
          <div
            key={tile}
            className="flex flex-col gap-2.5 rounded-md border border-border bg-surface p-4"
          >
            <Shimmer className="h-2.5" width="45%" />
            <Shimmer className="h-5" width="70%" />
          </div>
        ))}
      </div>
      <div className="rounded-md border border-border bg-surface">
        <div className="border-b border-border p-4">
          <Shimmer className="h-3.5" width="6rem" />
        </div>
        {[68, 52, 74, 46].map((width) => (
          <div
            key={width}
            className="flex items-center justify-between gap-4 border-b border-border p-4 last:border-b-0"
          >
            <div className="flex flex-1 flex-col gap-2">
              <Shimmer className="h-3" width={`${width}%`} />
              <Shimmer className="h-2.5" width="30%" />
            </div>
            <Shimmer className="h-3" width="4.5rem" />
          </div>
        ))}
      </div>
    </div>
  );
}
