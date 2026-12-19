import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  GATE_GROUPS,
  gateAccent,
  gateFullName,
  gateInfo,
  gateLabel,
  gateSymbol,
  type GateKind,
} from '@/lib/quarks/types';

interface GatePaletteProps {
  armed: GateKind | null;
  onArm: (kind: GateKind | null) => void;
}

export function GatePalette({ armed, onArm }: GatePaletteProps) {
  const [query, setQuery] = useState('');

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return GATE_GROUPS;
    return GATE_GROUPS.map((group) => ({
      ...group,
      gates: group.gates.filter(
        (kind) =>
          kind.toLowerCase().includes(q) ||
          gateLabel[kind].toLowerCase().includes(q) ||
          gateFullName[kind].toLowerCase().includes(q) ||
          gateInfo[kind].toLowerCase().includes(q),
      ),
    })).filter((group) => group.gates.length > 0);
  }, [query]);

  return (
    <aside
      aria-label="Gate library"
      className="flex h-full flex-col border-r border-border bg-card/60 select-none"
      data-tour="gate-palette"
    >
      <div className="border-b border-border px-3 py-2.5">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Gate Library
          </h2>
          {armed && (
            <button
              type="button"
              onClick={() => onArm(null)}
              className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary hover:bg-primary/20"
            >
              {gateLabel[armed]}
              <X className="h-2.5 w-2.5" />
            </button>
          )}
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter gates…"
            aria-label="Filter quantum gates"
            data-testid="input-gate-search"
            className="h-8 w-full rounded-lg border border-border bg-background/70 pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground focus:border-primary/60 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear gate filter"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {filteredGroups.map((group) => (
          <section key={group.id}>
            <div className="mb-1.5 px-1">
              <div className="text-[11px] font-semibold text-foreground">{group.title}</div>
              <div className="text-[10px] text-muted-foreground">{group.subtitle}</div>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {group.gates.map((kind) => {
                const isArmed = armed === kind;
                const accent = gateAccent(kind);
                return (
                  <Tooltip key={kind} delayDuration={250}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        draggable
                        onDragStart={(e) => e.dataTransfer.setData('text/quarks-gate', kind)}
                        onClick={() => onArm(isArmed ? null : kind)}
                        aria-pressed={isArmed}
                        data-testid={`tool-gate-${kind.toLowerCase()}`}
                        className={`group flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left transition-all cursor-grab active:cursor-grabbing ${
                          isArmed
                            ? 'border-primary bg-primary/15 ring-1 ring-primary/50 text-foreground'
                            : 'border-border bg-secondary/40 hover:border-primary/40 hover:bg-secondary/80 text-foreground'
                        }`}
                      >
                        <span
                          className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border font-mono text-[11px] font-bold ${accent.badge}`}
                        >
                          {gateSymbol(kind)}
                        </span>
                        <span className="truncate text-[11.5px] font-medium">
                          {kind === 'M' ? 'Meas' : kind === 'COND_X' ? 'Cond X' : kind === 'COND_Z' ? 'Cond Z' : kind === 'SDG' ? 'S†' : kind === 'TDG' ? 'T†' : kind}
                        </span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="max-w-[220px] p-2.5">
                      <div className="font-semibold text-xs text-foreground">
                        {kind} — {gateFullName[kind]}
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
                        {gateInfo[kind]}
                      </p>
                      <p className="mt-1.5 text-[10px] font-medium text-primary">
                        Drag onto a wire or click to place
                      </p>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          </section>
        ))}

        {filteredGroups.length === 0 && (
          <div className="py-6 text-center text-xs text-muted-foreground">
            No gates match “{query}”.
          </div>
        )}
      </div>

      <div className="border-t border-border bg-background/40 px-3 py-2 text-[10.5px] leading-relaxed text-muted-foreground">
        {armed ? (
          <span className="text-primary font-medium">
            Click any qubit wire to place <strong>{gateLabel[armed]}</strong>. Press Esc to cancel.
          </span>
        ) : (
          <span>
            Drag a gate onto a wire, or click a gate then click a wire. Click <code>q[i]</code> /{' '}
            <code>c[i]</code> to edit registers.
          </span>
        )}
      </div>
    </aside>
  );
}
