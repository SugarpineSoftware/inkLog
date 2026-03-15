import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { getUserById, updateUser } from '../db/queries/users.js';

const RegisterSchema = z.object({
  username: z
    .string()
    .min(3)
    .max(30)
    .regex(/^[a-z0-9_]+$/, 'Username must be lowercase alphanumeric with underscores only'),
  display_name: z.string().min(1).max(60).optional(),
  account_type: z.enum(['personal', 'artist']).default('personal'),
});

const UpdateMeSchema = z.object({
  display_name: z.string().min(1).max(60).optional(),
  bio:          z.string().max(500).optional(),
  website_url:  z.string().url().nullable().optional(),
  location:     z.string().max(100).nullable().optional(),
});

export const authRoutes: FastifyPluginAsync = async (fastify) => {
  // POST /v1/auth/register
  fastify.post('/register', { preHandler: [fastify.requireAuth] }, async (request, reply) => {
    const result = RegisterSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({
        error: 'VALIDATION_ERROR',
        message: result.error.errors.map((e) => e.message).join('; '),
      });
    }

    const { username, display_name, account_type } = result.data;
    const userId = request.user!.id;

    const [taken] = await fastify.db`
      SELECT id FROM public.users WHERE username = ${username} LIMIT 1
    `;
    if (taken) {
      return reply.status(409).send({ error: 'USERNAME_TAKEN', message: 'Username is already taken.' });
    }

    const [existing] = await fastify.db`
      SELECT id FROM public.users WHERE id = ${userId} LIMIT 1
    `;
    if (existing) {
      return reply.status(409).send({ error: 'PROFILE_EXISTS', message: 'User profile already exists.' });
    }

    const [user] = await fastify.db`
      INSERT INTO public.users (id, username, display_name, account_type, email)
      VALUES (${userId}, ${username}, ${display_name ?? username}, ${account_type}, ${request.user!.email})
      RETURNING id, username, display_name, account_type, created_at
    `;

    return reply.status(201).send({ data: user });
  });

  // GET /v1/auth/me
  fastify.get('/me', { preHandler: [fastify.requireAuth] }, async (request, reply) => {
    const user = await getUserById(fastify.db, request.user!.id);
    if (!user) {
      return reply.status(404).send({
        error: 'NOT_FOUND',
        message: 'User profile not found. Please complete registration.',
      });
    }
    return reply.send({ data: user });
  });

  // PATCH /v1/auth/me
  fastify.patch('/me', { preHandler: [fastify.requireAuth] }, async (request, reply) => {
    const result = UpdateMeSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({
        error: 'VALIDATION_ERROR',
        message: result.error.errors.map((e) => e.message).join('; '),
      });
    }

    const updated = await updateUser(fastify.db, request.user!.id, result.data);
    if (!updated) {
      return reply.status(404).send({ error: 'NOT_FOUND', message: 'User not found.' });
    }

    return reply.send({ data: updated });
  });

  // POST /v1/auth/me/avatar
  fastify.post('/me/avatar', { preHandler: [fastify.requireAuth] }, async (request, reply) => {
    const file = await request.file();
    if (!file) {
      return reply.status(400).send({ error: 'NO_FILE', message: 'No file uploaded.' });
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.mimetype)) {
      return reply.status(400).send({
        error: 'INVALID_FILE_TYPE',
        message: 'Only JPEG, PNG, and WebP images are accepted.',
      });
    }

    const userId  = request.user!.id;
    const ext     = file.mimetype.split('/')[1];
    const storagePath = `avatars/${userId}/avatar.${ext}`;
    const fileBuffer  = await file.toBuffer();

    const { error: uploadError } = await fastify.supabase.storage
      .from('avatars')
      .upload(storagePath, fileBuffer, { contentType: file.mimetype, upsert: true });

    if (uploadError) {
      request.log.error(uploadError, 'Avatar upload failed');
      return reply.status(500).send({ error: 'UPLOAD_FAILED', message: 'Failed to upload avatar.' });
    }

    const { data: pub } = fastify.supabase.storage.from('avatars').getPublicUrl(storagePath);
    const updated = await updateUser(fastify.db, userId, { avatar_url: pub.publicUrl });

    return reply.send({ data: { avatar_url: updated?.avatar_url } });
  });
};
