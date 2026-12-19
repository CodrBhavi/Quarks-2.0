import { lazy, Suspense } from 'react';
import { Globe2 } from 'lucide-react';
import type { SimulationResult } from '@/features/circuit/types';

const QSphere = lazy(() => import('@/components/qsphere/QSphere').then((module) => ({ default: module.QSphere })));

interface QSpherePanelProps {
  result: SimulationResult | null;
  stepIndex: number;
  qubits: number;
  pinnedState?: string | null;
  onPinState?: (bitstring: string | null) => void;
}

export function QSpherePanel({ result, stepIndex, qubits, pinnedState = null, onPinState }: QSpherePanelProps) {
  const snapshot =
    result?.snapshots.find((item) => item.gateIndex === stepIndex) ??
    result?.snapshots.find((item) => item.gateIndex === -1) ??
    result?.snapshots[result.snapshots.length - 1];

  const states =
    result?.probabilities.map((state, index) => ({
      ...state,
      amplitude: snapshot?.statevector[index] ?? state.amplitude,
      probability: snapshot?.probabilities[index] ?? state.probability,
    })) ?? [];

  const hasStatevector = Boolean(result?.statevector);
  const norm = states.reduce((sum, state) => sum + state.probability, 0);
  const entropy = states.reduce(
    (sum, state) => (state.probability > 0 ? sum - state.probability * Math.log2(state.probability) : sum),
    0,
  );
  const rankedStates = [...states].sort((a, b) => b.probability - a.probability);
  const supportCount = states.reduce((count, state) => count + Number(state.probability > 1e-9), 0);
  const sphereStates = rankedStates.filter((state) => state.probability > 1e-12).slice(0, 128);
  const inspectorStates = rankedStates.slice(0, 32);
  const averageWeight = states.reduce(
    (sum, state) => sum + state.probability * state.bitstring.split('').filter((bit) => bit === '1').length,
    0,
  );

  if (!hasStatevector) {
    return (
      <div
        className="flex h-full flex-col items-center justify-center p-6 text-center"
        data-testid="empty-qsphere-column"
      >
        <div className="mb-3 grid h-12 w-12 place-items-center rounded-full border border-primary/30 bg-primary/10 text-primary">
          <Globe2 className="h-5 w-5" />
        </div>
        <h3 className="text-sm font-semibold text-foreground">
          {result ? 'Full statevector not expanded' : 'QSphere awaits simulation'}
        </h3>
        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-muted-foreground">
          {result
            ? result.engine.includes('tensor-network')
              ? 'This factorized circuit is sampled without expanding the full 2ⁿ statevector. Inspect sampled probabilities and measurement counts in the Results tab.'
              : 'Mid-circuit measurement produces a classical ensemble rather than a single pure statevector.'
            : 'Run your circuit to explore basis states, amplitude magnitudes, and complex phases in interactive 3D.'}
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto p-3 space-y-3" data-testid="column-qsphere">
      <Suspense
        fallback={
          <div className="grid h-[290px] place-items-center rounded-xl border border-border bg-secondary/20 text-xs text-muted-foreground">
            Loading 3D QSphere renderer…
          </div>
        }
      >
        <QSphere states={sphereStates} />
      </Suspense>

      {/* Diagnostics */}
      <div
        className="grid grid-cols-2 sm:grid-cols-4 gap-2"
        aria-label="State diagnostics"
        data-testid="qsphere-metrics"
      >
        <div className="rounded-lg border border-border bg-secondary/35 p-2">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Norm</div>
          <div className="mt-0.5 font-mono text-xs font-semibold text-foreground">{norm.toFixed(5)}</div>
        </div>
        <div className="rounded-lg border border-border bg-secondary/35 p-2">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Entropy</div>
          <div className="mt-0.5 font-mono text-xs font-semibold text-foreground">{entropy.toFixed(3)} b</div>
        </div>
        <div className="rounded-lg border border-border bg-secondary/35 p-2">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Occupied</div>
          <div className="mt-0.5 font-mono text-xs font-semibold text-foreground">
            {supportCount}/{2 ** qubits > 9999 ? (2 ** qubits).toExponential(0) : 2 ** qubits}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-secondary/35 p-2">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Mean |1⟩</div>
          <div className="mt-0.5 font-mono text-xs font-semibold text-foreground">{averageWeight.toFixed(3)}</div>
        </div>
      </div>

      {/* Basis amplitudes with phase marker */}
      <div className="rounded-xl border border-border overflow-hidden" data-testid="qsphere-state-list">
        <div className="flex items-center justify-between bg-secondary/50 px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
          <span>Basis Amplitudes</span>
          <span>Phase (−π … +π)</span>
        </div>
        <div className="divide-y divide-border max-h-48 overflow-y-auto">
          {inspectorStates.map((state) => {
            const amp = state.amplitude ?? { re: 0, im: 0 };
            const phase = Math.atan2(amp.im, amp.re);
            const pct = ((phase + Math.PI) / (2 * Math.PI)) * 100;
            const isPinned = pinnedState === state.bitstring;
            return (
              <div
                key={state.bitstring}
                onClick={() => onPinState?.(isPinned ? null : state.bitstring)}
                className={`flex items-center justify-between gap-2 px-3 py-1.5 font-mono text-[11px] cursor-pointer transition-colors ${
                  isPinned
                    ? 'bg-[#FF5A36]/14 text-foreground'
                    : state.probability > 1e-9
                      ? 'bg-card/60 hover:bg-secondary/50'
                      : 'opacity-45'
                }`}
              >
                <span className={`font-semibold w-16 shrink-0 ${isPinned ? 'text-[#FF5A36]' : 'text-foreground'}`}>
                  |{state.bitstring}⟩
                </span>
                <span className="text-muted-foreground truncate">
                  {amp.re.toFixed(2)} {amp.im < 0 ? '−' : '+'} {Math.abs(amp.im).toFixed(2)}i
                </span>
                <span className="text-foreground font-semibold w-12 text-right shrink-0">
                  {(state.probability * 100).toFixed(1)}%
                </span>
                <span className="relative h-1.5 w-14 shrink-0 rounded-full bg-gradient-to-r from-red-400 via-emerald-400 to-violet-400 opacity-75">
                  <i
                    className="absolute top-1/2 h-2.5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow"
                    style={{ left: `${pct}%` }}
                  />
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
