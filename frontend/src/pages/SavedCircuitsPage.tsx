import { useState } from 'react';
import { CircuitBoard, Download, Globe2, HardDrive, Lock, Plus, Search, Trash2 } from 'lucide-react';
import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import { buildCircuitExportRows } from '@/services/storage/circuitFiles';
import { signInHref } from '@/services/auth/pendingAction';
import type { ProjectVisibility } from '@/services/projects/projectRecords';
import {
  downloadText,
  formatDate,
  sanitize,
  toEngineCircuit,
  type Circuit,
} from '@/lib/quarks/types';

interface SavedCircuitsPageProps {
  circuits: Circuit[];
  publicCircuits?: Circuit[];
  isAuthenticated?: boolean;
  visibilityById?: Record<string, ProjectVisibility>;
  onOpen: (circuit: Circuit) => void;
  onNew: () => void;
  onDelete: (circuit: Circuit) => void;
  onVisibilityChange?: (circuit: Circuit, visibility: ProjectVisibility) => void;
  onRequireAccount?: () => void;
}

export function SavedCircuitsPage({
  circuits,
  publicCircuits = [],
  isAuthenticated = false,
  visibilityById = {},
  onOpen,
  onNew,
  onDelete,
  onVisibilityChange,
  onRequireAccount,
}: SavedCircuitsPageProps) {
  const [query, setQuery] = useState('');
  const displayed = isAuthenticated ? circuits : publicCircuits;
  const filtered = displayed.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-8 md:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Saved Circuits
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
            {isAuthenticated
              ? 'Your projects are stored in your account. Private projects are visible only to you.'
              : 'Browse public circuits shared by the community. Sign in to create and save your own projects.'}
          </p>
        </div>
        <Button onClick={onNew} size="sm" className="gap-1.5" data-testid="button-new-local-circuit">
          <Plus className="h-4 w-4" /> New circuit
        </Button>
      </div>

      {!isAuthenticated && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
            <Lock className="h-3.5 w-3.5 text-[#FF5A36]" />
            <span>Sign in to open the editor, run simulations, and keep your own projects.</span>
          </div>
          <Link
            href={signInHref('/circuits')}
            data-testid="link-circuits-sign-in"
            className="inline-flex h-8 items-center rounded-full border border-border bg-secondary/60 px-3 text-xs font-medium text-foreground transition-colors hover:border-[#FF5A36]/50 hover:text-[#FF5A36]"
          >
            Sign in
          </Link>
        </div>
      )}

      {displayed.length > 0 && (
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isAuthenticated ? 'Search saved circuits…' : 'Search public circuits…'}
            className="h-9 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/60 focus:outline-none"
          />
        </div>
      )}

      {!isAuthenticated && displayed.length > 0 && (
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          <Globe2 className="h-3.5 w-3.5" /> Public circuits
        </div>
      )}

      {filtered.length > 0 ? (
        <section className="space-y-2.5">
          {filtered.map((c) => {
            const visibility: ProjectVisibility = isAuthenticated
              ? (visibilityById[c.id] ?? 'private')
              : 'public';
            return (
              <article
                key={c.id}
                data-testid={`card-local-circuit-${c.id}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                    <CircuitBoard className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <div className="truncate text-sm font-bold text-foreground">{c.name}</div>
                      {isAuthenticated && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                            visibility === 'public'
                              ? 'border-[#FF5A36]/35 bg-[#FF5A36]/10 text-[#FF5A36]'
                              : 'border-border bg-secondary text-muted-foreground'
                          }`}
                          data-testid={`badge-visibility-${c.id}`}
                        >
                          {visibility === 'public' ? <Globe2 className="h-2.5 w-2.5" /> : <Lock className="h-2.5 w-2.5" />}
                          {visibility === 'public' ? 'Public' : 'Private'}
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[11px] text-muted-foreground">
                      {c.qubits} qubits · {c.gates.length} operations · saved {formatDate(c.updatedAt)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    onClick={() => onOpen(c)}
                    data-testid={`button-open-circuit-${c.id}`}
                    className="h-8 text-xs"
                  >
                    Open
                  </Button>
                  {isAuthenticated && onVisibilityChange && (
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      aria-label={
                        visibility === 'public'
                          ? `Make ${c.name} private`
                          : `Make ${c.name} public`
                      }
                      title={visibility === 'public' ? 'Make private' : 'Publish as public'}
                      onClick={() =>
                        onVisibilityChange(c, visibility === 'public' ? 'private' : 'public')
                      }
                      data-testid={`button-visibility-circuit-${c.id}`}
                    >
                      {visibility === 'public' ? (
                        <Lock className="h-3.5 w-3.5" />
                      ) : (
                        <Globe2 className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  )}
                  {isAuthenticated && (
                    <>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        aria-label={`Export ${c.name}`}
                        onClick={() =>
                          downloadText(
                            `${sanitize(c.name)}.json`,
                            buildCircuitExportRows(toEngineCircuit(c)),
                            'application/json',
                          )
                        }
                      >
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        aria-label={`Delete ${c.name}`}
                        onClick={() => onDelete(c)}
                        data-testid={`button-delete-circuit-${c.id}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <div
          className="rounded-2xl border border-dashed border-border bg-card/50 px-6 py-14 text-center"
          data-testid="empty-circuits"
        >
          <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-xl border border-border bg-secondary/60 text-muted-foreground">
            {isAuthenticated ? <HardDrive className="h-5 w-5" /> : <Globe2 className="h-5 w-5" />}
          </div>
          <h2 className="text-sm font-bold text-foreground">
            {displayed.length
              ? 'No circuits match your search'
              : isAuthenticated
                ? 'No saved circuits yet'
                : 'No public circuits yet'}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {displayed.length
              ? 'Try a different search term.'
              : isAuthenticated
                ? 'Create a new circuit in the Playground and click Save to keep it here.'
                : 'Sign in to build a circuit and share it as a public project.'}
          </p>
          {!displayed.length && (
            <Button
              size="sm"
              onClick={isAuthenticated ? onNew : onRequireAccount}
              className="mt-4 gap-1.5"
              data-testid="button-empty-create"
            >
              <Plus className="h-3.5 w-3.5" /> {isAuthenticated ? 'Create a circuit' : 'Sign in to start'}
            </Button>
          )}
        </div>
      )}
    </main>
  );
}
