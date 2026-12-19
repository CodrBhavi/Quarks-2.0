import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/services/auth/AuthProvider';
import { rememberIntendedAction, signInHref } from '@/services/auth/pendingAction';

/**
 * Blocks the experimentation workspace until a session exists, then sends the
 * visitor to the integrated sign-in page with the requested destination kept.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const [location, setLocation] = useLocation();

  useEffect(() => {
    if (loading || user) return;
    rememberIntendedAction(location);
    setLocation(signInHref(location));
  }, [loading, user, location, setLocation]);

  if (loading) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 items-center justify-center px-5 py-24">
        <p className="text-sm text-muted-foreground">Checking your session…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto w-full max-w-md px-5 py-24">
        <div className="rounded-2xl border border-border bg-card p-6 text-center">
          <div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-xl border border-border bg-secondary text-[#FF5A36]">
            <Lock className="h-4 w-4" />
          </div>
          <h1 className="text-sm font-semibold text-foreground">Sign in to open the workspace</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            The circuit editor, simulations and saved projects are tied to your account.
          </p>
          <Link href={signInHref(location)} data-testid="link-workspace-sign-in">
            <Button size="sm" className="mt-4">
              Sign in
            </Button>
          </Link>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
