'use client';

import { X } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef } from 'react';

/** Folha inferior no mobile, painel lateral no desktop. `<dialog>` cuida do foco e do Esc. */
export function Sheet({
  open,
  title,
  onClose,
  footer,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className="sheet fixed inset-x-0 bottom-0 top-auto m-0 max-h-[90dvh] w-full max-w-none rounded-t-lg border border-border bg-surface p-0 text-text md:left-auto md:top-0 md:h-dvh md:max-h-none md:w-[420px] md:rounded-none"
    >
      {open ? (
        <div className="flex max-h-[90dvh] flex-col md:h-full md:max-h-none">
          <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
            <h2 id={titleId} className="pt-1 text-[16px] font-semibold leading-6">
              {title}
            </h2>
            <button
              type="button"
              aria-label="Fechar"
              onClick={onClose}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-text-muted hover:bg-surface-subtle"
            >
              <X size={20} aria-hidden />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
          {footer ? (
            <footer className="flex gap-2 border-t border-border px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] *:flex-1">
              {footer}
            </footer>
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}
