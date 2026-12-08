import type { ButtonHTMLAttributes } from 'react';
import { cx } from './cx';
import { Spinner } from './feedback';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  block?: boolean;
};

const VARIANTS = {
  primary: 'bg-brand text-brand-ink hover:bg-brand-hover shadow-[0_0_0_1px_rgba(52,211,153,0.4),0_8px_24px_-8px_rgba(16,185,129,0.6)]',
  secondary: 'bg-surface-3 text-fg hover:bg-surface-4 ring-1 ring-line',
  ghost: 'bg-transparent text-fg-muted hover:bg-surface-3 hover:text-fg',
  danger: 'bg-danger/90 text-white hover:bg-danger',
} as const;

const SIZES = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-base',
} as const;

export interface ButtonStyle {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  block?: boolean;
  className?: string;
}

/** Button styling for elements that must not be a <button>, such as a link that looks like one. */
export function buttonClasses({ variant = 'primary', size = 'md', block = false, className }: ButtonStyle = {}): string {
  return cx(
    'inline-flex select-none items-center justify-center gap-2 rounded-lg font-semibold transition-all duration-150',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:scale-[0.98]',
    'disabled:pointer-events-none disabled:opacity-50',
    VARIANTS[variant],
    SIZES[size],
    block && 'w-full',
    className,
  );
}

export function Button({ variant = 'primary', size = 'md', loading = false, block = false, className, children, disabled, ...props }: ButtonProps) {
  return (
    <button
      className={buttonClasses({ variant, size, block, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner className="size-4" /> : null}
      {children}
    </button>
  );
}
