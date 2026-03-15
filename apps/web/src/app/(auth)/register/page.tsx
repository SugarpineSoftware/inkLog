'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Palette, Camera, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase';
import { getApiClient } from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Step = 1 | 2 | 3;
type AccountType = 'collector' | 'artist' | 'both';

const accountTypes = [
  { value: 'collector' as const, label: 'Collector', desc: 'I get tattoos and want to log them', icon: Camera },
  { value: 'artist' as const, label: 'Artist', desc: 'I tattoo and want to showcase my work', icon: Palette },
  { value: 'both' as const, label: 'Both', desc: 'I tattoo and also collect', icon: Users },
];

export default function RegisterPage() {
  const router = useRouter();
  const supabase = createClient();

  const [step, setStep] = useState<Step>(1);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('collector');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [session, setSession] = useState<{ access_token: string } | null>(null);

  async function handleEmailPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({ email, password });
    setLoading(false);
    if (error) { setError(error.message); return; }
    if (data.session) setSession(data.session);
    setStep(2);
  }

  async function handleUsername(e: React.FormEvent) {
    e.preventDefault();
    if (!username.match(/^[a-zA-Z0-9_]{3,30}$/)) {
      setError('Username must be 3-30 characters, letters, numbers and underscores only');
      return;
    }
    setError(null);
    setStep(3);
  }

  async function handleFinish() {
    if (!session) { setError('Session expired. Please try again.'); return; }
    setLoading(true);
    setError(null);
    try {
      const api = getApiClient(async () => session.access_token);
      await api.auth.register({ username, account_type: accountType });
      router.push('/feed');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-black italic text-white">
            Ink<span className="text-accent">Log</span>
          </h1>
          <div className="flex justify-center gap-2 mt-4">
            {[1, 2, 3].map((s) => (
              <div key={s} className={cn('h-1.5 w-8 rounded-full transition-colors', step >= s ? 'bg-accent' : 'bg-surface-2')} />
            ))}
          </div>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-6">
          {step === 1 && (
            <>
              <h2 className="text-lg font-semibold text-white mb-1">Create account</h2>
              <p className="text-muted text-sm mb-6">Start logging your ink journey</p>
              <form onSubmit={handleEmailPassword} className="flex flex-col gap-4">
                <Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
                <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 8 characters" minLength={8} required />
                {error && <p className="text-sm text-red-400">{error}</p>}
                <Button type="submit" isLoading={loading} className="w-full mt-2">Continue</Button>
              </form>
            </>
          )}

          {step === 2 && (
            <>
              <h2 className="text-lg font-semibold text-white mb-1">Choose a username</h2>
              <p className="text-muted text-sm mb-6">This is how the community will find you</p>
              <form onSubmit={handleUsername} className="flex flex-col gap-4">
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted text-sm">@</span>
                  <input
                    className="h-10 w-full rounded-lg border border-border bg-surface-2 pl-7 pr-3 text-sm text-white placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.toLowerCase())}
                    placeholder="your_username"
                    pattern="[a-zA-Z0-9_]{3,30}"
                    required
                  />
                </div>
                {error && <p className="text-sm text-red-400">{error}</p>}
                <Button type="submit" className="w-full mt-2">Continue</Button>
              </form>
            </>
          )}

          {step === 3 && (
            <>
              <h2 className="text-lg font-semibold text-white mb-1">I am a...</h2>
              <p className="text-muted text-sm mb-6">You can change this later</p>
              <div className="flex flex-col gap-3">
                {accountTypes.map(({ value, label, desc, icon: Icon }) => (
                  <button
                    key={value}
                    onClick={() => setAccountType(value)}
                    className={cn(
                      'flex items-center gap-3 p-4 rounded-xl border text-left transition-colors',
                      accountType === value
                        ? 'border-accent bg-accent/10 text-white'
                        : 'border-border bg-surface-2 text-muted hover:border-border/80 hover:text-white'
                    )}
                  >
                    <Icon className={cn('h-5 w-5 flex-shrink-0', accountType === value ? 'text-accent' : '')} />
                    <div>
                      <p className="font-medium text-sm">{label}</p>
                      <p className="text-xs opacity-70">{desc}</p>
                    </div>
                  </button>
                ))}
              </div>
              {error && <p className="text-sm text-red-400 mt-3">{error}</p>}
              <Button onClick={handleFinish} isLoading={loading} className="w-full mt-6">Finish</Button>
            </>
          )}
        </div>

        <p className="text-center text-sm text-muted mt-6">
          Already have an account?{' '}
          <Link href="/login" className="text-accent hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
