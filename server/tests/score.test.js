import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCORE_WEIGHTS, prescore, recencyFactor, scoreRepos } from '../src/services/score.service.js';

const snapshotFixture = JSON.parse(
  fs.readFileSync(new URL('../../shared/fixtures/snapshot.json', import.meta.url), 'utf8')
);

const goodReadme1800 = `# PulseQueue

![PulseQueue UI](https://pulsequeue.dev/preview.png)

PulseQueue is a TypeScript job scheduler and worker pool backed by Redis streams. Designed for predictable backpressure, exponential backoff retries, and clean observability without heavy broker infrastructure.

## Why PulseQueue
Modern web apps need background processing for webhooks, emails, and PDF rendering without maintaining complex RabbitMQ clusters. PulseQueue gives you typed payloads, deterministic concurrency limits, and dead-letter inspection out of the box.

## Installation
\`\`\`bash
npm install pulsequeue
\`\`\`

## Quick Setup
Configure a Redis connection string and register typed job handlers:
\`\`\`ts
import { createQueue, createWorker } from 'pulsequeue';
const queue = createQueue('emails', { redisUrl: process.env.REDIS_URL });
await queue.enqueue({ to: 'dev@example.com', template: 'welcome' });
\`\`\`

## Architecture & Benchmarks
Benchmarked at 14,500 jobs/sec on a single 2-vCPU instance using pipelined Redis XADD/XREADGROUP calls. Includes Prometheus exporter middleware, graceful SIGTERM draining, and stalled-job recovery.`.padEnd(1850, ' ');

describe('score.service', () => {
  it('defines SCORE_WEIGHTS summing to 100', () => {
    const sum = Object.values(SCORE_WEIGHTS).reduce((acc, v) => acc + v, 0);
    expect(sum).toBe(100);
    expect(SCORE_WEIGHTS).toEqual({
      STARS: 30,
      RECENCY: 25,
      README: 20,
      HOMEPAGE: 15,
      TOPICS: 10,
    });
  });

  it('filters out forks, archived repos, and zero-size repos', () => {
    const now = new Date('2026-12-01T10:00:00.000Z').getTime();
    const scored = scoreRepos(snapshotFixture.repos, { now });

    // Fixture has 15 repos: 1 fork, 1 archived, 1 size===0 -> 12 remain
    expect(scored).toHaveLength(12);
    expect(scored.find((r) => r.isFork)).toBeUndefined();
    expect(scored.find((r) => r.archived)).toBeUndefined();
    expect(scored.find((r) => r.size === 0)).toBeUndefined();
  });

  it('matches the sanity case: 40 stars, 12 days old, 1.8k README, homepage, no topics -> ~86', () => {
    const now = new Date('2026-12-01T10:00:00.000Z').getTime();
    const pushed12DaysAgo = new Date(now - 12 * 24 * 60 * 60 * 1000).toISOString();

    const [result] = scoreRepos(
      [
        {
          id: 42,
          name: 'sanity-repo',
          description: 'Sanity test repository',
          homepage: 'https://sanity.dev',
          stars: 40,
          forks: 3,
          language: 'TypeScript',
          topics: [],
          isFork: false,
          archived: false,
          size: 1200,
          pushedAt: pushed12DaysAgo,
          readmeExcerpt: goodReadme1800,
          etag: null,
        },
      ],
      { now }
    );

    expect(result.score).toBeGreaterThanOrEqual(82);
    expect(result.score).toBeLessThanOrEqual(88);
  });

  it('computes recency linearly between 30 days and 2 years (730 days)', () => {
    const now = new Date('2026-12-01T00:00:00.000Z').getTime();
    const dayMs = 24 * 60 * 60 * 1000;

    expect(recencyFactor(new Date(now - 10 * dayMs).toISOString(), now)).toBe(1);
    expect(recencyFactor(new Date(now - 30 * dayMs).toISOString(), now)).toBe(1);
    expect(recencyFactor(new Date(now - 380 * dayMs).toISOString(), now)).toBeCloseTo(0.5, 4);
    expect(recencyFactor(new Date(now - 730 * dayMs).toISOString(), now)).toBe(0);
    expect(recencyFactor(new Date(now - 900 * dayMs).toISOString(), now)).toBe(0);
  });

  it('breaks equal score ties by newer pushedAt', () => {
    const now = new Date('2026-12-01T00:00:00.000Z').getTime();
    const older = {
      id: 1,
      name: 'older',
      description: 'Repo A',
      homepage: null,
      stars: 10,
      forks: 0,
      language: 'Go',
      topics: ['go'],
      isFork: false,
      archived: false,
      size: 200,
      pushedAt: '2026-11-10T00:00:00.000Z',
      readmeExcerpt: null,
      etag: null,
    };
    const newer = {
      ...older,
      id: 2,
      name: 'newer',
      pushedAt: '2026-11-25T00:00:00.000Z',
    };

    const scored = scoreRepos([older, newer], { now });
    expect(scored[0].id).toBe(2);
    expect(scored[1].id).toBe(1);
  });

  it('prescore works without README and returns 0 for excluded repos', () => {
    const now = new Date('2026-12-01T00:00:00.000Z').getTime();
    expect(
      prescore(
        {
          isFork: true,
          archived: false,
          size: 500,
          stars: 100,
          pushedAt: '2026-11-29T00:00:00.000Z',
        },
        { now }
      )
    ).toBe(0);

    const activePre = prescore(
      {
        isFork: false,
        archived: false,
        size: 500,
        stars: 40,
        homepage: 'https://demo.dev',
        topics: ['ts'],
        pushedAt: '2026-11-25T00:00:00.000Z',
      },
      { now }
    );
    expect(activePre).toBeGreaterThan(70);
  });
});
