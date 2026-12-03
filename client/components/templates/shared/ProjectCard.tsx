import { ArrowUpRight, Star } from 'lucide-react';
import type { PortfolioData, Project } from '@shared/types';
import { rgbaFromHex } from '@/lib/theme';
import { SafeText, sanitizeExternalUrl, sanitizePlainText } from './SafeText';
import { PortfolioProjectImage, TrackedLink } from './TrackedLink';

export interface ProjectCardProps {
  project: Project;
  slug: string;
  theme: PortfolioData['theme'];
  variant: 'minimal' | 'bento';
  index: number;
  featuredSpan?: boolean;
  headingFont?: string;
}

export function getProjectTrackingId(project: Project): string {
  return project.repoId !== null ? String(project.repoId) : project.title;
}

export function ProjectCard({
  project,
  slug,
  theme,
  variant,
  index,
  featuredSpan = false,
  headingFont,
}: ProjectCardProps) {
  const isDark = theme.mode === 'dark';
  const mutedText = isDark ? 'text-[#98A2B3]' : 'text-slate-600';
  const liveHref = sanitizeExternalUrl(project.liveUrl);
  const repoHref = sanitizeExternalUrl(project.repoUrl);
  const projectId = getProjectTrackingId(project);
  const cleanTitle = sanitizePlainText(project.title);

  if (variant === 'minimal') {
    const ruleBorder = isDark ? 'border-[#232938]' : 'border-[#E6E8EC]';
    return (
      <li className="py-8 first:pt-2 last:pb-2 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-3">
            <span
              className="text-xs font-mono tabular-nums shrink-0"
              style={{ color: theme.accent }}
            >
              {String(index + 1).padStart(2, '0')}.
            </span>
            <h3
              className="text-xl font-semibold tracking-tight"
              style={{ fontFamily: headingFont }}
            >
              {cleanTitle}
            </h3>
          </div>

          <div className={`flex items-center gap-3 text-xs font-mono tabular-nums ${mutedText}`}>
            {project.language && <SafeText text={project.language} />}
            {project.language && <span aria-hidden="true">·</span>}
            <span className="inline-flex items-center gap-1">
              <Star className="h-3.5 w-3.5" aria-hidden="true" />
              {project.stars.toLocaleString()}
            </span>
          </div>
        </div>

        {project.image && index < 2 && (
          <div className={`overflow-hidden rounded-lg border ${ruleBorder}`}>
            <PortfolioProjectImage
              src={project.image}
              title={cleanTitle}
              accent={theme.accent}
              mode={theme.mode}
              className="aspect-[21/9] w-full"
            />
          </div>
        )}

        <SafeText
          as="p"
          text={project.description.value}
          className={`text-[15px] leading-relaxed ${mutedText}`}
        />

        <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
          <p className={`text-xs font-mono ${mutedText}`}>
            {project.tags.map((t) => sanitizePlainText(t)).filter(Boolean).join(' · ')}
          </p>

          <div className="flex items-center gap-4 text-sm font-medium">
            {liveHref && (
              <TrackedLink
                slug={slug}
                eventPayload={{ type: 'PROJECT_CLICK', projectId }}
                href={liveHref}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1 hover:underline underline-offset-4 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] rounded"
                style={{ color: theme.accent }}
              >
                <span>Live demo</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </TrackedLink>
            )}
            {repoHref && (
              <TrackedLink
                slug={slug}
                eventPayload={{ type: 'PROJECT_CLICK', projectId }}
                href={repoHref}
                target="_blank"
                rel="noreferrer noopener"
                className={`inline-flex items-center gap-1 hover:underline underline-offset-4 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] rounded ${
                  isDark ? 'text-[#E6E8EE]' : 'text-slate-900'
                }`}
              >
                <span>Source</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </TrackedLink>
            )}
          </div>
        </div>
      </li>
    );
  }

  // Bento card variant
  const cardSurface = isDark
    ? 'bg-[#151922] border-[#262E3F]'
    : 'bg-[#FFFFFF] border-[#E2E8F0]';
  const dividerBorder = isDark ? 'border-[#262E3F]' : 'border-[#E2E8F0]';

  return (
    <div
      className={`h-full rounded-2xl border overflow-hidden flex flex-col justify-between transition-colors ${cardSurface}`}
      style={
        featuredSpan
          ? {
              backgroundImage: `linear-gradient(155deg, ${rgbaFromHex(
                theme.accent,
                isDark ? 0.15 : 0.08
              )} 0%, transparent 56%)`,
            }
          : undefined
      }
    >
      <div>
        {project.image && (
          <PortfolioProjectImage
            src={project.image}
            title={cleanTitle}
            accent={theme.accent}
            mode={theme.mode}
            className={featuredSpan ? 'aspect-[16/8] w-full' : 'aspect-video w-full'}
          />
        )}
        <div className="p-6 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <h3
              className="text-lg font-semibold tracking-tight"
              style={{ fontFamily: headingFont }}
            >
              {cleanTitle}
            </h3>
            <span
              className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums shrink-0 ${mutedText}`}
            >
              <Star className="h-3.5 w-3.5" aria-hidden="true" />
              {project.stars.toLocaleString()}
            </span>
          </div>

          <SafeText
            as="p"
            text={project.description.value}
            className={`text-sm leading-relaxed ${mutedText}`}
          />
        </div>
      </div>

      <div
        className={`px-6 py-4 border-t flex flex-wrap items-center justify-between gap-3 ${dividerBorder}`}
      >
        <p className={`text-xs font-mono truncate max-w-[68%] ${mutedText}`}>
          {[project.language, ...project.tags.slice(0, 3)]
            .map((t) => sanitizePlainText(t))
            .filter(Boolean)
            .join(' · ')}
        </p>

        <div className="flex items-center gap-3 text-xs font-semibold">
          {liveHref && (
            <TrackedLink
              slug={slug}
              eventPayload={{ type: 'PROJECT_CLICK', projectId }}
              href={liveHref}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 hover:underline underline-offset-4 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] rounded"
              style={{ color: theme.accent }}
            >
              <span>Live</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </TrackedLink>
          )}
          {repoHref && (
            <TrackedLink
              slug={slug}
              eventPayload={{ type: 'PROJECT_CLICK', projectId }}
              href={repoHref}
              target="_blank"
              rel="noreferrer noopener"
              className={`inline-flex items-center gap-1 hover:underline underline-offset-4 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3E635] rounded ${
                isDark ? 'text-[#E6E8EE]' : 'text-slate-900'
              }`}
            >
              <span>Repo</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </TrackedLink>
          )}
        </div>
      </div>
    </div>
  );
}
