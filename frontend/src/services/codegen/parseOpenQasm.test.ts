import { describe, expect, it } from "vitest";
import { createCircuit } from "../../features/circuit/model";
import { generateOpenQasm } from "./circuitCode";
import { parseOpenQasm } from "./parseOpenQasm";

describe("OpenQASM subset", () => {
  it("parses Bell circuits and measurements", () => {
    const circuit = parseOpenQasm([
      "OPENQASM 3.0;", 'include "stdgates.inc";',
      "qubit[2] q;", "bit[2] c;", "h q[0];", "cx q[0], q[1];",
      "c[0] = measure q[0];", "c[1] = measure q[1];",
    ].join("\n"));
    expect(circuit.gates.map((gate) => gate.type)).toEqual(["H", "CNOT", "MEASURE", "MEASURE"]);
    expect(circuit.gates[1]).toMatchObject({ control: 0, target: 1 });
  });

  it("round trips rotations and conditions", () => {
    const original = parseOpenQasm([
      "OPENQASM 3.0;", "qubit[2] q;", "bit[1] c;",
      "ry(pi/2) q[0];", "c[0] = measure q[0];",
      "if (c[0] == 1) { x q[1]; }",
    ].join("\n"));
    const restored = parseOpenQasm(generateOpenQasm(original));
    expect(restored.gates.map(({ type }) => type)).toEqual(["RY", "MEASURE", "COND_X"]);
    expect(restored.gates[0]).toMatchObject({ angle: Math.PI / 2 });
  });

  it("reports location and rejects unsupported operations", () => {
    expect(() => parseOpenQasm("OPENQASM 3.0;\nqubit[1] q;\n  reset q[0];"))
      .toThrow("Line 3, column 3: Unsupported gate");
    expect(() => parseOpenQasm("OPENQASM 3.0;\nqubit[1] q;\nx q[1];"))
      .toThrow("out-of-range");
    expect(() => parseOpenQasm("OPENQASM 3.0;\nqubit[1] q;\nrx(pi/0) q[0];"))
      .toThrow("Unsupported angle");
  });

  it("generates a parseable empty circuit", () => {
    expect(parseOpenQasm(generateOpenQasm(createCircuit())).numQubits).toBe(2);
  });
});
