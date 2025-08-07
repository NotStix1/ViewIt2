/* eslint-disable @typescript-eslint/no-explicit-any */
import { AppError, badRequest, unauthorized } from '../../shared/errors.js';

type FetchLike = typeof fetch;

export type XtreamCategory = {
  category_id: string;
  category_name: string;
  parent_id?: number | null;
};

export type XtreamLiveStream = {
  num?: number;
  name: string;
  stream_type?: string;
  stream_id: number;
  stream_icon?: string | null;
  epg_channel_id?: string | null;
  category_id?: string | number | null;
};

export type XtreamVodStream = {
  num?: number;
  name: string;
  stream_id: number;
  stream_icon?: string | null;
  rating?: string | null;
  rating_5based?: string | number | null;
  added?: string | number | null;
  container_extension?: string | null;
  category_id?: string | number | null;
  plot?: string | null;
  releasedate?: string | null;
  year?: string | number | null;
  duration?: string | number | null;
};

export type XtreamSeries = {
  series_id: number;
  name: string;
  cover?: string | null;
  plot?: string | null;
  releaseDate?: string | null;
  genre?: string | null;
};

export type EpgEntry = {
  title: string;
  start: string; // ISO string
  end: string; // ISO string
  description?: string | null;
  channelId?: string | null;
};

export type NormalizedType = 'LIVE' | 'MOVIE' | 'SERIES';

export type NormalizedItem = {
  id: string;
  title: string;
  poster?: string | null;
  backdrop?: string | null;
  description?: string | null;
  year?: number | null;
  duration?: number | null; // seconds if known
  categoryIds: string[];
};

export type StreamType = 'live' | 'movie' | 'series';
export type StreamFormat = 'm3u8' | 'ts';

type ClientOptions = {
  timeoutMs?: number;
  fetchImpl?: FetchLike;
};

function ensureFetch(fetchImpl?: FetchLike): FetchLike {
  if (fetchImpl) return fetchImpl;
  if (typeof fetch !== 'undefined') return fetch;
  throw new AppError('Fetch API not available in this runtime', 500);
}

function normalizeBaseUrl(url: string): string {
  let u = url.trim();
  if (!/^https?:\/\//i.test(u)) {
    u = `http://${u}`;
  }
  // Remove trailing slashes
  u = u.replace(/\/+$/, '');
  return u;
}

