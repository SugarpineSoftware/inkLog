import type postgres from 'postgres';
import type { TattooRow } from './tattoos.js';

// postgres TransactionSql strips call signatures via Omit<Sql,...>; re-cast to Sql for typed queries
const sql = (tx: unknown): postgres.Sql => tx as postgres.Sql;

export interface CommentRow {
  id: string;
  tattoo_id: string;
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  content: string;
  like_count: number;
  created_at: string;
}

// Shared SELECT fragment used by all feed queries
function feedSelect(db: postgres.Sql, viewerUserId?: string) {
  return db`
    t.id, t.user_id, u.username, u.display_name, u.avatar_url,
    t.title, t.description, t.style, t.color_type, t.body_location,
    t.artist_name, t.visibility, t.like_count, t.save_count, t.comment_count,
    t.created_at, t.updated_at,
    COALESCE(
      JSON_AGG(
        JSON_BUILD_OBJECT(
          'id', ti.id, 'url', ti.url,
          'thumbnail_url', ti.thumbnail_url,
          'is_cover', ti.is_cover,
          'sort_order', ti.sort_order
        ) ORDER BY ti.sort_order ASC
      ) FILTER (WHERE ti.id IS NOT NULL),
      '[]'
    ) AS images,
    COALESCE(
      ARRAY_AGG(DISTINCT tg.name) FILTER (WHERE tg.name IS NOT NULL),
      '{}'
    ) AS tags,
    ${
      viewerUserId
        ? db`
          EXISTS(SELECT 1 FROM public.tattoo_likes WHERE user_id = ${viewerUserId} AND tattoo_id = t.id) AS is_liked,
          EXISTS(SELECT 1 FROM public.saved_tattoos WHERE user_id = ${viewerUserId} AND tattoo_id = t.id) AS is_saved
        `
        : db`false AS is_liked, false AS is_saved`
    }
  `;
}

function feedJoins(db: postgres.Sql) {
  return db`
    LEFT JOIN public.tattoo_images ti ON ti.tattoo_id = t.id
    LEFT JOIN public.tattoo_tags   tt ON tt.tattoo_id = t.id
    LEFT JOIN public.tags          tg ON tg.id = tt.tag_id
  `;
}

export async function getFollowingFeed(
  db: postgres.Sql,
  userId: string,
  cursor?: string,
  limit = 20,
): Promise<TattooRow[]> {
  const cursorCond = cursor
    ? db`AND (t.created_at, t.id) < (SELECT created_at, id FROM public.tattoos WHERE id = ${cursor})`
    : db``;

  return db<TattooRow[]>`
    SELECT ${feedSelect(db, userId)}
    FROM public.tattoos t
    JOIN public.users   u ON u.id = t.user_id
    JOIN public.follows f ON f.following_id = t.user_id AND f.follower_id = ${userId}
    ${feedJoins(db)}
    WHERE t.deleted_at IS NULL AND t.visibility = 'public'
      ${cursorCond}
    GROUP BY t.id, u.id
    ORDER BY t.created_at DESC, t.id DESC
    LIMIT ${limit}
  `;
}

export async function getExploreFeed(
  db: postgres.Sql,
  filters: { style?: string; color_type?: string; body_location?: string },
  cursor?: string,
  limit = 20,
): Promise<TattooRow[]> {
  const styleCond    = filters.style         ? db`AND t.style         = ${filters.style}`         : db``;
  const colorCond    = filters.color_type    ? db`AND t.color_type    = ${filters.color_type}`    : db``;
  const locationCond = filters.body_location ? db`AND t.body_location = ${filters.body_location}` : db``;
  const cursorCond   = cursor
    ? db`AND (t.created_at, t.id) < (SELECT created_at, id FROM public.tattoos WHERE id = ${cursor})`
    : db``;

  return db<TattooRow[]>`
    SELECT ${feedSelect(db)}
    FROM public.tattoos t
    JOIN public.users u ON u.id = t.user_id
    ${feedJoins(db)}
    WHERE t.deleted_at IS NULL AND t.visibility = 'public'
      ${styleCond} ${colorCond} ${locationCond} ${cursorCond}
    GROUP BY t.id, u.id
    ORDER BY t.created_at DESC, t.id DESC
    LIMIT ${limit}
  `;
}

