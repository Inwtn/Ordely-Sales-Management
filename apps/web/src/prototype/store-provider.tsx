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
  notify: (message: string, action?: ToastAction) => void;
}

export interface ToastAction {
  label: string;
  run: () => void;
}

const StoreContext = createContext<PrototypeStore | null>(null);
const TOAST_MS = 8000;

export function PrototypeProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, buildSeed);
  const [toast, setToast] = useState<{
    message: string;
    action?: ToastAction;
    key: number;
  } | null>(null);
  const notify = useCallback(
    (message: string, action?: ToastAction) =>
      setToast((current) => ({ message, action, key: (current?.key ?? 0) + 1 })),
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
          <div className="ink-surface pointer-events-auto flex max-w-md items-center gap-3 rounded-md py-2 pl-4 pr-2 shadow-[0_4px_16px_rgb(0_0_0/0.24)]">
            <p className="py-1 text-[13px]">{toast.message}</p>
            {toast.action ? (
              <button
                type="button"
                className="h-11 shrink-0 rounded-sm px-3 text-[13px] font-semibold text-accent-text hover:bg-surface md:h-8"
                onClick={() => {
                  toast.action?.run();
                  setToast(null);
                }}
              >
                {toast.action.label}
              </button>
            ) : null}
          </div>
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
