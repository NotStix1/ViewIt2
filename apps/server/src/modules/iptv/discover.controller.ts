import type { Request, Response, NextFunction } from 'express';
import { sendOk } from '../../shared/responses.js';
import { unauthorized } from '../../shared/errors.js';
import { prisma } from '../../shared/prisma.js';
import XtreamClient from './xtreamClient.js';
import { TrendingQuerySchema, SearchQuerySchema } from './discover.schemas.js';
import { decryptIPTVPassword } from './credentials.js';

// Types mirrored from XtreamClient
type NormalizedType = 'LIVE' | 'MOVIE' | 'SERIES';
type StreamKind = 'live' | 'movie' | 'series';
type NormalizedItem = ReturnType<typeof XtreamClient.toNormalizedItem> extends infer R ? R extends object ? R : never : never;

function requireUserId(req: Request): string {
  const user = (req as any).user as { id: string } | undefined;
  if (!user?.id) throw unauthorized('Authentication required');
  return user.id;
}

async function requireClientForAccount(accountId: string, userId: string): Promise<{ client: XtreamClient }> {
  const account = await prisma.iPTVAccount.findFirst({ where: { id: accountId, userId } });
  if (!account) {
    const err: any = new Error('Account not found');
    err.statusCode = 404;
    err.name = 'AppError';
    throw err;
  }
  const plain = decryptIPTVPassword(account.passwordEnc);
  const client = new XtreamClient(account.serverUrl, account.username, plain);
  return { client };
}

// Simple keyword sets for heuristics
const LIVE_KEYWORDS = ['news', 'sport', 'sports', 'espn', 'sky', 'bbc', 'cnn', 'fox', 'ufc', 'f1', 'premier', 'premiere', 'la liga', 'nba'];
const VOD_KEYWORDS = ['new', 'top', 'trending', 'popular', 'hit', '2023', '2024', '2025'];

// Score helpers
function includesKeyword(title: string, keywords: string[]): boolean {
  const t = title.toLowerCase();
  return keywords.some((k) => t.includes(k));
}

function scoreLive(title: string, nowHasEpg: boolean): number {
  let score = 0;
  if (includesKeyword(title, LIVE_KEYWORDS)) score += 5;
  if (nowHasEpg) score += 3;
  // small tie breaker by length
  score += Math.min(2, Math.max(0, 20 - Math.abs(title.length - 12)) / 10);
  return score;
}

function parseYearMaybe(y: unknown): number | null {
  const n = Number(y);
  if (!Number.isFinite(n)) return null;
  if (n > 1900 && n < 3000) return n;
  return null;
}

function scoreVod(title: string, year: number | null): number {
  let score = 0;
  if (includesKeyword(title, VOD_KEYWORDS)) score += 4;
  if (year) score += Math.max(0, (year - 2000) / 5); // newer gets higher
  return score;
}

type TypedItem = (NormalizedItem & { type: NormalizedType });

function takeBalanced(live: TypedItem[], movies: TypedItem[], series: TypedItem[], totalLimit: number, defaults = { live: 5, movie: 10, series: 10 }): TypedItem[] {
  const desiredLive = Math.min(defaults.live, totalLimit);
  const desiredMovie = Math.min(defaults.movie, Math.max(0, totalLimit - desiredLive));
  const desiredSeries = Math.min(defaults.series, Math.max(0, totalLimit - desiredLive - desiredMovie));

  const pickLive = live.slice(0, desiredLive);
  const pickMovie = movies.slice(0, desiredMovie);
  const pickSeries = series.slice(0, desiredSeries);

  let combined = [...pickLive, ...pickMovie, ...pickSeries];

  if (combined.length < totalLimit) {
    // fill remainder by best of the rest
    const rest = [...live.slice(pickLive.length), ...movies.slice(pickMovie.length), ...series.slice(pickSeries.length)];
    combined = combined.concat(rest.slice(0, Math.max(0, totalLimit - combined.length)));
  }

  return combined;
}

