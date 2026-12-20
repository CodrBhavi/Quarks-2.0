import { MAX_SHOTS, sortGates, validateCircuit } from "../../features/circuit/model";
import type {
  CircuitGate,
  ComplexAmplitude,
  SimulationAdapter,
  SimulationInput,
  SimulationResult,
  SimulationSnapshot,
} from "../../features/circuit/types";
import { createSimulator } from "../../../../web-demo/quantumlab-api.js";
import { simulateSparseCircuit } from "./SparseStateSimulator";
import { simulateProductTensorCircuit, supportsProductTensorCircuit } from "./ProductTensorSimulator";

type WasmStatevector = { real: number[]; imag: number[] };
type WasmSnapshot = { gate_index: number; gate: Record<string, unknown>; statevector: WasmStatevector };
type WasmResult = {
  success: boolean;
  statevector: WasmStatevector | null;
  probabilities: number[];
  measurement_counts: Record<string, number>;
  classical_counts: Record<string, number>;
  snapshots: WasmSnapshot[];
  error?: { code: string; message: string };
};
type WasmSimulator = Awaited<ReturnType<typeof createSimulator>>;

let simulatorPromise: Promise<WasmSimulator> | undefined;
const loadSimulator = () => (simulatorPromise ??= createSimulator());

export const MAX_TRAJECTORY_WORK = 5_000_000;

/** Reject untrusted or abusive simulation requests before they reach WASM. */
export function validateSimulationInput(input: SimulationInput): void {
  const validation = validateCircuit(input.circuit);
  if (!validation.valid) throw new Error(validation.errors.join("\n"));
  if (!Number.isInteger(input.shots) || input.shots < 1 || input.shots > MAX_SHOTS) {
    throw new Error(`Shots must be an integer from 1 to ${MAX_SHOTS}.`);
  }
  if (
    input.seed !== undefined &&
    (!Number.isSafeInteger(input.seed) || input.seed < 0 || input.seed > 0xffffffff)
  ) {
    throw new Error("Simulation seed must be an unsigned 32-bit integer.");
  }
  const hasMeasurement = input.circuit.gates.some((gate) => gate.type === "MEASURE");
  if (hasMeasurement && input.shots * input.circuit.gates.length > MAX_TRAJECTORY_WORK) {
    throw new Error(
      `This circuit and shot count exceed the simulation work budget (${MAX_TRAJECTORY_WORK.toLocaleString()} gate-shots). Reduce shots or remove operations.`,
    );
  }
}

const toAmplitudes = (statevector: WasmStatevector): ComplexAmplitude[] =>
  statevector.real.map((re, index) => ({ re, im: statevector.imag[index] ?? 0 }));
const toBitstring = (index: number, qubits: number) => index.toString(2).padStart(qubits, "0");
const probabilitiesFor = (probabilities: number[], qubits: number, amplitudes: ComplexAmplitude[] | null) =>
  probabilities.map((probability, index) => ({
    index,
    bitstring: toBitstring(index, qubits),
    amplitude: amplitudes?.[index] ?? null,
    probability,
  }));

function toWasmGate(gate: CircuitGate) {
  if (gate.type === "MEASURE") {
    return { type: "MEASURE", target: gate.qubit, classical_bit: gate.classicalBit };
  }
  if (gate.type === "CNOT" || gate.type === "CZ" || gate.type === "SWAP") {
    return { type: gate.type, control: gate.control, target: gate.target };
  }
  if (gate.type === "CCNOT") {
    return { type: "CCNOT", control: gate.control1, control2: gate.control2, target: gate.target };
  }
  if (gate.type === "COND_X" || gate.type === "COND_Z") {
    return {
      type: gate.type === "COND_X" ? "X" : "Z",
      target: gate.target,
      condition: { bit: gate.conditionBit, equals: gate.conditionValue },
    };
  }
  if (gate.type === "RX" || gate.type === "RY" || gate.type === "RZ") {
    return { type: gate.type, target: gate.target, angle: gate.angle };
  }
  return { type: gate.type, target: gate.target };
}

export class QuantumLabWasmAdapter implements SimulationAdapter {
  readonly engineName = "QuantumLab C++ / WebAssembly";

  async simulate(input: SimulationInput): Promise<SimulationResult> {
    const started = performance.now();
    validateSimulationInput(input);
    const gates = sortGates(input.circuit.gates);
    if (input.circuit.numQubits > 16) {
      if (supportsProductTensorCircuit(input.circuit.numQubits, gates)) return simulateProductTensorCircuit(input, gates);
      return simulateSparseCircuit(input, gates);
    }
    const hasMidCircuitMeasurement = gates.some((gate) => gate.type === "MEASURE");
    const simulator = await loadSimulator();
    const response = await simulator.simulateCircuit({
      protocol_version: 1,
      num_qubits: input.circuit.numQubits,
      num_clbits: input.circuit.numClassicalBits,
      gates: gates.map(toWasmGate),
      options: {
        include_statevector: true,
        include_snapshots: !hasMidCircuitMeasurement && gates.length > 0,
        measurement_shots: input.shots,
        seed: input.seed ?? 0x514b4152,
      },
    }) as unknown as WasmResult;

    if (!response.success) {
      throw new Error(response.error?.message ?? "QuantumLab could not simulate this circuit.");
    }

    const { numQubits } = input.circuit;
    const statevector = response.statevector ? toAmplitudes(response.statevector) : null;
    const states = probabilitiesFor(response.probabilities, numQubits, statevector);
    const snapshots: SimulationSnapshot[] = [];
    if (response.statevector) {
      const initial = Array.from({ length: 2 ** numQubits }, (_, index) => ({ real: index === 0 ? 1 : 0, imag: 0 }));
      snapshots.push({
        afterGateId: null,
        gateIndex: -1,
        statevector: initial.map(({ real, imag }) => ({ re: real, im: imag })),
        probabilities: initial.map(({ real }) => real * real),
      });
    }
    for (const snapshot of response.snapshots ?? []) {
      const snapshotStates = toAmplitudes(snapshot.statevector);
      const byIndex = new Map(gates.map((gate, index) => [index, gate]));
      const gateIndex = snapshot.gate_index;
      snapshots.push({
        afterGateId: (byIndex.get(gateIndex) as CircuitGate | undefined)?.id ?? null,
        gateIndex,
        statevector: snapshotStates,
        probabilities: snapshotStates.map(({ re, im }) => re * re + im * im),
      });
    }

    return {
      status: "completed",
      engine: this.engineName,
      isMock: false,
      convention: "q[0] is the least-significant index bit. Displayed bitstrings are q[n-1]…q[0]. Mid-circuit measurements use seeded shot trajectories.",
      probabilityMode: hasMidCircuitMeasurement ? "trajectory-estimate" : "ideal-statevector",
      circuitId: input.circuit.id,
      shots: input.shots,
      statevector,
      probabilities: states,
      measurementCounts: response.measurement_counts ?? {},
      snapshots,
      metadata: {
        executedAt: new Date().toISOString(),
        gateCount: gates.length,
        elapsedMs: performance.now() - started,
      },
    };
  }
}

export const simulationAdapter = new QuantumLabWasmAdapter();
export const simulateCircuit = (input: SimulationInput) => simulationAdapter.simulate(input);
