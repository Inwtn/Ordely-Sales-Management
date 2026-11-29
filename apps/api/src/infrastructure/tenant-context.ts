import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import type { Role } from '@ordely/domain';

export type { Role };

export interface Tenant {
  readonly organizationId: string;
  readonly userId: string;
  readonly role: Role;
}

interface RequestStore {
  tenant?: Tenant;
}

/** Organização da requisição atual, resolvida no servidor a partir da sessão. */
@Injectable()
export class TenantContext {
  private readonly storage = new AsyncLocalStorage<RequestStore>();

  run<T>(callback: () => T): T {
    return this.storage.run({}, callback);
  }

  set(tenant: Tenant): void {
    const store = this.storage.getStore();
    if (!store) throw new Error('Tenant context is not active for this request');
    store.tenant = tenant;
  }

  /** Falha quando não há organização: nenhuma consulta comercial roda sem ela. */
  require(): Tenant {
    const tenant = this.storage.getStore()?.tenant;
    if (!tenant) throw new Error('No tenant in context');
    return tenant;
  }
}
