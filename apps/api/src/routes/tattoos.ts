import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  createTattoo,
  getTattooById,
  updateTattoo,
  deleteTattoo,
  addTattooImages,
  deleteTattooImage,
  setCoverImage,
  likeTattoo,
  unlikeTattoo,
  saveTattoo,
  unsaveTattoo,
} from '../db/queries/tattoos.js';
import {
  getComments,
  createComment,
  deleteComment,
  deleteCommentAsOwner,
  likeComment,
  unlikeComment,
  getExploreFeed,
} from '../db/queries/feed.js';
import {
  enqueueGenerateThumbnail,
  enqueueIndexTattoo,
  enqueueDeleteTattoo,
} from '../jobs/queue.js';
import { deleteStorageFile } from '../services/UploadService.js';

const CreateTattooSchema = z.object({
  title:         z.string().min(1).max(200),
  description:   z.string().max(5000).optional(),
  style:         z.string().max(50).optional(),
  color_type:    z.enum(['color', 'black_and_grey', 'mixed']).optional(),
  body_location: z.string().max(100).optional(),
  artist_name:   z.string().max(200).optional(),
  studio_name:   z.string().max(200).optional(),
  tattoo_date:   z.string().datetime().optional(),
  visibility:    z.enum(['public', 'followers', 'private']).default('public'),
  tags:          z.array(z.string().max(50)).max(20).default([]),
});

const UpdateTattooSchema = CreateTattooSchema.partial();

