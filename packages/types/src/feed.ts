import { TattooWithUser } from './tattoo';

export interface FeedPage {
  items: TattooWithUser[];
  next_cursor: string | null;
  has_more: boolean;
}

export interface SearchResult {
  type: 'tattoo' | 'artist' | 'user';
  id: string;
  score: number;
  data: Record<string, unknown>;
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  query: string;
  processing_time_ms: number;
}

export type NotificationType = 'follow' | 'like' | 'comment' | 'comment_like' | 'mention' | 'artist_tag';

export interface Notification {
  id: string;
  recipient_id: string;
  actor_id: string;
  actor: {
    id: string;
    username: string;
    display_name: string | null;
    avatar_url: string | null;
  };
  type: NotificationType;
  tattoo_id: string | null;
  comment_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface SaveCollection {
  id: string;
  user_id: string;
  name: string;
  is_private: boolean;
  cover_url: string | null;
  tattoo_count: number;
  created_at: string;
  updated_at: string;
}

export interface Inquiry {
  id: string;
  artist_user_id: string;
  sender_user_id: string;
  message: string;
  reference_tattoo_ids: string[];
  status: 'pending' | 'read' | 'replied' | 'closed';
  created_at: string;
  updated_at: string;
}
