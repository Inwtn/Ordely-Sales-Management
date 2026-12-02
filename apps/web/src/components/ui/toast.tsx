'use client';

import { X } from 'lucide-react';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

export interface ToastAction {
  label: string;
  run: () => void;
}

/**
 * Uma confirmação curta, com "Desfazer" quando a reversão é segura, ou um erro. O erro fica
 * até ser fechado: some sozinho, ele não dá tempo de ler (WCAG 2.2.1).
 */
type Notify = (message: string, extra?: ToastAction | 'error') => void;

interface Toast {
  key: number;
  message: string;
  action?: ToastAction | undefined;
  error: boolean;
}

const ToastContext = createContext<Notify | null>(null);
const TOAST_MS = 8000;
/** Mais que isso empilhado deixa de ser aviso. */
const MAX_TOASTS = 3;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);
  const notify = useCallback<Notify>((message, extra) => {
    next.current += 1;
    const toast: Toast = {
      key: next.current,
      message,
      action: typeof extra === 'object' ? extra : undefined,
      error: extra === 'error',
    };
    setToasts((current) =>
      [...current.filter((item) => item.message !== message), toast].slice(-MAX_TOASTS),
    );
  }, []);
  const dismiss = useCallback(
    (key: number) => setToasts((current) => current.filter((item) => item.key !== key)),
    [],
  );

  const errors = toasts.filter((toast) => toast.error);
  const notes = toasts.filter((toast) => !toast.error);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-36 z-50 flex flex-col items-center gap-2 md:bottom-5 md:left-28 md:right-auto md:items-start">
        {/* As duas regiões existem antes do aviso, para o leitor de tela anunciar o que entra. */}
        <div role="alert" className="flex flex-col items-center gap-2 md:items-start">
          {errors.map((toast) => (
            <ToastItem key={toast.key} toast={toast} onDismiss={dismiss} />
          ))}
        </div>
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col items-center gap-2 md:items-start"
        >
          {notes.map((toast) => (
            <ToastItem key={toast.key} toast={toast} onDismiss={dismiss} />
          ))}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (key: number) => void }) {
  // Com o ponteiro em cima ou o foco dentro, o aviso espera (WCAG 2.2.1).
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (toast.error || held) return;
    const timer = setTimeout(() => onDismiss(toast.key), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast, held, onDismiss]);

  return (
    <div
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setHeld(false);
      }}
      className="ink-surface pointer-events-auto flex min-h-12 max-w-md items-center gap-3 rounded-sm py-1.5 pl-5 pr-1.5 shadow-[0_8px_24px_rgb(0_0_0/0.28)]"
    >
      <p className={`py-1 text-[13px] ${toast.error ? 'text-danger' : ''}`}>{toast.message}</p>
      {toast.action ? (
        <button
          type="button"
          className="h-11 shrink-0 rounded-sm px-3 text-[13px] font-semibold text-accent-text hover:bg-surface md:h-9"
          onClick={() => {
            toast.action?.run();
            onDismiss(toast.key);
          }}
        >
          {toast.action.label}
        </button>
      ) : null}
      {toast.error ? (
        <button
          type="button"
          aria-label="Fechar aviso"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm text-text-muted hover:bg-surface hover:text-text md:h-9 md:w-9"
          onClick={() => onDismiss(toast.key)}
        >
          <X size={16} aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

export function useToast(): Notify {
  const notify = useContext(ToastContext);
  if (!notify) throw new Error('useToast must be used inside ToastProvider');
  return notify;
}
