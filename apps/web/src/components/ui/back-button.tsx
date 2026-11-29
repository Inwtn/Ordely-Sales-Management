import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { buttonClass } from './button';

export type Back =
  /** Rótulo do destino, lido como "Voltar para …". */
  { label: string } & ({ href: string } | { onClick: () => void });

/** O único botão de voltar do sistema: sempre à esquerda do título. */
export function BackButton(back: Back) {
  const name = `Voltar para ${back.label}`;
  const className = buttonClass('secondary', 'icon');
  const icon = <ArrowLeft size={18} aria-hidden />;
  return 'href' in back ? (
    <Link href={back.href} aria-label={name} title={name} className={className}>
      {icon}
    </Link>
  ) : (
    <button
      type="button"
      onClick={back.onClick}
      aria-label={name}
      title={name}
      className={className}
    >
      {icon}
    </button>
  );
}
