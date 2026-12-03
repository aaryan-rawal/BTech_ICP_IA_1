'use client';

import React from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import clsx from 'clsx';

interface DeviceFrameProps {
  mode: 'desktop' | 'mobile';
  onModeChange: (mode: 'desktop' | 'mobile') => void;
  slug?: string;
  children: React.ReactNode;
}

export function DeviceFrame({ mode, onModeChange, slug, children }: DeviceFrameProps) {
  return (
    <div className="flex flex-col h-full rounded-xl border border-slate-800 bg-[#151922] overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 bg-[#0B0D12]">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-700" />
          </div>
          <span className="text-xs font-mono text-slate-400 truncate ml-2">
            /u/{slug || 'preview'}
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#151922] p-0.5 border border-slate-800">
          <button
            type="button"
            onClick={() => onModeChange('desktop')}
            aria-label="Desktop preview"
            className={clsx(
              'rounded-md px-2.5 py-1 text-xs font-medium flex items-center gap-1.5 transition',
              mode === 'desktop'
                ? 'bg-[#4F46E5] text-white'
                : 'text-slate-400 hover:text-white',
            )}
          >
            <Monitor className="h-3.5 w-3.5" />
            Desktop
          </button>
          <button
            type="button"
            onClick={() => onModeChange('mobile')}
            aria-label="Mobile preview"
            className={clsx(
              'rounded-md px-2.5 py-1 text-xs font-medium flex items-center gap-1.5 transition',
              mode === 'mobile'
                ? 'bg-[#4F46E5] text-white'
                : 'text-slate-400 hover:text-white',
            )}
          >
            <Smartphone className="h-3.5 w-3.5" />
            Mobile
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-3 sm:p-4 bg-[#0B0D12]/60 flex justify-center">
        <div
          className={clsx(
            'transition-all duration-200 rounded-lg overflow-hidden border border-slate-800 shadow-xl bg-white text-slate-900 h-fit',
            mode === 'mobile' ? 'w-[375px] max-w-full' : 'w-full',
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
