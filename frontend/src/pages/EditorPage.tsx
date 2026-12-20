import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { BarChart3, Code2, Globe2, SlidersHorizontal } from 'lucide-react';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable';
import { GatePalette } from '@/components/editor/GatePalette';
import { EditorToolbar } from '@/components/editor/EditorToolbar';
import { CircuitCanvas } from '@/components/editor/CircuitCanvas';
import { SimulationResultsPanel } from '@/components/editor/SimulationResultsPanel';
import { CodePanel } from '@/components/editor/CodePanel';
import { SelectionInspector } from '@/components/editor/SelectionInspector';
import { QSpherePanel } from '@/components/editor/QSpherePanel';
import { ShortcutSheet } from '@/components/editor/ShortcutSheet';
import { GuidedTour } from '@/components/onboarding/GuidedTour';
import type { QuarksPreferences } from '@/lib/quarks/preferences';
import { SPRING_SNAPPY } from '@/lib/quarks/motion';
import { simulateCircuit } from '@/services/simulation/SimulationAdapter';
import { MAX_QASM_SOURCE_LENGTH, parseOpenQasm } from '@/services/codegen/parseOpenQasm';
import { buildCircuitExportRows, downloadSvgGraphic } from '@/services/storage/circuitFiles';
import { supabase } from '@/lib/supabase/client';
import {
  recordExperiment,
  saveProjectContent,
} from '@/services/projects/supabaseProjectRepository';
import type { EditingMode } from '@/services/projects/projectRecords';
import {
  addClassicalRegister as addEngineClassicalRegister,
  addQuantumRegister as addEngineQuantumRegister,
  deleteClassicalRegister as deleteEngineClassicalRegister,
  deleteQuantumRegister as deleteEngineQuantumRegister,
  insertClassicalBit as insertEngineClassicalBit,
  insertQubit as insertEngineQubit,
  MAX_QUBITS,
  removeClassicalBit as removeEngineClassicalBit,
  removeQubit as removeEngineQubit,
} from '@/features/circuit/model';
import type { Circuit as EngineCircuit, SimulationResult } from '@/features/circuit/types';
import {
  DRAFT_KEY,
  TOUR_KEY,
  codeFor,
  createCircuit,
  downloadText,
  fromEngineCircuit,
  gateUsesUiClassicalBit,
  gateUsesUiQubit,
  makeId,
  makePreset,
  sanitize,
  saveCircuits,
  simulatorLimitMessage,
  toEngineCircuit,
  type Circuit,
  type Gate,
  type GateKind,
  type Register,
} from '@/lib/quarks/types';

interface EditorPageProps {
  circuits: Circuit[];
  setCircuits: (items: Circuit[]) => void;
  active: Circuit;
  setActive: (circuit: Circuit) => void;
  notify: (message: string, kind?: 'info' | 'success' | 'error') => void;
  onRunRecorded: () => void;
  resolvedTheme: 'light' | 'dark';
  preferences: QuarksPreferences;
  onUpdatePreferences: (patch: Partial<QuarksPreferences>) => void;
  userId: string;
}

type BottomTab = 'results' | 'code' | 'inspector' | 'qsphere';

