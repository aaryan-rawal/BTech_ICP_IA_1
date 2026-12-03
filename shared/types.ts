export type Editable<T> = { value: T; isEdited: boolean };
export interface Project {
  repoId: number | null; title: string; description: Editable<string>; tags: string[];
  liveUrl?: string; repoUrl?: string; image?: string; stars: number; language?: string;
  featured: boolean; visible: boolean; order: number; score: number;
  missing?: boolean; lowConfidence?: boolean;
}
export interface SectionItem { title: string; subtitle?: string; startDate?: string; endDate?: string; description?: string; url?: string }
export interface Section { type: 'EXPERIENCE'|'EDUCATION'|'ACHIEVEMENT'|'SKILLS'|'LINKS'; items: SectionItem[] }
export interface PortfolioData {
  slug: string;
  status: 'DRAFT'|'GENERATING'|'READY'|'FAILED'|'PUBLISHED'|'TAKEN_DOWN';
  profile: { name: string; username: string; avatarUrl: string; location?: string; blog?: string; followers: number; publicRepos: number; githubUrl: string };
  headline: Editable<string>; bio: Editable<string>;
  projects: Project[];
  languages: { name: string; bytes: number; percent: number }[];
  contributions?: { total: number; weeks: { days: { date: string; count: number }[] }[] };
  sections: Section[];
  templateId: 'minimal'|'bento'|'terminal';
  theme: { accent: string; mode: 'light'|'dark'; fontPair: string };
  lastSyncedAt?: string;
}
export interface SnapshotRepo { id: number; name: string; description: string|null; homepage: string|null; stars: number; forks: number; language: string|null; topics: string[]; isFork: boolean; archived: boolean; size: number; pushedAt: string; readmeExcerpt: string|null; etag: string|null }
export interface SnapshotData { githubUsername: string; profile: PortfolioData['profile'] & { bio?: string|null }; repos: SnapshotRepo[]; languages: Record<string, number>; contributions?: PortfolioData['contributions']; etags: Record<string, string>; fetchedAt: string; expiresAt: string }
