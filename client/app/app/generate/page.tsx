'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Circle,
  XCircle,
  Sparkles,
  RotateCcw,
  ArrowRight,
  Github,
} from 'lucide-react';
import mockSseEvents from '@shared/fixtures/sse-events.json';
import { useAuth } from '@/lib/auth-context';
import { ApiClientError, apiFetch, streamGeneration } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';

type StepKey = 'FETCH_PROFILE' | 'FETCH_REPOS' | 'FETCH_READMES' | 'AI_DESCRIBE' | 'BUILD';
type StepStatus = 'idle' | 'running' | 'done' | 'error';

interface StepState {
  key: StepKey;
  label: string;
  status: StepStatus;
  ms?: number;
  detail?: string;
}

const INITIAL_STEPS: StepState[] = [
  { key: 'FETCH_PROFILE', label: 'Fetch GitHub profile', status: 'idle' },
  { key: 'FETCH_REPOS', label: 'Fetch & score repositories', status: 'idle' },
  { key: 'FETCH_READMES', label: 'Inspect top candidate READMEs', status: 'idle' },
  { key: 'AI_DESCRIBE', label: 'Generate project summaries & bio', status: 'idle' },
  { key: 'BUILD', label: 'Assemble portfolio document', status: 'idle' },
];

const USERNAME_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

