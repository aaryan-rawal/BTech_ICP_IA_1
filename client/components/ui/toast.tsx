'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastVariant = 'info' | 'success' | 'error';

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
  durationMs?: number;
}

export interface ToastRecord extends ToastInput {
  id: string;
  variant: ToastVariant;
}

type Listener = (items: ToastRecord[]) => void;

/**
 * Lightweight module-scoped store so any client component can call useToast()
 * without requiring an extra React Context wrapper around the app tree;
 * <Toaster /> mounted once in app/layout.tsx renders all active notifications.
 */
let toastState: ToastRecord[] = [];
const listeners = new Set<Listener>();

function emit(): void {
  const snapshot = [...toastState];
  listeners.forEach((fn) => fn(snapshot));
}

function dismissToast(id: string): void {
  toastState = toastState.filter((item) => item.id !== id);
  emit();
}

function addToast(input: ToastInput): string {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const record: ToastRecord = {
    id,
    title: input.title,
    description: input.description,
    variant: input.variant || 'info',
  };
  toastState = [...toastState.slice(-3), record];
  emit();

  const ttl = input.durationMs ?? 4200;
  if (ttl > 0 && typeof window !== 'undefined') {
    window.setTimeout(() => dismissToast(id), ttl);
  }
  return id;
}

type ToastCallable = ((input: ToastInput) => string) & {
  success: (title: string, description?: string) => string;
  error: (title: string, description?: string) => string;
  info: (title: string, description?: string) => string;
};

const toastFn: ToastCallable = Object.assign(
  (input: ToastInput) => addToast(input),
  {
    success: (title: string, description?: string) =>
      addToast({ title, description, variant: 'success' }),
    error: (title: string, description?: string) =>
      addToast({ title, description, variant: 'error' }),
    info: (title: string, description?: string) =>
      addToast({ title, description, variant: 'info' }),
  }
);

export function useToast() {
  return {
    toast: toastFn,
    dismiss: dismissToast,
  };
}

export function Toaster() {
  const [items, setItems] = useState<ToastRecord[]>(toastState);

  useEffect(() => {
    listeners.add(setItems);
    setItems([...toastState]);
    return () => {
      listeners.delete(setItems);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
    >
      {items.map((item) => (
        <div
          key={item.id}
          role="status"
          className="pointer-events-auto flex items-start gap-3 rounded-xl border border-[#262E3F] bg-[#151922] px-4 py-3.5 text-[#E6E8EE] shadow-lg"
        >
          <span className="mt-0.5 shrink-0" aria-hidden="true">
            {item.variant === 'success' && (
              <CheckCircle2 className="h-4 w-4 text-[#A3E635]" />
            )}
            {item.variant === 'error' && (
              <AlertCircle className="h-4 w-4 text-[#F87171]" />
            )}
            {item.variant === 'info' && (
              <Info className="h-4 w-4 text-[#818CF8]" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[#E6E8EE]">{item.title}</p>
            {item.description && (
              <p className="mt-0.5 text-xs text-[#98A2B3] leading-relaxed">
                {item.description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(item.id)}
            aria-label="Dismiss notification"
            className="shrink-0 rounded-md p-1 text-[#98A2B3] hover:text-[#E6E8EE] hover:bg-[#1C2230] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
