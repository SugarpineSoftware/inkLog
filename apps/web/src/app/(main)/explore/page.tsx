'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { TattooWithUser } from '@inklog/types';
import { TattooGrid } from '@/components/tattoo/TattooGrid';
import { useAuth } from '@/hooks/useAuth';
import { getApiClient } from '@/lib/api';
import { cn } from '@/lib/utils';

const STYLES = ['traditional', 'neo_traditional', 'japanese', 'blackwork', 'realism', 'watercolor', 'geometric', 'fine_line'];
const STYLE_LABELS: Record<string, string> = {
  traditional: 'Traditional', neo_traditional: 'Neo Trad', japanese: 'Japanese',
  blackwork: 'Blackwork', realism: 'Realism', watercolor: 'Watercolor',
  geometric: 'Geometric', fine_line: 'Fine Line',
};

export default function ExplorePage() {
  const { getToken } = useAuth();
  const [tattoos, setTattoos] = useState<TattooWithUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [activeStyle, setActiveStyle] = useState<string | null>(null);
  const loadingRef = useRef(false);

  const load = useCallback(async (style: string | null, nextCursor?: string) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      const api = getApiClient(getToken);
      const params: Record<string, string> = {};
      if (style) params.style = style;
      if (nextCursor) params.cursor = nextCursor;
      const { data } = await api.feed.getExplore(params);
      if (nextCursor) {
        setTattoos((prev) => [...prev, ...data.items]);
      } else {
        setTattoos(data.items);
      }
      setCursor(data.next_cursor);
      setHasMore(data.has_more);
    } finally {
      setIsLoading(false);
      loadingRef.current = false;
    }
  }, [getToken]);

  useEffect(() => {
    setIsLoading(true);
    setTattoos([]);
    setCursor(null);
    load(activeStyle);
  }, [activeStyle, load]);

  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && hasMore && cursor && !loadingRef.current) load(activeStyle, cursor);
    });
    if (sentinelRef.current) obs.observe(sentinelRef.current);
    return () => obs.disconnect();
  }, [hasMore, cursor, activeStyle, load]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-4">Explore</h1>

      {/* Style filters */}
      <div className="flex gap-2 overflow-x-auto pb-3 mb-6 scrollbar-hide">
        <button
          onClick={() => setActiveStyle(null)}
          className={cn(
            'flex-shrink-0 px-4 py-1.5 rounded-full text-sm font-medium border transition-colors',
            !activeStyle ? 'bg-accent text-black border-accent' : 'border-border text-muted hover:text-white'
          )}
        >
          All
        </button>
        {STYLES.map((style) => (
          <button
            key={style}
            onClick={() => setActiveStyle(activeStyle === style ? null : style)}
            className={cn(
              'flex-shrink-0 px-4 py-1.5 rounded-full text-sm font-medium border transition-colors',
              activeStyle === style ? 'bg-accent text-black border-accent' : 'border-border text-muted hover:text-white'
            )}
          >
            {STYLE_LABELS[style]}
          </button>
        ))}
      </div>

      <TattooGrid tattoos={tattoos} isLoading={isLoading} />
      <div ref={sentinelRef} className="h-10" />
    </div>
  );
}
