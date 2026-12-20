import { generateOpenQasm, generateQiskitPython } from '@/services/codegen/circuitCode';
import { MAX_GATES, MAX_QUBITS } from '@/features/circuit/model';
import { parseCircuitFile } from '@/services/storage/circuitFiles';
import type { Circuit as EngineCircuit } from '@/features/circuit/types';

export type GateKind =
  | 'X'
  | 'Y'
  | 'Z'
  | 'H'
  | 'S'
  | 'SDG'
  | 'T'
  | 'TDG'
  | 'RX'
  | 'RY'
  | 'RZ'
  | 'CNOT'
  | 'CZ'
  | 'SWAP'
  | 'CCNOT'
  | 'M'
  | 'COND_X'
  | 'COND_Z';

export type Gate = {
  id: string;
  kind: GateKind;
  target: number;
  control?: number;
  control2?: number;
  column: number;
  classical?: number;
  angle?: number;
  conditionBit?: number;
  conditionValue?: 0 | 1;
};

export type Register = { id: string; name: string; start: number; size: number };

export type Circuit = {
  schemaVersion: 1;
  id: string;
  name: string;
  qubits: number;
  classicalBits: number;
  quantumRegisters: Register[];
  classicalRegisters: Register[];
  gates: Gate[];
  updatedAt: string;
};

export type Theme = 'light' | 'dark' | 'system';

export const STORE_KEY = 'quarks.local.circuits.v1';
export const DRAFT_KEY = 'quarks.local.draft.v1';
export const TOUR_KEY = 'quarks.onboarding.completed.v1';
export const RUN_COUNT_KEY = 'quarks.run-count';
export const SIMULATOR_MAX_QUBITS = 16;

export const simulatorLimitMessage = `QUARKS supports up to ${MAX_QUBITS} qubits. This circuit exceeds the supported sparse-simulation range.`;

export interface PresetDefinition {
  id: string;
  name: string;
  detail: string;
  difficulty: 'Starter' | 'Beginner' | 'Intermediate';
  qubits: number;
  gates: Omit<Gate, 'id'>[];
  learningGoal?: string;
}

