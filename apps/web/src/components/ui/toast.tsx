'use client';

import { type ReactNode, createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface ToastAction {
  label: string;
  run: () => void;
}

type Notify = (message: string, action?: ToastAction) => void;

const ToastContext = createContext<Notify | null>(null);
const TOAST_MS = 8000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{
    message: string;
    action?: ToastAction;
    key: number;
  } | null>(null);
  const notify = useCallback<Notify>(
    (message, action) => setToast((current) => ({ message, action, key: (current?.key ?? 0) + 1 })),
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-36 z-50 flex justify-center md:bottom-5 md:left-28 md:right-auto"
      >
        {toast ? (
          <div className="ink-surface pointer-events-auto flex min-h-12 max-w-md items-center gap-3 rounded-full py-1.5 pl-5 pr-2 shadow-[0_8px_24px_rgb(0_0_0/0.28)]">
            <p className="py-1 text-[13px]">{toast.message}</p>
            {toast.action ? (
              <button
                type="button"
                className="h-11 shrink-0 rounded-full px-3 text-[13px] font-semibold text-accent-text hover:bg-surface md:h-9"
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
    </ToastContext.Provider>
  );
}

export function useToast(): Notify {
  const notify = useContext(ToastContext);
  if (!notify) throw new Error('useToast must be used inside ToastProvider');
  return notify;
}
