'use client';

import { useState } from 'react';
import type { PortfolioData } from '@shared/types';
import { getLanguageColor } from '@/lib/theme';

export interface LanguageDonutProps {
  languages: PortfolioData['languages'];
  theme: PortfolioData['theme'];
  compact?: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1_000) return `${Math.round(bytes / 1_000)} KB`;
  return `${bytes} B`;
}

/**
 * Pure SVG donut chart for top 6 languages + "Other".
 * Avoids shipping a heavy canvas/chart runtime on public /u/[slug] pages
 * so Lighthouse Performance stays >= 90 on mobile.
 */
export function LanguageDonut({
  languages,
  theme,
  compact = false,
}: LanguageDonutProps) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  const primaryText = theme.mode === 'dark' ? 'text-[#E6E8EE]' : 'text-slate-900';
  const mutedText = theme.mode === 'dark' ? 'text-[#98A2B3]' : 'text-slate-600';

  if (!languages || languages.length === 0) {
    return (
      <p className={`text-sm ${mutedText}`}>
        No public language statistics available yet.
      </p>
    );
  }

  // Defensively cap to top 6 + "Other" even if upstream sends more rows
  const items =
    languages.length <= 7
      ? languages
      : [
          ...languages.slice(0, 6),
          {
            name: 'Other',
            bytes: languages.slice(6).reduce((sum, l) => sum + l.bytes, 0),
            percent: Number(
              languages
                .slice(6)
                .reduce((sum, l) => sum + l.percent, 0)
                .toFixed(1)
            ),
          },
        ];

  const totalPct = items.reduce((sum, item) => sum + item.percent, 0) || 100;
  const size = compact ? 148 : 176;
  const strokeWidth = compact ? 22 : 26;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let offsetFraction = 0;
  const segments = items.map((item, idx) => {
    const fraction = Math.max(0, item.percent / totalPct);
    const dashLength = fraction * circumference;
    const dashOffset = -offsetFraction * circumference;
    offsetFraction += fraction;
    return {
      ...item,
      color: getLanguageColor(item.name, idx, theme.accent),
      dashLength,
      dashOffset,
    };
  });

  const focused = activeIdx !== null ? segments[activeIdx] : segments[0];
  const rowHover =
    theme.mode === 'dark' ? 'hover:bg-white/[0.05]' : 'hover:bg-slate-900/[0.05]';

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-6">
      <div
        className="relative shrink-0 mx-auto sm:mx-0"
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={`Top programming languages: ${segments
            .map((s) => `${s.name} ${s.percent}%`)
            .join(', ')}`}
          className="-rotate-90"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={
              theme.mode === 'dark'
                ? 'rgba(255,255,255,0.07)'
                : 'rgba(15,23,42,0.08)'
            }
            strokeWidth={strokeWidth}
          />
          {segments.map((seg, idx) => {
            const dimmed = activeIdx !== null && activeIdx !== idx;
            return (
              <circle
                key={seg.name}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={activeIdx === idx ? strokeWidth + 3 : strokeWidth}
                strokeDasharray={`${Math.max(seg.dashLength - 1.5, 0)} ${circumference}`}
                strokeDashoffset={seg.dashOffset}
                style={{ opacity: dimmed ? 0.35 : 1 }}
                className="transition-all duration-150 cursor-pointer"
                onMouseEnter={() => setActiveIdx(idx)}
                onMouseLeave={() => setActiveIdx(null)}
              />
            );
          })}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
          <span className={`text-lg font-semibold font-mono tabular-nums ${primaryText}`}>
            {focused.percent.toFixed(1)}%
          </span>
          <span className={`text-xs truncate max-w-[96px] ${mutedText}`}>
            {focused.name}
          </span>
        </div>
      </div>

      <ul className="flex-1 min-w-0 space-y-1.5" aria-label="Language distribution legend">
        {segments.map((seg, idx) => (
          <li key={seg.name}>
            <button
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              onFocus={() => setActiveIdx(idx)}
              onBlur={() => setActiveIdx(null)}
              className={`w-full flex items-center justify-between gap-3 rounded-md px-2 py-1 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] ${rowHover}`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className={`text-sm font-medium truncate ${primaryText}`}>
                  {seg.name}
                </span>
              </span>
              <span className={`text-xs font-mono tabular-nums shrink-0 ${mutedText}`}>
                {seg.percent.toFixed(1)}% · {formatBytes(seg.bytes)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
