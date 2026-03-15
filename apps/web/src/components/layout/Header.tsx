'use client';
import Link from 'next/link';
import { Bell, LogOut, Settings, User } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { useAuth } from '@/hooks/useAuth';
import { useRouter } from 'next/navigation';

export function Header() {
  const { user, signOut } = useAuth();
  const router = useRouter();

  async function handleSignOut() {
    await signOut();
    router.push('/login');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface/80 backdrop-blur-sm">
      <div className="flex items-center justify-between h-14 px-4">
        <Link href="/feed" className="lg:hidden font-black italic text-xl text-white">
          Ink<span className="text-accent">Log</span>
        </Link>
        <div className="lg:flex-1" />

        <div className="flex items-center gap-3">
          <Link href="/notifications" className="p-2 rounded-full hover:bg-surface-2 transition-colors text-muted hover:text-white">
            <Bell className="h-5 w-5" />
          </Link>

          {user && (
            <div className="relative group">
              <button className="flex items-center gap-2 rounded-full hover:ring-2 hover:ring-border transition-all">
                <Avatar avatarUrl={user.avatar_url} username={user.username} size="sm" isVerified={user.is_verified} />
              </button>
              {/* Dropdown */}
              <div className="absolute right-0 top-full mt-2 w-48 bg-surface border border-border rounded-xl shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 z-50">
                <Link href={`/${user.username}`} className="flex items-center gap-2 px-4 py-2.5 text-sm text-white hover:bg-surface-2 rounded-t-xl">
                  <User className="h-4 w-4 text-muted" />
                  Profile
                </Link>
                <Link href="/settings" className="flex items-center gap-2 px-4 py-2.5 text-sm text-white hover:bg-surface-2">
                  <Settings className="h-4 w-4 text-muted" />
                  Settings
                </Link>
                <button onClick={handleSignOut} className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-400 hover:bg-surface-2 rounded-b-xl">
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
