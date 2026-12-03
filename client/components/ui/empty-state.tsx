import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '@/lib/theme';
import { Button } from './button';

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  action?: ReactNode;
  className?: string;
}

/** Standard empty-data placeholder with optional call-to-action. */
export function EmptyState({
  title,
  description,
  icon,
  actionLabel,
  onAction,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'rounded-xl border border-[#262E3F] bg-[#151922] px-6 py-12 text-center max-w-lg mx-auto',
        className
      )}
    >
      <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-[#1C2230] text-[#98A2B3]">
        {icon || <Inbox className="h-5 w-5" aria-hidden="true" />}
      </div>
      <h3 className="text-base font-semibold text-[#E6E8EE]">{title}</h3>
      <p className="mt-2 text-sm text-[#98A2B3] leading-relaxed">{description}</p>
      {(action || (actionLabel && onAction)) && (
        <div className="mt-6 flex justify-center">
          {action || (
            <Button variant="primary" size="md" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
