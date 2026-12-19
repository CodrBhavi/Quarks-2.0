import { motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, CircuitBoard, Play } from 'lucide-react';
import { Link } from 'wouter';
import { PRESETS, formatDate, gateSymbol, type Circuit } from '@/lib/quarks/types';
import { FADE_UP_ITEM, STAGGER_CONTAINER } from '@/lib/quarks/motion';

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
    ['bell-pair', 'ghz-3', 'superposition', 'x-state', 'cnot-demo', 'interference'].includes(p.id),
  );

  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-12 md:py-20 space-y-20">
      {/* Airy Editorial Hero */}
      <motion.section
        variants={STAGGER_CONTAINER}
        initial="hidden"
        animate="show"
        className="flex flex-col items-center text-center space-y-6"
      >
        <motion.div
          variants={FADE_UP_ITEM}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary/70 px-3.5 py-1 text-[11px] font-medium text-muted-foreground"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-[#FF5A36]" />
          Local QuantumLab C++ / WebAssembly Engine
        </motion.div>

        <motion.h1
          variants={FADE_UP_ITEM}
          className="max-w-3xl text-4xl sm:text-5xl md:text-6xl font-light tracking-[-0.03em] text-foreground leading-[1.08]"
        >
          Quantum circuits,
          <br />
          <span className="font-normal text-muted-foreground">fluid and tangible.</span>
        </motion.h1>

        <motion.p
          variants={FADE_UP_ITEM}
          className="max-w-xl text-sm sm:text-[15.5px] leading-relaxed text-muted-foreground"
        >
          Build circuits directly on the wire, run exact local simulations, and inspect live probabilities, statevectors, OpenQASM 3, and 3D QSphere states — all in your browser.
        </motion.p>

        <motion.div variants={FADE_UP_ITEM} className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onStartNew}
            data-testid="button-create-circuit"
            className="btn-c2-primary inline-flex h-11 items-center gap-2 rounded-full px-6 text-sm font-medium transition-transform active:scale-[0.98]"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Start Experimenting
          </button>
          <Link
            href="/learn"
            data-testid="button-getting-started"
            className="inline-flex h-11 items-center gap-1.5 rounded-full px-5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Learn quantum computing
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </motion.div>

        {/* Big Rounded Interactive Preview Card */}
        <motion.div
          variants={FADE_UP_ITEM}
          className="mt-8 w-full max-w-4xl overflow-hidden rounded-3xl border border-border bg-card p-6 sm:p-8 text-left shadow-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-border">
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 rounded-full bg-[#FF5A36]" />
              <span className="font-mono text-xs font-medium text-foreground">bell_pair.qasm</span>
              <span className="rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
                2 qubits · Entangled
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenPreset('bell-pair')}
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-[#FF5A36] transition-colors"
            >
              Open in Playground <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Minimalist SVG preview of real Bell pair */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-6 items-center pt-6">
            <div className="md:col-span-3 overflow-x-auto">
              <svg viewBox="0 0 360 116" className="w-full h-auto" aria-label="Bell pair circuit preview">
                <text x="6" y="34" className="font-mono text-[11px] fill-muted-foreground">q[0]</text>
                <text x="6" y="88" className="font-mono text-[11px] fill-muted-foreground">q[1]</text>
                <line x1="48" x2="340" y1="30" y2="30" stroke="var(--canvas-wire)" strokeWidth="1.5" />
                <line x1="48" x2="340" y1="84" y2="84" stroke="var(--canvas-wire)" strokeWidth="1.5" />

                {/* Hadamard on q[0] */}
                <rect x="92" y="12" width="36" height="36" rx="9" fill="rgba(255,90,54,0.14)" stroke="#FF5A36" strokeWidth="1.5" />
                <text x="110" y="35" textAnchor="middle" className="font-mono text-[13px] font-bold" fill="#FF5A36">H</text>

                {/* CNOT */}
                <line x1="210" x2="210" y1="30" y2="84" stroke="currentColor" className="text-foreground" strokeWidth="1.8" />
                <circle cx="210" cy="30" r="5" fill="currentColor" className="text-foreground" />
                <circle cx="210" cy="84" r="13" fill="hsl(var(--card))" stroke="currentColor" className="text-foreground" strokeWidth="1.8" />
                <path d="M203 84h14 M210 77v14" stroke="currentColor" className="text-foreground" strokeWidth="1.6" />

                {/* Output state labels */}
                <text x="292" y="24" textAnchor="middle" className="font-mono text-[10px] fill-muted-foreground">(|00⟩ + |11⟩)/√2</text>
              </svg>
            </div>

            <div className="md:col-span-2 space-y-2.5 border-t md:border-t-0 md:border-l border-border pt-4 md:pt-0 md:pl-6">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-muted-foreground">|00⟩</span>
                <div className="mx-3 h-1.5 flex-1 rounded-full bg-secondary overflow-hidden">
                  <div className="h-full w-1/2 rounded-full bg-[#FF5A36]" />
                </div>
                <span className="font-mono font-medium text-foreground">50.0%</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-muted-foreground">|01⟩</span>
                <div className="mx-3 h-1.5 flex-1 rounded-full bg-secondary overflow-hidden" />
                <span className="font-mono text-muted-foreground">0.0%</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-muted-foreground">|10⟩</span>
                <div className="mx-3 h-1.5 flex-1 rounded-full bg-secondary overflow-hidden" />
                <span className="font-mono text-muted-foreground">0.0%</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-muted-foreground">|11⟩</span>
                <div className="mx-3 h-1.5 flex-1 rounded-full bg-secondary overflow-hidden">
                  <div className="h-full w-1/2 rounded-full bg-foreground" />
                </div>
                <span className="font-mono font-medium text-foreground">50.0%</span>
              </div>
              <p className="pt-1 text-[10.5px] text-muted-foreground">
                Verified against QuantumLab C++/WASM engine.
              </p>
            </div>
          </div>
        </motion.div>
      </motion.section>

      {/* Starter Examples Grid */}
      <motion.section
        variants={STAGGER_CONTAINER}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, amount: 0.2 }}
        className="space-y-6"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-light tracking-tight text-foreground">Start with an example</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Open any circuit directly in the Playground to edit, step through, and simulate.
            </p>
          </div>
          <Link
            href="/learn"
            data-testid="link-learn-examples"
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            All guided exercises <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {featuredPresets.map((preset) => (
            <motion.button
              key={preset.id}
              variants={FADE_UP_ITEM}
              type="button"
              onClick={() => onOpenPreset(preset.id)}
              data-testid={`card-example-${preset.id}`}
              className="group flex flex-col items-start rounded-2xl border border-border bg-card p-5 text-left transition-all hover:border-foreground/25 hover:bg-secondary/50"
            >
              <div className="mb-4 flex w-full items-center justify-between">
                <div className="flex items-center gap-1">
                  {preset.gates.slice(0, 4).map((g, idx) => (
                    <span
                      key={`${preset.id}-${idx}`}
                      className="rounded-md border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground"
                    >
                      {gateSymbol(g.kind)}
                    </span>
                  ))}
                </div>
                <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {preset.difficulty}
                </span>
              </div>
              <div className="flex w-full items-center justify-between">
                <span className="text-sm font-semibold text-foreground">{preset.name}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#FF5A36]" />
              </div>
              <div className="mt-1 text-xs text-muted-foreground">{preset.detail}</div>
            </motion.button>
          ))}
        </div>
      </motion.section>

      {/* Local Workspace Strip */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Saved circuits</h2>
            <Link href="/circuits" data-testid="link-all-circuits" className="text-xs text-muted-foreground hover:text-foreground">
              View all
            </Link>
          </div>

          {latest.length > 0 ? (
            <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
              {latest.map((c) => (
                <Link
                  key={c.id}
                  href={`/editor?circuit=${encodeURIComponent(c.id)}`}
                  data-testid={`link-recent-circuit-${c.id}`}
                  className="flex items-center justify-between gap-3 bg-card px-4 py-3 transition-colors hover:bg-secondary/50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CircuitBoard className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">{c.name}</div>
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
            <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-xs text-muted-foreground">
              No saved circuits yet. Build one in the Playground and press Save.
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 flex flex-col justify-between space-y-6">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Circuits</div>
              <div className="mt-1 font-mono text-xl font-medium text-foreground" data-testid="stat-circuit-count">
                {circuits.length}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Gates</div>
              <div className="mt-1 font-mono text-xl font-medium text-foreground" data-testid="stat-gate-count">
                {totalGates}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Runs</div>
              <div className="mt-1 font-mono text-xl font-medium text-foreground" data-testid="stat-run-count">
                {recentRuns}
              </div>
            </div>
          </div>

          <Link
            href="/lab"
            className="flex items-center justify-between rounded-xl border border-border bg-secondary/60 px-4 py-3 text-xs font-medium text-foreground transition-colors hover:border-foreground/25"
          >
            <span>Open Advanced Lab (28q BV)</span>
            <ArrowRight className="h-3.5 w-3.5 text-[#FF5A36]" />
          </Link>
        </div>
      </section>
    </main>
  );
}
