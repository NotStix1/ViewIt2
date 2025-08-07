import type { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { prisma } from '../../shared/prisma.js';
import { sendOk } from '../../shared/responses.js';
import { badRequest, notFound } from '../../shared/errors.js';
import {
  CreateFavoriteSchema,
  DeleteFavoriteSchema,
  ListFavoritesQuerySchema,
  UpsertHistorySchema,
  DeleteHistorySchema,
  ListHistoryQuerySchema,
  type CreateFavoriteInput,
  type DeleteFavoriteInput,
  type ListFavoritesQuery,
  type UpsertHistoryInput,
  type DeleteHistoryInput,
  type ListHistoryQuery,
} from './schemas.js';

// Light rate limiter for POSTs: 60 req / 15 min / IP
export const userDataMutationsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});

// Helpers

async function assertProfileOwnership(userId: string, profileId: string) {
  const profile = await prisma.profile.findFirst({
    where: { id: profileId, userId },
    select: { id: true },
  });
  if (!profile) {
    throw notFound('Profile not found');
  }
}

function pickFavorite(f: {
  id: string;
  profileId: string;
  contentId: string;
  contentType: string;
  title: string;
  poster: string | null;
  createdAt: Date;
}) {
  return {
    id: f.id,
    profileId: f.profileId,
    contentId: f.contentId,
    contentType: f.contentType,
    title: f.title,
    poster: f.poster ?? undefined,
    createdAt: f.createdAt,
  };
}

function pickHistory(h: {
  id: string;
  profileId: string;
  contentId: string;
  contentType: string;
  positionSeconds: number;
  durationSeconds: number;
  lastWatchedAt: Date;
}) {
  return {
    id: h.id,
    profileId: h.profileId,
    contentId: h.contentId,
    contentType: h.contentType,
    positionSeconds: h.positionSeconds,
    durationSeconds: h.durationSeconds,
    lastWatchedAt: h.lastWatchedAt,
  };
}

// Favorites

export async function createFavorite(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as any).user as { id: string; email: string };
    const input: CreateFavoriteInput = CreateFavoriteSchema.parse(req.body);
    await assertProfileOwnership(user.id, input.profileId);

    // Upsert semantics based on unique (profileId, contentId, contentType)
    const existing = await prisma.favorite.findUnique({
      where: {
        profileId_contentId_contentType: {
          profileId: input.profileId,
          contentId: input.contentId,
          contentType: input.contentType as any,
        },
      },
      select: {
        id: true,
        profileId: true,
        contentId: true,
        contentType: true,
        title: true,
        poster: true,
        createdAt: true,
      },
    });

    if (existing) {
      return res.status(200).json({ created: false, favorite: pickFavorite(existing) });
    }

    const created = await prisma.favorite.create({
      data: {
        profileId: input.profileId,
        contentId: input.contentId,
        contentType: input.contentType as any,
        title: input.title,
        poster: input.poster,
      },
      select: {
        id: true,
        profileId: true,
        contentId: true,
        contentType: true,
        title: true,
        poster: true,
        createdAt: true,
      },
    });

    return res.status(201).json({ created: true, favorite: pickFavorite(created) });
  } catch (err) {
    return next(err);
  }
}

export async function deleteFavorite(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as any).user as { id: string; email: string };
    const input: DeleteFavoriteInput = DeleteFavoriteSchema.parse(req.body);
    await assertProfileOwnership(user.id, input.profileId);

    const existing = await prisma.favorite.findUnique({
      where: {
        profileId_contentId_contentType: {
          profileId: input.profileId,
          contentId: input.contentId,
          contentType: input.contentType as any,
        },
      },
      select: { id: true },
    });

    if (existing) {
      await prisma.favorite.delete({ where: { id: existing.id } });
    }

    return sendOk(res, { success: true });
  } catch (err) {
    return next(err);
  }
}

export async function listFavorites(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as any).user as { id: string; email: string };
    const query: ListFavoritesQuery = ListFavoritesQuerySchema.parse(req.query);
    await assertProfileOwnership(user.id, query.profileId);

    const where: any = {
      profileId: query.profileId,
      ...(query.contentType ? { contentType: query.contentType } : {}),
    };

    const page = query.page ?? 1;
    const limit = query.limit ?? 100;
    const skip = (page - 1) * limit;

    const items = await prisma.favorite.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
      select: {
        id: true,
        profileId: true,
        contentId: true,
        contentType: true,
        title: true,
        poster: true,
        createdAt: true,
      },
    });

    return sendOk(res, items.map(pickFavorite));
  } catch (err) {
    return next(err);
  }
}

// Watch History

export async function upsertHistory(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as any).user as { id: string; email: string };
    const input: UpsertHistoryInput = UpsertHistorySchema.parse(req.body);
    await assertProfileOwnership(user.id, input.profileId);

    if (input.positionSeconds > input.durationSeconds) {
      return next(badRequest('positionSeconds cannot be greater than durationSeconds'));
    }

    const record = await prisma.watchHistory.upsert({
      where: {
        profileId_contentId_contentType: {
          profileId: input.profileId,
          contentId: input.contentId,
          contentType: input.contentType as any,
        },
      },
      update: {
        positionSeconds: input.positionSeconds,
        durationSeconds: input.durationSeconds,
        lastWatchedAt: new Date(),
      },
      create: {
        profileId: input.profileId,
        contentId: input.contentId,
        contentType: input.contentType as any,
        positionSeconds: input.positionSeconds,
        durationSeconds: input.durationSeconds,
        lastWatchedAt: new Date(),
      },
      select: {
        id: true,
        profileId: true,
        contentId: true,
        contentType: true,
        positionSeconds: true,
        durationSeconds: true,
        lastWatchedAt: true,
      },
    });

    return sendOk(res, pickHistory(record));
  } catch (err) {
    return next(err);
  }
}

export async function listHistory(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as any).user as { id: string; email: string };
    const query: ListHistoryQuery = ListHistoryQuerySchema.parse(req.query);
    await assertProfileOwnership(user.id, query.profileId);

    const where: any = {
      profileId: query.profileId,
      ...(query.contentType ? { contentType: query.contentType } : {}),
    };

    const page = query.page ?? 1;
    const limit = query.limit ?? 100;
    const skip = (page - 1) * limit;

    const items = await prisma.watchHistory.findMany({
      where,
      orderBy: { lastWatchedAt: 'desc' },
      skip,
      take: limit,
      select: {
        id: true,
        profileId: true,
        contentId: true,
        contentType: true,
        positionSeconds: true,
        durationSeconds: true,
        lastWatchedAt: true,
      },
    });

    return sendOk(res, items.map(pickHistory));
  } catch (err) {
    return next(err);
  }
}

export async function deleteHistory(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as any).user as { id: string; email: string };
    const input: DeleteHistoryInput = DeleteHistorySchema.parse(req.body);
    await assertProfileOwnership(user.id, input.profileId);

    const existing = await prisma.watchHistory.findUnique({
      where: {
        profileId_contentId_contentType: {
          profileId: input.profileId,
          contentId: input.contentId,
          contentType: input.contentType as any,
        },
      },
      select: { id: true },
    });

    if (existing) {
      await prisma.watchHistory.delete({ where: { id: existing.id } });
    }

    return sendOk(res, { success: true });
  } catch (err) {
    return next(err);
  }
}