import { Search } from 'lucide-react';
import type { ComponentProps, ReactNode, TextareaHTMLAttributes } from 'react';

/** 16 px no mobile evita o zoom automático do iOS ao focar o campo. */
export const controlClass =
  'control h-11 w-full min-w-0 rounded-sm border border-border-strong bg-surface px-3.5 text-[16px] text-text placeholder:text-text-muted md:h-10 md:text-[14px]';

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
    <label className="flex min-w-0 flex-col gap-1.5">
      <FieldLabel>{label}</FieldLabel>
      {children}
      {hint ? <span className="text-xs text-text-muted">{hint}</span> : null}
    </label>
  );
}

export function FieldLabel({ children }: { children: ReactNode }) {
  return <span className="text-[13px] font-medium text-text">{children}</span>;
}

export function Input({ className = '', ...props }: ComponentProps<'input'>) {
  return <input className={`${controlClass} ${className}`} {...props} />;
}

export function SearchField({
  label,
  full = false,
  ...props
}: ComponentProps<'input'> & {
  label: string;
  /** Ocupa a largura da lista, em vez da largura fixa das barras de filtro. */
  full?: boolean;
}) {
  return (
    <label className={`relative flex min-w-0 items-center ${full ? 'w-full' : 'md:w-80'}`}>
      <Search
        size={16}
        aria-hidden
        className="pointer-events-none absolute left-4 text-text-muted"
      />
      <Input
        type="search"
        aria-label={label}
        placeholder={`${label}…`}
        autoComplete="off"
        spellCheck={false}
        className="pl-11"
        {...props}
      />
    </label>
  );
}

export function Textarea({
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} className={`${controlClass} h-auto! py-2.5 ${className}`} {...props} />;
}
