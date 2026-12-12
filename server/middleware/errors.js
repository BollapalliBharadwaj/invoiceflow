import { ZodError } from 'zod';
export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export function fail(status, message) {
  throw new Problem(status, message);
}
export function safeError(error) {
  if (error instanceof Problem) return error;
  if (error instanceof ZodError)
    return new Problem(
      400,
      error.issues
        .slice(0, 3)
        .map((x) => (x.path.join('.') || 'Input') + ' — ' + x.message)
        .join('. '),
    );
  if (error.code === 'ER_DUP_ENTRY') return new Problem(409, 'A record with these details already exists.');
  if (error.code === 'ER_ROW_IS_REFERENCED_2')
    return new Problem(409, 'This client has invoice history and must be retained.');
  if (error.type === 'entity.parse.failed') return new Problem(400, 'Invalid JSON.');
  if (error.type === 'entity.too.large') return new Problem(413, 'Request is too large.');
  console.error('Request error', error.code || error.name);
  return new Problem(500, 'The request could not be completed.');
}
