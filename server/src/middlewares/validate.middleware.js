import ApiError from '../utils/ApiError.js';

export function validate(zodSchema, source = 'body') {
  return (req, _res, next) => {
    const result = zodSchema.safeParse(req[source]);
    if (!result.success) {
      const issues = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      const message = issues[0]?.message || 'Validation failed';
      return next(new ApiError(400, 'VALIDATION_ERROR', message, issues));
    }
    req[source] = result.data;
    return next();
  };
}
