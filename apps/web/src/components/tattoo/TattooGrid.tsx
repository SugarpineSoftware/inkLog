import type { TattooWithUser } from '@inklog/types';
import { TattooCard, TattooCardSkeleton } from './TattooCard';

interface TattooGridProps {
  tattoos: TattooWithUser[];
  isLoading?: boolean;
  skeletonCount?: number;
  onLike?: (tattooId: string) => void;
  onSave?: (tattooId: string) => void;
  likedIds?: Set<string>;
  savedIds?: Set<string>;
}

export function TattooGrid({
  tattoos,
  isLoading,
  skeletonCount = 8,
  onLike,
  onSave,
  likedIds = new Set(),
  savedIds = new Set(),
}: TattooGridProps) {
  if (isLoading) {
    return (
      <div className="masonry-grid">
        {Array.from({ length: skeletonCount }).map((_, i) => (
          <TattooCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (tattoos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="text-6xl mb-4">🖋️</div>
        <h3 className="text-lg font-semibold text-white mb-2">No tattoos yet</h3>
        <p className="text-muted text-sm">Be the first to share some ink.</p>
      </div>
    );
  }

  return (
    <div className="masonry-grid">
      {tattoos.map((tattoo) => (
        <TattooCard
          key={tattoo.id}
          tattoo={tattoo}
          isLiked={likedIds.has(tattoo.id)}
          isSaved={savedIds.has(tattoo.id)}
          onLike={() => onLike?.(tattoo.id)}
          onSave={() => onSave?.(tattoo.id)}
        />
      ))}
    </div>
  );
}
