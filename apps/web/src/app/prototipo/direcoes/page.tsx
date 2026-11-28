import Link from 'next/link';
import { PageHeader } from '@/components/page-header';

const options = [
  {
    slug: 'operacional',
    title: 'A · Operacional',
    detail:
      'Denso e de alto contraste. Painel escuro, laranja só no que falta, uma barra por unidade pedida. Para quem passa o dia conferindo.',
  },
  {
    slug: 'balcao',
    title: 'B · Balcão',
    detail:
      'Quente e direto. Verde fundo com amarelo, um bloco por produto e botão grande de “Comprei”. Pensado para o celular durante a compra.',
  },
  {
    slug: 'editorial',
    title: 'C · Editorial',
    detail:
      'Tipografia com personalidade. Serifa, linhas finas, azul-cobalto e a situação do ciclo escrita em uma frase.',
  },
];

export default function DirectionsPage() {
  return (
    <div className="max-w-[640px]">
      <PageHeader title="Direções visuais" />
      <p className="mb-4 text-text-muted">
        A mesma lista de compras, com os mesmos dados, em três linguagens. Só o tema claro nesta
        rodada.
      </p>
      <ul className="divide-y divide-border border-y border-border">
        {options.map((option) => (
          <li key={option.slug}>
            <Link href={`/prototipo/direcoes/${option.slug}`} className="block py-4">
              <span className="block text-[16px] font-semibold text-accent">{option.title}</span>
              <span className="text-text-muted">{option.detail}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
