import { Worker } from 'bullmq';
import Redis from 'ioredis';
import { MeiliSearch } from 'meilisearch';
import postgres from 'postgres';
import { config } from '../config.js';
import type { SearchIndexJobData } from './queue.js';
import { indexTattoo, deleteTattooFromIndex } from '../services/SearchService.js';

export function startSearchIndexerWorker(): Worker<SearchIndexJobData> {
  const connection = new Redis(config.REDIS_URL, { maxRetriesPerRequest: null });
  const db = postgres(config.DATABASE_URL, { max: 3 });
  const searchClient = new MeiliSearch({
    host: config.MEILISEARCH_HOST,
    apiKey: config.MEILISEARCH_API_KEY,
  });

  const worker = new Worker<SearchIndexJobData>(
    'search-index',
    async (job) => {
      const data = job.data;

      if (data.type === 'delete') {
        job.log(`Removing tattoo ${data.tattooId} from index`);
        await deleteTattooFromIndex(searchClient, data.tattooId);
        return;
      }

      if (data.type === 'index') {
        job.log(`Indexing tattoo ${data.tattooId}`);
        const rows = await db`
          SELECT
            t.id, t.title, t.description, t.style, t.color_type, t.body_location,
            t.artist_name, t.like_count, t.save_count, t.visibility, t.created_at,
            u.username, u.id AS user_id,
            COALESCE(
              ARRAY_AGG(DISTINCT tg.name) FILTER (WHERE tg.name IS NOT NULL),
              '{}'
            ) AS tags,
            (
              SELECT ti.thumbnail_url FROM public.tattoo_images ti
              WHERE ti.tattoo_id = t.id AND ti.is_cover = true LIMIT 1
            ) AS cover_image_url
          FROM public.tattoos t
          JOIN public.users u ON u.id = t.user_id
          LEFT JOIN public.tattoo_tags tt ON tt.tattoo_id = t.id
          LEFT JOIN public.tags tg ON tg.id = tt.tag_id
          WHERE t.id = ${data.tattooId} AND t.deleted_at IS NULL
          GROUP BY t.id, u.id
          LIMIT 1
        `;

        if (rows.length === 0) {
          job.log(`Tattoo ${data.tattooId} not found — skipping index`);
          return;
        }

        const r = rows[0];
        await indexTattoo(searchClient, {
          id:              r.id as string,
          title:           r.title as string,
          description:     r.description as string | null,
          tags:            r.tags as string[],
          style:           r.style as string | null,
          color_type:      r.color_type as string | null,
          body_location:   r.body_location as string | null,
          type:            'tattoo',
          artist_name:     r.artist_name as string | null,
          username:        r.username as string,
          user_id:         r.user_id as string,
          cover_image_url: r.cover_image_url as string | null,
          like_count:      r.like_count as number,
          save_count:      r.save_count as number,
          created_at:      r.created_at as string,
          visibility:      r.visibility as string,
        });
        job.log(`Tattoo ${data.tattooId} indexed`);
        return;
      }

      throw new Error(`Unknown search job type: ${(data as { type: string }).type}`);
    },
    { connection, concurrency: 2 },
  );

  worker.on('completed', (job) => console.log(`[search-indexer] ${job.id} done`));
  worker.on('failed', (job, err) => console.error(`[search-indexer] ${job?.id} failed:`, err.message));

  return worker;
}
