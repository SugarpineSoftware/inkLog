'use client';
import { useEffect } from 'react';
import { createClient } from '@/lib/supabase';
import { useAuthStore } from '@/stores/auth';
import { getApiClient } from '@/lib/api';

export function useAuth() {
  const { user, isLoading, setUser } = useAuthStore();
  const supabase = createClient();

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session) {
        try {
          const api = getApiClient(async () => session.access_token);
          const { data } = await api.auth.me();
          setUser(data);
        } catch {
          setUser(null);
        }
      } else {
        setUser(null);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session) {
        try {
          const api = getApiClient(async () => session.access_token);
          const { data } = await api.auth.me();
          setUser(data);
        } catch {
          setUser(null);
        }
      } else {
        setUser(null);
      }
    });

    return () => subscription.unsubscribe();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function getToken(): Promise<string | null> {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token ?? null;
  }

  async function signOut() {
    await supabase.auth.signOut();
    setUser(null);
  }

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    signOut,
    getToken,
  };
}
