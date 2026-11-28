import { messages } from '@/messages/pt-BR';

/**
 * Símbolo da marca (docs/brand). A metade superior é branca: usar apenas sobre fundo escuro.
 */
export function BrandMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="14 7 108 108" aria-hidden className="shrink-0">
      <path
        d="M27 87 L34 42 Q36 30 48 25 L82 10 Q91 6 99 12 L112 24 Q117 29 113 37 L104 55 Q101 61 94 64 L59 78 Q54 80 51 86 L43 103 Q40 111 32 108 L22 103 Q17 100 19 92 Z"
        fill="#FFFFFF"
      />
      <path
        d="M48 77 L91 59 Q99 56 103 48 L112 31 Q119 37 115 47 L101 81 Q98 88 90 92 L49 111 Q40 115 34 108 L43 91 Q45 83 48 77 Z"
        fill="#FF854D"
      />
    </svg>
  );
}

export function Brand() {
  return (
    <span translate="no" className="flex items-center gap-2 text-[22px] tracking-[-0.044em]">
      <BrandMark size={30} />
      <span className="font-[750]">{messages.brand}</span>
    </span>
  );
}
