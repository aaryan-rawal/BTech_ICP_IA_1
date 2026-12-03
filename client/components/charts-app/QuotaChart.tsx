'use client';

import React from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

export interface QuotaSample {
  tokenType?: string;
  remaining: number;
  resetAt?: string;
  sampledAt: string;
}

export function QuotaChart({ data }: { data: QuotaSample[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center rounded-lg border border-dashed border-slate-800 text-sm text-slate-400">
        No GitHub API quota samples recorded yet.
      </div>
    );
  }

  const formatted = data.map((d) => ({
    ...d,
    timeLabel: new Date(d.sampledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  }));

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={formatted} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
          <XAxis dataKey="timeLabel" tick={{ fill: '#94A3B8', fontSize: 11 }} />
          <YAxis tick={{ fill: '#94A3B8', fontSize: 11 }} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#151922',
              borderColor: '#334155',
              borderRadius: '8px',
              color: '#E6E8EE',
              fontSize: '12px',
            }}
          />
          <Line
            type="monotone"
            dataKey="remaining"
            name="Remaining Quota"
            stroke="#A3E635"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
