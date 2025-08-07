import { http, HttpResponse } from 'msw';
import type { IptvAccount, Category, NormalizedItem, EpgEntry, StreamUrlResponse } from '../lib/apiClient';

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

// In-memory mock DB
let accounts: IptvAccount[] = [
  {
    id: 'acc_1',
    serverUrl: 'http://demo.iptv.local:8000',
    username: 'demo',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

const liveCategories: Category[] = [
  { id: 'news', name: 'News', count: 6 },
  { id: 'sports', name: 'Sports', count: 5 },
  { id: 'kids', name: 'Kids', count: 4 }
];
const vodCategories: Category[] = [
  { id: 'action', name: 'Action', count: 12 },
  { id: 'drama', name: 'Drama', count: 10 },
  { id: 'comedy', name: 'Comedy', count: 8 }
];
const seriesCategories: Category[] = [
  { id: 'crime', name: 'Crime', count: 7 },
  { id: 'sci-fi', name: 'Sci‑Fi', count: 6 },
  { id: 'fantasy', name: 'Fantasy', count: 5 }
];

function makeItems(prefix: string, count: number, categoryPool: Category[]): NormalizedItem[] {
  return Array.from({ length: count }).map((_, i) => {
    const cat = categoryPool[i % categoryPool.length];
    return {
      id: `${prefix}_${i + 1}`,
      title: `${prefix.toUpperCase()} ${i + 1}`,
      imageUrl: 'https://picsum.photos/seed/' + encodeURIComponent(`${prefix}_${i}`) + '/300/450',
      categoryId: cat.id,
      description: 'Mock description for ' + prefix + ' ' + (i + 1)
    };
  });
}

const liveItems = makeItems('ch', 48, liveCategories);
const movieItems = makeItems('m', 60, vodCategories);
const seriesItems = makeItems('s', 36, seriesCategories);

function filterAndPaginate(
  items: NormalizedItem[],
  params: URLSearchParams
): NormalizedItem[] {
  const categoryId = params.get('categoryId');
  const page = Number(params.get('page') || '1');
  const limit = Number(params.get('limit') || '40');
  let filtered = items;
  if (categoryId) {
    filtered = items.filter((it) => String(it.categoryId) === String(categoryId));
  }
  const start = (page - 1) * limit;
  return filtered.slice(start, start + limit);
}

function genEpg(channelId: string, hours: number): EpgEntry[] {
  const now = new Date();
  const entries: EpgEntry[] = [];
  const totalSlots = Math.max(1, Math.floor(hours / 2)); // 2-hour slots
  let cursor = new Date(now);
  cursor.setMinutes(0, 0, 0);
  for (let i = 0; i < totalSlots; i++) {
    const start = new Date(cursor);
    const end = new Date(cursor);
    end.setHours(end.getHours() + 2);
    entries.push({
      id: `${channelId}_${i}`,
      title: `Program ${i + 1}`,
      start: start.toISOString(),
      end: end.toISOString(),
      description: 'Upcoming show'
    });
    cursor = end;
  }
  return entries;
}

export const iptvHandlers = [
  // Accounts
  http.get('/api/iptv/accounts', async () => {
    await delay(200);
    return HttpResponse.json(accounts);
  }),
  http.post('/api/iptv/accounts', async ({ request }) => {
    await delay(300);
    const body = (await request.json()) as { serverUrl: string; username: string; password: string; test?: boolean };
    if (!body.serverUrl || !body.username || !body.password) {
      return HttpResponse.json({ message: 'Missing fields' }, { status: 400 });
    }
    // Simulate test flag - always ok in mock
    const newAcc: IptvAccount = {
      id: `acc_${Date.now()}`,
      serverUrl: body.serverUrl,
      username: body.username,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    accounts = [newAcc, ...accounts];
    return HttpResponse.json(newAcc);
  }),
  http.patch('/api/iptv/accounts/:id', async ({ params, request }) => {
    await delay(250);
    const id = params.id as string;
    const body = (await request.json()) as Partial<{ serverUrl: string; username: string; password: string; test?: boolean }>;
    const idx = accounts.findIndex((a) => a.id === id);
    if (idx === -1) return HttpResponse.json({ message: 'Not found' }, { status: 404 });
    const updated: IptvAccount = {
      ...accounts[idx],
      serverUrl: body.serverUrl ?? accounts[idx].serverUrl,
      username: body.username ?? accounts[idx].username,
      updatedAt: new Date().toISOString()
    };
    accounts[idx] = updated;
    return HttpResponse.json(updated);
  }),
  http.delete('/api/iptv/accounts/:id', async ({ params }) => {
    await delay(200);
    const id = params.id as string;
    accounts = accounts.filter((a) => a.id !== id);
    return HttpResponse.json({ success: true });
  }),
  http.post('/api/iptv/accounts/:id/test', async () => {
    await delay(300);
    return HttpResponse.json({ ok: true, info: { ping: 'ok' } });
  }),

  // Summary
  http.get('/api/iptv/content/summary', async ({ request }) => {
    await delay(250);
    const url = new URL(request.url);
    const accountId = url.searchParams.get('accountId');
    if (!accountId) return HttpResponse.json({ message: 'accountId required' }, { status: 400 });
    return HttpResponse.json({
      liveCategories,
      vodCategories,
      seriesCategories
    });
  }),

  // Listings
  http.get('/api/iptv/live', async ({ request }) => {
    await delay(250);
    const url = new URL(request.url);
    const data = filterAndPaginate(liveItems, url.searchParams);
    return HttpResponse.json(data);
  }),
  http.get('/api/iptv/movies', async ({ request }) => {
    await delay(250);
    const url = new URL(request.url);
    const data = filterAndPaginate(movieItems, url.searchParams);
    return HttpResponse.json(data);
  }),
  http.get('/api/iptv/series', async ({ request }) => {
    await delay(250);
    const url = new URL(request.url);
    const data = filterAndPaginate(seriesItems, url.searchParams);
    return HttpResponse.json(data);
  }),

  // EPG
  http.get('/api/iptv/epg', async ({ request }) => {
    await delay(250);
    const url = new URL(request.url);
    const channelId = url.searchParams.get('channelId') || 'ch_1';
    const hours = Number(url.searchParams.get('hours') || '24');
    return HttpResponse.json(genEpg(channelId, hours));
  }),

  // Stream URL
  http.get('/api/iptv/stream-url', async ({ request }) => {
    await delay(150);
    const url = new URL(request.url);
    const type = url.searchParams.get('type') || 'live';
    const id = url.searchParams.get('id') || 'demo';
    const resp: StreamUrlResponse = {
      url: `https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`
    };
    return HttpResponse.json(resp);
  })
];