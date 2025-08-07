import { http, HttpResponse } from 'msw';
import { iptvHandlers } from './iptvHandlers';
import { userDataHandlers } from './userDataHandlers';
import { discoverHandlers } from './discoverHandlers';

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const handlers = [
  // Auth
  http.post('/api/auth/login', async () => {
    await delay(300);
    return HttpResponse.json({
      token: 'fake-token',
      user: { id: 'u_1', email: 'user@example.com', name: 'Demo User' }
    });
  }),
  http.post('/api/auth/register', async () => {
    await delay(400);
    return HttpResponse.json({
      token: 'fake-token',
      user: { id: 'u_2', email: 'new@example.com', name: 'New User' }
    });
  }),

  // Legacy demo content (kept for non-iptv pages)
  http.get('/api/content/live', async () => {
    await delay(200);
    return HttpResponse.json({
      items: [
        { id: 'ch_1', title: 'News 24', category: 'News' },
        { id: 'ch_2', title: 'Sports HD', category: 'Sports' }
      ]
    });
  }),
  http.get('/api/content/movies', async () => {
    await delay(200);
    return HttpResponse.json({
      items: Array.from({ length: 12 }).map((_, i) => ({
        id: `m_${i + 1}`,
        title: `Movie ${i + 1}`
      }))
    });
  }),
  http.get('/api/content/series', async () => {
    await delay(200);
    return HttpResponse.json({
      items: Array.from({ length: 12 }).map((_, i) => ({
        id: `s_${i + 1}`,
        title: `Series ${i + 1}`
      }))
    });
  }),

  // IPTV feature mocks
  ...iptvHandlers,
  // Discover endpoints
  ...discoverHandlers,

  // User-data (favorites, history) mocks
  ...userDataHandlers
];