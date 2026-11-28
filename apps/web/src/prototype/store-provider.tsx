'use client';

import {
  type Dispatch,
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
} from 'react';
import type { PrototypeState } from './model';
import { type Action, reducer } from './reducer';
import { buildSeed } from './seed';

interface PrototypeStore {
  state: PrototypeState;
  dispatch: Dispatch<Action>;
  notify: (message: string) => void;
}

const StoreContext = createContext<PrototypeStore | null>(null);
const TOAST_MS = 6000;

export function PrototypeProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, buildSeed);
  const [toast, setToast] = useState<{ message: string; key: number } | null>(null);
  const notify = useCallback(
    (message: string) => setToast((current) => ({ message, key: (current?.key ?? 0) + 1 })),
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const value = useMemo(() => ({ state, dispatch, notify }), [state, notify]);

  return (
    <StoreContext.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-36 z-30 flex justify-center md:bottom-4 md:left-auto"
      >
        {toast ? (
          <p className="max-w-md whitespace-pre-line rounded-md border border-border bg-surface px-4 py-3 shadow-[0_4px_16px_rgb(0_0_0/0.08)]">
            {toast.message}
          </p>
        ) : null}
      </div>
    </StoreContext.Provider>
  );
}

export function usePrototype(): PrototypeStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error('usePrototype must be used inside PrototypeProvider');
  return store;
}
