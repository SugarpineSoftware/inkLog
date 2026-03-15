'use client';
import Image from 'next/image';
import Link from 'next/link';
import { Heart, Bookmark, MapPin } from 'lucide-react';
import type { TattooWithUser } from '@inklog/types';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatCount, formatBodyLocation, formatStyle } from '@/lib/utils';

interface TattooCardProps {
  tattoo: TattooWithUser;
  onLike?: () => void;
  onSave?: () => void;
  isLiked?: boolean;
  isSaved?: boolean;
}

export function TattooCard({ tattoo, onLike, onSave, isLiked, isSaved }: TattooCardProps) {
  return (
    <div className="masonry-item group">
      <Link href={`/tattoos/${tattoo.id}`} className="block">
        <div className="relative overflow-hidden rounded-xl bg-surface">
          <Image
            src={tattoo.cover_image_url}
            alt={tattoo.title ?? `Tattoo by ${tattoo.artist_name ?? 'unknown artist'}`}
            width={400}
            height={500}
            className="w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          {/* Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

          {/* Bottom info overlay */}
          <div className="absolute bottom-0 left-0 right-0 p-3 translate-y-full group-hover:translate-y-0 transition-transform duration-200">
            <div className="flex items-center gap-2 mb-1">
              <Avatar
                avatarUrl={tattoo.user.avatar_url}
                username={tattoo.user.username}
                size="xs"
                isVerified={tattoo.user.is_verified}
              />
              <span className="text-xs text-white font-medium">@{tattoo.user.username}</span>
            </div>
            {tattoo.artist_name && (
              <p className="text-xs text-muted">by {tattoo.artist_name}</p>
            )}
          </div>

          {/* Style badge top-left */}
          <div className="absolute top-2 left-2">
            <Badge>{formatStyle(tattoo.style)}</Badge>
          </div>

          {/* Action buttons top-right */}
          <div className="absolute top-2 right-2 flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={(e) => { e.preventDefault(); onLike?.(); }}
              className={cn(
                'p-1.5 rounded-full backdrop-blur-sm transition-colors',
                isLiked ? 'bg-red-500/80 text-white' : 'bg-black/50 text-white hover:bg-black/70'
              )}
            >
              <Heart className={cn('h-4 w-4', isLiked && 'fill-current')} />
            </button>
            <button
              onClick={(e) => { e.preventDefault(); onSave?.(); }}
              className={cn(
                'p-1.5 rounded-full backdrop-blur-sm transition-colors',
                isSaved ? 'bg-accent/80 text-black' : 'bg-black/50 text-white hover:bg-black/70'
              )}
            >
              <Bookmark className={cn('h-4 w-4', isSaved && 'fill-current')} />
            </button>
          </div>
        </div>
      </Link>

      {/* Stats row */}
      <div className="flex items-center justify-between px-1 pt-1.5 pb-1">
        <div className="flex items-center gap-3 text-xs text-muted">
          <span className="flex items-center gap-1">
            <Heart className="h-3 w-3" />
            {formatCount(tattoo.like_count)}
          </span>
          <span className="flex items-center gap-1">
            <MapPin className="h-3 w-3" />
            {formatBodyLocation(tattoo.body_location)}
          </span>
        </div>
        {!tattoo.is_finished && (
          <span className="text-xs text-accent font-medium">WIP</span>
        )}
      </div>
    </div>
  );
}

export function TattooCardSkeleton() {
  return (
    <div className="masonry-item">
      <Skeleton className="w-full rounded-xl" style={{ aspectRatio: '3/4' }} />
      <div className="flex items-center gap-2 px-1 pt-1.5">
        <Skeleton className="h-3 w-12" />
        <Skeleton className="h-3 w-16" />
      </div>
    </div>
  );
}
