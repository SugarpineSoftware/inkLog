import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { getUserByUsername } from '../db/queries/users.js';

const ArtistProfileSchema = z.object({
  bio_extended:      z.string().max(2000).optional(),
  specialties:       z.array(z.string().max(50)).optional(),
  city:              z.string().max(100).optional(),
  state:             z.string().max(100).optional(),
  country:           z.string().max(100).optional(),
  studio_name:       z.string().max(200).optional(),
  is_taking_clients: z.boolean().optional(),
  booking_url:       z.string().url().nullable().optional(),
  instagram_handle:  z.string().max(60).nullable().optional(),
  min_hourly_rate:   z.number().positive().nullable().optional(),
  max_hourly_rate:   z.number().positive().nullable().optional(),
});

const InquirySchema = z.object({
  message:       z.string().min(10).max(2000),
  style:         z.string().max(50).optional(),
  body_location: z.string().max(100).optional(),
  reference_url: z.string().url().optional(),
});

export const artistRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /v1/artists
  fastify.get<{
    Querystring: {
      city?: string;
      style?: string;
      is_taking_clients?: string;
      cursor?: string;
      limit?: string;
    };
  }>('/', async (request, reply) => {
    const { city, style, is_taking_clients, cursor, limit: limitStr } = request.query;
    const limit = Math.min(parseInt(limitStr ?? '20'), 50);

    const cityCond   = city  ? fastify.db`AND ap.city ILIKE ${'%' + city + '%'}` : fastify.db``;
    const styleCond  = style ? fastify.db`AND ${style} = ANY(ap.specialties)`    : fastify.db``;
    const clientCond = is_taking_clients !== undefined
      ? fastify.db`AND ap.is_taking_clients = ${is_taking_clients === 'true'}`
      : fastify.db``;
    const cursorCond = cursor
      ? fastify.db`AND (u.follower_count, u.id) < (
          SELECT follower_count, id FROM public.users WHERE id = ${cursor}
        )`
      : fastify.db``;

    const artists = await fastify.db`
      SELECT
        u.id, u.username, u.display_name, u.avatar_url,
        u.follower_count, u.tattoo_count,
        ap.city, ap.state, ap.country, ap.studio_name,
        ap.specialties, ap.is_taking_clients, ap.instagram_handle,
        u.created_at
      FROM public.users u
      JOIN public.artist_profiles ap ON ap.user_id = u.id
      WHERE u.account_type = 'artist' AND u.deleted_at IS NULL
        ${cityCond} ${styleCond} ${clientCond} ${cursorCond}
      ORDER BY u.follower_count DESC, u.id DESC
      LIMIT ${limit}
    `;

    const nextCursor = artists.length === limit ? artists[artists.length - 1]?.id : null;
    return reply.send({ data: artists, meta: { next_cursor: nextCursor } });
  });

  // GET /v1/artists/:username
  fastify.get<{ Params: { username: string } }>(
    '/:username',
    async (request, reply) => {
      const rows = await fastify.db`
        SELECT
          u.id, u.username, u.display_name, u.bio, u.avatar_url,
          u.website_url, u.location, u.follower_count, u.following_count,
          u.tattoo_count, u.created_at,
          ap.bio_extended, ap.specialties, ap.city, ap.state, ap.country,
          ap.studio_name, ap.is_taking_clients, ap.booking_url,
          ap.instagram_handle, ap.min_hourly_rate, ap.max_hourly_rate
        FROM public.users u
        LEFT JOIN public.artist_profiles ap ON ap.user_id = u.id
        WHERE u.username = ${request.params.username}
          AND u.account_type = 'artist'
          AND u.deleted_at IS NULL
        LIMIT 1
      `;

      if (rows.length === 0) {
        return reply.status(404).send({ error: 'NOT_FOUND', message: 'Artist not found.' });
      }

      return reply.send({ data: rows[0] });
    },
  );

  // PATCH /v1/artists/:username/profile
  fastify.patch<{ Params: { username: string } }>(
    '/:username/profile',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      const target = await getUserByUsername(fastify.db, request.params.username);
      if (!target) {
        return reply.status(404).send({ error: 'NOT_FOUND', message: 'Artist not found.' });
      }
      if (target.id !== request.user!.id) {
        return reply.status(403).send({ error: 'FORBIDDEN', message: 'You can only update your own profile.' });
      }

      const result = ArtistProfileSchema.safeParse(request.body);
      if (!result.success) {
        return reply.status(400).send({
          error: 'VALIDATION_ERROR',
          message: result.error.errors.map((e) => e.message).join('; '),
        });
      }

      const d = result.data;
      const rows = await fastify.db`
        UPDATE public.artist_profiles SET
          bio_extended      = COALESCE(${d.bio_extended      ?? null}, bio_extended),
          specialties       = COALESCE(${d.specialties       ? fastify.db.array(d.specialties) : null}, specialties),
          city              = COALESCE(${d.city              ?? null}, city),
          state             = COALESCE(${d.state             ?? null}, state),
          country           = COALESCE(${d.country           ?? null}, country),
          studio_name       = COALESCE(${d.studio_name       ?? null}, studio_name),
          is_taking_clients = COALESCE(${d.is_taking_clients ?? null}, is_taking_clients),
          booking_url       = COALESCE(${d.booking_url       ?? null}, booking_url),
          instagram_handle  = COALESCE(${d.instagram_handle  ?? null}, instagram_handle),
          min_hourly_rate   = COALESCE(${d.min_hourly_rate   ?? null}, min_hourly_rate),
          max_hourly_rate   = COALESCE(${d.max_hourly_rate   ?? null}, max_hourly_rate),
          updated_at        = NOW()
        WHERE user_id = ${target.id}
        RETURNING *
      `;

      if (rows.length === 0) {
        return reply.status(404).send({ error: 'NOT_FOUND', message: 'Artist profile not found. Create one first.' });
      }

      return reply.send({ data: rows[0] });
    },
  );

  // POST /v1/artists/me/create-profile
  fastify.post(
    '/me/create-profile',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      const userId = request.user!.id;

      const rows = await fastify.db`
        SELECT id, account_type FROM public.users WHERE id = ${userId} LIMIT 1
      `;
      if (rows.length === 0) {
        return reply.status(404).send({ error: 'NOT_FOUND', message: 'User not found.' });
      }
      if (rows[0].account_type !== 'artist') {
        return reply.status(400).send({
          error: 'NOT_ARTIST',
          message: 'Account type must be "artist" to create an artist profile.',
        });
      }

      const existing = await fastify.db`
        SELECT id FROM public.artist_profiles WHERE user_id = ${userId} LIMIT 1
      `;
      if (existing.length > 0) {
        return reply.status(409).send({ error: 'PROFILE_EXISTS', message: 'Artist profile already exists.' });
      }

      const [profile] = await fastify.db`
        INSERT INTO public.artist_profiles (user_id) VALUES (${userId}) RETURNING *
      `;

      return reply.status(201).send({ data: profile });
    },
  );

  // POST /v1/artists/:username/inquiry
  fastify.post<{ Params: { username: string } }>(
    '/:username/inquiry',
    { preHandler: [fastify.requireAuth] },
    async (request, reply) => {
      const result = InquirySchema.safeParse(request.body);
      if (!result.success) {
        return reply.status(400).send({
          error: 'VALIDATION_ERROR',
          message: result.error.errors.map((e) => e.message).join('; '),
        });
      }

      const target = await getUserByUsername(fastify.db, request.params.username);
      if (!target || target.account_type !== 'artist') {
        return reply.status(404).send({ error: 'NOT_FOUND', message: 'Artist not found.' });
      }
      if (target.id === request.user!.id) {
        return reply.status(400).send({ error: 'INVALID_ACTION', message: 'Cannot send inquiry to yourself.' });
      }

      const [inquiry] = await fastify.db`
        INSERT INTO public.booking_inquiries (sender_id, artist_id, message, style, body_location, reference_url)
        VALUES (
          ${request.user!.id},
          ${target.id},
          ${result.data.message},
          ${result.data.style         ?? null},
          ${result.data.body_location ?? null},
          ${result.data.reference_url ?? null}
        )
        RETURNING id, created_at
      `;

      return reply.status(201).send({ data: inquiry });
    },
  );
};
