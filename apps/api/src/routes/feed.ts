import type { FastifyPluginAsync } from 'fastify';
import { getFollowingFeed, getExploreFeed, getTrendingFeed } from '../db/queries/feed.js';

export const feedRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /v1/feed  (requires auth)
  fastify.get<{ Querystring: { cursor?: string; limit?: string } }>(
    '/',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      const limit   = Math.min(parseInt(request.query.limit ?? '20'), 50);
      const tattoos = await getFollowingFeed(fastify.db, request.user!.id, request.query.cursor, limit);
      const nextCursor = tattoos.length === limit ? tattoos[tattoos.length - 1]?.id : null;
      return reply.send({ data: tattoos, meta: { next_cursor: nextCursor } });
    },
  );

  // GET /v1/feed/explore  (public)
  fastify.get<{
    Querystring: {
      style?: string;
      color_type?: string;
      body_location?: string;
      cursor?: string;
      limit?: string;
    };
  }>('/explore', async (request, reply) => {
    const { style, color_type, body_location, cursor, limit: limitStr } = request.query;
    const limit   = Math.min(parseInt(limitStr ?? '20'), 50);
    const tattoos = await getExploreFeed(fastify.db, { style, color_type, body_location }, cursor, limit);
    const nextCursor = tattoos.length === limit ? tattoos[tattoos.length - 1]?.id : null;
    return reply.send({ data: tattoos, meta: { next_cursor: nextCursor } });
  });

  // GET /v1/feed/trending  (public)
  fastify.get<{ Querystring: { limit?: string } }>(
    '/trending',
    async (request, reply) => {
      const limit   = Math.min(parseInt(request.query.limit ?? '20'), 50);
      const tattoos = await getTrendingFeed(fastify.db, limit);
      return reply.send({ data: tattoos });
    },
  );
};
