import { http, HttpResponse } from 'msw';
import type { DiscoverItem } from '../lib/apiClient';

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Simple mock pools
function makeDiscover(prefix: string, type: DiscoverItem['type'], count: number): DiscoverItem[] {
  return Array.from({ length: count }).map((_, i) => ({
    id: `${prefix}_${i + 1}`,
    title: `${prefix.toUpperCase()} ${i + 1}`,
    imageUrl: 'https://picsum.photos/seed/' + encodeURIComponent(`${prefix}_${i}`) + '/300/450',
    categoryId: null,
    description: 'Mock ' + type + ' item',
    meta: null,
    type
  }));
}

const live = makeDiscover('live', 'LIVE', 30);
const movies = makeDiscover('movie', 'MOVIE', 60);
const series = makeDiscover('series', 'SERIES', 40);

export const discoverHandlers = [
  // GET /api/iptv/discover/trending
  http.get('/api/iptv/discover/trending', async ({ request }) => {
    await delay(250);
    const url = new URL(request.url);
    const limit = Number(url.searchParams.get('limit') || '25');
    // Balanced list: 5 live, 10 movies, 10 series
    const pick = [
      ...live.slice(0, 5),
      ...movies.slice(0, 10),
      ...series.slice(0, 10)
    ].slice(0, limit);
    return HttpResponse.json({ items: pick });
  }),

  // GET /api/iptv/discover/search
  http.get('/api/iptv/discover/search', async ({ request }) => {
    await delay(250);
    const url = new URL(request.url);
    const q = (url.searchParams.get('q') || '').toLowerCase();
    const typesStr = url.searchParams.get('types') || 'live,movie,series';
    const limit = Number(url.searchParams.get('limit') || '25');
    const types = new Set(typesStr.split(',').map((t) => t.trim().toLowerCase()));

    let pool: DiscoverItem[] = [];
    if (types.has('live')) pool = pool.concat(live);
    if (types.has('movie')) pool = pool.concat(movies);
    if (types.has('series')) pool = pool.concat(series);

    const filtered = q.length >= 2 ? pool.filter((it) => it.title.toLowerCase().includes(q)) : [];
    const ranked = filtered
      .slice()
      .sort((a, b) => {
        const at = a.title.toLowerCase();
        const bt = b.title.toLowerCase();
        const aStart = at.startsWith(q) ? 1 : 0;
        const bStart = bt.startsWith(q) ? 1 : 0;
        if (aStart !== bStart) return bStart - aStart;
        const order = { MOVIE: 2, SERIES: 1, LIVE: 0 } as const;
        return order[b.type] - order[a.type];
      })
      .slice(0, limit);

    return HttpResponse.json({ items: ranked });
  })
];