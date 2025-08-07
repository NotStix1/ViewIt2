import type { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { prisma } from '../../shared/prisma.js';
import { sendOk } from '../../shared/responses.js';
import { AppError, badRequest, notFound, unauthorized } from '../../shared/errors.js';
import XtreamClient, { XtreamClient as ClientCls } from './xtreamClient.js';
import {
  CreateAccountSchema,
  UpdateAccountSchema,
  IdParamSchema,
  AccountIdQuerySchema,
  ContentSummaryQuerySchema,
  LiveListQuerySchema,
  MoviesListQuerySchema,
  SeriesListQuerySchema,
  EpgQuerySchema,
  StreamUrlQuerySchema,
} from './schemas.js';
import { createIPTVAccount, updateIPTVAccountEncrypted, decryptIPTVPassword } from './credentials.js';

// Helpers
function requireUserId(req: Request): string {
  const user = (req as any).user as { id: string } | undefined;
  if (!user?.id) throw unauthorized('Authentication required');
  return user.id;
}

async function getOwnedAccountOr404(id: string, userId: string) {
  const account = await prisma.iPTVAccount.findFirst({ where: { id, userId } });
  if (!account) throw notFound('Account not found');
  return account;
}

function buildClient(serverUrl: string, username: string, passwordPlain: string) {
  return new ClientCls(serverUrl, username, passwordPlain);
}

function paginate<T>(items: T[], page = 1, limit = 200) {
  const start = (page - 1) * limit;
  const end = start + limit;
  return items.slice(start, end);
}

// Rate limiter for mutating endpoints
export const iptvMutationsLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
});

// Controllers

// GET /api/iptv/accounts
export async function listAccounts(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = requireUserId(req);
    const accounts = await prisma.iPTVAccount.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, serverUrl: true, username: true, createdAt: true, updatedAt: true },
    });
    return sendOk(res, { accounts });
  } catch (e) {
    return next(e);
  }
}

// POST /api/iptv/accounts
export async function createAccount(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = requireUserId(req);
    const body = CreateAccountSchema.parse(req.body);

    if (body.test) {
      const client = buildClient(body.serverUrl, body.username, body.password);
      // Validate credentials against Xtream
      await client.getAuth().catch((err) => {
        const msg = err instanceof AppError ? err.message : 'Failed to authenticate with Xtream';
        throw badRequest(msg);
      });
    }

    const account = await createIPTVAccount({
      serverUrl: body.serverUrl,
      username: body.username,
      password: body.password,
      userId,
    });

    return sendOk(res, {
      account: { id: account.id, serverUrl: account.serverUrl, username: account.username, createdAt: account.createdAt, updatedAt: account.updatedAt },
    });
  } catch (e) {
    return next(e);
  }
}

// PATCH /api/iptv/accounts/:id
export async function updateAccount(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = requireUserId(req);
    const { id } = IdParamSchema.parse(req.params);
    const body = UpdateAccountSchema.parse(req.body);

    const existing = await getOwnedAccountOr404(id, userId);

    const effective = {
      serverUrl: body.serverUrl ?? existing.serverUrl,
      username: body.username ?? existing.username,
      password: body.password ?? decryptIPTVPassword(existing.passwordEnc),
    };

    if (body.test) {
      const client = buildClient(effective.serverUrl, effective.username, effective.password);
      await client.getAuth().catch((err) => {
        const msg = err instanceof AppError ? err.message : 'Failed to authenticate with Xtream';
        throw badRequest(msg);
      });
    }

    const updated = await updateIPTVAccountEncrypted(id, {
      serverUrl: body.serverUrl,
      username: body.username,
      password: body.password,
    });

    return sendOk(res, {
      account: { id: updated.id, serverUrl: updated.serverUrl, username: updated.username, createdAt: updated.createdAt, updatedAt: updated.updatedAt },
    });
  } catch (e) {
    return next(e);
  }
}

// DELETE /api/iptv/accounts/:id
export async function deleteAccount(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = requireUserId(req);
    const { id } = IdParamSchema.parse(req.params);
    await getOwnedAccountOr404(id, userId);

    await prisma.iPTVAccount.delete({ where: { id } });
    return sendOk(res, { status: 'ok' });
  } catch (e) {
    return next(e);
  }
}

