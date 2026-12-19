// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { simulateCircuit } from './SimulationAdapter';
import { makePreset, toEngineCircuit, createCircuit } from '../../lib/quarks/types';

function probMap(result: Awaited<ReturnType<typeof simulateCircuit>>) {
  return Object.fromEntries(result.probabilities.map((p) => [p.bitstring, p.probability]));
}

describe('QuantumLab C++/WASM adapter integration (no mocks)', () => {
  it('verifies initial |0⟩ state has 100% probability on |0⟩', async () => {
    const circuit = createCircuit('Initial zero', 1);
    const result = await simulateCircuit({ circuit: toEngineCircuit(circuit), shots: 512 });
    const probs = probMap(result);
    expect(result.isMock).toBe(false);
    expect(result.engine).toContain('QuantumLab');
    expect(probs['0']).toBeCloseTo(1, 6);
    expect(probs['1']).toBeCloseTo(0, 6);
  });

  it('verifies X|0⟩ flips to |1⟩', async () => {
    const circuit = makePreset('x-state');
    const result = await simulateCircuit({ circuit: toEngineCircuit(circuit), shots: 512 });
    const probs = probMap(result);
    expect(probs['0']).toBeCloseTo(0, 6);
    expect(probs['1']).toBeCloseTo(1, 6);
  });

  it('verifies H|0⟩ produces equal 50/50 superposition', async () => {
    const circuit = makePreset('superposition');
    const result = await simulateCircuit({ circuit: toEngineCircuit(circuit), shots: 1024 });
    const probs = probMap(result);
    expect(probs['0']).toBeCloseTo(0.5, 6);
    expect(probs['1']).toBeCloseTo(0.5, 6);
  });

  it('verifies X·X|0⟩ restores |0⟩', async () => {
    const circuit = makePreset('double-x');
    const result = await simulateCircuit({ circuit: toEngineCircuit(circuit), shots: 512 });
    const probs = probMap(result);
    expect(probs['0']).toBeCloseTo(1, 6);
    expect(probs['1']).toBeCloseTo(0, 6);
  });

  it('verifies CNOT with control |1⟩ yields |11⟩', async () => {
    const circuit = makePreset('cnot-demo');
    const result = await simulateCircuit({ circuit: toEngineCircuit(circuit), shots: 512 });
    const probs = probMap(result);
    expect(probs['11']).toBeCloseTo(1, 6);
    expect(probs['00']).toBeCloseTo(0, 6);
    expect(probs['01']).toBeCloseTo(0, 6);
    expect(probs['10']).toBeCloseTo(0, 6);
  });

  it('verifies Bell state produces ~50% |00⟩ and ~50% |11⟩, 0% |01⟩ and |10⟩', async () => {
    const circuit = makePreset('bell-pair');
    const result = await simulateCircuit({ circuit: toEngineCircuit(circuit), shots: 1024 });
    const probs = probMap(result);
    expect(probs['00']).toBeCloseTo(0.5, 6);
    expect(probs['11']).toBeCloseTo(0.5, 6);
    expect(probs['01']).toBeCloseTo(0, 6);
    expect(probs['10']).toBeCloseTo(0, 6);
    const total = result.probabilities.reduce((sum, s) => sum + s.probability, 0);
    expect(total).toBeCloseTo(1, 6);
  });

  it('verifies GHZ(3) produces ~50% |000⟩ and ~50% |111⟩', async () => {
    const circuit = makePreset('ghz-3');
    const result = await simulateCircuit({ circuit: toEngineCircuit(circuit), shots: 1024 });
    const probs = probMap(result);
    expect(probs['000']).toBeCloseTo(0.5, 6);
    expect(probs['111']).toBeCloseTo(0.5, 6);
    for (const bs of ['001', '010', '011', '100', '101', '110']) {
      expect(probs[bs]).toBeCloseTo(0, 6);
    }
    const total = result.probabilities.reduce((sum, s) => sum + s.probability, 0);
    expect(total).toBeCloseTo(1, 6);
  });
});
