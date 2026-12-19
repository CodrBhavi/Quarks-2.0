import { useState } from 'react';
import { CircuitBoard, Download, HardDrive, Plus, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { buildCircuitExportRows } from '@/services/storage/circuitFiles';
import {
  downloadText,
  formatDate,
  sanitize,
  toEngineCircuit,
  type Circuit,
} from '@/lib/quarks/types';

interface SavedCircuitsPageProps {
  circuits: Circuit[];
  onOpen: (circuit: Circuit) => void;
  onNew: () => void;
  onDelete: (circuit: Circuit) => void;
}

export function SavedCircuitsPage({ circuits, onOpen, onNew, onDelete }: SavedCircuitsPageProps) {
  const [query, setQuery] = useState('');
  const filtered = circuits.filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-8 md:py-10 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            Saved Circuits
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
            All circuits are stored privately in this browser — no account or cloud upload required.
          </p>
        </div>
        <Button onClick={onNew} size="sm" className="gap-1.5" data-testid="button-new-local-circuit">
          <Plus className="h-4 w-4" /> New circuit
        </Button>
      </div>

      {circuits.length > 0 && (
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved circuits…"
            className="h-9 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary/60 focus:outline-none"
          />
        </div>
      )}

      {filtered.length > 0 ? (
        <section className="space-y-2.5">
          {filtered.map((c) => (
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
                  <div className="truncate text-sm font-bold text-foreground">{c.name}</div>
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
              </div>
            </article>
          ))}
        </section>
      ) : (
        <div
          className="rounded-2xl border border-dashed border-border bg-card/50 px-6 py-14 text-center"
          data-testid="empty-circuits"
        >
          <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-xl border border-border bg-secondary/60 text-muted-foreground">
            <HardDrive className="h-5 w-5" />
          </div>
          <h2 className="text-sm font-bold text-foreground">
            {circuits.length ? 'No circuits match your search' : 'No saved circuits yet'}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {circuits.length
              ? 'Try a different search term.'
              : 'Create a new circuit in the Playground and click Save to keep it here.'}
          </p>
          {!circuits.length && (
            <Button size="sm" onClick={onNew} className="mt-4 gap-1.5" data-testid="button-empty-create">
              <Plus className="h-3.5 w-3.5" /> Create a circuit
            </Button>
          )}
        </div>
      )}
    </main>
  );
}