function toNumber(v: unknown): number | null {
  if (v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function parseYear(v: unknown): number | null {
  const n = toNumber(v);
  if (n == null) return null;
  if (n > 1900 && n < 3000) return n;
  return null;
}

export class XtreamClient {
  private base: string;
  private username: string;
  private password: string;
  private timeoutMs: number;
  private fetchImpl: FetchLike;

  constructor(serverUrl: string, username: string, password: string, opts: ClientOptions = {}) {
    this.base = normalizeBaseUrl(serverUrl);
    this.username = username;
    this.password = password;
    this.timeoutMs = opts.timeoutMs ?? 12_000;
    this.fetchImpl = ensureFetch(opts.fetchImpl);
  }

  private buildPlayerApiUrl(params: Record<string, string | number | boolean | undefined>): string {
    const url = new URL(`${this.base}/player_api.php`);
    url.searchParams.set('username', this.username);
    url.searchParams.set('password', this.password);
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined) continue;
      url.searchParams.set(k, String(v));
    }
    return url.toString();
  }

  private withTimeout<T>(promise: Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const id = setTimeout(() => reject(new AppError('Request timed out', 504, 'ETIMEDOUT')), this.timeoutMs);
      promise
        .then((v) => {
          clearTimeout(id);
          resolve(v);
        })
        .catch((e) => {
          clearTimeout(id);
          reject(e);
        });
    });
  }

  private async requestJson(params: Record<string, any>): Promise<any> {
    const url = this.buildPlayerApiUrl(params);
    let resp: Response;
    try {
      resp = await this.withTimeout(this.fetchImpl(url, { method: 'GET' }) as unknown as Promise<Response>);
    } catch (e: any) {
      if (e instanceof AppError) throw e;
      throw new AppError(`Network error contacting Xtream: ${e?.message ?? 'unknown'}`, 502);
    }
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      throw new AppError(`Xtream HTTP ${resp.status}: ${text || resp.statusText}`, resp.status);
    }
    const data = await resp.json().catch(async () => {
      const text = await resp.text().catch(() => '');
      throw new AppError(`Invalid JSON from Xtream: ${text.slice(0, 200)}`, 502);
    });

    // Common invalid credentials cases
    if (typeof data === 'object' && data !== null) {
      // player_api auth results often include user_info.status
      if ('user_info' in data) {
        const ui = (data as any).user_info;
        if (ui && typeof ui.status === 'string' && ui.status.toLowerCase() !== 'active') {
          throw unauthorized('Xtream credentials are not active');
        }
      }
      if ('error' in data && data.error) {
        // Some panels return error fields
        const msg = typeof data.error === 'string' ? data.error : 'Xtream error';
        throw badRequest(msg);
      }
    }
    return data;
  }

  // Auth/user info
  async getAuth(): Promise<{ user_info: any; server_info: any }> {
    const data = await this.requestJson({ action: 'user' });
    if (!data || typeof data !== 'object' || !('user_info' in data)) {
      throw new AppError('Unexpected Xtream auth response', 502);
    }
    return { user_info: (data as any).user_info, server_info: (data as any).server_info };
  }

  async getLiveCategories(): Promise<XtreamCategory[]> {
    const data = await this.requestJson({ action: 'get_live_categories' });
    return Array.isArray(data) ? (data as XtreamCategory[]) : [];
  }

  async getVodCategories(): Promise<XtreamCategory[]> {
    const data = await this.requestJson({ action: 'get_vod_categories' });
    return Array.isArray(data) ? (data as XtreamCategory[]) : [];
  }

  async getSeriesCategories(): Promise<XtreamCategory[]> {
    const data = await this.requestJson({ action: 'get_series_categories' });
    return Array.isArray(data) ? (data as XtreamCategory[]) : [];
  }

  async getLiveStreams(categoryId?: string): Promise<XtreamLiveStream[]> {
    const data = await this.requestJson({ action: 'get_live_streams' });
    const arr = Array.isArray(data) ? (data as XtreamLiveStream[]) : [];
    if (categoryId) {
      return arr.filter((s) => String(s.category_id ?? '') === String(categoryId));
    }
    return arr;
  }

  async getVodStreams(categoryId?: string): Promise<XtreamVodStream[]> {
    const data = await this.requestJson({ action: 'get_vod_streams' });
    const arr = Array.isArray(data) ? (data as XtreamVodStream[]) : [];
    if (categoryId) {
      return arr.filter((s) => String(s.category_id ?? '') === String(categoryId));
    }
    return arr;
  }

  async getSeries(categoryId?: string): Promise<XtreamSeries[]> {
    const data = await this.requestJson({ action: 'get_series' });
    const arr = Array.isArray(data) ? (data as XtreamSeries[]) : [];
    if (categoryId) {
      // Series usually include category_id inside nested metadata; many panels omit. We won't filter if absent.
      return arr.filter((s: any) => String(s?.category_id ?? '') === String(categoryId));
    }
    return arr;
  }

  // EPG: Prefer player_api short EPG per channel, as xmltv.php often returns XML/JS for all channels
  async getEpg(channelId: string, from?: Date, to?: Date): Promise<EpgEntry[]> {
    // Try short EPG
    const data = await this.requestJson({ action: 'get_short_epg', stream_id: channelId });
    // Many panels return { epg_listings: [...] }
    const list: any[] = data?.epg_listings ?? [];
    const map = (e: any): EpgEntry => ({
      title: String(e?.title ?? e?.programme_title ?? 'Unknown'),
      start: new Date(Number(e?.start_timestamp) * 1000 || Date.parse(e?.start) || Date.now()).toISOString(),
      end: new Date(Number(e?.stop_timestamp) * 1000 || Date.parse(e?.end) || Date.now()).toISOString(),
      description: e?.description ?? e?.description_extended ?? null,
      channelId,
    });
    let entries = Array.isArray(list) ? list.map(map) : [];
    // Optional range filter
    if (from || to) {
      const fromMs = from?.getTime() ?? -Infinity;
      const toMs = to?.getTime() ?? Infinity;
      entries = entries.filter((x) => {
        const s = Date.parse(x.start);
        const e = Date.parse(x.end);
        return e >= fromMs && s <= toMs;
      });
    }
    return entries;
  }

  getStreamUrl(type: StreamType, id: string | number, format: StreamFormat = 'm3u8'): string {
    const ext = format === 'm3u8' ? 'm3u8' : 'ts';
    const user = encodeURIComponent(this.username);
    const pass = encodeURIComponent(this.password);
    const sid = encodeURIComponent(String(id));
    switch (type) {
      case 'live':
        return `${this.base}/live/${user}/${pass}/${sid}.${ext}`;
      case 'movie':
        return `${this.base}/movie/${user}/${pass}/${sid}.${ext}`;
      case 'series':
        // Most panels require episode-level id; without it, this may not work.
        // We still follow the common pattern:
        return `${this.base}/series/${user}/${pass}/${sid}.${ext}`;
      default:
        throw badRequest('Unsupported stream type');
    }
  }

  // Normalizers
  static toNormalizedItem(type: NormalizedType, raw: any): NormalizedItem {
    if (type === 'LIVE') {
      const r = raw as XtreamLiveStream;
      return {
        id: String(r.stream_id),
        title: r.name,
        poster: r.stream_icon ?? null,
        backdrop: null,
        description: null,
        year: null,
        duration: null,
        categoryIds: r.category_id != null ? [String(r.category_id)] : [],
      };
    }
    if (type === 'MOVIE') {
      const r = raw as XtreamVodStream;
      return {
        id: String(r.stream_id),
        title: r.name,
        poster: r.stream_icon ?? null,
        backdrop: null,
        description: r.plot ?? null,
        year: parseYear(r.year),
        duration: toNumber(r.duration),
        categoryIds: r.category_id != null ? [String(r.category_id)] : [],
      };
    }
    // SERIES
    const s = raw as XtreamSeries;
    return {
      id: String(s.series_id),
      title: s.name,
      poster: s.cover ?? null,
      backdrop: null,
      description: s.plot ?? null,
      year: null,
      duration: null,
      categoryIds: (raw as any)?.category_id != null ? [String((raw as any).category_id)] : [],
    };
  }
}

export default XtreamClient;