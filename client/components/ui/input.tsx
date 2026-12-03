import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/theme';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  prefixText?: string;
  leftIcon?: ReactNode;
  rightElement?: ReactNode;
}

/**
 * ForwardRef Input compatible with react-hook-form ({...register('field')}).
 * Links errors and hints via aria-describedby and aria-invalid for screen readers.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    hint,
    error,
    prefixText,
    leftIcon,
    rightElement,
    id,
    className,
    ...props
  },
  ref
) {
  const autoId = useId();
  const inputId = id || autoId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const describedBy = [error ? errorId : null, hint && !error ? hintId : null]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-[#E6E8EE]"
        >
          {label}
        </label>
      )}
      <div
        className={cn(
          'flex items-center rounded-lg bg-[#0B0D12] border transition-colors duration-150',
          error
            ? 'border-[#EF4444] focus-within:ring-2 focus-within:ring-[#EF4444]/40'
            : 'border-[#262E3F] focus-within:border-[#4F46E5] focus-within:ring-2 focus-within:ring-[#4F46E5]/40'
        )}
      >
        {leftIcon && (
          <span className="pl-3 text-[#98A2B3] shrink-0" aria-hidden="true">
            {leftIcon}
          </span>
        )}
        {prefixText && (
          <span className="pl-3 pr-1 text-sm font-mono text-[#98A2B3] select-none shrink-0">
            {prefixText}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={cn(
            'w-full min-h-11 bg-transparent px-3.5 py-2.5 text-sm text-[#E6E8EE] placeholder:text-[#6B7280] focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed',
            className
          )}
          {...props}
        />
        {rightElement && <div className="pr-2.5 shrink-0">{rightElement}</div>}
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-[#FCA5A5]">
          {error}
        </p>
      )}
      {!error && hint && (
        <p id={hintId} className="text-xs text-[#98A2B3]">
          {hint}
        </p>
      )}
    </div>
  );
});
