import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export type Back =
  /** Rótulo do destino, lido como "Voltar para …". */
  { label: string } & ({ href: string } | { onClick: () => void });

/** "o pedido #1" vira "Pedido #1": o nome do destino, como aparece na tela. */
function shown(label: string) {
  const name = label.replace(/^(o|a|os|as) /, '');
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * O único botão de voltar do sistema: a seta e o nome do destino num botão pequeno
 * (DESIGN §7). `iconOnly` deixa só a seta, para o cabeçalho do celular, ao lado do título.
 */
export function BackButton({ iconOnly = false, ...back }: Back & { iconOnly?: boolean }) {
  const name = `Voltar para ${back.label}`;
  const className = iconOnly
    ? '-ml-2.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-text hover:bg-surface-subtle'
    : 'inline-flex h-8 max-w-full items-center gap-1.5 rounded-md border border-border bg-surface-subtle pr-3 pl-2 text-[13px] font-medium text-text hover:border-border-strong hover:bg-surface';
  const content = iconOnly ? (
    <ArrowLeft size={22} aria-hidden />
  ) : (
    <>
      <ArrowLeft size={15} strokeWidth={2.25} aria-hidden className="shrink-0 text-text-muted" />
      <span className="truncate">{shown(back.label)}</span>
    </>
  );
  return 'href' in back ? (
    <Link href={back.href} aria-label={name} title={name} className={className}>
      {content}
    </Link>
  ) : (
    <button
      type="button"
      onClick={back.onClick}
      aria-label={name}
      title={name}
      className={className}
    >
      {content}
    </button>
  );
}
