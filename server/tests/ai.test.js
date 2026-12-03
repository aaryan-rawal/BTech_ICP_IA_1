import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aiProjectSchema } from '../../shared/schemas.js';

const generateContentMock = vi.fn();

vi.mock('@google/generative-ai', () => ({
  GoogleGenerativeAI: vi.fn(() => ({
    getGenerativeModel: vi.fn(() => ({
      generateContent: generateContentMock,
    })),
  })),
}));

import { describeProject, writeBio } from '../src/services/ai.service.js';

const sampleRepo = {
  id: 1002,
  name: 'pulsequeue',
  description: 'Lightweight Redis-backed job queue with retries.',
  homepage: 'https://pulsequeue.dev',
  stars: 40,
  language: 'TypeScript',
  topics: ['typescript', 'redis', 'queue'],
};

const englishReadme =
  '# PulseQueue\n\nA reliable TypeScript job queue backed by Redis streams for background jobs and retries.';

describe('ai.service', () => {
  beforeEach(() => {
    process.env.AI_API_KEY = 'test-key';
    process.env.AI_MODEL = 'gemini-1.5-flash';
    generateContentMock.mockReset();
  });

  afterEach(() => {
    delete process.env.AI_API_KEY;
  });

  it('returns Zod-validated JSON and tokens on valid Gemini response', async () => {
    generateContentMock.mockResolvedValueOnce({
      response: {
        text: () =>
          JSON.stringify({
            description:
              'TypeScript job queue built on Redis streams with exponential backoff retries and observability.',
            tags: ['typescript', 'redis', 'queue'],
          }),
        usageMetadata: { totalTokenCount: 145 },
      },
    });

    const res = await describeProject(sampleRepo, englishReadme);
    expect(aiProjectSchema.safeParse({ description: res.description, tags: res.tags }).success).toBe(
      true
    );
    expect(res.lowConfidence).toBe(false);
    expect(res.tokens).toBe(145);
    expect(generateContentMock).toHaveBeenCalledTimes(1);
  });

  it('retries ONCE on invalid JSON and succeeds on second attempt', async () => {
    generateContentMock
      .mockResolvedValueOnce({
        response: {
          text: () => 'not valid json {{{',
          usageMetadata: { totalTokenCount: 50 },
        },
      })
      .mockResolvedValueOnce({
        response: {
          text: () =>
            JSON.stringify({
              description: 'Redis streams job scheduler for Node.js and TypeScript workloads.',
              tags: ['typescript', 'redis'],
            }),
          usageMetadata: { totalTokenCount: 90 },
        },
      });

    const res = await describeProject(sampleRepo, englishReadme);
    expect(generateContentMock).toHaveBeenCalledTimes(2);
    expect(res.description).toContain('Redis streams');
    expect(res.tokens).toBe(140);
    expect(res.lowConfidence).toBe(false);
  });

  it('falls back without throwing after 2 invalid responses', async () => {
    generateContentMock.mockResolvedValue({
      response: {
        text: () => '{"invalid": true}',
        usageMetadata: { totalTokenCount: 40 },
      },
    });

    const res = await describeProject(sampleRepo, englishReadme);
    expect(generateContentMock).toHaveBeenCalledTimes(2);
    expect(res.description).toBe(sampleRepo.description);
    expect(res.tags.length).toBeGreaterThanOrEqual(1);
    expect(res.lowConfidence).toBe(true);
  });

  it('sets lowConfidence=true when README is missing or non-English', async () => {
    generateContentMock.mockResolvedValue({
      response: {
        text: () =>
          JSON.stringify({
            description: 'Personal distributed systems study notes written in Python.',
            tags: ['python', 'distributed-systems'],
          }),
        usageMetadata: { totalTokenCount: 80 },
      },
    });

    const missingRes = await describeProject(
      { id: 9, name: 'bare-cli', description: null, language: 'Go', topics: [] },
      ''
    );
    expect(missingRes.lowConfidence).toBe(true);

    const nonEnRes = await describeProject(
      { id: 10, name: 'non-en-notes', description: null, language: 'Python', topics: [] },
      '# 学習ノート\n\n分散システムとコンセンサスアルゴリズムの個人メモ。'
    );
    expect(nonEnRes.lowConfidence).toBe(true);
  });

  it('never sends more than 6000 chars of README to Gemini', async () => {
    generateContentMock.mockResolvedValueOnce({
      response: {
        text: () =>
          JSON.stringify({
            description: 'Large project summarized cleanly.',
            tags: ['typescript'],
          }),
        usageMetadata: { totalTokenCount: 100 },
      },
    });

    const hugeReadme = 'Hello world documentation text. '.repeat(400); // > 12,000 chars
    await describeProject(sampleRepo, hugeReadme);

    const sentPrompt = generateContentMock.mock.calls[0][0];
    const readmeSection = sentPrompt.split('Cleaned README excerpt:\n')[1] || '';
    expect(readmeSection.length).toBeLessThanOrEqual(6000);
  });

  it('writeBio falls back safely and returns fallback headline text', async () => {
    generateContentMock.mockResolvedValue({
      response: {
        text: () => '{"invalid": true}',
        usageMetadata: { totalTokenCount: 35 },
      },
    });

    const res = await writeBio(
      { name: 'Aaryan', username: 'aaryan', bio: 'Backend developer', location: 'India' },
      [
        { title: 'PulseQueue', description: { value: 'Redis job queue', isEdited: false } },
        { title: 'Portfolio', description: { value: 'Developer portfolio', isEdited: false } },
      ]
    );

    expect(res.headline).toContain('Aaryan');
    expect(res.bio.length).toBeGreaterThan(0);
    expect(res.tokens).toBeGreaterThanOrEqual(0);
  });
});
