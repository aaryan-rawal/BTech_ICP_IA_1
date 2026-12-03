'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert, Search, ArrowLeft, Ban, RotateCcw } from 'lucide-react';
import { AuthProvider } from '@/lib/auth-context';
import { AuthGuard } from '@/components/AuthGuard';
import { ApiClientError, apiFetch } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/error-state';
import { useToast } from '@/components/ui/toast';
import { QuotaChart, type QuotaSample } from '@/components/charts-app/QuotaChart';

interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  totalPortfolios: number;
  publishedPortfolios: number;
  takenDownPortfolios: number;
  totalGenerations: number;
  failedGenerations: number;
  totalViews: number;
  totalResumeDownloads: number;
}

interface GenerationRow {
  _id: string;
  username: string;
  status: string;
  githubCalls?: number;
  cacheHits?: number;
  startedAt?: string;
}

interface UserRow {
  id: string;
  email: string;
  role: string;
  githubUsername?: string | null;
  isActive: boolean;
  portfolio: {
    id: string;
    slug: string;
    status: string;
    takedownReason?: string | null;
  } | null;
}

interface AdminTemplate {
  id: 'minimal' | 'bento' | 'terminal';
  name: string;
  description: string;
  isActive: boolean;
}

interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

function AdminConsoleContent() {
  const { toast } = useToast();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [quota, setQuota] = useState<QuotaSample[]>([]);
  const [generations, setGenerations] = useState<Paginated<GenerationRow> | null>(null);
  const [users, setUsers] = useState<Paginated<UserRow> | null>(null);
  const [templates, setTemplates] = useState<AdminTemplate[]>([]);

  const [genPage, setGenPage] = useState(1);
  const [userPage, setUserPage] = useState(1);
  const [userSearch, setUserSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [takedownTarget, setTakedownTarget] = useState<{ portfolioId: string; slug: string } | null>(
    null,
  );
  const [takedownReason, setTakedownReason] = useState('');
  const [moderating, setModerating] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, quotaRes, gensRes, usersRes, templatesRes] = await Promise.all([
        apiFetch<AdminStats>('/admin/stats'),
        apiFetch<{ items: QuotaSample[] }>('/admin/quota'),
        apiFetch<Paginated<GenerationRow>>(`/admin/generations?page=${genPage}&limit=8`),
        apiFetch<Paginated<UserRow>>(
          `/admin/users?page=${userPage}&limit=8&search=${encodeURIComponent(userSearch)}`,
        ),
        apiFetch<AdminTemplate[]>('/admin/templates'),
      ]);
      setStats(statsRes);
      setQuota(quotaRes.items || []);
      setGenerations(gensRes);
      setUsers(usersRes);
      setTemplates(templatesRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin console');
    } finally {
      setLoading(false);
    }
  }, [genPage, userPage, userSearch]);

  const toggleTemplate = async (template: AdminTemplate) => {
    try {
      const updated = await apiFetch<AdminTemplate>(`/admin/templates/${template.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !template.isActive }),
      });
      setTemplates((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      toast({
        title: updated.isActive ? 'Template enabled' : 'Template disabled',
        description: updated.name,
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Template update failed',
        description: err instanceof ApiClientError ? err.message : 'Could not update template',
        variant: 'error',
      });
    }
  };

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitTakedown = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!takedownTarget) return;
    if (takedownReason.trim().length < 3) {
      toast({ title: 'Reason required', description: 'Provide at least 3 characters.', variant: 'error' });
      return;
    }

    setModerating(true);
    try {
      await apiFetch(`/admin/portfolios/${takedownTarget.portfolioId}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'TAKEDOWN', reason: takedownReason.trim() }),
      });
      toast({ title: 'Portfolio taken down', description: `/u/${takedownTarget.slug}`, variant: 'success' });
      setTakedownTarget(null);
      setTakedownReason('');
      await loadAll();
    } catch (err) {
      toast({
        title: 'Takedown failed',
        description: err instanceof ApiClientError ? err.message : 'Could not update portfolio',
        variant: 'error',
      });
    } finally {
      setModerating(false);
    }
  };

  const handleRestore = async (portfolioId: string, slug: string) => {
    setModerating(true);
    try {
      await apiFetch(`/admin/portfolios/${portfolioId}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'RESTORE' }),
      });
      toast({ title: 'Portfolio restored', description: `/u/${slug} is now READY`, variant: 'success' });
      await loadAll();
    } catch (err) {
      toast({
        title: 'Restore failed',
        description: err instanceof Error ? err.message : 'Action failed',
        variant: 'error',
      });
    } finally {
      setModerating(false);
    }
  };

  if (loading && !stats) {
    return (
      <div className="min-h-screen bg-[#0B0D12] text-[#E6E8EE] p-6 space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#0B0D12] text-[#E6E8EE] p-8">
        <ErrorState title="Admin Console Error" message={error} onRetry={loadAll} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0D12] text-[#E6E8EE] p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <ShieldAlert className="h-6 w-6 text-[#A3E635]" />
              Platform Admin Console
            </h1>
            <p className="text-sm text-slate-400">
              Monitor GitHub API quota, generation jobs, users, and portfolio moderation.
            </p>
          </div>
          <Link href="/app">
            <Button variant="secondary" className="gap-2">
              <ArrowLeft className="h-4 w-4" />
              Creator Workspace
            </Button>
          </Link>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="bg-[#151922] border border-slate-800 p-4">
            <p className="text-xs text-slate-400 uppercase">Users</p>
            <p className="text-2xl font-bold mt-1">{stats?.totalUsers ?? 0}</p>
          </Card>
          <Card className="bg-[#151922] border border-slate-800 p-4">
            <p className="text-xs text-slate-400 uppercase">Published Portfolios</p>
            <p className="text-2xl font-bold mt-1 text-[#A3E635]">
              {stats?.publishedPortfolios ?? 0}
            </p>
          </Card>
          <Card className="bg-[#151922] border border-slate-800 p-4">
            <p className="text-xs text-slate-400 uppercase">Generations (Failed)</p>
            <p className="text-2xl font-bold mt-1">
              {stats?.totalGenerations ?? 0}{' '}
              <span className="text-sm font-normal text-red-400">
                ({stats?.failedGenerations ?? 0})
              </span>
            </p>
          </Card>
          <Card className="bg-[#151922] border border-slate-800 p-4">
            <p className="text-xs text-slate-400 uppercase">Taken Down</p>
            <p className="text-2xl font-bold mt-1 text-red-400">
              {stats?.takenDownPortfolios ?? 0}
            </p>
          </Card>
        </div>

        {/* Quota chart */}
        <Card className="bg-[#151922] border border-slate-800 p-5 space-y-3">
          <h2 className="text-base font-semibold">GitHub API Quota Remaining</h2>
          <QuotaChart data={quota} />
        </Card>

        <Card className="bg-[#151922] border border-slate-800 p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold">Portfolio Templates</h2>
            <p className="mt-1 text-xs text-slate-400">
              Disable a template to remove it from the public template gallery.
            </p>
          </div>
          {templates.length === 0 ? (
            <p className="text-sm text-slate-400">No template records found. Run the server seed command.</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-3">
              {templates.map((template) => (
                <div
                  key={template.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 bg-[#0B0D12] p-4"
                >
                  <div>
                    <p className="font-medium">{template.name}</p>
                    <p className="mt-1 text-xs text-slate-400">{template.description}</p>
                    <Badge variant={template.isActive ? 'success' : 'neutral'} className="mt-3">
                      {template.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <Button
                    size="sm"
                    variant={template.isActive ? 'secondary' : 'primary'}
                    onClick={() => toggleTemplate(template)}
                  >
                    {template.isActive ? 'Disable' : 'Enable'}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Users + Moderation Table */}
        <Card className="bg-[#151922] border border-slate-800 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Users & Portfolios</h2>
            <div className="relative w-full sm:w-72">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={userSearch}
                onChange={(e) => {
                  setUserSearch(e.target.value);
                  setUserPage(1);
                }}
                placeholder="Search email or GitHub..."
                aria-label="Search users"
                className="pl-9"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <tr>
                  <th className="py-2.5 pr-4">Email</th>
                  <th className="py-2.5 pr-4">Role</th>
                  <th className="py-2.5 pr-4">Portfolio</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(users?.items || []).map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-200">{u.email}</p>
                      {u.githubUsername && (
                        <p className="text-xs text-slate-400">@{u.githubUsername}</p>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge variant={u.role === 'ADMIN' ? 'warning' : 'neutral'}>{u.role}</Badge>
                    </td>
                    <td className="py-3 pr-4 font-mono text-xs text-slate-300">
                      {u.portfolio ? `/u/${u.portfolio.slug}` : '—'}
                    </td>
                    <td className="py-3 pr-4">
                      {u.portfolio ? (
                        <Badge
                          variant={
                            u.portfolio.status === 'PUBLISHED'
                              ? 'success'
                              : u.portfolio.status === 'TAKEN_DOWN'
                                ? 'danger'
                                : 'neutral'
                          }
                        >
                          {u.portfolio.status}
                        </Badge>
                      ) : (
                        <span className="text-xs text-slate-500">None</span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      {u.portfolio && u.portfolio.status !== 'TAKEN_DOWN' && (
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() =>
                            setTakedownTarget({
                              portfolioId: u.portfolio!.id,
                              slug: u.portfolio!.slug,
                            })
                          }
                          className="gap-1 text-xs"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Take Down
                        </Button>
                      )}
                      {u.portfolio && u.portfolio.status === 'TAKEN_DOWN' && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={moderating}
                          onClick={() => handleRestore(u.portfolio!.id, u.portfolio!.slug)}
                          className="gap-1 text-xs"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Restore
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {users && users.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-slate-400">
              <span>
                Page {users.page} of {users.totalPages} ({users.total} total)
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={userPage <= 1}
                  onClick={() => setUserPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={userPage >= users.totalPages}
                  onClick={() => setUserPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Generations Table */}
        <Card className="bg-[#151922] border border-slate-800 p-5 space-y-4">
          <h2 className="text-base font-semibold">Recent Generations</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs uppercase text-slate-400">
                <tr>
                  <th className="py-2 pr-4">GitHub User</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">GitHub Calls</th>
                  <th className="py-2 pr-4">Cache Hits</th>
                  <th className="py-2">Started</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {(generations?.items || []).map((g) => (
                  <tr key={g._id}>
                    <td className="py-2.5 pr-4 font-mono text-xs">{g.username}</td>
                    <td className="py-2.5 pr-4">
                      <Badge
                        variant={
                          g.status === 'READY'
                            ? 'success'
                            : g.status === 'FAILED'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {g.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-4">{g.githubCalls ?? 0}</td>
                    <td className="py-2.5 pr-4">{g.cacheHits ?? 0}</td>
                    <td className="py-2.5 text-xs text-slate-400">
                      {g.startedAt ? new Date(g.startedAt).toLocaleString() : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {generations && generations.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-slate-400">
              <span>
                Page {generations.page} of {generations.totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={genPage <= 1}
                  onClick={() => setGenPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={genPage >= generations.totalPages}
                  onClick={() => setGenPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Takedown dialog */}
        {takedownTarget && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="takedown-dialog-title"
            className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          >
            <Card className="w-full max-w-md bg-[#151922] border border-slate-700 p-6 space-y-4">
              <h2 id="takedown-dialog-title" className="text-lg font-bold">
                Take down /u/{takedownTarget.slug}
              </h2>
              <p className="text-xs text-slate-400">
                Taking down a portfolio immediately hides it from public view (404) and prevents the
                creator from republishing it. A reason is required.
              </p>
              <form onSubmit={submitTakedown} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="takedown-reason" className="block text-xs font-medium text-slate-300">
                    Reason
                  </label>
                  <textarea
                    id="takedown-reason"
                    rows={3}
                    required
                    value={takedownReason}
                    onChange={(e) => setTakedownReason(e.target.value)}
                    placeholder="e.g. Policy violation: spam links"
                    className="w-full rounded-lg border border-slate-700 bg-[#0B0D12] px-3 py-2 text-sm text-[#E6E8EE] focus:outline-none focus:ring-2 focus:ring-[#EF4444]"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setTakedownTarget(null);
                      setTakedownReason('');
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="danger" disabled={moderating}>
                    {moderating ? 'Taking down...' : 'Confirm Takedown'}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <AuthProvider>
      <AuthGuard requireRole="ADMIN">
        <AdminConsoleContent />
      </AuthGuard>
    </AuthProvider>
  );
}
