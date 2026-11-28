import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'destructive';

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover font-medium',
  secondary: 'border border-border-strong bg-surface text-text hover:bg-surface-subtle',
  ghost: 'text-text-muted hover:bg-surface-subtle hover:text-text',
  destructive: 'bg-danger text-on-accent font-medium',
};

export function Button({
  variant = 'secondary',
  className = '',
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type={type}
      className={`inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-sm px-3 text-[15px] disabled:pointer-events-none disabled:opacity-40 md:h-8 md:text-[13px] ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
