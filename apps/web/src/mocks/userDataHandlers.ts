import { http, HttpResponse } from 'msw';
import type { ContentType, FavoriteItem, HistoryItem } from '../lib/apiClient';

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Paged<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
};

type FavKey = string; // `${profileId}::${contentType}::${contentId}`
type HistKey = string; // `${profileId}::${contentType}::${contentId}`

function favKeyOf(f: Pick<FavoriteItem, 'profileId' | 'contentType' | 'contentId'>): FavKey {
  return `${f.profileId}::${f.contentType}::${f.contentId}`;
}
function histKeyOf(h: Pick<HistoryItem, 'profileId' | 'contentType' | 'contentId'>): HistKey {
  return `${h.profileId}::${h.contentType}::${h.contentId}`;
}

// In-memory stores keyed by profileId for easy filtering
const favoritesByProfile = new Map<string, Map<FavKey, FavoriteItem>>();
const historyByProfile = new Map<string, Map<HistKey, HistoryItem>>();

function getFavBucket(profileId: string) {
  let bucket = favoritesByProfile.get(profileId);
  if (!bucket) {
    bucket = new Map();
    favoritesByProfile.set(profileId, bucket);
  }
  return bucket;
}
function getHistBucket(profileId: string) {
  let bucket = historyByProfile.get(profileId);
  if (!bucket) {
    bucket = new Map();
    historyByProfile.set(profileId, bucket);
  }
  return bucket;
}

function parsePageLimit(params: URLSearchParams) {
  const page = Math.max(1, Number(params.get('page') || '1'));
  const limit = Math.max(1, Math.min(100, Number(params.get('limit') || '20')));
  return { page, limit };
}

function applyContentTypeFilter<T extends { contentType: ContentType }>(items: T[], params: URLSearchParams): T[] {
  const contentType = params.get('contentType') as ContentType | null;
  if (contentType && ['MOVIE', 'SERIES', 'LIVE'].includes(contentType)) {
    return items.filter((i) => i.contentType === contentType);
  }
  return items;
}

function paginate<T>(items: T[], page: number, limit: number): Paged<T> {
  const total = items.length;
  const start = (page - 1) * limit;
  const slice = items.slice(start, start + limit);
  return { items: slice, total, page, limit };
}

export const userDataHandlers = [
  // Favorites
  http.get('/api/user-data/favorites', async ({ request }) => {
    await delay(150);
    const url = new URL(request.url);
    const profileId = url.searchParams.get('profileId');
    if (!profileId) return HttpResponse.json({ message: 'profileId required' }, { status: 400 });

    const bucket = getFavBucket(profileId);
    const list = Array.from(bucket.values()).sort(
      (a, b) => (b.createdAt ? Date.parse(b.createdAt) : 0) - (a.createdAt ? Date.parse(a.createdAt) : 0)
    );
    const filtered = applyContentTypeFilter(list, url.searchParams);
    const { page, limit } = parsePageLimit(url.searchParams);
    const resp = paginate(filtered, page, limit);
    return HttpResponse.json(resp);
  }),

  http.post('/api/user-data/favorites', async ({ request }) => {
    await delay(120);
    const body = (await request.json()) as {
      profileId: string;
      contentId: string;
      contentType: ContentType;
      title: string;
      poster?: string | null;
    };

    // Basic validation
    if (!body?.profileId || !body?.contentId || !body?.contentType) {
      return HttpResponse.json({ message: 'Missing fields' }, { status: 400 });
    }

    const bucket = getFavBucket(body.profileId);
    const key = favKeyOf(body);
    const existing = bucket.get(key);
    if (existing) {
      // Idempotent create
      return HttpResponse.json({ created: false, favorite: existing });
    }

    const now = new Date().toISOString();
    const favorite: FavoriteItem = {
      id: key,
      profileId: body.profileId,
      contentId: body.contentId,
      contentType: body.contentType,
      title: body.title,
      poster: body.poster ?? null,
      createdAt: now
    };
    bucket.set(key, favorite);
    return HttpResponse.json({ created: true, favorite });
  }),

  http.delete('/api/user-data/favorites', async ({ request }) => {
    await delay(100);
    const body = (await request.json()) as { profileId: string; contentId: string; contentType: ContentType };
    if (!body?.profileId || !body?.contentId || !body?.contentType) {
      return HttpResponse.json({ message: 'Missing fields' }, { status: 400 });
    }
    const bucket = getFavBucket(body.profileId);
    const key = favKeyOf(body);
    bucket.delete(key); // idempotent remove
    return HttpResponse.json({ success: true });
  }),

  // History
  http.get('/api/user-data/history', async ({ request }) => {
    await delay(150);
    const url = new URL(request.url);
    const profileId = url.searchParams.get('profileId');
    if (!profileId) return HttpResponse.json({ message: 'profileId required' }, { status: 400 });

    const bucket = getHistBucket(profileId);
    const list = Array.from(bucket.values()).sort(
      (a, b) => (b.lastWatchedAt ? Date.parse(b.lastWatchedAt) : 0) - (a.lastWatchedAt ? Date.parse(a.lastWatchedAt) : 0)
    );
    const filtered = applyContentTypeFilter(list, url.searchParams);
    const { page, limit } = parsePageLimit(url.searchParams);
    const resp = paginate(filtered, page, limit);
    return HttpResponse.json(resp);
  }),

  http.post('/api/user-data/history', async ({ request }) => {
    await delay(120);
    const body = (await request.json()) as {
      profileId: string;
      contentId: string;
      contentType: Exclude<ContentType, 'LIVE'>;
      positionSeconds: number;
      durationSeconds: number;
      title?: string;
      poster?: string | null;
    };

    if (!body?.profileId || !body?.contentId || !body?.contentType) {
      return HttpResponse.json({ message: 'Missing fields' }, { status: 400 });
    }
    // Guard skip for LIVE without narrowing error: treat any non-MOVIE/SERIES content as no-op.
    if (body.contentType !== 'MOVIE' && body.contentType !== 'SERIES') {
      return HttpResponse.json({ success: true });
    }

    const bucket = getHistBucket(body.profileId);
    const key = histKeyOf(body);
    const nowIso = new Date().toISOString();
    const existing = bucket.get(key);

    const normalizedPos = Math.max(0, Math.floor(body.positionSeconds || 0));
    const normalizedDur = Math.max(1, Math.floor(body.durationSeconds || 1));

    const upserted: HistoryItem = existing
      ? {
          ...existing,
          positionSeconds: normalizedPos,
          durationSeconds: normalizedDur,
          lastWatchedAt: nowIso,
          title: body.title ?? existing.title,
          poster: body.poster ?? existing.poster
        }
      : {
          id: key,
          profileId: body.profileId,
          contentId: body.contentId,
          contentType: body.contentType,
          positionSeconds: normalizedPos,
          durationSeconds: normalizedDur,
          lastWatchedAt: nowIso,
          title: body.title ?? `Title ${body.contentId}`,
          poster: body.poster ?? null
        };

    bucket.set(key, upserted);
    return HttpResponse.json({ success: true, item: upserted });
  }),

  http.delete('/api/user-data/history', async ({ request }) => {
    await delay(100);
    const body = (await request.json()) as { profileId: string; contentId: string; contentType: ContentType };
    if (!body?.profileId || !body?.contentId || !body?.contentType) {
      return HttpResponse.json({ message: 'Missing fields' }, { status: 400 });
    }
    const bucket = getHistBucket(body.profileId);
    const key = histKeyOf(body);
    bucket.delete(key); // idempotent
    return HttpResponse.json({ success: true });
  })
];