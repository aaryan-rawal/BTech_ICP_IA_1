import type { MetadataRoute } from 'next';
import { getPublishedSlugs } from '@/lib/publicApi';

export const revalidate = 300;

/** Dynamically emits sitemap.xml with the landing page and every PUBLISHED /u/[slug] URL. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
  ).replace(/\/$/, '');

  const slugs = await getPublishedSlugs();

  const entries: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
  ];

  for (const item of slugs) {
    entries.push({
      url: `${siteUrl}/u/${encodeURIComponent(item.slug)}`,
      lastModified: item.updatedAt ? new Date(item.updatedAt) : new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    });
  }

  return entries;
}