export const PRESETS: PresetDefinition[] = [
  {
    id: 'first-qubit',
    name: 'Your first qubit',
    detail: 'Initial state |0⟩ with measurement',
    difficulty: 'Starter',
    qubits: 1,
    gates: [{ kind: 'M', target: 0, classical: 0, column: 0 }],
    learningGoal: 'Observe a qubit initialized in |0⟩. Running produces 100% probability for |0⟩.',
  },
  {
    id: 'x-state',
    name: 'Apply an X gate',
    detail: 'Bit flip · |0⟩ → |1⟩',
    difficulty: 'Starter',
    qubits: 1,
    gates: [{ kind: 'X', target: 0, column: 0 }],
    learningGoal: 'The Pauli-X gate acts like a classical NOT gate, flipping |0⟩ to |1⟩.',
  },
  {
    id: 'superposition',
    name: 'Superposition with H',
    detail: 'Hadamard · equal amplitudes',
    difficulty: 'Starter',
    qubits: 1,
    gates: [{ kind: 'H', target: 0, column: 0 }],
    learningGoal: 'Hadamard creates an equal superposition (|0⟩ + |1⟩)/√2 with 50% probability each.',
  },
  {
    id: 'double-x',
    name: 'Apply two X gates',
    detail: 'Reversibility · X·X|0⟩ = |0⟩',
    difficulty: 'Starter',
    qubits: 1,
    gates: [
      { kind: 'X', target: 0, column: 0 },
      { kind: 'X', target: 0, column: 1 },
    ],
    learningGoal: 'Quantum gates are reversible. Applying X twice returns the qubit to |0⟩.',
  },
  {
    id: 'cnot-demo',
    name: 'Explore a CNOT circuit',
    detail: 'Controlled NOT with control |1⟩',
    difficulty: 'Beginner',
    qubits: 2,
    gates: [
      { kind: 'X', target: 0, column: 0 },
      { kind: 'CNOT', control: 0, target: 1, column: 1 },
    ],
    learningGoal: 'Setting control q[0] to |1⟩ triggers CNOT to flip target q[1], yielding |11⟩.',
  },
  {
    id: 'bell-pair',
    name: 'Bell pair (Entanglement)',
    detail: 'Entangle two qubits with H + CNOT',
    difficulty: 'Beginner',
    qubits: 2,
    gates: [
      { kind: 'H', target: 0, column: 0 },
      { kind: 'CNOT', target: 1, control: 0, column: 1 },
    ],
    learningGoal: 'H and CNOT entangle q[0] and q[1] into (|00⟩ + |11⟩)/√2 — correlated 50/50 outcomes.',
  },
  {
    id: 'ghz-3',
    name: 'GHZ state (3 qubits)',
    detail: 'Three-qubit entanglement · |000⟩ + |111⟩',
    difficulty: 'Beginner',
    qubits: 3,
    gates: [
      { kind: 'H', target: 0, column: 0 },
      { kind: 'CNOT', control: 0, target: 1, column: 1 },
      { kind: 'CNOT', control: 1, target: 2, column: 2 },
    ],
    learningGoal: 'Extends the Bell pair to three qubits: (|000⟩ + |111⟩)/√2 with 50% |000⟩ and 50% |111⟩.',
  },
  {
    id: 'interference',
    name: 'Quantum interference',
    detail: 'H · Z · H phase-to-bit flip',
    difficulty: 'Beginner',
    qubits: 1,
    gates: [
      { kind: 'H', target: 0, column: 0 },
      { kind: 'Z', target: 0, column: 1 },
      { kind: 'H', target: 0, column: 2 },
    ],
    learningGoal: 'Z flips the phase of |1⟩. The second H turns that phase shift into a deterministic |1⟩.',
  },
  {
    id: 'phase-rotation',
    name: 'Phase & rotation',
    detail: 'S, T†, and an RY rotation',
    difficulty: 'Intermediate',
    qubits: 1,
    gates: [
      { kind: 'H', target: 0, column: 0 },
      { kind: 'S', target: 0, column: 1 },
      { kind: 'TDG', target: 0, column: 2 },
      { kind: 'RY', target: 0, column: 3, angle: Math.PI / 3 },
    ],
    learningGoal: 'Explore how relative phase shifts and continuous Bloch-sphere rotations alter amplitudes.',
  },
  {
    id: 'toffoli',
    name: 'Toffoli (CCNOT)',
    detail: 'Controlled by two qubits',
    difficulty: 'Intermediate',
    qubits: 3,
    gates: [
      { kind: 'H', target: 0, column: 0 },
      { kind: 'X', target: 1, column: 0 },
      { kind: 'CCNOT', control: 0, control2: 1, target: 2, column: 1 },
    ],
    learningGoal: 'Toffoli flips the target only when both control qubits are |1⟩.',
  },
  {
    id: 'classical-condition',
    name: 'Conditional control',
    detail: 'Measure, then conditionally flip',
    difficulty: 'Intermediate',
    qubits: 2,
    gates: [
      { kind: 'H', target: 0, column: 0 },
      { kind: 'M', target: 0, classical: 0, column: 1 },
      { kind: 'COND_X', target: 1, conditionBit: 0, conditionValue: 1, column: 2 },
    ],
    learningGoal: 'Demonstrates classical feed-forward: measuring q[0] conditionally triggers X on q[1].',
  },
];

export const gateInfo: Record<GateKind, string> = {
  H: 'Creates an equal superposition when applied to |0⟩.',
  X: 'Flips |0⟩ to |1⟩ and |1⟩ to |0⟩ (quantum NOT).',
  Y: 'Rotates by π around the Y axis, flipping state and phase.',
  Z: 'Changes the phase of the |1⟩ component by −1.',
  S: 'Applies a quarter-turn (π/2) phase shift to |1⟩.',
  SDG: 'Inverse S gate: applies a −π/2 phase shift to |1⟩.',
  T: 'Applies an eighth-turn (π/4) phase shift to |1⟩.',
  TDG: 'Inverse T gate: applies a −π/4 phase shift to |1⟩.',
  RX: 'Rotates the qubit around the X axis by an editable angle.',
  RY: 'Rotates the qubit around the Y axis by an editable angle.',
  RZ: 'Rotates the qubit around the Z axis by an editable angle.',
  CNOT: 'Flips the target qubit when the control qubit is |1⟩.',
  CZ: 'Applies a Z phase flip when both qubits are |1⟩.',
  SWAP: 'Exchanges the quantum states of two qubits.',
  CCNOT: 'Toffoli gate: flips the target when both controls are |1⟩.',
  M: 'Measures a qubit and stores the classical result in c[i].',
  COND_X: 'Applies X if the chosen classical bit matches the condition.',
  COND_Z: 'Applies Z if the chosen classical bit matches the condition.',
};

