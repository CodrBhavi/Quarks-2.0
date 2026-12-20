import {
  createCircuit, createId, MAX_CLASSICAL_BITS, MAX_GATES, MAX_QUBITS, validateCircuit,
} from "../../features/circuit/model";
import type { Circuit, CircuitGate } from "../../features/circuit/types";

export const MAX_QASM_SOURCE_LENGTH = 256 * 1024;

export class QasmError extends Error {
  constructor(message: string, readonly line: number, readonly column: number) {
    super("Line " + line + ", column " + column + ": " + message);
  }
}

// A deliberately small OpenQASM 3 subset. Each statement occupies one line.
export function parseOpenQasm(source: string, name = "Imported circuit"): Circuit {
  if (typeof source !== "string" || source.length > MAX_QASM_SOURCE_LENGTH) {
    throw new QasmError(`OpenQASM source exceeds the ${MAX_QASM_SOURCE_LENGTH / 1024} KiB limit.`, 1, 1);
  }
  const lines = source.split(/\r?\n/);
  const qregs: Circuit["quantumRegisters"] = [];
  const cregs: Circuit["classicalRegisters"] = [];
  const gates: CircuitGate[] = [];
  let nq = 0, nc = 0, header = false, operations = false;
  let line = 1, column = 1;
  const fail = (message: string): never => { throw new QasmError(message, line, column); };
  const addGate = (gate: CircuitGate): void => {
    if (gates.length >= MAX_GATES) fail(`Circuit exceeds the limit of ${MAX_GATES} gates.`);
    gates.push(gate);
  };
  const ref = (text: string, quantum: boolean): number => {
    const match = /^([A-Za-z_]\w*)\[(\d+)\]$/.exec(text.trim());
    if (!match) return fail("Expected an indexed " + (quantum ? "qubit" : "bit") + ": " + text);
    const reg = (quantum ? qregs : cregs).find((r) => r.name === match[1]);
    if (!reg || Number(match[2]) >= reg.size) return fail("Unknown or out-of-range reference: " + text);
    return reg.start + Number(match[2]);
  };
  const base = () => ({ id: createId("gate"), column: gates.length });
  for (let i = 0; i < lines.length; i++) {
    line = i + 1;
    const raw = lines[i].replace(/\/\/.*$/, "");
    column = raw.search(/\S/) + 1;
    const statement = raw.trim();
    if (!statement) continue;
    if (!header) {
      if (!/^OPENQASM\s+3(?:\.0)?\s*;$/.test(statement)) fail("Expected OPENQASM 3.0;");
      header = true;
      continue;
    }
    if (/^include\s+"stdgates\.inc"\s*;$/.test(statement) && !operations) continue;
    const decl = /^(qubit|bit)\s*\[\s*(\d+)\s*\]\s+([A-Za-z_]\w*)\s*;$/.exec(statement);
    if (decl) {
      if (operations) fail("Declare registers before operations.");
      const size = Number(decl[2]), quantum = decl[1] === "qubit";
      if (!size || (quantum ? nq + size > MAX_QUBITS : nc + size > MAX_CLASSICAL_BITS)) fail("Register size exceeds QUARKS limits.");
      if ([...qregs, ...cregs].some((r) => r.name === decl[3])) fail("Register names must be unique.");
      (quantum ? qregs : cregs).push({ id: createId("reg"), name: decl[3], start: quantum ? nq : nc, size });
      if (quantum) nq += size; else nc += size;
      continue;
    }
    operations = true;
    const measurement = /^(.+?)\s*=\s*measure\s+(.+?)\s*;$/.exec(statement);
    if (measurement) {
      addGate({ ...base(), type: "MEASURE", classicalBit: ref(measurement[1], false), qubit: ref(measurement[2], true) });
      continue;
    }
    const condition = /^if\s*\(\s*(\w+\[\d+\])\s*==\s*([01])\s*\)\s*\{\s*([xz])\s+(\w+\[\d+\])\s*;\s*\}$/.exec(statement);
    if (condition) {
      addGate({ ...base(), type: condition[3] === "x" ? "COND_X" : "COND_Z", conditionBit: ref(condition[1], false), conditionValue: Number(condition[2]) as 0 | 1, target: ref(condition[4], true) });
      continue;
    }
    const op = /^([a-z][a-z0-9]*)(?:\s*\(([^()]*)\))?\s+(.+?)\s*;$/.exec(statement);
    if (!op) fail("Unsupported or invalid statement.");
    const [, mnemonic, parameter, operands] = op!;
    const args = operands.split(",").map((s) => s.trim());
    const single = ["x", "y", "z", "h", "s", "sdg", "t", "tdg"] as const;
    if ((single as readonly string[]).includes(mnemonic) && parameter === undefined && args.length === 1) {
      addGate({ ...base(), type: mnemonic.toUpperCase() as Uppercase<typeof single[number]>, target: ref(args[0], true) });
    } else if (["rx", "ry", "rz"].includes(mnemonic) && parameter !== undefined && args.length === 1) {
      const angle = parseAngle(parameter);
      if (angle === null) fail("Unsupported angle. Use a number or a simple expression such as pi/2.");
      addGate({ ...base(), type: mnemonic.toUpperCase() as "RX" | "RY" | "RZ", target: ref(args[0], true), angle: angle! });
    } else if (["cx", "cz", "swap"].includes(mnemonic) && parameter === undefined && args.length === 2) {
      const [control, target] = args.map((a) => ref(a, true));
      if (control === target) fail("Gate operands must be distinct.");
      addGate({ ...base(), type: mnemonic === "cx" ? "CNOT" : mnemonic === "cz" ? "CZ" : "SWAP", control, target });
    } else if (mnemonic === "ccx" && parameter === undefined && args.length === 3) {
      const [control1, control2, target] = args.map((a) => ref(a, true));
      if (new Set([control1, control2, target]).size !== 3) fail("Gate operands must be distinct.");
      addGate({ ...base(), type: "CCNOT", control1, control2, target });
    } else {
      fail("Unsupported gate or arguments: " + mnemonic);
    }
  }
  if (!header || !nq) fail("A header and at least one qubit register are required.");
  const circuit = { ...createCircuit(name, nq, nc), quantumRegisters: qregs, classicalRegisters: cregs, gates };
  const validation = validateCircuit(circuit);
  if (!validation.valid) fail(validation.errors.join(" "));
  return circuit;
}

function parseAngle(text: string): number | null {
  const value = text.trim().replace(/\s/g, "");
  const number = "[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?";
  let result: number;
  if (new RegExp("^" + number + "$").test(value)) result = Number(value);
  else {
    const match = new RegExp("^([+-]?)(?:(" + number + ")\\*)?pi(?:/(" + number + "))?$").exec(value);
    if (!match) return null;
    result = (match[1] === "-" ? -1 : 1) * Number(match[2] ?? 1) * Math.PI / Number(match[3] ?? 1);
  }
  return Number.isFinite(result) ? result : null;
}
