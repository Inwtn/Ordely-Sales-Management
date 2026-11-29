import { describe, expect, it } from 'vitest';
import { PERMISSIONS, ROLES, can, canAny, canAssignRole } from './access.js';

describe('access', () => {
  it('follows the table of PRODUCT §6.1', () => {
    const table = Object.fromEntries(
      ROLES.map((role) => [role, PERMISSIONS.filter((permission) => !can(role, permission))]),
    );
    expect(table).toEqual({
      owner: [],
      manager: ['organization.own'],
      seller: [
        'purchasing',
        'cost.read',
        'profit.read',
        'finance.read',
        'products.manage',
        'team.manage',
        'store.manage',
        'organization.own',
      ],
      buyer: [
        'sales.write',
        'delivery.write',
        'profit.read',
        'finance.read',
        'products.manage',
        'team.manage',
        'store.manage',
        'organization.own',
      ],
    });
  });

  it('accepts any of several permissions', () => {
    expect(canAny('buyer', ['delivery.write', 'purchasing'])).toBe(true);
    expect(canAny('seller', ['purchasing', 'store.manage'])).toBe(false);
  });

  it('lets only an owner make another owner', () => {
    expect(canAssignRole('owner', 'owner')).toBe(true);
    expect(canAssignRole('manager', 'owner')).toBe(false);
    expect(canAssignRole('manager', 'manager')).toBe(true);
    expect(canAssignRole('seller', 'seller')).toBe(false);
  });
});