export const tattooRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /v1/tattoos (explore)
  fastify.get<{
    Querystring: { style?: string; color_type?: string; body_location?: string; cursor?: string; limit?: string };
  }>('/', async (request, reply) => {
    const { style, color_type, body_location, cursor, limit: limitStr } = request.query;
    const limit = Math.min(parseInt(limitStr ?? '20'), 50);
    const tattoos = await getExploreFeed(fastify.db, { style, color_type, body_location }, cursor, limit);
    const nextCursor = tattoos.length === limit ? tattoos[tattoos.length - 1]?.id : null;
    return reply.send({ data: tattoos, meta: { next_cursor: nextCursor } });
  });

  // POST /v1/tattoos
  fastify.post('/', { preHandler: [fastify.requireAuth] }, async (request, reply) => {
    const result = CreateTattooSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({
        error: 'VALIDATION_ERROR',
        message: result.error.errors.map((e) => e.message).join('; '),
      });
    }

    const tattoo = await createTattoo(fastify.db, { user_id: request.user!.id, ...result.data });
    await enqueueIndexTattoo(fastify.redis, tattoo.id);
    return reply.status(201).send({ data: tattoo });
  });

  // GET /v1/tattoos/:id
  fastify.get<{ Params: { id: string } }>('/:id', async (request, reply) => {
    const tattoo = await getTattooById(fastify.db, request.params.id, request.user?.id);
    if (!tattoo) {
      return reply.status(404).send({ error: 'NOT_FOUND', message: 'Tattoo not found.' });
    }
    if (tattoo.visibility === 'private' && tattoo.user_id !== request.user?.id) {
      return reply.status(403).send({ error: 'FORBIDDEN', message: 'This tattoo is private.' });
    }
    return reply.send({ data: tattoo });
  });

  // PATCH /v1/tattoos/:id
  fastify.patch<{ Params: { id: string } }>(
    '/:id',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      const tattoo = await getTattooById(fastify.db, request.params.id);
      if (!tattoo) return reply.status(404).send({ error: 'NOT_FOUND', message: 'Tattoo not found.' });
      if (tattoo.user_id !== request.user!.id) return reply.status(403).send({ error: 'FORBIDDEN', message: 'You do not own this tattoo.' });

      const result = UpdateTattooSchema.safeParse(request.body);
      if (!result.success) {
        return reply.status(400).send({
          error: 'VALIDATION_ERROR',
          message: result.error.errors.map((e) => e.message).join('; '),
        });
      }

      const updated = await updateTattoo(fastify.db, request.params.id, result.data);
      await enqueueIndexTattoo(fastify.redis, request.params.id);
      return reply.send({ data: updated });
    },
  );

  // DELETE /v1/tattoos/:id
  fastify.delete<{ Params: { id: string } }>(
    '/:id',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      const tattoo = await getTattooById(fastify.db, request.params.id);
      if (!tattoo) return reply.status(404).send({ error: 'NOT_FOUND', message: 'Tattoo not found.' });
      if (tattoo.user_id !== request.user!.id) return reply.status(403).send({ error: 'FORBIDDEN', message: 'You do not own this tattoo.' });

      await deleteTattoo(fastify.db, request.params.id);
      await enqueueDeleteTattoo(fastify.redis, request.params.id);
      return reply.status(204).send();
    },
  );

  // POST /v1/tattoos/:id/images
  fastify.post<{ Params: { id: string } }>(
    '/:id/images',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      const tattoo = await getTattooById(fastify.db, request.params.id);
      if (!tattoo) return reply.status(404).send({ error: 'NOT_FOUND', message: 'Tattoo not found.' });
      if (tattoo.user_id !== request.user!.id) return reply.status(403).send({ error: 'FORBIDDEN', message: 'You do not own this tattoo.' });

      const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
      const toInsert: { storage_path: string; url: string; sort_order: number }[] = [];
      let sortOrder = tattoo.images.length;

      for await (const file of request.files()) {
        if (!allowedTypes.includes(file.mimetype)) {
          request.log.warn(`Skipping unsupported file type: ${file.mimetype}`);
          continue;
        }

        const ext         = file.mimetype.split('/')[1];
        const storagePath = `tattoos/${request.params.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
        const buf         = await file.toBuffer();

        const { error } = await fastify.supabase.storage
          .from('tattoo-images')
          .upload(storagePath, buf, { contentType: file.mimetype });

        if (error) { request.log.error(error, 'Image upload failed'); continue; }

        const { data: pub } = fastify.supabase.storage.from('tattoo-images').getPublicUrl(storagePath);
        toInsert.push({ storage_path: storagePath, url: pub.publicUrl, sort_order: sortOrder++ });
      }

      if (toInsert.length === 0) {
        return reply.status(400).send({ error: 'NO_IMAGES', message: 'No valid images were uploaded.' });
      }

      const images = await addTattooImages(fastify.db, request.params.id, toInsert);

      for (const img of images) {
        await enqueueGenerateThumbnail(fastify.redis, {
          bucket: 'tattoo-images',
          storagePath: img.storage_path,
          sourceUrl: img.url,
          tattooImageId: img.id,
        });
      }

      await enqueueIndexTattoo(fastify.redis, request.params.id);
      return reply.status(201).send({ data: images });
    },
  );

  // DELETE /v1/tattoos/:id/images/:imageId
  fastify.delete<{ Params: { id: string; imageId: string } }>(
    '/:id/images/:imageId',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      const tattoo = await getTattooById(fastify.db, request.params.id);
      if (!tattoo) return reply.status(404).send({ error: 'NOT_FOUND', message: 'Tattoo not found.' });
      if (tattoo.user_id !== request.user!.id) return reply.status(403).send({ error: 'FORBIDDEN', message: 'You do not own this tattoo.' });

      const deleted = await deleteTattooImage(fastify.db, request.params.imageId, request.params.id);
      if (!deleted) return reply.status(404).send({ error: 'NOT_FOUND', message: 'Image not found.' });

      deleteStorageFile(fastify.supabase, 'tattoo-images', deleted.storage_path).catch(
        (err) => request.log.error(err, 'Storage cleanup failed'),
      );

      return reply.status(204).send();
    },
  );

  // PATCH /v1/tattoos/:id/images/:imageId
  fastify.patch<{ Params: { id: string; imageId: string } }>(
    '/:id/images/:imageId',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      const schema = z.object({
        is_cover:   z.boolean().optional(),
        sort_order: z.number().int().min(0).optional(),
      });
      const result = schema.safeParse(request.body);
      if (!result.success) {
        return reply.status(400).send({
          error: 'VALIDATION_ERROR',
          message: result.error.errors.map((e) => e.message).join('; '),
        });
      }

      const tattoo = await getTattooById(fastify.db, request.params.id);
      if (!tattoo) return reply.status(404).send({ error: 'NOT_FOUND', message: 'Tattoo not found.' });
      if (tattoo.user_id !== request.user!.id) return reply.status(403).send({ error: 'FORBIDDEN', message: 'You do not own this tattoo.' });

      if (result.data.is_cover) {
        await setCoverImage(fastify.db, request.params.imageId, request.params.id);
      }
      if (result.data.sort_order !== undefined) {
        await fastify.db`
          UPDATE public.tattoo_images SET sort_order = ${result.data.sort_order}
          WHERE id = ${request.params.imageId} AND tattoo_id = ${request.params.id}
        `;
      }

      return reply.send({ data: { updated: true } });
    },
  );

  // POST /v1/tattoos/:id/like
  fastify.post<{ Params: { id: string } }>(
    '/:id/like',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      const tattoo = await getTattooById(fastify.db, request.params.id);
      if (!tattoo) return reply.status(404).send({ error: 'NOT_FOUND', message: 'Tattoo not found.' });
      await likeTattoo(fastify.db, request.user!.id, request.params.id);
      return reply.status(204).send();
    },
  );

  // DELETE /v1/tattoos/:id/like
  fastify.delete<{ Params: { id: string } }>(
    '/:id/like',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      await unlikeTattoo(fastify.db, request.user!.id, request.params.id);
      return reply.status(204).send();
    },
  );

  // POST /v1/tattoos/:id/save
  fastify.post<{ Params: { id: string } }>(
    '/:id/save',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      const schema = z.object({ collection_id: z.string().uuid().optional() });
      const result = schema.safeParse(request.body);
      if (!result.success) {
        return reply.status(400).send({
          error: 'VALIDATION_ERROR',
          message: result.error.errors.map((e) => e.message).join('; '),
        });
      }

      const tattoo = await getTattooById(fastify.db, request.params.id);
      if (!tattoo) return reply.status(404).send({ error: 'NOT_FOUND', message: 'Tattoo not found.' });

      await saveTattoo(fastify.db, request.user!.id, request.params.id, result.data.collection_id);
      return reply.status(204).send();
    },
  );

  // DELETE /v1/tattoos/:id/save
  fastify.delete<{ Params: { id: string } }>(
    '/:id/save',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      await unsaveTattoo(fastify.db, request.user!.id, request.params.id);
      return reply.status(204).send();
    },
  );

  // GET /v1/tattoos/:id/comments
  fastify.get<{
    Params: { id: string };
    Querystring: { cursor?: string; limit?: string };
  }>('/:id/comments', async (request, reply) => {
    const limit    = Math.min(parseInt(request.query.limit ?? '20'), 50);
    const comments = await getComments(fastify.db, request.params.id, request.query.cursor, limit);
    const nextCursor = comments.length === limit ? comments[comments.length - 1]?.id : null;
    return reply.send({ data: comments, meta: { next_cursor: nextCursor } });
  });

  // POST /v1/tattoos/:id/comments
  fastify.post<{ Params: { id: string } }>(
    '/:id/comments',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      const schema = z.object({ content: z.string().min(1).max(1000) });
      const result = schema.safeParse(request.body);
      if (!result.success) {
        return reply.status(400).send({
          error: 'VALIDATION_ERROR',
          message: result.error.errors.map((e) => e.message).join('; '),
        });
      }

      const tattoo = await getTattooById(fastify.db, request.params.id);
      if (!tattoo) return reply.status(404).send({ error: 'NOT_FOUND', message: 'Tattoo not found.' });

      const comment = await createComment(fastify.db, {
        tattoo_id: request.params.id,
        user_id:   request.user!.id,
        content:   result.data.content,
      });
      return reply.status(201).send({ data: comment });
    },
  );

  // DELETE /v1/tattoos/:id/comments/:commentId
  fastify.delete<{ Params: { id: string; commentId: string } }>(
    '/:id/comments/:commentId',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      const tattoo = await getTattooById(fastify.db, request.params.id);
      if (!tattoo) return reply.status(404).send({ error: 'NOT_FOUND', message: 'Tattoo not found.' });

      const isTattooOwner = tattoo.user_id === request.user!.id;

      if (isTattooOwner) {
        // Tattoo owner can delete any comment on their tattoo
        const deleted = await deleteCommentAsOwner(fastify.db, request.params.commentId, request.params.id);
        if (!deleted) return reply.status(404).send({ error: 'NOT_FOUND', message: 'Comment not found.' });
      } else {
        // Regular user can only delete their own comment
        const deleted = await deleteComment(fastify.db, request.params.commentId, request.user!.id);
        if (!deleted) return reply.status(404).send({ error: 'NOT_FOUND', message: 'Comment not found or not yours.' });
      }

      return reply.status(204).send();
    },
  );

  // POST /v1/tattoos/:id/comments/:commentId/like
  fastify.post<{ Params: { id: string; commentId: string } }>(
    '/:id/comments/:commentId/like',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      await likeComment(fastify.db, request.user!.id, request.params.commentId);
      return reply.status(204).send();
    },
  );

  // DELETE /v1/tattoos/:id/comments/:commentId/like
  fastify.delete<{ Params: { id: string; commentId: string } }>(
    '/:id/comments/:commentId/like',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      await unlikeComment(fastify.db, request.user!.id, request.params.commentId);
      return reply.status(204).send();
    },
  );
};
