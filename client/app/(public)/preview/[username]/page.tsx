'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Moon,
  Sun,
} from 'lucide-react';
import type { PortfolioData } from '@shared/types';
import {
  PublicApiError,
  runPreview,
  validateGitHubUsername,
} from '@/lib/publicApi';
import { ACCENT_SWATCHES } from '@/lib/theme';
import TemplateRenderer from '@/components/templates/TemplateRenderer';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';

const PREVIEW_STEPS = [
  'Fetching public GitHub profile',
  'Scoring and ranking repositories',
  'Summarizing top project READMEs',
  'Building responsive portfolio layout',
];

const retrySchema = z.object({
  username: z
    .string()
    .trim()
    .refine((val) => validateGitHubUsername(val).valid, {
      message: 'Enter a valid GitHub username (letters, numbers, single hyphens).',
    }),
});

type RetryFormValues = z.infer<typeof retrySchema>;

interface PreviewErrorState {
  code: string;
  title: string;
  message: string;
  retryAfterMinutes?: number;
}

export default function PreviewUsernamePage() {
  const params = useParams<{ username: string }>();
  const router = useRouter();
  const username = decodeURIComponent(params.username || '');

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [portfolio, setPortfolio] = useState<PortfolioData | null>(null);
  const [errorInfo, setErrorInfo] = useState<PreviewErrorState | null>(null);

  // Live template & theme controls in the preview banner
  const [templateId, setTemplateId] = useState<'minimal' | 'bento' | 'terminal'>('bento');
  const [theme, setTheme] = useState<PortfolioData['theme']>({
    accent: '#4F46E5',
    mode: 'dark',
    fontPair: 'jakarta-dm',
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RetryFormValues>({
    resolver: zodResolver(retrySchema),
    defaultValues: { username },
  });

  const executePreview = useCallback(async (target: string) => {
    setStatus('loading');
    setActiveStepIdx(0);
    setErrorInfo(null);
    setPortfolio(null);

    // Advance visible checklist steps cleanly while POST /preview executes
    const stepInterval = window.setInterval(() => {
      setActiveStepIdx((prev) =>
        prev < PREVIEW_STEPS.length - 1 ? prev + 1 : prev
      );
    }, 450);

    try {
      const data = await runPreview(target);
      window.clearInterval(stepInterval);
      setActiveStepIdx(PREVIEW_STEPS.length);
      setPortfolio(data);
      setTemplateId(data.templateId);
      setTheme(data.theme);
      setStatus('ready');
    } catch (err: unknown) {
      window.clearInterval(stepInterval);

      if (err instanceof PublicApiError) {
        if (err.status === 404 || err.code === 'GITHUB_USER_NOT_FOUND') {
          setErrorInfo({
            code: '404 · GITHUB_USER_NOT_FOUND',
            title: 'GitHub user not found',
            message: err.message,
          });
        } else if (err.status === 429 || err.code === 'RATE_LIMITED') {
          const mins = err.retryAfterMinutes ?? 15;
          setErrorInfo({
            code: '429 · RATE_LIMITED',
            title: `Rate limit reached — try again in ${mins} ${
              mins === 1 ? 'minute' : 'minutes'
            }`,
            message:
              'Unauthenticated previews are rate-limited to protect GitHub API quota. Sign in with GitHub or retry once the window resets.',
            retryAfterMinutes: mins,
          });
        } else if (err.status === 503 || err.code === 'GITHUB_UNAVAILABLE') {
          setErrorInfo({
            code: '503 · GITHUB_UNAVAILABLE',
            title: 'GitHub is temporarily unreachable',
            message: err.message,
          });
        } else {
          setErrorInfo({
            code: `${err.status} · ${err.code}`,
            title: 'Unable to build preview',
            message: err.message,
          });
        }
      } else {
        setErrorInfo({
          code: '500 · PREVIEW_FAILED',
          title: 'Preview failed unexpectedly',
          message: 'Please retry in a moment or check the GitHub username.',
        });
      }
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    reset({ username });
    if (username) {
      void executePreview(username);
    }
  }, [username, reset, executePreview]);

  const onSubmitAnother = (values: RetryFormValues) => {
    const clean = validateGitHubUsername(values.username).normalized;
    router.push(`/preview/${encodeURIComponent(clean)}`);
  };

  if (status === 'loading') {
    return (
      <main className="min-h-screen bg-[#0B0D12] text-[#E6E8EE] px-4 py-12 sm:py-16">
        <div className="mx-auto max-w-2xl space-y-8">
          <div className="flex items-center justify-between gap-4">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm text-[#98A2B3] hover:text-[#E6E8EE]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </Link>
            <span className="text-xs font-mono text-[#98A2B3]">
              /preview/{username}
            </span>
          </div>

          <Card padding="lg" className="space-y-6">
            <div className="space-y-1.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight font-display">
                Generating preview for @{username}
              </h1>
              <p className="text-sm text-[#98A2B3]">
                This preview is unsaved until you claim it.
              </p>
            </div>

            <ol className="space-y-3" aria-label="Preview progress steps">
              {PREVIEW_STEPS.map((label, idx) => {
                const isDone = idx < activeStepIdx;
                const isCurrent = idx === activeStepIdx;
                return (
                  <li
                    key={label}
                    className="flex items-center justify-between gap-4 rounded-lg border border-[#262E3F] bg-[#0B0D12] px-4 py-3 text-sm"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      {isDone && (
                        <CheckCircle2
                          className="h-4 w-4 text-[#A3E635] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      {isCurrent && (
                        <Spinner size="sm" className="text-[#818CF8] shrink-0" />
                      )}
                      {!isDone && !isCurrent && (
                        <Clock
                          className="h-4 w-4 text-[#4B5563] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        className={
                          isDone || isCurrent ? 'text-[#E6E8EE]' : 'text-[#6B7280]'
                        }
                      >
                        {label}
                      </span>
                    </span>
                    <span className="text-xs font-mono text-[#98A2B3] shrink-0">
                      {isDone ? 'done' : isCurrent ? 'running' : 'queued'}
                    </span>
                  </li>
                );
              })}
            </ol>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          </Card>
        </div>
      </main>
    );
  }

  if (status === 'error' || !portfolio) {
    return (
      <main className="min-h-screen bg-[#0B0D12] text-[#E6E8EE] px-4 py-12 sm:py-20">
        <div className="mx-auto max-w-xl space-y-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-[#98A2B3] hover:text-[#E6E8EE]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>

          <ErrorState
            code={errorInfo?.code}
            title={errorInfo?.title || 'Preview unavailable'}
            message={
              errorInfo?.message || 'Unable to generate a preview for this handle.'
            }
            onRetry={() => void executePreview(username)}
            retryLabel={
              errorInfo?.retryAfterMinutes
                ? `Retry (wait ${errorInfo.retryAfterMinutes}m)`
                : 'Retry'
            }
            secondaryAction={
              <Link
                href={`/signup?username=${encodeURIComponent(username)}`}
                className="inline-flex items-center justify-center rounded-lg border border-[#262E3F] bg-[#151922] px-4 py-2 text-sm font-medium text-[#E6E8EE] hover:bg-[#1C2230]"
              >
                Sign in with GitHub
              </Link>
            }
          />

          <Card className="space-y-4">
            <h2 className="text-sm font-semibold text-[#E6E8EE]">
              Try a different GitHub username
            </h2>
            <form
              onSubmit={handleSubmit(onSubmitAnother)}
              noValidate
              className="flex flex-col sm:flex-row items-stretch sm:items-start gap-3"
            >
              <div className="flex-1">
                <Input
                  aria-label="GitHub username"
                  prefixText="github.com/"
                  placeholder="username"
                  error={errors.username?.message}
                  {...register('username')}
                />
              </div>
              <Button type="submit" variant="accent" size="md">
                Preview
              </Button>
            </form>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0D12]">
      {/* Compact sticky "Claim this portfolio" banner */}
      <aside
        aria-label="Claim preview banner"
        className="sticky top-0 z-40 border-b border-[#262E3F] bg-[#151922]/95 backdrop-blur-md text-[#E6E8EE]"
      >
        <div className="mx-auto max-w-6xl px-3 sm:px-6 min-h-14 py-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              aria-label="Back to landing page"
              className="rounded-md p-1.5 text-[#98A2B3] hover:text-[#E6E8EE] hover:bg-[#1C2230] shrink-0"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <p className="text-xs sm:text-sm font-medium truncate">
              Previewing{' '}
              <span className="font-mono text-[#A3E635]">
                @{portfolio.profile.username}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <div
              role="group"
              aria-label="Choose preview template"
              className="inline-flex items-center rounded-lg border border-[#262E3F] bg-[#0B0D12] p-0.5"
            >
              {(['minimal', 'bento', 'terminal'] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setTemplateId(id);
                    setTheme((prev) => ({
                      ...prev,
                      fontPair:
                        id === 'minimal'
                          ? 'fraunces-dm'
                          : id === 'terminal'
                          ? 'jetbrains-mono'
                          : 'jakarta-dm',
                    }));
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    templateId === id
                      ? 'bg-[#4F46E5] text-white'
                      : 'text-[#98A2B3] hover:text-[#E6E8EE]'
                  }`}
                >
                  {id}
                </button>
              ))}
            </div>

            <button
              type="button"
              aria-label="Toggle light or dark mode"
              onClick={() =>
                setTheme((prev) => ({
                  ...prev,
                  mode: prev.mode === 'dark' ? 'light' : 'dark',
                }))
              }
              className="rounded-lg border border-[#262E3F] bg-[#0B0D12] p-1.5 text-[#E6E8EE] hover:bg-[#1C2230] cursor-pointer"
            >
              {theme.mode === 'dark' ? (
                <Sun className="h-4 w-4 text-[#A3E635]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-[#818CF8]" aria-hidden="true" />
              )}
            </button>

            <div className="hidden sm:flex items-center gap-1.5 px-1">
              {ACCENT_SWATCHES.slice(0, 4).map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  aria-label={`Set accent color to ${sw.name}`}
                  onClick={() => setTheme((prev) => ({ ...prev, accent: sw.hex }))}
                  className={`h-4 w-4 rounded-full cursor-pointer ${
                    theme.accent.toLowerCase() === sw.hex.toLowerCase()
                      ? 'ring-2 ring-white ring-offset-2 ring-offset-[#151922]'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
            </div>

            <Link
              href={`/signup?username=${encodeURIComponent(
                portfolio.profile.username
              )}`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#A3E635] px-3.5 py-1.5 text-xs font-semibold text-[#0B0D12] hover:bg-[#BEF264] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span>Claim this portfolio</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </aside>

      <main className="flex-1">
        <TemplateRenderer
          templateId={templateId}
          data={portfolio}
          theme={theme}
        />
      </main>
    </div>
  );
}
