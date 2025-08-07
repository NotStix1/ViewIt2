import { getEnv } from '../config/env';
import { authStore } from './authStore';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiResponse<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
  // optional normalized validation errors
  issues?: Array<{ path?: string; message: string }>;
}

type Fetcher = typeof fetch;

function buildUrl(path: string) {
  const { VITE_API_BASE_URL } = getEnv();
  // Support relative paths like '/api/auth/login'
  return new URL(path, VITE_API_BASE_URL).toString();
}

function normalizeError(status: number, payload: any): Pick<ApiResponse<unknown>, 'error' | 'issues'> {
  // Standardize zod 400 and conflict 409
  if (status === 400) {
    const issues: Array<{ path?: string; message: string }> = [];
    // Accept backend { message } or zod-like error fields (future-proof)
    if (payload?.issues && Array.isArray(payload.issues)) {
      for (const it of payload.issues) {
        issues.push({ path: (it.path && String(it.path)) || undefined, message: it.message || 'Invalid field' });
      }
    }
    return { error: payload?.message || 'Invalid request', issues: issues.length ? issues : undefined };
  }
  if (status === 401) return { error: payload?.message || 'Unauthorized' };
  if (status === 409) return { error: payload?.message || 'Conflict' };
  if (status === 404) return { error: payload?.message || 'Not found' };
  return { error: payload?.message || payload?.error || 'Request failed' };
}

async function parseBody(res: Response) {
  const contentType = res.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  try {
    return isJson ? await res.json() : await res.text();
  } catch {
    return undefined;
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit & { method?: HttpMethod; fetcher?: Fetcher } = {}
): Promise<ApiResponse<T>> {
  const { VITE_FEATURE_MOCK } = getEnv();
  // In mock mode, still hit app's origin relative paths so MSW can intercept.
  const url = Number(VITE_FEATURE_MOCK) === 1 ? path : buildUrl(path);

  const headers = new Headers(options.headers || {});
  const token = authStore.getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!headers.has('Content-Type') && options.method && options.method !== 'GET') {
    headers.set('Content-Type', 'application/json');
  }

  const doFetch = options.fetcher ?? fetch;

  const res = await doFetch(url, {
    ...options,
    headers,
    // ensure credentials are not sent by default
    credentials: 'omit',
    redirect: 'follow',
    cache: 'no-store'
  });

  const body = await parseBody(res);

  if (!res.ok) {
    const { error, issues } = normalizeError(res.status, body);
    return { ok: false, status: res.status, error, issues } as ApiResponse<T>;
  }

  return { ok: true, status: res.status, data: body as T };
}

/**
 * Typed API modules
 */
export interface User {
  id: string;
  email: string;
}

export interface Profile {
  id: string;
  name: string;
  avatar?: string | null;
}

/**
 * IPTV types
 */
export interface IptvAccount {
  id: string;
  serverUrl: string;
  username: string;
  createdAt: string;
  updatedAt: string;
}
export interface NormalizedItem {
  id: string;
  title: string;
  imageUrl?: string;
  categoryId?: string | number | null;
  description?: string | null;
  meta?: Record<string, unknown> | null;
}
export type DiscoverItemType = 'LIVE' | 'MOVIE' | 'SERIES';
export type DiscoverItem = NormalizedItem & { type: DiscoverItemType };
export interface Category {
  id: string | number;
  name: string;
  count?: number;
}
export interface ContentSummary {
  liveCategories: Category[];
  vodCategories: Category[];
  seriesCategories: Category[];
}
export interface EpgEntry {
  id?: string;
  title: string;
  start: string; // ISO
  end: string; // ISO
  description?: string | null;
}
export type StreamType = 'live' | 'movie' | 'series';
export interface StreamUrlResponse {
  url: string;
}

/**
 * User data (favorites, history)
 */
export type ContentType = 'MOVIE' | 'SERIES' | 'LIVE';

