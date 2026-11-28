import type { InputHTMLAttributes, ReactNode } from 'react';

/** 16 px no mobile evita o zoom automático do iOS ao focar o campo. */
export const controlClass =
  'h-11 w-full min-w-0 rounded-sm border border-border bg-surface px-3 text-[16px] text-text placeholder:text-text-muted hover:border-border-strong md:h-8 md:text-[14px]';

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-medium text-text-muted">{label}</span>
      {children}
      {hint ? <span className="text-xs text-text-muted">{hint}</span> : null}
    </label>
  );
}

export function Input({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${controlClass} ${className}`} {...props} />;
}
