import React from 'react';
import { Document, Link, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer';

const h = React.createElement;

const styles = StyleSheet.create({
  page: {
    paddingTop: 26,
    paddingBottom: 24,
    paddingHorizontal: 32,
    fontFamily: 'Helvetica',
    fontSize: 9.5,
    lineHeight: 1.35,
    color: '#111827',
    backgroundColor: '#FFFFFF',
  },
  header: {
    marginBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#D1D5DB',
    paddingBottom: 8,
  },
  name: {
    fontSize: 18,
    fontFamily: 'Helvetica-Bold',
    color: '#111827',
    marginBottom: 2,
  },
  headline: {
    fontSize: 10.5,
    color: '#374151',
    marginBottom: 4,
  },
  linksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    fontSize: 8.5,
    color: '#4B5563',
  },
  link: {
    color: '#1D4ED8',
    textDecoration: 'none',
  },
  section: {
    marginTop: 9,
  },
  sectionTitle: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    color: '#1F2937',
    borderBottomWidth: 0.75,
    borderBottomColor: '#E5E7EB',
    paddingBottom: 2,
    marginBottom: 5,
  },
  bodyText: {
    fontSize: 9.2,
    color: '#1F2937',
  },
  itemBlock: {
    marginBottom: 6,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  itemTitle: {
    fontSize: 9.8,
    fontFamily: 'Helvetica-Bold',
    color: '#111827',
  },
  itemMeta: {
    fontSize: 8.5,
    color: '#4B5563',
  },
  itemSub: {
    fontSize: 8.5,
    color: '#4B5563',
    marginTop: 1,
  },
  itemDesc: {
    fontSize: 9,
    color: '#1F2937',
    marginTop: 2,
  },
  itemLinks: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
    fontSize: 8.2,
  },
});

