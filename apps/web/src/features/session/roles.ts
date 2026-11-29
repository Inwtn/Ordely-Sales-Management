import type { RoleDto } from '@ordely/contracts';
import { ROLES } from '@ordely/domain';

export const roleLabels: Record<RoleDto, string> = {
  owner: 'Proprietário',
  manager: 'Gerente',
  seller: 'Vendedor',
  buyer: 'Comprador',
};

export const roleDescriptions: Record<RoleDto, string> = {
  owner: 'Tudo, incluindo outros proprietários e a assinatura.',
  manager: 'Vendas, compras, financeiro, equipe e dados da loja.',
  seller: 'Clientes, pedidos, pagamentos e entregas. Não vê custo nem lucro.',
  buyer: 'Listas de compras, compras e despesas. Vê custo e consulta pedidos.',
};

export const roleOptions = ROLES.map((value) => ({
  value,
  label: roleLabels[value],
  detail: roleDescriptions[value],
}));
