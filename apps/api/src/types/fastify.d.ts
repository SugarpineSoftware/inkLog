import type postgres from 'postgres';
import type { SupabaseClient } from '@supabase/supabase-js';
import type Redis from 'ioredis';
import type { MeiliSearch } from 'meilisearch';
import type { FastifyRequest, FastifyReply } from 'fastify';

declare module 'fastify' {
  interface FastifyInstance {
    db: postgres.Sql;
    supabase: SupabaseClient;
    redis: Redis;
    search: MeiliSearch;
    requireAuth: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }

  interface FastifyRequest {
    user: { id: string; email: string } | null;
  }
}
