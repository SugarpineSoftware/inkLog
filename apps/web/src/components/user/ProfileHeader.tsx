import Link from 'next/link';
import { MapPin, Link as LinkIcon, CheckCircle } from 'lucide-react';
import type { User, ArtistProfile } from '@inklog/types';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FollowButton } from './FollowButton';
import { formatCount } from '@/lib/utils';

interface ProfileHeaderProps {
  user: User & { artist_profile?: ArtistProfile | null; is_following?: boolean };
  isOwn: boolean;
  onFollow?: () => Promise<void>;
  onUnfollow?: () => Promise<void>;
}

const accountTypeLabel: Record<string, string> = {
  collector: 'Collector',
  artist: 'Artist',
  both: 'Artist & Collector',
};

export function ProfileHeader({ user, isOwn, onFollow, onUnfollow }: ProfileHeaderProps) {
  return (
    <div className="px-4 pt-6 pb-4 border-b border-border">
      <div className="flex items-start justify-between gap-4">
        <Avatar
          avatarUrl={user.avatar_url}
          username={user.username}
          size="xl"
          isVerified={user.is_verified}
        />

        <div className="flex gap-2 mt-2">
          {isOwn ? (
            <Link href="/settings/profile">
              <Button variant="outline" size="sm">Edit Profile</Button>
            </Link>
          ) : onFollow && onUnfollow ? (
            <FollowButton
              isFollowing={user.is_following ?? false}
              onFollow={onFollow}
              onUnfollow={onUnfollow}
            />
          ) : null}
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="text-xl font-bold text-white">
            {user.display_name ?? user.username}
          </h1>
          {user.is_verified && (
            <CheckCircle className="h-5 w-5 text-accent fill-accent/20" />
          )}
          <Badge variant="secondary">{accountTypeLabel[user.account_type]}</Badge>
        </div>
        <p className="text-muted text-sm mt-0.5">@{user.username}</p>

        {user.bio && (
          <p className="text-white text-sm mt-3 leading-relaxed">{user.bio}</p>
        )}

        <div className="flex items-center gap-3 mt-2 text-sm text-muted flex-wrap">
          {user.location && (
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {user.location}
            </span>
          )}
          {user.website_url && (
            <a
              href={user.website_url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-accent hover:underline"
            >
              <LinkIcon className="h-3.5 w-3.5" />
              {user.website_url.replace(/^https?:\/\//, '')}
            </a>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="flex gap-6 mt-4 text-sm">
        <div className="text-center">
          <p className="font-bold text-white text-lg">{formatCount(user.tattoo_count)}</p>
          <p className="text-muted text-xs">Tattoos</p>
        </div>
        <button className="text-center hover:opacity-80 transition-opacity">
          <p className="font-bold text-white text-lg">{formatCount(user.follower_count)}</p>
          <p className="text-muted text-xs">Followers</p>
        </button>
        <button className="text-center hover:opacity-80 transition-opacity">
          <p className="font-bold text-white text-lg">{formatCount(user.following_count)}</p>
          <p className="text-muted text-xs">Following</p>
        </button>
      </div>
    </div>
  );
}
