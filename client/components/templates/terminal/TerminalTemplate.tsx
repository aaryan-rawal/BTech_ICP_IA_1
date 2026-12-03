'use client';

import { useEffect, useState } from 'react';
import { ArrowUpRight, Download, Star } from 'lucide-react';
import type { PortfolioData } from '@shared/types';
import { getResumePdfUrl } from '@/lib/publicApi';
import {
  getReadableInkOnHex,
  rgbaFromHex,
  themeToCssVars,
} from '@/lib/theme';
import { LanguageDonut } from '@/components/charts/LanguageDonut';
import { ContributionHeatmap } from '@/components/charts/ContributionHeatmap';
import { getProjectTrackingId } from '@/components/templates/shared/ProjectCard';
import {
  SafeText,
  sanitizeExternalUrl,
  sanitizePlainText,
} from '@/components/templates/shared/SafeText';
import { SectionsBlock } from '@/components/templates/shared/SectionsBlock';
import {
  PortfolioAvatar,
  TrackedLink,
} from '@/components/templates/shared/TrackedLink';

export interface TerminalTemplateProps {
  data: PortfolioData;
  theme: PortfolioData['theme'];
}

/**
 * Terminal Template: monospace developer shell with typed-text hero animation,
 * blinking cursor, ASCII dividers, and projects presented as inspectable commands/files.
 * Pure component of (data, theme) — never fetches data.
 */
