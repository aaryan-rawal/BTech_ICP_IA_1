'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Palette, ArrowRight } from 'lucide-react';
import type { PortfolioData } from '@shared/types';
import { ApiClientError, apiFetch } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/error-state';
import { useToast } from '@/components/ui/toast';

interface TemplateMeta {
  id: 'minimal' | 'bento' | 'terminal';
  name: string;
  description: string;
  defaultTheme?: { accent: string; mode: 'light' | 'dark'; fontPair: string };
}

export default function TemplatesPage() {
  const { toast } = useToast();
  const [templates, setTemplates] = useState<TemplateMeta[]>([]);
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null);
  const [hasPortfolio, setHasPortfolio] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [switchingId, setSwitchingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const tplList = await apiFetch<TemplateMeta[]>('/templates', { token: null });
      setTemplates(tplList);

      try {
        const portfolio = await apiFetch<PortfolioData>('/portfolios/me');
        setActiveTemplateId(portfolio.templateId);
        setHasPortfolio(true);
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 404) {
          setHasPortfolio(false);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load templates');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSelectTemplate = async (templateId: TemplateMeta['id']) => {
    setSwitchingId(templateId);
    try {
      await apiFetch<PortfolioData>('/portfolios/me', {
        method: 'PATCH',
        body: JSON.stringify({ templateId }),
      });
      setActiveTemplateId(templateId);
      toast({
        title: 'Template updated',
        description: `Switched layout to ${templateId}. Your manual edits were preserved.`,
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Could not switch template',
        description: err instanceof Error ? err.message : 'Update failed',
        variant: 'error',
      });
    } finally {
      setSwitchingId(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (error) {
    return <ErrorState title="Could not load templates" message={error} onRetry={loadData} />;
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Templates Gallery</h1>
          <p className="text-sm text-slate-400">
            Switch layouts anytime without losing any edited bio, descriptions, or custom sections.
          </p>
        </div>

        {hasPortfolio && (
          <Link href="/app/editor">
            <Button variant="secondary" className="gap-2">
              Open Editor
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {templates.map((tpl) => {
          const isActive = activeTemplateId === tpl.id;
          return (
            <Card
              key={tpl.id}
              className="bg-[#151922] border border-slate-800 p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="h-32 rounded-lg border border-slate-800 bg-[#0B0D12] p-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <Palette className="h-4 w-4 text-[#A3E635]" />
                    {isActive && <Badge variant="success">Active</Badge>}
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-2.5 w-2/3 rounded bg-slate-700" />
                    <div className="h-2 w-full rounded bg-slate-800" />
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <div className="h-8 rounded bg-slate-800/80" />
                      <div className="h-8 rounded bg-slate-800/80" />
                    </div>
                  </div>
                </div>

                <div>
                  <h2 className="text-base font-semibold text-slate-100">{tpl.name}</h2>
                  <p className="text-xs text-slate-400 mt-1">{tpl.description}</p>
                </div>
              </div>

              {hasPortfolio ? (
                <Button
                  variant={isActive ? 'secondary' : 'primary'}
                  disabled={isActive || switchingId === tpl.id}
                  onClick={() => handleSelectTemplate(tpl.id)}
                  className="w-full justify-center gap-1.5"
                >
                  {isActive && <Check className="h-4 w-4 text-[#A3E635]" />}
                  {isActive
                    ? 'Selected'
                    : switchingId === tpl.id
                      ? 'Switching...'
                      : 'Use Template'}
                </Button>
              ) : (
                <Link href="/app/generate">
                  <Button variant="secondary" className="w-full justify-center">
                    Generate Portfolio First
                  </Button>
                </Link>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
