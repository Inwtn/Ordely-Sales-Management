'use client';

import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { type ReactNode, useRef } from 'react';
import { type Back, BackButton } from './back-button';
import { buttonClass } from './button';

/**
 * Folha inferior no mobile, painel lateral no desktop. O Radix cuida do foco e do Esc.
 * O cabeçalho tem um controle só: fechar ou, numa etapa interna, voltar.
 */
export function Sheet({
  open,
  title,
  description,
  back,
  onClose,
  footer,
  children,
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  back?: Back | undefined;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  // A folha abre por código, sem gatilho: o foco volta para onde estava.
  const opener = useRef<HTMLElement | null>(null);

  return (
    <Dialog.Root open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay fixed inset-0 z-40" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={() => {
            opener.current = document.activeElement as HTMLElement | null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            opener.current?.focus();
          }}
          className="sheet fixed inset-x-0 bottom-0 z-40 flex max-h-[92dvh] flex-col rounded-t-lg border border-border bg-surface text-text md:inset-y-3 md:left-auto md:right-3 md:max-h-none md:w-[460px] md:rounded-lg"
        >
          <header className="flex items-center gap-3 border-b border-border px-5 py-3.5">
            {back ? <BackButton {...back} iconOnly /> : null}
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-[17px] font-semibold leading-6">{title}</Dialog.Title>
              {description ? (
                <p className="truncate text-[13px] text-text-muted">{description}</p>
              ) : null}
            </div>
            {back ? null : (
              <Dialog.Close aria-label="Fechar" className={buttonClass('ghost', 'icon')}>
                <X size={20} aria-hidden />
              </Dialog.Close>
            )}
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer ? (
            <footer className="flex flex-wrap justify-end gap-2 border-t border-border px-5 pt-3.5 pb-[max(14px,env(safe-area-inset-bottom))] *:last:flex-1">
              {footer}
            </footer>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
