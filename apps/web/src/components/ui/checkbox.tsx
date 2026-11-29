'use client';

import { Check } from 'lucide-react';
import { Checkbox as Primitive } from 'radix-ui';
import type { ReactNode } from 'react';

/** Linha inteira clicável: a caixa e o conteúdo que ela marca. */
export function CheckRow({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: () => void;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-sm px-2 py-2 hover:bg-surface-subtle">
      <Primitive.Root
        checked={checked}
        onCheckedChange={onChange}
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] border border-border-strong bg-surface data-[state=checked]:border-accent data-[state=checked]:bg-accent"
      >
        <Primitive.Indicator>
          <Check size={14} strokeWidth={3} aria-hidden className="text-on-accent" />
        </Primitive.Indicator>
      </Primitive.Root>
      <span className="flex min-w-0 flex-1 items-center gap-3">{children}</span>
    </label>
  );
}
