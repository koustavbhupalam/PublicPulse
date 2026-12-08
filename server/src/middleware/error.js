import multer from 'multer';

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

/** Throw a 400 listing every missing/invalid field. */
export function requireFields(body, fields) {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === '');
  if (missing.length) throw new HttpError(400, `Missing required field(s): ${missing.join(', ')}.`, { missing });
}

export function notFound(req, _res, next) {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  let status = err.status || 500;
  let message = err.message || 'Something went wrong.';
  // Postgres error codes (node-postgres and PGlite both set err.code).
  if (err.code === '23505') {
    status = 409;
    message = `Already exists${err.constraint ? ` (${err.constraint})` : ''}.`;
  } else if (err.code === '22P02' || err.code === '23514' || err.code === '23502' || err.code === '22001') {
    status = 400;
    message = `Invalid value: ${err.message}`;
  } else if (err.code === '23503') {
    status = 400;
    message = 'Refers to a record that does not exist.';
  } else if (err instanceof multer.MulterError) {
    status = 400;
    message = `Upload error: ${err.message}`;
  }
  if (status >= 500) console.error(err);
  res.status(status).json({ message, details: err.details });
}
