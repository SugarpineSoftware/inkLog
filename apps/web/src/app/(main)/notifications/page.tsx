'use client';
import { useEffect, useState } from 'react';
import type { Notification } from '@inklog/types';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { getApiClient } from '@/lib/api';
import { timeAgo, cn } from '@/lib/utils';

const notifText: Record<string, string> = {
  follow: 'started following you',
  like: 'liked your tattoo',
  comment: 'commented on your tattoo',
  comment_like: 'liked your comment',
  mention: 'mentioned you',
  artist_tag: 'tagged you as the artist',
};

export default function NotificationsPage() {
  const { getToken } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  async function load() {
    try {
      const api = getApiClient(getToken);
      const { data } = await api.notifications.list();
      setNotifications(data);
    } finally {
      setIsLoading(false);
    }
  }

  async function markAllRead() {
    const api = getApiClient(getToken);
    await api.notifications.readAll();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }

  useEffect(() => { load(); }, []);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-white">Notifications</h1>
        {notifications.some((n) => !n.is_read) && (
          <Button variant="ghost" size="sm" onClick={markAllRead}>
            Mark all read
          </Button>
        )}
      </div>

      {isLoading && (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 p-4 bg-surface rounded-xl animate-pulse">
              <div className="h-10 w-10 rounded-full bg-surface-2 flex-shrink-0" />
              <div className="flex-1">
                <div className="h-3 bg-surface-2 rounded w-3/4 mb-2" />
                <div className="h-2 bg-surface-2 rounded w-1/4" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!isLoading && notifications.length === 0 && (
        <div className="text-center py-20">
          <div className="text-5xl mb-4">🔔</div>
          <p className="text-muted">No notifications yet</p>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {notifications.map((notif) => (
          <div
            key={notif.id}
            className={cn(
              'flex items-center gap-3 p-4 rounded-xl transition-colors',
              notif.is_read ? 'bg-surface' : 'bg-surface border-l-2 border-accent'
            )}
          >
            <Avatar avatarUrl={notif.actor.avatar_url} username={notif.actor.username} size="sm" />
            <div className="flex-1 min-w-0">
              <p className="text-sm text-white">
                <span className="font-semibold">@{notif.actor.username}</span>{' '}
                {notifText[notif.type] ?? notif.type}
              </p>
              <p className="text-xs text-muted mt-0.5">{timeAgo(notif.created_at)}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
