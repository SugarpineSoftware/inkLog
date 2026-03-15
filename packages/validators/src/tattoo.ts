import { z } from 'zod';

const bodyLocationValues = [
  'neck', 'chest', 'arm_upper', 'arm_lower', 'wrist',
  'hand', 'back_upper', 'back_lower', 'ribs', 'stomach',
  'hip', 'thigh', 'knee', 'calf', 'ankle', 'foot',
  'head', 'face', 'other',
] as const;

const tattooStyleValues = [
  'traditional', 'neo_traditional', 'japanese', 'blackwork',
  'realism', 'watercolor', 'geometric', 'tribal',
  'new_school', 'illustrative', 'fine_line', 'other',
] as const;

const colorTypeValues = ['black_grey', 'color', 'mixed'] as const;
const visibilityValues = ['public', 'followers', 'private'] as const;
const bodySideValues = ['left', 'right', 'center', 'full'] as const;

export const CreateTattooSchema = z.object({
  title: z.string().max(100).optional(),
  description: z.string().max(2000).optional(),
  artist_name: z.string().max(100).optional(),
  artist_user_id: z.string().uuid().optional(),
  studio_name: z.string().max(100).optional(),
  body_location: z.enum(bodyLocationValues),
  body_side: z.enum(bodySideValues).optional(),
  style: z.enum(tattooStyleValues),
  color_type: z.enum(colorTypeValues),
  session_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  session_number: z.number().int().min(1).default(1),
  is_healed: z.boolean().default(false),
  is_finished: z.boolean().default(true),
  visibility: z.enum(visibilityValues).default('public'),
  tags: z.array(z.string().max(30)).max(10).default([]),
  cover_image_storage_path: z.string().min(1),
  image_storage_paths: z.array(z.string().min(1)).min(1).max(5),
});

export const UpdateTattooSchema = z.object({
  title: z.string().max(100).optional(),
  description: z.string().max(2000).optional(),
  artist_name: z.string().max(100).optional(),
  artist_user_id: z.string().uuid().optional(),
  studio_name: z.string().max(100).optional(),
  body_location: z.enum(bodyLocationValues).optional(),
  body_side: z.enum(bodySideValues).optional(),
  style: z.enum(tattooStyleValues).optional(),
  color_type: z.enum(colorTypeValues).optional(),
  session_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  session_number: z.number().int().min(1).optional(),
  is_healed: z.boolean().optional(),
  is_finished: z.boolean().optional(),
  visibility: z.enum(visibilityValues).optional(),
  tags: z.array(z.string().max(30)).max(10).optional(),
});

export const CreateCommentSchema = z.object({
  body: z.string().min(1).max(500),
  parent_id: z.string().uuid().optional(),
});

export const AddImagesSchema = z.object({
  image_storage_paths: z.array(z.string().min(1)).min(1).max(5),
});

export const UpdateImageSchema = z.object({
  is_cover: z.boolean().optional(),
  sort_order: z.number().int().min(0).optional(),
});

export type CreateTattooInput = z.infer<typeof CreateTattooSchema>;
export type UpdateTattooInput = z.infer<typeof UpdateTattooSchema>;
export type CreateCommentInput = z.infer<typeof CreateCommentSchema>;
export type AddImagesInput = z.infer<typeof AddImagesSchema>;
