import { useState } from 'react';
import { Download, HardDrive, RotateCcw, Settings, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TOUR_KEY, downloadText, type Circuit, type Theme } from '@/lib/quarks/types';

interface SettingsPageProps {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  notify: (message: string, kind?: 'info' | 'success' | 'error') => void;
  circuits: Circuit[];
  onClear: () => boolean;
}

export function SettingsPage({ theme, setTheme, notify, circuits, onClear }: SettingsPageProps) {
  const [confirmClear, setConfirmClear] = useState(false);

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
            <option value="dark">Dark (Midnight Navy)</option>
            <option value="light">Light</option>
            <option value="system">System default</option>
          </select>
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
            <HardDrive className="h-3 w-3" /> BROWSER ONLY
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