export function EditorPage({
  circuits,
  setCircuits,
  active,
  setActive,
  notify,
  onRunRecorded,
  resolvedTheme,
  preferences,
  onUpdatePreferences,
  userId,
}: EditorPageProps) {
  const [editorLocation] = useLocation();
  const [selected, setSelected] = useState<string | null>(null);
  const [armed, setArmed] = useState<GateKind | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [leftCollapsed, setLeftCollapsed] = useState(() => {
    try { return localStorage.getItem('quarks.panel.left') === 'collapsed'; } catch { return false; }
  });
  const [rightCollapsed, setRightCollapsed] = useState(() => {
    try { return localStorage.getItem('quarks.panel.right') === 'collapsed'; } catch { return false; }
  });
  const [pinnedState, setPinnedState] = useState<string | null>(null);
  const [codeTab, setCodeTab] = useState<'qasm' | 'python'>('qasm');
  const [qasmDrafts, setQasmDrafts] = useState<Record<string, { text: string; base: string }>>({});
  const [resultTab, setResultTab] = useState<'statevector' | 'histogram'>('statevector');
  const [bottomTab, setBottomTab] = useState<BottomTab>('results');
  const [rightTab, setRightTab] = useState<'inspector' | 'code' | 'qsphere'>('inspector');
  const [simulation, setSimulation] = useState<'idle' | 'ready' | 'step'>('idle');
  const [stepIndex, setStepIndex] = useState(-1);
  const [simulationResult, setSimulationResult] = useState<SimulationResult | null>(null);
  const [shots, setShots] = useState(1024);
  const [isRunning, setIsRunning] = useState(false);
  const [isAutoUpdating, setIsAutoUpdating] = useState(false);
  const [simulationError, setSimulationError] = useState('');
  const [savedStatus, setSavedStatus] = useState('Draft saved locally');
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [clipboardGate, setClipboardGate] = useState<Gate | null>(null);
  const [tourOpen, setTourOpen] = useState(() => {
    try {
      return localStorage.getItem(TOUR_KEY) !== '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try { localStorage.setItem('quarks.panel.left', leftCollapsed ? 'collapsed' : 'open'); } catch { /* ignore */ }
  }, [leftCollapsed]);
  useEffect(() => {
    try { localStorage.setItem('quarks.panel.right', rightCollapsed ? 'collapsed' : 'open'); } catch { /* ignore */ }
  }, [rightCollapsed]);

  const diagramRef = useRef<SVGSVGElement>(null);
  const runningRef = useRef(false);
  const loadedQuery = useRef('');
  const history = useRef<Circuit[]>([]);
  const future = useRef<Circuit[]>([]);

  const selectedGate = active.gates.find((g) => g.id === selected);
  const editingMode: EditingMode =
    rightTab === 'code' ? (codeTab === 'python' ? 'python' : 'qasm') : 'visual';
  const generatedCode = useMemo(() => codeFor(active, codeTab), [active, codeTab]);
  const qasmDraft = qasmDrafts[active.id];
  const code = codeTab === 'qasm' ? qasmDraft?.text ?? generatedCode : generatedCode;
  const qasmValidation = useMemo(() => {
    if (codeTab !== 'qasm') return { valid: false, message: '' };
    try {
      parseOpenQasm(code, active.name);
      return { valid: true, message: qasmDraft && qasmDraft.base !== generatedCode
        ? 'The visual circuit changed since editing began. Apply replaces its operations.'
        : 'Valid OpenQASM subset.' };
    } catch (error) {
      return { valid: false, message: error instanceof Error ? error.message : 'Invalid OpenQASM.' };
    }
  }, [code, codeTab, active.name, qasmDraft, generatedCode]);

  const clearQasmDraft = () => setQasmDrafts((drafts) => {
    const next = { ...drafts };
    delete next[active.id];
    return next;
  });
  const changeCode = (text: string) => {
    if (codeTab !== 'qasm') return;
    setQasmDrafts((drafts) => ({
      ...drafts,
      [active.id]: { text, base: drafts[active.id]?.base ?? generatedCode },
    }));
  };
  const applyCode = () => {
    try {
      const parsed = fromEngineCircuit(parseOpenQasm(code, active.name));
      snapshot({ ...parsed, id: active.id });
      clearQasmDraft();
      setSelected(null);
      notify('OpenQASM applied to the circuit.', 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Invalid OpenQASM.', 'error');
    }
  };

  const closeTour = () => {
    setTourOpen(false);
    try {
      localStorage.setItem(TOUR_KEY, '1');
    } catch {
      /* ignore storage errors */
    }
  };

  // Handle query params (?circuit=, ?example=, ?new=1)
  useEffect(() => {
    const params = new URLSearchParams(editorLocation.split('?')[1] ?? '');
    const requestedCircuit = params.get('circuit');
    const requestedExample = params.get('example');
    const createNew = params.get('new') === '1';
    const requestKey = requestedCircuit
      ? `circuit:${requestedCircuit}`
      : requestedExample
        ? `example:${requestedExample}`
        : createNew
          ? 'new:1'
          : '';
    if (!requestKey || requestKey === loadedQuery.current) return;
    if (requestedCircuit) {
      const found = circuits.find((c) => c.id === requestedCircuit);
      if (found) {
        setActive(found);
        setSelected(null);
        loadedQuery.current = requestKey;
      }
    } else if (requestedExample) {
      setActive(makePreset(requestedExample));
      setSelected(null);
      loadedQuery.current = requestKey;
    } else if (createNew) {
      setActive(createCircuit());
      setSelected(null);
      loadedQuery.current = requestKey;
    }
  }, [editorLocation, circuits, setActive]);

  useEffect(() => {
    setSimulation('idle');
    setSimulationResult(null);
    setStepIndex(-1);
    setSelected(null);
  }, [active.id]);

  // Persist draft locally (protects unsaved work during navigation or a lost session)
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(active));
    } catch {
      setSavedStatus('Draft storage unavailable');
    }
  }, [active]);

  // Autosave the canonical circuit to the signed-in account
  const lastAutosave = useRef('');
  useEffect(() => {
    const client = supabase;
    if (!userId || !client) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const signature = JSON.stringify(active);
      if (signature === lastAutosave.current) return;
      setSavedStatus('Saving to your account…');
      void saveProjectContent(client, {
        id: active.id,
        name: active.name,
        circuit: active,
        editingMode,
      })
        .then(() => {
          if (cancelled) return;
          lastAutosave.current = signature;
          setSavedStatus(
            `Autosaved · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          );
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          setSavedStatus('Autosave failed');
          void error;
        });
    }, 900);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [active, editingMode, userId]);

  const persistExperiment = async (result: SimulationResult) => {
    const client = supabase;
    if (!client || !userId) return;
    try {
      await saveProjectContent(client, {
        id: active.id,
        name: active.name,
        circuit: active,
        editingMode,
      });
      await recordExperiment(client, {
        projectId: active.id,
        circuit: active,
        configuration: { shots },
        result,
      });
    } catch {
      notify('Simulation finished, but the experiment history could not be saved.', 'error');
    }
  };

  const snapshot = useCallback(
    (next: Circuit) => {
      history.current = [...history.current.slice(-39), active];
      future.current = [];
      setActive({ ...next, updatedAt: new Date().toISOString() });
      setSimulation('idle');
      setSimulationResult(null);
    },
    [active, setActive],
  );

  // Live automatic preview via real QuantumLab C++/WASM engine
  useEffect(() => {
    let cancelled = false;
    if (!active.gates.length) {
      setSimulationResult(null);
      setSimulation('idle');
      setStepIndex(-1);
      setSimulationError('');
      return;
    }
    setSimulationResult(null);
    setSimulation('idle');
    setSimulationError('');
    if (active.qubits > MAX_QUBITS) {
      setSimulationError(simulatorLimitMessage);
      return;
    }
    const timer = window.setTimeout(() => {
      setIsAutoUpdating(true);
      void simulateCircuit({ circuit: toEngineCircuit(active), shots })
        .then((result) => {
          if (cancelled) return;
          setSimulationResult(result);
          setSimulation('ready');
          setStepIndex(active.gates.length - 1);
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          setSimulationError(error instanceof Error ? error.message : 'Live simulation could not update.');
        })
        .finally(() => {
          if (!cancelled) setIsAutoUpdating(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      setIsAutoUpdating(false);
    };
  }, [active.id, active.qubits, active.classicalBits, active.gates, active.quantumRegisters, active.classicalRegisters, shots]);

  const pushGate = (kind: GateKind, target: number, column?: number) => {
    const safeTarget = Math.max(0, Math.min(active.qubits - 1, target));
    if (kind === 'M' && active.classicalBits < 1) {
      notify('Add a classical bit before placing a measurement.', 'error');
      return;
    }
    if ((kind === 'COND_X' || kind === 'COND_Z') && active.classicalBits < 1) {
      notify('Add a classical bit before placing a conditional gate.', 'error');
      return;
    }
    const nextColumn = column ?? Math.max(0, ...active.gates.map((g) => g.column + 1));
    let gate: Gate = { id: makeId(), kind, target: safeTarget, column: nextColumn };
    if (['CNOT', 'CZ', 'SWAP'].includes(kind)) {
      if (active.qubits < 2) {
        notify(`${kind} needs at least two qubits. Add a qubit first.`, 'error');
        return;
      }
      gate = { ...gate, control: safeTarget === 0 ? 1 : 0 };
    }
    if (kind === 'CCNOT') {
      if (active.qubits < 3) {
        notify('CCNOT needs three qubits. Add more qubits first.', 'error');
        return;
      }
      const controls = Array.from({ length: active.qubits }, (_, index) => index).filter((i) => i !== safeTarget);
      gate = { ...gate, control: controls[0] ?? 0, control2: controls[1] ?? 1 };
    }
    if (kind === 'M') gate.classical = Math.min(safeTarget, Math.max(0, active.classicalBits - 1));
    if (kind === 'RX' || kind === 'RY' || kind === 'RZ') gate.angle = Math.PI / 2;
    if (kind === 'COND_X' || kind === 'COND_Z') {
      gate.conditionBit = 0;
      gate.conditionValue = 1;
    }
    snapshot({ ...active, gates: [...active.gates, gate] });
    setSelected(gate.id);
    setRightTab('inspector');
    setArmed(null);
  };

  const undo = () => {
    const prev = history.current.pop();
    if (!prev) return;
    future.current.push(active);
    setActive(prev);
    setSelected(null);
    setSimulation('idle');
    setSimulationResult(null);
  };

  const redo = () => {
    const next = future.current.pop();
    if (!next) return;
    history.current.push(active);
    setActive(next);
    setSelected(null);
    setSimulation('idle');
    setSimulationResult(null);
  };

  const deleteSelected = () => {
    if (!selectedGate) return;
    const removedKind = selectedGate.kind;
    snapshot({ ...active, gates: active.gates.filter((g) => g.id !== selected) });
    setSelected(null);
    toast(`${removedKind} gate removed`, {
      action: {
        label: 'Undo',
        onClick: () => undo(),
      },
    });
  };

  const duplicateSelected = () => {
    if (!selectedGate) return;
    const copy = { ...selectedGate, id: makeId(), column: selectedGate.column + 1 };
    snapshot({ ...active, gates: [...active.gates, copy] });
    setSelected(copy.id);
  };

  const updateGate = (patch: Partial<Gate>) => {
    if (!selectedGate) return;
    const updated = { ...selectedGate, ...patch };
    if (['CNOT', 'CZ', 'SWAP'].includes(updated.kind) && updated.target === updated.control) {
      notify(`${updated.kind} control and target must be different qubits.`, 'error');
      return;
    }
    if (updated.kind === 'CCNOT' && new Set([updated.target, updated.control, updated.control2]).size !== 3) {
      notify('CCNOT controls and target must be different qubits.', 'error');
      return;
    }
    if (
      (updated.kind === 'M' && (updated.classical ?? -1) >= active.classicalBits) ||
      ((updated.kind === 'COND_X' || updated.kind === 'COND_Z') && (updated.conditionBit ?? -1) >= active.classicalBits)
    ) {
      notify('The selected classical bit is outside the circuit.', 'error');
      return;
    }
    if (['RX', 'RY', 'RZ'].includes(updated.kind) && !Number.isFinite(updated.angle)) {
      notify('Rotation angle must be finite.', 'error');
      return;
    }
    snapshot({ ...active, gates: active.gates.map((g) => (g.id === selected ? updated : g)) });
  };

  const saveDraft = (asNew = false) => {
    const toSave = { ...active, id: asNew ? makeId() : active.id, updatedAt: new Date().toISOString() };
    const items = circuits.filter((c) => c.id !== toSave.id);
    if (saveCircuits([toSave, ...items])) {
      setCircuits([toSave, ...items]);
      setActive(toSave);
    } else {
      notify('Browser storage unavailable. Export the JSON instead.', 'error');
    }
    if (!supabase) {
      setSavedStatus('Saved locally · account storage not configured');
      notify('Circuit saved in this browser only.', 'info');
      return;
    }
    setSavedStatus('Saving to your account…');
    void saveProjectContent(supabase, {
      id: toSave.id,
      name: toSave.name,
      circuit: toSave,
      editingMode,
    })
      .then(() => {
        lastAutosave.current = JSON.stringify(toSave);
        setSavedStatus(
          `Saved · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        );
        notify('Circuit saved to your account.', 'success');
      })
      .catch((error: unknown) => {
        setSavedStatus('Could not save');
        notify(error instanceof Error ? error.message : 'Circuit could not be saved.', 'error');
      });
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable) return;
      if (event.key === '?' && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (event.key === '[' && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        setLeftCollapsed((v) => !v);
      } else if (event.key === ']' && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        setRightCollapsed((v) => !v);
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveDraft();
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'c' && selectedGate) {
        event.preventDefault();
        setClipboardGate({ ...selectedGate });
        notify(`Copied ${selectedGate.kind} gate.`, 'info');
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'v' && clipboardGate) {
        event.preventDefault();
        const nextCol = Math.max(clipboardGate.column + 1, ...active.gates.map((g) => g.column + 1));
        const pasted: Gate = { ...clipboardGate, id: makeId(), column: nextCol };
        snapshot({ ...active, gates: [...active.gates, pasted] });
        setSelected(pasted.id);
        notify(`Pasted ${pasted.kind} gate.`, 'success');
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && selected) {
        event.preventDefault();
        deleteSelected();
      } else if (event.key === 'Escape') {
        setArmed(null);
        setSelected(null);
        setShortcutsOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const editWithEngine = (edit: (circuit: EngineCircuit) => EngineCircuit) => {
    try {
      snapshot(fromEngineCircuit(edit(toEngineCircuit(active))));
      setSelected(null);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Register edit could not be applied.', 'error');
    }
  };

  const addQubitAt = (index: number, registerId?: string) =>
    editWithEngine((circuit) => insertEngineQubit(circuit, index, registerId));
  const deleteQubitAt = (index: number) => {
    if (
      active.gates.some((gate) => gateUsesUiQubit(gate, index)) &&
      !window.confirm(`Delete q[${index}] and gates that use it?`)
    )
      return;
    editWithEngine((circuit) => removeEngineQubit(circuit, index));
  };
  const addQubitRegisterAt = (index: number) =>
    editWithEngine((circuit) => addEngineQuantumRegister(circuit, 1, undefined, index));
  const deleteQubitRegister = (register: Register) => {
    const affected = active.gates.some((gate) =>
      Array.from({ length: register.size }, (_, offset) => gateUsesUiQubit(gate, register.start + offset)).some(Boolean),
    );
    if (affected && !window.confirm(`Delete register ${register.name} and all gates that use it?`)) return;
    editWithEngine((circuit) => deleteEngineQuantumRegister(circuit, register.id));
  };
  const addClassicalBitAt = (index: number, registerId?: string) =>
    editWithEngine((circuit) => insertEngineClassicalBit(circuit, index, registerId));
  const deleteClassicalBitAt = (index: number) => {
    if (
      active.gates.some((gate) => gateUsesUiClassicalBit(gate, index)) &&
      !window.confirm(`Delete c[${index}] and operations that use it?`)
    )
      return;
    editWithEngine((circuit) => removeEngineClassicalBit(circuit, index));
  };
  const addClassicalRegisterAt = (index: number) =>
    editWithEngine((circuit) => addEngineClassicalRegister(circuit, 1, undefined, index));
  const deleteClassicalRegister = (register: Register) => {
    const affected = active.gates.some((gate) =>
      Array.from({ length: register.size }, (_, offset) => gateUsesUiClassicalBit(gate, register.start + offset)).some(Boolean),
    );
    if (affected && !window.confirm(`Delete register ${register.name} and operations that use it?`)) return;
    editWithEngine((circuit) => deleteEngineClassicalRegister(circuit, register.id));
  };

  const runSimulation = async () => {
    if (runningRef.current) return;
    if (!active.gates.length) {
      notify('Add at least one gate before running the simulation.', 'info');
      return;
    }
    if (active.qubits > MAX_QUBITS) {
      setSimulationError(simulatorLimitMessage);
      notify(simulatorLimitMessage, 'error');
      return;
    }
    runningRef.current = true;
    setIsRunning(true);
    setSimulationError('');
    try {
      const result = await simulateCircuit({ circuit: toEngineCircuit(active), shots });
      setSimulationResult(result);
      setResultTab('statevector');
      setBottomTab('results');
      setSimulation('ready');
      setStepIndex(active.gates.length - 1);
      onRunRecorded();
      void persistExperiment(result);
      notify(`Simulation completed in ${result.metadata.elapsedMs.toFixed(1)} ms (${result.engine}).`, 'success');
    } catch (error) {
      setSimulation('idle');
      setSimulationResult(null);
      const message = error instanceof Error ? error.message : 'Simulation could not run.';
      setSimulationError(message);
      notify(message, 'error');
    } finally {
      runningRef.current = false;
      setIsRunning(false);
    }
  };

  const stepBackward = () => {
    if (!simulationResult) {
      notify('Run the circuit before stepping through it.', 'info');
      return;
    }
    setSimulation('step');
    setStepIndex((c) => Math.max(-1, c - 1));
  };

  const stepForward = () => {
    if (!simulationResult) {
      notify('Run the circuit before stepping through it.', 'info');
      return;
    }
    setSimulation('step');
    setStepIndex((c) => Math.min(active.gates.length - 1, c + 1));
  };

  const resetSimulation = () => {
    setSimulation('idle');
    setSimulationResult(null);
    setStepIndex(-1);
    setSelected(null);
  };

  const exportJSON = () => {
    downloadText(`${sanitize(active.name)}.json`, buildCircuitExportRows(toEngineCircuit(active)), 'application/json');
    notify('Circuit JSON exported.', 'success');
  };

  const exportDiagram = async (format: 'svg' | 'png') => {
    if (!diagramRef.current) {
      notify('Circuit diagram is not available for export.', 'error');
      return;
    }
    try {
      await downloadSvgGraphic(
        diagramRef.current,
        `${sanitize(active.name)}-circuit.${format}`,
        format,
        '.circuit-wire-label{fill:#64748b;font:12px monospace}.circuit-wire-line{stroke:#64748b;stroke-width:1.5}.circuit-classical-line{stroke:#0891b2;stroke-width:1.2;stroke-dasharray:5 4}.circuit-gate-text{font:bold 12px monospace;text-anchor:middle;dominant-baseline:central}.circuit-gate-annotation{fill:#64748b;font:10px monospace;text-anchor:middle}',
      );
      notify(`Diagram downloaded as ${format.toUpperCase()}.`, 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Diagram export failed.', 'error');
    }
  };

  const importFile = async (file?: File) => {
    if (!file) return;
    try {
      if (!file.name.toLowerCase().endsWith('.qasm')) {
        throw new Error('Only OpenQASM .qasm import is available in this version.');
      }
      if (file.size > MAX_QASM_SOURCE_LENGTH) {
        throw new Error(`The source file is too large. The limit is ${MAX_QASM_SOURCE_LENGTH / 1024} KiB.`);
      }
      const text = await file.text();
      if (text.length > MAX_QASM_SOURCE_LENGTH) {
        throw new Error(`The source file is too large. The limit is ${MAX_QASM_SOURCE_LENGTH / 1024} KiB.`);
      }
      if (!text.trim()) throw new Error('The source file is empty.');
      if (qasmDraft && qasmDraft.text !== text &&
          !window.confirm('Replace the unapplied OpenQASM draft?')) return;
      setQasmDrafts((drafts) => ({
        ...drafts, [active.id]: { text, base: codeFor(active, 'qasm') },
      }));
      setCodeTab('qasm');
      setRightTab('code');
      setBottomTab('code');
      setRightCollapsed(false);
      setFocusMode(false);
      notify('Source loaded. Review and apply it in the Code panel.', 'info');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not import circuit file.', 'error');
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      notify('Code copied to clipboard.', 'success');
    } catch {
      notify('Clipboard access is unavailable.', 'error');
    }
  };

  const handleSelectGate = (id: string | null) => {
    setSelected(id);
    if (id) setRightTab('inspector');
  };

  return (
    <main
      className="flex h-[calc(100dvh-3.5rem)] flex-col overflow-hidden bg-background"
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes('Files')) event.preventDefault();
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        if (event.dataTransfer.files.length !== 1) {
          notify('Drop one source file at a time.', 'error');
          return;
        }
        void importFile(event.dataTransfer.files[0]);
      }}
    >
      <EditorToolbar
        circuitName={active.name}
        onNameChange={(name) => setActive({ ...active, name })}
        canUndo={history.current.length > 0}
        canRedo={future.current.length > 0}
        onUndo={undo}
        onRedo={redo}
        onSave={saveDraft}
        onImport={(file) => void importFile(file)}
        onExportJson={exportJSON}
        onExportSvg={() => void exportDiagram('svg')}
        onExportPng={() => void exportDiagram('png')}
        onRun={() => void runSimulation()}
        onStop={() => {
          setSimulation('idle');
          setStepIndex(-1);
          setSimulationResult(null);
        }}
        onReset={resetSimulation}
        onStepBack={stepBackward}
        onStepForward={stepForward}
        canStepBack={Boolean(simulationResult?.snapshots.length) && stepIndex > -1}
        canStepForward={Boolean(simulationResult?.snapshots.length) && stepIndex < active.gates.length - 1}
        isRunning={isRunning}
        isAutoUpdating={isAutoUpdating}
        focusMode={focusMode}
        onToggleFocus={() => setFocusMode((f) => !f)}
        onStartTour={() => setTourOpen(true)}
        leftCollapsed={leftCollapsed}
        rightCollapsed={rightCollapsed}
        onToggleLeft={() => setLeftCollapsed((v) => !v)}
        onToggleRight={() => setRightCollapsed((v) => !v)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      {/* Desktop Resizable IDE Layout */}
      <div className="hidden lg:flex flex-1 min-h-0">
        <ResizablePanelGroup direction="horizontal" autoSaveId="quarks-editor-h-v2">
          {!focusMode && !leftCollapsed && (
            <>
              <ResizablePanel defaultSize={18} minSize={14} maxSize={28}>
                <GatePalette armed={armed} onArm={setArmed} />
              </ResizablePanel>
              <ResizableHandle withHandle />
            </>
          )}

          {/* Center: Circuit Canvas + Simulation Results */}
          <ResizablePanel defaultSize={focusMode ? 100 : 54} minSize={36}>
            <ResizablePanelGroup direction="vertical" autoSaveId="quarks-editor-v-v2">
              <ResizablePanel defaultSize={54} minSize={30}>
                <CircuitCanvas
                  active={active}
                  circuits={circuits}
                  armed={armed}
                  selected={selected}
                  simulationMode={simulation}
                  stepIndex={stepIndex}
                  savedStatus={savedStatus}
                  showGrid={preferences.showGrid}
                  diagramRef={diagramRef}
                  onSelectGate={handleSelectGate}
                  onPlaceGate={pushGate}
                  onLoadProject={(id) => {
                    const found = circuits.find((c) => c.id === id);
                    if (found) {
                      setActive(found);
                      setSelected(null);
                    }
                  }}
                  onLoadPreset={(id) => {
                    setActive(makePreset(id));
                    setSelected(null);
                  }}
                  onCompactColumns={() => {
                    const clean = active.gates.map((g, i) => ({ ...g, column: i }));
                    snapshot({ ...active, gates: clean });
                  }}
                  onAddQubitAt={addQubitAt}
                  onDeleteQubitAt={deleteQubitAt}
                  onAddQubitRegisterAt={addQubitRegisterAt}
                  onDeleteQubitRegister={deleteQubitRegister}
                  onAddClassicalBitAt={addClassicalBitAt}
                  onDeleteClassicalBitAt={deleteClassicalBitAt}
                  onAddClassicalRegisterAt={addClassicalRegisterAt}
                  onDeleteClassicalRegister={deleteClassicalRegister}
                />
              </ResizablePanel>
              <ResizableHandle withHandle />
              <ResizablePanel defaultSize={46} minSize={24}>
                <div className="flex h-full flex-col border-t border-border bg-card/50">
                  <SimulationResultsPanel
                    result={simulationResult}
                    simulationMode={simulation}
                    isOutdated={isAutoUpdating}
                    stepIndex={stepIndex}
                    gateCount={active.gates.length}
                    shots={shots}
                    onShotsChange={setShots}
                    activeTab={resultTab}
                    onTabChange={setResultTab}
                    circuitName={active.name}
                    simulationError={simulationError}
                    onRun={() => void runSimulation()}
                    notify={notify}
                    preferences={preferences}
                    onUpdatePreferences={onUpdatePreferences}
                    pinnedState={pinnedState}
                    onPinState={setPinnedState}
                  />
                </div>
              </ResizablePanel>
            </ResizablePanelGroup>
          </ResizablePanel>

          {!focusMode && !rightCollapsed && (
            <>
              <ResizableHandle withHandle />
              {/* Right Panel: Tabbed Inspector / Code / QSphere */}
              <ResizablePanel defaultSize={28} minSize={20} maxSize={42}>
                <aside className="flex h-full flex-col border-l border-border bg-card/60">
                  <div className="relative flex items-center border-b border-border px-2 py-1.5 gap-1" role="tablist">
                    {[
                      { id: 'inspector' as const, label: 'Inspector', icon: SlidersHorizontal },
                      { id: 'code' as const, label: 'Code', icon: Code2 },
                      { id: 'qsphere' as const, label: 'QSphere', icon: Globe2 },
                    ].map(({ id, label, icon: Icon }) => {
                      const isActive = rightTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => setRightTab(id)}
                          className={`relative z-10 flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                            isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="right-panel-tab-pill"
                              transition={SPRING_SNAPPY}
                              className="absolute inset-0 -z-10 rounded-lg bg-secondary border border-border"
                            />
                          )}
                          <Icon className="h-3.5 w-3.5" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex-1 min-h-0 overflow-hidden">
                    {rightTab === 'inspector' && (
                      <SelectionInspector
                        active={active}
                        selectedGate={selectedGate}
                        onUpdateGate={updateGate}
                        onDuplicate={duplicateSelected}
                        onDelete={deleteSelected}
                      />
                    )}
                    {rightTab === 'code' && (
                      <CodePanel
                        codeTab={codeTab}
                        onTabChange={setCodeTab}
                        code={code}
                        onCopy={() => void copyCode()}
                        onDownload={() =>
                          downloadText(`${sanitize(active.name)}.${codeTab === 'qasm' ? 'qasm' : 'py'}`, code)
                        }
                        theme={resolvedTheme}
                        onChange={changeCode}
                        onApply={applyCode}
                        onReset={clearQasmDraft}
                        validation={qasmValidation.message}
                        valid={qasmValidation.valid}
                        dirty={Boolean(qasmDraft && qasmDraft.text !== generatedCode)}
                      />
                    )}
                    {rightTab === 'qsphere' && (
                      <QSpherePanel
                        result={simulationResult}
                        stepIndex={stepIndex}
                        qubits={active.qubits}
                        pinnedState={pinnedState}
                        onPinState={setPinnedState}
                      />
                    )}
                  </div>
                </aside>
              </ResizablePanel>
            </>
          )}
        </ResizablePanelGroup>
      </div>

      {/* Tablet / Mobile Stacked Layout */}
      <div className="flex lg:hidden flex-1 min-h-0 flex-col overflow-y-auto">
        <div className="min-h-[280px] border-b border-border">
          <CircuitCanvas
            active={active}
            circuits={circuits}
            armed={armed}
            selected={selected}
            simulationMode={simulation}
            stepIndex={stepIndex}
            savedStatus={savedStatus}
            diagramRef={diagramRef}
            onSelectGate={handleSelectGate}
            onPlaceGate={pushGate}
            onLoadProject={(id) => {
              const found = circuits.find((c) => c.id === id);
              if (found) {
                setActive(found);
                setSelected(null);
              }
            }}
            onLoadPreset={(id) => {
              setActive(makePreset(id));
              setSelected(null);
            }}
            onCompactColumns={() => {
              const clean = active.gates.map((g, i) => ({ ...g, column: i }));
              snapshot({ ...active, gates: clean });
            }}
            onAddQubitAt={addQubitAt}
            onDeleteQubitAt={deleteQubitAt}
            onAddQubitRegisterAt={addQubitRegisterAt}
            onDeleteQubitRegister={deleteQubitRegister}
            onAddClassicalBitAt={addClassicalBitAt}
            onDeleteClassicalBitAt={deleteClassicalBitAt}
            onAddClassicalRegisterAt={addClassicalRegisterAt}
            onDeleteClassicalRegister={deleteClassicalRegister}
          />
        </div>

        <div className="border-b border-border">
          <GatePalette armed={armed} onArm={setArmed} />
        </div>

        <div className="flex items-center gap-1 border-b border-border bg-card px-2 py-1.5">
          {[
            { id: 'results' as const, label: 'Results', icon: BarChart3 },
            { id: 'inspector' as const, label: 'Inspector', icon: SlidersHorizontal },
            { id: 'code' as const, label: 'Code', icon: Code2 },
            { id: 'qsphere' as const, label: 'QSphere', icon: Globe2 },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setBottomTab(id)}
              className={`flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium ${
                bottomTab === id ? 'bg-primary/14 text-primary' : 'text-muted-foreground'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="min-h-[340px] bg-card/50">
          {bottomTab === 'results' && (
            <SimulationResultsPanel
              result={simulationResult}
              simulationMode={simulation}
              isOutdated={isAutoUpdating}
              stepIndex={stepIndex}
              gateCount={active.gates.length}
              shots={shots}
              onShotsChange={setShots}
              activeTab={resultTab}
              onTabChange={setResultTab}
              circuitName={active.name}
              simulationError={simulationError}
              onRun={() => void runSimulation()}
              notify={notify}
              preferences={preferences}
              onUpdatePreferences={onUpdatePreferences}
              pinnedState={pinnedState}
              onPinState={setPinnedState}
            />
          )}
          {bottomTab === 'inspector' && (
            <SelectionInspector
              active={active}
              selectedGate={selectedGate}
              onUpdateGate={updateGate}
              onDuplicate={duplicateSelected}
              onDelete={deleteSelected}
            />
          )}
          {bottomTab === 'code' && (
            <CodePanel
              codeTab={codeTab}
              onTabChange={setCodeTab}
              code={code}
              onCopy={() => void copyCode()}
              onDownload={() =>
                downloadText(`${sanitize(active.name)}.${codeTab === 'qasm' ? 'qasm' : 'py'}`, code)
              }
              theme={resolvedTheme}
              onChange={changeCode}
              onApply={applyCode}
              onReset={clearQasmDraft}
              validation={qasmValidation.message}
              valid={qasmValidation.valid}
              dirty={Boolean(qasmDraft && qasmDraft.text !== generatedCode)}
            />
          )}
          {bottomTab === 'qsphere' && (
            <QSpherePanel result={simulationResult} stepIndex={stepIndex} qubits={active.qubits} />
          )}
        </div>
      </div>

      <GuidedTour open={tourOpen} onClose={closeTour} />
      <ShortcutSheet open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </main>
  );
}
