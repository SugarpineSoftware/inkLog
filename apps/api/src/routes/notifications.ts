import type { FastifyPluginAsync } from 'fastify';
import { getNotifications, markAllRead, markOneRead } from '../services/NotificationService.js';

export const notificationRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('preHandler', fastify.requireAuth);

  // GET /v1/notifications
  fastify.get<{ Querystring: { cursor?: string; limit?: string } }>(
    '/',
    async (request, reply) => {
      const limit         = Math.min(parseInt(request.query.limit ?? '20'), 50);
      const notifications = await getNotifications(fastify.db, request.user!.id, request.query.cursor, limit);
      const nextCursor    = notifications.length === limit ? notifications[notifications.length - 1]?.id : null;
      return reply.send({ data: notifications, meta: { next_cursor: nextCursor } });
    },
  );

  // POST /v1/notifications/read-all
  fastify.post('/read-all', async (request, reply) => {
    await markAllRead(fastify.db, request.user!.id);
    return reply.status(204).send();
  });

  // PATCH /v1/notifications/:id/read
  fastify.patch<{ Params: { id: string } }>('/:id/read', async (request, reply) => {
    const notification = await markOneRead(fastify.db, request.params.id, request.user!.id);
    if (!notification) {
      return reply.status(404).send({ error: 'NOT_FOUND', message: 'Notification not found.' });
    }
    return reply.send({ data: notification });
  });
};
