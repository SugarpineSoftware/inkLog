import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { getPresignedUrl } from '../services/UploadService.js';

const ALLOWED_BUCKETS = ['tattoo-images', 'avatars', 'references'] as const;

const PresignSchema = z.object({
  bucket:      z.enum(ALLOWED_BUCKETS),
  filename:    z.string().min(1).max(255),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
});

export const uploadRoutes: FastifyPluginAsync = async (fastify) => {
  // POST /v1/uploads/presign
  fastify.post(
    '/presign',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      const result = PresignSchema.safeParse(request.body);
      if (!result.success) {
        return reply.status(400).send({
          error: 'VALIDATION_ERROR',
          message: result.error.errors.map((e) => e.message).join('; '),
        });
      }

      const { bucket, filename, contentType } = result.data;

      try {
        const presigned = await getPresignedUrl(fastify.supabase, bucket, filename, contentType);
        return reply.send({ data: presigned });
      } catch (err) {
        request.log.error(err, 'Failed to generate presigned URL');
        return reply.status(500).send({
          error: 'PRESIGN_FAILED',
          message: 'Could not generate upload URL.',
        });
      }
    },
  );
};
