'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Compass, Search, Bell, User } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/feed', icon: Home },
  { href: '/explore', icon: Compass },
  { href: '/search', icon: Search },
  { href: '/notifications', icon: Bell },
];

export function BottomNav() {
  const pathname = usePathname();
  const { user } = useAuth();

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-surface border-t border-border flex items-center justify-around px-2 h-16 safe-area-bottom">
      {navItems.map(({ href, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={cn(
            'flex flex-col items-center justify-center p-3 rounded-xl transition-colors',
            pathname === href ? 'text-accent' : 'text-muted hover:text-white'
          )}
        >
          <Icon className="h-6 w-6" />
        </Link>
      ))}
      <Link
        href={user ? `/${user.username}` : '/login'}
        className={cn(
          'flex flex-col items-center justify-center p-3 rounded-xl transition-colors',
          user && pathname === `/${user.username}` ? 'text-accent' : 'text-muted hover:text-white'
        )}
      >
        <User className="h-6 w-6" />
      </Link>
    </nav>
  );
}
