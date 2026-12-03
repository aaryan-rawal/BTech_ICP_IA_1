'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import clsx from 'clsx';
import { Globe, EyeOff, ExternalLink, Sparkles } from 'lucide-react';
import type { PortfolioData } from '@shared/types';
import { ApiClientError, apiFetch } from '@/lib/api';
import TemplateRenderer from '@/components/templates/TemplateRenderer';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { useToast } from '@/components/ui/toast';
import { ProfilePanel } from '@/components/editor/ProfilePanel';
import { ProjectsPanel } from '@/components/editor/ProjectsPanel';
import { SectionsPanel } from '@/components/editor/SectionsPanel';
import { ThemePanel } from '@/components/editor/ThemePanel';
import { DeviceFrame } from '@/components/editor/DeviceFrame';
import { SaveIndicator } from '@/components/editor/SaveIndicator';

type EditorTab = 'profile' | 'projects' | 'sections' | 'theme';

export default function EditorPage() {
  const { toast } = useToast();
  const [portfolio, setPortfolio] = useState<PortfolioData | null>(null);
  const [undoState, setUndoState] = useState<PortfolioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<EditorTab>('profile');
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [slugSuggestions, setSlugSuggestions] = useState<string[]>([]);
  const [publishing, setPublishing] = useState(false);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDirtyRef = useRef(false);

  const loadPortfolio = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotFound(false);
    try {
      const data = await apiFetch<PortfolioData>('/portfolios/me');
      setPortfolio(data);
      setUndoState(null);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 404) {
        setNotFound(true);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load editor');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPortfolio();
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [loadPortfolio]);

  const persistPortfolio = useCallback(
    async (draft: PortfolioData) => {
      setSaveStatus('saving');
      setSlugSuggestions([]);
      try {
        const saved = await apiFetch<PortfolioData>('/portfolios/me', {
          method: 'PATCH',
          body: JSON.stringify({
            slug: draft.slug,
            profile: {
              name: draft.profile.name,
              location: draft.profile.location || '',
              blog: draft.profile.blog || '',
              avatarUrl: draft.profile.avatarUrl || '',
            },
            headline: draft.headline,
            bio: draft.bio,
            projects: draft.projects,
            sections: draft.sections,
            templateId: draft.templateId,
            theme: draft.theme,
          }),
        });
        setPortfolio(saved);
        setSaveStatus('saved');
      } catch (err) {
        setSaveStatus('error');
        if (err instanceof ApiClientError && err.status === 409) {
          const suggestions = (err.details as { suggestions?: string[] })?.suggestions || [];
          setSlugSuggestions(suggestions);
        }
        toast({
          title: 'Autosave failed',
          description: err instanceof Error ? err.message : 'Could not save changes',
          variant: 'error',
        });
      }
    },
    [toast],
  );

  const handleEdit = useCallback(
    (updater: (prev: PortfolioData) => PortfolioData) => {
      setPortfolio((prev) => {
        if (!prev) return prev;
        setUndoState(prev);
        const next = updater(prev);
        isDirtyRef.current = true;
        setSaveStatus('saving');
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          isDirtyRef.current = false;
          persistPortfolio(next);
        }, 700);
        return next;
      });
    },
    [persistPortfolio],
  );

  const handleUndo = () => {
    if (!undoState) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    const reverted = undoState;
    setPortfolio(reverted);
    setUndoState(null);
    persistPortfolio(reverted);
    toast({ title: 'Reverted last change', variant: 'success' });
  };

  const handlePublishToggle = async () => {
    if (!portfolio) return;
    setPublishing(true);
    setSlugSuggestions([]);
    try {
      if (portfolio.status === 'PUBLISHED') {
        const updated = await apiFetch<PortfolioData>('/portfolios/me/unpublish', {
          method: 'POST',
        });
        setPortfolio(updated);
        toast({ title: 'Portfolio unpublished', variant: 'success' });
      } else {
        const updated = await apiFetch<PortfolioData>('/portfolios/me/publish', {
          method: 'POST',
          body: JSON.stringify({ slug: portfolio.slug }),
        });
        setPortfolio(updated);
        toast({ title: 'Portfolio published!', description: `/u/${updated.slug}`, variant: 'success' });
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        const suggestions = (err.details as { suggestions?: string[] })?.suggestions || [];
        setSlugSuggestions(suggestions);
      }
      toast({
        title: 'Publish action failed',
        description: err instanceof Error ? err.message : 'Unable to update publish status',
        variant: 'error',
      });
    } finally {
      setPublishing(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-full" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Skeleton className="h-[520px] lg:col-span-5" />
          <Skeleton className="h-[520px] lg:col-span-7" />
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState title="Could not open editor" message={error} onRetry={loadPortfolio} />;
  }

  if (notFound || !portfolio) {
    return (
      <EmptyState
        title="Generate a portfolio first"
        description="Once you generate your portfolio from GitHub, you can edit every detail here."
        action={
          <Link href="/app/generate">
            <Button className="gap-2">
              <Sparkles className="h-4 w-4" />
              Generate Now
            </Button>
          </Link>
        }
      />
    );
  }

  const tabs: { id: EditorTab; label: string }[] = [
    { id: 'profile', label: 'Profile' },
    { id: 'projects', label: 'Projects' },
    { id: 'sections', label: 'Sections' },
    { id: 'theme', label: 'Theme' },
  ];

  const isPublished = portfolio.status === 'PUBLISHED';

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto">
      {/* Top toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#151922] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-lg font-bold">Portfolio Editor</h1>
          <Badge variant={isPublished ? 'success' : 'neutral'}>{portfolio.status}</Badge>
          <SaveIndicator status={saveStatus} canUndo={Boolean(undoState)} onUndo={handleUndo} />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isPublished && (
            <Link href={`/u/${portfolio.slug}`} target="_blank" rel="noopener noreferrer">
              <Button variant="secondary" size="sm" className="gap-1.5">
                <ExternalLink className="h-3.5 w-3.5" />
                View Live
              </Button>
            </Link>
          )}
          {portfolio.status !== 'TAKEN_DOWN' && (
            <Button
              size="sm"
              variant={isPublished ? 'secondary' : 'primary'}
              disabled={publishing}
              onClick={handlePublishToggle}
              className="gap-1.5"
            >
              {isPublished ? <EyeOff className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />}
              {isPublished ? 'Unpublish' : 'Publish'}
            </Button>
          )}
        </div>
      </div>

      {slugSuggestions.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="text-amber-200 font-medium">Slug already taken. Try one of these:</span>
          {slugSuggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => handleEdit((prev) => ({ ...prev, slug: s }))}
              className="rounded-md bg-[#151922] border border-amber-400/40 px-2.5 py-1 font-mono text-[#A3E635] hover:bg-slate-800"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Split view */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left panels */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#151922] overflow-hidden">
          <div className="grid grid-cols-4 border-b border-slate-800 bg-[#0B0D12]" role="tablist">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={clsx(
                  'py-3 text-xs sm:text-sm font-medium border-b-2 transition focus:outline-none',
                  activeTab === tab.id
                    ? 'border-[#4F46E5] text-white bg-[#151922]'
                    : 'border-transparent text-slate-400 hover:text-slate-200',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-4 max-h-[75vh] overflow-y-auto">
            {activeTab === 'profile' && <ProfilePanel portfolio={portfolio} onChange={handleEdit} />}
            {activeTab === 'projects' && <ProjectsPanel portfolio={portfolio} onChange={handleEdit} />}
            {activeTab === 'sections' && <SectionsPanel portfolio={portfolio} onChange={handleEdit} />}
            {activeTab === 'theme' && <ThemePanel portfolio={portfolio} onChange={handleEdit} />}
          </div>
        </div>

        {/* Right live preview */}
        <div className="lg:col-span-7 lg:sticky lg:top-6 h-[78vh] min-h-[520px]">
          <DeviceFrame mode={previewMode} onModeChange={setPreviewMode} slug={portfolio.slug}>
            <TemplateRenderer
              templateId={portfolio.templateId}
              data={portfolio}
              theme={portfolio.theme}
            />
          </DeviceFrame>
        </div>
      </div>
    </div>
  );
}
