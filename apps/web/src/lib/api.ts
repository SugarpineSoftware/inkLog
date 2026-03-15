import type {
  User, ArtistProfile, ArtistWithProfile, UserSummary,
  Tattoo, TattooWithUser, Comment,
  FeedPage, SearchResponse, SaveCollection, Notification,
  PresignedUploadResponse, CreateTattooRequest, UpdateTattooRequest,
} from '@inklog/types';

const BASE = `${process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'}/v1`;

async function request<T>(
  path: string,
  getToken: () => Promise<string | null>,
  options: RequestInit = {}
): Promise<T> {
  const token = await getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(err.message ?? `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export function getApiClient(getToken: () => Promise<string | null>) {
  const r = <T>(path: string, options?: RequestInit) => request<T>(path, getToken, options);
  const body = (data: unknown) => ({ body: JSON.stringify(data) });

  return {
    auth: {
      register: (data: { username: string; account_type: string }) =>
        r<{ data: User }>('/auth/register', { method: 'POST', ...body(data) }),
      me: () => r<{ data: User }>('/auth/me'),
      updateMe: (data: Partial<User>) =>
        r<{ data: User }>('/auth/me', { method: 'PATCH', ...body(data) }),
    },

    users: {
      getProfile: (username: string) =>
        r<{ data: User & { artist_profile: ArtistProfile | null; is_following: boolean } }>(`/users/${username}`),
      getTattoos: (username: string, cursor?: string) =>
        r<{ data: TattooWithUser[] }>(`/users/${username}/tattoos${cursor ? `?cursor=${cursor}` : ''}`),
      getFollowers: (username: string) =>
        r<{ data: UserSummary[] }>(`/users/${username}/followers`),
      getFollowing: (username: string) =>
        r<{ data: UserSummary[] }>(`/users/${username}/following`),
      follow: (username: string) =>
        r<void>(`/users/${username}/follow`, { method: 'POST' }),
      unfollow: (username: string) =>
        r<void>(`/users/${username}/follow`, { method: 'DELETE' }),
    },

    tattoos: {
      getExplore: (params?: Record<string, string>) => {
        const qs = params ? '?' + new URLSearchParams(params).toString() : '';
        return r<{ data: FeedPage }>(`/tattoos${qs}`);
      },
      create: (data: CreateTattooRequest) =>
        r<{ data: Tattoo }>('/tattoos', { method: 'POST', ...body(data) }),
      getById: (id: string) =>
        r<{ data: TattooWithUser }>(`/tattoos/${id}`),
      update: (id: string, data: UpdateTattooRequest) =>
        r<{ data: Tattoo }>(`/tattoos/${id}`, { method: 'PATCH', ...body(data) }),
      delete: (id: string) =>
        r<void>(`/tattoos/${id}`, { method: 'DELETE' }),
      like: (id: string) =>
        r<void>(`/tattoos/${id}/like`, { method: 'POST' }),
      unlike: (id: string) =>
        r<void>(`/tattoos/${id}/like`, { method: 'DELETE' }),
      save: (id: string, collectionId?: string) =>
        r<void>(`/tattoos/${id}/save`, { method: 'POST', ...body({ collection_id: collectionId }) }),
      unsave: (id: string) =>
        r<void>(`/tattoos/${id}/save`, { method: 'DELETE' }),
      getComments: (id: string, cursor?: string) =>
        r<{ data: Comment[] }>(`/tattoos/${id}/comments${cursor ? `?cursor=${cursor}` : ''}`),
      addComment: (id: string, data: { body: string; parent_id?: string }) =>
        r<{ data: Comment }>(`/tattoos/${id}/comments`, { method: 'POST', ...body(data) }),
      deleteComment: (id: string, commentId: string) =>
        r<void>(`/tattoos/${id}/comments/${commentId}`, { method: 'DELETE' }),
      likeComment: (id: string, commentId: string) =>
        r<void>(`/tattoos/${id}/comments/${commentId}/like`, { method: 'POST' }),
      unlikeComment: (id: string, commentId: string) =>
        r<void>(`/tattoos/${id}/comments/${commentId}/like`, { method: 'DELETE' }),
    },

    feed: {
      getHome: (cursor?: string) =>
        r<{ data: FeedPage }>(`/feed${cursor ? `?cursor=${cursor}` : ''}`),
      getExplore: (params?: Record<string, string>) => {
        const qs = params ? '?' + new URLSearchParams(params).toString() : '';
        return r<{ data: FeedPage }>(`/feed/explore${qs}`);
      },
      getTrending: () =>
        r<{ data: { items: TattooWithUser[] } }>('/feed/trending'),
    },

    search: {
      search: (q: string, params?: Record<string, string>) => {
        const qs = new URLSearchParams({ q, ...params }).toString();
        return r<{ data: SearchResponse }>(`/search?${qs}`);
      },
    },

    collections: {
      list: () => r<{ data: SaveCollection[] }>('/me/collections'),
      create: (data: { name: string; is_private?: boolean }) =>
        r<{ data: SaveCollection }>('/me/collections', { method: 'POST', ...body(data) }),
      update: (id: string, data: { name?: string; is_private?: boolean }) =>
        r<{ data: SaveCollection }>(`/me/collections/${id}`, { method: 'PATCH', ...body(data) }),
      delete: (id: string) =>
        r<void>(`/me/collections/${id}`, { method: 'DELETE' }),
      getTattoos: (id: string) =>
        r<{ data: TattooWithUser[] }>(`/me/collections/${id}/tattoos`),
    },

    notifications: {
      list: (cursor?: string) =>
        r<{ data: Notification[] }>(`/notifications${cursor ? `?cursor=${cursor}` : ''}`),
      readAll: () => r<void>('/notifications/read-all', { method: 'POST' }),
      read: (id: string) => r<void>(`/notifications/${id}/read`, { method: 'PATCH' }),
    },

    uploads: {
      presign: (data: { bucket: string; filename: string; contentType: string }) =>
        r<{ data: PresignedUploadResponse }>('/uploads/presign', { method: 'POST', ...body(data) }),
    },

    artists: {
      list: (params?: Record<string, string>) => {
        const qs = params ? '?' + new URLSearchParams(params).toString() : '';
        return r<{ data: ArtistWithProfile[] }>(`/artists${qs}`);
      },
      getProfile: (username: string) =>
        r<{ data: ArtistWithProfile }>(`/artists/${username}`),
      createProfile: (data: Record<string, unknown>) =>
        r<{ data: ArtistProfile }>('/artists/me/create-profile', { method: 'POST', ...body(data) }),
      updateProfile: (username: string, data: Record<string, unknown>) =>
        r<{ data: ArtistProfile }>(`/artists/${username}/profile`, { method: 'PATCH', ...body(data) }),
      sendInquiry: (username: string, data: { message: string; reference_tattoo_ids?: string[] }) =>
        r<void>(`/artists/${username}/inquiry`, { method: 'POST', ...body(data) }),
    },
  };
}
