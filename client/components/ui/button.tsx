import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/theme';
import { Spinner } from './spinner';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const VARIANT_CLASSES: Record<NonNullable<ButtonProps['variant']>, string> = {
  // #4F46E5 with #FFFFFF text = 6.29:1 contrast (WCAG AA/AAA)
  primary:
    'bg-[#4F46E5] text-white hover:bg-[#4338CA] active:bg-[#3730A3] border border-transparent',
  // #A3E635 lime with #0B0D12 ink = 13.4:1 contrast
  accent:
    'bg-[#A3E635] text-[#0B0D12] hover:bg-[#BEF264] active:bg-[#84CC16] border border-transparent font-semibold',
  secondary:
    'bg-[#151922] text-[#E6E8EE] hover:bg-[#1C2230] border border-[#262E3F]',
  outline:
    'bg-transparent text-[#E6E8EE] hover:bg-[#151922] border border-[#262E3F]',
  ghost:
    'bg-transparent text-[#E6E8EE] hover:bg-[#151922] border border-transparent',
  // #DC2626 with #FFFFFF ink >= 4.8:1 contrast
  danger:
    'bg-[#DC2626] text-white hover:bg-[#B91C1C] active:bg-[#991B1B] border border-transparent',
};

const SIZE_CLASSES: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'min-h-9 px-3.5 py-1.5 text-xs gap-1.5',
  md: 'min-h-10 px-4 py-2 text-sm gap-2',
  lg: 'min-h-12 px-6 py-3 text-sm gap-2.5',
};

/**
 * Shared Button primitive with forwardRef support for forms and dialogs.
 * Enforces single-line labels, >= 4.5:1 contrast, and high-visibility focus rings.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled,
    leftIcon,
    rightIcon,
    className,
    children,
    type = 'button',
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center rounded-lg font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0D12]',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...props}
    >
      {loading ? <Spinner size="sm" label="Working" /> : leftIcon}
      <span>{children}</span>
      {!loading && rightIcon}
    </button>
  );
});
