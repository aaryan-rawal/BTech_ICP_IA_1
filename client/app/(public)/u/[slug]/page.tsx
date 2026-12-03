import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPublicPortfolio } from '@/lib/publicApi';
import TemplateRenderer from '@/components/templates/TemplateRenderer';
import { sanitizePlainText } from '@/components/templates/shared/SafeText';

// Always render on request so publish, unpublish, and admin takedown reflect immediately
export const dynamic = 'force-dynamic';

/** React request-level cache prevents fetching GET /public/portfolios/:slug twice across generateMetadata + page. */
const loadPortfolio = cache(async (slug: string) => getPublicPortfolio(slug));

interface PublicPageProps {
  params: { slug: string };
}

export async function generateMetadata({
  params,
}: PublicPageProps): Promise<Metadata> {
  const portfolio = await loadPortfolio(params.slug);
  if (!portfolio) {
    return {
      title: 'Portfolio Not Found',
      robots: { index: false, follow: false },
    };
  }

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
  ).replace(/\/$/, '');
  const canonical = `${siteUrl}/u/${encodeURIComponent(portfolio.slug)}`;
  const ogImageUrl = `${canonical}/opengraph-image`;

  const name = sanitizePlainText(portfolio.profile.name);
  const username = sanitizePlainText(portfolio.profile.username);
  const headline = sanitizePlainText(portfolio.headline.value);
  const bio = sanitizePlainText(portfolio.bio.value);

  const title = `${name} (@${username}) — Portfolio`;
  const description = `${headline}${bio ? ` — ${bio}` : ''}`.slice(0, 158);

  return {
    title,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      type: 'profile',
      url: canonical,
      title,
      description,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${name} developer portfolio preview card`,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

/**
 * Server-rendered public portfolio route (/u/[slug]).
 * Unpublished (DRAFT/READY) and TAKEN_DOWN slugs return null from getPublicPortfolio
 * and trigger Next.js notFound() -> HTTP 404 (never 403).
 */
export default async function PublicPortfolioPage({ params }: PublicPageProps) {
  const portfolio = await loadPortfolio(params.slug);
  if (!portfolio) {
    notFound();
  }

  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
  ).replace(/\/$/, '');
  const canonical = `${siteUrl}/u/${encodeURIComponent(portfolio.slug)}`;

  // Safe JSON-LD Person structured data (escapes '<' to prevent script tag breakout)
  const personJsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: sanitizePlainText(portfolio.profile.name),
    alternateName: `@${sanitizePlainText(portfolio.profile.username)}`,
    description: sanitizePlainText(portfolio.headline.value),
    url: canonical,
    sameAs: [
      portfolio.profile.githubUrl,
      ...(portfolio.profile.blog ? [portfolio.profile.blog] : []),
    ],
  }).replace(/</g, '\\u003c');

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: personJsonLd }}
      />
      <main className="min-h-screen">
        <TemplateRenderer
          templateId={portfolio.templateId}
          data={portfolio}
          theme={portfolio.theme}
        />
      </main>
    </>
  );
}
