'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import { Compass } from 'lucide-react';
import type { TattooWithUser } from '@inklog/types';
import { TattooGrid } from '@/components/tattoo/TattooGrid';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { getApiClient } from '@/lib/api';

export default function FeedPage() {
  const { getToken } = useAuth();
  const [tattoos, setTattoos] = useState<TattooWithUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const loadingMore = useRef(false);

  const loadFeed = useCallback(async (nextCursor?: string) => {
    if (loadingMore.current) return;
    loadingMore.current = true;
    try {
      const api = getApiClient(getToken);
      const { data } = await api.feed.getHome(nextCursor);
      if (nextCursor) {
        setTattoos((prev) => [...prev, ...data.items]);
      } else {
        setTattoos(data.items);
        // Seed liked/saved from API response
        const liked = new Set(data.items.filter((t) => t.is_liked).map((t) => t.id));
        const saved = new Set(data.items.filter((t) => t.is_saved).map((t) => t.id));
        setLikedIds(liked);
        setSavedIds(saved);
      }
      setCursor(data.next_cursor);
      setHasMore(data.has_more);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
      loadingMore.current = false;
    }
  }, [getToken]);

  useEffect(() => { loadFeed(); }, [loadFeed]);

  // Infinite scroll
  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && hasMore && !loadingMore.current && cursor) {
        loadFeed(cursor);
      }
    }, { threshold: 0.1 });
    if (sentinelRef.current) observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, cursor, loadFeed]);

  async function handleLike(tattooId: string) {
    const api = getApiClient(getToken);
    const isLiked = likedIds.has(tattooId);
    setLikedIds((prev) => {
      const next = new Set(prev);
      isLiked ? next.delete(tattooId) : next.add(tattooId);
      return next;
    });
    try {
      if (isLiked) await api.tattoos.unlike(tattooId);
      else await api.tattoos.like(tattooId);
    } catch {
      setLikedIds((prev) => {
        const next = new Set(prev);
        isLiked ? next.add(tattooId) : next.delete(tattooId);
        return next;
      });
    }
  }

  async function handleSave(tattooId: string) {
    const api = getApiClient(getToken);
    const isSaved = savedIds.has(tattooId);
    setSavedIds((prev) => {
      const next = new Set(prev);
      isSaved ? next.delete(tattooId) : next.add(tattooId);
      return next;
    });
    try {
      if (isSaved) await api.tattoos.unsave(tattooId);
      else await api.tattoos.save(tattooId);
    } catch {
      setSavedIds((prev) => {
        const next = new Set(prev);
        isSaved ? next.add(tattooId) : next.delete(tattooId);
        return next;
      });
    }
  }

  if (!isLoading && tattoos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="text-6xl mb-4">🖋️</div>
        <h2 className="text-xl font-bold text-white mb-2">Your feed is empty</h2>
        <p className="text-muted text-sm mb-6">Follow artists and collectors to see their tattoos here.</p>
        <Link href="/explore">
          <Button>
            <Compass className="h-4 w-4" />
            Explore Tattoos
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-6">Your Feed</h1>
      <TattooGrid
        tattoos={tattoos}
        isLoading={isLoading}
        onLike={handleLike}
        onSave={handleSave}
        likedIds={likedIds}
        savedIds={savedIds}
      />
      <div ref={sentinelRef} className="h-10" />
      {!hasMore && tattoos.length > 0 && (
        <p className="text-center text-muted text-sm py-8">You&apos;ve seen it all ✓</p>
      )}
    </div>
  );
}