// GET /api/iptv/discover/trending
export async function trending(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = requireUserId(req);
    const { accountId, limit } = TrendingQuerySchema.parse(req.query);

    const { client } = await requireClientForAccount(accountId, userId);

    // Parallel fetch
    const [liveRaw, vodRaw, seriesRaw] = await Promise.all([
      client.getLiveStreams(),
      client.getVodStreams(),
      client.getSeries()
    ]);

    // EPG boost: attempt to fetch short epg for top N live channels quickly
    // TODO: introduce caching later to avoid repeated EPG calls
    const topLiveSample = liveRaw.slice(0, 20);
    const epgNowSet = new Set<string>();
    await Promise.all(
      topLiveSample.map(async (ch) => {
        try {
          if (!ch.stream_id) return;
          const epg = await client.getEpg(String(ch.stream_id));
          const now = Date.now();
          const hasNow = epg.some((e) => {
            const s = Date.parse(e.start);
            const ee = Date.parse(e.end);
            return s <= now && now <= ee;
          });
          if (hasNow) epgNowSet.add(String(ch.stream_id));
        } catch {
          // ignore EPG failures
        }
      })
    );

    // Score and sort
    const liveTyped: TypedItem[] = liveRaw
      .map((r) => XtreamClient.toNormalizedItem('LIVE', r))
      .map((it) => ({ ...it, type: 'LIVE' as const }))
      .sort((a, b) => {
        const sa = scoreLive(a.title, epgNowSet.has(a.id));
        const sb = scoreLive(b.title, epgNowSet.has(b.id));
        return sb - sa;
      });

    const movieTyped: TypedItem[] = vodRaw
      .map((r) => XtreamClient.toNormalizedItem('MOVIE', r))
      .map((it) => ({ ...it, type: 'MOVIE' as const }))
      .sort((a, b) => {
        const ya = parseYearMaybe((a as any).year);
        const yb = parseYearMaybe((b as any).year);
        const sa = scoreVod(a.title, ya);
        const sb = scoreVod(b.title, yb);
        return sb - sa;
      });

    const seriesTyped: TypedItem[] = seriesRaw
      .map((r) => XtreamClient.toNormalizedItem('SERIES', r))
      .map((it) => ({ ...it, type: 'SERIES' as const }))
      .sort((a, b) => {
        const sa = scoreVod(a.title, null);
        const sb = scoreVod(b.title, null);
        return sb - sa;
      });

    const items = takeBalanced(liveTyped, movieTyped, seriesTyped, limit);

    return sendOk(res, { items });
  } catch (e) {
    return next(e);
  }
}

// GET /api/iptv/discover/search
export async function search(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = requireUserId(req);
    const { accountId, q, types, limit } = SearchQuerySchema.parse(req.query);
    const needle = q.toLowerCase();

    const { client } = await requireClientForAccount(accountId, userId);

    const wantLive = types.includes('live');
    const wantMovie = types.includes('movie');
    const wantSeries = types.includes('series');

    const promises: Array<Promise<TypedItem[]>> = [];
    if (wantLive) {
      promises.push(
        client.getLiveStreams().then((arr) =>
          arr
            .filter((x: any) => String(x?.name ?? '').toLowerCase().includes(needle))
            .map((r) => ({ ...XtreamClient.toNormalizedItem('LIVE', r), type: 'LIVE' as const }))
        )
      );
    }
    if (wantMovie) {
      promises.push(
        client.getVodStreams().then((arr) =>
          arr
            .filter((x: any) => String(x?.name ?? '').toLowerCase().includes(needle))
            .map((r) => ({ ...XtreamClient.toNormalizedItem('MOVIE', r), type: 'MOVIE' as const }))
        )
      );
    }
    if (wantSeries) {
      promises.push(
        client.getSeries().then((arr) =>
          arr
            .filter((x: any) => String(x?.name ?? '').toLowerCase().includes(needle))
            .map((r) => ({ ...XtreamClient.toNormalizedItem('SERIES', r), type: 'SERIES' as const }))
        )
      );
    }

    const results = await Promise.all(promises);
    const merged = results.flat();

    // Simple ranking: prefer exact startsWith, then includes, then by type order (movies/series/live) for determinism
    const ranked = merged
      .sort((a, b) => {
        const at = a.title.toLowerCase();
        const bt = b.title.toLowerCase();
        const aStart = at.startsWith(needle) ? 1 : 0;
        const bStart = bt.startsWith(needle) ? 1 : 0;
        if (aStart !== bStart) return bStart - aStart;
        const aIncl = at.includes(needle) ? 1 : 0;
        const bIncl = bt.includes(needle) ? 1 : 0;
        if (aIncl !== bIncl) return bIncl - aIncl;
        const order = { MOVIE: 2, SERIES: 1, LIVE: 0 } as const;
        return order[b.type] - order[a.type];
      })
      .slice(0, limit);

    return sendOk(res, { items: ranked });
  } catch (e) {
    return next(e);
  }
}

/**
 * TODO:
 * - Add in-memory caching for trending components (e.g., 60s) to reduce load on Xtream.
 * - Consider server-side highlighting snippets for search results.
 */