// POST /api/iptv/accounts/:id/test
export async function testAccount(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = requireUserId(req);
    const { id } = IdParamSchema.parse(req.params);
    const account = await getOwnedAccountOr404(id, userId);

    const plain = decryptIPTVPassword(account.passwordEnc);
    const client = buildClient(account.serverUrl, account.username, plain);

    const info = await client.getAuth().catch((err) => {
      const msg = err instanceof AppError ? err.message : 'Failed to authenticate with Xtream';
      throw badRequest(msg);
    });

    return sendOk(res, { ok: true, info });
  } catch (e) {
    return next(e);
  }
}

// Content endpoints helpers
async function requireClientForAccount(accountId: string, userId: string): Promise<{ client: XtreamClient; account: { serverUrl: string; username: string } }> {
  const account = await getOwnedAccountOr404(accountId, userId);
  const plain = decryptIPTVPassword(account.passwordEnc);
  const client = buildClient(account.serverUrl, account.username, plain);
  return { client, account: { serverUrl: account.serverUrl, username: account.username } };
}

// GET /api/iptv/content/summary?accountId=...
export async function contentSummary(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = requireUserId(req);
    const { accountId } = ContentSummaryQuerySchema.parse(req.query);

    const { client } = await requireClientForAccount(accountId, userId);

    const [liveCategories, vodCategories, seriesCategories] = await Promise.all([
      client.getLiveCategories(),
      client.getVodCategories(),
      client.getSeriesCategories(),
    ]);

    return sendOk(res, {
      liveCategories: liveCategories.map((c) => ({ id: c.category_id, name: c.category_name })),
      vodCategories: vodCategories.map((c) => ({ id: c.category_id, name: c.category_name })),
      seriesCategories: seriesCategories.map((c) => ({ id: c.category_id, name: c.category_name })),
    });
  } catch (e) {
    return next(e);
  }
}

// GET /api/iptv/live
export async function listLive(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = requireUserId(req);
    const { accountId, categoryId, page, limit } = LiveListQuerySchema.parse(req.query);

    const { client } = await requireClientForAccount(accountId, userId);
    const items = await client.getLiveStreams(categoryId);
    const normalized = items.map((x) => XtreamClient.toNormalizedItem('LIVE', x));
    return sendOk(res, { items: paginate(normalized, page, limit) });
  } catch (e) {
    return next(e);
  }
}

// GET /api/iptv/movies
export async function listMovies(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = requireUserId(req);
    const { accountId, categoryId, page, limit } = MoviesListQuerySchema.parse(req.query);

    const { client } = await requireClientForAccount(accountId, userId);
    const items = await client.getVodStreams(categoryId);
    const normalized = items.map((x) => XtreamClient.toNormalizedItem('MOVIE', x));
    return sendOk(res, { items: paginate(normalized, page, limit) });
  } catch (e) {
    return next(e);
  }
}

// GET /api/iptv/series
export async function listSeries(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = requireUserId(req);
    const { accountId, categoryId, page, limit } = SeriesListQuerySchema.parse(req.query);

    const { client } = await requireClientForAccount(accountId, userId);
    const items = await client.getSeries(categoryId);
    const normalized = items.map((x) => XtreamClient.toNormalizedItem('SERIES', x));
    return sendOk(res, { items: paginate(normalized, page, limit) });
  } catch (e) {
    return next(e);
  }
}

// GET /api/iptv/epg
export async function listEpg(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = requireUserId(req);
    const { accountId, channelId, hours } = EpgQuerySchema.parse(req.query);

    const { client } = await requireClientForAccount(accountId, userId);
    const from = new Date();
    const to = new Date(from.getTime() + hours * 60 * 60 * 1000);
    const entries = await client.getEpg(channelId, from, to);

    return sendOk(res, { entries });
  } catch (e) {
    return next(e);
  }
}

// GET /api/iptv/stream-url
export async function getStreamUrl(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = requireUserId(req);
    const { accountId, type, id, format } = StreamUrlQuerySchema.parse(req.query);

    const { client } = await requireClientForAccount(accountId, userId);
    const url = client.getStreamUrl(type, id, format);

    return sendOk(res, { url });
  } catch (e) {
    return next(e);
  }
}

export default {
  iptvMutationsLimiter,
  listAccounts,
  createAccount,
  updateAccount,
  deleteAccount,
  testAccount,
  contentSummary,
  listLive,
  listMovies,
  listSeries,
  listEpg,
  getStreamUrl,
};