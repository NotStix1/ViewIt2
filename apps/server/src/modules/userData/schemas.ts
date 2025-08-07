import { z } from 'zod';

// Reuse a CUID-like regex consistent with other modules
const cuidRegex = /^c[^\s]{24,}$/i;

export const ProfileIdQuerySchema = z.object({
  profileId: z.string().regex(cuidRegex, 'Invalid profileId'),
});

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(500).optional().default(100),
});

export const ContentTypeSchema = z.enum(['LIVE', 'MOVIE', 'SERIES']);

export const OptionalContentTypeQuerySchema = z.object({
  contentType: ContentTypeSchema.optional(),
});

// Favorites
export const CreateFavoriteSchema = z.object({
  profileId: z.string().regex(cuidRegex, 'Invalid profileId'),
  contentId: z.string().min(1, 'contentId is required'),
  contentType: ContentTypeSchema,
  title: z.string().min(1, 'title is required'),
  poster: z.string().url('poster must be a valid URL').optional().or(z.literal('').transform(() => undefined)),
});

export const DeleteFavoriteSchema = z.object({
  profileId: z.string().regex(cuidRegex, 'Invalid profileId'),
  contentId: z.string().min(1, 'contentId is required'),
  contentType: ContentTypeSchema,
});

export const ListFavoritesQuerySchema = ProfileIdQuerySchema.merge(OptionalContentTypeQuerySchema).merge(PaginationQuerySchema);

// Watch history
export const UpsertHistorySchema = z
  .object({
    profileId: z.string().regex(cuidRegex, 'Invalid profileId'),
    contentId: z.string().min(1, 'contentId is required'),
    contentType: ContentTypeSchema,
    positionSeconds: z.coerce.number().int().min(0),
    durationSeconds: z.coerce.number().int().min(0),
  })
  .refine((data) => data.positionSeconds <= data.durationSeconds, {
    message: 'positionSeconds must be less than or equal to durationSeconds',
    path: ['positionSeconds'],
  });

export const DeleteHistorySchema = z.object({
  profileId: z.string().regex(cuidRegex, 'Invalid profileId'),
  contentId: z.string().min(1, 'contentId is required'),
  contentType: ContentTypeSchema,
});

export const ListHistoryQuerySchema = ProfileIdQuerySchema.merge(OptionalContentTypeQuerySchema).merge(PaginationQuerySchema);

// Types
export type CreateFavoriteInput = z.infer<typeof CreateFavoriteSchema>;
export type DeleteFavoriteInput = z.infer<typeof DeleteFavoriteSchema>;
export type ListFavoritesQuery = z.infer<typeof ListFavoritesQuerySchema>;
export type UpsertHistoryInput = z.infer<typeof UpsertHistorySchema>;
export type DeleteHistoryInput = z.infer<typeof DeleteHistorySchema>;
export type ListHistoryQuery = z.infer<typeof ListHistoryQuerySchema>;