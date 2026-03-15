import Image from 'next/image';
import { cn } from '@/lib/utils';

const sizeMap = {
  xs: { px: 24, cls: 'h-6 w-6 text-[10px]' },
  sm: { px: 32, cls: 'h-8 w-8 text-xs' },
  md: { px: 40, cls: 'h-10 w-10 text-sm' },
  lg: { px: 64, cls: 'h-16 w-16 text-xl' },
  xl: { px: 96, cls: 'h-24 w-24 text-3xl' },
};

interface AvatarProps {
  avatarUrl: string | null;
  username: string;
  size?: keyof typeof sizeMap;
  isVerified?: boolean;
  className?: string;
}

export function Avatar({ avatarUrl, username, size = 'md', isVerified, className }: AvatarProps) {
  const { px, cls } = sizeMap[size];
  const initials = username.slice(0, 2).toUpperCase();

  return (
    <div
      className={cn(
        'relative rounded-full overflow-hidden flex-shrink-0 flex items-center justify-center bg-surface-2',
        cls,
        isVerified && 'ring-2 ring-accent ring-offset-1 ring-offset-background',
        className
      )}
    >
      {avatarUrl ? (
        <Image
          src={avatarUrl}
          alt={username}
          width={px}
          height={px}
          className="object-cover w-full h-full"
        />
      ) : (
        <span className="font-semibold text-muted">{initials}</span>
      )}
    </div>
  );
}