export interface FavoriteItem {
  id?: string;
  profileId: string;
  contentId: string;
  contentType: ContentType;
  title: string;
  poster?: string | null;
  createdAt?: string;
}

export interface HistoryItem {
  id?: string;
  profileId: string;
  contentId: string;
  contentType: ContentType;
  positionSeconds: number;
  durationSeconds: number;
  lastWatchedAt?: string;
  title?: string;
  poster?: string | null;
}

export const api = {
  auth: {
    async register(email: string, password: string) {
      return apiFetch<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
    },
    async login(email: string, password: string) {
      return apiFetch<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password })
      });
    },
    async me() {
      return apiFetch<{ user: User }>('/api/auth/me', { method: 'GET' });
    },
    async logout() {
      return apiFetch<{ success: true }>('/api/auth/logout', { method: 'POST' });
    }
  },
  profiles: {
    async list() {
      return apiFetch<Profile[]>('/api/profiles', { method: 'GET' });
    },
    async create(payload: { name: string; avatar?: string | null }) {
      return apiFetch<Profile>('/api/profiles', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    },
    async update(id: string, payload: Partial<{ name: string; avatar?: string | null }>) {
      return apiFetch<Profile>(`/api/profiles/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      });
    },
    async remove(id: string) {
      return apiFetch<{ success: true }>(`/api/profiles/${id}`, { method: 'DELETE' });
    }
  },
  iptv: {
    accounts: {
      async list() {
        return apiFetch<IptvAccount[]>('/api/iptv/accounts', { method: 'GET' });
      },
      async create(payload: { serverUrl: string; username: string; password: string; test?: boolean }) {
        return apiFetch<IptvAccount>('/api/iptv/accounts', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      },
      async update(id: string, payload: Partial<{ serverUrl: string; username: string; password: string; test?: boolean }>) {
        return apiFetch<IptvAccount>(`/api/iptv/accounts/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload)
        });
      },
      async remove(id: string) {
        return apiFetch<{ success: true }>(`/api/iptv/accounts/${id}`, { method: 'DELETE' });
      },
      async test(id: string) {
        return apiFetch<{ ok: true; info?: unknown }>(`/api/iptv/accounts/${id}/test`, { method: 'POST' });
      }
    },
    content: {
      async summary(accountId: string) {
        const qs = new URLSearchParams({ accountId });
        return apiFetch<ContentSummary>(`/api/iptv/content/summary?${qs.toString()}`, { method: 'GET' });
      },
      async live(
        accountId: string,
        opts: { categoryId?: string | number; page?: number; limit?: number } = {}
      ) {
        const qs = new URLSearchParams({ accountId });
        if (opts.categoryId != null) qs.set('categoryId', String(opts.categoryId));
        if (opts.page != null) qs.set('page', String(opts.page));
        if (opts.limit != null) qs.set('limit', String(opts.limit));
        return apiFetch<NormalizedItem[]>(`/api/iptv/live?${qs.toString()}`, { method: 'GET' });
      },
      async movies(
        accountId: string,
        opts: { categoryId?: string | number; page?: number; limit?: number } = {}
      ) {
        const qs = new URLSearchParams({ accountId });
        if (opts.categoryId != null) qs.set('categoryId', String(opts.categoryId));
        if (opts.page != null) qs.set('page', String(opts.page));
        if (opts.limit != null) qs.set('limit', String(opts.limit));
        return apiFetch<NormalizedItem[]>(`/api/iptv/movies?${qs.toString()}`, { method: 'GET' });
      },
      async series(
        accountId: string,
        opts: { categoryId?: string | number; page?: number; limit?: number } = {}
      ) {
        const qs = new URLSearchParams({ accountId });
        if (opts.categoryId != null) qs.set('categoryId', String(opts.categoryId));
        if (opts.page != null) qs.set('page', String(opts.page));
        if (opts.limit != null) qs.set('limit', String(opts.limit));
        return apiFetch<NormalizedItem[]>(`/api/iptv/series?${qs.toString()}`, { method: 'GET' });
      },
      async epg(accountId: string, channelId: string, hours = 24) {
        const qs = new URLSearchParams({ accountId, channelId, hours: String(hours) });
        return apiFetch<EpgEntry[]>(`/api/iptv/epg?${qs.toString()}`, { method: 'GET' });
      },
      async streamUrl(accountId: string, type: StreamType, id: string, format: 'm3u8' | 'mp4' = 'm3u8') {
        const qs = new URLSearchParams({ accountId, type, id, format });
        return apiFetch<StreamUrlResponse>(`/api/iptv/stream-url?${qs.toString()}`, { method: 'GET' });
      }
    },
    discover: {
      async trending(accountId: string, opts: { limit?: number } = {}) {
        const qs = new URLSearchParams({ accountId });
        if (opts.limit != null) qs.set('limit', String(opts.limit));
        return apiFetch<{ items: DiscoverItem[] }>(`/api/iptv/discover/trending?${qs.toString()}`, { method: 'GET' });
      },
      async search(accountId: string, q: string, opts: { types?: Array<'live' | 'movie' | 'series'>; limit?: number } = {}) {
        const qs = new URLSearchParams({ accountId, q });
        if (opts.types && opts.types.length) qs.set('types', opts.types.join(','));
        if (opts.limit != null) qs.set('limit', String(opts.limit));
        return apiFetch<{ items: DiscoverItem[] }>(`/api/iptv/discover/search?${qs.toString()}`, { method: 'GET' });
      }
    }
  },
  userData: {
    favorites: {
      async list(
        profileId: string,
        opts: { contentType?: ContentType; page?: number; limit?: number } = {}
      ) {
        const qs = new URLSearchParams({ profileId });
        if (opts.contentType) qs.set('contentType', opts.contentType);
        if (opts.page != null) qs.set('page', String(opts.page));
        if (opts.limit != null) qs.set('limit', String(opts.limit));
        // Return paginated shape to support MSW and future backend
        return apiFetch<{ items: FavoriteItem[]; total: number; page: number; limit: number }>(
          `/api/user-data/favorites?${qs.toString()}`,
          { method: 'GET' }
        );
      },
      async add(payload: {
        profileId: string;
        contentId: string;
        contentType: ContentType;
        title: string;
        poster?: string | null;
      }) {
        return apiFetch<{ created: boolean; favorite: FavoriteItem }>(`/api/user-data/favorites`, {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      },
      async remove(payload: { profileId: string; contentId: string; contentType: ContentType }) {
        return apiFetch<{ success: true }>(`/api/user-data/favorites`, {
          method: 'DELETE',
          body: JSON.stringify(payload)
        });
      }
    },
    history: {
      async list(
        profileId: string,
        opts: { contentType?: ContentType; page?: number; limit?: number } = {}
      ) {
        const qs = new URLSearchParams({ profileId });
        if (opts.contentType) qs.set('contentType', opts.contentType);
        if (opts.page != null) qs.set('page', String(opts.page));
        if (opts.limit != null) qs.set('limit', String(opts.limit));
        return apiFetch<{ items: HistoryItem[]; total: number; page: number; limit: number }>(
          `/api/user-data/history?${qs.toString()}`,
          { method: 'GET' }
        );
      },
      async upsert(payload: {
        profileId: string;
        contentId: string;
        contentType: Extract<ContentType, 'MOVIE' | 'SERIES'>;
        positionSeconds: number;
        durationSeconds: number;
      }) {
        return apiFetch<{ success: true; item?: HistoryItem }>(`/api/user-data/history`, {
          method: 'POST',
          body: JSON.stringify(payload)
        });
      },
      async remove(payload: { profileId: string; contentId: string; contentType: ContentType }) {
        return apiFetch<{ success: true }>(`/api/user-data/history`, {
          method: 'DELETE',
          body: JSON.stringify(payload)
        });
      }
    }
  }
};

// Re-export types for consumers
export type { User as ApiUser, Profile as ApiProfile };