export const gateFullName: Record<GateKind, string> = {
  H: 'Hadamard Gate',
  X: 'Pauli-X Gate',
  Y: 'Pauli-Y Gate',
  Z: 'Pauli-Z Gate',
  S: 'Phase (S) Gate',
  SDG: 'S-Dagger Gate',
  T: 'T (π/8) Gate',
  TDG: 'T-Dagger Gate',
  RX: 'Rotation X',
  RY: 'Rotation Y',
  RZ: 'Rotation Z',
  CNOT: 'Controlled NOT',
  CZ: 'Controlled Z',
  SWAP: 'SWAP Gate',
  CCNOT: 'Toffoli (CCNOT)',
  M: 'Measurement',
  COND_X: 'Conditional X',
  COND_Z: 'Conditional Z',
};

export type GateCategory = 'single' | 'rotation' | 'multi' | 'classical';

export const GATE_GROUPS: { id: GateCategory; title: string; subtitle: string; gates: GateKind[] }[] = [
  { id: 'single', title: 'Single-qubit', subtitle: 'Superposition, bit & phase flips', gates: ['H', 'X', 'Y', 'Z', 'S', 'T', 'SDG', 'TDG'] },
  { id: 'rotation', title: 'Rotation gates', subtitle: 'Parameterized angles (rad / deg)', gates: ['RX', 'RY', 'RZ'] },
  { id: 'multi', title: 'Multi-qubit', subtitle: 'Entanglement & qubit routing', gates: ['CNOT', 'CZ', 'SWAP', 'CCNOT'] },
  { id: 'classical', title: 'Classical', subtitle: 'Measurement & feed-forward', gates: ['M', 'COND_X', 'COND_Z'] },
];

export const gateCategoryOf = (kind: GateKind): GateCategory => {
  if (['RX', 'RY', 'RZ'].includes(kind)) return 'rotation';
  if (['CNOT', 'CZ', 'SWAP', 'CCNOT'].includes(kind)) return 'multi';
  if (['M', 'COND_X', 'COND_Z'].includes(kind)) return 'classical';
  return 'single';
};

export const gateAccent = (kind: GateKind): { stroke: string; fill: string; text: string; badge: string } => {
  const cat = gateCategoryOf(kind);
  if (cat === 'classical') {
    return {
      stroke: '#FF5A36',
      fill: 'rgba(255, 90, 54, 0.14)',
      text: '#FF5A36',
      badge: 'border-[#FF5A36]/40 bg-[#FF5A36]/12 text-[#FF5A36]',
    };
  }
  if (cat === 'multi') {
    return {
      stroke: '#FAFAFA',
      fill: 'rgba(250, 250, 250, 0.08)',
      text: '#FAFAFA',
      badge: 'border-foreground/25 bg-foreground/8 text-foreground',
    };
  }
  if (cat === 'rotation') {
    return {
      stroke: '#D4D4D8',
      fill: 'rgba(212, 212, 216, 0.10)',
      text: '#E4E4E7',
      badge: 'border-foreground/20 bg-secondary text-foreground',
    };
  }
  if (kind === 'H') {
    return {
      stroke: '#FF5A36',
      fill: 'rgba(255, 90, 54, 0.12)',
      text: '#FF5A36',
      badge: 'border-[#FF5A36]/35 bg-[#FF5A36]/10 text-[#FF5A36]',
    };
  }
  return {
    stroke: '#A3A3A3',
    fill: 'rgba(255, 255, 255, 0.05)',
    text: '#FAFAFA',
    badge: 'border-border bg-secondary text-foreground',
  };
};

