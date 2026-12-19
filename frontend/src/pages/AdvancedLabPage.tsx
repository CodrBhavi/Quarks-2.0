import { useState } from 'react';
import { ArrowRight, Cpu, FlaskConical, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MAX_QUBITS } from '@/features/circuit/model';
import { MAX_SPARSE_AMPLITUDES, MAX_SPARSE_QUBITS } from '@/services/simulation/SparseStateSimulator';
import { SIMULATOR_MAX_QUBITS } from '@/lib/quarks/types';

interface AdvancedLabPageProps {
  onOpenBernsteinVazirani: (secret: string) => void;
}

export function AdvancedLabPage({ onOpenBernsteinVazirani }: AdvancedLabPageProps) {
  const [secret, setSecret] = useState('10110');
  const isValid = /^[01]{2,27}$/.test(secret);

  return (
    <main className="mx-auto w-full max-w-5xl px-5 py-8 md:py-10 space-y-8">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent/10 px-3 py-1 text-[11px] font-semibold text-accent">
          <FlaskConical className="h-3.5 w-3.5" /> Advanced Lab
        </div>
        <h1 className="mt-3 text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
          Algorithms &amp; High-Qubit Simulation
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          Generate larger editable algorithm circuits and inspect how QUARKS dispatches workloads across its simulation engines.
        </p>
      </div>

      {/* Bernstein-Vazirani Generator */}
      <section
        className="rounded-2xl border border-border bg-card p-6 space-y-4"
        data-testid="bernstein-vazirani-example"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-primary">
          <Sparkles className="h-4 w-4" /> Oracle Algorithm Generator
        </div>
        <div>
          <h2 className="text-lg font-bold text-foreground">Bernstein-Vazirani</h2>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground max-w-xl">
            Enter a hidden binary secret string. QUARKS constructs the exact editable oracle circuit with Hadamard layers, CNOTs, and an ancilla qubit, ready to simulate locally.
          </p>
        </div>

        <div className="max-w-md space-y-1.5">
          <label htmlFor="bv-secret" className="text-xs font-semibold text-foreground">
            Secret bit string ({secret.length} bits → {secret.length + 1} qubits)
          </label>
          <input
            id="bv-secret"
            value={secret}
            maxLength={MAX_QUBITS - 1}
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => setSecret(e.target.value.replace(/[^01]/g, ''))}
            data-testid="input-bv-secret"
            className="h-10 w-full rounded-lg border border-border bg-background px-3 font-mono text-sm tracking-widest text-foreground focus:border-primary/60 focus:outline-none"
          />
          <p className="text-[11px] text-muted-foreground">
            Enter 2 to {MAX_QUBITS - 1} binary digits (0 or 1). 27 bits uses the full {MAX_QUBITS}-qubit editor limit.
          </p>
        </div>

        <Button
          onClick={() => onOpenBernsteinVazirani(secret)}
          disabled={!isValid}
          data-testid="button-open-bv-example"
          className="gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
        >
          Open Bernstein-Vazirani Circuit <ArrowRight className="h-4 w-4" />
        </Button>
      </section>

      {/* Engine Architecture Overview */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-foreground">Simulation Backends</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl border border-border bg-card p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-primary">
              <Cpu className="h-4 w-4" /> Dense C++ / WASM
            </div>
            <div className="font-mono text-sm font-semibold text-foreground">1 – {SIMULATOR_MAX_QUBITS} qubits</div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Exact QuantumLab statevector engine compiled to WebAssembly with full per-gate snapshots and seeded shot sampling.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-accent">
              <Cpu className="h-4 w-4" /> Sparse State Engine
            </div>
            <div className="font-mono text-sm font-semibold text-foreground">Up to {MAX_SPARSE_QUBITS} qubits</div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Tracks only occupied amplitudes (up to {MAX_SPARSE_AMPLITUDES.toLocaleString()}) when circuits exceed the dense limit.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-400">
              <Cpu className="h-4 w-4" /> Product Tensor Sampler
            </div>
            <div className="font-mono text-sm font-semibold text-foreground">Up to {MAX_QUBITS} qubits</div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Automatically factorizes suitable product-state circuits such as large Bernstein-Vazirani oracle runs.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
