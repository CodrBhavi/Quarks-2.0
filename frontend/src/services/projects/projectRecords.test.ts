// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createCircuit, createGate } from "../../features/circuit/model";
import { simulateCircuit } from "../simulation/SimulationAdapter";
import { parseOpenQasm } from "../codegen/parseOpenQasm";
import {
  createProjectRecord, updateProjectRecord, duplicateProjectRecord,
  restoreProjectCircuit, createExperimentRecord,
} from "./projectRecords";

const details = {
  name: " Bell experiment ", description: " Example ",
  editingMode: "visual" as const, visibility: "private" as const,
};

describe("project records", () => {
  it("stores a single circuit and derives source from it", () => {
    const circuit = createCircuit("Example", 2);
    circuit.gates.push(createGate("H", 0, 0));
    const record = createProjectRecord("project", "owner", circuit, details, "2026-01-01");
    expect(record.name).toBe("Bell experiment");
    expect(parseOpenQasm(record.qasm_source).gates[0].type).toBe("H");
    expect(record.python_source).toContain("qc.h(");
    circuit.gates.length = 0;
    expect(restoreProjectCircuit(record).gates).toHaveLength(1);
  });

  it("updates and duplicates without mutating the original", () => {
    const circuit = createCircuit();
    const original = createProjectRecord("p1", "u1", circuit, details, "first");
    const updated = updateProjectRecord(original, circuit, { ...details, name: "Renamed" }, "second");
    const copy = duplicateProjectRecord(updated, "p2", "u1", "third");
    expect(original.name).toBe("Bell experiment");
    expect(updated.created_at).toBe("first");
    expect(updated.updated_at).toBe("second");
    expect(copy.visibility).toBe("private");
    expect(copy.circuit_ir.id).not.toBe(original.circuit_ir.id);
  });

  it("records actual result metadata without storing statevectors", async () => {
    const circuit = createCircuit("X", 1);
    circuit.gates.push(createGate("X", 0, 0));
    const result = await simulateCircuit({ circuit, shots: 32, seed: 3 });
    const record = createExperimentRecord("run", "project", circuit, { shots: 32, seed: 3 }, result);
    expect(record.result_metadata.engine).toBe(result.engine);
    expect(record.result_metadata).not.toHaveProperty("statevector");
    expect(() => createExperimentRecord("run", "project", circuit, { shots: 64 }, result))
      .toThrow("Shot counts");
  });

  it("rejects invalid circuit and empty names", () => {
    expect(() => createProjectRecord("p", "u", { ...createCircuit(), numQubits: 0 }, details))
      .toThrow("Invalid circuit");
    expect(() => createProjectRecord("p", "u", createCircuit(), { ...details, name: " " }))
      .toThrow("Project name");
  });
});
