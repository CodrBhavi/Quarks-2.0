import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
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
import { AlertTriangle, BarChart3, Download, List, Play, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MAX_SHOTS } from '@/features/circuit/model';
import type { SimulationResult } from '@/features/circuit/types';
import {
  buildDownloadName,
  buildMeasurementCountsCsv,
  buildProbabilityCsv,
  buildStatevectorCsv,
  downloadSvgGraphic,
} from '@/services/storage/circuitFiles';
import { downloadText, sanitize } from '@/lib/quarks/types';
import type { QuarksPreferences } from '@/lib/quarks/preferences';
import { SPRING_SNAPPY } from '@/lib/quarks/motion';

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
  preferences: QuarksPreferences;
  onUpdatePreferences: (patch: Partial<QuarksPreferences>) => void;
  pinnedState: string | null;
  onPinState: (bitstring: string | null) => void;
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
  preferences,
  onUpdatePreferences,
  pinnedState,
  onPinState,
}: SimulationResultsPanelProps) {
  const [topN, setTopN] = useState<number>(64);
  const [stateQuery, setStateQuery] = useState('');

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

  const snapshot = result
    ? result.snapshots.find((item) => item.gateIndex === stepIndex) ??
      result.snapshots.find((item) => item.gateIndex === -1) ??
      result.snapshots[result.snapshots.length - 1]
    : undefined;

  const states = useMemo(() => {
    if (!result) return [];
    return result.probabilities.map((state, index) => ({
      ...state,
      amplitude: snapshot?.statevector[index] ?? state.amplitude,
      probability: snapshot?.probabilities[index] ?? state.probability,
    }));
  }, [result, snapshot]);

  const filteredStates = useMemo(() => {
    const q = stateQuery.trim().replace(/[^01]/g, '');
    const list = q ? states.filter((s) => s.bitstring.includes(q)) : states;
    const sorted =
      preferences.probSort === 'basis'
        ? [...list].sort((a, b) => a.bitstring.localeCompare(b.bitstring))
        : [...list].sort((a, b) => b.probability - a.probability || a.bitstring.localeCompare(b.bitstring));
    return sorted.slice(0, topN);
  }, [states, stateQuery, preferences.probSort, topN]);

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
        <div className="mb-3 grid h-11 w-11 place-items-center rounded-2xl border border-border bg-secondary text-foreground">
          <BarChart3 className="h-5 w-5" />
        </div>
        <h3 className="text-sm font-medium text-foreground">No simulation results yet</h3>
        <p className="mt-1 max-w-sm text-xs text-muted-foreground">
          Place gates on the wires and press <strong>Run</strong> to compute exact probabilities, statevector amplitudes, and seeded counts via QuantumLab C++/WASM.
        </p>
        <button
          type="button"
          onClick={onRun}
          className="btn-c2-primary mt-4 inline-flex h-8 items-center gap-1.5 rounded-full px-4 text-xs font-medium"
        >
          <Play className="h-3 w-3 fill-current" /> Run simulation
        </button>
      </div>
    );
  }

  const chartMaxProbability = result.statevector
    ? 1
    : Math.max(0.01, ...filteredStates.map((state) => state.probability)) * 1.1;

  const histogram = Object.entries(result.measurementCounts)
    .map(([bitstring, count]) => ({
      bitstring,
      count,
      percentage: (count / result.shots) * 100,
    }))
    .sort((a, b) =>
      preferences.probSort === 'basis'
        ? a.bitstring.localeCompare(b.bitstring)
        : b.count - a.count || a.bitstring.localeCompare(b.bitstring),
    );

  const currentResult: SimulationResult = {
    ...result,
    statevector: result.statevector ? states.map((state) => state.amplitude ?? { re: 0, im: 0 }) : null,
    probabilities: states,
  };

  const amplitudeText = (amplitude: { re: number; im: number } | null) =>
    amplitude
      ? `${amplitude.re.toFixed(3)} ${amplitude.im < 0 ? '−' : '+'} ${Math.abs(amplitude.im).toFixed(3)}i`
      : 'Ensemble only';

  const phaseText = (amplitude: { re: number; im: number } | null) => {
    if (!amplitude) return '—';
    const mag = Math.hypot(amplitude.re, amplitude.im);
    if (mag < 1e-8) return '—';
    const rad = Math.atan2(amplitude.im, amplitude.re);
    return preferences.angleUnit === 'deg' ? `${((rad * 180) / Math.PI).toFixed(1)}°` : `${rad.toFixed(2)} rad`;
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto p-3 space-y-3" data-testid="status-simulation">
      {/* Top Bar: Animated Tabs + Shots */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="relative flex items-center gap-0.5 rounded-full border border-border bg-secondary/70 p-0.5"
          role="tablist"
          aria-label="Simulation result views"
        >
          {(['statevector', 'histogram'] as const).map((tab) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onTabChange(tab)}
                data-testid={`tab-result-${tab}`}
                className={`relative z-10 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="result-tab-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 -z-10 rounded-full bg-background border border-border shadow-xs"
                  />
                )}
                {tab === 'statevector' ? 'Probabilities' : 'Counts'}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          {pinnedState && (
            <button
              type="button"
              onClick={() => onPinState(null)}
              className="inline-flex items-center gap-1 rounded-full border border-[#FF5A36]/40 bg-[#FF5A36]/12 px-2 py-0.5 font-mono text-[10px] font-medium text-[#FF5A36]"
            >
              Pinned |{pinnedState}⟩ <X className="h-2.5 w-2.5" />
            </button>
          )}
          <label className="flex items-center gap-1.5 text-muted-foreground">
            <span>Shots</span>
            <input
              id="shot-count"
              type="number"
              min="1"
              max={MAX_SHOTS}
              value={shots}
              onChange={(e) => onShotsChange(Math.min(MAX_SHOTS, Math.max(1, Math.trunc(Number(e.target.value)) || 1)))}
              data-testid="input-shot-count"
              className="h-7 w-16 rounded-lg border border-border bg-background px-2 font-mono text-[11px] text-foreground"
            />
          </label>
          <span className="hidden sm:inline-flex items-center rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[10px] text-muted-foreground">
            {simulationMode === 'step' ? `Step ${Math.max(0, stepIndex + 1)}/${gateCount}` : `${result.metadata.elapsedMs.toFixed(1)} ms`}
          </span>
        </div>
      </div>

      {/* Outdated results banner */}
      {isOutdated && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-[#FF5A36]/40 bg-[#FF5A36]/10 px-3 py-1.5 text-[11px] text-[#FF5A36]"
        >
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            Circuit changed — re-running via QuantumLab…
          </span>
          <button type="button" onClick={onRun} className="font-semibold underline">
            Run now
          </button>
        </div>
      )}

      {/* Compact Control Strip: View Mode, Sort, Phase, Search, Top-N */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-secondary/40 px-2.5 py-1.5 text-[11px]">
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Bars / List Toggle */}
          <div className="flex items-center rounded-lg border border-border bg-background p-0.5">
            <button
              type="button"
              onClick={() => onUpdatePreferences({ probView: 'bars' })}
              aria-label="Chart view"
              aria-pressed={preferences.probView === 'bars'}
              className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium flex items-center gap-1 transition-colors ${
                preferences.probView === 'bars' ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <BarChart3 className="h-3 w-3" /> Bars
            </button>
            <button
              type="button"
              onClick={() => onUpdatePreferences({ probView: 'list' })}
              aria-label="List view"
              aria-pressed={preferences.probView === 'list'}
              className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium flex items-center gap-1 transition-colors ${
                preferences.probView === 'list' ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <List className="h-3 w-3" /> List
            </button>
          </div>

          <button
            type="button"
            onClick={() => onUpdatePreferences({ probSort: preferences.probSort === 'desc' ? 'basis' : 'desc' })}
            className="rounded-lg border border-border bg-background px-2 py-1 text-[10px] font-medium text-muted-foreground hover:text-foreground"
          >
            Sort: <strong className="text-foreground">{preferences.probSort === 'desc' ? 'Prob ↓' : 'Basis ↑'}</strong>
          </button>

          <button
            type="button"
            onClick={() => onUpdatePreferences({ showPhase: !preferences.showPhase })}
            className={`rounded-lg border px-2 py-1 text-[10px] font-medium transition-colors ${
              preferences.showPhase
                ? 'border-[#FF5A36]/40 bg-[#FF5A36]/10 text-[#FF5A36]'
                : 'border-border bg-background text-muted-foreground hover:text-foreground'
            }`}
          >
            Phase {preferences.showPhase ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {states.length > 4 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
              <input
                value={stateQuery}
                onChange={(e) => setStateQuery(e.target.value)}
                placeholder="Filter bits…"
                aria-label="Filter basis states by bitstring"
                className="h-6 w-24 rounded-md border border-border bg-background pl-6 pr-2 font-mono text-[10px] text-foreground placeholder:text-muted-foreground focus:border-[#FF5A36] focus:outline-none"
              />
            </div>
          )}
          {states.length > 8 && (
            <select
              value={topN}
              onChange={(e) => setTopN(Number(e.target.value))}
              aria-label="Top basis states"
              className="h-6 rounded-md border border-border bg-background px-1.5 font-mono text-[10px] text-foreground"
            >
              <option value={8}>Top 8</option>
              <option value={16}>Top 16</option>
              <option value={32}>Top 32</option>
              <option value={64}>Top 64</option>
            </select>
          )}
        </div>
      </div>

      {activeTab === 'statevector' && (
        <motion.div
          key="panel-prob"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
          className="space-y-3"
          role="tabpanel"
          data-testid="panel-result-statevector"
        >
          {preferences.probView === 'bars' && (
            <div className="rounded-xl border border-border bg-card p-2.5" data-testid="chart-statevector">
              <ResponsiveContainer width="100%" height={175}>
                <BarChart data={filteredStates} margin={{ top: 8, right: 8, left: -18, bottom: 2 }}>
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
                    cursor={{ fill: 'rgba(255, 90, 54, 0.08)' }}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--popover))',
                      borderColor: 'var(--surface-hairline)',
                      borderRadius: 10,
                      fontSize: 12,
                      color: 'hsl(var(--foreground))',
                    }}
                    formatter={(value: number | string) => [`${(Number(value) * 100).toFixed(2)}%`, 'Probability']}
                    labelFormatter={(label) => `Basis state |${label}⟩ (click bar to pin)`}
                  />
                  <Bar
                    dataKey="probability"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={48}
                    isAnimationActive={!preferences.reduceMotion}
                    animationDuration={280}
                    onClick={(data) => {
                      const bs = (data as unknown as { bitstring?: string })?.bitstring;
                      if (bs) onPinState(pinnedState === bs ? null : bs);
                    }}
                    className="cursor-pointer"
                  >
                    {filteredStates.map((state) => {
                      const isPinned = pinnedState === state.bitstring;
                      const fill = isPinned
                        ? '#FF5A36'
                        : state.probability > 1e-9
                          ? 'hsl(var(--foreground) / 0.85)'
                          : 'hsl(var(--muted-foreground) / 0.2)';
                      return <Cell key={state.bitstring} fill={fill} />;
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            <Button variant="outline" size="sm" className="h-7 gap-1 text-[11px]" onClick={() => downloadText(buildDownloadName(circuitName, 'statevector.csv'), buildStatevectorCsv(currentResult), 'text/csv;charset=utf-8')} data-testid="button-export-statevector-csv">
              <Download className="h-3 w-3" /> State CSV
            </Button>
            <Button variant="outline" size="sm" className="h-7 gap-1 text-[11px]" onClick={() => downloadText(buildDownloadName(circuitName, 'probabilities.csv'), buildProbabilityCsv(currentResult), 'text/csv;charset=utf-8')} data-testid="button-export-probability-csv">
              <Download className="h-3 w-3" /> Prob CSV
            </Button>
            <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => void exportChart('chart-statevector', 'probabilities', 'svg')} data-testid="button-export-probability-svg">
              SVG
            </Button>
            <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => void exportChart('chart-statevector', 'probabilities', 'png')} data-testid="button-export-probability-png">
              PNG
            </Button>
          </div>

          <div className="overflow-hidden rounded-xl border border-border">
            <table className="w-full text-left text-xs" aria-label="Statevector amplitude and probability values" data-testid="table-statevector">
              <thead className="bg-secondary/60 text-[10px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-semibold">Basis</th>
                  <th className="px-3 py-2 font-semibold">Amplitude</th>
                  {preferences.showPhase && <th className="px-3 py-2 font-semibold">Phase</th>}
                  <th className="px-3 py-2 font-semibold text-right">Probability</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono text-[11.5px]">
                {filteredStates.map((state) => {
                  const isPinned = pinnedState === state.bitstring;
                  return (
                    <tr
                      key={state.bitstring}
                      data-testid={`row-state-${state.bitstring}`}
                      onClick={() => onPinState(isPinned ? null : state.bitstring)}
                      className={`cursor-pointer transition-colors ${
                        isPinned
                          ? 'bg-[#FF5A36]/12 text-foreground'
                          : state.probability > 1e-9
                            ? 'bg-card hover:bg-secondary/50'
                            : 'opacity-45 hover:opacity-75'
                      }`}
                    >
                      <td className={`px-3 py-1.5 font-semibold ${isPinned ? 'text-[#FF5A36]' : 'text-foreground'}`}>
                        |{state.bitstring}⟩
                      </td>
                      <td className="px-3 py-1.5 text-muted-foreground">{amplitudeText(state.amplitude)}</td>
                      {preferences.showPhase && (
                        <td className="px-3 py-1.5 text-muted-foreground">{phaseText(state.amplitude)}</td>
                      )}
                      <td className="px-3 py-1.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <div className="hidden sm:block h-1.5 w-16 overflow-hidden rounded-full bg-secondary">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${isPinned ? 'bg-[#FF5A36]' : 'bg-foreground/80'}`}
                              style={{ width: `${Math.min(100, state.probability * 100)}%` }}
                            />
                          </div>
                          <span className="w-14 text-right font-semibold text-foreground">
                            {(state.probability * 100).toFixed(2)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {activeTab === 'histogram' && (
        <motion.div
          key="panel-counts"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
          className="space-y-3"
          role="tabpanel"
          data-testid="panel-result-histogram"
        >
          <p className="text-xs text-muted-foreground">
            Seeded samples across {result.shots.toLocaleString()} shots from {result.engine}.
          </p>
          {histogram.length > 0 ? (
            <div className="rounded-xl border border-border bg-card p-2.5" data-testid="chart-histogram">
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
                    cursor={{ fill: 'rgba(255, 90, 54, 0.08)' }}
                    contentStyle={{
                      backgroundColor: 'hsl(var(--popover))',
                      borderColor: 'var(--surface-hairline)',
                      borderRadius: 10,
                      fontSize: 12,
                      color: 'hsl(var(--foreground))',
                    }}
                    formatter={(value: number | string, _name: string, item) => [
                      `${value} (${Number(item.payload.percentage).toFixed(2)}%)`,
                      'Measured',
                    ]}
                    labelFormatter={(label) => `Outcome ${label}`}
                  />
                  <Bar
                    dataKey="count"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={48}
                    isAnimationActive={!preferences.reduceMotion}
                    animationDuration={280}
                  >
                    {histogram.map((row) => (
                      <Cell
                        key={row.bitstring}
                        fill={pinnedState === row.bitstring ? '#FF5A36' : 'hsl(var(--foreground) / 0.85)'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
              No measurement outcomes available.
            </div>
          )}

          {histogram.length > 0 && (
            <>
              <div className="flex flex-wrap gap-1.5">
                <Button variant="outline" size="sm" className="h-7 gap-1 text-[11px]" onClick={() => downloadText(buildDownloadName(circuitName, 'measurements.csv'), buildMeasurementCountsCsv(result), 'text/csv;charset=utf-8')} data-testid="button-export-measurement-csv">
                  <Download className="h-3 w-3" /> Counts CSV
                </Button>
                <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => void exportChart('chart-histogram', 'measurements', 'svg')} data-testid="button-export-histogram-svg">
                  SVG
                </Button>
                <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => void exportChart('chart-histogram', 'measurements', 'png')} data-testid="button-export-histogram-png">
                  PNG
                </Button>
              </div>
              <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
                {histogram.map((row) => (
                  <div
                    key={row.bitstring}
                    onClick={() => onPinState(pinnedState === row.bitstring ? null : row.bitstring)}
                    className={`flex items-center justify-between px-3 py-1.5 font-mono text-[11.5px] cursor-pointer transition-colors ${
                      pinnedState === row.bitstring ? 'bg-[#FF5A36]/12 text-[#FF5A36]' : 'bg-card hover:bg-secondary/50'
                    }`}
                  >
                    <span className="font-semibold">{row.bitstring}</span>
                    <span className="text-foreground">
                      {row.count} <span className="text-muted-foreground">({row.percentage.toFixed(1)}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </motion.div>
      )}
    </div>
  );
}
