import {
  ArrowUpRight,
  Download,
  FolderGit2,
  Globe,
  MapPin,
  Star,
  Users,
} from 'lucide-react';
import type { PortfolioData } from '@shared/types';
import { getResumePdfUrl } from '@/lib/publicApi';
import {
  getReadableInkOnHex,
  resolveFontPair,
  rgbaFromHex,
  themeToCssVars,
} from '@/lib/theme';
import { LanguageDonut } from '@/components/charts/LanguageDonut';
import { ContributionHeatmap } from '@/components/charts/ContributionHeatmap';
import { ProjectCard } from '@/components/templates/shared/ProjectCard';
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

export interface BentoTemplateProps {
  data: PortfolioData;
  theme: PortfolioData['theme'];
}

/**
 * Bento Template: asymmetric 12-column grid of rounded gradient cards of varied sizes
 * including dedicated hero, snapshot metrics, about, language donut, contribution heatmap,
 * featured projects, extra sections, and contact/resume CTA cards.
 */
export function BentoTemplate({ data, theme }: BentoTemplateProps) {
  const visibleProjects = [...data.projects]
    .filter((p) => p.visible)
    .sort((a, b) => a.order - b.order);

  const isDark = theme.mode === 'dark';
  const fonts = resolveFontPair(theme.fontPair || 'jakarta-dm');
  const accentInk = getReadableInkOnHex(theme.accent);

  const canvasClass = isDark
    ? 'bg-[#0B0D12] text-[#E6E8EE]'
    : 'bg-[#F4F6FA] text-[#0F172A]';
  const cardSurface = isDark
    ? 'bg-[#151922] border-[#262E3F]'
    : 'bg-[#FFFFFF] border-[#E2E8F0]';
  const mutedText = isDark ? 'text-[#98A2B3]' : 'text-[#475569]';
  const dividerBorder = isDark ? 'border-[#262E3F]' : 'border-[#E2E8F0]';

  const githubHref = sanitizeExternalUrl(data.profile.githubUrl);
  const blogHref = sanitizeExternalUrl(data.profile.blog);
  const cleanName = sanitizePlainText(data.profile.name);
  const cleanUsername = sanitizePlainText(data.profile.username);
  const featuredStars = visibleProjects.reduce((sum, p) => sum + p.stars, 0);

  return (
    <article
      className={`min-h-full w-full overflow-x-hidden transition-colors duration-200 ${canvasClass}`}
      style={{ ...themeToCssVars(theme), fontFamily: fonts.body }}
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5">
          {/* Hero Identity Card (8 cols) */}
          <header
            className={`md:col-span-8 rounded-2xl border p-6 sm:p-8 flex flex-col justify-between gap-6 ${cardSurface}`}
            style={{
              backgroundImage: `radial-gradient(circle at 92% 12%, ${rgbaFromHex(
                theme.accent,
                isDark ? 0.22 : 0.13
              )} 0%, transparent 56%)`,
            }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <PortfolioAvatar
                src={data.profile.avatarUrl}
                name={cleanName}
                accent={theme.accent}
                sizeClass="h-20 w-20"
                roundedClass="rounded-2xl"
              />
              <div className="min-w-0 space-y-1">
                <p
                  className="text-xs font-mono font-medium truncate"
                  style={{ color: theme.accent }}
                >
                  @{cleanUsername}
                  {data.profile.location
                    ? ` · ${sanitizePlainText(data.profile.location)}`
                    : ''}
                </p>
                <h1
                  className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight"
                  style={{ fontFamily: fonts.heading }}
                >
                  {cleanName}
                </h1>
              </div>
            </div>

            <p
              className="text-lg sm:text-xl font-medium leading-snug max-w-2xl"
              style={{ fontFamily: fonts.heading }}
            >
              <SafeText text={data.headline.value} />
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <TrackedLink
                slug={data.slug}
                eventPayload={{ type: 'RESUME_DOWNLOAD' }}
                href={getResumePdfUrl(data.slug)}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] focus-visible:ring-offset-2"
                style={{ backgroundColor: theme.accent, color: accentInk }}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Download resume</span>
              </TrackedLink>

              {githubHref && (
                <a
                  href={githubHref}
                  target="_blank"
                  rel="noreferrer noopener"
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    isDark
                      ? 'border-[#262E3F] bg-[#0B0D12]/60 hover:bg-[#1C2230] text-[#E6E8EE]'
                      : 'border-[#CBD5E1] bg-slate-50 hover:bg-slate-100 text-slate-900'
                  }`}
                >
                  <span>GitHub</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
            </div>
          </header>

          {/* Metrics Card (4 cols) */}
          <aside
            className={`md:col-span-4 rounded-2xl border p-6 sm:p-7 flex flex-col justify-between gap-6 ${cardSurface}`}
          >
            <div className="space-y-4">
              <h2
                className="text-sm font-semibold tracking-tight"
                style={{ fontFamily: fonts.heading }}
              >
                GitHub Snapshot
              </h2>
              <dl className="grid grid-cols-2 gap-4">
                <div>
                  <dt className={`text-xs flex items-center gap-1.5 ${mutedText}`}>
                    <FolderGit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Public Repos
                  </dt>
                  <dd className="mt-1 text-2xl font-bold font-mono tabular-nums">
                    {data.profile.publicRepos.toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className={`text-xs flex items-center gap-1.5 ${mutedText}`}>
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    Followers
                  </dt>
                  <dd className="mt-1 text-2xl font-bold font-mono tabular-nums">
                    {data.profile.followers.toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className={`text-xs flex items-center gap-1.5 ${mutedText}`}>
                    <Star className="h-3.5 w-3.5" aria-hidden="true" />
                    Project Stars
                  </dt>
                  <dd className="mt-1 text-2xl font-bold font-mono tabular-nums">
                    {featuredStars.toLocaleString()}
                  </dd>
                </div>
                <div>
                  <dt className={`text-xs flex items-center gap-1.5 ${mutedText}`}>
                    <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                    Languages
                  </dt>
                  <dd className="mt-1 text-2xl font-bold font-mono tabular-nums">
                    {data.languages.length}
                  </dd>
                </div>
              </dl>
            </div>

            <div className={`pt-4 border-t text-xs space-y-1.5 ${dividerBorder} ${mutedText}`}>
              {data.profile.location && (
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <SafeText text={data.profile.location} />
                </p>
              )}
              {blogHref && (
                <a
                  href={blogHref}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1 hover:underline underline-offset-4 truncate max-w-full"
                  style={{ color: theme.accent }}
                >
                  <span className="truncate">
                    {blogHref.replace(/^https?:\/\//, '')}
                  </span>
                  <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                </a>
              )}
            </div>
          </aside>

          {/* About Card (5 cols) */}
          <section
            aria-labelledby="bento-about-title"
            className={`md:col-span-5 rounded-2xl border p-6 sm:p-7 flex flex-col justify-between gap-4 ${cardSurface}`}
          >
            <div className="space-y-3">
              <h2
                id="bento-about-title"
                className="text-lg font-semibold tracking-tight"
                style={{ fontFamily: fonts.heading }}
              >
                About
              </h2>
              <SafeText
                as="p"
                text={data.bio.value}
                className={`text-sm sm:text-[15px] leading-relaxed ${mutedText}`}
              />
            </div>
            {data.lastSyncedAt && (
              <p className={`text-xs font-mono ${mutedText}`}>
                Synced{' '}
                {new Date(data.lastSyncedAt).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </p>
            )}
          </section>

          {/* Language Donut Card (7 cols) */}
          <section
            aria-labelledby="bento-lang-title"
            className={`md:col-span-7 rounded-2xl border p-6 sm:p-7 space-y-4 ${cardSurface}`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2
                id="bento-lang-title"
                className="text-lg font-semibold tracking-tight"
                style={{ fontFamily: fonts.heading }}
              >
                Language Distribution
              </h2>
              <span className={`text-xs font-mono ${mutedText}`}>Top repositories</span>
            </div>
            <LanguageDonut languages={data.languages} theme={theme} compact />
          </section>

          {/* Contribution Heatmap Card (12 cols — hidden if undefined) */}
          {data.contributions && (
            <section
              aria-labelledby="bento-contrib-title"
              className={`md:col-span-12 rounded-2xl border p-6 sm:p-7 space-y-4 ${cardSurface}`}
            >
              <h2
                id="bento-contrib-title"
                className="text-lg font-semibold tracking-tight"
                style={{ fontFamily: fonts.heading }}
              >
                Contribution Activity
              </h2>
              <ContributionHeatmap contributions={data.contributions} theme={theme} />
            </section>
          )}

          {/* Projects Section Header */}
          <div className="md:col-span-12 pt-2 flex items-baseline justify-between gap-4">
            <h2
              className="text-xl sm:text-2xl font-bold tracking-tight"
              style={{ fontFamily: fonts.heading }}
            >
              Featured Projects
            </h2>
            <span className={`text-xs font-mono tabular-nums ${mutedText}`}>
              {visibleProjects.length} visible
            </span>
          </div>

          {visibleProjects.length === 0 ? (
            <div className={`md:col-span-12 rounded-2xl border p-6 text-sm ${cardSurface} ${mutedText}`}>
              No visible projects selected yet.
            </div>
          ) : (
            visibleProjects.map((project, idx) => {
              let spanClass = 'md:col-span-6';
              if (idx === 0) spanClass = 'md:col-span-7';
              else if (idx === 1) spanClass = 'md:col-span-5';
              else if (visibleProjects.length >= 5 && idx >= 2) spanClass = 'md:col-span-4';

              return (
                <div
                  key={project.repoId ?? `${project.title}-${idx}`}
                  className={spanClass}
                >
                  <ProjectCard
                    project={project}
                    slug={data.slug}
                    theme={theme}
                    variant="bento"
                    index={idx}
                    featuredSpan={idx === 0}
                    headingFont={fonts.heading}
                  />
                </div>
              );
            })
          )}

          {/* Extra Sections mapped into Bento Cards */}
          <SectionsBlock
            sections={data.sections}
            theme={theme}
            variant="bento"
            headingFont={fonts.heading}
          />

          {/* Contact / Resume CTA Card */}
          <section
            className="md:col-span-12 rounded-2xl border p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
            style={{
              borderColor: rgbaFromHex(theme.accent, 0.35),
              background: isDark
                ? `linear-gradient(120deg, ${rgbaFromHex(theme.accent, 0.16)} 0%, #151922 65%)`
                : `linear-gradient(120deg, ${rgbaFromHex(theme.accent, 0.1)} 0%, #FFFFFF 65%)`,
            }}
          >
            <div className="space-y-1.5">
              <h2
                className="text-xl font-bold tracking-tight"
                style={{ fontFamily: fonts.heading }}
              >
                One-page ATS-friendly resume
              </h2>
              <p className={`text-sm ${mutedText}`}>
                Download {cleanName}&rsquo;s curated GitHub portfolio and experience as a
                clean single-page PDF.
              </p>
            </div>

            <TrackedLink
              slug={data.slug}
              eventPayload={{ type: 'RESUME_DOWNLOAD' }}
              href={getResumePdfUrl(data.slug)}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] focus-visible:ring-offset-2"
              style={{ backgroundColor: theme.accent, color: accentInk }}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download resume</span>
            </TrackedLink>
          </section>
        </div>

        {/* Mandatory Footer */}
        <footer
          className={`mt-10 pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-2 text-xs ${dividerBorder} ${mutedText}`}
        >
          <p>Generated from public GitHub data.</p>
          <p className="font-mono">@{cleanUsername}</p>
        </footer>
      </div>
    </article>
  );
}
