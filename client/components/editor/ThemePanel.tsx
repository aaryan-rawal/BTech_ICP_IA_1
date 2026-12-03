'use client';

import React from 'react';
import type { PortfolioData } from '@shared/types';
import { FONT_PAIRS, THEME_TOKENS } from '@/lib/theme';
import { Input } from '@/components/ui/input';
import clsx from 'clsx';

interface ThemePanelProps {
  portfolio: PortfolioData;
  onChange: (updater: (prev: PortfolioData) => PortfolioData) => void;
}

const TEMPLATES: { id: PortfolioData['templateId']; label: string; desc: string }[] = [
  { id: 'minimal', label: 'Minimal', desc: 'Clean serif editorial layout' },
  { id: 'bento', label: 'Bento', desc: 'Modular rounded grid cards' },
  { id: 'terminal', label: 'Terminal', desc: 'Monospace CLI layout' },
];

const ACCENT_PRESETS = [
  THEME_TOKENS.colors.primary,
  THEME_TOKENS.colors.accent,
  '#0EA5E9',
  '#EC4899',
  '#F59E0B',
  '#10B981',
];

export function ThemePanel({ portfolio, onChange }: ThemePanelProps) {
  const fontOptions = Object.entries(FONT_PAIRS || { 'inter-jetbrains': { heading: 'Inter', body: 'Inter' } });

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <label htmlFor="theme-slug" className="block text-xs font-medium text-slate-300">
          Portfolio URL Slug
        </label>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-slate-400">/u/</span>
          <Input
            id="theme-slug"
            value={portfolio.slug}
            onChange={(e) => {
              const cleaned = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
              onChange((prev) => ({ ...prev, slug: cleaned }));
            }}
          />
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-xs font-medium text-slate-300">Template Layout</span>
        <div className="grid grid-cols-1 gap-2">
          {TEMPLATES.map((tpl) => {
            const active = portfolio.templateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    templateId: tpl.id,
                  }))
                }
                className={clsx(
                  'text-left rounded-lg border px-3 py-2.5 transition focus:outline-none focus:ring-2 focus:ring-[#4F46E5]',
                  active
                    ? 'border-[#4F46E5] bg-[#4F46E5]/15'
                    : 'border-slate-800 bg-[#0B0D12] hover:border-slate-700',
                )}
              >
                <p className="text-sm font-medium text-slate-200">{tpl.label}</p>
                <p className="text-xs text-slate-400">{tpl.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-xs font-medium text-slate-300">Color Mode</span>
        <div className="grid grid-cols-2 gap-2">
          {(['dark', 'light'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  theme: { ...prev.theme, mode },
                }))
              }
              className={clsx(
                'rounded-lg border px-3 py-2 text-xs font-medium capitalize transition',
                portfolio.theme.mode === mode
                  ? 'border-[#4F46E5] bg-[#4F46E5]/20 text-white'
                  : 'border-slate-800 bg-[#0B0D12] text-slate-400 hover:text-white',
              )}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-xs font-medium text-slate-300">Accent Color</span>
        <div className="flex flex-wrap items-center gap-2">
          {ACCENT_PRESETS.map((hex) => (
            <button
              key={hex}
              type="button"
              aria-label={`Select accent ${hex}`}
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  theme: { ...prev.theme, accent: hex },
                }))
              }
              className={clsx(
                'h-7 w-7 rounded-full border-2 transition',
                portfolio.theme.accent.toLowerCase() === hex.toLowerCase()
                  ? 'border-white scale-110'
                  : 'border-transparent',
              )}
              style={{ backgroundColor: hex }}
            />
          ))}
          <Input
            aria-label="Custom accent hex color"
            value={portfolio.theme.accent}
            onChange={(e) => {
              const val = e.target.value;
              onChange((prev) => ({ ...prev, theme: { ...prev.theme, accent: val } }));
            }}
            className="w-28 font-mono text-xs"
          />
        </div>
      </div>

      <div className="space-y-2">
        <label htmlFor="theme-font" className="block text-xs font-medium text-slate-300">
          Font Pair
        </label>
        <select
          id="theme-font"
          value={portfolio.theme.fontPair}
          onChange={(e) => {
            const val = e.target.value;
            onChange((prev) => ({ ...prev, theme: { ...prev.theme, fontPair: val } }));
          }}
          className="w-full rounded-lg border border-slate-700 bg-[#0B0D12] px-3 py-2 text-sm text-[#E6E8EE] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
        >
          {fontOptions.map(([id, pair]) => (
            <option key={id} value={id}>
              {id} ({pair.heading} / {pair.body})
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
