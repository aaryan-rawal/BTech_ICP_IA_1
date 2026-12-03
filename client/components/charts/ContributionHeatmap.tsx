'use client';

import { useMemo, useState } from 'react';
import type { PortfolioData } from '@shared/types';
import { getHeatmapScale } from '@/lib/theme';

type Contributions = NonNullable<PortfolioData['contributions']>;

export interface ContributionHeatmapProps {
  contributions: Contributions;
  theme: PortfolioData['theme'];
}

function intensityLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  return 4;
}

function formatIsoDate(iso: string): string {
  const parsed = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * GitHub-style 53x7 contribution heatmap tinted by theme.accent.
 * Wrapped in an inner horizontal scroll container so narrow 360px viewports
 * never suffer page-level horizontal overflow.
 */
export function ContributionHeatmap({
  contributions,
  theme,
}: ContributionHeatmapProps) {
  const [selected, setSelected] = useState<{ date: string; count: number } | null>(null);
  const scale = useMemo(() => getHeatmapScale(theme), [theme]);

  const monthMarkers = useMemo(() => {
    const out: Array<{ weekIndex: number; label: string }> = [];
    let prevMonth = -1;

    contributions.weeks.forEach((week, idx) => {
      const first = week.days[0];
      if (!first) return;
      const d = new Date(`${first.date}T00:00:00Z`);
      const m = d.getUTCMonth();
      if (m !== prevMonth) {
        prevMonth = m;
        if (idx < contributions.weeks.length - 2) {
          out.push({
            weekIndex: idx,
            label: d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }),
          });
        }
      }
    });
    return out;
  }, [contributions.weeks]);

  const primaryText = theme.mode === 'dark' ? 'text-[#E6E8EE]' : 'text-slate-900';
  const mutedText = theme.mode === 'dark' ? 'text-[#98A2B3]' : 'text-slate-600';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className={`text-sm font-medium tabular-nums ${primaryText}`}>
          {contributions.total.toLocaleString()} contributions in the last year
        </p>
        <p
          aria-live="polite"
          className={`text-xs font-mono tabular-nums min-h-4 ${mutedText}`}
        >
          {selected
            ? `${selected.count} ${
                selected.count === 1 ? 'contribution' : 'contributions'
              } on ${formatIsoDate(selected.date)}`
            : 'Hover or focus a square to inspect daily count'}
        </p>
      </div>

      <div className="overflow-x-auto pb-2 -mx-1 px-1">
        <div className="inline-block min-w-[680px]">
          <div className="relative h-4 mb-1.5 ml-8">
            {monthMarkers.map((m) => (
              <span
                key={`${m.weekIndex}-${m.label}`}
                className={`absolute text-[11px] font-mono ${mutedText}`}
                style={{ left: `${m.weekIndex * 13}px` }}
              >
                {m.label}
              </span>
            ))}
          </div>

          <div className="flex items-start gap-2">
            <div
              aria-hidden="true"
              className={`grid grid-rows-7 gap-[3px] text-[10px] font-mono pr-1 pt-[1px] ${mutedText}`}
            >
              <span className="h-[10px] leading-[10px]" />
              <span className="h-[10px] leading-[10px]">Mon</span>
              <span className="h-[10px] leading-[10px]" />
              <span className="h-[10px] leading-[10px]">Wed</span>
              <span className="h-[10px] leading-[10px]" />
              <span className="h-[10px] leading-[10px]">Fri</span>
              <span className="h-[10px] leading-[10px]" />
            </div>

            <div
              role="grid"
              aria-label={`Contribution calendar with ${contributions.total} contributions`}
              className="flex gap-[3px]"
            >
              {contributions.weeks.map((week, wIdx) => (
                <div key={wIdx} role="row" className="grid grid-rows-7 gap-[3px]">
                  {week.days.map((day) => {
                    const lvl = intensityLevel(day.count);
                    const isFocused = selected?.date === day.date;
                    return (
                      <button
                        key={day.date}
                        type="button"
                        role="gridcell"
                        aria-label={`${day.count} ${
                          day.count === 1 ? 'contribution' : 'contributions'
                        } on ${formatIsoDate(day.date)}`}
                        onMouseEnter={() => setSelected(day)}
                        onMouseLeave={() => setSelected(null)}
                        onFocus={() => setSelected(day)}
                        onBlur={() => setSelected(null)}
                        className={`h-[10px] w-[10px] rounded-[2px] transition-transform duration-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] ${
                          isFocused ? 'scale-125' : ''
                        }`}
                        style={{ backgroundColor: scale[lvl] }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className={`flex items-center justify-end gap-1.5 text-[11px] font-mono ${mutedText}`}>
        <span>Less</span>
        {scale.map((fill, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            className="h-[10px] w-[10px] rounded-[2px]"
            style={{ backgroundColor: fill }}
          />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}
