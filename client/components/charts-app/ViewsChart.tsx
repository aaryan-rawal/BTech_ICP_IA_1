'use client';

import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

export interface DailyMetricPoint {
  date: string;
  views: number;
  resumeDownloads: number;
  projectClicks: number;
}

export function ViewsChart({ data }: { data: DailyMetricPoint[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-60 flex items-center justify-center rounded-lg border border-dashed border-slate-800 text-sm text-slate-400">
        No traffic recorded in this period yet.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <defs>
            <linearGradient id="viewsGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.45} />
              <stop offset="95%" stopColor="#4F46E5" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="clicksGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#A3E635" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#A3E635" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
          <XAxis
            dataKey="date"
            tick={{ fill: '#94A3B8', fontSize: 11 }}
            tickFormatter={(v) => String(v).slice(5)}
          />
          <YAxis allowDecimals={false} tick={{ fill: '#94A3B8', fontSize: 11 }} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#151922',
              borderColor: '#334155',
              borderRadius: '8px',
              color: '#E6E8EE',
              fontSize: '12px',
            }}
          />
          <Area
            type="monotone"
            dataKey="views"
            name="Views"
            stroke="#4F46E5"
            strokeWidth={2}
            fill="url(#viewsGradient)"
          />
          <Area
            type="monotone"
            dataKey="projectClicks"
            name="Project Clicks"
            stroke="#A3E635"
            strokeWidth={2}
            fill="url(#clicksGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
