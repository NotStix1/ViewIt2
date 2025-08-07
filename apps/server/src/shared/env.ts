import 'dotenv/config';
import { z } from 'zod';

// Helper to decode IPTV_ENC_KEY which may be base64 or hex, to bytes
function decodeKeyToBytes(src: string): Uint8Array {
  const trimmed = src.trim();
  // Try base64 first
  try {
    const b = Buffer.from(trimmed, 'base64');
    if (b.length === 32) return new Uint8Array(b);
  } catch {
    // ignore
  }
  // Try hex
  if (/^[0-9a-fA-F]+$/.test(trimmed)) {
    const b = Buffer.from(trimmed, 'hex');
    if (b.length === 32) return new Uint8Array(b);
  }
  throw new Error('IPTV_ENC_KEY must be a 32-byte key encoded as base64 or hex');
}

// Define the raw environment shape as strings (since process.env is string | undefined)
const RawEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.string().optional().default('3001'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters long'),
  IPTV_ENC_KEY: z.string().min(1, 'IPTV_ENC_KEY is required'),
});

// Parse the raw env first
const parsedRaw = RawEnvSchema.safeParse(process.env);

if (!parsedRaw.success) {
  const issues = parsedRaw.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n');
  // eslint-disable-next-line no-console
  console.error('Environment validation failed:\n' + issues);
  process.exit(1);
}

// Refine types (e.g., PORT -> number) after initial presence validation
const RefinedEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: z.preprocess((v) => Number(v), z.number().int().positive()),
  DATABASE_URL: z.string(),
  JWT_SECRET: z.string().min(16),
  IPTV_ENC_KEY: z
    .string()
    .refine((v) => {
      try {
        return decodeKeyToBytes(v).length === 32;
      } catch {
        return false;
      }
    }, 'IPTV_ENC_KEY must decode to exactly 32 bytes (base64 or hex)'),
});

const parsed = RefinedEnvSchema.safeParse({
  ...parsedRaw.data,
  PORT: parsedRaw.data.PORT,
});

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n');
  // eslint-disable-next-line no-console
  console.error('Environment validation failed:\n' + issues);
  process.exit(1);
}

type Env = z.infer<typeof RefinedEnvSchema> & {
  IPTV_ENC_KEY_BYTES: Uint8Array;
};

export const env: Env = {
  ...parsed.data,
  IPTV_ENC_KEY_BYTES: decodeKeyToBytes(parsed.data.IPTV_ENC_KEY),
};