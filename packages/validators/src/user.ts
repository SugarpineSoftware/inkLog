import { z } from 'zod';

export const RegisterSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(30, 'Username must be at most 30 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores'),
  account_type: z.enum(['collector', 'artist', 'both']),
});

export const UpdateProfileSchema = z.object({
  display_name: z.string().max(50).optional(),
  bio: z.string().max(300).optional(),
  website_url: z.string().url().optional().or(z.literal('')),
  location: z.string().max(100).optional(),
});

const tattooStyleValues = [
  'traditional', 'neo_traditional', 'japanese', 'blackwork',
  'realism', 'watercolor', 'geometric', 'tribal',
  'new_school', 'illustrative', 'fine_line', 'other',
] as const;

export const CreateArtistProfileSchema = z.object({
  studio_name: z.string().max(100).optional(),
  studio_address: z.string().max(200).optional(),
  studio_city: z.string().max(100).optional(),
  studio_country: z.string().max(100).optional(),
  years_experience: z.number().int().min(0).max(60).optional(),
  booking_url: z.string().url().optional().or(z.literal('')),
  instagram_handle: z.string().max(50).optional(),
  hourly_rate: z.number().int().min(0).optional(),
  accepts_walk_ins: z.boolean().default(false),
  styles: z.array(z.enum(tattooStyleValues)).default([]),
  specializations: z.array(z.string().max(50)).max(10).default([]),
  is_taking_clients: z.boolean().default(true),
});

export const UpdateArtistProfileSchema = CreateArtistProfileSchema.partial();

export const InquirySchema = z.object({
  message: z.string().min(20, 'Message must be at least 20 characters').max(1000),
  reference_tattoo_ids: z.array(z.string().uuid()).max(5).optional(),
});

export const PresignSchema = z.object({
  bucket: z.enum(['tattoo-images', 'portfolio-images', 'avatars']),
  filename: z.string().min(1).max(255),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/heic']),
});

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;
export type CreateArtistProfileInput = z.infer<typeof CreateArtistProfileSchema>;
export type UpdateArtistProfileInput = z.infer<typeof UpdateArtistProfileSchema>;
export type InquiryInput = z.infer<typeof InquirySchema>;
export type PresignInput = z.infer<typeof PresignSchema>;
