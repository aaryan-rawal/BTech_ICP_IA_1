import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/theme';

export type SkeletonProps = HTMLAttributes<HTMLDivElement>;

/** Layout-preserving animated placeholder for loading states. */
export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn('rounded-md bg-[#1C2230] animate-pulse', className)}
      {...props}
    />
  );
}