export async function getTrendingFeed(db: postgres.Sql, limit = 20): Promise<TattooRow[]> {
  return db<TattooRow[]>`
    SELECT ${feedSelect(db)}
    FROM public.tattoos t
    JOIN public.users u ON u.id = t.user_id
    ${feedJoins(db)}
    WHERE t.deleted_at IS NULL
      AND t.visibility = 'public'
      AND t.created_at >= NOW() - INTERVAL '7 days'
    GROUP BY t.id, u.id
    ORDER BY (t.like_count * 2 + t.save_count) DESC, t.created_at DESC
    LIMIT ${limit}
  `;
}

export async function getComments(
  db: postgres.Sql,
  tattooId: string,
  cursor?: string,
  limit = 20,
): Promise<CommentRow[]> {
  const cursorCond = cursor
    ? db`AND (c.created_at, c.id) < (SELECT created_at, id FROM public.comments WHERE id = ${cursor})`
    : db``;

  return db<CommentRow[]>`
    SELECT
      c.id, c.tattoo_id, c.user_id,
      u.username, u.display_name, u.avatar_url,
      c.content, c.like_count, c.created_at
    FROM public.comments c
    JOIN public.users u ON u.id = c.user_id
    WHERE c.tattoo_id = ${tattooId} AND c.deleted_at IS NULL
      ${cursorCond}
    ORDER BY c.created_at DESC, c.id DESC
    LIMIT ${limit}
  `;
}

export async function createComment(
  db: postgres.Sql,
  data: { tattoo_id: string; user_id: string; content: string },
): Promise<CommentRow> {
  return db.begin(async (tx) => {
    const [comment] = await sql(tx)<CommentRow[]>`
      INSERT INTO public.comments (tattoo_id, user_id, content)
      VALUES (${data.tattoo_id}, ${data.user_id}, ${data.content})
      RETURNING id, tattoo_id, user_id, content, like_count, created_at
    `;
    await sql(tx)`
      UPDATE public.tattoos SET comment_count = comment_count + 1 WHERE id = ${data.tattoo_id}
    `;
    const [user] = await sql(tx)<{ username: string; display_name: string | null; avatar_url: string | null }[]>`
      SELECT username, display_name, avatar_url FROM public.users WHERE id = ${data.user_id}
    `;
    return { ...comment, ...user };
  });
}

export async function deleteComment(
  db: postgres.Sql,
  id: string,
  userId: string,
): Promise<{ tattoo_id: string } | null> {
  return db.begin(async (tx) => {
    const rows = await sql(tx)<{ tattoo_id: string }[]>`
      UPDATE public.comments SET deleted_at = NOW()
      WHERE id = ${id} AND user_id = ${userId} AND deleted_at IS NULL
      RETURNING tattoo_id
    `;
    if (rows.length > 0) {
      await sql(tx)`
        UPDATE public.tattoos SET comment_count = GREATEST(comment_count - 1, 0)
        WHERE id = ${rows[0].tattoo_id}
      `;
      return rows[0];
    }
    return null;
  });
}

export async function deleteCommentAsOwner(
  db: postgres.Sql,
  id: string,
  tattooId: string,
): Promise<boolean> {
  return db.begin(async (tx) => {
    const rows = await sql(tx)`
      UPDATE public.comments SET deleted_at = NOW()
      WHERE id = ${id} AND tattoo_id = ${tattooId} AND deleted_at IS NULL
      RETURNING id
    `;
    if (rows.length > 0) {
      await sql(tx)`
        UPDATE public.tattoos SET comment_count = GREATEST(comment_count - 1, 0)
        WHERE id = ${tattooId}
      `;
      return true;
    }
    return false;
  });
}

export async function likeComment(
  db: postgres.Sql,
  userId: string,
  commentId: string,
): Promise<void> {
  await db.begin(async (tx) => {
    const result = await sql(tx)`
      INSERT INTO public.comment_likes (user_id, comment_id)
      VALUES (${userId}, ${commentId})
      ON CONFLICT DO NOTHING
      RETURNING comment_id
    `;
    if (result.length > 0) {
      await sql(tx)`UPDATE public.comments SET like_count = like_count + 1 WHERE id = ${commentId}`;
    }
  });
}

export async function unlikeComment(
  db: postgres.Sql,
  userId: string,
  commentId: string,
): Promise<void> {
  await db.begin(async (tx) => {
    const result = await sql(tx)`
      DELETE FROM public.comment_likes WHERE user_id = ${userId} AND comment_id = ${commentId}
      RETURNING comment_id
    `;
    if (result.length > 0) {
      await sql(tx)`UPDATE public.comments SET like_count = GREATEST(like_count - 1, 0) WHERE id = ${commentId}`;
    }
  });
}
