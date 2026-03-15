import fp from 'fastify-plugin';
import { MeiliSearch } from 'meilisearch';
import type { FastifyPluginAsync } from 'fastify';
import { config } from '../config.js';

declare module 'fastify' {
  interface FastifyInstance {
    search: MeiliSearch;
  }
}

const INDEX_NAME = 'inklog';

const meilisearchPluginImpl: FastifyPluginAsync = async (fastify) => {
  const client = new MeiliSearch({
    host: config.MEILISEARCH_HOST,
    apiKey: config.MEILISEARCH_API_KEY,
  });

  try {
    await client.getIndex(INDEX_NAME);
  } catch {
    await client.createIndex(INDEX_NAME, { primaryKey: 'id' });
    fastify.log.info(`Meilisearch index '${INDEX_NAME}' created`);
  }

  const index = client.index(INDEX_NAME);

  await index.updateSettings({
    searchableAttributes: ['title', 'description', 'tags', 'artist_name', 'username'],
    filterableAttributes: ['style', 'color_type', 'body_location', 'type', 'visibility'],
    sortableAttributes: ['created_at', 'like_count', 'save_count'],
    displayedAttributes: [
      'id', 'title', 'description', 'tags', 'style', 'color_type',
      'body_location', 'type', 'artist_name', 'username', 'user_id',
      'cover_image_url', 'like_count', 'save_count', 'created_at', 'visibility',
    ],
  });

  fastify.decorate('search', client);
  fastify.log.info('Meilisearch client initialized');
};

export const meilisearchPlugin = fp(meilisearchPluginImpl, { name: 'meilisearch' });
