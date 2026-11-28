import { Search } from 'lucide-react';
import type { ComponentProps, ReactNode, TextareaHTMLAttributes } from 'react';

/** 16 px no mobile evita o zoom automático do iOS ao focar o campo. */
export const controlClass =
  'h-11 w-full min-w-0 rounded-sm border border-border-strong bg-surface px-3 text-[16px] text-text placeholder:text-text-muted hover:border-text-faint md:h-8 md:text-[14px]';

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

export function Input({ className = '', ...props }: ComponentProps<'input'>) {
  return <input className={`${controlClass} ${className}`} {...props} />;
}

export function SearchField({ label, ...props }: ComponentProps<'input'> & { label: string }) {
  return (
    <label className="relative flex items-center md:w-72">
      <Search size={16} aria-hidden className="absolute left-3 text-text-muted" />
      <Input
        type="search"
        aria-label={label}
        placeholder={`${label}…`}
        autoComplete="off"
        spellCheck={false}
        className="pl-9"
        {...props}
      />
    </label>
  );
}

export function Textarea({
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} className={`${controlClass} h-auto! py-2 ${className}`} {...props} />;
}
