import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, KeyRound, Lock, UserPlus } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/services/auth/AuthProvider';
import { readNextPath } from '@/services/auth/pendingAction';

type Mode = 'signin' | 'signup';

export function SignInPage() {
  const { configured, signIn, signUp, user } = useAuth();
  const [location, setLocation] = useLocation();
  const params = new URLSearchParams(location.split('?')[1] ?? '');
  const next = readNextPath(params.get('next'));
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (user) setLocation(next);
  }, [user, next, setLocation]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!email.trim() || !password) {
      setError('Enter your email address and password.');
      return;
    }
    if (mode === 'signup' && password.length < 8) {
      setError('Use a password with at least 8 characters.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signup') {
        const result = await signUp(email, password, displayName);
        if (result.needsConfirmation) {
          setNotice('Account created. Check your email to confirm the address, then sign in.');
          setMode('signin');
        } else {
          setLocation(next);
        }
      } else {
        await signIn(email, password);
        setLocation(next);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Sign-in failed. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-md px-5 py-12 md:py-20">
      <Link
        href="/"
        className="mb-8 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to home
      </Link>

      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-xl">
        <div className="mb-6 flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-border bg-secondary text-[#FF5A36]">
            <Lock className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              {mode === 'signin' ? 'Sign in to QUARKS' : 'Create your QUARKS account'}
            </h1>
            <p className="text-xs text-muted-foreground">
              {mode === 'signin'
                ? 'Your projects, autosave and experiment history follow your account.'
                : 'Registration uses Supabase Auth. Passwords are never stored in the app database.'}
            </p>
          </div>
        </div>

        <div className="mb-5 flex rounded-full border border-border bg-secondary p-0.5 text-xs" role="tablist">
          {(
            [
              { id: 'signin' as const, label: 'Sign in', icon: KeyRound },
              { id: 'signup' as const, label: 'Create account', icon: UserPlus },
            ]
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              onClick={() => {
                setMode(id);
                setError('');
                setNotice('');
              }}
              data-testid={`tab-${id}`}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition-colors ${
                mode === id ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>

        {!configured && (
          <div className="mb-5 rounded-xl border border-[#FF5A36]/35 bg-[#FF5A36]/8 p-3 text-xs leading-relaxed text-muted-foreground">
            <strong className="text-foreground">Authentication is not configured.</strong> Add
            <code className="mx-1 rounded bg-secondary px-1 py-0.5 font-mono">VITE_SUPABASE_URL</code>
            and
            <code className="mx-1 rounded bg-secondary px-1 py-0.5 font-mono">VITE_SUPABASE_ANON_KEY</code>
            to <code className="rounded bg-secondary px-1 py-0.5 font-mono">frontend/.env.local</code>,
            then restart the dev server. Public pages stay available.
          </div>
        )}

        <form className="space-y-3.5" onSubmit={submit}>
          {mode === 'signup' && (
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Display name
              </span>
              <input
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                autoComplete="nickname"
                data-testid="input-display-name"
                className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary/60"
                placeholder="Ada Lovelace"
              />
            </label>
          )}

          <label className="block">
            <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Email
            </span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
              data-testid="input-email"
              className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary/60"
              placeholder="you@example.com"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Password
            </span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              required
              data-testid="input-password"
              className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary/60"
              placeholder="••••••••"
            />
          </label>

          {error && (
            <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive" data-testid="auth-error">
              {error}
            </p>
          )}
          {notice && (
            <p className="rounded-lg border border-border bg-secondary px-3 py-2 text-xs text-foreground" data-testid="auth-notice">
              {notice}
            </p>
          )}

          <Button
            type="submit"
            disabled={busy || !configured}
            className="w-full gap-1.5"
            data-testid="button-submit-auth"
          >
            {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </form>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-muted-foreground">
          Browsing, learning and public circuits need no account. Sign-in is required only for the
          experimentation workspace and your saved projects.
        </p>
      </div>
    </main>
  );
}
