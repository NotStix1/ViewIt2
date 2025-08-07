import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';
import { getEnv } from '../config/env';

let started = false;

export async function setupMocks() {
  try {
    const { VITE_FEATURE_MOCK } = getEnv();
    if (started || Number(VITE_FEATURE_MOCK) !== 1) return;
    const worker = setupWorker(...handlers);
    await worker.start({
      onUnhandledRequest: 'bypass',
      serviceWorker: { url: '/mockServiceWorker.js' }
    });
    started = true;
  } catch {
    // no-op in production or if MSW fails
  }
}