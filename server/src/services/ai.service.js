import fs from 'node:fs/promises';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { aiBioSchema, aiProjectSchema } from '../../../shared/schemas.js';
import { cleanReadme, isLikelyEnglish, stripHtml } from './readme.service.js';

const MAX_README_PROMPT_CHARS = 6000;
const DESCRIBE_PROMPT_URL = new URL('../../prompts/describe-project.md', import.meta.url);
const BIO_PROMPT_URL = new URL('../../prompts/write-bio.md', import.meta.url);

const promptCache = new Map();

async function loadPromptTemplate(fileUrl) {
  const key = fileUrl.href;
  if (promptCache.has(key)) return promptCache.get(key);
  const content = await fs.readFile(fileUrl, 'utf8');
  promptCache.set(key, content);
  return content;
}

function renderTemplate(template, vars) {
  let rendered = template;
  for (const [k, v] of Object.entries(vars)) {
    rendered = rendered.replaceAll(`{{${k}}}`, String(v ?? ''));
  }
  return rendered;
}

function getGeminiModel() {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey || !apiKey.trim()) return null;

  const modelName = process.env.AI_MODEL || 'gemini-1.5-flash';
  const genAI = new GoogleGenerativeAI(apiKey.trim());
  return genAI.getGenerativeModel({
    model: modelName,
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.3,
    },
  });
}

function extractJsonText(rawText) {
  if (!rawText || typeof rawText !== 'string') return '';
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function extractTokens(response) {
  const usage = response?.usageMetadata;
  if (!usage) return 0;
  if (typeof usage.totalTokenCount === 'number') return usage.totalTokenCount;
  return (usage.promptTokenCount || 0) + (usage.candidatesTokenCount || 0);
}

function sanitizeTags(rawTags, repo) {
  const normalized = (Array.isArray(rawTags) ? rawTags : [])
    .map((t) => stripHtml(String(t)).trim().toLowerCase())
    .filter((t) => t.length > 0 && t.length <= 32);

  const unique = [...new Set(normalized)].slice(0, 5);
  if (unique.length > 0) return unique;

  const fromTopics = (Array.isArray(repo?.topics) ? repo.topics : [])
    .map((t) => stripHtml(String(t)).trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 5);
  if (fromTopics.length > 0) return fromTopics;

  if (repo?.language) {
    return [String(repo.language).trim().toLowerCase()];
  }
  return ['software'];
}

function fallbackDescribeProject(repo, lowConfidence, tokens = 0) {
  const rawDesc = stripHtml(repo?.description || '').replace(/\s+/g, ' ').trim();
  const usableDesc = rawDesc && isLikelyEnglish(rawDesc) ? rawDesc : '';
  const lang = repo?.language || 'software';
  const defaultDesc = `A ${lang} project: ${repo?.name || 'repository'}`;
  const description = (usableDesc || defaultDesc).slice(0, 220).trim();

  return {
    description,
    tags: sanitizeTags([], repo),
    lowConfidence,
    tokens,
  };
}

function fallbackWriteBio(profile, featuredProjects = [], tokens = 0) {
  const displayName = stripHtml(profile?.name || profile?.username || 'Developer').trim();
  const langs = [...new Set(featuredProjects.map((p) => p.language).filter(Boolean))].slice(0, 3);
  const langText = langs.length > 0 ? langs.join(', ') : 'full-stack software';
  const headline = `${displayName} — ${langText} Engineer`.slice(0, 120);

  const rawBio = stripHtml(profile?.bio || '').replace(/\s+/g, ' ').trim();
  const topNames = featuredProjects
    .slice(0, 3)
    .map((p) => p.name || p.title)
    .filter(Boolean)
    .join(', ');

  const synthesized = topNames
    ? `${displayName} builds ${langText} projects including ${topNames}.`
    : `${displayName} builds open-source software and developer tools with ${langText}.`;

  const bio = (rawBio || synthesized).slice(0, 500);
  return { headline, bio, tokens };
}

/**
 * Generates a concise plain-English project description and 1-5 tags using Gemini JSON mode.
 * Retries once on invalid JSON/schema output and never throws.
 */
export async function describeProject(repo, cleanedReadme = '') {
  const safeReadme = cleanReadme(cleanedReadme || repo?.readmeExcerpt || '').slice(
    0,
    MAX_README_PROMPT_CHARS
  );
  const missingOrNonEnglish = !safeReadme || safeReadme.length < 40 || !isLikelyEnglish(safeReadme);

  let totalTokens = 0;
  try {
    const model = getGeminiModel();
    if (!model) {
      return fallbackDescribeProject(repo, true, 0);
    }

    const template = await loadPromptTemplate(DESCRIBE_PROMPT_URL);
    const readmeForPrompt = missingOrNonEnglish
      ? '(No usable English README available. Summarize strictly from repository metadata above in English.)'
      : safeReadme.slice(0, MAX_README_PROMPT_CHARS);

    const basePrompt = renderTemplate(template, {
      name: repo?.name || 'unknown',
      language: repo?.language || 'Unknown',
      stars: repo?.stars ?? 0,
      homepage: repo?.homepage || 'None',
      topics: Array.isArray(repo?.topics) && repo.topics.length ? repo.topics.join(', ') : 'None',
      repoDescription: stripHtml(repo?.description || 'None').slice(0, 400),
      readme: readmeForPrompt,
    });

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const prompt =
        attempt === 0
          ? basePrompt
          : `${basePrompt}\n\nIMPORTANT: Your previous response was invalid. Output ONLY valid JSON matching {"description": string <= 220 chars with no HTML, "tags": string[1..5]}.`;

      const result = await model.generateContent(prompt);
      const response = result?.response;
      totalTokens += extractTokens(response);

      const rawText = typeof response?.text === 'function' ? response.text() : '';
      try {
        const parsedJson = JSON.parse(extractJsonText(rawText));
        const sanitizedCandidate = {
          description: stripHtml(String(parsedJson?.description || ''))
            .replace(/\s+/g, ' ')
            .trim(),
          tags: sanitizeTags(parsedJson?.tags, repo),
        };
        const validated = aiProjectSchema.safeParse(sanitizedCandidate);
        if (validated.success) {
          return {
            description: validated.data.description,
            tags: validated.data.tags,
            lowConfidence: missingOrNonEnglish,
            tokens: totalTokens,
          };
        }
      } catch {
        // Retry once on invalid JSON or schema failure
      }
    }

    return fallbackDescribeProject(repo, true, totalTokens);
  } catch {
    return fallbackDescribeProject(repo, true, totalTokens);
  }
}

