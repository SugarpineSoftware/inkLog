'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

interface FollowButtonProps {
  isFollowing: boolean;
  onFollow: () => Promise<void>;
  onUnfollow: () => Promise<void>;
  className?: string;
}

export function FollowButton({ isFollowing, onFollow, onUnfollow, className }: FollowButtonProps) {
  const [loading, setLoading] = useState(false);
  const [localFollowing, setLocalFollowing] = useState(isFollowing);

  async function handleClick() {
    setLoading(true);
    const prev = localFollowing;
    setLocalFollowing(!prev); // optimistic
    try {
      if (prev) await onUnfollow();
      else await onFollow();
    } catch {
      setLocalFollowing(prev); // revert on error
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      onClick={handleClick}
      isLoading={loading}
      variant={localFollowing ? 'outline' : 'default'}
      size="sm"
      className={className}
    >
      {localFollowing ? 'Following' : 'Follow'}
    </Button>
  );
}
