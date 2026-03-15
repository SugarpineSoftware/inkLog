import type postgres from 'postgres';

// postgres TransactionSql strips call signatures via Omit<Sql,...>; re-cast to Sql for typed queries
const sql = (tx: unknown): postgres.Sql => tx as postgres.Sql;

export interface TattooImage {
  id: string;
  storage_path: string;
  url: string;
  thumbnail_url: string | null;
  is_cover: boolean;
  sort_order: number;
}

export interface TattooRow {
  id: string;
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  title: string;
  description: string | null;
  style: string | null;
  color_type: string | null;
  body_location: string | null;
  artist_name: string | null;
  studio_name: string | null;
  tattoo_date: string | null;
  visibility: string;
  like_count: number;
  save_count: number;
  comment_count: number;
  created_at: string;
  updated_at: string;
  images: TattooImage[];
  tags: string[];
  is_liked: boolean;
  is_saved: boolean;
}

const imageAgg = (db: postgres.Sql) => db`
  COALESCE(
    JSON_AGG(
      JSON_BUILD_OBJECT(
        'id', ti.id,
        'storage_path', ti.storage_path,
        'url', ti.url,
        'thumbnail_url', ti.thumbnail_url,
        'is_cover', ti.is_cover,
        'sort_order', ti.sort_order
      ) ORDER BY ti.sort_order ASC
    ) FILTER (WHERE ti.id IS NOT NULL),
    '[]'
  ) AS images
`;

const tagAgg = (db: postgres.Sql) => db`
  COALESCE(
    ARRAY_AGG(DISTINCT tg.name) FILTER (WHERE tg.name IS NOT NULL),
    '{}'
  ) AS tags
`;

const viewerFields = (db: postgres.Sql, viewerUserId?: string) =>
  viewerUserId
    ? db`
        EXISTS(SELECT 1 FROM public.tattoo_likes  WHERE user_id = ${viewerUserId} AND tattoo_id = t.id) AS is_liked,
        EXISTS(SELECT 1 FROM public.saved_tattoos  WHERE user_id = ${viewerUserId} AND tattoo_id = t.id) AS is_saved
      `
    : db`false AS is_liked, false AS is_saved`;

const tattooJoins = (db: postgres.Sql) => db`
  LEFT JOIN public.tattoo_images ti ON ti.tattoo_id = t.id
  LEFT JOIN public.tattoo_tags   tt ON tt.tattoo_id = t.id
  LEFT JOIN public.tags          tg ON tg.id = tt.tag_id
`;

export async function createTattoo(
  db: postgres.Sql,
  data: {
    user_id: string;
    title: string;
    description?: string;
    style?: string;
    color_type?: string;
    body_location?: string;
    artist_name?: string;
    studio_name?: string;
    tattoo_date?: string;
    visibility?: string;
    tags?: string[];
  },
): Promise<TattooRow> {
  return db.begin(async (tx) => {
    const [tattoo] = await sql(tx)<TattooRow[]>`
      INSERT INTO public.tattoos (
        user_id, title, description, style, color_type,
        body_location, artist_name, studio_name, tattoo_date, visibility
      ) VALUES (
        ${data.user_id},
        ${data.title},
        ${data.description ?? null},
        ${data.style ?? null},
        ${data.color_type ?? null},
        ${data.body_location ?? null},
        ${data.artist_name ?? null},
        ${data.studio_name ?? null},
        ${data.tattoo_date ?? null},
        ${data.visibility ?? 'public'}
      )
      RETURNING *
    `;

    if (data.tags && data.tags.length > 0) {
      for (const tagName of data.tags) {
        const [tag] = await sql(tx)`
          INSERT INTO public.tags (name) VALUES (${tagName.toLowerCase()})
          ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
          RETURNING id
        `;
        await sql(tx)`
          INSERT INTO public.tattoo_tags (tattoo_id, tag_id)
          VALUES (${tattoo.id}, ${tag.id})
          ON CONFLICT DO NOTHING
        `;
      }
    }

    await sql(tx)`UPDATE public.users SET tattoo_count = tattoo_count + 1 WHERE id = ${data.user_id}`;

    tattoo.tags = data.tags ?? [];
    tattoo.images = [];
    tattoo.is_liked = false;
    tattoo.is_saved = false;
    return tattoo;
  });
}

