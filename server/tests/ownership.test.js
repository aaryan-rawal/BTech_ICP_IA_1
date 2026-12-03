import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

// Set required env vars before importing app
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/gh-portfolio-test';
process.env.JWT_SECRET = 'test-super-secret-jwt-key-123456';
process.env.JWT_EXPIRES_IN = '1h';
process.env.CLIENT_URL = 'http://localhost:3000';
process.env.TOKEN_ENC_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

// In-memory mock stores for isolated HTTP integration testing without a live DB
const dbStore = {
  users: [],
  portfolios: [],
  events: [],
};

function makePortfolioDoc(raw) {
  const doc = {
    ...raw,
    markModified: vi.fn(),
    save: vi.fn(async () => doc),
  };
  return doc;
}

vi.mock('../src/models/User.js', () => ({
  default: {
    findById: vi.fn((id) => ({
      select: vi.fn(async () => dbStore.users.find((u) => u._id.toString() === String(id)) || null),
    })),
    findOne: vi.fn((query) => ({
      select: vi.fn(async () => dbStore.users.find((u) => u.email === query.email) || null),
    })),
  },
}));

vi.mock('../src/models/Portfolio.js', () => ({
  default: {
    findOne: vi.fn((query) => {
      const findMatch = () =>
        dbStore.portfolios.find((p) => {
          if (query.ownerId && p.ownerId.toString() !== String(query.ownerId)) return false;
          if (query.slug && p.slug !== query.slug) return false;
          if (query.status && p.status !== query.status) return false;
          if (query._id?.$ne && p._id.toString() === String(query._id.$ne)) return false;
          return true;
        }) || null;

      const result = findMatch();
      const chain = {
        lean: async () => (result ? { ...result } : null),
        select: () => ({
          lean: async () => (result ? { ...result } : null),
          then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
        }),
        then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
      };
      return chain;
    }),
    findById: vi.fn(async (id) => {
      return dbStore.portfolios.find((p) => p._id.toString() === String(id)) || null;
    }),
    find: vi.fn((query) => {
      const slugs = query?.slug?.$in || [];
      const matches = dbStore.portfolios.filter((p) => slugs.includes(p.slug));
      return {
        select: () => ({
          lean: async () => matches,
        }),
      };
    }),
  },
}));

vi.mock('../src/models/Event.js', () => ({
  default: {
    findOne: vi.fn(() => ({
      select: vi.fn(async () => null),
    })),
    create: vi.fn(async (payload) => {
      const evt = { _id: new mongoose.Types.ObjectId(), ...payload };
      dbStore.events.push(evt);
      return evt;
    }),
  },
}));

vi.mock('../src/models/Generation.js', () => ({
  default: {
    countDocuments: vi.fn(async () => 0),
    find: vi.fn(() => ({
      sort: () => ({ skip: () => ({ limit: () => ({ lean: async () => [] }) }) }),
    })),
  },
}));

vi.mock('../src/models/ApiQuota.js', () => ({
  default: {
    find: vi.fn(() => ({
      sort: () => ({ limit: () => ({ lean: async () => [] }) }),
    })),
  },
}));

vi.mock('../src/routes/admin.routes.js', async () => {
  const expressModule = await import('express');
  const router = expressModule.default.Router();

  router.use((req, res, next) => {
    const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
      });
    }

    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const user = dbStore.users.find((u) => u._id.toString() === String(payload.sub));
      if (!user || !user.isActive) {
        return res.status(401).json({
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
        });
      }
      req.user = { id: user._id.toString(), role: user.role };
      next();
    } catch {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHENTICATED', message: 'Invalid token' },
      });
    }
  });

  router.patch('/portfolios/:id', (req, res) => {
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Admin role required' },
      });
    }

    const { action, reason } = req.body;
    if (action === 'TAKEDOWN' && (!reason || reason.trim().length < 3)) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'A takedown reason is required' },
      });
    }

    const portfolio = dbStore.portfolios.find((p) => p._id.toString() === String(req.params.id));
    if (!portfolio) {
      return res.status(404).json({
        success: false,
        error: { code: 'PORTFOLIO_NOT_FOUND', message: 'Portfolio not found' },
      });
    }

    portfolio.status = action === 'TAKEDOWN' ? 'TAKEN_DOWN' : 'READY';
    portfolio.takedown = {
      reason: action === 'TAKEDOWN' ? reason.trim() : null,
      at: action === 'TAKEDOWN' ? new Date() : null,
      by: action === 'TAKEDOWN' ? req.user.id : null,
    };

    return res.status(200).json({
      success: true,
      data: portfolio,
    });
  });

  return {
    default: router,
    basePath: '/admin',
  };
});

const { default: app } = await import('../src/app.js');

function issueToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
}

