import { useState, type DragEvent, type RefObject } from 'react';
import {
  Activity,
  Plus,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MAX_QUBITS } from '@/features/circuit/model';
import {
  GATE_GROUPS,
  gateAccent,
  gateLabel,
  type Circuit,
  type GateKind,
  type Register,
} from '@/lib/quarks/types';

interface CircuitCanvasProps {
  active: Circuit;
  circuits: Circuit[];
  armed: GateKind | null;
  selected: string | null;
  simulationMode: 'idle' | 'ready' | 'step';
  stepIndex: number;
  savedStatus: string;
  showGrid?: boolean;
  diagramRef: RefObject<SVGSVGElement | null>;
  onSelectGate: (id: string | null) => void;
  onPlaceGate: (kind: GateKind, target: number, column?: number) => void;
  onLoadProject: (id: string) => void;
  onLoadPreset: (id: string) => void;
  onCompactColumns: () => void;
  onAddQubitAt: (index: number, registerId?: string) => void;
  onDeleteQubitAt: (index: number) => void;
  onAddQubitRegisterAt: (index: number) => void;
  onDeleteQubitRegister: (register: Register) => void;
  onAddClassicalBitAt: (index: number, registerId?: string) => void;
  onDeleteClassicalBitAt: (index: number) => void;
  onAddClassicalRegisterAt: (index: number) => void;
  onDeleteClassicalRegister: (register: Register) => void;
}

