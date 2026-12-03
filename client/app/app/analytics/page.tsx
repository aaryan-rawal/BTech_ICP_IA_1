'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BarChart3, Sparkles } from 'lucide-react';
import { ApiClientError, apiFetch } from '@/lib/api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { ViewsChart, type DailyMetricPoint } from '@/components/charts-app/ViewsChart';

interface AnalyticsPayload {
  days: number;
  totals: {
    views: number;
    resumeDownloads: number;
    projectClicks: number;
  };
  viewsByDay: DailyMetricPoint[];
  topClickedProject: { projectId: string; title: string; clicks: number } | null;
  topProjects: { projectId: string; title: string; clicks: number }[];
  referrers: { referrer: string; count: number }[];
}

export default function AnalyticsPage() {
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async (windowDays: number) => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const res = await apiFetch<AnalyticsPayload>(`/portfolios/me/analytics?days=${windowDays}`);
      setData(res);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 404) {
        setNotFound(true);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load analytics');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics(days);
  }, [days, loadAnalytics]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto space-y-6">
        <Skeleton className="h-10 w-56" />
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (error) {
    return (
      <ErrorState
        title="Could not load analytics"
        message={error}
        onRetry={() => loadAnalytics(days)}
      />
    );
  }

  if (notFound || !data) {
    return (
      <EmptyState
        title="No portfolio analytics yet"
        description="Generate and publish your portfolio to start tracking views, clicks, and resume downloads."
        action={
          <Link href="/app/generate">
            <Button className="gap-2">
              <Sparkles className="h-4 w-4" />
              Generate Portfolio
            </Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-[#A3E635]" />
            Portfolio Analytics
          </h1>
          <p className="text-sm text-slate-400">
            Privacy-preserving metrics (unique daily visitor hashes, no raw IP addresses stored).
          </p>
        </div>

        <div className="flex items-center gap-2">
          {[7, 30, 90].map((d) => (
            <Button
              key={d}
              size="sm"
              variant={days === d ? 'primary' : 'secondary'}
              onClick={() => setDays(d)}
            >
              {d}d
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-[#151922] border border-slate-800 p-4">
          <p className="text-xs text-slate-400 uppercase">Unique Views</p>
          <p className="text-2xl font-bold mt-1">{data.totals.views}</p>
        </Card>
        <Card className="bg-[#151922] border border-slate-800 p-4">
          <p className="text-xs text-slate-400 uppercase">Resume Downloads</p>
          <p className="text-2xl font-bold mt-1">{data.totals.resumeDownloads}</p>
        </Card>
        <Card className="bg-[#151922] border border-slate-800 p-4">
          <p className="text-xs text-slate-400 uppercase">Project Clicks</p>
          <p className="text-2xl font-bold mt-1">{data.totals.projectClicks}</p>
        </Card>
        <Card className="bg-[#151922] border border-slate-800 p-4">
          <p className="text-xs text-slate-400 uppercase">Top Project</p>
          <p className="text-base font-semibold mt-1 truncate">
            {data.topClickedProject ? data.topClickedProject.title : '—'}
          </p>
        </Card>
      </div>

      <Card className="bg-[#151922] border border-slate-800 p-5 space-y-3">
        <h2 className="text-base font-semibold">Views & Clicks Over Time</h2>
        <ViewsChart data={data.viewsByDay} />
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="bg-[#151922] border border-slate-800 p-5 space-y-3">
          <h2 className="text-base font-semibold">Top Clicked Projects</h2>
          {data.topProjects.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No project clicks recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-800">
              {data.topProjects.map((proj) => (
                <div key={proj.projectId} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-200 truncate">{proj.title}</span>
                  <span className="font-mono text-[#A3E635]">{proj.clicks}</span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="bg-[#151922] border border-slate-800 p-5 space-y-3">
          <h2 className="text-base font-semibold">Top Referrers</h2>
          {data.referrers.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No external referrers recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-800">
              {data.referrers.map((ref) => (
                <div key={ref.referrer} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <span className="text-slate-300 truncate">{ref.referrer}</span>
                  <span className="font-mono text-slate-200 shrink-0">{ref.count}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
