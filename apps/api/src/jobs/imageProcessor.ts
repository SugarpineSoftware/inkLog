import { Worker } from 'bullmq';
import Redis from 'ioredis';
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import postgres from 'postgres';
import { config } from '../config.js';
import type { ImageProcessingJobData } from './queue.js';

async function stripAndReencode(buffer: Buffer): Promise<Buffer> {
  // Re-encoding through Sharp drops all EXIF including GPS data
  return sharp(buffer)
    .rotate()              // honour orientation tag before stripping
    .withMetadata({})      // keep colour profile, drop GPS/EXIF
    .jpeg({ quality: 92 })
    .toBuffer();
}

async function makeThumbnail(buffer: Buffer): Promise<Buffer> {
  return sharp(buffer)
    .rotate()
    .resize(400, 400, { fit: 'cover', position: 'attention' })
    .webp({ quality: 85 })
    .toBuffer();
}

export function startImageProcessorWorker(): Worker<ImageProcessingJobData> {
  const connection = new Redis(config.REDIS_URL, { maxRetriesPerRequest: null });
  const supabase = createClient(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const db = postgres(config.DATABASE_URL, { max: 3 });

  const worker = new Worker<ImageProcessingJobData>(
    'image-processing',
    async (job) => {
      const data = job.data;

      const response = await fetch(data.sourceUrl);
      if (!response.ok) throw new Error(`Download failed (${response.status}): ${data.sourceUrl}`);
      const originalBuffer = Buffer.from(await response.arrayBuffer());

      if (data.type === 'strip-exif') {
        job.log(`Stripping EXIF from ${data.storagePath}`);
        const cleaned = await stripAndReencode(originalBuffer);
        const { error } = await supabase.storage
          .from(data.bucket)
          .upload(data.storagePath, cleaned, { contentType: 'image/jpeg', upsert: true });
        if (error) throw new Error(`Upload after EXIF strip failed: ${error.message}`);
        job.log(`EXIF stripped: ${data.storagePath}`);
        return;
      }

      if (data.type === 'generate-thumbnail') {
        job.log(`Generating thumbnail for image ${data.tattooImageId}`);
        const thumbnail = await makeThumbnail(originalBuffer);
        const thumbPath = data.storagePath.replace(/\.[^.]+$/, '_thumb.webp');

        const { error } = await supabase.storage
          .from(data.bucket)
          .upload(thumbPath, thumbnail, { contentType: 'image/webp', upsert: true });
        if (error) throw new Error(`Thumbnail upload failed: ${error.message}`);

        const { data: pub } = supabase.storage.from(data.bucket).getPublicUrl(thumbPath);
        await db`
          UPDATE public.tattoo_images SET thumbnail_url = ${pub.publicUrl}
          WHERE id = ${data.tattooImageId}
        `;
        job.log(`Thumbnail written: ${pub.publicUrl}`);
        return;
      }

      throw new Error(`Unknown image job type: ${(data as { type: string }).type}`);
    },
    { connection, concurrency: 4 },
  );

  worker.on('completed', (job) => console.log(`[image-processor] ${job.id} done`));
  worker.on('failed', (job, err) => console.error(`[image-processor] ${job?.id} failed:`, err.message));

  return worker;
}
