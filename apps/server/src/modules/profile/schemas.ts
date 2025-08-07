import { z } from 'zod';

export const CreateProfileSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name too long'),
  avatar: z.string().url('Avatar must be a valid URL').optional().or(z.literal('').transform(() => undefined)),
});

export const UpdateProfileSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(100, 'Name too long').optional(),
    avatar: z.string().url('Avatar must be a valid URL').optional().or(z.literal('').transform(() => undefined)),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided',
    path: [],
  });