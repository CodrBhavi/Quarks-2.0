import { createId, MAX_CIRCUIT_NAME_LENGTH, validateCircuit } from "../../features/circuit/model";
import type { Circuit, SimulationResult } from "../../features/circuit/types";
import { generateOpenQasm, generateQiskitPython } from "../codegen/circuitCode";

export type EditingMode = "visual" | "qasm" | "python";
export type ProjectVisibility = "private" | "public";

// Data shapes for a future persistence adapter. These types do not grant access.
export interface ProjectRecord {
  id: string;
  owner_id: string;
  name: string;
  description: string;
  circuit_ir: Circuit;
  qasm_source: string;
  python_source: string;
  editing_mode: EditingMode;
  visibility: ProjectVisibility;
  created_at: string;
  updated_at: string;
}

export interface ExperimentRecord {
  id: string;
  project_id: string;
  created_at: string;
  circuit_snapshot: Circuit;
  configuration: { shots: number; seed?: number };
  result_metadata: Pick<SimulationResult, "engine" | "probabilityMode" | "shots" | "metadata">;
}

interface ProjectDetails {
  name: string;
  description: string;
  editingMode: EditingMode;
  visibility: ProjectVisibility;
}

function assertCircuit(circuit: unknown): asserts circuit is Circuit {
  const result = validateCircuit(circuit);
  if (!result.valid) throw new Error("Invalid circuit: " + result.errors.join(" "));
}

function projectContent(circuit: Circuit, details: ProjectDetails) {
  assertCircuit(circuit);
  const name = details.name.trim();
  if (!name) throw new Error("Project name cannot be empty.");
  if (name.length > MAX_CIRCUIT_NAME_LENGTH) {
    throw new Error(`Project name must be at most ${MAX_CIRCUIT_NAME_LENGTH} characters.`);
  }
  return {
    name,
    description: details.description.trim(),
    editing_mode: details.editingMode,
    visibility: details.visibility,
    circuit_ir: structuredClone(circuit),
    qasm_source: generateOpenQasm(circuit),
    python_source: generateQiskitPython(circuit),
  };
}

export function createProjectRecord(
  id: string,
  ownerId: string,
  circuit: Circuit,
  details: ProjectDetails,
  timestamp = new Date().toISOString(),
): ProjectRecord {
  if (!id || !ownerId) throw new Error("Project and owner identifiers are required.");
  return {
    id, owner_id: ownerId, ...projectContent(circuit, details),
    created_at: timestamp, updated_at: timestamp,
  };
}

export function updateProjectRecord(
  record: ProjectRecord,
  circuit: Circuit,
  details: ProjectDetails,
  timestamp = new Date().toISOString(),
): ProjectRecord {
  return { ...record, ...projectContent(circuit, details), updated_at: timestamp };
}

export function duplicateProjectRecord(
  record: ProjectRecord,
  newId: string,
  ownerId: string,
  timestamp = new Date().toISOString(),
): ProjectRecord {
  const circuit = { ...structuredClone(record.circuit_ir), id: createId("circuit"), createdAt: timestamp, updatedAt: timestamp };
  return createProjectRecord(newId, ownerId, circuit, {
    name: record.name + " (copy)",
    description: record.description,
    editingMode: record.editing_mode,
    visibility: "private",
  }, timestamp);
}

export function restoreProjectCircuit(record: ProjectRecord): Circuit {
  assertCircuit(record.circuit_ir);
  return structuredClone(record.circuit_ir);
}

export function createExperimentRecord(
  id: string,
  projectId: string,
  circuit: Circuit,
  configuration: { shots: number; seed?: number },
  result: SimulationResult,
  timestamp = new Date().toISOString(),
): ExperimentRecord {
  assertCircuit(circuit);
  if (result.circuitId !== circuit.id) throw new Error("Result belongs to another circuit.");
  if (configuration.shots !== result.shots) throw new Error("Shot counts do not match.");
  return {
    id, project_id: projectId, created_at: timestamp,
    circuit_snapshot: structuredClone(circuit),
    configuration: { ...configuration },
    result_metadata: structuredClone({
      engine: result.engine, probabilityMode: result.probabilityMode,
      shots: result.shots, metadata: result.metadata,
    }),
  };
}
