'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Github,
  Moon,
  Sun,
} from 'lucide-react';
import type { PortfolioData } from '@shared/types';
import fixturePortfolio from '@shared/fixtures/portfolio.json';
import { ACCENT_SWATCHES } from '@/lib/theme';
import { validateGitHubUsername } from '@/lib/publicApi';
import TemplateRenderer from '@/components/templates/TemplateRenderer';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

const heroSchema = z.object({
  username: z
    .string()
    .trim()
    .refine((val) => validateGitHubUsername(val).valid, {
      message: 'Enter a valid GitHub username (letters, numbers, single hyphens, max 39 chars).',
    }),
});

type HeroFormValues = z.infer<typeof heroSchema>;

const HOW_IT_WORKS = [
  {
    step: '01.',
    title: 'Fetch Public GitHub Profile',
    body: 'Collects your profile, paginated repositories, language bytes, and contribution activity using ETag caching so quota stays minimal.',
  },
  {
    step: '02.',
    title: 'Score & Rank Best Projects',
    body: 'Excludes archived or empty forks and ranks your top 6 repositories by stars, recency, README quality, and live demos.',
  },
  {
    step: '03.',
    title: 'Draft Crisp AI Summaries',
    body: 'Turns raw READMEs into clean, structured project descriptions and a concise bio validated against strict JSON schemas.',
  },
  {
    step: '04.',
    title: 'Publish & Sync Without Overwrites',
    body: 'Publish to /u/your-slug with an ATS-friendly one-page resume PDF. Future syncs update fresh stats while preserving manual edits.',
  },
];

const TEMPLATE_SHOWCASE: Array<{
  id: 'minimal' | 'bento' | 'terminal';
  name: string;
  tagline: string;
  sampleSlug: string;
  defaultTheme: PortfolioData['theme'];
}> = [
  {
    id: 'bento',
    name: 'Bento',
    tagline: 'Asymmetric gradient cards, varied project spans, and integrated donut + heatmap tiles.',
    sampleSlug: 'demo-bento',
    defaultTheme: { accent: '#4F46E5', mode: 'dark', fontPair: 'jakarta-dm' },
  },
  {
    id: 'minimal',
    name: 'Minimal',
    tagline: 'Crisp editorial single-column layout with Fraunces serif headings and generous whitespace.',
    sampleSlug: 'demo-minimal',
    defaultTheme: { accent: '#4F46E5', mode: 'light', fontPair: 'fraunces-dm' },
  },
  {
    id: 'terminal',
    name: 'Terminal',
    tagline: 'Monospace dark shell with typed-text hero animation, blinking cursor, and file-style projects.',
    sampleSlug: 'demo-terminal',
    defaultTheme: { accent: '#A3E635', mode: 'dark', fontPair: 'jetbrains-mono' },
  },
];

const FAQ_ITEMS = [
  {
    q: 'Will syncing GitHub later overwrite edits I made manually?',
    a: 'No. Raw GitHub snapshots and your editable portfolio document are stored separately. Any headline, bio, or project description with isEdited=true is preserved on every sync.',
  },
  {
    q: 'How do published portfolios rank on search engines and social links?',
    a: 'Every /u/[slug] route is server-rendered (SSR) with title, description, canonical URL, OpenGraph, Twitter Card, and an auto-generated 1200x630 OG image. Unpublished or taken-down slugs strictly return 404.',
  },
  {
    q: 'Does every portfolio include a downloadable resume PDF?',
    a: 'Yes. Visitors and recruiters can click Download resume on any template to fetch a single-page ATS-friendly PDF from /u/[slug]/resume.pdf.',
  },
  {
    q: 'Do you read my private GitHub repositories?',
    a: 'Never. GitFolio only reads publicly accessible GitHub profile and repository metadata.',
  },
];

