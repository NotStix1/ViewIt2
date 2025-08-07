import { Router, type Request, type Response, type NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../../shared/prisma.js';
import { sendOk } from '../../shared/responses.js';
import { badRequest, unauthorized } from '../../shared/errors.js';
import { hashPassword, verifyPassword } from '../../shared/security/password.js';
import { signJwt } from '../../shared/security/jwt.js';
import { RegisterSchema, LoginSchema } from './schemas.js';
import { authMiddleware } from './middleware.js';

const router = Router();

// Per-route stricter limiter: 10 requests / 5 minutes / IP
const authLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

// Helpers
function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function pickUser(u: { id: string; email: string }) {
  return { id: u.id, email: u.email };
}

// POST /api/auth/register
router.post('/register', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = RegisterSchema.parse(req.body);
    const email = normalizeEmail(parsed.email);
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      // 409 Conflict for existing email
      return res.status(409).json({ error: 'Conflict', message: 'Email already registered' });
    }
    const passwordHash = await hashPassword(parsed.password);
    const user = await prisma.user.create({
      data: { email, passwordHash },
      select: { id: true, email: true },
    });

    const token = signJwt({ sub: user.id, email: user.email });
    return sendOk(res, { token, user: pickUser(user) });
  } catch (err) {
    if (err instanceof z.ZodError) return next(badRequest('Invalid request body'));
    return next(err);
  }
});

// POST /api/auth/login
router.post('/login', authLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = LoginSchema.parse(req.body);
    const email = normalizeEmail(parsed.email);
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, passwordHash: true },
    });
    if (!user) {
      return next(unauthorized('Invalid email or password'));
    }
    const ok = await verifyPassword(parsed.password, user.passwordHash);
    if (!ok) {
      return next(unauthorized('Invalid email or password'));
    }
    const token = signJwt({ sub: user.id, email: user.email });
    return sendOk(res, { token, user: pickUser(user) });
  } catch (err) {
    if (err instanceof z.ZodError) return next(badRequest('Invalid request body'));
    return next(err);
  }
});

// GET /api/auth/me (auth required)
router.get('/me', authMiddleware, async (req: Request, res: Response) => {
  // req.user is attached by authMiddleware
  return sendOk(res, { user: (req as any).user });
});

// POST /api/auth/logout
router.post('/logout', (_req: Request, res: Response) => {
  // Stateless JWT: nothing to invalidate on server side
  return sendOk(res, { success: true });
});

export default router;