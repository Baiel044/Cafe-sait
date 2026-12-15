// Жооптун форматы: { error: 'code', details? }. Фронтенд коду боюнча которуп көрсөтөт.
export class ApiError extends Error {
  constructor(status, code, details) {
    super(code);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function parse(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw new ApiError(
      400,
      'validation',
      r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    );
  }
  return r.data;
}

// Express ката иштеткичи 4 аргументти талап кылат
export function errorHandler(err, req, res, next) {
  if (err instanceof ApiError)
    return res.status(err.status).json({ error: err.code, details: err.details });
  if (err?.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'file_too_large' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'payload_too_large' });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'invalid_json' });
  if (err?.code === 'P2002') return res.status(409).json({ error: 'conflict' });
  console.error(err);
  res.status(500).json({ error: 'internal_error' });
}