export const gateLabel: Record<GateKind, string> = {
  X: 'X / NOT',
  Y: 'Y',
  Z: 'Z',
  H: 'H',
  S: 'S',
  SDG: 'S†',
  T: 'T',
  TDG: 'T†',
  RX: 'RX',
  RY: 'RY',
  RZ: 'RZ',
  CNOT: 'CNOT',
  CZ: 'CZ',
  SWAP: 'SWAP',
  CCNOT: 'CCNOT',
  M: 'MEASURE',
  COND_X: 'Cond X',
  COND_Z: 'Cond Z',
};

export function gateSymbol(kind: GateKind): string {
  if (kind === 'M') return 'M';
  if (kind === 'SDG') return 'S†';
  if (kind === 'TDG') return 'T†';
  if (kind === 'CNOT') return '⊕';
  if (kind === 'SWAP') return '×';
  if (kind === 'CCNOT') return '⊙';
  if (kind === 'COND_X') return 'Xc';
  if (kind === 'COND_Z') return 'Zc';
  if (kind === 'RX') return 'Rx';
  if (kind === 'RY') return 'Ry';
  if (kind === 'RZ') return 'Rz';
  return kind;
}

export function gateUsesUiQubit(gate: Gate, qubit: number): boolean {
  if (gate.kind === 'M') return gate.target === qubit;
  if (gate.kind === 'CNOT' || gate.kind === 'CZ' || gate.kind === 'SWAP') {
    return gate.target === qubit || gate.control === qubit;
  }
  if (gate.kind === 'CCNOT') {
    return gate.target === qubit || gate.control === qubit || gate.control2 === qubit;
  }
  return gate.target === qubit;
}

export function gateUsesUiClassicalBit(gate: Gate, bit: number): boolean {
  return gate.kind === 'M'
    ? gate.classical === bit
    : (gate.kind === 'COND_X' || gate.kind === 'COND_Z') && gate.conditionBit === bit;
}

export const makeId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const createCircuit = (name = 'Untitled circuit', qubits = 2): Circuit => ({
  schemaVersion: 1,
  id: makeId(),
  name,
  qubits,
  classicalBits: qubits,
  quantumRegisters: [{ id: makeId(), name: 'q', start: 0, size: qubits }],
  classicalRegisters: qubits > 0 ? [{ id: makeId(), name: 'c', start: 0, size: qubits }] : [],
  gates: [],
  updatedAt: new Date().toISOString(),
});

export function toEngineCircuit(circuit: Circuit): EngineCircuit {
  const now = circuit.updatedAt || new Date().toISOString();
  return {
    schemaVersion: 1,
    id: circuit.id,
    name: circuit.name || 'Untitled circuit',
    numQubits: circuit.qubits,
    numClassicalBits: circuit.classicalBits,
    quantumRegisters: circuit.quantumRegisters.map((register) => ({ ...register })),
    classicalRegisters: circuit.classicalRegisters.map((register) => ({ ...register })),
    gates: circuit.gates.map((gate) => {
      if (gate.kind === 'M') {
        return { id: gate.id, type: 'MEASURE', qubit: gate.target, classicalBit: gate.classical ?? 0, column: gate.column };
      }
      if (gate.kind === 'CNOT' || gate.kind === 'CZ' || gate.kind === 'SWAP') {
        return { id: gate.id, type: gate.kind, control: gate.control ?? 0, target: gate.target, column: gate.column };
      }
      if (gate.kind === 'CCNOT') {
        return { id: gate.id, type: 'CCNOT', control1: gate.control ?? 0, control2: gate.control2 ?? 1, target: gate.target, column: gate.column };
      }
      if (gate.kind === 'COND_X' || gate.kind === 'COND_Z') {
        return { id: gate.id, type: gate.kind, target: gate.target, conditionBit: gate.conditionBit ?? 0, conditionValue: gate.conditionValue ?? 1, column: gate.column };
      }
      if (gate.kind === 'RX' || gate.kind === 'RY' || gate.kind === 'RZ') {
        return { id: gate.id, type: gate.kind, target: gate.target, angle: gate.angle ?? Math.PI / 2, column: gate.column };
      }
      return { id: gate.id, type: gate.kind, target: gate.target, column: gate.column };
    }),
    createdAt: now,
    updatedAt: now,
  };
}

