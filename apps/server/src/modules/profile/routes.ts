import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../../shared/prisma.js';
import { sendOk } from '../../shared/responses.js';
import { badRequest, notFound } from '../../shared/errors.js';
import { authMiddleware } from '../auth/middleware.js';
import { CreateProfileSchema, UpdateProfileSchema } from './schemas.js';

const router = Router();

// All profile routes require authentication
router.use(authMiddleware);

// GET /api/profiles - list current user's profiles
router.get('/', async (req: Request, res: Response) => {
  const user = (req as any).user as { id: string; email: string };
  const profiles = await prisma.profile.findMany({
    where: { userId: user.id },
    select: { id: true, name: true, avatar: true },
    orderBy: { createdAt: 'asc' },
  });
  return sendOk(res, profiles);
});

// POST /api/profiles - create profile
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user as { id: string; email: string };
    const parsed = CreateProfileSchema.parse(req.body);

    // Enforce unique (userId, name)
    const existing = await prisma.profile.findFirst({
      where: { userId: user.id, name: parsed.name },
      select: { id: true },
    });
    if (existing) {
      return res.status(409).json({ error: 'Conflict', message: 'Profile name already exists for this user' });
    }

    const created = await prisma.profile.create({
      data: { userId: user.id, name: parsed.name, avatar: parsed.avatar },
      select: { id: true, name: true, avatar: true },
    });
    return sendOk(res, created);
  } catch (err) {
    if (err instanceof z.ZodError) return next(badRequest('Invalid request body'));
    return next(err);
  }
});

// PATCH /api/profiles/:id - update profile if belongs to user
router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user as { id: string; email: string };
    const { id } = req.params;
    const parsed = UpdateProfileSchema.parse(req.body);

    // Ensure profile belongs to user
    const profile = await prisma.profile.findFirst({
      where: { id, userId: user.id },
      select: { id: true },
    });
    if (!profile) {
      return next(notFound('Profile not found'));
    }

    // If updating name, enforce unique (userId, name)
    if (parsed.name) {
      const conflictName = await prisma.profile.findFirst({
        where: { userId: user.id, name: parsed.name, NOT: { id } },
        select: { id: true },
      });
      if (conflictName) {
        return res.status(409).json({ error: 'Conflict', message: 'Profile name already exists for this user' });
      }
    }

    const updated = await prisma.profile.update({
      where: { id },
      data: { name: parsed.name ?? undefined, avatar: parsed.avatar ?? undefined },
      select: { id: true, name: true, avatar: true },
    });
    return sendOk(res, updated);
  } catch (err) {
    if (err instanceof z.ZodError) return next(badRequest('Invalid request body'));
    return next(err);
  }
});

// DELETE /api/profiles/:id - delete if belongs to user
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = (req as any).user as { id: string; email: string };
    const { id } = req.params;

    const profile = await prisma.profile.findFirst({
      where: { id, userId: user.id },
      select: { id: true },
    });
    if (!profile) {
      return next(notFound('Profile not found'));
    }

    await prisma.profile.delete({ where: { id } });
    return sendOk(res, { success: true });
  } catch (err) {
    return next(err);
  }
});

export default router;