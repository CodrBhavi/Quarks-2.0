// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  MAX_GATES,
  MAX_QUBITS,
  MAX_SHOTS,
  createCircuit,
  createGate,
  createMeasurementGate,
} from '../features/circuit/model';
import { MAX_TRAJECTORY_WORK, simulateCircuit, validateSimulationInput } from '../services/simulation/SimulationAdapter';

describe('simulation input validation before the engine', () => {
  it('rejects zero, negative, fractional, NaN, infinite and oversized shot counts', () => {
    const circuit = createCircuit('Shots', 1, 1);
    circuit.gates = [createGate('H', 0, 0)];
    for (const shots of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, MAX_SHOTS + 1]) {
      expect(() => validateSimulationInput({ circuit, shots })).toThrow(/Shots must be an integer/);
    }
    expect(() => validateSimulationInput({ circuit, shots: MAX_SHOTS })).not.toThrow();
  });

  it('rejects non-finite or out-of-range seeds', () => {
    const circuit = createCircuit('Seed', 1, 1);
    circuit.gates = [createGate('X', 0, 0)];
    for (const seed of [-1, 1.5, Number.NaN, 0x1_0000_0000]) {
      expect(() => validateSimulationInput({ circuit, shots: 10, seed })).toThrow(/seed/);
    }
  });

  it('rejects oversized or malformed circuits before loading WASM', () => {
    const tooMany = createCircuit('Too many', 1, 0);
    tooMany.gates = Array.from({ length: MAX_GATES + 1 }, () => createGate('X', 0, 0));
    expect(() => validateSimulationInput({ circuit: tooMany, shots: 10 })).toThrow(/10000 gates/);

    const tooWide = { ...createCircuit('Wide', 1, 0), numQubits: MAX_QUBITS + 1 };
    expect(() => validateSimulationInput({ circuit: tooWide, shots: 10 })).toThrow(/qubits/);

    const badAngle = createCircuit('Angle', 1, 0);
    badAngle.gates = [{ id: 'g', type: 'RX', target: 0, column: 0, angle: Number.NaN }];
    expect(() => validateSimulationInput({ circuit: badAngle, shots: 10 })).toThrow(/rotation angle/);
  });

  it('rejects a measurement-heavy run that exceeds the trajectory work budget', async () => {
    const circuit = createCircuit('Heavy', 1, 1);
    circuit.gates = Array.from({ length: 1000 }, (_, index) => createGate('X', 0, index));
    circuit.gates.push(createMeasurementGate(0, 0, 1000));
    expect(1000 * MAX_SHOTS).toBeGreaterThan(MAX_TRAJECTORY_WORK);
    expect(() => validateSimulationInput({ circuit, shots: MAX_SHOTS }))
      .toThrow(/work budget/);
    await expect(simulateCircuit({ circuit, shots: MAX_SHOTS })).rejects.toThrow(/work budget/);
  });

  it('allows a normal circuit within the limits and still returns correct results', async () => {
    const circuit = createCircuit('Normal', 1, 1);
    circuit.gates = [createGate('X', 0, 0)];
    const result = await simulateCircuit({ circuit, shots: 64 });
    expect(result.isMock).toBe(false);
    expect(result.probabilities.find((state) => state.bitstring === '1')?.probability).toBeCloseTo(1, 6);
  });
});
