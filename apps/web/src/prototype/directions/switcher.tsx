'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export const directions = [
  { slug: 'operacional', letter: 'A', name: 'Operacional' },
  { slug: 'balcao', letter: 'B', name: 'Balcão' },
  { slug: 'editorial', letter: 'C', name: 'Editorial' },
] as const;

export function DirectionSwitcher() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Direções visuais"
      className="flex items-center gap-1 overflow-x-auto bg-black px-3 py-1.5 font-sans text-xs text-white"
    >
      <Link href="/prototipo" className="mr-auto shrink-0 py-1 pr-3 text-white/70">
        ← Protótipo
      </Link>
      {directions.map((direction) => {
        const href = `/prototipo/direcoes/${direction.slug}`;
        const active = pathname === href;
        return (
          <Link
            key={direction.slug}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`shrink-0 rounded-sm px-2 py-1 ${active ? 'bg-white text-black' : 'text-white/80'}`}
          >
            {direction.letter} · {direction.name}
          </Link>
        );
      })}
    </nav>
  );
}