export function CircuitCanvas({
  active,
  circuits,
  armed,
  selected,
  simulationMode,
  stepIndex,
  savedStatus,
  showGrid = true,
  diagramRef,
  onSelectGate,
  onPlaceGate,
  onLoadProject,
  onLoadPreset,
  onCompactColumns,
  onAddQubitAt,
  onDeleteQubitAt,
  onAddQubitRegisterAt,
  onDeleteQubitRegister,
  onAddClassicalBitAt,
  onDeleteClassicalBitAt,
  onAddClassicalRegisterAt,
  onDeleteClassicalRegister,
}: CircuitCanvasProps) {
  const [zoom, setZoom] = useState(1);
  const [dragHover, setDragHover] = useState<{ qubit: number; column: number } | null>(null);
  const [wireMenu, setWireMenu] = useState<{ kind: 'quantum' | 'classical'; index: number } | null>(null);

  const diagramWidth = Math.max(680, 220 + Math.max(5, ...active.gates.map((g) => g.column + 2)) * 84);
  const orderedGates = active.gates
    .map((gate, index) => ({ gate, index }))
    .sort((a, b) => a.gate.column - b.gate.column || a.index - b.index)
    .map(({ gate }) => gate);

  const wireY = (qubit: number) => 50 + qubit * 64;
  const classicalTop = wireY(active.qubits - 1) + 58;
  const classicalY = (bit: number) => classicalTop + bit * 30;
  const diagramHeight =
    active.classicalBits > 0 ? classicalY(active.classicalBits - 1) + 38 : wireY(active.qubits - 1) + 52;

  const selectedWireRegister = wireMenu
    ? (wireMenu.kind === 'quantum' ? active.quantumRegisters : active.classicalRegisters).find(
        (register) => wireMenu.index >= register.start && wireMenu.index < register.start + register.size,
      )
    : undefined;

  const getCoords = (event: { clientX: number; clientY: number; currentTarget: SVGSVGElement }) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = (event.clientX - rect.left) * (event.currentTarget.viewBox.baseVal.width / rect.width);
    const y = (event.clientY - rect.top) * (event.currentTarget.viewBox.baseVal.height / rect.height);
    const qubit = Math.max(0, Math.min(active.qubits - 1, Math.round((y - 50) / 64)));
    const column = Math.max(0, Math.floor((x - 108) / 84));
    return { qubit, column };
  };

  const handleDrop = (event: DragEvent<SVGSVGElement>) => {
    event.preventDefault();
    setDragHover(null);
    const kind = event.dataTransfer.getData('text/quarks-gate') as GateKind;
    if (!GATE_GROUPS.some((group) => group.gates.includes(kind))) return;
    const coords = getCoords(event);
    if (coords) onPlaceGate(kind, coords.qubit, coords.column);
  };

  const handleDragOver = (event: DragEvent<SVGSVGElement>) => {
    event.preventDefault();
    const coords = getCoords(event);
    if (coords) setDragHover(coords);
  };

  const handleCanvasClick = (event: React.MouseEvent<SVGSVGElement>) => {
    if (!armed) {
      onSelectGate(null);
      setWireMenu(null);
      return;
    }
    const coords = getCoords(event);
    if (coords) onPlaceGate(armed, coords.qubit, coords.column);
  };

  return (
    <div className="flex h-full flex-col bg-background" data-tour="circuit-canvas">
      {/* Canvas header bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-card/40 px-3 py-1.5 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          {savedStatus}
        </span>

        <span className="font-mono text-[11px] text-muted-foreground" data-testid="text-circuit-summary">
          {active.qubits} {active.qubits === 1 ? 'qubit' : 'qubits'} · {active.classicalBits} cbits · {active.gates.length} ops
        </span>

        <div className="flex-1" />

        {circuits.length > 0 && (
          <select
            aria-label="Open a saved circuit"
            value=""
            onChange={(e) => {
              if (e.target.value) onLoadProject(e.target.value);
            }}
            data-testid="select-open-circuit"
            className="h-7 rounded-md border border-border bg-secondary/60 px-2 text-[11px] text-foreground"
          >
            <option value="">Load saved…</option>
            {circuits.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}

        <Button
          variant="ghost"
          size="sm"
          className="h-7 gap-1 px-2 text-[11px] text-muted-foreground"
          onClick={onCompactColumns}
          disabled={active.gates.length === 0}
          data-testid="button-align-gates"
        >
          <Activity className="h-3 w-3" />
          <span className="hidden sm:inline">Compact</span>
        </Button>

        <div className="flex items-center rounded-md border border-border bg-secondary/40">
          <button
            type="button"
            className="grid h-7 w-7 place-items-center text-muted-foreground hover:text-foreground disabled:opacity-40"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(1))))}
            disabled={zoom <= 0.6}
            aria-label="Zoom out"
          >
            <ZoomOut className="h-3 w-3" />
          </button>
          <span className="px-1 font-mono text-[10px] text-muted-foreground w-10 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            className="grid h-7 w-7 place-items-center text-muted-foreground hover:text-foreground disabled:opacity-40"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(1))))}
            disabled={zoom >= 1.5}
            aria-label="Zoom in"
          >
            <ZoomIn className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Wire context menu */}
      {wireMenu && selectedWireRegister && (
        <div
          role="group"
          aria-label={`${wireMenu.kind} wire editing options`}
          data-testid="wire-context-menu"
          className="flex flex-wrap items-center gap-1.5 border-b border-primary/30 bg-primary/8 px-3 py-2 text-xs"
        >
          <span className="font-mono font-semibold text-primary">
            {wireMenu.kind === 'quantum' ? `q[${wireMenu.index}]` : `c[${wireMenu.index}]`}
          </span>
          <span className="text-muted-foreground mr-2">in {selectedWireRegister.name}</span>

          {wireMenu.kind === 'quantum' ? (
            <>
              <Button variant="outline" size="sm" className="h-6 text-[11px]" onClick={() => onAddQubitAt(wireMenu.index, selectedWireRegister.id)} disabled={active.qubits >= MAX_QUBITS} data-testid="button-insert-qubit-before">+ Qubit before</Button>
              <Button variant="outline" size="sm" className="h-6 text-[11px]" onClick={() => onAddQubitAt(wireMenu.index + 1, selectedWireRegister.id)} disabled={active.qubits >= MAX_QUBITS} data-testid="button-insert-qubit-after">+ Qubit after</Button>
              <Button variant="outline" size="sm" className="h-6 text-[11px] text-destructive hover:text-destructive" onClick={() => { onDeleteQubitAt(wireMenu.index); setWireMenu(null); }} disabled={active.qubits <= 1} data-testid="button-delete-selected-qubit">Delete qubit</Button>
              <Button variant="outline" size="sm" className="h-6 text-[11px]" onClick={() => onAddQubitRegisterAt(wireMenu.index + 1)} disabled={active.qubits >= MAX_QUBITS} data-testid="button-insert-register-after">+ Register</Button>
              <Button variant="outline" size="sm" className="h-6 text-[11px] text-destructive hover:text-destructive" onClick={() => { onDeleteQubitRegister(selectedWireRegister); setWireMenu(null); }} disabled={active.quantumRegisters.length <= 1} data-testid="button-delete-selected-register">Delete register</Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" className="h-6 text-[11px]" onClick={() => onAddClassicalBitAt(wireMenu.index, selectedWireRegister.id)} disabled={active.classicalBits >= 16} data-testid="button-insert-classical-before">+ Bit before</Button>
              <Button variant="outline" size="sm" className="h-6 text-[11px]" onClick={() => onAddClassicalBitAt(wireMenu.index + 1, selectedWireRegister.id)} disabled={active.classicalBits >= 16} data-testid="button-insert-classical-after">+ Bit after</Button>
              <Button variant="outline" size="sm" className="h-6 text-[11px] text-destructive hover:text-destructive" onClick={() => { onDeleteClassicalBitAt(wireMenu.index); setWireMenu(null); }} data-testid="button-delete-selected-classical-bit">Delete bit</Button>
              <Button variant="outline" size="sm" className="h-6 text-[11px]" onClick={() => onAddClassicalRegisterAt(wireMenu.index + 1)} disabled={active.classicalBits >= 16} data-testid="button-insert-classical-register-after">+ Register</Button>
              <Button variant="outline" size="sm" className="h-6 text-[11px] text-destructive hover:text-destructive" onClick={() => { onDeleteClassicalRegister(selectedWireRegister); setWireMenu(null); }} data-testid="button-delete-selected-classical-register">Delete register</Button>
            </>
          )}
          <div className="flex-1" />
          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setWireMenu(null)} aria-label="Close wire options" data-testid="button-close-wire-options">
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      {/* Scrollable SVG Circuit Canvas */}
      <div className={`relative flex-1 overflow-auto p-4 ${showGrid ? 'circuit-svg-grid' : ''}`}>
        <div
          className="inline-block rounded-xl border border-border bg-card/85 shadow-sm"
          style={{ minWidth: diagramWidth * zoom }}
        >
          <svg
            ref={diagramRef}
            width={diagramWidth * zoom}
            height={diagramHeight * zoom}
            viewBox={`0 0 ${diagramWidth} ${diagramHeight}`}
            role="img"
            aria-label="Editable quantum circuit diagram"
            onClick={handleCanvasClick}
            onDragOver={handleDragOver}
            onDragLeave={() => setDragHover(null)}
            onDrop={handleDrop}
            data-testid="circuit-canvas"
            className="block select-none"
          >
            {/* Subtle column guide ticks */}
            {Array.from({ length: Math.floor((diagramWidth - 108) / 84) }, (_, col) => (
              <line
                key={`col-${col}`}
                x1={120 + col * 84}
                x2={120 + col * 84}
                y1={20}
                y2={diagramHeight - 16}
                stroke="var(--canvas-grid)"
                strokeWidth="1"
                strokeDasharray="2 5"
              />
            ))}

            {/* Drag hover drop indicator */}
            {dragHover && (
              <rect
                x={120 + dragHover.column * 84 - 22}
                y={wireY(dragHover.qubit) - 22}
                width={44}
                height={44}
                rx={10}
                fill="rgba(255, 90, 54, 0.14)"
                stroke="#FF5A36"
                strokeWidth="1.5"
                strokeDasharray="4 3"
              />
            )}

            {/* Quantum wires */}
            {Array.from({ length: active.qubits }, (_, i) => (
              <g key={`wire-${i}`}>
                <text
                  x="14"
                  y={wireY(i) + 4}
                  className="circuit-wire-label"
                  role="button"
                  tabIndex={0}
                  aria-label={`Manage qubit q[${i}]`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (armed) onPlaceGate(armed, i);
                    else {
                      onSelectGate(null);
                      setWireMenu({ kind: 'quantum', index: i });
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (armed) onPlaceGate(armed, i);
                      else {
                        onSelectGate(null);
                        setWireMenu({ kind: 'quantum', index: i });
                      }
                    }
                  }}
                  data-testid={`wire-qubit-${i}`}
                >
                  q[{i}]
                </text>
                <text x="48" y={wireY(i) + 4} className="font-mono text-[10px] fill-muted-foreground/60">
                  |0⟩
                </text>
                <line x1="72" x2={diagramWidth - 24} y1={wireY(i)} y2={wireY(i)} className="circuit-wire-line" />
                {armed && (
                  <circle
                    cx="92"
                    cy={wireY(i)}
                    r="11"
                    fill="rgba(101, 213, 232, 0.16)"
                    stroke="#65D5E8"
                    strokeWidth="1.25"
                    strokeDasharray="3 2"
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPlaceGate(armed, i);
                    }}
                  />
                )}
              </g>
            ))}

            {/* Classical wires */}
            {Array.from({ length: active.classicalBits }, (_, i) => (
              <g key={`classical-wire-${i}`}>
                <text
                  x="14"
                  y={classicalY(i) + 4}
                  className="circuit-wire-label"
                  role="button"
                  tabIndex={0}
                  aria-label={`Manage classical bit c[${i}]`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectGate(null);
                    setWireMenu({ kind: 'classical', index: i });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectGate(null);
                      setWireMenu({ kind: 'classical', index: i });
                    }
                  }}
                  data-testid={`wire-classical-${i}`}
                >
                  c[{i}]
                </text>
                <line
                  x1="72"
                  x2={diagramWidth - 24}
                  y1={classicalY(i)}
                  y2={classicalY(i)}
                  className="circuit-classical-line"
                />
              </g>
            ))}

            {/* Gate operations */}
            {orderedGates.map((gate, operationIndex) => {
              const x = 120 + gate.column * 84;
              const y = wireY(gate.target);
              const isSelected = gate.id === selected;
              const isCurrentStep = simulationMode === 'step' && operationIndex === stepIndex;
              const accent = gateAccent(gate.kind);

              if (gate.kind === 'CNOT' || gate.kind === 'CZ' || gate.kind === 'SWAP' || gate.kind === 'CCNOT') {
                const controls = gate.kind === 'CCNOT' ? [gate.control ?? 0, gate.control2 ?? 1] : [gate.control ?? 0];
                const controlYs = controls.map(wireY);
                return (
                  <g
                    key={gate.id}
                    className="circuit-gate-group"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectGate(gate.id);
                      setWireMenu(null);
                    }}
                    data-testid={`gate-${gate.kind.toLowerCase()}-${gate.id}`}
                    aria-label={`${gateLabel[gate.kind]} target q${gate.target}`}
                  >
                    {controlYs.map((controlY, index) => (
                      <line
                        key={`link-${index}`}
                        x1={x}
                        x2={x}
                        y1={Math.min(controlY, y)}
                        y2={Math.max(controlY, y)}
                        stroke={accent.stroke}
                        strokeWidth="2"
                      />
                    ))}
                    {gate.kind === 'SWAP' ? (
                      <>
                        {controlYs.map((controlY, index) => (
                          <text key={`swap-${index}`} x={x} y={controlY} className="circuit-gate-text" fill={accent.stroke} fontSize="16">
                            ×
                          </text>
                        ))}
                        <text x={x} y={y} className="circuit-gate-text" fill={accent.stroke} fontSize="16">
                          ×
                        </text>
                      </>
                    ) : (
                      <>
                        {controlYs.map((controlY, index) => (
                          <circle key={`control-${index}`} cx={x} cy={controlY} r="5.5" fill={accent.stroke} />
                        ))}
                        <circle
                          cx={x}
                          cy={y}
                          r="13"
                          fill="hsl(var(--card))"
                          stroke={accent.stroke}
                          strokeWidth="2"
                        />
                        {gate.kind === 'CZ' ? (
                          <text x={x} y={y} className="circuit-gate-text" fill={accent.stroke}>
                            Z
                          </text>
                        ) : (
                          <path d={`M${x - 7} ${y}h14 M${x} ${y - 7}v14`} stroke={accent.stroke} strokeWidth="1.8" />
                        )}
                      </>
                    )}
                    {(isSelected || isCurrentStep) && (
                      <circle
                        cx={x}
                        cy={y}
                        r="22"
                        fill="none"
                        stroke={isCurrentStep ? '#65D5E8' : '#A78BFA'}
                        strokeWidth="1.75"
                        strokeDasharray="4 3"
                      />
                    )}
                  </g>
                );
              }

              if (gate.kind === 'M') {
                const bit = Math.min(gate.classical ?? 0, Math.max(0, active.classicalBits - 1));
                return (
                  <g
                    key={gate.id}
                    className="circuit-gate-group"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectGate(gate.id);
                      setWireMenu(null);
                    }}
                    data-testid={`gate-measure-${gate.id}`}
                    aria-label={`Measure q${gate.target} into c${bit}`}
                  >
                    <line
                      x1={x}
                      x2={x}
                      y1={y + 18}
                      y2={classicalY(bit)}
                      stroke="#F59E0B"
                      strokeWidth="1.4"
                      strokeDasharray="3 3"
                    />
                    <rect
                      x={x - 18}
                      y={y - 18}
                      width="36"
                      height="36"
                      rx="8"
                      fill={accent.fill}
                      stroke={isSelected || isCurrentStep ? '#65D5E8' : accent.stroke}
                      strokeWidth={isSelected || isCurrentStep ? 2.2 : 1.6}
                      className="circuit-gate-box"
                    />
                    <text x={x} y={y} className="circuit-gate-text" fill={accent.stroke}>
                      M
                    </text>
                    <text x={x + 22} y={y - 14} className="circuit-gate-annotation">
                      c{bit}
                    </text>
                  </g>
                );
              }

              if (gate.kind === 'COND_X' || gate.kind === 'COND_Z') {
                const bit = Math.min(gate.conditionBit ?? 0, Math.max(0, active.classicalBits - 1));
                return (
                  <g
                    key={gate.id}
                    className="circuit-gate-group"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectGate(gate.id);
                      setWireMenu(null);
                    }}
                    data-testid={`gate-${gate.kind.toLowerCase()}-${gate.id}`}
                    aria-label={`${gateLabel[gate.kind]} from c${bit}`}
                  >
                    <line
                      x1={x}
                      x2={x}
                      y1={Math.min(classicalY(bit), y + 18)}
                      y2={Math.max(classicalY(bit), y + 18)}
                      stroke={accent.stroke}
                      strokeWidth="1.4"
                      strokeDasharray="3 3"
                    />
                    <rect
                      x={x - 19}
                      y={y - 18}
                      width="38"
                      height="36"
                      rx="8"
                      fill={accent.fill}
                      stroke={isSelected || isCurrentStep ? '#65D5E8' : accent.stroke}
                      strokeWidth={isSelected || isCurrentStep ? 2.2 : 1.6}
                      className="circuit-gate-box"
                    />
                    <text x={x} y={y} className="circuit-gate-text" fill={accent.stroke}>
                      {gate.kind === 'COND_X' ? 'X' : 'Z'}
                    </text>
                    <text x={x} y={y - 24} className="circuit-gate-annotation">
                      c{bit}={gate.conditionValue ?? 1}
                    </text>
                  </g>
                );
              }

              const symbol =
                gate.kind === 'RX'
                  ? 'Rx'
                  : gate.kind === 'RY'
                    ? 'Ry'
                    : gate.kind === 'RZ'
                      ? 'Rz'
                      : gate.kind === 'SDG'
                        ? 'S†'
                        : gate.kind === 'TDG'
                          ? 'T†'
                          : gate.kind;

              return (
                <g
                  key={gate.id}
                  className="circuit-gate-group"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectGate(gate.id);
                    setWireMenu(null);
                  }}
                  data-testid={`gate-${gate.kind.toLowerCase()}-${gate.id}`}
                  aria-label={`${gateLabel[gate.kind]} on qubit ${gate.target}`}
                >
                  <rect
                    x={x - 19}
                    y={y - 18}
                    width="38"
                    height="36"
                    rx="8"
                    fill={accent.fill}
                    stroke={isSelected || isCurrentStep ? '#65D5E8' : accent.stroke}
                    strokeWidth={isSelected || isCurrentStep ? 2.3 : 1.6}
                    className="circuit-gate-box"
                  />
                  <text x={x} y={y} className="circuit-gate-text" fill={accent.stroke}>
                    {symbol}
                  </text>
                  {['RX', 'RY', 'RZ'].includes(gate.kind) && (
                    <text x={x} y={y + 29} className="circuit-gate-annotation">
                      {(((gate.angle ?? Math.PI / 2) * 180) / Math.PI).toFixed(0)}°
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Add qubit / classical bit quick pills */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-7 gap-1 text-[11px] border-dashed"
            onClick={() => onAddQubitAt(active.qubits)}
            disabled={active.qubits >= MAX_QUBITS}
          >
            <Plus className="h-3 w-3" /> Add qubit
          </Button>
          {active.classicalBits === 0 && (
            <Button
              variant="outline"
              size="sm"
              className="h-7 gap-1 text-[11px] border-dashed"
              onClick={() => onAddClassicalBitAt(0)}
              data-testid="button-add-first-classical-bit"
            >
              <Plus className="h-3 w-3" /> Add classical bit
            </Button>
          )}
          <span className="ml-auto hidden sm:inline text-[11px] text-muted-foreground" data-testid="text-keyboard-shortcuts">
            Ctrl/Cmd+S save · Z undo · Delete removes selected gate
          </span>
        </div>

        {/* Friendly empty state when no gates placed */}
        {active.gates.length === 0 && (
          <div
            className="mt-4 rounded-xl border border-dashed border-border bg-card/60 p-5 text-center"
            data-testid="empty-circuit-starters"
          >
            <div className="mx-auto mb-2 inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              <Sparkles className="h-3 w-3" /> Ready to build
            </div>
            <h3 className="text-sm font-bold text-foreground">Drag a gate onto a wire or load a starter circuit</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Every circuit runs locally on the real QuantumLab C++/WebAssembly engine.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3 max-w-xl mx-auto">
              {[
                { id: 'superposition', title: 'Superposition', glyphs: ['H'], detail: '1 qubit · equal 50/50' },
                { id: 'bell-pair', title: 'Bell pair', glyphs: ['H', 'CNOT'], detail: '2 qubits · entangled' },
                { id: 'phase-rotation', title: 'Phase & rotation', glyphs: ['H', 'S', 'Ry'], detail: '1 qubit · phase angle' },
              ].map((starter) => (
                <button
                  key={starter.id}
                  type="button"
                  onClick={() => onLoadPreset(starter.id)}
                  data-testid={`button-start-${starter.id}`}
                  className="flex flex-col items-start rounded-lg border border-border bg-secondary/40 p-3 text-left transition-colors hover:border-primary/50 hover:bg-secondary/80"
                >
                  <div className="mb-1.5 flex items-center gap-1">
                    {starter.glyphs.map((glyph, idx) => (
                      <span
                        key={`${starter.id}-${idx}`}
                        className="rounded border border-primary/35 bg-primary/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary"
                      >
                        {glyph}
                      </span>
                    ))}
                  </div>
                  <strong className="text-xs font-semibold text-foreground">{starter.title}</strong>
                  <span className="text-[11px] text-muted-foreground">{starter.detail}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
