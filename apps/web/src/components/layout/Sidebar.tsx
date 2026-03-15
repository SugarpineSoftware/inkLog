'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Compass, Search, Bell, BookMarked, PlusSquare } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/feed', icon: Home, label: 'Feed' },
  { href: '/explore', icon: Compass, label: 'Explore' },
  { href: '/search', icon: Search, label: 'Search' },
  { href: '/notifications', icon: Bell, label: 'Notifications' },
  { href: '/collections', icon: BookMarked, label: 'Saved' },
];

export function Sidebar() {
  const pathname = usePathname();
  const { user } = useAuth();

  return (
    <aside className="hidden lg:flex flex-col w-64 h-screen sticky top-0 border-r border-border bg-surface px-4 py-6">
      {/* Logo */}
      <Link href="/feed" className="flex items-center gap-2 mb-8 px-2">
        <span className="text-2xl font-black italic text-white tracking-tight">
          Ink<span className="text-accent">Log</span>
        </span>
      </Link>

      {/* Nav */}
      <nav className="flex-1 flex flex-col gap-1">
        {navItems.map(({ href, icon: Icon, label }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
              pathname === href || pathname.startsWith(href + '/')
                ? 'bg-accent/10 text-accent'
                : 'text-muted hover:text-white hover:bg-surface-2'
            )}
          >
            <Icon className="h-5 w-5" />
            {label}
          </Link>
        ))}

        <Link
          href="/tattoos/new"
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium bg-accent text-black hover:bg-accent-hover transition-colors mt-2"
        >
          <PlusSquare className="h-5 w-5" />
          Post Tattoo
        </Link>
      </nav>

      {/* User */}
      {user && (
        <Link
          href={`/${user.username}`}
          className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-surface-2 transition-colors"
        >
          <Avatar avatarUrl={user.avatar_url} username={user.username} size="sm" isVerified={user.is_verified} />
          <div className="min-w-0">
            <p className="text-sm font-medium text-white truncate">{user.display_name ?? user.username}</p>
            <p className="text-xs text-muted truncate">@{user.username}</p>
          </div>
        </Link>
      )}
    </aside>
  );
}
