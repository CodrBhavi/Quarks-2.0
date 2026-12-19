import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, BarChart3, Download, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SimulationResult } from '@/features/circuit/types';
import {
  buildDownloadName,
  buildMeasurementCountsCsv,
  buildProbabilityCsv,
  buildStatevectorCsv,
  downloadSvgGraphic,
} from '@/services/storage/circuitFiles';
import { downloadText, sanitize } from '@/lib/quarks/types';

interface SimulationResultsPanelProps {
  result: SimulationResult | null;
  simulationMode: 'idle' | 'ready' | 'step';
  isOutdated?: boolean;
  stepIndex: number;
  gateCount: number;
  shots: number;
  onShotsChange: (shots: number) => void;
  activeTab: 'statevector' | 'histogram';
  onTabChange: (tab: 'statevector' | 'histogram') => void;
  circuitName: string;
  simulationError: string;
  onRun: () => void;
  notify: (message: string, kind?: 'info' | 'success' | 'error') => void;
}

export function SimulationResultsPanel({
  result,
  simulationMode,
  isOutdated = false,
  stepIndex,
  gateCount,
  shots,
  onShotsChange,
  activeTab,
  onTabChange,
  circuitName,
  simulationError,
  onRun,
  notify,
}: SimulationResultsPanelProps) {
  const [topN, setTopN] = useState<number>(64);
  const exportChart = async (chartId: string, suffix: string, format: 'svg' | 'png') => {
    const svg = document.querySelector(`[data-testid="${chartId}"] svg`);
    if (!(svg instanceof SVGSVGElement)) {
      notify('Chart is not available for export yet.', 'error');
      return;
    }
    try {
      await downloadSvgGraphic(svg, `${sanitize(circuitName)}-${suffix}.${format}`, format);
      notify(`${suffix} chart downloaded as ${format.toUpperCase()}.`, 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Chart export failed.', 'error');
    }
  };

  if (simulationError) {
    return (
      <div className="p-4" data-testid="notice-simulation-limit">
        <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-xs text-destructive">
          <div className="font-semibold mb-1">Simulation Error</div>
          <p className="leading-relaxed">{simulationError}</p>
        </div>
      </div>
    );
  }

  if (!result) {
    return (
      <div
        className="flex h-full flex-col items-center justify-center p-6 text-center"
        data-testid="empty-simulation"
      >
        <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl border border-border bg-secondary/50 text-primary">
          <BarChart3 className="h-5 w-5" />
        </div>
        <h3 className="text-sm font-semibold text-foreground">No simulation results yet</h3>
        <p className="mt-1 max-w-sm text-xs text-muted-foreground">
          Add gates to the circuit and click <strong>Run</strong> to compute exact probabilities, statevector amplitudes, and seeded measurement counts via QuantumLab C++/WASM.
        </p>
        <Button size="sm" onClick={onRun} className="mt-4 gap-1.5 text-xs">
          <Play className="h-3.5 w-3.5 fill-current" /> Run simulation
        </Button>
      </div>
    );
  }

  const snapshot =
    result.snapshots.find((item) => item.gateIndex === stepIndex) ??
    result.snapshots.find((item) => item.gateIndex === -1) ??
    result.snapshots[result.snapshots.length - 1];

  const states = result.probabilities.map((state, index) => ({
    ...state,
    amplitude: snapshot?.statevector[index] ?? state.amplitude,
    probability: snapshot?.probabilities[index] ?? state.probability,
  }));

  const displayStates = [...states].sort((a, b) => b.probability - a.probability).slice(0, topN);
  const chartMaxProbability = result.statevector
    ? 1
    : Math.max(0.01, ...displayStates.map((state) => state.probability)) * 1.1;

  const histogram = Object.entries(result.measurementCounts)
    .map(([bitstring, count]) => ({
      bitstring,
      count,
      percentage: (count / result.shots) * 100,
    }))
    .sort((a, b) => b.count - a.count || a.bitstring.localeCompare(b.bitstring));

  const currentResult: SimulationResult = {
    ...result,
    statevector: result.statevector ? states.map((state) => state.amplitude ?? { re: 0, im: 0 }) : null,
    probabilities: states,
  };

  const amplitudeText = (amplitude: { re: number; im: number } | null) =>
    amplitude
      ? `${amplitude.re.toFixed(3)} ${amplitude.im < 0 ? '−' : '+'} ${Math.abs(amplitude.im).toFixed(3)}i`
      : 'Ensemble only';

  return (
    <div className="flex h-full flex-col overflow-y-auto p-3 space-y-3" data-testid="status-simulation">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-lg bg-secondary/60 p-0.5" role="tablist" aria-label="Simulation result views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'statevector'}
            onClick={() => onTabChange('statevector')}
            data-testid="tab-result-statevector"
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              activeTab === 'statevector'
                ? 'bg-background text-primary shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Probabilities &amp; Statevector
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'histogram'}
            onClick={() => onTabChange('histogram')}
            data-testid="tab-result-histogram"
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              activeTab === 'histogram'
                ? 'bg-background text-primary shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Measurement Counts
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px]">
          <label className="flex items-center gap-1.5 text-muted-foreground">
            <span>Shots:</span>
            <input
              id="shot-count"
              type="number"
              min="1"
              max="10000"
              value={shots}
              onChange={(e) => onShotsChange(Math.min(10000, Math.max(1, Number(e.target.value) || 1)))}
              data-testid="input-shot-count"
              className="h-7 w-18 rounded-md border border-border bg-background px-1.5 font-mono text-[11px] text-foreground"
            />
          </label>
          <span className="hidden lg:inline-flex items-center rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
            {simulationMode === 'step' ? `Step ${Math.max(0, stepIndex + 1)}/${gateCount}` : `${result.metadata.elapsedMs.toFixed(1)} ms`}
          </span>
        </div>
      </div>

      {/* Outdated banner */}
      {isOutdated && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 text-[11px] text-amber-300"
        >
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            Circuit modified — updating results from QuantumLab…
          </span>
          <button type="button" onClick={onRun} className="font-semibold underline hover:text-amber-200">
            Re-run now
          </button>
        </div>
      )}

      {/* Engine Provenance Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-secondary/25 px-3 py-1.5 text-[11px] text-muted-foreground">
        <span>
          <strong className="text-foreground">{result.engine}</strong> ·{' '}
          {result.engine.includes('sparse')
            ? 'Occupied states only'
            : result.engine.includes('tensor-network')
              ? 'Factorized sampled tensor'
              : 'Exact local WASM simulation'}
        </span>
        <div className="flex items-center gap-2">
          {states.length > 8 && (
            <label className="flex items-center gap-1 text-[10.5px]">
              <span>Show</span>
              <select
                value={topN}
                onChange={(e) => setTopN(Number(e.target.value))}
                aria-label="Filter top basis states"
                className="rounded border border-border bg-background px-1 py-0.5 font-mono text-[10px] text-foreground"
              >
                <option value={8}>Top 8</option>
                <option value={16}>Top 16</option>
                <option value={32}>Top 32</option>
                <option value={64}>Top 64</option>
              </select>
            </label>
          )}
          <span className="font-mono text-[10px]">
            {states.length > displayStates.length
              ? `Top ${displayStates.length} of ${states.length.toLocaleString()} states`
              : `${states.length} basis ${states.length === 1 ? 'state' : 'states'}`}
          </span>
        </div>
      </div>

      {activeTab === 'statevector' && (
        <div className="space-y-3" role="tabpanel" data-testid="panel-result-statevector">
          <div className="rounded-xl border border-border bg-card/70 p-2.5" data-testid="chart-statevector">
            <ResponsiveContainer width="100%" height={175}>
              <BarChart data={displayStates} margin={{ top: 8, right: 8, left: -18, bottom: 2 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="bitstring"
                  tickFormatter={(label: string) =>
                    label.length > 10 ? `${label.slice(0, 4)}…${label.slice(-4)}` : `|${label}⟩`
                  }
                  tick={{ fontSize: 10, fill: 'var(--chart-label)' }}
                  axisLine={{ stroke: 'var(--chart-grid)' }}
                />
                <YAxis
                  domain={[0, chartMaxProbability]}
                  tickFormatter={(val: number) => `${Math.round(val * 100)}%`}
                  tick={{ fontSize: 10, fill: 'var(--chart-label)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <ChartTooltip
                  cursor={{ fill: 'rgba(101, 213, 232, 0.08)' }}
                  contentStyle={{
                    backgroundColor: 'hsl(var(--popover))',
                    borderColor: 'hsl(var(--border))',
                    borderRadius: 8,
                    fontSize: 12,
                    color: 'hsl(var(--foreground))',
                  }}
                  formatter={(value: number | string) => [`${(Number(value) * 100).toFixed(2)}%`, 'Probability']}
                  labelFormatter={(label) => `Basis state |${label}⟩`}
                />
                <Bar dataKey="probability" radius={[5, 5, 0, 0]} maxBarSize={48}>
                  {displayStates.map((state) => (
                    <Cell
                      key={state.bitstring}
                      fill={state.probability > 1e-9 ? '#65D5E8' : 'rgba(148, 163, 184, 0.25)'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button variant="outline" size="sm" className="h-7 gap-1 text-[11px]" onClick={() => downloadText(buildDownloadName(circuitName, 'statevector.csv'), buildStatevectorCsv(currentResult), 'text/csv;charset=utf-8')} data-testid="button-export-statevector-csv">
              <Download className="h-3 w-3" /> State CSV
            </Button>
            <Button variant="outline" size="sm" className="h-7 gap-1 text-[11px]" onClick={() => downloadText(buildDownloadName(circuitName, 'probabilities.csv'), buildProbabilityCsv(currentResult), 'text/csv;charset=utf-8')} data-testid="button-export-probability-csv">
              <Download className="h-3 w-3" /> Prob CSV
            </Button>
            <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => void exportChart('chart-statevector', 'probabilities', 'svg')} data-testid="button-export-probability-svg">
              Chart SVG
            </Button>
            <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => void exportChart('chart-statevector', 'probabilities', 'png')} data-testid="button-export-probability-png">
              Chart PNG
            </Button>
          </div>

          <div className="overflow-hidden rounded-xl border border-border">
            <table className="w-full text-left text-xs" aria-label="Statevector amplitude and probability values" data-testid="table-statevector">
              <thead className="bg-secondary/50 text-[10.5px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-semibold">Basis State</th>
                  <th className="px-3 py-2 font-semibold">Amplitude (α)</th>
                  <th className="px-3 py-2 font-semibold text-right">Probability</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono text-[11.5px]">
                {displayStates.map((state) => (
                  <tr
                    key={state.bitstring}
                    data-testid={`row-state-${state.bitstring}`}
                    className={state.probability > 1e-9 ? 'bg-card/60' : 'opacity-50'}
                  >
                    <td className="px-3 py-1.5 font-semibold text-primary">|{state.bitstring}⟩</td>
                    <td className="px-3 py-1.5 text-muted-foreground">{amplitudeText(state.amplitude)}</td>
                    <td className="px-3 py-1.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <div className="hidden sm:block h-1.5 w-16 overflow-hidden rounded-full bg-secondary">
                          <div
                            className="h-full rounded-full bg-accent"
                            style={{ width: `${Math.min(100, state.probability * 100)}%` }}
                          />
                        </div>
                        <span className="w-14 text-right font-semibold text-foreground">
                          {(state.probability * 100).toFixed(2)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'histogram' && (
        <div className="space-y-3" role="tabpanel" data-testid="panel-result-histogram">
          <p className="text-xs text-muted-foreground">
            Seeded measurement samples across {result.shots.toLocaleString()} shots. Counts fluctuate statistically around ideal probabilities.
          </p>
          {histogram.length > 0 ? (
            <div className="rounded-xl border border-border bg-card/70 p-2.5" data-testid="chart-histogram">
              <ResponsiveContainer width="100%" height={185}>
                <BarChart data={histogram} margin={{ top: 8, right: 8, left: -18, bottom: 2 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" vertical={false} />
                  <XAxis
                    dataKey="bitstring"
                    tickFormatter={(label: string) =>
                      label.length > 10 ? `${label.slice(0, 4)}…${label.slice(-4)}` : label
                    }
                    tick={{ fontSize: 10, fill: 'var(--chart-label)' }}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: 'var(--chart-label)' }} axisLine={false} tickLine={false} />
                  <ChartTooltip
                    cursor={{ fill: 'rgba(167, 139, 250, 0.08)' }}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--popover))',
                      borderColor: 'hsl(var(--border))',
                      borderRadius: 8,
                      fontSize: 12,
                      color: 'hsl(var(--foreground))',
                    }}
                    formatter={(value: number | string, _name: string, item) => [
                      `${value} (${Number(item.payload.percentage).toFixed(2)}%)`,
                      'Measured',
                    ]}
                    labelFormatter={(label) => `Outcome ${label}`}
                  />
                  <Bar dataKey="count" fill="#A78BFA" radius={[5, 5, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              No measurement outcomes are available.
            </div>
          )}

          {histogram.length > 0 && (
            <>
              <div className="flex flex-wrap gap-1.5">
                <Button variant="outline" size="sm" className="h-7 gap-1 text-[11px]" onClick={() => downloadText(buildDownloadName(circuitName, 'measurements.csv'), buildMeasurementCountsCsv(result), 'text/csv;charset=utf-8')} data-testid="button-export-measurement-csv">
                  <Download className="h-3 w-3" /> Counts CSV
                </Button>
                <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => void exportChart('chart-histogram', 'measurements', 'svg')} data-testid="button-export-histogram-svg">
                  Chart SVG
                </Button>
                <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => void exportChart('chart-histogram', 'measurements', 'png')} data-testid="button-export-histogram-png">
                  Chart PNG
                </Button>
              </div>
              <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
                {histogram.map((row) => (
                  <div key={row.bitstring} className="flex items-center justify-between bg-card/60 px-3 py-1.5 font-mono text-[11.5px]">
                    <span className="font-semibold text-accent">{row.bitstring}</span>
                    <span className="text-foreground">
                      {row.count} shots <span className="text-muted-foreground">({row.percentage.toFixed(1)}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
