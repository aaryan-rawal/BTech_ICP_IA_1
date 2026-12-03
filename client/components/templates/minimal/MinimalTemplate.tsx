import { Download, MapPin } from 'lucide-react';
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

export interface MinimalTemplateProps {
  data: PortfolioData;
  theme: PortfolioData['theme'];
}

/**
 * Minimal Template: single-column editorial monograph with generous whitespace,
 * Fraunces serif headings, hairline rules, and numbered project entries.
 * Pure component of (data, theme) — never fetches data.
 */
export function MinimalTemplate({ data, theme }: MinimalTemplateProps) {
  const visibleProjects = [...data.projects]
    .filter((p) => p.visible)
    .sort((a, b) => a.order - b.order);

  const isDark = theme.mode === 'dark';
  const fonts = resolveFontPair(theme.fontPair || 'fraunces-dm');
  const displayFont =
    theme.fontPair === 'jetbrains-mono' || theme.fontPair === 'mono'
      ? fonts.heading
      : 'var(--font-fraunces), Georgia, Cambria, serif';

  const accentInk = getReadableInkOnHex(theme.accent);
  const pageClass = isDark
    ? 'bg-[#0B0D12] text-[#E6E8EE]'
    : 'bg-[#FFFFFF] text-[#111318]';
  const mutedText = isDark ? 'text-[#98A2B3]' : 'text-[#525866]';
  const ruleBorder = isDark ? 'border-[#232938]' : 'border-[#E6E8EC]';
  const panelBg = isDark ? 'bg-[#121620]' : 'bg-[#F8F9FB]';

  const githubHref = sanitizeExternalUrl(data.profile.githubUrl);
  const blogHref = sanitizeExternalUrl(data.profile.blog);
  const cleanName = sanitizePlainText(data.profile.name);
  const cleanUsername = sanitizePlainText(data.profile.username);

  return (
    <article
      className={`min-h-full w-full overflow-x-hidden transition-colors duration-200 ${pageClass}`}
      style={{ ...themeToCssVars(theme), fontFamily: fonts.body }}
    >
      <div className="mx-auto max-w-3xl px-5 sm:px-8 py-12 sm:py-20 space-y-16 sm:space-y-20">
        {/* Editorial Masthead */}
        <header className={`pb-12 border-b ${ruleBorder} space-y-8`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-center gap-4 min-w-0">
              <PortfolioAvatar
                src={data.profile.avatarUrl}
                name={cleanName}
                accent={theme.accent}
                sizeClass="h-16 w-16"
                roundedClass="rounded-full"
              />
              <div className="min-w-0">
                <h1
                  className="text-3xl sm:text-4xl font-semibold tracking-tight leading-tight"
                  style={{ fontFamily: displayFont }}
                >
                  {cleanName}
                </h1>
                <p className={`mt-1 text-sm font-mono truncate ${mutedText}`}>
                  @{cleanUsername}
                  {data.profile.location
                    ? ` · ${sanitizePlainText(data.profile.location)}`
                    : ''}
                </p>
              </div>
            </div>

            <TrackedLink
              slug={data.slug}
              eventPayload={{ type: 'RESUME_DOWNLOAD' }}
              href={getResumePdfUrl(data.slug)}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center justify-center gap-2 self-start sm:self-center rounded-lg px-4 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] focus-visible:ring-offset-2"
              style={{ backgroundColor: theme.accent, color: accentInk }}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download resume</span>
            </TrackedLink>
          </div>

          <p
            className="text-xl sm:text-2xl leading-snug tracking-tight max-w-2xl"
            style={{ fontFamily: displayFont }}
          >
            <SafeText text={data.headline.value} />
          </p>

          <SafeText
            as="p"
            text={data.bio.value}
            className={`text-base leading-relaxed max-w-2xl ${mutedText}`}
          />

          <div
            className={`flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-mono tabular-nums ${mutedText}`}
          >
            <span>{data.profile.publicRepos.toLocaleString()} public repos</span>
            <span aria-hidden="true">·</span>
            <span>{data.profile.followers.toLocaleString()} followers</span>
            {data.profile.location && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <SafeText text={data.profile.location} />
                </span>
              </>
            )}
            {githubHref && (
              <>
                <span aria-hidden="true">·</span>
                <a
                  href={githubHref}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="underline underline-offset-4 hover:opacity-80"
                  style={{ color: theme.accent }}
                >
                  GitHub
                </a>
              </>
            )}
            {blogHref && (
              <>
                <span aria-hidden="true">·</span>
                <a
                  href={blogHref}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="underline underline-offset-4 hover:opacity-80"
                  style={{ color: theme.accent }}
                >
                  Website
                </a>
              </>
            )}
          </div>
        </header>

        {/* Selected Projects */}
        <section aria-labelledby="minimal-projects-title" className="space-y-8">
          <div className="flex items-baseline justify-between gap-4">
            <h2
              id="minimal-projects-title"
              className="text-2xl font-semibold tracking-tight"
              style={{ fontFamily: displayFont }}
            >
              Selected Works
            </h2>
            <span className={`text-xs font-mono tabular-nums ${mutedText}`}>
              {visibleProjects.length}{' '}
              {visibleProjects.length === 1 ? 'repository' : 'repositories'}
            </span>
          </div>

          {visibleProjects.length === 0 ? (
            <p className={`text-sm ${mutedText}`}>No visible projects selected.</p>
          ) : (
            <ol
              className={`divide-y ${
                isDark ? 'divide-[#232938]' : 'divide-[#E6E8EC]'
              }`}
            >
              {visibleProjects.map((project, index) => (
                <ProjectCard
                  key={project.repoId ?? `${project.title}-${index}`}
                  project={project}
                  slug={data.slug}
                  theme={theme}
                  variant="minimal"
                  index={index}
                  headingFont={displayFont}
                />
              ))}
            </ol>
          )}
        </section>

        {/* Language Breakdown */}
        <section
          aria-labelledby="minimal-languages-title"
          className={`pt-12 border-t ${ruleBorder} space-y-6`}
        >
          <h2
            id="minimal-languages-title"
            className="text-2xl font-semibold tracking-tight"
            style={{ fontFamily: displayFont }}
          >
            Languages
          </h2>
          <div className={`rounded-xl p-6 ${panelBg}`}>
            <LanguageDonut languages={data.languages} theme={theme} />
          </div>
        </section>

        {/* Contributions Heatmap — omitted completely if contributions is undefined */}
        {data.contributions && (
          <section
            aria-labelledby="minimal-contrib-title"
            className={`pt-12 border-t ${ruleBorder} space-y-6`}
          >
            <h2
              id="minimal-contrib-title"
              className="text-2xl font-semibold tracking-tight"
              style={{ fontFamily: displayFont }}
            >
              Contribution Activity
            </h2>
            <ContributionHeatmap contributions={data.contributions} theme={theme} />
          </section>
        )}

        {/* Experience, Education, Achievements, Skills, Links */}
        <SectionsBlock
          sections={data.sections}
          theme={theme}
          variant="minimal"
          headingFont={displayFont}
        />

        {/* Mandatory Footer */}
        <footer
          className={`pt-10 border-t ${ruleBorder} flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${mutedText}`}
        >
          <p>Generated from public GitHub data.</p>
          <p className="font-mono">
            <span
              aria-hidden="true"
              className="inline-block h-1.5 w-1.5 rounded-full mr-2 align-middle"
              style={{ backgroundColor: rgbaFromHex(theme.accent, 0.85) }}
            />
            {cleanName}
          </p>
        </footer>
      </div>
    </article>
  );
}
