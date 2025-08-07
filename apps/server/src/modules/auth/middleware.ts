import type { Request, Response, NextFunction } from 'express';
import { verifyJwt } from '../../shared/security/jwt.js';
import { unauthorized } from '../../shared/errors.js';

export function authMiddleware(req: Request, _res: Response, next: NextFunction) {
  const header = req.header('Authorization') ?? req.header('authorization');
  if (!header || !header.startsWith('Bearer ')) {
    return next(unauthorized('Missing or invalid Authorization header'));
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    return next(unauthorized('Missing token'));
  }
  const payload = verifyJwt(token);
  if (!payload || typeof payload.sub !== 'string' || typeof payload.email !== 'string') {
    return next(unauthorized('Invalid or expired token'));
  }

  // Attach a minimal user object for downstream handlers
  (req as any).user = { id: payload.sub, email: payload.email };

  return next();
}