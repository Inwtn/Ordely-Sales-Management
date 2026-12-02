import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { DiscoveryModule, DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { Permission } from '@ordely/domain';
import { AppModule } from '../../src/app.module.js';
import {
  API_KEY_AUTH,
  IS_PUBLIC,
  NO_TENANT,
  PERMISSIONS,
} from '../../src/modules/identity/access.js';
import { setTestEnv } from './app.js';

export interface Route {
  method: 'get' | 'post' | 'patch' | 'put' | 'delete';
  path: string;
  isPublic: boolean;
  noTenant: boolean;
  /** Autenticada por chave de API, no lugar de sessão. */
  apiKey: boolean;
  /** Vazio quando a rota não declara quem pode chamá-la. */
  permissions: Permission[];
}

/** Todas as rotas registradas, lidas dos metadados: uma rota nova entra sozinha na suíte. */
export async function discoverRoutes(): Promise<Route[]> {
  setTestEnv();
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule, DiscoveryModule],
  }).compile();
  const discovery = moduleRef.get(DiscoveryService);
  const scanner = new MetadataScanner();
  const reflector = new Reflector();
  const routes = discovery.getControllers().flatMap(({ instance, metatype }) => {
    if (!instance || !metatype) return [];
    const prototype = Object.getPrototypeOf(instance) as Record<string, () => unknown>;
    return scanner.getAllMethodNames(prototype).flatMap((name) => {
      const handler = prototype[name]!;
      const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod | undefined;
      if (method === undefined) return [];
      const parts = [
        Reflect.getMetadata(PATH_METADATA, metatype),
        Reflect.getMetadata(PATH_METADATA, handler),
      ];
      const path = parts
        .join('/')
        .replace(/\/+/g, '/')
        .replace(/^\/|\/$/g, '');
      const targets = [handler, metatype];
      return [
        {
          method: RequestMethod[method].toLowerCase() as Route['method'],
          path: `/api/v1/${path}`,
          isPublic: reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets) ?? false,
          noTenant: reflector.getAllAndOverride<boolean>(NO_TENANT, targets) ?? false,
          apiKey: reflector.getAllAndOverride<boolean>(API_KEY_AUTH, targets) ?? false,
          permissions: reflector.getAllAndOverride<Permission[]>(PERMISSIONS, targets) ?? [],
        },
      ];
    });
  });
  await moduleRef.close();
  return routes;
}

export const label = (route: Route) => `${route.method.toUpperCase()} ${route.path}`;