export function TerminalTemplate({ data, theme }: TerminalTemplateProps) {
  const visibleProjects = [...data.projects]
    .filter((p) => p.visible)
    .sort((a, b) => a.order - b.order);

  const [selectedIdx, setSelectedIdx] = useState(0);

  const cleanName = sanitizePlainText(data.profile.name);
  const cleanUsername = sanitizePlainText(data.profile.username);
  const cleanHeadline = sanitizePlainText(data.headline.value);
  const introLine = `${cleanName} — ${cleanHeadline}`;

  // Typed-text hero animation starts complete on SSR so content is immediately readable & SEO-indexable
  const [typedChars, setTypedChars] = useState(introLine.length);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setTypedChars(introLine.length);
      return;
    }

    setTypedChars(0);
    let cursor = 0;
    const timer = window.setInterval(() => {
      cursor += 2;
      if (cursor >= introLine.length) {
        setTypedChars(introLine.length);
        window.clearInterval(timer);
      } else {
        setTypedChars(cursor);
      }
    }, 18);

    return () => window.clearInterval(timer);
  }, [introLine]);

  const isDark = theme.mode === 'dark';
  const accentInk = getReadableInkOnHex(theme.accent);
  const canvasClass = isDark
    ? 'bg-[#080A0F] text-[#E6E8EE]'
    : 'bg-[#F5F7FA] text-[#111827]';
  const panelClass = isDark
    ? 'bg-[#0F131B] border-[#242C3D]'
    : 'bg-[#FFFFFF] border-[#CBD5E1]';
  const headerBarClass = isDark
    ? 'border-[#242C3D] bg-[#141925] text-[#98A2B3]'
    : 'border-[#CBD5E1] bg-[#E2E8F0]/70 text-[#475569]';
  const dividerBorder = isDark ? 'border-[#242C3D]' : 'border-[#CBD5E1]';
  const mutedText = isDark ? 'text-[#8E98AB]' : 'text-[#4B5563]';
  const asciiColor = isDark ? 'text-[#2C3548]' : 'text-[#CBD5E1]';

  const githubHref = sanitizeExternalUrl(data.profile.githubUrl);
  const blogHref = sanitizeExternalUrl(data.profile.blog);
  const safeSelectedIdx =
    selectedIdx < visibleProjects.length ? selectedIdx : 0;
  const activeProject = visibleProjects[safeSelectedIdx];
  const promptPrefix = `${cleanUsername}@github:~$`;

  return (
    <article
      className={`min-h-full w-full overflow-x-hidden font-mono transition-colors duration-200 ${canvasClass}`}
      style={{
        ...themeToCssVars(theme),
        fontFamily: 'var(--font-jetbrains), ui-monospace, SFMono-Regular, monospace',
      }}
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
        {/* Shell Hero Window */}
        <header className={`rounded-xl border overflow-hidden ${panelClass}`}>
          <div
            className={`px-4 py-2.5 border-b flex items-center justify-between gap-4 text-xs ${headerBarClass}`}
          >
            <span className="truncate">
              session: {cleanUsername} — /u/{data.slug}
            </span>
            <span className="shrink-0 tabular-nums">
              repos:{data.profile.publicRepos} · followers:{data.profile.followers}
            </span>
          </div>

          <div className="p-5 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
              <div className="space-y-3 min-w-0 flex-1">
                <p className="text-xs sm:text-sm" style={{ color: theme.accent }}>
                  {promptPrefix} whoami --verbose
                </p>
                <h1 className="text-xl sm:text-2xl font-bold leading-snug tracking-tight">
                  <span>{introLine.slice(0, typedChars)}</span>
                  <span
                    aria-hidden="true"
                    className="inline-block w-2.5 h-5 align-middle ml-1 animate-cursor-blink"
                    style={{ backgroundColor: theme.accent }}
                  />
                </h1>
                <SafeText
                  as="p"
                  text={data.bio.value}
                  className={`text-sm leading-relaxed max-w-2xl ${mutedText}`}
                />
              </div>

              <PortfolioAvatar
                src={data.profile.avatarUrl}
                name={cleanName}
                accent={theme.accent}
                sizeClass="h-16 w-16 sm:h-20 sm:w-20"
                roundedClass="rounded-lg"
              />
            </div>

            <div
              className={`pt-4 border-t flex flex-wrap items-center justify-between gap-4 ${dividerBorder}`}
            >
              <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-xs ${mutedText}`}>
                {data.profile.location && (
                  <span>loc={sanitizePlainText(data.profile.location)}</span>
                )}
                {githubHref && (
                  <a
                    href={githubHref}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="underline underline-offset-4 hover:opacity-80"
                    style={{ color: theme.accent }}
                  >
                    github.com/{cleanUsername}
                  </a>
                )}
                {blogHref && (
                  <a
                    href={blogHref}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="underline underline-offset-4 hover:opacity-80"
                    style={{ color: theme.accent }}
                  >
                    {blogHref.replace(/^https?:\/\//, '')}
                  </a>
                )}
              </div>

              <TrackedLink
                slug={data.slug}
                eventPayload={{ type: 'RESUME_DOWNLOAD' }}
                href={getResumePdfUrl(data.slug)}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] focus-visible:ring-offset-2"
                style={{ backgroundColor: theme.accent, color: accentInk }}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download resume</span>
              </TrackedLink>
            </div>
          </div>
        </header>

        {/* ASCII Divider */}
        <div
          aria-hidden="true"
          className={`text-xs overflow-hidden whitespace-nowrap select-none ${asciiColor}`}
        >
          +------------------------------------------------------------------------------------------------------------+
        </div>

        {/* Projects as Interactive Files / Commands */}
        <section aria-labelledby="terminal-projects-title" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="terminal-projects-title"
              className="text-sm sm:text-base font-semibold"
              style={{ color: theme.accent }}
            >
              {promptPrefix} ls -la ./projects
            </h2>
            <span className={`text-xs tabular-nums ${mutedText}`}>
              total {visibleProjects.length}
            </span>
          </div>

          {visibleProjects.length === 0 ? (
            <p className={`text-sm ${mutedText}`}>No visible repositories found.</p>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* File List */}
              <div className={`lg:col-span-5 rounded-xl border p-3 space-y-1 ${panelClass}`}>
                {visibleProjects.map((project, idx) => {
                  const isActive = idx === safeSelectedIdx;
                  const cleanTitle = sanitizePlainText(project.title);
                  const fileSlug = cleanTitle
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')
                    .replace(/^-|-$/g, '');
                  return (
                    <button
                      key={project.repoId ?? `${cleanTitle}-${idx}`}
                      type="button"
                      onClick={() => setSelectedIdx(idx)}
                      className={`w-full text-left rounded-lg px-3 py-2.5 text-xs transition-colors cursor-pointer flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] ${
                        isActive
                          ? ''
                          : isDark
                          ? 'hover:bg-white/[0.04]'
                          : 'hover:bg-slate-900/[0.04]'
                      }`}
                      style={
                        isActive
                          ? {
                              backgroundColor: rgbaFromHex(
                                theme.accent,
                                isDark ? 0.16 : 0.12
                              ),
                              color: isDark ? '#FFFFFF' : '#0F172A',
                            }
                          : undefined
                      }
                    >
                      <span className="truncate font-medium">
                        <span style={{ color: theme.accent }} aria-hidden="true">
                          {isActive ? '>' : ' '}
                        </span>{' '}
                        {fileSlug || 'repo'}/
                      </span>
                      <span className={`shrink-0 tabular-nums ${mutedText}`}>
                        ★ {project.stars.toLocaleString()}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active File Detail Pane */}
              {activeProject && (
                <div
                  className={`lg:col-span-7 rounded-xl border p-5 sm:p-6 flex flex-col justify-between gap-5 ${panelClass}`}
                >
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-xs break-all" style={{ color: theme.accent }}>
                        $ cat ./projects/
                        {sanitizePlainText(activeProject.title)
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')}
                        /README.md
                      </p>
                      <span
                        className={`inline-flex items-center gap-1 text-xs tabular-nums ${mutedText}`}
                      >
                        <Star className="h-3.5 w-3.5" aria-hidden="true" />
                        {activeProject.stars.toLocaleString()}
                      </span>
                    </div>

                    <h3 className="text-xl font-bold">
                      <SafeText text={activeProject.title} />
                    </h3>

                    <SafeText
                      as="p"
                      text={activeProject.description.value}
                      className={`text-sm leading-relaxed ${mutedText}`}
                    />

                    <div className={`text-xs space-y-1 pt-1 ${mutedText}`}>
                      {activeProject.language && (
                        <p>
                          lang:{' '}
                          <span className={isDark ? 'text-[#E6E8EE]' : 'text-slate-900'}>
                            <SafeText text={activeProject.language} />
                          </span>
                        </p>
                      )}
                      {activeProject.tags.length > 0 && (
                        <p>
                          tags:{' '}
                          <span className={isDark ? 'text-[#E6E8EE]' : 'text-slate-900'}>
                            {activeProject.tags
                              .map((t) => sanitizePlainText(t))
                              .filter(Boolean)
                              .join(', ')}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div
                    className={`pt-4 border-t flex flex-wrap items-center gap-4 text-xs font-semibold ${dividerBorder}`}
                  >
                    {sanitizeExternalUrl(activeProject.liveUrl) && (
                      <TrackedLink
                        slug={data.slug}
                        eventPayload={{
                          type: 'PROJECT_CLICK',
                          projectId: getProjectTrackingId(activeProject),
                        }}
                        href={sanitizeExternalUrl(activeProject.liveUrl)!}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-1 hover:underline underline-offset-4"
                        style={{ color: theme.accent }}
                      >
                        <span>open --live</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </TrackedLink>
                    )}
                    {sanitizeExternalUrl(activeProject.repoUrl) && (
                      <TrackedLink
                        slug={data.slug}
                        eventPayload={{
                          type: 'PROJECT_CLICK',
                          projectId: getProjectTrackingId(activeProject),
                        }}
                        href={sanitizeExternalUrl(activeProject.repoUrl)!}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-1 hover:underline underline-offset-4"
                      >
                        <span>git clone --repo</span>
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </TrackedLink>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Languages & Contributions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <section
            aria-labelledby="terminal-lang-title"
            className={`${
              data.contributions ? 'lg:col-span-5' : 'lg:col-span-12'
            } rounded-xl border p-5 sm:p-6 space-y-4 ${panelClass}`}
          >
            <h2
              id="terminal-lang-title"
              className="text-sm font-semibold"
              style={{ color: theme.accent }}
            >
              $ stats --languages
            </h2>
            <LanguageDonut languages={data.languages} theme={theme} compact />
          </section>

          {data.contributions && (
            <section
              aria-labelledby="terminal-contrib-title"
              className={`lg:col-span-7 rounded-xl border p-5 sm:p-6 space-y-4 ${panelClass}`}
            >
              <h2
                id="terminal-contrib-title"
                className="text-sm font-semibold"
                style={{ color: theme.accent }}
              >
                $ git log --graph --year
              </h2>
              <ContributionHeatmap contributions={data.contributions} theme={theme} />
            </section>
          )}
        </div>

        {/* Extra Sections */}
        <SectionsBlock
          sections={data.sections}
          theme={theme}
          variant="terminal"
        />

        {/* Mandatory Footer */}
        <footer
          className={`pt-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${dividerBorder} ${mutedText}`}
        >
          <p>Generated from public GitHub data.</p>
          <p>exit 0</p>
        </footer>
      </div>
    </article>
  );
}
