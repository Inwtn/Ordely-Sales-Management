/**
 * Quem pode o quê (PRODUCT §6.1). A API recusa e esconde com esta tabela; a interface usa a
 * mesma para não oferecer o que será recusado.
 */
export const ROLES = ['owner', 'manager', 'seller', 'buyer'] as const;
export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  /** Ver clientes, produtos, pedidos e pagamentos. */
  'sales.read',
  /** Registrar e mudar clientes, pedidos e pagamentos. */
  'sales.write',
  /** Entregar, liberar unidades e usar sobras de um pedido. */
  'delivery.write',
  /** Listas de compras, compras, sobras e despesas. */
  'purchasing',
  'cost.read',
  'profit.read',
  /** Totais do negócio: vendido, recebido, a receber e quem deve. */
  'finance.read',
  'products.create',
  /** Editar e inativar produtos e cuidar das categorias. */
  'products.manage',
  'team.manage',
  'store.manage',
  /** Dar ou tirar o perfil de Proprietário; assinatura e exclusão da organização. */
  'organization.own',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const GRANTS: Record<Role, readonly Permission[]> = {
  owner: PERMISSIONS,
  manager: PERMISSIONS.filter((permission) => permission !== 'organization.own'),
  seller: ['sales.read', 'sales.write', 'delivery.write', 'products.create'],
  buyer: ['sales.read', 'purchasing', 'cost.read', 'products.create'],
};

export const can = (role: Role, permission: Permission): boolean =>
  GRANTS[role].includes(permission);

/** Basta uma das permissões. */
export const canAny = (role: Role, permissions: readonly Permission[]): boolean =>
  permissions.some((permission) => can(role, permission));

/** Quem não é dono não mexe em donos, nem cria um. */
export const canAssignRole = (actor: Role, target: Role): boolean =>
  can(actor, 'team.manage') && (target !== 'owner' || can(actor, 'organization.own'));
