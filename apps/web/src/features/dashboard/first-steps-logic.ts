import type { Permission } from '@ordely/domain';

export interface FirstStep {
  id: 'store' | 'products' | 'order' | 'purchasing' | 'team';
  title: string;
  detail: string;
  href: string;
  action: string;
  done: boolean;
}

export interface SetupFacts {
  /** A loja já tem logo ou telefone de contato. */
  storeReady: boolean;
  products: number;
  /** Pessoas na loja, contando quem a criou. */
  members: number;
}

/**
 * O caminho de uma loja nova até o primeiro pedido comprado (onboarding guiado, E14). Cada
 * passo aparece só para quem pode dá-lo; os feitos ficam marcados, sem sumir, para a pessoa ver
 * que avançou.
 */
export function firstSteps(facts: SetupFacts, can: (permission: Permission) => boolean) {
  const steps: FirstStep[] = [];
  if (can('store.manage')) {
    steps.push({
      id: 'store',
      title: 'Deixe a loja com a sua cara',
      detail: 'Logo, WhatsApp e a mensagem que vai no fim da proposta e do recibo.',
      href: '/configuracoes',
      action: 'Abrir as configurações',
      done: facts.storeReady,
    });
  }
  if (can('products.create')) {
    steps.push({
      id: 'products',
      title: 'Cadastre o que você vende',
      detail: 'Só o nome basta. O preço e a foto podem vir depois, e o código é criado sozinho.',
      href: '/produtos',
      action: 'Cadastrar produtos',
      done: facts.products > 0,
    });
  }
  if (can('sales.write')) {
    steps.push({
      id: 'order',
      title: 'Registre o primeiro pedido',
      detail: 'O cliente é criado ali mesmo, e o adiantamento entra junto, se houver.',
      href: '/pedidos/novo',
      action: 'Registrar pedido',
      done: false,
    });
  }
  if (can('purchasing')) {
    steps.push({
      id: 'purchasing',
      title: 'Monte a lista de compras',
      detail: 'Ela junta os pedidos e mostra quanto comprar de cada produto e para quem.',
      href: '/compras',
      action: 'Abrir compras',
      done: false,
    });
  }
  if (can('team.manage')) {
    steps.push({
      id: 'team',
      title: 'Chame quem trabalha com você',
      detail: 'Opcional. Cada pessoa vê só o que o perfil dela permite.',
      href: '/configuracoes/equipe',
      action: 'Convidar',
      done: facts.members > 1,
    });
  }
  return steps;
}

/** O próximo passo a dar: o primeiro ainda não feito. */
export const nextStep = (steps: FirstStep[]) => steps.find((step) => !step.done) ?? null;
