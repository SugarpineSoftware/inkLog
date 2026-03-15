import fp from 'fastify-plugin';
import postgres from 'postgres';
import type { FastifyPluginAsync } from 'fastify';
import { config } from '../config.js';

declare module 'fastify' {
  interface FastifyInstance {
    db: postgres.Sql;
  }
}

const databasePluginImpl: FastifyPluginAsync = async (fastify) => {
  const sql = postgres(config.DATABASE_URL, {
    max: 20,
    idle_timeout: 30,
    connect_timeout: 10,
    onnotice: (notice) => fastify.log.debug(notice, 'PostgreSQL notice'),
  });

  await sql`SELECT 1`;
  fastify.log.info('PostgreSQL connected');

  fastify.decorate('db', sql);

  fastify.addHook('onClose', async () => {
    await sql.end();
    fastify.log.info('PostgreSQL connection closed');
  });
};

export const databasePlugin = fp(databasePluginImpl, { name: 'database' });
