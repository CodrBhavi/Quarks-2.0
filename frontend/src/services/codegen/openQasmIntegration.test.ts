// @vitest-environment node
import { describe, expect, it } from "vitest";
import { simulateCircuit } from "../simulation/SimulationAdapter";
import { parseOpenQasm } from "./parseOpenQasm";

describe("OpenQASM through the existing engine", () => {
  it("simulates a parsed Bell circuit", async () => {
    const circuit = parseOpenQasm([
      "OPENQASM 3.0;", 'include "stdgates.inc";',
      "qubit[2] q;", "h q[0];", "cx q[0], q[1];",
    ].join("\n"));
    const result = await simulateCircuit({ circuit, shots: 512, seed: 42 });
    const probabilities = Object.fromEntries(result.probabilities.map((p) => [p.bitstring, p.probability]));
    expect(result.isMock).toBe(false);
    expect(probabilities["00"]).toBeCloseTo(0.5, 6);
    expect(probabilities["11"]).toBeCloseTo(0.5, 6);
    expect(probabilities["01"]).toBeCloseTo(0, 6);
    expect(probabilities["10"]).toBeCloseTo(0, 6);
  });
});
