'use client';

import { meSchema } from '@ordely/contracts';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const ME_KEY = ['me'] as const;

export function useMe() {
  return useQuery({
    queryKey: ME_KEY,
    queryFn: () => api.get('/me', meSchema),
    // 401 é uma resposta esperada: não adianta repetir.
    retry: false,
  });
}
