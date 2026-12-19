import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { Toaster as SonnerToaster, toast } from 'sonner';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppShell } from '@/components/layout/AppShell';
import { HomePage } from '@/pages/HomePage';
import { EditorPage } from '@/pages/EditorPage';
import { SavedCircuitsPage } from '@/pages/SavedCircuitsPage';
import { LearnPage } from '@/pages/LearnPage';
import { AdvancedLabPage } from '@/pages/AdvancedLabPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { AboutPage } from '@/pages/AboutPage';
import { PolicyPage } from '@/pages/PolicyPage';
import NotFound from '@/pages/not-found';
import { createBernsteinVaziraniCircuit } from '@/features/circuit/bernsteinVazirani';
import { MAX_QUBITS } from '@/features/circuit/model';
import {
  loadPreferences,
  savePreferences,
  type QuarksPreferences,
} from '@/lib/quarks/preferences';
import {
  DRAFT_KEY,
  RUN_COUNT_KEY,
  STORE_KEY,
  createCircuit,
  fromEngineCircuit,
  loadCircuits,
  makePreset,
  saveCircuits,
  type Circuit,
  type Theme,
} from '@/lib/quarks/types';

const queryClient = new QueryClient();

function useQuarksTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem('quarks.theme') as Theme | null;
      return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [resolved, setResolved] = useState<'light' | 'dark'>(() => {
    if (theme === 'light') return 'light';
    if (theme === 'dark') return 'dark';
    return typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const isDark = theme === 'dark' || (theme === 'system' && media.matches);
      root.classList.toggle('dark', isDark);
      setResolved(isDark ? 'dark' : 'light');
    };
    apply();
    media.addEventListener('change', apply);
    try {
      localStorage.setItem('quarks.theme', theme);
    } catch {
      /* storage optional */
    }
    return () => media.removeEventListener('change', apply);
  }, [theme]);

  return { theme, setTheme, resolved };
}

function QuarksRouter() {
  const { theme, setTheme, resolved } = useQuarksTheme();
  const [preferences, setPreferences] = useState<QuarksPreferences>(loadPreferences);
  const [circuits, updateCircuits] = useState<Circuit[]>(loadCircuits);

  const updatePreferences = useCallback((patch: Partial<QuarksPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      savePreferences(next);
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', preferences.reduceMotion);
  }, [preferences.reduceMotion]);
  const [runCount, setRunCount] = useState(() => {
    try {
      const count = Number(localStorage.getItem(RUN_COUNT_KEY));
      return Number.isSafeInteger(count) && count >= 0 ? count : 0;
    } catch {
      return 0;
    }
  });
  const [active, updateActive] = useState<Circuit>(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      const draft = raw ? JSON.parse(raw) : null;
      if (draft?.schemaVersion === 1 && Array.isArray(draft.gates) && draft.qubits <= MAX_QUBITS) {
        return draft;
      }
    } catch {
      /* recover to blank circuit */
    }
    return createCircuit();
  });

  const [location, setLocation] = useLocation();

  const notify = useCallback((message: string, kind: 'info' | 'success' | 'error' = 'info') => {
    if (kind === 'success') toast.success(message);
    else if (kind === 'error') toast.error(message);
    else toast(message);
  }, []);

  const recordRun = useCallback(() => {
    setRunCount((count) => {
      const next = count + 1;
      try {
        localStorage.setItem(RUN_COUNT_KEY, String(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const setCircuits = useCallback((items: Circuit[]) => {
    updateCircuits(items);
    saveCircuits(items);
  }, []);

  const clearLocalData = useCallback((): boolean => {
    try {
      localStorage.removeItem(STORE_KEY);
      localStorage.removeItem(DRAFT_KEY);
      localStorage.removeItem(RUN_COUNT_KEY);
      updateCircuits([]);
      updateActive(createCircuit());
      setRunCount(0);
      return true;
    } catch {
      return false;
    }
  }, []);

  const openNewCircuit = () => {
    updateActive(createCircuit());
    setLocation('/editor');
  };

  const openPreset = (id: string) => {
    updateActive(makePreset(id));
    setLocation('/editor');
  };

  const openBernsteinVazirani = (secret: string) => {
    updateActive(fromEngineCircuit(createBernsteinVaziraniCircuit(secret)));
    setLocation('/editor');
  };

  const openSaved = (circuit: Circuit) => {
    updateActive(circuit);
    setLocation('/editor');
  };

  const deleteCircuit = (circuit: Circuit) => {
    if (!window.confirm(`Delete “${circuit.name}” from this browser?`)) return;
    setCircuits(circuits.filter((item) => item.id !== circuit.id));
    notify('Saved circuit deleted.', 'info');
  };

  const pageTitles: Record<string, string> = {
    '/': 'Home',
    '/editor': 'Circuit Playground',
    '/circuits': 'Saved Circuits',
    '/learn': 'Learn',
    '/lab': 'Advanced Lab',
    '/settings': 'Settings',
    '/about': 'About QUARKS',
    '/terms': 'Terms',
    '/privacy': 'Privacy',
  };
  const currentTitle = pageTitles[location.split('?')[0]] ?? 'QUARKS';

  return (
    <MotionConfig reducedMotion={preferences.reduceMotion ? 'always' : 'user'}>
      <AppShell theme={theme} onTheme={setTheme} title={currentTitle}>
        <Switch>
          <Route path="/">
            <HomePage
              circuits={circuits}
              recentRuns={runCount}
              onStartNew={openNewCircuit}
              onOpenPreset={openPreset}
            />
          </Route>
          <Route path="/editor">
            <EditorPage
              circuits={circuits}
              setCircuits={setCircuits}
              active={active}
              setActive={updateActive}
              notify={notify}
              onRunRecorded={recordRun}
              resolvedTheme={resolved}
              preferences={preferences}
              onUpdatePreferences={updatePreferences}
            />
          </Route>
          <Route path="/circuits">
            <SavedCircuitsPage
              circuits={circuits}
              onOpen={openSaved}
              onNew={openNewCircuit}
              onDelete={deleteCircuit}
            />
          </Route>
          <Route path="/learn">
            <LearnPage onOpenPreset={openPreset} />
          </Route>
          <Route path="/lab">
            <AdvancedLabPage onOpenBernsteinVazirani={openBernsteinVazirani} />
          </Route>
          <Route path="/settings">
            <SettingsPage
              theme={theme}
              setTheme={setTheme}
              notify={notify}
              circuits={circuits}
              onClear={clearLocalData}
              preferences={preferences}
              onUpdatePreferences={updatePreferences}
            />
          </Route>
          <Route path="/about">
            <AboutPage />
          </Route>
          <Route path="/terms">
            <PolicyPage kind="terms" />
          </Route>
          <Route path="/privacy">
            <PolicyPage kind="privacy" />
          </Route>
          <Route component={NotFound} />
        </Switch>
      </AppShell>
      <SonnerToaster theme={resolved} position="bottom-right" richColors closeButton />
    </MotionConfig>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={250}>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <RoutedErrorBoundary>
            <QuarksRouter />
          </RoutedErrorBoundary>
        </WouterRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
