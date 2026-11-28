import Link from 'next/link';
import { PageHeader } from '@/components/page-header';

const tasks = [
  {
    title: 'Registrar um pedido no celular',
    detail:
      'Crie um pedido com um cliente novo e dois produtos novos. O tempo é medido do primeiro toque até a confirmação. Meta: menos de 30 segundos.',
    href: '/prototipo/pedidos/novo',
    action: 'Novo pedido',
  },
  {
    title: 'Fazer as compras do ciclo',
    detail:
      'São mais de 40 produtos. Ache o fone JBL Tune 520BT e registre a compra de 5 das 6 unidades. Confira quem recebeu e quem ficou pendente.',
    href: '/prototipo/compras',
    action: 'Lista de compras',
  },
  {
    title: 'Entregar e receber',
    detail:
      'Abra um pedido pronto para entrega, confirme a entrega, registre um pagamento e envie o resumo.',
    href: '/prototipo/pedidos',
    action: 'Pedidos',
  },
];

export default function PrototypeHome() {
  return (
    <div className="max-w-[640px]">
      <PageHeader title="Validação visual" />
      <p className="mb-6 text-text-muted">
        O objetivo é aprovar paleta, tipografia e densidade, nos temas claro e escuro, antes de
        construir as telas definitivas.
      </p>
      <Link
        href="/prototipo/direcoes"
        className="mb-6 block rounded-md border border-accent bg-accent-subtle px-4 py-3 font-medium text-accent"
      >
        Comparar as três novas direções visuais
      </Link>
      <ol className="divide-y divide-border border-y border-border">
        {tasks.map((task) => (
          <li key={task.href} className="py-4">
            <h2 className="mb-1 text-[16px] font-semibold">{task.title}</h2>
            <p className="mb-2 text-text-muted">{task.detail}</p>
            <Link href={task.href} className="inline-block py-1 font-medium text-accent">
              {task.action}
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
