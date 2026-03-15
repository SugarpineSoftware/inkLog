import type postgres from 'postgres';

export interface NotificationRow {
  id: string;
  user_id: string;
  type: string;
  actor_id: string | null;
  actor_username: string | null;
  actor_avatar_url: string | null;
  reference_id: string | null;
  reference_type: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
}

export async function createNotification(
  db: postgres.Sql,
  data: {
    user_id: string;
    type: string;
    actor_id?: string;
    reference_id?: string;
    reference_type?: string;
    message: string;
  },
): Promise<NotificationRow> {
  const [row] = await db<NotificationRow[]>`
    INSERT INTO public.notifications (user_id, type, actor_id, reference_id, reference_type, message)
    VALUES (
      ${data.user_id},
      ${data.type},
      ${data.actor_id ?? null},
      ${data.reference_id ?? null},
      ${data.reference_type ?? null},
      ${data.message}
    )
    RETURNING id, user_id, type, actor_id, reference_id, reference_type, message, is_read, created_at
  `;
  return row;
}

export async function getNotifications(
  db: postgres.Sql,
  userId: string,
  cursor?: string,
  limit = 20,
): Promise<NotificationRow[]> {
  const cursorCond = cursor
    ? db`AND (n.created_at, n.id) < (SELECT created_at, id FROM public.notifications WHERE id = ${cursor})`
    : db``;

  return db<NotificationRow[]>`
    SELECT
      n.id, n.user_id, n.type, n.actor_id,
      u.username AS actor_username,
      u.avatar_url AS actor_avatar_url,
      n.reference_id, n.reference_type,
      n.message, n.is_read, n.created_at
    FROM public.notifications n
    LEFT JOIN public.users u ON u.id = n.actor_id
    WHERE n.user_id = ${userId}
      ${cursorCond}
    ORDER BY n.created_at DESC, n.id DESC
    LIMIT ${limit}
  `;
}

export async function markAllRead(db: postgres.Sql, userId: string): Promise<void> {
  await db`
    UPDATE public.notifications SET is_read = true
    WHERE user_id = ${userId} AND is_read = false
  `;
}

export async function markOneRead(
  db: postgres.Sql,
  id: string,
  userId: string,
): Promise<NotificationRow | null> {
  const rows = await db<NotificationRow[]>`
    UPDATE public.notifications SET is_read = true
    WHERE id = ${id} AND user_id = ${userId}
    RETURNING id, user_id, type, actor_id, reference_id, reference_type, message, is_read, created_at
  `;
  return rows[0] ?? null;
}
