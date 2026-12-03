'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  RefreshCw,
  PenSquare,
  FileDown,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
  Globe,
  EyeOff,
  AlertTriangle,
} from 'lucide-react';
import type { PortfolioData } from '@shared/types';
import { API_BASE_URL, ApiClientError, apiFetch } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { useToast } from '@/components/ui/toast';
import { ViewsChart, type DailyMetricPoint } from '@/components/charts-app/ViewsChart';

interface AnalyticsSummary {
  days: number;
  totals: {
    views: number;
    resumeDownloads: number;
    projectClicks: number;
  };
  viewsByDay: DailyMetricPoint[];
}

interface PortfolioWithMeta extends PortfolioData {
  failureReason?: string | null;
  takedown?: { reason?: string | null; at?: string | null };
}

function getStatusVariant(status: PortfolioData['status']): 'neutral' | 'success' | 'warning' | 'danger' {
  switch (status) {
    case 'PUBLISHED':
      return 'success';
    case 'READY':
      return 'neutral';
    case 'GENERATING':
    case 'DRAFT':
      return 'warning';
    case 'FAILED':
    case 'TAKEN_DOWN':
      return 'danger';
    default:
      return 'neutral';
  }
}

export default function DashboardPage() {
  const { toast } = useToast();
  const [portfolio, setPortfolio] = useState<PortfolioWithMeta | null>(null);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [togglingPublish, setTogglingPublish] = useState(false);
  const [copied, setCopied] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const p = await apiFetch<PortfolioWithMeta>('/portfolios/me');
      setPortfolio(p);
      try {
        const a = await apiFetch<AnalyticsSummary>('/portfolios/me/analytics?days=14');
        setAnalytics(a);
      } catch {
        setAnalytics(null);
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 404) {
        setNotFound(true);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const result = await apiFetch<{ added?: number; updated?: number; missing?: number }>(
        '/portfolios/me/sync',
        { method: 'POST' },
      );
      toast({
        title: 'GitHub sync complete',
        description: `Added ${result?.added ?? 0}, updated ${result?.updated ?? 0}, missing ${result?.missing ?? 0}. Manual edits preserved.`,
        variant: 'success',
      });
      await loadDashboard();
    } catch (err) {
      const msg =
        err instanceof ApiClientError ? err.message : 'Could not sync GitHub data right now.';
      toast({ title: 'Sync failed', description: msg, variant: 'error' });
    } finally {
      setSyncing(false);
    }
  };

  const handleTogglePublish = async () => {
    if (!portfolio) return;
    setTogglingPublish(true);
    try {
      if (portfolio.status === 'PUBLISHED') {
        const updated = await apiFetch<PortfolioWithMeta>('/portfolios/me/unpublish', {
          method: 'POST',
        });
        setPortfolio(updated);
        toast({ title: 'Portfolio unpublished', variant: 'success' });
      } else {
        const updated = await apiFetch<PortfolioWithMeta>('/portfolios/me/publish', {
          method: 'POST',
          body: JSON.stringify({ slug: portfolio.slug }),
        });
        setPortfolio(updated);
        toast({
          title: 'Portfolio is live!',
          description: `Published at /u/${updated.slug}`,
          variant: 'success',
        });
      }
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Status update failed';
      toast({ title: 'Action failed', description: msg, variant: 'error' });
    } finally {
      setTogglingPublish(false);
    }
  };

  const handleCopyLink = async () => {
    if (!portfolio) return;
    const base =
      process.env.NEXT_PUBLIC_SITE_URL ||
      (typeof window !== 'undefined' ? window.location.origin : '');
    const url = `${base.replace(/\/+$/, '')}/u/${portfolio.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast({ title: 'Link copied', description: url, variant: 'success' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: 'Copy failed', description: url, variant: 'error' });
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto py-12">
        <ErrorState title="Could not load your workspace" message={error} onRetry={loadDashboard} />
      </div>
    );
  }

  if (notFound || !portfolio) {
    return (
      <div className="max-w-2xl mx-auto py-16">
        <EmptyState
          title="No portfolio generated yet"
          description="Connect a public GitHub username to score your top repositories, generate AI summaries, and publish your developer site."
          action={
            <Link href="/app/generate">
              <Button className="gap-2">
                <Sparkles className="h-4 w-4" />
                Generate from GitHub
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const resumePdfUrl = `${API_BASE_URL}/public/portfolios/${encodeURIComponent(portfolio.slug)}/resume.pdf`;
  const isPublished = portfolio.status === 'PUBLISHED';
  const isTakenDown = portfolio.status === 'TAKEN_DOWN';

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Creator Dashboard</h1>
          <p className="text-sm text-slate-400">
            Manage your portfolio for{' '}
            <span className="text-slate-200 font-medium">@{portfolio.profile?.username || portfolio.slug}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/app/editor">
            <Button className="gap-2">
              <PenSquare className="h-4 w-4" />
              Edit Portfolio
            </Button>
          </Link>

          <Button variant="secondary" onClick={handleSync} disabled={syncing} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync GitHub'}
          </Button>
        </div>
      </div>

      {isTakenDown && (
        <div
          role="alert"
          className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 flex items-start gap-3"
        >
          <AlertTriangle className="h-5 w-5 text-[#EF4444] shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-red-200">Portfolio taken down by administrator</p>
            <p className="text-xs text-red-300 mt-1">
              Reason: {portfolio.takedown?.reason || 'Policy violation'}. Contact an administrator to restore.
            </p>
          </div>
        </div>
      )}

      {/* Status + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="bg-[#151922] border border-slate-800 p-5 space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-slate-300">Status</span>
              <Badge variant={getStatusVariant(portfolio.status)}>{portfolio.status}</Badge>
            </div>
            <span className="text-xs text-slate-400">
              Last synced:{' '}
              {portfolio.lastSyncedAt
                ? new Date(portfolio.lastSyncedAt).toLocaleString()
                : 'Never'}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0B0D12] p-3.5">
            <div className="min-w-0">
              <p className="text-xs text-slate-400">Public URL</p>
              <p className="text-sm font-mono text-[#A3E635] truncate">/u/{portfolio.slug}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={handleCopyLink} className="gap-1.5">
                {copied ? <Check className="h-3.5 w-3.5 text-[#A3E635]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy link'}
              </Button>

              {isPublished && (
                <Link href={`/u/${portfolio.slug}`} target="_blank" rel="noopener noreferrer">
                  <Button variant="secondary" size="sm" className="gap-1.5">
                    <ExternalLink className="h-3.5 w-3.5" />
                    Visit
                  </Button>
                </Link>
              )}

              {!isTakenDown && (portfolio.status === 'READY' || isPublished) && (
                <Button
                  size="sm"
                  variant={isPublished ? 'secondary' : 'primary'}
                  disabled={togglingPublish}
                  onClick={handleTogglePublish}
                  className="gap-1.5"
                >
                  {isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />}
                  {isPublished ? 'Unpublish' : 'Publish'}
                </Button>
              )}
            </div>
          </div>
        </Card>

        <Card className="bg-[#151922] border border-slate-800 p-5 flex flex-col justify-between space-y-4">
          <div>
            <p className="text-sm font-semibold">ATS Resume PDF</p>
            <p className="text-xs text-slate-400 mt-1">
              One-page ATS-friendly resume generated directly from your visible portfolio projects.
            </p>
          </div>
          {isPublished ? (
            <a href={resumePdfUrl} target="_blank" rel="noopener noreferrer">
              <Button variant="secondary" className="w-full justify-center gap-2">
                <FileDown className="h-4 w-4" />
                Download PDF
              </Button>
            </a>
          ) : (
            <Button
              variant="secondary"
              disabled
              title="Publish your portfolio first to enable public PDF download"
              className="w-full justify-center gap-2 opacity-60"
            >
              <FileDown className="h-4 w-4" />
              Publish to Download PDF
            </Button>
          )}
        </Card>
      </div>

      {/* Analytics KPIs + Views Chart */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-[#151922] border border-slate-800 p-4">
          <p className="text-xs text-slate-400 uppercase tracking-wider">Views (14d)</p>
          <p className="text-2xl font-bold mt-1">{analytics?.totals.views ?? 0}</p>
        </Card>
        <Card className="bg-[#151922] border border-slate-800 p-4">
          <p className="text-xs text-slate-400 uppercase tracking-wider">Resume Downloads (14d)</p>
          <p className="text-2xl font-bold mt-1">{analytics?.totals.resumeDownloads ?? 0}</p>
        </Card>
        <Card className="bg-[#151922] border border-slate-800 p-4">
          <p className="text-xs text-slate-400 uppercase tracking-wider">Project Clicks (14d)</p>
          <p className="text-2xl font-bold mt-1">{analytics?.totals.projectClicks ?? 0}</p>
        </Card>
      </div>

      <Card className="bg-[#151922] border border-slate-800 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">Portfolio Traffic (Last 14 Days)</h2>
            <p className="text-xs text-slate-400">Unique daily views, resume downloads, and project clicks</p>
          </div>
          <Link href="/app/analytics" className="text-xs text-[#A3E635] hover:underline">
            Full analytics →
          </Link>
        </div>
        <ViewsChart data={analytics?.viewsByDay ?? []} />
      </Card>
    </div>
  );
}
