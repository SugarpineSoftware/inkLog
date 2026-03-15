import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Heart, Bookmark, MapPin, Calendar } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { formatDate, formatBodyLocation, formatStyle } from '@/lib/utils';

async function getTattoo(id: string) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/tattoos/${id}`, {
    next: { revalidate: 60 },
  });
  if (!res.ok) return null;
  const { data } = await res.json();
  return data;
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const tattoo = await getTattoo(params.id);
  if (!tattoo) return { title: 'Tattoo Not Found' };
  return {
    title: tattoo.title ?? `Tattoo by ${tattoo.artist_name ?? tattoo.user.username}`,
    description: tattoo.description ?? `A ${formatStyle(tattoo.style)} tattoo on the ${formatBodyLocation(tattoo.body_location)}`,
    openGraph: {
      images: [tattoo.cover_image_url],
    },
  };
}

export default async function TattooDetailPage({ params }: { params: { id: string } }) {
  const tattoo = await getTattoo(params.id);
  if (!tattoo) notFound();

  return (
    <div className="max-w-2xl mx-auto">
      {/* Cover image */}
      <div className="relative w-full rounded-2xl overflow-hidden mb-6" style={{ aspectRatio: '4/5' }}>
        <Image
          src={tattoo.cover_image_url}
          alt={tattoo.title ?? 'Tattoo'}
          fill
          className="object-cover"
          priority
        />
      </div>

      {/* User info */}
      <div className="flex items-center gap-3 mb-4">
        <Link href={`/${tattoo.user.username}`}>
          <Avatar avatarUrl={tattoo.user.avatar_url} username={tattoo.user.username} size="md" isVerified={tattoo.user.is_verified} />
        </Link>
        <div>
          <Link href={`/${tattoo.user.username}`} className="text-sm font-semibold text-white hover:text-accent transition-colors">
            {tattoo.user.display_name ?? tattoo.user.username}
          </Link>
          <p className="text-xs text-muted">@{tattoo.user.username}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button className="p-2 rounded-full bg-surface border border-border text-muted hover:text-red-400 transition-colors">
            <Heart className="h-5 w-5" />
          </button>
          <button className="p-2 rounded-full bg-surface border border-border text-muted hover:text-accent transition-colors">
            <Bookmark className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Title */}
      {tattoo.title && <h1 className="text-2xl font-bold text-white mb-2">{tattoo.title}</h1>}

      {/* Metadata */}
      <div className="flex flex-wrap gap-2 mb-4">
        <Badge>{formatStyle(tattoo.style)}</Badge>
        <Badge variant="secondary">
          <MapPin className="h-3 w-3 mr-1" />
          {formatBodyLocation(tattoo.body_location)}
        </Badge>
        <Badge variant="secondary">{tattoo.color_type.replace('_', '/')}</Badge>
        {!tattoo.is_finished && <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30">In Progress</Badge>}
        {tattoo.is_healed && <Badge variant="secondary">Healed</Badge>}
      </div>

      {/* Artist & date */}
      {(tattoo.artist_name || tattoo.session_date) && (
        <div className="bg-surface border border-border rounded-xl p-4 mb-4 flex flex-col gap-2">
          {tattoo.artist_name && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted">Artist:</span>
              {tattoo.artist_user_id ? (
                <Link href={`/${tattoo.user.username}`} className="text-accent hover:underline font-medium">
                  {tattoo.artist_name}
                </Link>
              ) : (
                <span className="text-white font-medium">{tattoo.artist_name}</span>
              )}
            </div>
          )}
          {tattoo.studio_name && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted">Studio:</span>
              <span className="text-white">{tattoo.studio_name}</span>
            </div>
          )}
          {tattoo.session_date && (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Calendar className="h-3.5 w-3.5" />
              {formatDate(tattoo.session_date)}
              {tattoo.session_number > 1 && ` · Session ${tattoo.session_number}`}
            </div>
          )}
        </div>
      )}

      {/* Description */}
      {tattoo.description && (
        <p className="text-sm text-white leading-relaxed mb-4">{tattoo.description}</p>
      )}

      {/* Tags */}
      {tattoo.tags?.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-6">
          {tattoo.tags.map((tag: string) => (
            <span key={tag} className="text-xs text-muted bg-surface-2 border border-border px-2.5 py-1 rounded-full">
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Engagement stats */}
      <div className="flex items-center gap-4 text-sm text-muted border-t border-border pt-4 mb-4">
        <span className="flex items-center gap-1.5">
          <Heart className="h-4 w-4" /> {tattoo.like_count} likes
        </span>
        <span>{tattoo.comment_count} comments</span>
        <span>{tattoo.save_count} saves</span>
      </div>
    </div>
  );
}