export async function getTattooById(
  db: postgres.Sql,
  id: string,
  viewerUserId?: string,
): Promise<TattooRow | null> {
  const rows = await db<TattooRow[]>`
    SELECT
      t.id, t.user_id, u.username, u.display_name, u.avatar_url,
      t.title, t.description, t.style, t.color_type, t.body_location,
      t.artist_name, t.studio_name, t.tattoo_date, t.visibility,
      t.like_count, t.save_count, t.comment_count, t.created_at, t.updated_at,
      ${imageAgg(db)},
      ${tagAgg(db)},
      ${viewerFields(db, viewerUserId)}
    FROM public.tattoos t
    JOIN public.users u ON u.id = t.user_id
    ${tattooJoins(db)}
    WHERE t.id = ${id} AND t.deleted_at IS NULL
    GROUP BY t.id, u.id
    LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function updateTattoo(
  db: postgres.Sql,
  id: string,
  data: Partial<{
    title: string;
    description: string;
    style: string;
    color_type: string;
    body_location: string;
    artist_name: string;
    studio_name: string;
    tattoo_date: string;
    visibility: string;
    tags: string[];
  }>,
): Promise<TattooRow | null> {
  return db.begin(async (tx) => {
    const rows = await sql(tx)<TattooRow[]>`
      UPDATE public.tattoos SET
        title         = COALESCE(${data.title ?? null}, title),
        description   = COALESCE(${data.description ?? null}, description),
        style         = COALESCE(${data.style ?? null}, style),
        color_type    = COALESCE(${data.color_type ?? null}, color_type),
        body_location = COALESCE(${data.body_location ?? null}, body_location),
        artist_name   = COALESCE(${data.artist_name ?? null}, artist_name),
        studio_name   = COALESCE(${data.studio_name ?? null}, studio_name),
        tattoo_date   = COALESCE(${data.tattoo_date ?? null}, tattoo_date),
        visibility    = COALESCE(${data.visibility ?? null}, visibility),
        updated_at    = NOW()
      WHERE id = ${id} AND deleted_at IS NULL
      RETURNING *
    `;

    if (rows.length === 0) return null;
    const tattoo = rows[0];

    if (data.tags !== undefined) {
      await sql(tx)`DELETE FROM public.tattoo_tags WHERE tattoo_id = ${id}`;
      for (const tagName of data.tags) {
        const [tag] = await sql(tx)`
          INSERT INTO public.tags (name) VALUES (${tagName.toLowerCase()})
          ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
          RETURNING id
        `;
        await sql(tx)`
          INSERT INTO public.tattoo_tags (tattoo_id, tag_id) VALUES (${id}, ${tag.id})
          ON CONFLICT DO NOTHING
        `;
      }
    }

    tattoo.tags = data.tags ?? [];
    tattoo.images = [];
    tattoo.is_liked = false;
    tattoo.is_saved = false;
    return tattoo;
  });
}

export async function deleteTattoo(db: postgres.Sql, id: string): Promise<void> {
  await db.begin(async (tx) => {
    const rows = await sql(tx)<{ user_id: string }[]>`
      UPDATE public.tattoos SET deleted_at = NOW()
      WHERE id = ${id} AND deleted_at IS NULL
      RETURNING user_id
    `;
    if (rows.length > 0) {
      await sql(tx)`
        UPDATE public.users
        SET tattoo_count = GREATEST(tattoo_count - 1, 0)
        WHERE id = ${rows[0].user_id}
      `;
    }
  });
}

export async function getUserTattoos(
  db: postgres.Sql,
  userId: string,
  viewerUserId?: string,
  cursor?: string,
  limit = 20,
): Promise<TattooRow[]> {
  const cursorCond = cursor
    ? db`AND (t.created_at, t.id) < (SELECT created_at, id FROM public.tattoos WHERE id = ${cursor})`
    : db``;

  return db<TattooRow[]>`
    SELECT
      t.id, t.user_id, u.username, u.display_name, u.avatar_url,
      t.title, t.description, t.style, t.color_type, t.body_location,
      t.artist_name, t.studio_name, t.tattoo_date, t.visibility,
      t.like_count, t.save_count, t.comment_count, t.created_at, t.updated_at,
      ${imageAgg(db)},
      ${tagAgg(db)},
      ${viewerFields(db, viewerUserId)}
    FROM public.tattoos t
    JOIN public.users u ON u.id = t.user_id
    ${tattooJoins(db)}
    WHERE t.user_id = ${userId} AND t.deleted_at IS NULL
      ${cursorCond}
    GROUP BY t.id, u.id
    ORDER BY t.created_at DESC, t.id DESC
    LIMIT ${limit}
  `;
}

export async function addTattooImages(
  db: postgres.Sql,
  tattooId: string,
  images: { storage_path: string; url: string; thumbnail_url?: string; sort_order: number }[],
): Promise<TattooImage[]> {
  const inserted: TattooImage[] = [];
  for (const img of images) {
    const [row] = await db<TattooImage[]>`
      INSERT INTO public.tattoo_images (tattoo_id, storage_path, url, thumbnail_url, sort_order, is_cover)
      VALUES (${tattooId}, ${img.storage_path}, ${img.url}, ${img.thumbnail_url ?? null}, ${img.sort_order}, false)
      RETURNING id, storage_path, url, thumbnail_url, is_cover, sort_order
    `;
    inserted.push(row);
  }
  return inserted;
}

export async function deleteTattooImage(
  db: postgres.Sql,
  imageId: string,
  tattooId: string,
): Promise<{ storage_path: string } | null> {
  const rows = await db<{ storage_path: string }[]>`
    DELETE FROM public.tattoo_images
    WHERE id = ${imageId} AND tattoo_id = ${tattooId}
    RETURNING storage_path
  `;
  return rows[0] ?? null;
}

export async function setCoverImage(
  db: postgres.Sql,
  imageId: string,
  tattooId: string,
): Promise<void> {
  await db.begin(async (tx) => {
    await sql(tx)`UPDATE public.tattoo_images SET is_cover = false WHERE tattoo_id = ${tattooId}`;
    await sql(tx)`UPDATE public.tattoo_images SET is_cover = true  WHERE id = ${imageId} AND tattoo_id = ${tattooId}`;
  });
}

export async function likeTattoo(
  db: postgres.Sql,
  userId: string,
  tattooId: string,
): Promise<void> {
  await db.begin(async (tx) => {
    const result = await sql(tx)`
      INSERT INTO public.tattoo_likes (user_id, tattoo_id)
      VALUES (${userId}, ${tattooId})
      ON CONFLICT DO NOTHING
      RETURNING tattoo_id
    `;
    if (result.length > 0) {
      await sql(tx)`UPDATE public.tattoos SET like_count = like_count + 1 WHERE id = ${tattooId}`;
    }
  });
}

export async function unlikeTattoo(
  db: postgres.Sql,
  userId: string,
  tattooId: string,
): Promise<void> {
  await db.begin(async (tx) => {
    const result = await sql(tx)`
      DELETE FROM public.tattoo_likes WHERE user_id = ${userId} AND tattoo_id = ${tattooId}
      RETURNING tattoo_id
    `;
    if (result.length > 0) {
      await sql(tx)`UPDATE public.tattoos SET like_count = GREATEST(like_count - 1, 0) WHERE id = ${tattooId}`;
    }
  });
}

export async function saveTattoo(
  db: postgres.Sql,
  userId: string,
  tattooId: string,
  collectionId?: string,
): Promise<void> {
  await db.begin(async (tx) => {
    const result = await sql(tx)`
      INSERT INTO public.saved_tattoos (user_id, tattoo_id, collection_id)
      VALUES (${userId}, ${tattooId}, ${collectionId ?? null})
      ON CONFLICT (user_id, tattoo_id) DO UPDATE SET collection_id = EXCLUDED.collection_id
      RETURNING tattoo_id
    `;
    // Only increment if this was a new save (not a collection reassignment)
    if (result.count === 1) {
      await sql(tx)`UPDATE public.tattoos SET save_count = save_count + 1 WHERE id = ${tattooId}`;
    }
  });
}

export async function unsaveTattoo(
  db: postgres.Sql,
  userId: string,
  tattooId: string,
): Promise<void> {
  await db.begin(async (tx) => {
    const result = await sql(tx)`
      DELETE FROM public.saved_tattoos WHERE user_id = ${userId} AND tattoo_id = ${tattooId}
      RETURNING tattoo_id
    `;
    if (result.length > 0) {
      await sql(tx)`UPDATE public.tattoos SET save_count = GREATEST(save_count - 1, 0) WHERE id = ${tattooId}`;
    }
  });
}
