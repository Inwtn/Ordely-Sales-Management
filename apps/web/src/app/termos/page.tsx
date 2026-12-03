import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactEmail, LegalPage, responsible } from '@/features/legal/legal-page';

export const metadata: Metadata = { title: 'Termos de uso' };

// Mesmo texto de docs/legal/TERMOS.md: mudar os dois juntos.
const terms: [string, string][] = [
  [
    'O serviço',
    'A Ordely organiza pedidos, compras, entregas e pagamentos de quem vende sob demanda. Não é sistema fiscal, contábil nem de estoque, não emite notas e não recebe dinheiro em nome de ninguém.',
  ],
  ['Conta', 'Você é responsável pelas pessoas que convida e por manter sua senha em sigilo.'],
  ['Seus dados', 'São seus. Você pode pedir a exportação ou a exclusão a qualquer momento.'],
  [
    'Dados de terceiros',
    'Ao cadastrar clientes, você garante que pode tratar esses dados e responde por isso perante eles.',
  ],
  [
    'Uso aceitável',
    'É proibido usar o serviço para fins ilícitos, tentar acessar dados de outras organizações ou sobrecarregar o sistema.',
  ],
  [
    'Valores exibidos',
    'Custos, lucros e conversões dependem do que você registra, inclusive as taxas de câmbio. Confira antes de decidir com base neles.',
  ],
  [
    'Disponibilidade',
    'O serviço está em fase de testes, sem garantia de funcionamento contínuo. Manutenções planejadas são avisadas antes.',
  ],
  [
    'Preço',
    'Gratuito durante o piloto. Qualquer cobrança será avisada com pelo menos 30 dias de antecedência, e você poderá encerrar a conta antes dela.',
  ],
  [
    'Encerramento',
    'Você pode encerrar quando quiser. Podemos suspender contas que violem estes termos, avisando o motivo.',
  ],
  [
    'Responsabilidade',
    'A Ordely não responde por lucros cessantes nem por decisões tomadas com base no sistema. A responsabilidade fica limitada ao valor pago pelo serviço nos 12 meses anteriores.',
  ],
  [
    'Foro',
    `Fica eleito o foro da comarca de ${responsible.city}, ressalvado o direito do consumidor de usar o do próprio domicílio.`,
  ],
];

export default function Page() {
  return (
    <LegalPage title="Termos de uso">
      <p>
        Estes termos valem entre você e {responsible.name}, {responsible.document}, responsável
        pela Ordely. Dúvidas: <ContactEmail />. Como tratamos os dados está na{' '}
        <Link href="/privacidade" className="font-medium text-accent-text underline">
          política de privacidade
        </Link>
        .
      </p>
      <ol className="flex list-decimal flex-col gap-3 pl-5">
        {terms.map(([title, text]) => (
          <li key={title}>
            <strong>{title}.</strong> {text}
          </li>
        ))}
      </ol>
    </LegalPage>
  );
}
