import fp from 'fastify-plugin';
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify';

declare module 'fastify' {
  interface FastifyInstance {
    requireAuth: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
  interface FastifyRequest {
    user: { id: string; email: string } | null;
  }
}

const authPluginImpl: FastifyPluginAsync = async (fastify) => {
  fastify.decorateRequest('user', null);

  fastify.addHook('onRequest', async (request) => {
    const authHeader = request.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) return;

    const token = authHeader.slice(7);
    try {
      const { data, error } = await fastify.supabase.auth.getUser(token);
      if (error || !data.user) return;
      request.user = { id: data.user.id, email: data.user.email ?? '' };
    } catch {
      // Invalid token — remain unauthenticated
    }
  });

  fastify.decorate(
    'requireAuth',
    async (request: FastifyRequest, reply: FastifyReply) => {
      if (!request.user) {
        return reply.status(401).send({
          error: 'UNAUTHORIZED',
          message: 'A valid Bearer token is required.',
        });
      }
    },
  );
};

export const authPlugin = fp(authPluginImpl, {
  name: 'auth',
  dependencies: ['supabase'],
});
