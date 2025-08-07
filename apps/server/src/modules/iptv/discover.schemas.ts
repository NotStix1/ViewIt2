import { z } from 'zod';

// Reuse cuid style from existing schemas
const cuidRegex = /^c[^\s]{24,}$/i;

export const DiscoverBaseQuerySchema = z.object({
  accountId: z.string().regex(cuidRegex, 'Invalid accountId')
});

export const TrendingQuerySchema = DiscoverBaseQuerySchema.merge(
  z.object({
    limit: z.coerce.number().int().min(1).max(100).optional().default(25)
  })
);

export const SearchQuerySchema = DiscoverBaseQuerySchema.merge(
  z.object({
    q: z.string().min(2, 'q must be at least 2 characters'),
    // incoming as "live,movie,series"
    types: z
      .string()
      .optional()
      .transform((v) => {
        if (!v) return ['live', 'movie', 'series'] as Array<'live' | 'movie' | 'series'>;
        const arr = v
          .split(',')
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean);
        const valid = ['live', 'movie', 'series'] as const;
        const dedup = Array.from(new Set(arr)).filter((t): t is 'live' | 'movie' | 'series' => (valid as readonly string[]).includes(t));
        return dedup.length ? dedup : (['live', 'movie', 'series'] as Array<'live' | 'movie' | 'series'>);
      }),
    limit: z.coerce.number().int().min(1).max(100).optional().default(25)
  })
);

export type TrendingQuery = z.infer<typeof TrendingQuerySchema>;
export type SearchQuery = z.infer<typeof SearchQuerySchema>;