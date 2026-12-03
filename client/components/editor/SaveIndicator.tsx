'use client';

import React from 'react';
import { Check, Undo2, AlertCircle } from 'lucide-react';
import { Spinner } from '@/components/ui/spinner';
import { Button } from '@/components/ui/button';

interface SaveIndicatorProps {
  status: 'idle' | 'saving' | 'saved' | 'error';
  canUndo?: boolean;
  onUndo?: () => void;
}

export function SaveIndicator({ status, canUndo, onUndo }: SaveIndicatorProps) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-1.5 text-xs font-medium min-w-[90px]">
        {status === 'saving' && (
          <>
            <Spinner />
            <span className="text-slate-300">Saving...</span>
          </>
        )}
        {status === 'saved' && (
          <>
            <Check className="h-4 w-4 text-[#A3E635]" />
            <span className="text-[#A3E635]">Saved</span>
          </>
        )}
        {status === 'error' && (
          <>
            <AlertCircle className="h-4 w-4 text-[#EF4444]" />
            <span className="text-[#EF4444]">Save failed</span>
          </>
        )}
        {status === 'idle' && <span className="text-slate-500">All changes synced</span>}
      </div>

      {canUndo && onUndo && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onUndo}
          className="gap-1.5 text-xs"
        >
          <Undo2 className="h-3.5 w-3.5" />
          Undo
        </Button>
      )}
    </div>
  );
}
