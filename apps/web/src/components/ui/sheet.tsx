'use client';

import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { type ReactNode, useRef } from 'react';

/** Folha inferior no mobile, painel lateral no desktop. O Radix cuida do foco e do Esc. */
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
  // A folha abre por código, sem gatilho: o foco volta para onde estava.
  const opener = useRef<HTMLElement | null>(null);

  return (
    <Dialog.Root open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={() => {
            opener.current = document.activeElement as HTMLElement | null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            opener.current?.focus();
          }}
          className="sheet fixed inset-x-0 bottom-0 z-40 flex max-h-[90dvh] flex-col rounded-t-lg border border-border bg-surface text-text md:left-auto md:top-0 md:h-dvh md:max-h-none md:w-[420px] md:rounded-none"
        >
          <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
            <Dialog.Title className="pt-1 text-[16px] font-semibold leading-6">
              {title}
            </Dialog.Title>
            <Dialog.Close
              aria-label="Fechar"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm text-text-muted hover:bg-surface-subtle"
            >
              <X size={20} aria-hidden />
            </Dialog.Close>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
          {footer ? (
            <footer className="flex gap-2 border-t border-border px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] *:flex-1">
              {footer}
            </footer>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
