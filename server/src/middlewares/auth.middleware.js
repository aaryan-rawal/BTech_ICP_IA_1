import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { decrypt } from '../utils/crypto.js';
import User from '../models/User.js';

function extractToken(req, allowQuery) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  if (allowQuery && typeof req.query?.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return null;
}

function buildAuthMiddleware(allowQuery) {
  return asyncHandler(async (req, _res, next) => {
    const token = extractToken(req, allowQuery);
    if (!token) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Authentication token is required');
    }

    let payload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET);
    } catch {
      throw new ApiError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token');
    }

    const user = await User.findById(payload.sub).select('+githubToken');
    if (!user) {
      throw new ApiError(401, 'UNAUTHORIZED', 'User account no longer exists');
    }
    if (!user.isActive) {
      throw new ApiError(403, 'ACCOUNT_DISABLED', 'Your account has been disabled');
    }

    let githubAccessToken = null;
    if (user.githubToken) {
      try {
        githubAccessToken = decrypt(user.githubToken);
      } catch {
        // Ignore corrupted stored OAuth token rather than locking user out
        githubAccessToken = null;
      }
    }

    req.user = {
      id: user._id.toString(),
      role: user.role,
      email: user.email,
      githubAccessToken,
    };

    next();
  });
}

export const requireAuth = buildAuthMiddleware(false);
export const requireAuthOrQueryToken = buildAuthMiddleware(true);

export function requireRole(role) {
  const allowed = Array.isArray(role) ? role : [role];
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (!allowed.includes(req.user.role)) {
      return next(new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action'));
    }
    return next();
  };
}
