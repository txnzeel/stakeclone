import type { ButtonHTMLAttributes } from 'react';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary';
};

/** Placeholder shared button. Styling uses Tailwind classes from the consuming app. */
export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  const base = 'rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50';
  const styles =
    variant === 'primary'
      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
      : 'bg-zinc-800 text-zinc-100 hover:bg-zinc-700';
  return <button className={`${base} ${styles} ${className}`.trim()} {...props} />;
}
