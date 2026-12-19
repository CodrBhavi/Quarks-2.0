import { Copy, SlidersHorizontal, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { MAX_QUBITS } from '@/features/circuit/model';
import {
  gateAccent,
  gateFullName,
  gateInfo,
  gateLabel,
  gateSymbol,
  type Circuit,
  type Gate,
} from '@/lib/quarks/types';

interface SelectionInspectorProps {
  active: Circuit;
  selectedGate: Gate | undefined;
  onUpdateGate: (patch: Partial<Gate>) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export function SelectionInspector({
  active,
  selectedGate,
  onUpdateGate,
  onDuplicate,
  onDelete,
}: SelectionInspectorProps) {
  if (!selectedGate) {
    return (
      <div className="flex h-full flex-col justify-between p-4" data-testid="empty-gate-selection">
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-secondary/20 px-4 py-8 text-center">
          <div className="mb-3 grid h-10 w-10 place-items-center rounded-full border border-border bg-card text-muted-foreground">
            <SlidersHorizontal className="h-4 w-4" />
          </div>
          <h3 className="text-xs font-semibold text-foreground">No gate selected</h3>
          <p className="mt-1 max-w-[200px] text-[11.5px] leading-relaxed text-muted-foreground">
            Click any gate on the circuit canvas to inspect its role and edit qubits, angles, or conditions.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-border bg-secondary/30 p-2.5 text-center">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Qubits</div>
            <div className="mt-0.5 font-mono text-xs font-semibold text-foreground" data-testid="text-qubit-count">
              {active.qubits}/{MAX_QUBITS}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Cbits</div>
            <div className="mt-0.5 font-mono text-xs font-semibold text-foreground">
              {active.classicalBits}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Ops</div>
            <div className="mt-0.5 font-mono text-xs font-semibold text-foreground">
              {active.gates.length}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const accent = gateAccent(selectedGate.kind);
  const angleDeg = Number((((selectedGate.angle ?? Math.PI / 2) * 180) / Math.PI).toFixed(1));

  return (
    <div className="flex h-full flex-col overflow-y-auto p-3.5 space-y-4">
      <div className="flex items-start gap-3 rounded-lg border border-border bg-secondary/35 p-3">
        <div
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border font-mono text-sm font-bold ${accent.badge}`}
        >
          {gateSymbol(selectedGate.kind)}
        </div>
        <div className="min-w-0">
          <div className="text-xs font-bold text-foreground">{gateFullName[selectedGate.kind]}</div>
          <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
            {gateInfo[selectedGate.kind]}
          </div>
        </div>
      </div>

      <div className="space-y-3 text-xs">
        <label className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground font-medium">Operation</span>
          <span className="font-mono font-semibold text-foreground">{gateLabel[selectedGate.kind]}</span>
        </label>

        <label className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground font-medium">Target qubit</span>
          <select
            value={selectedGate.target}
            onChange={(e) => onUpdateGate({ target: Number(e.target.value) })}
            data-testid="select-gate-target"
            className="h-8 w-24 rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground"
          >
            {Array.from({ length: active.qubits }, (_, index) => (
              <option key={index} value={index}>
                q[{index}]
              </option>
            ))}
          </select>
        </label>

        {(selectedGate.kind === 'CNOT' || selectedGate.kind === 'CZ' || selectedGate.kind === 'SWAP') && (
          <label className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground font-medium">Control qubit</span>
            <select
              value={selectedGate.control ?? 0}
              onChange={(e) => onUpdateGate({ control: Number(e.target.value) })}
              data-testid="select-gate-control"
              className="h-8 w-24 rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground"
            >
              {Array.from({ length: active.qubits }, (_, index) => (
                <option key={index} value={index} disabled={index === selectedGate.target}>
                  q[{index}]
                </option>
              ))}
            </select>
          </label>
        )}

        {selectedGate.kind === 'CCNOT' && (
          <>
            <label className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground font-medium">First control</span>
              <select
                value={selectedGate.control ?? 0}
                onChange={(e) => onUpdateGate({ control: Number(e.target.value) })}
                data-testid="select-gate-control"
                className="h-8 w-24 rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground"
              >
                {Array.from({ length: active.qubits }, (_, index) => (
                  <option
                    key={index}
                    value={index}
                    disabled={index === selectedGate.target || index === selectedGate.control2}
                  >
                    q[{index}]
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground font-medium">Second control</span>
              <select
                value={selectedGate.control2 ?? 1}
                onChange={(e) => onUpdateGate({ control2: Number(e.target.value) })}
                data-testid="select-gate-control2"
                className="h-8 w-24 rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground"
              >
                {Array.from({ length: active.qubits }, (_, index) => (
                  <option
                    key={index}
                    value={index}
                    disabled={index === selectedGate.target || index === selectedGate.control}
                  >
                    q[{index}]
                  </option>
                ))}
              </select>
            </label>
          </>
        )}

        {(selectedGate.kind === 'RX' || selectedGate.kind === 'RY' || selectedGate.kind === 'RZ') && (
          <div className="space-y-2 rounded-lg border border-border bg-secondary/25 p-2.5">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground font-medium">Rotation angle</span>
              <span className="font-mono text-xs text-primary">
                {angleDeg}° ({(selectedGate.angle ?? Math.PI / 2).toFixed(2)} rad)
              </span>
            </div>
            <Slider
              min={-360}
              max={360}
              step={15}
              value={[angleDeg]}
              onValueChange={([deg]) => onUpdateGate({ angle: (deg * Math.PI) / 180 })}
            />
            <div className="flex items-center justify-between gap-2 pt-1">
              <input
                type="number"
                min="-360"
                max="360"
                step="15"
                value={angleDeg}
                onChange={(e) => onUpdateGate({ angle: (Number(e.target.value) * Math.PI) / 180 })}
                data-testid="input-gate-angle"
                aria-label="Rotation angle in degrees"
                className="h-7 w-24 rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground"
              />
              <div className="flex gap-1">
                {[45, 90, 180].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => onUpdateGate({ angle: (deg * Math.PI) / 180 })}
                    className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground hover:border-primary/50 hover:text-foreground"
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {selectedGate.kind === 'M' && (
          <label className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground font-medium">Classical bit</span>
            <select
              value={selectedGate.classical ?? 0}
              onChange={(e) => onUpdateGate({ classical: Number(e.target.value) })}
              data-testid="select-measure-bit"
              className="h-8 w-24 rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground"
            >
              {Array.from({ length: Math.max(1, active.classicalBits) }, (_, index) => (
                <option key={index} value={index}>
                  c[{index}]
                </option>
              ))}
            </select>
          </label>
        )}

        {(selectedGate.kind === 'COND_X' || selectedGate.kind === 'COND_Z') && (
          <>
            <label className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground font-medium">Condition bit</span>
              <select
                value={selectedGate.conditionBit ?? 0}
                onChange={(e) => onUpdateGate({ conditionBit: Number(e.target.value) })}
                data-testid="select-condition-bit"
                className="h-8 w-24 rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground"
              >
                {Array.from({ length: active.classicalBits }, (_, index) => (
                  <option key={index} value={index}>
                    c[{index}]
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground font-medium">Apply when equals</span>
              <select
                value={selectedGate.conditionValue ?? 1}
                onChange={(e) => onUpdateGate({ conditionValue: Number(e.target.value) as 0 | 1 })}
                data-testid="select-condition-value"
                className="h-8 w-24 rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground"
              >
                <option value={0}>0</option>
                <option value={1}>1</option>
              </select>
            </label>
          </>
        )}

        <label className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground font-medium">Column position</span>
          <input
            type="number"
            min="0"
            value={selectedGate.column}
            onChange={(e) => onUpdateGate({ column: Math.max(0, Number(e.target.value)) })}
            data-testid="input-gate-column"
            className="h-8 w-24 rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground"
          />
        </label>
      </div>

      <div className="flex gap-2 pt-2 border-t border-border">
        <Button
          variant="outline"
          size="sm"
          className="flex-1 h-8 gap-1.5 text-xs"
          onClick={onDuplicate}
          data-testid="button-duplicate-gate"
        >
          <Copy className="h-3.5 w-3.5" /> Duplicate
        </Button>
        <Button
          variant="destructive"
          size="sm"
          className="flex-1 h-8 gap-1.5 text-xs"
          onClick={onDelete}
          data-testid="button-delete-gate"
        >
          <Trash2 className="h-3.5 w-3.5" /> Delete
        </Button>
      </div>
    </div>
  );
}
