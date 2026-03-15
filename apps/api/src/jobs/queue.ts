import { Queue } from 'bullmq';
import type Redis from 'ioredis';

export type ImageProcessingJobData =
  | {
      type: 'generate-thumbnail';
      bucket: string;
      storagePath: string;
      sourceUrl: string;
      tattooImageId: string;
    }
  | {
      type: 'strip-exif';
      bucket: string;
      storagePath: string;
      sourceUrl: string;
    };

export type SearchIndexJobData =
  | { type: 'index'; tattooId: string }
  | { type: 'delete'; tattooId: string };

const defaultJobOptions = {
  attempts: 3,
  backoff: { type: 'exponential' as const, delay: 2000 },
  removeOnComplete: 100,
  removeOnFail: 200,
};

let imageQueue: Queue<ImageProcessingJobData> | null = null;
let searchQueue: Queue<SearchIndexJobData> | null = null;

export function getImageQueue(redis: Redis): Queue<ImageProcessingJobData> {
  if (!imageQueue) {
    imageQueue = new Queue<ImageProcessingJobData>('image-processing', {
      connection: redis,
      defaultJobOptions,
    });
  }
  return imageQueue;
}

export function getSearchQueue(redis: Redis): Queue<SearchIndexJobData> {
  if (!searchQueue) {
    searchQueue = new Queue<SearchIndexJobData>('search-index', {
      connection: redis,
      defaultJobOptions: { ...defaultJobOptions, removeOnComplete: 50 },
    });
  }
  return searchQueue;
}

export async function enqueueGenerateThumbnail(
  redis: Redis,
  data: { bucket: string; storagePath: string; sourceUrl: string; tattooImageId: string },
): Promise<void> {
  await getImageQueue(redis).add('generate-thumbnail', { type: 'generate-thumbnail', ...data });
}

export async function enqueueStripExif(
  redis: Redis,
  data: { bucket: string; storagePath: string; sourceUrl: string },
): Promise<void> {
  await getImageQueue(redis).add('strip-exif', { type: 'strip-exif', ...data });
}

export async function enqueueIndexTattoo(redis: Redis, tattooId: string): Promise<void> {
  await getSearchQueue(redis).add('index-tattoo', { type: 'index', tattooId });
}

export async function enqueueDeleteTattoo(redis: Redis, tattooId: string): Promise<void> {
  await getSearchQueue(redis).add('delete-tattoo', { type: 'delete', tattooId });
}
