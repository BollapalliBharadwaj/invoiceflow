import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { fail } from './errors.js';
export const bearer = (req) => /^Bearer ([^\s]+)$/i.exec(req.get('Authorization') || '')?.[1];
export function authenticated(req, res, next) {
  try {
    const token = jwt.verify(bearer(req), config.secret, {
      algorithms: ['HS256'],
      issuer: 'invoiceflow',
      audience: 'invoiceflow-web',
    });
    req.owner = Number(token.sub);
  } catch {
    return fail(401, 'Please sign in to continue.');
  }
  next();
}
