'use client';

import {
  type Dispatch,
  type ReactNode,
  createContext,
  useContext,
  useMemo,
  useReducer,
} from 'react';
import { useToast } from '@/components/ui/toast';
import type { PrototypeState } from './model';
import { type Action, reducer } from './reducer';
import { buildSeed } from './seed';

interface PrototypeStore {
  state: PrototypeState;
  dispatch: Dispatch<Action>;
  notify: ReturnType<typeof useToast>;
}

const StoreContext = createContext<PrototypeStore | null>(null);

export function PrototypeProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, buildSeed);
  const notify = useToast();
  const value = useMemo(() => ({ state, dispatch, notify }), [state, notify]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function usePrototype(): PrototypeStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error('usePrototype must be used inside PrototypeProvider');
  return store;
}
