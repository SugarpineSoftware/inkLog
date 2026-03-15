export type AccountType = 'collector' | 'artist' | 'both';

export interface User {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  website_url: string | null;
  location: string | null;
  account_type: AccountType;
  is_verified: boolean;
  is_private: boolean;
  follower_count: number;
  following_count: number;
  tattoo_count: number;
  created_at: string;
  updated_at: string;
}

export interface ArtistProfile {
  id: string;
  user_id: string;
  studio_name: string | null;
  studio_address: string | null;
  studio_city: string | null;
  studio_country: string | null;
  years_experience: number | null;
  booking_url: string | null;
  instagram_handle: string | null;
  hourly_rate: number | null;
  accepts_walk_ins: boolean;
  styles: string[];
  specializations: string[];
  is_taking_clients: boolean;
  created_at: string;
  updated_at: string;
}

export interface ArtistWithProfile extends User {
  artist_profile: ArtistProfile;
}

export interface FollowStatus {
  is_following: boolean;
  follower_count: number;
}

export interface UserSummary {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  is_verified: boolean;
  account_type: AccountType;
}
