import { AppError } from '../utils/errors.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  // Handle malformed JSON bodies from express.json()
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }

  // PostgreSQL unique violation fallback
  if (err && err.code === '23505') {
    return res.status(409).json({ error: 'A conflicting record already exists.' });
  }

  console.error('Unhandled error:', err);
  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
}
