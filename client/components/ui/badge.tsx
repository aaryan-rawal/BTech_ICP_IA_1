import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/theme';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'neutral' | 'primary' | 'accent' | 'success' | 'warning' | 'danger';
}

const VARIANT_CLASSES: Record<NonNullable<BadgeProps['variant']>, string> = {
  neutral: 'bg-[#1C2230] text-[#E6E8EE] border border-[#262E3F]',
  primary: 'bg-[#4F46E5]/20 text-[#C7D2FE] border border-[#4F46E5]/40',
  accent: 'bg-[#A3E635]/15 text-[#D9F99D] border border-[#A3E635]/40',
  success: 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35',
  warning: 'bg-amber-500/15 text-amber-200 border border-amber-500/35',
  danger: 'bg-[#EF4444]/15 text-[#FCA5A5] border border-[#EF4444]/40',
};

/** Structured status badge shared across editor, dashboard, and admin moderation tables. */
export function Badge({
  variant = 'neutral',
  className,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0',
        VARIANT_CLASSES[variant],
        className
      )}
      {...props}
    />
  );
}
