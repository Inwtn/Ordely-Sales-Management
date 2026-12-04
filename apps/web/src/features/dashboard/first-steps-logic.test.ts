import { type Permission, type Role, can } from '@ordely/domain';
import { describe, expect, it } from 'vitest';
import { firstSteps, nextStep } from './first-steps-logic';

const as = (role: Role) => (permission: Permission) => can(role, permission);
const fresh = { storeReady: false, products: 0, members: 1 };

describe('primeiros passos de uma loja nova', () => {
  it('leva o dono da loja à configuração, aos produtos, ao pedido, às compras e à equipe', () => {
    const steps = firstSteps(fresh, as('owner'));
    expect(steps.map((step) => step.id)).toEqual([
      'store',
      'products',
      'order',
      'purchasing',
      'team',
    ]);
    expect(nextStep(steps)?.id).toBe('store');
  });

  it('marca o que já foi feito e aponta o próximo passo', () => {
    const steps = firstSteps({ storeReady: true, products: 3, members: 2 }, as('owner'));
    expect(steps.filter((step) => step.done).map((step) => step.id)).toEqual([
      'store',
      'products',
      'team',
    ]);
    expect(nextStep(steps)?.id).toBe('order');
  });

  it('mostra a cada perfil só os passos que ele pode dar', () => {
    expect(firstSteps(fresh, as('seller')).map((step) => step.id)).toEqual(['products', 'order']);
    expect(firstSteps(fresh, as('buyer')).map((step) => step.id)).toEqual([
      'products',
      'purchasing',
    ]);
  });
});
