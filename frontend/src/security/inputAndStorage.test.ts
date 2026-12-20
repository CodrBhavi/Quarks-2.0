import { beforeEach, describe, expect, it } from 'vitest';
import {
  MAX_CIRCUIT_NAME_LENGTH,
  MAX_GATES,
  MAX_QUBITS,
  createCircuit as createEngineCircuit,
  createGate,
  validateCircuit,
} from '@/features/circuit/model';
import {
  STORE_KEY,
  createCircuit as createUiCircuit,
  loadCircuits,
  normalizeUiCircuit,
} from '@/lib/quarks/types';
import { PREFS_KEY, loadPreferences } from '@/lib/quarks/preferences';
import {
  MAX_QASM_SOURCE_LENGTH,
  QasmError,
  parseOpenQasm,
} from '@/services/codegen/parseOpenQasm';
import { generateOpenQasm } from '@/services/codegen/circuitCode';
import { buildCircuitExportRows, parseCircuitFile } from '@/services/storage/circuitFiles';

beforeEach(() => {
  localStorage.clear();
});

describe('circuit input limits', () => {
  it('rejects qubit counts outside 1..28 and non-integers', () => {
    for (const value of [0, -1, MAX_QUBITS + 1, 2.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const circuit = { ...createEngineCircuit('Bounds', 1, 0), numQubits: value };
      expect(validateCircuit(circuit).valid).toBe(false);
    }
  });

  it('enforces the gate limit before simulation', () => {
    const circuit = createEngineCircuit('Too many gates', 1, 0);
    circuit.gates = Array.from({ length: MAX_GATES + 1 }, (_, index) =>
      createGate('X', 0, Math.min(index, 10_000)),
    );
    const result = validateCircuit(circuit);
    expect(result.valid).toBe(false);
    expect(result.errors.join(' ')).toContain(`more than ${MAX_GATES} gates`);
  });

  it('enforces a 120-character circuit name limit', () => {
    const atLimit = createEngineCircuit('a'.repeat(MAX_CIRCUIT_NAME_LENGTH), 1, 0);
    const overLimit = createEngineCircuit('a'.repeat(MAX_CIRCUIT_NAME_LENGTH + 1), 1, 0);
    expect(validateCircuit(atLimit).valid).toBe(true);
    expect(validateCircuit(overLimit).errors.join(' ')).toContain('at most 120 characters');
  });

  it('rejects malformed gates, non-finite angles and oversized register arrays', () => {
    const badAngle = createEngineCircuit('Angle', 1, 0);
    badAngle.gates = [
      { id: 'rx', type: 'RX', target: 0, column: 0, angle: Number.NaN },
      { id: 'ry', type: 'RY', target: 0, column: 1, angle: Number.POSITIVE_INFINITY },
    ];
    expect(validateCircuit(badAngle).valid).toBe(false);

    const badType = createEngineCircuit('Type', 1, 0);
    badType.gates = [
      { id: 'bad', type: '<script>', target: 0, column: 0 } as unknown as (typeof badType.gates)[number],
    ];
    expect(validateCircuit(badType).errors.join(' ')).toContain('unsupported gate');

    const manyRegisters = createEngineCircuit('Registers', 1, 0);
    manyRegisters.quantumRegisters = Array.from({ length: MAX_QUBITS + 1 }, (_, index) => ({
      id: `q-${index}`,
      name: `q${index}`,
      start: 0,
      size: 1,
    }));
    expect(validateCircuit(manyRegisters).errors.join(' ')).toContain('cannot contain more than');
  });
});

describe('untrusted draft and local storage restore', () => {
  it('accepts a valid local draft', () => {
    const draft = createUiCircuit('Restored', 1);
    draft.gates = [{ id: 'gate-1', kind: 'H', target: 0, column: 0 }];
    const normalized = normalizeUiCircuit(JSON.parse(JSON.stringify(draft)));
    expect(normalized?.name).toBe('Restored');
    expect(normalized?.gates).toHaveLength(1);
  });

  it('rejects a draft with bad qubit counts, gate arrays or gate fields', () => {
    const base = createUiCircuit('Draft', 2);
    const badDrafts: unknown[] = [
      null,
      [],
      { ...base, qubits: -1 },
      { ...base, qubits: MAX_QUBITS + 1 },
      { ...base, qubits: 1.5 },
      { ...base, classicalBits: 17 },
      { ...base, gates: 'not-an-array' },
      { ...base, gates: [{ id: 'g', kind: 'H', target: 9, column: 0 }] },
      { ...base, gates: [{ id: 'g', kind: 'H', target: 0, column: -1 }] },
      { ...base, gates: Array.from({ length: MAX_GATES + 1 }, () => ({ id: 'g', kind: 'H', target: 0, column: 0 })) },
      { ...base, quantumRegisters: Array.from({ length: 3 }, (_, index) => ({ id: `q${index}`, name: `q${index}`, start: 0, size: 1 })) },
      { ...base, name: 'x'.repeat(MAX_CIRCUIT_NAME_LENGTH + 1) },
    ];
    for (const draft of badDrafts) {
      expect(normalizeUiCircuit(draft)).toBeNull();
    }
  });

  it('does not pollute Object.prototype when stored JSON contains __proto__', () => {
    const raw = '{"schemaVersion":1,"id":"draft-1","name":"Safe","qubits":1,"classicalBits":0,"gates":[],"__proto__":{"polluted":true}}';
    const normalized = normalizeUiCircuit(JSON.parse(raw));
    expect(normalized).not.toBeNull();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const storeRaw = `[${raw.replace('"schemaVersion":1', '"schemaVersion":1,"updatedAt":"2026-01-01"')}]`;
    localStorage.setItem(STORE_KEY, storeRaw);
    expect(loadCircuits()).toHaveLength(1);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('drops corrupt or hostile saved circuits and keeps only valid ones', () => {
    const valid = createUiCircuit('Valid', 1);
    valid.gates = [{ id: 'g', kind: 'X', target: 0, column: 0 }];
    const hostile = { ...createUiCircuit('Hostile', 1), qubits: -5 };
    localStorage.setItem(STORE_KEY, JSON.stringify([valid, hostile, { schemaVersion: 1 }]));
    const loaded = loadCircuits();
    expect(loaded.map((item) => item.name)).toEqual(['Valid']);

    localStorage.setItem(STORE_KEY, '{broken json');
    expect(loadCircuits()).toEqual([]);
  });

  it('sanitises stored preferences instead of coercing arbitrary values', () => {
    localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({
        angleUnit: 'turns',
        probView: 'list',
        probSort: 'basis',
        showPhase: 'yes',
        showGrid: 0,
        reduceMotion: 'false',
      }),
    );
    expect(loadPreferences()).toEqual({
      angleUnit: 'deg',
      probView: 'list',
      probSort: 'basis',
      showPhase: true,
      showGrid: true,
      reduceMotion: false,
    });
  });
});

describe('OpenQASM import and export guards', () => {
  it('rejects a source larger than the 256 KiB limit before parsing', () => {
    const huge = 'A'.repeat(MAX_QASM_SOURCE_LENGTH + 1);
    expect(() => parseOpenQasm(huge)).toThrow(QasmError);
    expect(() => parseOpenQasm(huge)).toThrow(/256 KiB limit/);
  });

  it('rejects more than 10000 parsed gates', () => {
    const source = ['OPENQASM 3.0;', 'qubit[1] q;', ...Array.from({ length: MAX_GATES + 1 }, () => 'x q[0];')].join('\n');
    expect(() => parseOpenQasm(source)).toThrow(/limit of 10000 gates/);
  });

  it('rejects script and HTML payloads in OpenQASM statements', () => {
    const payload = [
      'OPENQASM 3.0;',
      'qubit[1] q;',
      'h q[0];',
      '<script>globalThis.__xss = true</script>',
      'x q[0];',
    ].join('\n');
    expect(() => parseOpenQasm(payload)).toThrow(/Unsupported or invalid statement/);
    expect(() => parseOpenQasm('OPENQASM 3.0;\nqubit[1] q;\nh q[0]; <img src=x onerror=alert(1)>'))
      .toThrow(/Unsupported or invalid statement/);
  });

  it('never emits HTML from comments or circuit names in generated code', () => {
    const source = 'OPENQASM 3.0;\nqubit[1] q;\n/* not a block comment */\n// <script>alert(1)</script>\nx q[0];';
    expect(() => parseOpenQasm(source)).toThrow(QasmError);
    const parsed = parseOpenQasm('OPENQASM 3.0;\nqubit[1] q;\n// <script>alert(1)</script>\nx q[0];', '<img src=x onerror=alert(1)>');
    const qasm = generateOpenQasm(parsed);
    expect(qasm).not.toContain('<script');
    expect(qasm).not.toContain('<img');
  });

  it('survives random malformed fuzz input without unexpected errors or invalid circuits', () => {
    let state = 0x12345678;
    const next = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 0x100000000;
    };
    const alphabet = 'OPENQASM3.;[](){}<>\'"=/\\\n\r\t 0123456789abcdefghijklmnopqrstuvwxyz_*+-,:';
    for (let caseIndex = 0; caseIndex < 150; caseIndex += 1) {
      const length = Math.floor(next() * 400);
      let input = '';
      for (let i = 0; i < length; i += 1) {
        input += alphabet[Math.floor(next() * alphabet.length)];
      }
      try {
        const circuit = parseOpenQasm(input);
        expect(validateCircuit(circuit).valid).toBe(true);
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
      }
    }
  });

  it('treats exported JSON as data and keeps HTML names inert', () => {
    const circuit = createEngineCircuit('<img src=x onerror="alert(1)">', 1, 0);
    circuit.gates = [createGate('X', 0, 0)];
    const exported = buildCircuitExportRows(circuit);
    const restored = parseCircuitFile(exported);
    expect(restored.name).toBe('<img src=x onerror="alert(1)">');
    expect(exported).toBeTypeOf('string');
    expect(JSON.parse(exported).circuit.gates[0].type).toBe('X');
    expect(() => parseCircuitFile(JSON.stringify({ schemaVersion: 1, circuit: { ...circuit, gates: [{ type: '<svg onload=alert(1)>', target: 0, column: 0, id: 'x' }] } })))
      .toThrow(/Invalid circuit file/);
  });
});
