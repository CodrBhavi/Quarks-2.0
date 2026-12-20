import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { Toaster as SonnerToaster, toast } from 'sonner';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { ErrorBoundary } from '@/components/error-boundary';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AppShell } from '@/components/layout/AppShell';
import { RequireAuth } from '@/components/auth/RequireAuth';
import { HomePage } from '@/pages/HomePage';
import { EditorPage } from '@/pages/EditorPage';
import { SavedCircuitsPage } from '@/pages/SavedCircuitsPage';
import { LearnPage } from '@/pages/LearnPage';
import { AdvancedLabPage } from '@/pages/AdvancedLabPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { SignInPage } from '@/pages/SignInPage';
import { AboutPage } from '@/pages/AboutPage';
import { PolicyPage } from '@/pages/PolicyPage';
import NotFound from '@/pages/not-found';
import { AuthProvider, useAuth } from '@/services/auth/AuthProvider';
import { rememberIntendedAction, signInHref } from '@/services/auth/pendingAction';
import { supabase } from '@/lib/supabase/client';
import {
  deleteProject,
  listOwnProjects,
  listPublicProjects,
  projectToUiCircuit,
  setProjectVisibility,
} from '@/services/projects/supabaseProjectRepository';
import type { ProjectVisibility } from '@/services/projects/projectRecords';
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
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<QuarksPreferences>(loadPreferences);
  const [circuits, updateCircuits] = useState<Circuit[]>(loadCircuits);
  const [publicCircuits, setPublicCircuits] = useState<Circuit[]>([]);
  const [visibilityById, setVisibilityById] = useState<Record<string, ProjectVisibility>>({});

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

  // Hydrate the account's projects after sign-in; load the public gallery otherwise.
  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    if (user) {
      void listOwnProjects(supabase, user.id)
        .then((records) => {
          if (cancelled) return;
          const items = records.map(projectToUiCircuit);
          updateCircuits(items);
          saveCircuits(items);
          setVisibilityById(
            Object.fromEntries(records.map((record) => [record.id, record.visibility])),
          );
        })
        .catch((error: unknown) => {
          if (!cancelled) {
            toast.error(
              error instanceof Error ? error.message : 'Saved projects could not be loaded.',
            );
          }
        });
    } else {
      setVisibilityById({});
      void listPublicProjects(supabase)
        .then((records) => {
          if (!cancelled) setPublicCircuits(records.map(projectToUiCircuit));
        })
        .catch(() => {
          if (!cancelled) setPublicCircuits([]);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Leaving the account clears account data from this browser view.
  const previousUser = useRef<string | null>(null);
  useEffect(() => {
    const current = user?.id ?? null;
    if (previousUser.current && !current) {
      updateCircuits([]);
      saveCircuits([]);
      updateActive(createCircuit());
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {
        /* ignore */
      }
    }
    previousUser.current = current;
  }, [user]);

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

  /** Sends a guest to the integrated sign-in page and keeps the requested action. */
  const requireAccount = (destination: string): boolean => {
    if (user) return true;
    rememberIntendedAction(destination);
    setLocation(signInHref(destination));
    return false;
  };

  const openNewCircuit = () => {
    if (!requireAccount('/editor?new=1')) return;
    updateActive(createCircuit());
    setLocation('/editor');
  };

  const openPreset = (id: string) => {
    if (!requireAccount(`/editor?example=${id}`)) return;
    updateActive(makePreset(id));
    setLocation('/editor');
  };

  const openBernsteinVazirani = (secret: string) => {
    if (!requireAccount('/lab')) return;
    updateActive(fromEngineCircuit(createBernsteinVaziraniCircuit(secret)));
    setLocation('/editor');
  };

  const openSaved = (circuit: Circuit) => {
    if (!requireAccount(`/editor?circuit=${encodeURIComponent(circuit.id)}`)) return;
    updateActive(circuit);
    setLocation('/editor');
  };

  const deleteCircuit = (circuit: Circuit) => {
    if (!requireAccount('/circuits')) return;
    if (!window.confirm(`Delete “${circuit.name}” from your account?`)) return;
    setCircuits(circuits.filter((item) => item.id !== circuit.id));
    if (supabase && user) {
      void deleteProject(supabase, circuit.id).catch(() => {
        notify('Removed from this view, but the account delete did not finish.', 'error');
      });
    }
    notify('Saved circuit deleted.', 'info');
  };

  const changeVisibility = (circuit: Circuit, visibility: ProjectVisibility) => {
    if (!requireAccount('/circuits')) return;
    if (!supabase || !user) return;
    setVisibilityById((prev) => ({ ...prev, [circuit.id]: visibility }));
    void setProjectVisibility(supabase, circuit.id, visibility)
      .then(() => notify(`“${circuit.name}” is now ${visibility}.`, 'success'))
      .catch((error: unknown) =>
        notify(error instanceof Error ? error.message : 'Visibility could not change.', 'error'),
      );
  };

  const pageTitles: Record<string, string> = {
    '/': 'Home',
    '/editor': 'Circuit Playground',
    '/circuits': 'Saved Circuits',
    '/learn': 'Learn',
    '/lab': 'Advanced Lab',
    '/settings': 'Settings',
    '/signin': 'Sign in',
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
          <Route path="/signin">
            <SignInPage />
          </Route>
          <Route path="/editor">
            <RequireAuth>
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
                userId={user?.id ?? ''}
              />
            </RequireAuth>
          </Route>
          <Route path="/circuits">
            <SavedCircuitsPage
              circuits={circuits}
              publicCircuits={publicCircuits}
              isAuthenticated={Boolean(user)}
              visibilityById={visibilityById}
              onOpen={openSaved}
              onNew={openNewCircuit}
              onDelete={deleteCircuit}
              onVisibilityChange={changeVisibility}
              onRequireAccount={() => requireAccount('/circuits')}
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
      <AuthProvider>
        <TooltipProvider delayDuration={250}>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <RoutedErrorBoundary>
              <QuarksRouter />
            </RoutedErrorBoundary>
          </WouterRouter>
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
