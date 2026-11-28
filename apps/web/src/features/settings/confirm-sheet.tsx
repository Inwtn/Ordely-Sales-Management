'use client';

import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { FormError } from '@/features/auth/auth-shell';

export function ConfirmSheet({
  title,
  confirmLabel,
  pending,
  error,
  onConfirm,
  onClose,
  children,
}: {
  title: string;
  confirmLabel: string;
  pending: boolean;
  error?: string;
  onConfirm: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Sheet
      open
      title={title}
      onClose={onClose}
      footer={
        <div className="flex gap-2 *:flex-1">
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="destructive" disabled={pending} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <p className="text-text-muted">{children}</p>
      <FormError message={error} />
    </Sheet>
  );
}
