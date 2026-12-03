'use client';

import { useState, type AnchorHTMLAttributes, type ReactNode } from 'react';
import { Code2 } from 'lucide-react';
import { trackPublicEvent, type TrackablePublicEvent } from '@/lib/track';
import { rgbaFromHex } from '@/lib/theme';

export interface TrackedLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  slug: string;
  eventPayload: TrackablePublicEvent;
  children: ReactNode;
}

/**
 * Thin client wrapper around <a> so SSR templates can stay mostly Server Components
 * while firing POST /public/portfolios/:slug/events on resume downloads and project clicks.
 */
export function TrackedLink({
  slug,
  eventPayload,
  onClick,
  children,
  ...props
}: TrackedLinkProps) {
  return (
    <a
      {...props}
      onClick={(e) => {
        trackPublicEvent(slug, eventPayload);
        onClick?.(e);
      }}
    >
      {children}
    </a>
  );
}

/** Resilient avatar with required alt text and initials fallback if GitHub avatar fails to load. */
export function PortfolioAvatar({
  src,
  name,
  accent,
  sizeClass = 'h-16 w-16',
  roundedClass = 'rounded-full',
}: {
  src: string;
  name: string;
  accent: string;
  sizeClass?: string;
  roundedClass?: string;
}) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={`${name} avatar`}
        className={`${sizeClass} ${roundedClass} shrink-0 flex items-center justify-center font-semibold text-base select-none`}
        style={{
          backgroundColor: rgbaFromHex(accent, 0.16),
          color: accent,
          border: `1px solid ${rgbaFromHex(accent, 0.35)}`,
        }}
      >
        {initials || 'GH'}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${name} GitHub avatar`}
      referrerPolicy="no-referrer"
      loading="eager"
      onError={() => setFailed(true)}
      className={`${sizeClass} ${roundedClass} shrink-0 object-cover`}
    />
  );
}

/** Resilient project preview image with alt text and styled fallback container. */
export function PortfolioProjectImage({
  src,
  title,
  accent,
  mode,
  className = 'aspect-video w-full',
}: {
  src?: string;
  title: string;
  accent: string;
  mode: 'light' | 'dark';
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        aria-hidden="true"
        className={`${className} flex flex-col items-center justify-center gap-2 px-6 text-center`}
        style={{
          background:
            mode === 'dark'
              ? `linear-gradient(135deg, ${rgbaFromHex(accent, 0.18)} 0%, rgba(21,25,34,0.95) 100%)`
              : `linear-gradient(135deg, ${rgbaFromHex(accent, 0.12)} 0%, rgba(241,245,249,0.95) 100%)`,
        }}
      >
        <Code2 className="h-6 w-6 opacity-75" style={{ color: accent }} />
        <span
          className={`text-xs font-medium truncate max-w-full ${
            mode === 'dark' ? 'text-[#E6E8EE]/80' : 'text-slate-700'
          }`}
        >
          {title}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${title} project preview`}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={`${className} object-cover`}
    />
  );
}