/**
 * Generates a developer headline and short bio from profile + featured projects.
 * Retries once on invalid JSON/schema output and never throws.
 */
export async function writeBio(profile, featuredProjects = []) {
  let totalTokens = 0;
  try {
    const model = getGeminiModel();
    if (!model) {
      return fallbackWriteBio(profile, featuredProjects, 0);
    }

    const template = await loadPromptTemplate(BIO_PROMPT_URL);
    const langs = [...new Set(featuredProjects.map((p) => p.language).filter(Boolean))].slice(0, 6);
    const projectLines = featuredProjects
      .slice(0, 6)
      .map((p) => {
        const desc = stripHtml(
          typeof p.description === 'string' ? p.description : p.description?.value || ''
        )
          .slice(0, 160)
          .trim();
        return `- ${p.name || p.title} (${p.language || 'Unknown'}, ${p.stars || 0} stars): ${desc}`;
      })
      .join('\n');

    const basePrompt = renderTemplate(template, {
      name: profile?.name || profile?.username || 'Developer',
      username: profile?.username || '',
      location: profile?.location || 'Not specified',
      githubBio: stripHtml(profile?.bio || 'None').slice(0, 300),
      languages: langs.length ? langs.join(', ') : 'Various',
      featuredProjects: projectLines || '- No featured projects yet',
    });

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const prompt =
        attempt === 0
          ? basePrompt
          : `${basePrompt}\n\nIMPORTANT: Your previous response was invalid. Output ONLY valid JSON matching {"headline": string <= 120 chars, "bio": string <= 500 chars} with no HTML.`;

      const result = await model.generateContent(prompt);
      const response = result?.response;
      totalTokens += extractTokens(response);

      const rawText = typeof response?.text === 'function' ? response.text() : '';
      try {
        const parsedJson = JSON.parse(extractJsonText(rawText));
        const candidate = {
          headline: stripHtml(String(parsedJson?.headline || ''))
            .replace(/\s+/g, ' ')
            .trim(),
          bio: stripHtml(String(parsedJson?.bio || ''))
            .replace(/\s+/g, ' ')
            .trim(),
        };
        const validated = aiBioSchema.safeParse(candidate);
        if (validated.success) {
          return {
            headline: validated.data.headline,
            bio: validated.data.bio,
            tokens: totalTokens,
          };
        }
      } catch {
        // Retry once on invalid JSON
      }
    }

    return fallbackWriteBio(profile, featuredProjects, totalTokens);
  } catch {
    return fallbackWriteBio(profile, featuredProjects, totalTokens);
  }
}
