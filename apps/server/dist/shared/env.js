import 'dotenv/config';
import { z } from 'zod';
// Define the raw environment shape as strings (since process.env is string | undefined)
const RawEnvSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.string().optional().default('3001'),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters long'),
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
export const env = parsed.data;
//# sourceMappingURL=env.js.map