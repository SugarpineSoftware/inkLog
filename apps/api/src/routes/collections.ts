import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

const CreateCollectionSchema = z.object({
  name:        z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  is_private:  z.boolean().default(false),
});

const UpdateCollectionSchema = z.object({
  name:        z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  is_private:  z.boolean().optional(),
});

export const collectionRoutes: FastifyPluginAsync = async (fastify) => {
  // All routes under /v1/me/collections require auth
  fastify.addHook('preHandler', fastify.requireAuth);

  // GET /v1/me/collections
  fastify.get('/', async (request, reply) => {
    const collections = await fastify.db`
      SELECT
        c.id, c.name, c.description, c.is_private, c.tattoo_count,
        c.created_at, c.updated_at,
        (
          SELECT ti.thumbnail_url
          FROM public.saved_tattoos st
          JOIN public.tattoo_images ti
            ON ti.tattoo_id = st.tattoo_id AND ti.is_cover = true
          WHERE st.collection_id = c.id
          ORDER BY st.created_at DESC
          LIMIT 1
        ) AS cover_thumbnail_url
      FROM public.collections c
      WHERE c.user_id = ${request.user!.id}
      ORDER BY c.created_at DESC
    `;
    return reply.send({ data: collections });
  });

  // POST /v1/me/collections
  fastify.post('/', async (request, reply) => {
    const result = CreateCollectionSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({
        error: 'VALIDATION_ERROR',
        message: result.error.errors.map((e) => e.message).join('; '),
      });
    }

    const [collection] = await fastify.db`
      INSERT INTO public.collections (user_id, name, description, is_private)
      VALUES (${request.user!.id}, ${result.data.name}, ${result.data.description ?? null}, ${result.data.is_private})
      RETURNING id, name, description, is_private, tattoo_count, created_at
    `;

    return reply.status(201).send({ data: collection });
  });

  // PATCH /v1/me/collections/:id
  fastify.patch<{ Params: { id: string } }>('/:id', async (request, reply) => {
    const result = UpdateCollectionSchema.safeParse(request.body);
    if (!result.success) {
      return reply.status(400).send({
        error: 'VALIDATION_ERROR',
        message: result.error.errors.map((e) => e.message).join('; '),
      });
    }

    const d = result.data;
    const rows = await fastify.db`
      UPDATE public.collections SET
        name        = COALESCE(${d.name        ?? null}, name),
        description = COALESCE(${d.description ?? null}, description),
        is_private  = COALESCE(${d.is_private  ?? null}, is_private),
        updated_at  = NOW()
      WHERE id = ${request.params.id} AND user_id = ${request.user!.id}
      RETURNING id, name, description, is_private, tattoo_count, created_at, updated_at
    `;

    if (rows.length === 0) {
      return reply.status(404).send({ error: 'NOT_FOUND', message: 'Collection not found.' });
    }

    return reply.send({ data: rows[0] });
  });

  // DELETE /v1/me/collections/:id
  fastify.delete<{ Params: { id: string } }>('/:id', async (request, reply) => {
    const rows = await fastify.db`
      DELETE FROM public.collections
      WHERE id = ${request.params.id} AND user_id = ${request.user!.id}
      RETURNING id
    `;
    if (rows.length === 0) {
      return reply.status(404).send({ error: 'NOT_FOUND', message: 'Collection not found.' });
    }
    return reply.status(204).send();
  });

  // GET /v1/me/collections/:id/tattoos
  fastify.get<{
    Params: { id: string };
    Querystring: { cursor?: string; limit?: string };
  }>('/:id/tattoos', async (request, reply) => {
    const [collection] = await fastify.db`
      SELECT id FROM public.collections
      WHERE id = ${request.params.id} AND user_id = ${request.user!.id}
      LIMIT 1
    `;
    if (!collection) {
      return reply.status(404).send({ error: 'NOT_FOUND', message: 'Collection not found.' });
    }

    const limit = Math.min(parseInt(request.query.limit ?? '20'), 50);
    const cursorCond = request.query.cursor
      ? fastify.db`AND (st.created_at, st.tattoo_id) < (
          SELECT created_at, tattoo_id FROM public.saved_tattoos
          WHERE collection_id = ${request.params.id} AND tattoo_id = ${request.query.cursor}
        )`
      : fastify.db``;

    const tattoos = await fastify.db`
      SELECT
        t.id, t.title, t.description, t.style, t.color_type,
        t.body_location, t.like_count, t.save_count, t.created_at,
        u.username, u.display_name, u.avatar_url,
        COALESCE(
          JSON_AGG(
            JSON_BUILD_OBJECT(
              'url', ti.url,
              'thumbnail_url', ti.thumbnail_url,
              'is_cover', ti.is_cover
            ) ORDER BY ti.sort_order ASC
          ) FILTER (WHERE ti.id IS NOT NULL),
          '[]'
        ) AS images,
        st.created_at AS saved_at
      FROM public.saved_tattoos st
      JOIN public.tattoos t ON t.id = st.tattoo_id
      JOIN public.users  u ON u.id = t.user_id
      LEFT JOIN public.tattoo_images ti ON ti.tattoo_id = t.id
      WHERE st.collection_id = ${request.params.id}
        AND t.deleted_at IS NULL
        ${cursorCond}
      GROUP BY t.id, u.id, st.created_at, st.tattoo_id
      ORDER BY st.created_at DESC
      LIMIT ${limit}
    `;

    const nextCursor = tattoos.length === limit ? tattoos[tattoos.length - 1]?.id : null;
    return reply.send({ data: tattoos, meta: { next_cursor: nextCursor } });
  });
};