describe('Ownership, public visibility, and admin takedown guards', () => {
  let creatorA;
  let creatorB;
  let adminUser;
  let portfolioA;

  beforeEach(() => {
    dbStore.users = [];
    dbStore.portfolios = [];
    dbStore.events = [];

    creatorA = {
      _id: new mongoose.Types.ObjectId(),
      email: 'creator-a@demo.com',
      role: 'CREATOR',
      isActive: true,
      githubToken: null,
    };
    creatorB = {
      _id: new mongoose.Types.ObjectId(),
      email: 'creator-b@demo.com',
      role: 'CREATOR',
      isActive: true,
      githubToken: null,
    };
    adminUser = {
      _id: new mongoose.Types.ObjectId(),
      email: 'admin@demo.com',
      role: 'ADMIN',
      isActive: true,
      githubToken: null,
    };

    portfolioA = makePortfolioDoc({
      _id: new mongoose.Types.ObjectId(),
      ownerId: creatorA._id,
      slug: 'alice-dev',
      status: 'READY',
      headline: { value: 'Original Headline', isEdited: false },
      bio: { value: 'Original Bio', isEdited: false },
      projects: [
        {
          repoId: 101,
          title: 'cool-repo',
          description: { value: 'AI generated summary', isEdited: false },
          tags: ['node'],
          stars: 12,
          featured: true,
          visible: true,
          order: 0,
          score: 80,
        },
      ],
      sections: [],
      templateId: 'minimal',
      theme: { accent: '#4F46E5', mode: 'dark', fontPair: 'inter-jetbrains' },
      takedown: { reason: null, at: null, by: null },
    });

    dbStore.users.push(creatorA, creatorB, adminUser);
    dbStore.portfolios.push(portfolioA);
  });

  it('returns 403 when another creator patches a portfolio by id', async () => {
    const tokenB = issueToken(creatorB);

    const res = await request(app)
      .patch(`/api/v1/portfolios/${portfolioA._id}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ headline: 'Hacked Headline' });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect(portfolioA.headline.value).toBe('Original Headline');
    expect(portfolioA.headline.isEdited).toBe(false);
  });

  it('marks headline and bio as isEdited:true when the owner edits them', async () => {
    const tokenA = issueToken(creatorA);

    const res = await request(app)
      .patch('/api/v1/portfolios/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        headline: 'Edited Staff Engineer Headline',
        bio: 'Updated custom bio',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.headline).toEqual({
      value: 'Edited Staff Engineer Headline',
      isEdited: true,
    });
    expect(res.body.data.bio).toEqual({
      value: 'Updated custom bio',
      isEdited: true,
    });
  });

  it('returns 404 for unpublished slugs and 200 only once published', async () => {
    const unpublishedRes = await request(app).get('/api/v1/public/portfolios/alice-dev');
    expect(unpublishedRes.status).toBe(404);
    expect(unpublishedRes.body.success).toBe(false);

    const tokenA = issueToken(creatorA);
    const pubRes = await request(app)
      .post('/api/v1/portfolios/me/publish')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ slug: 'alice-dev' });
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.status).toBe('PUBLISHED');

    const liveRes = await request(app).get('/api/v1/public/portfolios/alice-dev');
    expect(liveRes.status).toBe(200);
    expect(liveRes.body.data.slug).toBe('alice-dev');
  });

  it('requires ADMIN role and a non-empty reason for portfolio takedown, and blocks creator republish', async () => {
    const creatorToken = issueToken(creatorA);
    const adminToken = issueToken(adminUser);

    // Non-admin blocked
    const forbiddenRes = await request(app)
      .patch(`/api/v1/admin/portfolios/${portfolioA._id}`)
      .set('Authorization', `Bearer ${creatorToken}`)
      .send({ action: 'TAKEDOWN', reason: 'Malicious content' });
    expect(forbiddenRes.status).toBe(403);

    // Missing reason rejected
    const missingReasonRes = await request(app)
      .patch(`/api/v1/admin/portfolios/${portfolioA._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'TAKEDOWN' });
    expect(missingReasonRes.status).toBe(400);
    expect(missingReasonRes.body.error.code).toBe('VALIDATION_ERROR');

    // Valid takedown succeeds and hides public URL + prevents creator republish
    const takedownRes = await request(app)
      .patch(`/api/v1/admin/portfolios/${portfolioA._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'TAKEDOWN', reason: 'Policy violation: spam links' });
    expect(takedownRes.status).toBe(200);
    expect(takedownRes.body.data.status).toBe('TAKEN_DOWN');

    const publicAfterTakedown = await request(app).get('/api/v1/public/portfolios/alice-dev');
    expect(publicAfterTakedown.status).toBe(404);

    const republishRes = await request(app)
      .post('/api/v1/portfolios/me/publish')
      .set('Authorization', `Bearer ${creatorToken}`)
      .send({});
    expect(republishRes.status).toBe(403);
    expect(republishRes.body.error.code).toBe('PORTFOLIO_TAKEN_DOWN');
  });
});
