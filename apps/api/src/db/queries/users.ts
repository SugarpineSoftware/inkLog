import type postgres from 'postgres';

const sql = (tx: unknown): postgres.Sql => tx as postgres.Sql;

export interface UserRow {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  website_url: string | null;
  location: string | null;
  account_type: string;
  follower_count: number;
  following_count: number;
  tattoo_count: number;
  created_at: string;
}

export interface FollowRow {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  follower_count: number;
  created_at: string;
}

export async function getUserByUsername(
  db: postgres.Sql,
  username: string,
): Promise<UserRow | null> {
  const rows = await db<UserRow[]>`
    SELECT
      u.id, u.username, u.display_name, u.bio, u.avatar_url,
      u.website_url, u.location, u.account_type,
      u.follower_count, u.following_count, u.tattoo_count, u.created_at
    FROM public.users u
    WHERE u.username = ${username}
      AND u.deleted_at IS NULL
    LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function getUserById(
  db: postgres.Sql,
  id: string,
): Promise<UserRow | null> {
  const rows = await db<UserRow[]>`
    SELECT
      u.id, u.username, u.display_name, u.bio, u.avatar_url,
      u.website_url, u.location, u.account_type,
      u.follower_count, u.following_count, u.tattoo_count, u.created_at
    FROM public.users u
    WHERE u.id = ${id}
      AND u.deleted_at IS NULL
    LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function updateUser(
  db: postgres.Sql,
  id: string,
  data: Partial<{
    display_name: string;
    bio: string;
    website_url: string | null;
    location: string | null;
    avatar_url: string;
  }>,
): Promise<UserRow | null> {
  const rows = await db<UserRow[]>`
    UPDATE public.users SET
      display_name = COALESCE(${data.display_name ?? null}, display_name),
      bio          = COALESCE(${data.bio ?? null}, bio),
      website_url  = COALESCE(${data.website_url ?? null}, website_url),
      location     = COALESCE(${data.location ?? null}, location),
      avatar_url   = COALESCE(${data.avatar_url ?? null}, avatar_url),
      updated_at   = NOW()
    WHERE id = ${id} AND deleted_at IS NULL
    RETURNING
      id, username, display_name, bio, avatar_url, website_url,
      location, account_type, follower_count, following_count, tattoo_count, created_at
  `;
  return rows[0] ?? null;
}

export async function getFollowers(
  db: postgres.Sql,
  userId: string,
  cursor?: string,
  limit = 20,
): Promise<FollowRow[]> {
  if (cursor) {
    return db<FollowRow[]>`
      SELECT u.id, u.username, u.display_name, u.avatar_url, u.follower_count, f.created_at
      FROM public.follows f
      JOIN public.users u ON u.id = f.follower_id
      WHERE f.following_id = ${userId}
        AND u.deleted_at IS NULL
        AND f.created_at < (
          SELECT created_at FROM public.follows
          WHERE follower_id = ${cursor} AND following_id = ${userId}
        )
      ORDER BY f.created_at DESC
      LIMIT ${limit}
    `;
  }
  return db<FollowRow[]>`
    SELECT u.id, u.username, u.display_name, u.avatar_url, u.follower_count, f.created_at
    FROM public.follows f
    JOIN public.users u ON u.id = f.follower_id
    WHERE f.following_id = ${userId}
      AND u.deleted_at IS NULL
    ORDER BY f.created_at DESC
    LIMIT ${limit}
  `;
}

export async function getFollowing(
  db: postgres.Sql,
  userId: string,
  cursor?: string,
  limit = 20,
): Promise<FollowRow[]> {
  if (cursor) {
    return db<FollowRow[]>`
      SELECT u.id, u.username, u.display_name, u.avatar_url, u.follower_count, f.created_at
      FROM public.follows f
      JOIN public.users u ON u.id = f.following_id
      WHERE f.follower_id = ${userId}
        AND u.deleted_at IS NULL
        AND f.created_at < (
          SELECT created_at FROM public.follows
          WHERE follower_id = ${userId} AND following_id = ${cursor}
        )
      ORDER BY f.created_at DESC
      LIMIT ${limit}
    `;
  }
  return db<FollowRow[]>`
    SELECT u.id, u.username, u.display_name, u.avatar_url, u.follower_count, f.created_at
    FROM public.follows f
    JOIN public.users u ON u.id = f.following_id
    WHERE f.follower_id = ${userId}
      AND u.deleted_at IS NULL
    ORDER BY f.created_at DESC
    LIMIT ${limit}
  `;
}

export async function followUser(
  db: postgres.Sql,
  followerId: string,
  followingId: string,
): Promise<void> {
  await db.begin(async (tx) => {
    await sql(tx)`
      INSERT INTO public.follows (follower_id, following_id)
      VALUES (${followerId}, ${followingId})
      ON CONFLICT DO NOTHING
    `;
    await sql(tx)`UPDATE public.users SET follower_count  = follower_count  + 1 WHERE id = ${followingId}`;
    await sql(tx)`UPDATE public.users SET following_count = following_count + 1 WHERE id = ${followerId}`;
  });
}

export async function unfollowUser(
  db: postgres.Sql,
  followerId: string,
  followingId: string,
): Promise<void> {
  await db.begin(async (tx) => {
    const result = await sql(tx)`
      DELETE FROM public.follows
      WHERE follower_id = ${followerId} AND following_id = ${followingId}
      RETURNING id
    `;
    if (result.length > 0) {
      await sql(tx)`UPDATE public.users SET follower_count  = GREATEST(follower_count  - 1, 0) WHERE id = ${followingId}`;
      await sql(tx)`UPDATE public.users SET following_count = GREATEST(following_count - 1, 0) WHERE id = ${followerId}`;
    }
  });
}

export async function isFollowing(
  db: postgres.Sql,
  followerId: string,
  followingId: string,
): Promise<boolean> {
  const rows = await db`
    SELECT 1 FROM public.follows
    WHERE follower_id = ${followerId} AND following_id = ${followingId}
    LIMIT 1
  `;
  return rows.length > 0;
}