export default function LandingPage() {
  const router = useRouter();
  const basePortfolio = fixturePortfolio as PortfolioData;

  const [selectedTemplate, setSelectedTemplate] = useState<'minimal' | 'bento' | 'terminal'>('bento');
  const [previewMode, setPreviewMode] = useState<'light' | 'dark'>('dark');
  const [previewAccent, setPreviewAccent] = useState<string>('#4F46E5');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<HeroFormValues>({
    resolver: zodResolver(heroSchema),
    defaultValues: { username: '' },
  });

  const onSubmit = (values: HeroFormValues) => {
    const clean = validateGitHubUsername(values.username).normalized;
    router.push(`/preview/${encodeURIComponent(clean)}`);
  };

  const activeTemplateSpec =
    TEMPLATE_SHOWCASE.find((t) => t.id === selectedTemplate) || TEMPLATE_SHOWCASE[0];

  const liveTheme: PortfolioData['theme'] = {
    accent: previewAccent,
    mode: previewMode,
    fontPair:
      selectedTemplate === 'minimal'
        ? 'fraunces-dm'
        : selectedTemplate === 'terminal'
        ? 'jetbrains-mono'
        : 'jakarta-dm',
  };

  return (
    <div className="min-h-screen bg-[#0B0D12] text-[#E6E8EE] flex flex-col overflow-x-hidden">
      {/* Three-zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-[#262E3F] bg-[#0B0D12]/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <Link
            href="/"
            className="text-lg font-bold tracking-tight text-[#E6E8EE] font-display whitespace-nowrap shrink-0"
          >
            GitFolio
          </Link>

          <nav
            aria-label="Main navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#98A2B3]"
          >
            <a href="#how-it-works" className="hover:text-[#E6E8EE] transition-colors whitespace-nowrap">
              How it works
            </a>
            <a href="#templates" className="hover:text-[#E6E8EE] transition-colors whitespace-nowrap">
              Templates
            </a>
            <a href="#examples" className="hover:text-[#E6E8EE] transition-colors whitespace-nowrap">
              Examples
            </a>
            <a href="#faq" className="hover:text-[#E6E8EE] transition-colors whitespace-nowrap">
              FAQ
            </a>
          </nav>

          <div className="shrink-0">
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-lg bg-[#4F46E5] px-4 py-2 text-xs font-medium text-white hover:bg-[#4338CA] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635]"
            >
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative border-b border-[#262E3F]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'radial-gradient(circle at 50% -15%, rgba(79, 70, 229, 0.24) 0%, transparent 56%)',
            }}
          />

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
            <div className="max-w-3xl mx-auto text-center space-y-6">
              <p className="text-xs font-mono text-[#A3E635]">
                GitHub username → live portfolio + one-page resume PDF
              </p>

              <h1
                className="font-bold tracking-tight text-[#E6E8EE] font-display leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4.5vw, 3.75rem)' }}
              >
                Turn your public GitHub work into a published portfolio
              </h1>

              <p className="text-base sm:text-lg text-[#98A2B3] leading-relaxed max-w-2xl mx-auto">
                Enter any GitHub username to rank repositories, write concise project
                descriptions, and preview three distinct templates before publishing at
                your custom slug.
              </p>

              <form
                onSubmit={handleSubmit(onSubmit)}
                noValidate
                className="mt-8 max-w-xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-start gap-3 text-left"
              >
                <div className="flex-1">
                  <Input
                    aria-label="GitHub username"
                    prefixText="github.com/"
                    leftIcon={<Github className="h-4 w-4" />}
                    placeholder="torvalds"
                    autoComplete="off"
                    spellCheck={false}
                    error={errors.username?.message}
                    {...register('username')}
                  />
                </div>
                <Button
                  type="submit"
                  variant="accent"
                  size="lg"
                  loading={isSubmitting}
                  rightIcon={<ArrowRight className="h-4 w-4" aria-hidden="true" />}
                >
                  Generate
                </Button>
              </form>

              <div className="pt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs text-[#98A2B3]">
                <span>Instant previews:</span>
                {[basePortfolio.profile.username, 'gaearon', 'sindresorhus'].map(
                  (handle, idx) => (
                    <span key={handle} className="inline-flex items-center gap-3">
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      <Link
                        href={`/preview/${encodeURIComponent(handle)}`}
                        className="font-mono text-[#E6E8EE] underline underline-offset-4 decoration-[#262E3F] hover:text-[#A3E635] hover:decoration-[#A3E635]"
                      >
                        @{handle}
                      </Link>
                    </span>
                  )
                )}
              </div>
            </div>

            <dl className="mt-14 pt-8 border-t border-[#262E3F] grid grid-cols-2 lg:grid-cols-4 gap-6 text-center sm:text-left">
              <div>
                <dt className="text-xs text-[#98A2B3]">Distinct Layouts</dt>
                <dd className="mt-1 text-2xl font-bold font-mono tabular-nums">
                  3 Templates
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#98A2B3]">Sync Protection</dt>
                <dd className="mt-1 text-2xl font-bold font-mono tabular-nums">
                  Edit-Safe Merge
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#98A2B3]">Public Discovery</dt>
                <dd className="mt-1 text-2xl font-bold font-mono tabular-nums">
                  SSR + OG Cards
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#98A2B3]">Recruiter Export</dt>
                <dd className="mt-1 text-2xl font-bold font-mono tabular-nums">
                  1-Page PDF
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Animated How-It-Works */}
        <section
          id="how-it-works"
          className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-10"
        >
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight font-display">
              How it works
            </h2>
            <p className="text-sm sm:text-base text-[#98A2B3] leading-relaxed">
              Raw GitHub snapshots and your editable portfolio stay decoupled so syncing
              fresh commits never clobbers your wording.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {HOW_IT_WORKS.map((item, idx) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.25 }}
                transition={{ duration: 0.28, delay: idx * 0.06 }}
              >
                <Card className="h-full space-y-2.5">
                  <p className="text-xs font-mono text-[#A3E635] tabular-nums">
                    {item.step}
                  </p>
                  <h3 className="text-lg font-semibold tracking-tight">{item.title}</h3>
                  <p className="text-sm text-[#98A2B3] leading-relaxed">{item.body}</p>
                </Card>
              </motion.div>
            ))}
          </div>
        </section>

        {/* Interactive Template Gallery using REAL TemplateRenderer components */}
        <section id="templates" className="border-y border-[#262E3F] bg-[#0F1219]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-10">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-xl space-y-2">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight font-display">
                  Three visibly different templates
                </h2>
                <p className="text-sm sm:text-base text-[#98A2B3]">
                  Switch layouts, color modes, and accent hues live below using the real
                  production templates.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div
                  role="tablist"
                  aria-label="Template gallery selector"
                  className="inline-flex items-center rounded-lg border border-[#262E3F] bg-[#151922] p-1 gap-1"
                >
                  {TEMPLATE_SHOWCASE.map((tpl) => {
                    const active = selectedTemplate === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        role="tab"
                        aria-selected={active}
                        type="button"
                        onClick={() => {
                          setSelectedTemplate(tpl.id);
                          setPreviewMode(tpl.defaultTheme.mode);
                          setPreviewAccent(tpl.defaultTheme.accent);
                        }}
                        className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#4F46E5] text-white'
                            : 'text-[#98A2B3] hover:text-[#E6E8EE]'
                        }`}
                      >
                        {tpl.name}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setPreviewMode((m) => (m === 'dark' ? 'light' : 'dark'))
                  }
                  aria-label={`Switch to ${previewMode === 'dark' ? 'light' : 'dark'} mode`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#262E3F] bg-[#151922] px-3 py-2 text-xs font-medium text-[#E6E8EE] hover:bg-[#1C2230] cursor-pointer"
                >
                  {previewMode === 'dark' ? (
                    <Sun className="h-3.5 w-3.5 text-[#A3E635]" aria-hidden="true" />
                  ) : (
                    <Moon className="h-3.5 w-3.5 text-[#818CF8]" aria-hidden="true" />
                  )}
                  <span>{previewMode === 'dark' ? 'Dark' : 'Light'}</span>
                </button>

                <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#262E3F] bg-[#151922] px-2.5 py-2">
                  {ACCENT_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      aria-label={`Set accent to ${sw.name}`}
                      onClick={() => setPreviewAccent(sw.hex)}
                      className={`h-4 w-4 rounded-full cursor-pointer transition-transform ${
                        previewAccent.toLowerCase() === sw.hex.toLowerCase()
                          ? 'scale-125 ring-2 ring-white ring-offset-2 ring-offset-[#151922]'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: sw.hex }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* 3 Real Thumbnail Previews */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {TEMPLATE_SHOWCASE.map((tpl) => {
                const isSelected = selectedTemplate === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setSelectedTemplate(tpl.id);
                      setPreviewMode(tpl.defaultTheme.mode);
                      setPreviewAccent(tpl.defaultTheme.accent);
                    }}
                    className={`text-left rounded-xl border overflow-hidden transition-colors cursor-pointer bg-[#151922] ${
                      isSelected
                        ? 'border-[#A3E635]'
                        : 'border-[#262E3F] hover:border-[#4F46E5]'
                    }`}
                  >
                    <div className="relative h-48 w-full overflow-hidden border-b border-[#262E3F] bg-[#0B0D12] pointer-events-none select-none">
                      <div
                        className="origin-top-left w-[1120px]"
                        style={{ transform: 'scale(0.32)' }}
                        aria-hidden="true"
                      >
                        <TemplateRenderer
                          templateId={tpl.id}
                          data={basePortfolio}
                          theme={tpl.defaultTheme}
                        />
                      </div>
                    </div>
                    <div className="p-4 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#E6E8EE]">
                          {tpl.name}
                        </span>
                        <span className="text-xs font-mono text-[#98A2B3]">
                          {isSelected ? 'Selected' : 'Preview'}
                        </span>
                      </div>
                      <p className="text-xs text-[#98A2B3] leading-relaxed">
                        {tpl.tagline}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Live Full-Width Interactive Frame */}
            <div className="rounded-2xl border border-[#262E3F] overflow-hidden bg-[#0B0D12]">
              <div className="px-4 py-3 border-b border-[#262E3F] bg-[#151922] flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-mono text-[#98A2B3]">
                  Live template preview · {activeTemplateSpec.name} ({previewMode})
                </span>
                <Link
                  href={`/u/${activeTemplateSpec.sampleSlug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A3E635] hover:underline underline-offset-4 whitespace-nowrap"
                >
                  <span>Open full SSR page</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              <div className="max-h-[620px] overflow-y-auto">
                <TemplateRenderer
                  templateId={selectedTemplate}
                  data={basePortfolio}
                  theme={liveTheme}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Sample Portfolio Links */}
        <section
          id="examples"
          className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-8"
        >
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight font-display">
              Sample published portfolios
            </h2>
            <p className="text-sm text-[#98A2B3]">
              Explore server-rendered public URLs for each template style.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {TEMPLATE_SHOWCASE.map((item) => (
              <Card
                key={item.sampleSlug}
                className="flex flex-col justify-between gap-4 hover:border-[#4F46E5] transition-colors"
              >
                <div className="space-y-2">
                  <p className="text-xs font-mono text-[#A3E635]">
                    /u/{item.sampleSlug}
                  </p>
                  <h3 className="text-lg font-semibold text-[#E6E8EE]">
                    {item.name} Showcase
                  </h3>
                  <p className="text-sm text-[#98A2B3] leading-relaxed">
                    {item.tagline}
                  </p>
                </div>
                <div className="pt-4 border-t border-[#262E3F] flex items-center justify-between">
                  <span className="text-xs font-mono text-[#98A2B3]">
                    {item.defaultTheme.mode} mode
                  </span>
                  <Link
                    href={`/u/${item.sampleSlug}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#A3E635] hover:underline underline-offset-4"
                  >
                    <span>Visit portfolio</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* FAQ Accordion */}
        <section
          id="faq"
          className="border-t border-[#262E3F] mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-8"
        >
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight font-display">
            Frequently asked questions
          </h2>

          <div className="divide-y divide-[#262E3F] border-y border-[#262E3F]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-base font-medium text-[#E6E8EE]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-[#98A2B3] shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180 text-[#A3E635]' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-5 pr-8 text-sm text-[#98A2B3] leading-relaxed">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pb-20">
          <div
            className="rounded-2xl border border-[#262E3F] p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6"
            style={{
              backgroundImage:
                'linear-gradient(125deg, rgba(79, 70, 229, 0.22) 0%, #151922 65%)',
            }}
          >
            <div className="space-y-2 max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight font-display">
                Ship a portfolio that stays current with your commits
              </h2>
              <p className="text-sm sm:text-base text-[#98A2B3]">
                Preview your GitHub profile free — no account required until you publish.
              </p>
            </div>
            <Link
              href={`/preview/${encodeURIComponent(basePortfolio.profile.username)}`}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#A3E635] px-6 py-3 text-sm font-semibold text-[#0B0D12] hover:bg-[#BEF264] whitespace-nowrap transition-colors"
            >
              <span>Preview a Portfolio</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#262E3F] py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#98A2B3]">
          <p>GitFolio · Generated from public GitHub data.</p>
          <div className="flex items-center gap-5 font-mono">
            <Link href="/sitemap.xml" className="hover:text-[#E6E8EE]">
              sitemap.xml
            </Link>
            <Link href="/robots.txt" className="hover:text-[#E6E8EE]">
              robots.txt
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