export function fromEngineCircuit(circuit: EngineCircuit): Circuit {
  return {
    schemaVersion: 1,
    id: circuit.id,
    name: circuit.name,
    qubits: circuit.numQubits,
    classicalBits: circuit.numClassicalBits,
    quantumRegisters: circuit.quantumRegisters.map((register) => ({ ...register })),
    classicalRegisters: circuit.classicalRegisters.map((register) => ({ ...register })),
    updatedAt: circuit.updatedAt,
    gates: circuit.gates.map((gate) => {
      if (gate.type === 'MEASURE') {
        return { id: gate.id, kind: 'M', target: gate.qubit, classical: gate.classicalBit, column: gate.column };
      }
      if (gate.type === 'CNOT' || gate.type === 'CZ' || gate.type === 'SWAP') {
        return { id: gate.id, kind: gate.type, control: gate.control, target: gate.target, column: gate.column };
      }
      if (gate.type === 'CCNOT') {
        return { id: gate.id, kind: 'CCNOT', control: gate.control1, control2: gate.control2, target: gate.target, column: gate.column };
      }
      if (gate.type === 'COND_X' || gate.type === 'COND_Z') {
        return { id: gate.id, kind: gate.type, target: gate.target, conditionBit: gate.conditionBit, conditionValue: gate.conditionValue, column: gate.column };
      }
      if (gate.type === 'RX' || gate.type === 'RY' || gate.type === 'RZ') {
        return { id: gate.id, kind: gate.type, target: gate.target, angle: gate.angle, column: gate.column };
      }
      return { id: gate.id, kind: gate.type, target: gate.target, column: gate.column };
    }),
  };
}

export function normalizeUiCircuit(value: unknown): Circuit | null {
  if (typeof value !== 'object' || value === null) return null;
  const item = value as Partial<Circuit>;
  if (
    item.schemaVersion !== 1 ||
    typeof item.id !== 'string' ||
    typeof item.name !== 'string' ||
    !Number.isInteger(item.qubits) ||
    !Number.isInteger(item.classicalBits) ||
    !Array.isArray(item.gates)
  ) {
    return null;
  }
  const qubits = item.qubits as number;
  const classicalBits = item.classicalBits as number;
  if (qubits < 1 || qubits > MAX_QUBITS || classicalBits < 0 || classicalBits > 16) return null;
  if ((item.gates as unknown[]).length > MAX_GATES) return null;
  if (Array.isArray(item.quantumRegisters) && item.quantumRegisters.length > qubits) return null;
  if (Array.isArray(item.classicalRegisters) && item.classicalRegisters.length > classicalBits) return null;
  const quantumRegisters =
    Array.isArray(item.quantumRegisters) && item.quantumRegisters.length
      ? item.quantumRegisters
      : [{ id: makeId(), name: 'q', start: 0, size: qubits }];
  const classicalRegisters =
    Array.isArray(item.classicalRegisters) && item.classicalRegisters.length
      ? item.classicalRegisters
      : classicalBits
        ? [{ id: makeId(), name: 'c', start: 0, size: classicalBits }]
        : [];
  const circuit: Circuit = {
    schemaVersion: 1,
    id: item.id,
    name: item.name,
    qubits,
    classicalBits,
    quantumRegisters: quantumRegisters as Register[],
    classicalRegisters: classicalRegisters as Register[],
    gates: item.gates as Gate[],
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
  };
  try {
    generateOpenQasm(toEngineCircuit(circuit));
    return circuit;
  } catch {
    return null;
  }
}

export function loadCircuits(): Circuit[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeUiCircuit).filter((c): c is Circuit => c !== null);
  } catch {
    return [];
  }
}

export function saveCircuits(circuits: Circuit[]): boolean {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(circuits));
    return true;
  } catch {
    return false;
  }
}

function isLegacyCircuit(value: unknown): value is Circuit {
  return (
    typeof value === 'object' &&
    value !== null &&
    'schemaVersion' in value &&
    value.schemaVersion === 1 &&
    'id' in value &&
    typeof value.id === 'string' &&
    'name' in value &&
    typeof value.name === 'string' &&
    'qubits' in value &&
    Number.isInteger(value.qubits) &&
    'classicalBits' in value &&
    Number.isInteger(value.classicalBits) &&
    'gates' in value &&
    Array.isArray(value.gates) &&
    'updatedAt' in value &&
    typeof value.updatedAt === 'string'
  );
}

