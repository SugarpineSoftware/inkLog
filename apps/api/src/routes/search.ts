import type { FastifyPluginAsync } from 'fastify';
import { search } from '../services/SearchService.js';

export const searchRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get<{
    Querystring: {
      q?: string;
      type?: string;
      style?: string;
      color_type?: string;
      body_location?: string;
      page?: string;
      limit?: string;
    };
  }>('/', async (request, reply) => {
    const { q = '', type, style, color_type, body_location, page: pageStr, limit: limitStr } =
      request.query;

    const page  = Math.max(parseInt(pageStr  ?? '1'),  1);
    const limit = Math.min(parseInt(limitStr ?? '20'), 50);

    const results = await search(
      fastify.search,
      q,
      { style, color_type, body_location, type },
      page,
      limit,
    );

    return reply.send({
      data: results.hits,
      meta: {
        total:       results.total,
        page:        results.page,
        limit:       results.limit,
        total_pages: Math.ceil(results.total / limit),
      },
    });
  });
};
