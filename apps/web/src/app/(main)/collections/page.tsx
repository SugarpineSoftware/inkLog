'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookMarked } from 'lucide-react';
import type { SaveCollection } from '@inklog/types';
import { useAuth } from '@/hooks/useAuth';
import { getApiClient } from '@/lib/api';
import { cn } from '@/lib/utils';

export default function CollectionsPage() {
  const { getToken } = useAuth();
  const [collections, setCollections] = useState<SaveCollection[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const api = getApiClient(getToken);
        const { data } = await api.collections.list();
        setCollections(data);
      } finally {
        setIsLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-6">Saved</h1>

      {isLoading && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-square bg-surface rounded-xl animate-pulse" />
          ))}
        </div>
      )}

      {!isLoading && collections.length === 0 && (
        <div className="text-center py-20">
          <BookMarked className="mx-auto h-12 w-12 text-muted mb-4" />
          <p className="text-muted">No saved collections yet</p>
          <p className="text-muted text-sm mt-1">Tap the bookmark on any tattoo to save it</p>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {collections.map((col) => (
          <Link
            key={col.id}
            href={`/collections/${col.id}`}
            className={cn(
              'block rounded-xl overflow-hidden bg-surface border border-border hover:border-accent/50 transition-colors'
            )}
          >
            <div className="aspect-square bg-surface-2 flex items-center justify-center">
              {col.cover_url ? (
                <img src={col.cover_url} alt={col.name} className="w-full h-full object-cover" />
              ) : (
                <BookMarked className="h-8 w-8 text-muted" />
              )}
            </div>
            <div className="p-3">
              <p className="font-medium text-white text-sm truncate">{col.name}</p>
              <p className="text-xs text-muted mt-0.5">{col.tattoo_count} tattoos</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
