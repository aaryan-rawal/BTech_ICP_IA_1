import 'dotenv/config';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from '../src/models/User.js';
import Portfolio from '../src/models/Portfolio.js';
import Event from '../src/models/Event.js';
import Template from '../src/models/Template.js';
import { buildPortfolio } from '../src/services/portfolio.builder.js';
import { scoreRepos } from '../src/services/score.service.js';

const BCRYPT_ROUNDS = 12;

async function loadJsonFixture(relativePath) {
  const url = new URL(relativePath, import.meta.url);
  const raw = await fs.readFile(url, 'utf8');
  return JSON.parse(raw);
}

async function seedTemplates() {
  if (!Template || !Template.schema) return;
  const templates = [
    {
      id: 'minimal',
      slug: 'minimal',
      name: 'Minimal Editorial',
      description: 'Clean single-column editorial layout with crisp typography.',
      isActive: true,
    },
    {
      id: 'bento',
      slug: 'bento',
      name: 'Bento Grid',
      description: 'Modular rounded cards highlighting language breakdown and contributions.',
      isActive: true,
    },
    {
      id: 'terminal',
      slug: 'terminal',
      name: 'Terminal',
      description: 'Monospace hacker aesthetic presenting repositories as shell commands.',
      isActive: true,
    },
  ];

  const schemaPaths = Template.schema.paths;
  const keyField = schemaPaths.id ? 'id' : schemaPaths.slug ? 'slug' : 'name';

  for (const tpl of templates) {
    const doc = {};
    for (const [field, value] of Object.entries(tpl)) {
      if (schemaPaths[field]) {
        doc[field] = value;
      }
    }
    if (Object.keys(doc).length > 0 && doc[keyField]) {
      await Template.findOneAndUpdate(
        { [keyField]: doc[keyField] },
        { $set: doc },
        { upsert: true, new: true }
      );
    }
  }
}

async function upsertUser({ email, passwordHash, role, githubUsername }) {
  const update = {
    email: email.toLowerCase(),
    passwordHash,
    role,
    isActive: true,
  };
  if (githubUsername) {
    update.githubUsername = githubUsername;
  }

  return User.findOneAndUpdate(
    { email: email.toLowerCase() },
    { $set: update },
    { upsert: true, new: true }
  );
}

async function seedSampleEvents(portfolio) {
  const existingCount = await Event.countDocuments({ portfolioId: portfolio._id });
  if (existingCount > 0) return;

  const now = Date.now();
  const sampleEvents = [];
  const featuredIds = (portfolio.projects || [])
    .filter((p) => p.visible && p.repoId !== null)
    .map((p) => String(p.repoId));

  for (let dayOffset = 0; dayOffset < 10; dayOffset += 1) {
    const at = new Date(now - dayOffset * 24 * 60 * 60 * 1000);
    const visitorHash = crypto
      .createHash('sha256')
      .update(`seed-${portfolio.slug}-${dayOffset}`)
      .digest('hex');

    sampleEvents.push({
      portfolioId: portfolio._id,
      type: 'VIEW',
      referrer: dayOffset % 2 === 0 ? 'https://github.com' : 'https://news.ycombinator.com',
      visitorHash,
      at,
    });

    if (dayOffset % 3 === 0) {
      sampleEvents.push({
        portfolioId: portfolio._id,
        type: 'RESUME_DOWNLOAD',
        referrer: `https://example.com/u/${portfolio.slug}`,
        visitorHash,
        at,
      });
    }

    if (featuredIds.length > 0 && dayOffset % 2 === 0) {
      sampleEvents.push({
        portfolioId: portfolio._id,
        type: 'PROJECT_CLICK',
        projectId: featuredIds[dayOffset % featuredIds.length],
        referrer: `https://example.com/u/${portfolio.slug}`,
        visitorHash,
        at,
      });
    }
  }

  await Event.insertMany(sampleEvents);
}

async function main() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI environment variable is required to run seed.js');
  }

  await mongoose.connect(mongoUri);
  console.log('[seed] Connected to MongoDB');

  try {
    const [snapshotFixture, portfolioFixture] = await Promise.all([
      loadJsonFixture('../../shared/fixtures/snapshot.json'),
      loadJsonFixture('../../shared/fixtures/portfolio.json'),
    ]);

    await seedTemplates();

    const adminPasswordHash = await bcrypt.hash('Admin@123', BCRYPT_ROUNDS);
    const creatorPasswordHash = await bcrypt.hash('Creator@123', BCRYPT_ROUNDS);

    await upsertUser({
      email: 'admin@demo.com',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
    });

    // Build baseline AI results map from the fixture so seeded portfolios are rich and deterministic
    const scoredRepos = scoreRepos(snapshotFixture.repos, {
      now: new Date(snapshotFixture.fetchedAt).getTime(),
    });
    const projectDescriptions = new Map();
    for (const proj of portfolioFixture.projects || []) {
      if (proj.repoId !== null) {
        projectDescriptions.set(proj.repoId, {
          description: proj.description.value,
          tags: proj.tags,
          lowConfidence: Boolean(proj.lowConfidence),
        });
      }
    }

    const creators = [
      {
        email: 'creator1@demo.com',
        slug: 'maya-lin',
        name: 'Maya Lin',
        username: 'maya-lin',
        templateId: 'minimal',
        theme: { accent: '#4F46E5', mode: 'light', fontPair: 'editorial-serif' },
      },
      {
        email: 'creator2@demo.com',
        slug: 'arjun-bento',
        name: 'Arjun Rao',
        username: 'arjun-bento',
        templateId: 'bento',
        theme: { accent: '#4F46E5', mode: 'dark', fontPair: 'inter-jetbrains' },
      },
      {
        email: 'creator3@demo.com',
        slug: 'dev-terminal',
        name: 'Riya Kapoor',
        username: 'dev-terminal',
        templateId: 'terminal',
        theme: { accent: '#A3E635', mode: 'dark', fontPair: 'mono-terminal' },
      },
    ];

    for (const cfg of creators) {
      const user = await upsertUser({
        email: cfg.email,
        passwordHash: creatorPasswordHash,
        role: 'CREATOR',
        githubUsername: cfg.username,
      });

      const clonedSnapshot = structuredClone(snapshotFixture);
      clonedSnapshot.githubUsername = cfg.username;
      clonedSnapshot.profile.name = cfg.name;
      clonedSnapshot.profile.username = cfg.username;
      clonedSnapshot.profile.githubUrl = `https://github.com/${cfg.username}`;

      const built = buildPortfolio(clonedSnapshot, {
        scoredRepos,
        projectDescriptions,
        bioResult: {
          headline: portfolioFixture.headline.value.replace('Maya Lin', cfg.name),
          bio: portfolioFixture.bio.value,
        },
      });

      const portfolioPayload = {
        ...built,
        ownerId: user._id,
        slug: cfg.slug,
        status: 'PUBLISHED',
        sections: portfolioFixture.sections || [],
        templateId: cfg.templateId,
        theme: cfg.theme,
        failureReason: null,
      };

      const savedPortfolio = await Portfolio.findOneAndUpdate(
        { ownerId: user._id },
        { $set: portfolioPayload },
        { upsert: true, new: true }
      );

      await seedSampleEvents(savedPortfolio);
      console.log(`[seed] Seeded ${cfg.email} -> /u/${cfg.slug} (${cfg.templateId})`);
    }

    console.log('[seed] Completed successfully');
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('[seed] Failed:', err.message);
  process.exitCode = 1;
});
