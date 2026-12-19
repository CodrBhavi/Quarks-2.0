import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CircuitBoard,
  Cpu,
  FlaskConical,
  Play,
  Sparkles,
} from 'lucide-react';
import { Link } from 'wouter';
import { Button } from '@/components/ui/button';
import {
  PRESETS,
  formatDate,
  gateSymbol,
  type Circuit,
} from '@/lib/quarks/types';

interface HomePageProps {
  circuits: Circuit[];
  recentRuns: number;
  onStartNew: () => void;
  onOpenPreset: (id: string) => void;
}

export function HomePage({ circuits, recentRuns, onStartNew, onOpenPreset }: HomePageProps) {
  const totalGates = circuits.reduce((sum, c) => sum + c.gates.length, 0);
  const latest = circuits.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
  const featuredPresets = PRESETS.filter((p) =>
    ['superposition', 'bell-pair', 'ghz-3', 'interference', 'x-state', 'cnot-demo'].includes(p.id),
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-8 md:py-10 space-y-10">
      {/* Hero Section */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="relative overflow-hidden rounded-2xl border border-border bg-card p-7 md:p-10"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-accent/10 blur-3xl"
        />

        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-semibold text-primary">
            <Cpu className="h-3.5 w-3.5" /> Powered locally by QuantumLab C++ / WebAssembly
          </div>

          <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight text-foreground leading-[1.12]">
            Build quantum circuits.
            <br />
            <span className="text-primary">See real quantum states.</span>
          </h1>

          <p className="mt-3.5 text-sm sm:text-[15px] leading-relaxed text-muted-foreground max-w-xl">
            QUARKS is an interactive quantum circuit simulation and learning platform. Drag gates onto wires, run exact local simulations, inspect OpenQASM 3 and Python, and explore 3D QSphere states — right in your browser.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              onClick={onStartNew}
              data-testid="button-create-circuit"
              className="h-10 gap-2 bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
            >
              <Play className="h-4 w-4 fill-current" />
              Start Experimenting
            </Button>
            <Button asChild variant="outline" size="lg" className="h-10 gap-2 px-5 text-sm font-medium">
              <Link href="/learn" data-testid="button-getting-started">
                <BookOpen className="h-4 w-4 text-accent" />
                Learn Quantum Computing
              </Link>
            </Button>
          </div>
        </div>
      </motion.section>

      {/* Workspace Snapshot */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4" aria-label="Local workspace statistics">
        <div className="rounded-xl border border-border bg-card/80 p-4">
          <div className="text-xs font-medium text-muted-foreground">Saved circuits</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-foreground" data-testid="stat-circuit-count">
            {circuits.length}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">Stored privately in this browser</div>
        </div>
        <div className="rounded-xl border border-border bg-card/80 p-4">
          <div className="text-xs font-medium text-muted-foreground">Total gates placed</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-foreground" data-testid="stat-gate-count">
            {totalGates}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">Across your saved projects</div>
        </div>
        <div className="rounded-xl border border-border bg-card/80 p-4">
          <div className="text-xs font-medium text-muted-foreground">Simulations run</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-foreground" data-testid="stat-run-count">
            {recentRuns}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">Executed locally on QuantumLab</div>
        </div>
      </section>

      {/* Starter Examples */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-foreground">Start with an example</h2>
            <p className="text-xs text-muted-foreground">
              Click any card to open a real, editable circuit directly in the Playground.
            </p>
          </div>
          <Link
            href="/learn"
            data-testid="link-learn-examples"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            All guided exercises <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {featuredPresets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onOpenPreset(preset.id)}
              data-testid={`card-example-${preset.id}`}
              className="group flex flex-col items-start rounded-xl border border-border bg-card p-4 text-left transition-all hover:border-primary/50 hover:bg-secondary/40"
            >
              <div className="mb-3 flex w-full items-center justify-between">
                <div className="flex items-center gap-1">
                  {preset.gates.slice(0, 4).map((g, idx) => (
                    <span
                      key={`${preset.id}-${idx}`}
                      className="rounded-md border border-primary/35 bg-primary/10 px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-primary"
                    >
                      {gateSymbol(g.kind)}
                    </span>
                  ))}
                </div>
                <span className="rounded-full border border-border bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {preset.difficulty}
                </span>
              </div>
              <div className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                {preset.name}
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{preset.detail}</div>
            </button>
          ))}
        </div>
      </section>

      {/* Bottom split: Recent Saved + Advanced Lab */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-border bg-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-foreground">Your saved circuits</h2>
              <p className="text-xs text-muted-foreground">Pick up right where you left off.</p>
            </div>
            <Link
              href="/circuits"
              data-testid="link-all-circuits"
              className="text-xs font-semibold text-primary hover:underline"
            >
              View all
            </Link>
          </div>

          {latest.length > 0 ? (
            <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
              {latest.map((c) => (
                <Link
                  key={c.id}
                  href={`/editor?circuit=${encodeURIComponent(c.id)}`}
                  data-testid={`link-recent-circuit-${c.id}`}
                  className="flex items-center justify-between gap-3 bg-card px-3.5 py-2.5 transition-colors hover:bg-secondary/60"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-border bg-secondary/50 text-primary">
                      <CircuitBoard className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-foreground">{c.name}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {c.qubits}q · {c.gates.length} gates · {formatDate(c.updatedAt)}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-border bg-secondary/20 px-4 py-8 text-center text-xs text-muted-foreground">
              No saved circuits yet. Build one in the Playground and press <strong className="text-foreground">Save</strong>.
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-5 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-accent">
              <Sparkles className="h-3 w-3" /> Advanced Lab
            </div>
            <h2 className="mt-3 text-base font-bold text-foreground">Bernstein-Vazirani &amp; Scaling</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Generate editable oracle circuits up to 28 qubits and explore sparse and tensor-network simulation engines.
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="mt-4 w-full justify-between text-xs">
            <Link href="/lab">
              <span className="flex items-center gap-1.5">
                <FlaskConical className="h-3.5 w-3.5 text-accent" /> Open Advanced Lab
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