export function parseAnyCircuitFile(text: string): Circuit {
  try {
    return fromEngineCircuit(parseCircuitFile(text));
  } catch (formatError) {
    const legacy: unknown = JSON.parse(text);
    if (!isLegacyCircuit(legacy)) {
      throw formatError instanceof Error ? formatError : new Error('Circuit file is invalid.');
    }
    const normalized = normalizeUiCircuit(legacy);
    if (!normalized) throw new Error('Circuit structure is not valid.');
    generateOpenQasm(toEngineCircuit(normalized));
    return normalized;
  }
}

export function codeFor(circuit: Circuit, format: 'qasm' | 'python'): string {
  const source = toEngineCircuit(circuit);
  return format === 'qasm' ? generateOpenQasm(source) : generateQiskitPython(source);
}

export function makePreset(id: string): Circuit {
  const preset = PRESETS.find((item) => item.id === id) ?? PRESETS[0];
  return {
    ...createCircuit(preset.name, preset.qubits),
    gates: preset.gates.map((gate) => ({ ...gate, id: makeId() })),
  };
}

export function formatDate(date: string): string {
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime())
    ? 'Local draft'
    : parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function downloadText(name: string, text: string, mime = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function sanitize(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-|-$/g, '') || 'quarks-circuit';
}

export const LEARN_TOPICS = [
  {
    title: 'A qubit',
    category: 'Foundations',
    text: 'Unlike a classical bit that is strictly 0 or 1, a qubit can exist in a linear combination (superposition) of |0⟩ and |1⟩ described by complex probability amplitudes α and β where |α|² + |β|² = 1.',
  },
  {
    title: 'The Pauli-X gate',
    category: 'Gates',
    text: 'X is the quantum equivalent of a classical NOT gate. It flips |0⟩ to |1⟩ and |1⟩ to |0⟩. Applying X twice always restores the original state.',
  },
  {
    title: 'Y and Z phase gates',
    category: 'Gates',
    text: 'Z leaves |0⟩ unchanged and flips the sign (phase) of |1⟩ to −|1⟩. Y combines both a bit flip and a phase flip around the Y axis of the Bloch sphere.',
  },
  {
    title: 'Hadamard (H)',
    category: 'Gates',
    text: 'H creates an equal superposition from a basis state: H|0⟩ = (|0⟩ + |1⟩)/√2. Applying H again recombines the amplitudes through quantum interference.',
  },
  {
    title: 'CNOT and entanglement',
    category: 'Entanglement',
    text: 'CNOT flips the target qubit only when the control qubit is |1⟩. Pairing H on q[0] with CNOT(q[0], q[1]) creates a Bell pair (|00⟩ + |11⟩)/√2 whose measurement outcomes are always correlated.',
  },
  {
    title: 'Measurement',
    category: 'Observation',
    text: 'Measuring a qubit collapses it to a classical bit 0 or 1 with probability equal to the squared magnitude of its amplitude (|α|²).',
  },
  {
    title: 'Statevector & probability',
    category: 'Observation',
    text: 'The full statevector lists the complex amplitude for every computational basis state |0…0⟩ through |1…1⟩. Probabilities are always non-negative real numbers summing to 1.',
  },
  {
    title: 'The QSphere',
    category: 'Visualization',
    text: 'QUARKS maps basis states onto a 3D sphere. Marker size encodes amplitude magnitude |α| and hue encodes phase angle arg(α) from −π to +π.',
  },
  {
    title: 'OpenQASM & Python',
    category: 'Code',
    text: 'Every circuit edit regenerates synchronized OpenQASM 3 and Qiskit-style Python code directly from the same underlying circuit model.',
  },
  {
    title: 'Local C++ / WASM Engine',
    category: 'Architecture',
    text: 'Simulations execute locally in your browser using the QuantumLab C++ engine compiled to WebAssembly. No quantum hardware or cloud backend is contacted.',
  },
];
