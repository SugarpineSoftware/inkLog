import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import { config } from './config.js';
import { authPlugin } from './plugins/auth.js';
import { databasePlugin } from './plugins/database.js';
import { supabasePlugin } from './plugins/supabase.js';
import { redisPlugin } from './plugins/redis.js';
import { meilisearchPlugin } from './plugins/meilisearch.js';
import { authRoutes } from './routes/auth.js';
import { userRoutes } from './routes/users.js';
import { artistRoutes } from './routes/artists.js';
import { tattooRoutes } from './routes/tattoos.js';
import { feedRoutes } from './routes/feed.js';
import { searchRoutes } from './routes/search.js';
import { collectionRoutes } from './routes/collections.js';
import { notificationRoutes } from './routes/notifications.js';
import { uploadRoutes } from './routes/uploads.js';

async function buildApp() {
  const app = Fastify({
    logger: {
      level: config.NODE_ENV === 'production' ? 'info' : 'debug',
      transport:
        config.NODE_ENV !== 'production'
          ? { target: 'pino-pretty', options: { colorize: true } }
          : undefined,
    },
  });

  await app.register(cors, {
    origin: config.NODE_ENV === 'production' ? ['https://inklog.app'] : true,
    credentials: true,
  });

  await app.register(multipart, {
    limits: {
      fileSize: 20 * 1024 * 1024, // 20 MB
      files: 10,
    },
  });

  await app.register(rateLimit, {
    max: 200,
    timeWindow: '1 minute',
    errorResponseBuilder: (_req, context) => ({
      error: 'TOO_MANY_REQUESTS',
      message: `Rate limit exceeded. Try again in ${context.after}.`,
    }),
  });

  // Infrastructure plugins — order matters: supabase before auth
  await app.register(databasePlugin);
  await app.register(supabasePlugin);
  await app.register(redisPlugin);
  await app.register(meilisearchPlugin);
  await app.register(authPlugin);

  // Routes
  await app.register(authRoutes, { prefix: '/v1/auth' });
  await app.register(userRoutes, { prefix: '/v1/users' });
  await app.register(artistRoutes, { prefix: '/v1/artists' });
  await app.register(tattooRoutes, { prefix: '/v1/tattoos' });
  await app.register(feedRoutes, { prefix: '/v1/feed' });
  await app.register(searchRoutes, { prefix: '/v1/search' });
  await app.register(collectionRoutes, { prefix: '/v1/me/collections' });
  await app.register(notificationRoutes, { prefix: '/v1/notifications' });
  await app.register(uploadRoutes, { prefix: '/v1/uploads' });

  app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));

  // Global error handler
  app.setErrorHandler((error, _request, reply) => {
    app.log.error(error);
    const statusCode = error.statusCode ?? 500;
    return reply.status(statusCode).send({
      error: error.code ?? 'INTERNAL_ERROR',
      message: statusCode === 500 ? 'An unexpected error occurred.' : error.message,
    });
  });

  return app;
}

async function start() {
  try {
    const app = await buildApp();
    await app.listen({ port: config.PORT, host: '0.0.0.0' });
    app.log.info(`InkLog API running on port ${config.PORT}`);
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
