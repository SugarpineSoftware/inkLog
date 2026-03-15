import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { TattooWithUser } from '@inklog/types';
import { ProfileHeader } from '@/components/user/ProfileHeader';
import { TattooGrid } from '@/components/tattoo/TattooGrid';

async function getUser(username: string) {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/users/${username}`, {
    next: { revalidate: 60 },
  });
  if (!res.ok) return null;
  const { data } = await res.json();
  return data;
}

async function getUserTattoos(username: string): Promise<TattooWithUser[]> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/v1/users/${username}/tattoos`, {
    next: { revalidate: 60 },
  });
  if (!res.ok) return [];
  const { data } = await res.json();
  return data;
}

export async function generateMetadata({ params }: { params: { username: string } }): Promise<Metadata> {
  const user = await getUser(params.username);
  if (!user) return { title: 'User Not Found' };
  return {
    title: user.display_name ?? `@${user.username}`,
    description: user.bio ?? `${user.username}'s tattoo collection on InkLog`,
  };
}

export default async function UserProfilePage({ params }: { params: { username: string } }) {
  const [user, tattoos] = await Promise.all([
    getUser(params.username),
    getUserTattoos(params.username),
  ]);

  if (!user) notFound();

  return (
    <div>
      <ProfileHeader
        user={user}
        isOwn={false}
      />

      {user.artist_profile && (
        <div className="px-4 py-4 border-b border-border">
          <h3 className="text-sm font-semibold text-white mb-2">Artist Info</h3>
          <div className="flex flex-col gap-1 text-sm text-muted">
            {user.artist_profile.studio_name && <p>{user.artist_profile.studio_name}</p>}
            {user.artist_profile.studio_city && <p>{user.artist_profile.studio_city}, {user.artist_profile.studio_country}</p>}
            {user.artist_profile.styles?.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1">
                {user.artist_profile.styles.map((style: string) => (
                  <span key={style} className="text-xs bg-surface-2 border border-border px-2 py-0.5 rounded-full text-muted">
                    {style.replace('_', ' ')}
                  </span>
                ))}
              </div>
            )}
            {user.artist_profile.booking_url && (
              <a href={user.artist_profile.booking_url} target="_blank" rel="noopener noreferrer" className="text-accent hover:underline text-xs mt-1">
                Book a session →
              </a>
            )}
          </div>
        </div>
      )}

      <div className="px-4 py-6">
        <TattooGrid tattoos={tattoos} />
      </div>
    </div>
  );
}