function truncateText(text, maxLen) {
  if (!text) return '';
  const cleaned = String(text).replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1).trim()}…`;
}

function renderSectionBlock(section, idx) {
  if (!section || !Array.isArray(section.items) || section.items.length === 0) {
    return null;
  }

  const titleMap = {
    EXPERIENCE: 'Experience',
    EDUCATION: 'Education',
    ACHIEVEMENT: 'Achievements',
    SKILLS: 'Additional Skills',
    LINKS: 'Links',
  };

  return h(
    View,
    { key: `sec-${section.type}-${idx}`, style: styles.section },
    h(Text, { style: styles.sectionTitle }, titleMap[section.type] || section.type),
    ...section.items.slice(0, 4).map((item, itemIdx) => {
      const dateRange = [item.startDate, item.endDate].filter(Boolean).join(' – ');
      return h(
        View,
        { key: `item-${itemIdx}`, style: styles.itemBlock },
        h(
          View,
          { style: styles.itemHeader },
          h(
            Text,
            { style: styles.itemTitle },
            item.subtitle ? `${item.title} — ${item.subtitle}` : item.title
          ),
          dateRange ? h(Text, { style: styles.itemMeta }, dateRange) : null
        ),
        item.description
          ? h(Text, { style: styles.itemDesc }, truncateText(item.description, 210))
          : null,
        item.url
          ? h(
              View,
              { style: styles.itemLinks },
              h(Link, { src: item.url, style: styles.link }, item.url)
            )
          : null
      );
    })
  );
}

function createResumeDocument(portfolioData) {
  const profile = portfolioData?.profile || {};
  const name = profile.name || profile.username || 'Developer';
  const headline = portfolioData?.headline?.value || '';
  const bio = portfolioData?.bio?.value || '';

  const visibleProjects = (Array.isArray(portfolioData?.projects) ? portfolioData.projects : [])
    .filter((p) => p.visible)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .slice(0, 6);

  const languages = (Array.isArray(portfolioData?.languages) ? portfolioData.languages : [])
    .map((l) => `${l.name} (${l.percent}%)`)
    .join(', ');

  const sections = Array.isArray(portfolioData?.sections) ? portfolioData.sections : [];
  const skillsSections = sections.filter((s) => s.type === 'SKILLS');
  const experienceSections = sections.filter((s) => s.type === 'EXPERIENCE');
  const educationSections = sections.filter((s) => s.type === 'EDUCATION');
  const otherSections = sections.filter(
    (s) => s.type !== 'SKILLS' && s.type !== 'EXPERIENCE' && s.type !== 'EDUCATION'
  );

  const headerLinkItems = [];
  if (profile.location) {
    headerLinkItems.push(h(Text, { key: 'loc' }, profile.location));
  }
  if (profile.githubUrl) {
    headerLinkItems.push(h(Link, { key: 'gh', src: profile.githubUrl, style: styles.link }, profile.githubUrl));
  }
  if (profile.blog) {
    headerLinkItems.push(h(Link, { key: 'blog', src: profile.blog, style: styles.link }, profile.blog));
  }

  return h(
    Document,
    { title: `${name} - Resume`, author: name },
    h(
      Page,
      { size: 'A4', style: styles.page, wrap: false },
      // Header
      h(
        View,
        { style: styles.header },
        h(Text, { style: styles.name }, name),
        headline ? h(Text, { style: styles.headline }, truncateText(headline, 120)) : null,
        headerLinkItems.length > 0 ? h(View, { style: styles.linksRow }, ...headerLinkItems) : null
      ),
      // Bio / Summary
      bio
        ? h(
            View,
            { style: styles.section },
            h(Text, { style: styles.sectionTitle }, 'Summary'),
            h(Text, { style: styles.bodyText }, truncateText(bio, 420))
          )
        : null,
      // Technical Skills & Languages
      languages || skillsSections.length > 0
        ? h(
            View,
            { style: styles.section },
            h(Text, { style: styles.sectionTitle }, 'Technical Skills & Languages'),
            languages ? h(Text, { style: styles.bodyText }, `GitHub Stack: ${languages}`) : null,
            ...skillsSections.flatMap((sec, sIdx) =>
              (sec.items || []).slice(0, 3).map((item, iIdx) =>
                h(
                  Text,
                  { key: `sk-${sIdx}-${iIdx}`, style: styles.itemDesc },
                  item.description ? `${item.title}: ${item.description}` : item.title
                )
              )
            )
          )
        : null,
      // Featured / Visible Projects (up to 6)
      visibleProjects.length > 0
        ? h(
            View,
            { style: styles.section },
            h(Text, { style: styles.sectionTitle }, 'Selected Projects'),
            ...visibleProjects.map((proj, idx) => {
              const metaParts = [];
              if (proj.language) metaParts.push(proj.language);
              if (typeof proj.stars === 'number' && proj.stars > 0) metaParts.push(`${proj.stars} stars`);
              const tagsLine =
                Array.isArray(proj.tags) && proj.tags.length > 0 ? `Tags: ${proj.tags.join(', ')}` : '';

              const linkNodes = [];
              if (proj.repoUrl) {
                linkNodes.push(
                  h(Link, { key: 'repo', src: proj.repoUrl, style: styles.link }, `Source: ${proj.repoUrl}`)
                );
              }
              if (proj.liveUrl) {
                linkNodes.push(
                  h(Link, { key: 'live', src: proj.liveUrl, style: styles.link }, `Live: ${proj.liveUrl}`)
                );
              }

              return h(
                View,
                { key: `proj-${proj.repoId ?? idx}`, style: styles.itemBlock },
                h(
                  View,
                  { style: styles.itemHeader },
                  h(Text, { style: styles.itemTitle }, proj.title),
                  metaParts.length > 0
                    ? h(Text, { style: styles.itemMeta }, metaParts.join(' · '))
                    : null
                ),
                proj.description?.value
                  ? h(Text, { style: styles.itemDesc }, truncateText(proj.description.value, 220))
                  : null,
                tagsLine ? h(Text, { style: styles.itemSub }, tagsLine) : null,
                linkNodes.length > 0 ? h(View, { style: styles.itemLinks }, ...linkNodes) : null
              );
            })
          )
        : null,
      // Experience, Education, and other sections
      ...experienceSections.map((sec, idx) => renderSectionBlock(sec, idx)),
      ...educationSections.map((sec, idx) => renderSectionBlock(sec, idx)),
      ...otherSections.slice(0, 2).map((sec, idx) => renderSectionBlock(sec, idx))
    )
  );
}

/**
 * Generates a single-page, single-column ATS-friendly PDF resume Buffer.
 */
export async function buildResumePdf(portfolioData) {
  const doc = createResumeDocument(portfolioData || {});
  const pdfBuffer = await renderToBuffer(doc);
  return Buffer.isBuffer(pdfBuffer) ? pdfBuffer : Buffer.from(pdfBuffer);
}
