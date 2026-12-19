import { CircuitBoard, ShieldCheck, Sparkles } from 'lucide-react';

export function AboutPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-5 py-8 md:py-10 space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-semibold text-primary">
          <Sparkles className="h-3.5 w-3.5" /> About QUARKS
        </div>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-foreground">
          Quantum ideas, made tangible.
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground max-w-2xl">
          QUARKS is a local-first quantum circuit simulation and learning platform designed to make quantum computing clear, interactive, and accurate for both beginners and engineers.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <article className="rounded-xl border border-border bg-card p-5 space-y-2">
          <div className="grid h-9 w-9 place-items-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
            <CircuitBoard className="h-4.5 w-4.5" />
          </div>
          <h2 className="text-base font-bold text-foreground">One source of truth</h2>
          <p className="text-xs leading-relaxed text-muted-foreground">
            The circuit diagram, OpenQASM 3 code, Qiskit-style Python view, probability distribution, statevector, and 3D QSphere all stay synchronized with the real QuantumLab C++/WebAssembly engine.
          </p>
        </article>
        <article className="rounded-xl border border-border bg-card p-5 space-y-2">
          <div className="grid h-9 w-9 place-items-center rounded-lg border border-accent/30 bg-accent/10 text-accent">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <h2 className="text-base font-bold text-foreground">Local by design</h2>
          <p className="text-xs leading-relaxed text-muted-foreground">
            No account system, no cloud database, and no remote tracking. Saved circuits and theme settings remain in your browser storage.
          </p>
        </article>
      </div>
    </main>
  );
}
