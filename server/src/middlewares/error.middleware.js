import ApiError from '../utils/ApiError.js';

export function notFoundMiddleware(req, _res, next) {
  next(new ApiError(404, 'NOT_FOUND', `Endpoint ${req.method} ${req.originalUrl} not found`));
}

export function errorMiddleware(err, _req, res, _next) {
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'An unexpected error occurred';
  let details;

  if (err instanceof ApiError) {
    status = err.status;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err?.name === 'ZodError') {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = err.issues?.[0]?.message || 'Validation failed';
    details = err.issues?.map((i) => ({ path: i.path.join('.'), message: i.message }));
  } else if (err?.name === 'ValidationError') {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = Object.values(err.errors || {})[0]?.message || 'Database validation failed';
  } else if (err?.name === 'CastError') {
    status = 400;
    code = 'INVALID_ID';
    message = `Invalid identifier for ${err.path || 'resource'}`;
  } else if (err?.code === 11000) {
    status = 409;
    code = 'CONFLICT';
    const field = Object.keys(err.keyPattern || {})[0] || 'resource';
    message = `Duplicate value for ${field}`;
  } else if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
    status = 401;
    code = 'UNAUTHORIZED';
    message = 'Invalid or expired token';
  } else if (process.env.NODE_ENV !== 'production') {
    console.error('[UnhandledError]', err);
  }

  const errorPayload = { code, message };
  if (details !== undefined) {
    errorPayload.details = details;
  }

  return res.status(status).json({
    success: false,
    error: errorPayload,
  });
}
