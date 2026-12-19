import { useState } from 'react';
import { Download, HardDrive, LogIn, LogOut, RotateCcw, Settings, Trash2, UserRound } from 'lucide-react';
import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import { TOUR_KEY, downloadText, type Circuit, type Theme } from '@/lib/quarks/types';
import type { QuarksPreferences } from '@/lib/quarks/preferences';
import { useAuth } from '@/services/auth/AuthProvider';
import { signInHref } from '@/services/auth/pendingAction';

interface SettingsPageProps {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  notify: (message: string, kind?: 'info' | 'success' | 'error') => void;
  circuits: Circuit[];
  onClear: () => boolean;
  preferences: QuarksPreferences;
  onUpdatePreferences: (patch: Partial<QuarksPreferences>) => void;
}

export function SettingsPage({
  theme,
  setTheme,
  notify,
  circuits,
  onClear,
  preferences,
  onUpdatePreferences,
}: SettingsPageProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const { user, displayName, signOut, configured } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      notify('Signed out. Public pages stay available.', 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Sign-out failed.', 'error');
    } finally {
      setSigningOut(false);
    }
  };

  const exportAll = () => {
    downloadText(
      'quarks-local-circuits.json',
      JSON.stringify({ schemaVersion: 1, circuits }, null, 2),
      'application/json',
    );
    notify('Exported all saved circuits.', 'success');
  };

  const resetTour = () => {
    try {
      localStorage.removeItem(TOUR_KEY);
      notify('Guided walkthrough reset. It will show next time you open the Playground.', 'success');
    } catch {
      notify('Could not reset guided walkthrough.', 'error');
    }
  };

  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-8 md:py-10 space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary px-3 py-1 text-[11px] font-semibold text-muted-foreground">
          <Settings className="h-3.5 w-3.5" /> Preferences
        </div>
        <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Customize appearance and manage your local browser storage.
        </p>
      </div>

      <section className="divide-y divide-border rounded-2xl border border-border bg-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5" data-testid="settings-account">
          <div className="flex items-center gap-3 min-w-0">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border bg-secondary text-foreground">
              <UserRound className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold text-foreground">
                {user ? displayName : 'Browsing as a guest'}
              </h2>
              <p className="truncate text-xs text-muted-foreground">
                {user
                  ? user.email
                  : 'Sign in to save projects, run circuits, and keep experiment history.'}
              </p>
            </div>
          </div>
          {user ? (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              data-testid="button-sign-out"
            >
              <LogOut className="h-3.5 w-3.5" /> {signingOut ? 'Signing out…' : 'Sign out'}
            </Button>
          ) : (
            <Link href={signInHref('/settings')} data-testid="link-settings-sign-in">
              <Button size="sm" className="gap-1.5 text-xs" disabled={!configured}>
                <LogIn className="h-3.5 w-3.5" /> Sign in
              </Button>
            </Link>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="text-sm font-bold text-foreground">Theme</h2>
            <p className="text-xs text-muted-foreground">Choose Midnight Dark, Crisp Light, or follow your OS.</p>
          </div>
          <select
            value={theme}
            onChange={(e) => {
              const next = e.target.value as Theme;
              setTheme(next);
              notify(`Theme set to ${next}.`, 'info');
            }}
            data-testid="select-theme"
            className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground"
          >
            <option value="dark">Dark (C2 Monochrome + Vermilion)</option>
            <option value="light">Light</option>
            <option value="system">System default</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="text-sm font-bold text-foreground">Reduce motion</h2>
            <p className="text-xs text-muted-foreground">Minimize UI transitions and animated probability bars.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.reduceMotion}
            onClick={() => onUpdatePreferences({ reduceMotion: !preferences.reduceMotion })}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-border transition-colors ${
              preferences.reduceMotion ? 'bg-[#FF5A36]' : 'bg-secondary'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                preferences.reduceMotion ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="text-sm font-bold text-foreground">Rotation &amp; phase units</h2>
            <p className="text-xs text-muted-foreground">Display angles in degrees or radians across results and inspector.</p>
          </div>
          <div className="flex rounded-full border border-border bg-secondary p-0.5 text-xs">
            {(['deg', 'rad'] as const).map((unit) => (
              <button
                key={unit}
                type="button"
                onClick={() => onUpdatePreferences({ angleUnit: unit })}
                className={`rounded-full px-3 py-1 font-medium transition-colors ${
                  preferences.angleUnit === unit ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {unit === 'deg' ? 'Degrees' : 'Radians'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="text-sm font-bold text-foreground">Canvas background grid</h2>
            <p className="text-xs text-muted-foreground">Show or hide the subtle alignment grid behind circuit wires.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.showGrid}
            onClick={() => onUpdatePreferences({ showGrid: !preferences.showGrid })}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-border transition-colors ${
              preferences.showGrid ? 'bg-[#FF5A36]' : 'bg-secondary'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                preferences.showGrid ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="text-sm font-bold text-foreground">Show statevector phase</h2>
            <p className="text-xs text-muted-foreground">Include the computed complex phase column in results.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={preferences.showPhase}
            onClick={() => onUpdatePreferences({ showPhase: !preferences.showPhase })}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-border transition-colors ${
              preferences.showPhase ? 'bg-[#FF5A36]' : 'bg-secondary'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                preferences.showPhase ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="text-sm font-bold text-foreground">Guided walkthrough</h2>
            <p className="text-xs text-muted-foreground">Re-enable the beginner tour inside the Circuit Playground.</p>
          </div>
          <Button variant="outline" size="sm" onClick={resetTour} className="gap-1.5 text-xs">
            <RotateCcw className="h-3.5 w-3.5" /> Reset guide
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="text-sm font-bold text-foreground">Local storage</h2>
            <p className="text-xs text-muted-foreground">
              {circuits.length} saved {circuits.length === 1 ? 'circuit' : 'circuits'} stored in this browser.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[10.5px] font-semibold text-primary">
            <HardDrive className="h-3 w-3" /> {user ? 'ON DEVICE + ACCOUNT' : 'ON DEVICE'}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="text-sm font-bold text-foreground">Export archive</h2>
            <p className="text-xs text-muted-foreground">Download all saved local circuits as a JSON archive.</p>
          </div>
          <Button variant="outline" size="sm" onClick={exportAll} className="gap-1.5 text-xs" data-testid="button-export-all">
            <Download className="h-3.5 w-3.5" /> Export all JSON
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <h2 className="text-sm font-bold text-foreground">Clear local data</h2>
            <p className="text-xs text-muted-foreground">
              Removes all saved circuits and drafts from this browser. Export first if needed.
            </p>
          </div>
          {confirmClear ? (
            <div className="flex items-center gap-2">
              <Button
                variant="destructive"
                size="sm"
                className="text-xs"
                onClick={() => {
                  const ok = onClear();
                  notify(ok ? 'Local circuits cleared.' : 'Could not clear browser storage.', ok ? 'success' : 'error');
                  setConfirmClear(false);
                }}
                data-testid="button-confirm-clear"
              >
                Confirm clear
              </Button>
              <Button variant="outline" size="sm" className="text-xs" onClick={() => setConfirmClear(false)} data-testid="button-cancel-clear">
                Cancel
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs text-destructive hover:text-destructive hover:border-destructive/50"
              onClick={() => setConfirmClear(true)}
              data-testid="button-clear-storage"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </Button>
          )}
        </div>
      </section>
    </main>
  );
}