function GenerateContent() {
  const { user, refreshMe } = useAuth();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const initialUsername = searchParams.get('username') || user?.githubUsername || '';
  const [username, setUsername] = useState(initialUsername);
  const [forceRefresh, setForceRefresh] = useState(false);
  const [mockMode, setMockMode] = useState(process.env.NEXT_PUBLIC_USE_MOCK === 'true');
  const [steps, setSteps] = useState<StepState[]>(INITIAL_STEPS);
  const [running, setRunning] = useState(false);
  const [completedSummary, setCompletedSummary] = useState<{
    portfolioId?: string;
    featured?: number;
    githubCalls?: number;
    cacheHits?: number;
  } | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!username && user?.githubUsername) {
      setUsername(user.githubUsername);
    }
  }, [user?.githubUsername, username]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const applySseEvent = (event: string, data: Record<string, unknown>) => {
    if (event === 'step') {
      const stepKey = String(data.step || '') as StepKey;
      const status = (data.status as StepStatus) || 'running';
      const ms = typeof data.ms === 'number' ? data.ms : undefined;
      const detailParts: string[] = [];
      if (typeof data.count === 'number') detailParts.push(`${data.count} items`);
      if (typeof data.done === 'number' && typeof data.total === 'number') {
        detailParts.push(`${data.done}/${data.total}`);
      }
      if (typeof data.apiCalls === 'number') detailParts.push(`${data.apiCalls} API calls`);

      setSteps((prev) =>
        prev.map((s) =>
          s.key === stepKey
            ? {
                ...s,
                status,
                ms: ms ?? s.ms,
                detail: detailParts.length > 0 ? detailParts.join(' · ') : s.detail,
              }
            : s,
        ),
      );
    } else if (event === 'complete') {
      setCompletedSummary({
        portfolioId: data.portfolioId ? String(data.portfolioId) : undefined,
        featured: typeof data.featured === 'number' ? data.featured : undefined,
        githubCalls: typeof data.githubCalls === 'number' ? data.githubCalls : undefined,
        cacheHits: typeof data.cacheHits === 'number' ? data.cacheHits : undefined,
      });
      setRunning(false);
      refreshMe();
      toast({ title: 'Portfolio generated!', variant: 'success' });
    } else if (event === 'error') {
      const msg = String(data.message || 'Generation failed');
      setStreamError(msg);
      setRunning(false);
      toast({ title: 'Generation failed', description: msg, variant: 'error' });
    }
  };

  const runMockStream = async (signal: AbortSignal) => {
    const events = Array.isArray(mockSseEvents) ? mockSseEvents : [];
    for (const item of events) {
      if (signal.aborted) return;
      await new Promise((r) => setTimeout(r, 320));
      if (signal.aborted) return;
      const evt = item as { event: string; data: Record<string, unknown> };
      applySseEvent(evt.event, evt.data || {});
    }
    setRunning(false);
  };

  const handleStart = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = username.trim();
    if (!USERNAME_REGEX.test(trimmed)) {
      setStreamError('Enter a valid GitHub username (letters, numbers, hyphens).');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setSteps(INITIAL_STEPS.map((s) => ({ ...s, status: 'idle', ms: undefined, detail: undefined })));
    setCompletedSummary(null);
    setStreamError(null);
    setRunning(true);

    try {
      if (mockMode) {
        await runMockStream(controller.signal);
        return;
      }

      const { jobId } = await apiFetch<{ jobId: string }>('/generations', {
        method: 'POST',
        body: JSON.stringify({ username: trimmed, force: forceRefresh }),
      });

      await streamGeneration(
        jobId,
        (evt) => applySseEvent(evt.event, evt.data),
        controller.signal,
      );
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      const msg =
        err instanceof ApiClientError ? err.message : 'Unable to complete generation stream.';
      setStreamError(msg);
      setRunning(false);
      toast({ title: 'Generation error', description: msg, variant: 'error' });
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Generate Portfolio</h1>
        <p className="text-sm text-slate-400">
          Enter any public GitHub username to fetch repositories, score top work, and draft AI descriptions.
        </p>
      </div>

      <Card className="bg-[#151922] border border-slate-800 p-6 space-y-5">
        <form onSubmit={handleStart} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Github className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. torvalds or gaearon"
                aria-label="GitHub username"
                className="pl-9"
                disabled={running}
              />
            </div>
            <Button type="submit" disabled={running} className="gap-2 shrink-0">
              <Sparkles className="h-4 w-4" />
              {running ? 'Generating...' : 'Generate Portfolio'}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={forceRefresh}
                onChange={(e) => setForceRefresh(e.target.checked)}
                disabled={running}
                className="rounded border-slate-700 bg-[#0B0D12]"
              />
              Bypass snapshot cache (force fresh GitHub fetch)
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={mockMode}
                onChange={(e) => setMockMode(e.target.checked)}
                disabled={running}
                className="rounded border-slate-700 bg-[#0B0D12]"
              />
              Mock SSE replay mode (uses local fixture)
            </label>
          </div>
        </form>
      </Card>

      {/* Vertical checklist */}
      <Card className="bg-[#151922] border border-slate-800 p-6 space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
          Pipeline Progress
        </h2>

        <ol className="space-y-3" aria-live="polite">
          {steps.map((step) => (
            <li
              key={step.key}
              className="flex items-center justify-between gap-4 rounded-lg border border-slate-800 bg-[#0B0D12] px-4 py-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                {step.status === 'idle' && <Circle className="h-5 w-5 text-slate-600 shrink-0" />}
                {step.status === 'running' && <Spinner />}
                {step.status === 'done' && (
                  <CheckCircle2 className="h-5 w-5 text-[#A3E635] shrink-0" />
                )}
                {step.status === 'error' && (
                  <XCircle className="h-5 w-5 text-[#EF4444] shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-200">{step.label}</p>
                  {step.detail && <p className="text-xs text-slate-400">{step.detail}</p>}
                </div>
              </div>

              <div className="text-xs font-mono text-slate-400 shrink-0">
                {step.ms !== undefined ? `${step.ms} ms` : step.status === 'running' ? 'running...' : ''}
              </div>
            </li>
          ))}
        </ol>

        {streamError && (
          <div
            role="alert"
            className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <p className="text-sm text-red-200">{streamError}</p>
            <Button variant="secondary" size="sm" onClick={() => handleStart()} className="gap-1.5 shrink-0">
              <RotateCcw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        )}

        {completedSummary && (
          <div className="rounded-lg border border-[#A3E635]/40 bg-[#A3E635]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#A3E635]">Portfolio ready to customize</p>
              <p className="text-xs text-slate-300">
                Featured projects: {completedSummary.featured ?? 6} · GitHub calls:{' '}
                {completedSummary.githubCalls ?? 0} · Cache hits: {completedSummary.cacheHits ?? 0}
              </p>
            </div>
            <Link href="/app/editor">
              <Button className="gap-2 shrink-0">
                Open Editor
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        )}
      </Card>
    </div>
  );
}

export default function GeneratePage() {
  return (
    <Suspense fallback={<div className="p-6 text-slate-400">Loading generator...</div>}>
      <GenerateContent />
    </Suspense>
  );
}
