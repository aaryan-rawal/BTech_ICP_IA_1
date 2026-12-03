import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { encrypt } from '../utils/crypto.js';
import User from '../models/User.js';
import Portfolio from '../models/Portfolio.js';

const BCRYPT_COST = 12;
const OAUTH_STATE_COOKIE = 'gh_oauth_state';

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

function sanitizeUser(user) {
  return {
    id: user._id.toString(),
    email: user.email,
    role: user.role,
    githubUsername: user.githubUsername || null,
    githubId: user.githubId || null,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

export const register = asyncHandler(async (req, res) => {
  const { email, password, githubUsername } = req.body;

  const existingEmail = await User.findOne({ email });
  if (existingEmail) {
    throw new ApiError(409, 'EMAIL_IN_USE', 'An account with this email already exists');
  }

  const normalizedGh = githubUsername?.trim() || undefined;
  if (normalizedGh) {
    const existingGh = await User.findOne({ githubUsername: normalizedGh });
    if (existingGh) {
      throw new ApiError(
        409,
        'GITHUB_USERNAME_IN_USE',
        'This GitHub username is already linked to another account',
      );
    }
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const user = await User.create({
    email,
    passwordHash,
    githubUsername: normalizedGh,
    role: 'CREATOR',
    isActive: true,
  });

  const token = signToken(user);
  return res.status(201).json({
    success: true,
    data: {
      token,
      user: sanitizeUser(user),
    },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !user.passwordHash) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'ACCOUNT_DISABLED', 'Your account has been disabled');
  }

  const token = signToken(user);
  return res.json({
    success: true,
    data: {
      token,
      user: sanitizeUser(user),
    },
  });
});

export const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
  }

  const portfolio = await Portfolio.findOne({ ownerId: user._id }).select('slug status lastSyncedAt');
  return res.json({
    success: true,
    data: {
      user: sanitizeUser(user),
      portfolio: portfolio
        ? {
            id: portfolio._id.toString(),
            slug: portfolio.slug,
            status: portfolio.status,
            lastSyncedAt: portfolio.lastSyncedAt,
          }
        : null,
    },
  });
});

export const githubAuthRedirect = asyncHandler(async (_req, res) => {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    throw new ApiError(501, 'OAUTH_NOT_CONFIGURED', 'GitHub OAuth is not configured on this server');
  }

  const state = crypto.randomBytes(24).toString('hex');
  res.cookie(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    scope: 'read:user user:email',
    state,
  });

  return res.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
});

export const githubAuthCallback = asyncHandler(async (req, res) => {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    throw new ApiError(501, 'OAUTH_NOT_CONFIGURED', 'GitHub OAuth is not configured on this server');
  }

  const { code, state } = req.query;
  const expectedState = req.cookies?.[OAUTH_STATE_COOKIE];
  res.clearCookie(OAUTH_STATE_COOKIE);

  if (!code || !state || !expectedState || state !== expectedState) {
    throw new ApiError(400, 'INVALID_OAUTH_STATE', 'Invalid or expired GitHub OAuth state');
  }

  const tokenResp = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code: String(code),
    }),
  });

  const tokenJson = await tokenResp.json();
  if (!tokenResp.ok || !tokenJson.access_token) {
    throw new ApiError(401, 'OAUTH_EXCHANGE_FAILED', 'Failed to exchange GitHub OAuth code');
  }

  const accessToken = tokenJson.access_token;
  const ghUserResp = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/vnd.github+json',
    },
  });
  const ghUser = await ghUserResp.json();
  if (!ghUserResp.ok || !ghUser.id) {
    throw new ApiError(401, 'OAUTH_PROFILE_FAILED', 'Failed to fetch GitHub user profile');
  }

  let primaryEmail = ghUser.email;
  if (!primaryEmail) {
    const emailsResp = await fetch('https://api.github.com/user/emails', {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/vnd.github+json',
      },
    });
    if (emailsResp.ok) {
      const emails = await emailsResp.json();
      const primary = Array.isArray(emails) ? emails.find((e) => e.primary && e.verified) : null;
      primaryEmail = primary?.email || emails?.[0]?.email;
    }
  }

  if (!primaryEmail) {
    throw new ApiError(400, 'GITHUB_EMAIL_REQUIRED', 'A verified email on GitHub is required');
  }

  const encryptedToken = encrypt(accessToken);
  const githubId = String(ghUser.id);
  const email = primaryEmail.toLowerCase();

  let user = await User.findOne({ $or: [{ githubId }, { email }] });
  if (!user) {
    user = await User.create({
      email,
      githubId,
      githubUsername: ghUser.login,
      githubToken: encryptedToken,
      role: 'CREATOR',
      isActive: true,
    });
  } else {
    if (!user.isActive) {
      throw new ApiError(403, 'ACCOUNT_DISABLED', 'Your account has been disabled');
    }
    user.githubId = githubId;
    user.githubUsername = ghUser.login;
    user.githubToken = encryptedToken;
    await user.save();
  }

  const jwtToken = signToken(user);
  const redirectUrl = new URL('/login', env.CLIENT_URL);
  redirectUrl.hash = new URLSearchParams({ token: jwtToken }).toString();
  return res.redirect(redirectUrl.toString());
});
