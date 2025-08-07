import { z } from 'zod';

const envSchema = z.object({
  // Default to backend port 3001
  VITE_API_BASE_URL: z.string().url().default('http://localhost:3001'),
  // 1 = mock with MSW, 0 = real backend
  VITE_FEATURE_MOCK: z.coerce.number().int().min(0).max(1).default(1),
  VITE_APP_NAME: z.string().default('ViewIt'),
  VITE_DEMO_HLS_URL: z
    .string()
    .url()
    .default('https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8')
});

export type AppEnv = z.infer<typeof envSchema>;

let cached: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cached) return cached;
  const parsed = envSchema.safeParse(import.meta.env);
  if (!parsed.success) {
    // eslint-disable-next-line no-console
    console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
    // fall back to defaults to keep dev server running
    cached = envSchema.parse({});
    return cached;
  }
  cached = parsed.data;
  return cached;
}