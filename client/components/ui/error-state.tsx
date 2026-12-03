import type { ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/theme';
import { Button } from './button';

export interface ErrorStateProps {
  title: string;
  message: string;
  code?: string;
  onRetry?: () => void;
  retryLabel?: string;
  secondaryAction?: ReactNode;
  className?: string;
}

/** Accessible alert box pairing icon, explicit status code text, and retry action. */
export function ErrorState({
  title,
  message,
  code,
  onRetry,
  retryLabel = 'Try again',
  secondaryAction,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'rounded-xl border border-[#EF4444]/40 bg-[#151922] px-6 py-10 text-center max-w-lg mx-auto',
        className
      )}
    >
      <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-[#EF4444]/15 text-[#F87171]">
        <AlertTriangle className="h-5 w-5" aria-hidden="true" />
      </div>
      {code && <p className="mb-1.5 text-xs font-mono text-[#FCA5A5]">{code}</p>}
      <h3 className="text-lg font-semibold text-[#E6E8EE]">{title}</h3>
      <p className="mt-2 text-sm text-[#98A2B3] leading-relaxed">{message}</p>
      {(onRetry || secondaryAction) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {onRetry && (
            <Button
              variant="primary"
              size="md"
              onClick={onRetry}
              leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
            >
              {retryLabel}
            </Button>
          )}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}
