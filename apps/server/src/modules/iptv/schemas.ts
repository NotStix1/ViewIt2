import { z } from 'zod';

// Helpers
const cuidRegex = /^c[^\s]{24,}$/i;

export const IdParamSchema = z.object({
  id: z.string().regex(cuidRegex, 'Invalid id'),
});

export const AccountIdQuerySchema = z.object({
  accountId: z.string().regex(cuidRegex, 'Invalid accountId'),
});

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(500).optional().default(200),
});

export const OptionalCategoryQuerySchema = z.object({
  categoryId: z.string().optional(),
});

export const EpgQuerySchema = z
  .object({
    channelId: z.string().min(1, 'channelId is required'),
    hours: z.coerce.number().int().min(1).max(72).optional().default(24),
  })
  .merge(AccountIdQuerySchema);

export const StreamUrlQuerySchema = z
  .object({
    type: z.enum(['live', 'movie', 'series']),
    id: z.string().min(1),
    format: z.enum(['m3u8', 'ts']).optional().default('m3u8'),
  })
  .merge(AccountIdQuerySchema);

// Accounts
export const CreateAccountSchema = z.object({
  serverUrl: z.string().url(),
  username: z.string().min(1),
  password: z.string().min(1),
  test: z.boolean().optional().default(false),
});

export const UpdateAccountSchema = z.object({
  serverUrl: z.string().url().optional(),
  username: z.string().min(1).optional(),
  password: z.string().min(1).optional(),
  test: z.boolean().optional().default(false),
});

// Content summary query
export const ContentSummaryQuerySchema = AccountIdQuerySchema;

// Listing queries
export const LiveListQuerySchema = AccountIdQuerySchema.merge(OptionalCategoryQuerySchema).merge(PaginationQuerySchema);
export const MoviesListQuerySchema = AccountIdQuerySchema.merge(OptionalCategoryQuerySchema).merge(PaginationQuerySchema);
export const SeriesListQuerySchema = AccountIdQuerySchema.merge(OptionalCategoryQuerySchema).merge(PaginationQuerySchema);

// Types
export type CreateAccountInput = z.infer<typeof CreateAccountSchema>;
export type UpdateAccountInput = z.infer<typeof UpdateAccountSchema>;
export type IdParam = z.infer<typeof IdParamSchema>;
export type AccountIdQuery = z.infer<typeof AccountIdQuerySchema>;
export type ContentSummaryQuery = z.infer<typeof ContentSummaryQuerySchema>;
export type LiveListQuery = z.infer<typeof LiveListQuerySchema>;
export type MoviesListQuery = z.infer<typeof MoviesListQuerySchema>;
export type SeriesListQuery = z.infer<typeof SeriesListQuerySchema>;
export type EpgQuery = z.infer<typeof EpgQuerySchema>;
export type StreamUrlQuery = z.infer<typeof StreamUrlQuerySchema>;