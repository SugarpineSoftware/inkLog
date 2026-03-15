'use client';
import { useState, useCallback, useRef } from 'react';
import { Search } from 'lucide-react';
import { TattooGrid } from '@/components/tattoo/TattooGrid';
import type { TattooWithUser } from '@inklog/types';
import { useAuth } from '@/hooks/useAuth';
import { getApiClient } from '@/lib/api';

export default function SearchPage() {
  const { getToken } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<TattooWithUser[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  const doSearch = useCallback(async (q: string) => {
    if (!q.trim()) { setResults([]); return; }
    setIsSearching(true);
    try {
      const api = getApiClient(getToken);
      const { data } = await api.search.search(q, { type: 'tattoo' });
      setResults(data.results.map((r) => r.data as unknown as TattooWithUser));
    } catch {
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  }, [getToken]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setQuery(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(val), 350);
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-4">Search</h1>

      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
        <input
          type="text"
          value={query}
          onChange={handleChange}
          placeholder="Search tattoos, artists, styles..."
          className="w-full h-12 bg-surface border border-border rounded-xl pl-10 pr-4 text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent text-sm"
          autoFocus
        />
      </div>

      {!query && (
        <div className="text-center py-16">
          <div className="text-5xl mb-4">🔍</div>
          <p className="text-muted">Search for tattoos, artists, or styles</p>
        </div>
      )}

      {query && (
        <TattooGrid tattoos={results} isLoading={isSearching} />
      )}
    </div>
  );
}
