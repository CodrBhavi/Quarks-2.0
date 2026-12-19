import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createCircuit, makeId, toEngineCircuit } from '../../lib/quarks/types';
import {
  deleteProject,
  listOwnProjects,
  projectToUiCircuit,
  recordExperiment,
  saveProjectContent,
} from './supabaseProjectRepository';
import type { SimulationResult } from '../../features/circuit/types';

const engineCircuit = toEngineCircuit(createCircuit('Bell pair', 2));

const projectRow = {
  id: 'project-1',
  owner_id: 'user-1',
  name: 'Bell pair',
  description: '',
  circuit_ir: engineCircuit,
  qasm_source: '',
  python_source: '',
  editing_mode: 'visual',
  qubit_count: 2,
  classical_bit_count: 2,
  visibility: 'private',
  created_at: '2026-12-19T10:00:00.000Z',
  updated_at: '2026-12-19T11:00:00.000Z',
};

interface FakeHandlers {
  rpc?: (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
  select?: () => Promise<{ data: unknown; error: unknown }>;
  remove?: () => Promise<{ data: unknown; error: unknown }>;
  insert?: (row: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
}

function fakeClient(handlers: FakeHandlers) {
  const inserted: Record<string, unknown>[] = [];
  const rpc = vi.fn(async (name: string, args: Record<string, unknown>) => {
    return handlers.rpc ? handlers.rpc(name, args) : { data: null, error: null };
  });
  const from = vi.fn((table: string) => ({
    select: () => {
      const result = handlers.select ? handlers.select() : Promise.resolve({ data: [], error: null });
      return Object.assign(result, {
        order: () => result,
        eq: () => result,
        maybeSingle: () => result,
        single: () => result,
      });
    },
    insert: (row: Record<string, unknown>) => {
      inserted.push({ table, ...row });
      return {
        select: () => ({
          single: () => handlers.insert?.(row) ?? Promise.resolve({ data: row, error: null }),
        }),
      };
    },
    update: () => ({ eq: () => Promise.resolve({ data: null, error: null }) }),
    delete: () => ({
      eq: () => (handlers.remove ? handlers.remove() : Promise.resolve({ data: null, error: null })),
    }),
  }));
  return { client: { rpc, from } as unknown as SupabaseClient, rpc, from, inserted };
}

describe('Supabase project repository', () => {
  it('sends the canonical circuit and generated sources to the save function', async () => {
    const circuit = createCircuit('Superposition', 1);
    circuit.gates = [{ id: makeId(), kind: 'H', target: 0, column: 0 }];
    const { client, rpc } = fakeClient({
      rpc: async () => ({ data: { ...projectRow, circuit_ir: toEngineCircuit(circuit) }, error: null }),
    });

    await saveProjectContent(client, {
      id: circuit.id,
      name: circuit.name,
      circuit,
      editingMode: 'visual',
    });

    expect(rpc).toHaveBeenCalledTimes(1);
    const [name, args] = rpc.mock.calls[0];
    expect(name).toBe('save_project_content');
    expect(args).toMatchObject({
      p_id: circuit.id,
      p_name: 'Superposition',
      p_editing_mode: 'visual',
      p_qubit_count: 1,
      p_classical_bit_count: 1,
    });
    expect((args.p_circuit_ir as { numQubits: number }).numQubits).toBe(1);
    expect(String(args.p_qasm_source)).toContain('OPENQASM');
    expect(String(args.p_python_source)).toContain('QuantumCircuit');
  });

  it('surfaces a database error such as a blocked write', async () => {
    const { client } = fakeClient({
      rpc: async () => ({
        data: null,
        error: { message: 'new row violates row-level security policy' },
      }),
    });

    await expect(
      saveProjectContent(client, {
        id: 'project-1',
        name: 'Blocked',
        circuit: createCircuit('Blocked'),
        editingMode: 'qasm',
      }),
    ).rejects.toThrow(/row-level security/);
  });

  it('lists rows and maps them back to editor circuits', async () => {
    const { client } = fakeClient({
      select: async () => ({
        data: [{ ...projectRow, name: 'Shared GHZ', visibility: 'public' }],
        error: null,
      }),
    });

    const records = await listOwnProjects(client);
    expect(records).toHaveLength(1);
    expect(records[0].visibility).toBe('public');
    const circuit = projectToUiCircuit(records[0]);
    expect(circuit.name).toBe('Shared GHZ');
    expect(circuit.qubits).toBe(2);
  });

  it('rejects stored rows with an invalid circuit', async () => {
    const { client } = fakeClient({
      select: async () => ({ data: [{ ...projectRow, circuit_ir: { broken: true } }], error: null }),
    });
    await expect(listOwnProjects(client)).rejects.toThrow(/invalid/i);
  });

  it('deletes by id through the projects table', async () => {
    const { client, from } = fakeClient({ remove: async () => ({ data: null, error: null }) });
    await deleteProject(client, 'project-1');
    expect(from).toHaveBeenCalledWith('projects');
  });

  it('records experiment history with metadata only', async () => {
    const circuit = createCircuit('Bell', 2);
    const result = {
      circuitId: circuit.id,
      engine: 'QuantumLab C++ / WebAssembly',
      probabilityMode: 'ideal-statevector',
      shots: 512,
      metadata: { executedAt: '2026-12-19T11:00:00.000Z', gateCount: 2, elapsedMs: 4 },
    } as SimulationResult;
    const { client, from, inserted } = fakeClient({
      insert: async (row) => ({ data: row, error: null }),
    });

    await recordExperiment(client, {
      projectId: 'project-1',
      circuit,
      configuration: { shots: 512 },
      result,
    });

    expect(from).toHaveBeenCalledWith('experiments');
    expect(inserted).toHaveLength(1);
    expect(inserted[0]).toMatchObject({
      table: 'experiments',
      project_id: 'project-1',
      configuration: { shots: 512 },
    });
    expect(inserted[0].result_metadata).toMatchObject({
      engine: 'QuantumLab C++ / WebAssembly',
      shots: 512,
    });
    expect(inserted[0]).not.toHaveProperty('statevector');
  });

  it('rejects a result that belongs to another circuit', async () => {
    const { client } = fakeClient({});
    const circuit = createCircuit('One', 1);
    const result = { circuitId: 'other', shots: 10 } as SimulationResult;
    await expect(
      recordExperiment(client, {
        projectId: 'project-1',
        circuit,
        configuration: { shots: 10 },
        result,
      }),
    ).rejects.toThrow(/another circuit/);
  });
});
