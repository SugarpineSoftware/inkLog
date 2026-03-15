import type { FastifyPluginAsync } from 'fastify';
import {
  getUserByUsername,
  getFollowers,
  getFollowing,
  followUser,
  unfollowUser,
  isFollowing,
} from '../db/queries/users.js';
import { getUserTattoos } from '../db/queries/tattoos.js';

export const userRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /v1/users/:username
  fastify.get<{ Params: { username: string } }>(
    '/:username',
    async (request, reply) => {
      const user = await getUserByUsername(fastify.db, request.params.username);
      if (!user) {
        return reply.status(404).send({ error: 'NOT_FOUND', message: 'User not found.' });
      }

      let isFollowingUser = false;
      if (request.user) {
        isFollowingUser = await isFollowing(fastify.db, request.user.id, user.id);
      }

      return reply.send({ data: { ...user, is_following: isFollowingUser } });
    },
  );

  // GET /v1/users/:username/tattoos
  fastify.get<{
    Params: { username: string };
    Querystring: { cursor?: string; limit?: string };
  }>(
    '/:username/tattoos',
    async (request, reply) => {
      const user = await getUserByUsername(fastify.db, request.params.username);
      if (!user) {
        return reply.status(404).send({ error: 'NOT_FOUND', message: 'User not found.' });
      }

      const limit  = Math.min(parseInt(request.query.limit ?? '20'), 50);
      const tattoos = await getUserTattoos(
        fastify.db,
        user.id,
        request.user?.id,
        request.query.cursor,
        limit,
      );

      const nextCursor = tattoos.length === limit ? tattoos[tattoos.length - 1]?.id : null;
      return reply.send({ data: tattoos, meta: { next_cursor: nextCursor } });
    },
  );

  // GET /v1/users/:username/followers
  fastify.get<{
    Params: { username: string };
    Querystring: { cursor?: string; limit?: string };
  }>(
    '/:username/followers',
    async (request, reply) => {
      const user = await getUserByUsername(fastify.db, request.params.username);
      if (!user) {
        return reply.status(404).send({ error: 'NOT_FOUND', message: 'User not found.' });
      }

      const limit     = Math.min(parseInt(request.query.limit ?? '20'), 50);
      const followers = await getFollowers(fastify.db, user.id, request.query.cursor, limit);
      const nextCursor = followers.length === limit ? followers[followers.length - 1]?.id : null;

      return reply.send({ data: followers, meta: { next_cursor: nextCursor } });
    },
  );

  // GET /v1/users/:username/following
  fastify.get<{
    Params: { username: string };
    Querystring: { cursor?: string; limit?: string };
  }>(
    '/:username/following',
    async (request, reply) => {
      const user = await getUserByUsername(fastify.db, request.params.username);
      if (!user) {
        return reply.status(404).send({ error: 'NOT_FOUND', message: 'User not found.' });
      }

      const limit     = Math.min(parseInt(request.query.limit ?? '20'), 50);
      const following = await getFollowing(fastify.db, user.id, request.query.cursor, limit);
      const nextCursor = following.length === limit ? following[following.length - 1]?.id : null;

      return reply.send({ data: following, meta: { next_cursor: nextCursor } });
    },
  );

  // POST /v1/users/:username/follow
  fastify.post<{ Params: { username: string } }>(
    '/:username/follow',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      const target = await getUserByUsername(fastify.db, request.params.username);
      if (!target) {
        return reply.status(404).send({ error: 'NOT_FOUND', message: 'User not found.' });
      }
      if (target.id === request.user!.id) {
        return reply.status(400).send({ error: 'INVALID_ACTION', message: 'You cannot follow yourself.' });
      }

      await followUser(fastify.db, request.user!.id, target.id);
      return reply.status(204).send();
    },
  );

  // DELETE /v1/users/:username/follow
  fastify.delete<{ Params: { username: string } }>(
    '/:username/follow',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      const target = await getUserByUsername(fastify.db, request.params.username);
      if (!target) {
        return reply.status(404).send({ error: 'NOT_FOUND', message: 'User not found.' });
      }

      await unfollowUser(fastify.db, request.user!.id, target.id);
      return reply.status(204).send();
    },
  );
};
