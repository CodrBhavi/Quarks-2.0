import type { SupabaseClient } from '@supabase/supabase-js';
import type { Circuit as EngineCircuit, SimulationResult } from '../../features/circuit/types';
import {
  fromEngineCircuit,
  toEngineCircuit,
  type Circuit as UiCircuit,
} from '../../lib/quarks/types';
import { createId, MAX_CIRCUIT_NAME_LENGTH, validateCircuit } from '../../features/circuit/model';
import { generateOpenQasm, generateQiskitPython } from '../codegen/circuitCode';
import {
  duplicateProjectRecord,
  restoreProjectCircuit,
  type EditingMode,
  type ProjectRecord,
  type ProjectVisibility,
} from './projectRecords';


/**
 * Supabase access for profiles, projects and experiment history.
 * Every query relies on Row Level Security for authorization. The browser never
 * holds a service-role key and never sends another user's identifier.
 */

export interface ProjectSaveInput {
  id: string;
  name: string;
  circuit: UiCircuit;
  editingMode: EditingMode;
  description?: string;
}

export interface ProfileRecord {
  id: string;
  display_name: string;
  email: string;
  created_at: string;
  updated_at: string;
}

const QUERY_ERROR = 'The account service could not complete this request.';

function fail(message?: string): never {
  throw new Error(message || QUERY_ERROR);
}

function normalizeVisibility(value: unknown): ProjectVisibility {
  return value === 'public' ? 'public' : 'private';
}

function normalizeMode(value: unknown): EditingMode {
  return value === 'qasm' || value === 'python' || value === 'visual' ? value : 'visual';
}

/** Maps a database row to the shared project record type. */
export function projectRowToRecord(row: Record<string, unknown>): ProjectRecord {
  if (typeof row.id !== 'string' || typeof row.owner_id !== 'string') {
    fail('Stored project data is incomplete.');
  }
  const circuit = row.circuit_ir as EngineCircuit;
  const validation = validateCircuit(circuit);
  if (!validation.valid) fail('Stored circuit data is invalid.');
  return {
    id: row.id,
    owner_id: row.owner_id,
    name: typeof row.name === 'string' ? row.name : 'Untitled circuit',
    description: typeof row.description === 'string' ? row.description : '',
    circuit_ir: structuredClone(circuit),
    qasm_source: typeof row.qasm_source === 'string' ? row.qasm_source : generateOpenQasm(circuit),
    python_source:
      typeof row.python_source === 'string' ? row.python_source : generateQiskitPython(circuit),
    editing_mode: normalizeMode(row.editing_mode),
    visibility: normalizeVisibility(row.visibility),
    created_at: typeof row.created_at === 'string' ? row.created_at : new Date().toISOString(),
    updated_at: typeof row.updated_at === 'string' ? row.updated_at : new Date().toISOString(),
  };
}

/** Converts a saved project into the editor's canonical circuit state. */
export function projectToUiCircuit(record: ProjectRecord): UiCircuit {
  const circuit = fromEngineCircuit(restoreProjectCircuit(record));
  return {
    ...circuit,
    name: record.name,
    updatedAt: record.updated_at,
  };
}

function projectContentPayload(input: ProjectSaveInput) {
  const engineCircuit = toEngineCircuit(input.circuit);
  const name = input.name.trim() || 'Untitled circuit';
  if (!input.id || input.id.length > 200) throw new Error('Project id is invalid.');
  if (name.length > MAX_CIRCUIT_NAME_LENGTH) {
    throw new Error(`Project name must be at most ${MAX_CIRCUIT_NAME_LENGTH} characters.`);
  }
  return {
    p_id: input.id,
    p_name: name,
    p_description: input.description ?? '',
    p_circuit_ir: engineCircuit,
    p_qasm_source: generateOpenQasm(engineCircuit),
    p_python_source: generateQiskitPython(engineCircuit),
    p_editing_mode: input.editingMode,
    p_qubit_count: engineCircuit.numQubits,
    p_classical_bit_count: engineCircuit.numClassicalBits,
  };
}

/**
 * Creates or updates project content in one call. The SQL function inserts with
 * owner_id = auth.uid() and only updates rows the caller owns.
 */
export async function saveProjectContent(
  client: SupabaseClient,
  input: ProjectSaveInput,
): Promise<ProjectRecord> {
  const { data, error } = await client.rpc('save_project_content', projectContentPayload(input));
  if (error) fail(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) fail('The project could not be saved.');
  return projectRowToRecord(row as Record<string, unknown>);
}

export async function listOwnProjects(
  client: SupabaseClient,
  ownerId: string,
): Promise<ProjectRecord[]> {
  if (!ownerId) fail('A signed-in account is required to list projects.');
  const { data, error } = await client
    .from('projects')
    .select('*')
    .eq('owner_id', ownerId)
    .order('updated_at', { ascending: false });
  if (error) fail(error.message);
  return (data ?? []).map((row) => projectRowToRecord(row as Record<string, unknown>));
}

export async function listPublicProjects(client: SupabaseClient): Promise<ProjectRecord[]> {
  const { data, error } = await client
    .from('projects')
    .select('*')
    .eq('visibility', 'public')
    .order('updated_at', { ascending: false });
  if (error) fail(error.message);
  return (data ?? []).map((row) => projectRowToRecord(row as Record<string, unknown>));
}

export async function renameProject(
  client: SupabaseClient,
  id: string,
  name: string,
): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Project name cannot be empty.');
  const { error } = await client
    .from('projects')
    .update({ name: trimmed, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id')
    .single();
  if (error) fail(error.message);
}

export async function setProjectVisibility(
  client: SupabaseClient,
  id: string,
  visibility: ProjectVisibility,
): Promise<void> {
  const { error } = await client
    .from('projects')
    .update({ visibility, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id')
    .single();
  if (error) fail(error.message);
}

export async function deleteProject(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client
    .from('projects')
    .delete()
    .eq('id', id)
    .select('id')
    .single();
  if (error) fail(error.message);
}

/** Duplicates a project the caller owns. The copy is always private. */
export async function duplicateProject(
  client: SupabaseClient,
  record: ProjectRecord,
  ownerId: string,
  newId: string = createId('project'),
): Promise<ProjectRecord> {
  const copy = duplicateProjectRecord(record, newId, ownerId);
  const { data, error } = await client.from('projects').insert(copy).select('*').single();
  if (error) fail(error.message);
  return projectRowToRecord((data ?? copy) as Record<string, unknown>);
}

export interface ExperimentSaveInput {
  projectId: string;
  circuit: UiCircuit;
  configuration: { shots: number; seed?: number };
  result: SimulationResult;
}

/** Stores one simulation run. Results stay in the browser; only metadata is saved. */
export async function recordExperiment(
  client: SupabaseClient,
  input: ExperimentSaveInput,
): Promise<void> {
  const engineCircuit = toEngineCircuit(input.circuit);
  const result = input.result;
  if (result.circuitId !== engineCircuit.id) {
    throw new Error('Result belongs to another circuit.');
  }
  if (result.shots !== input.configuration.shots) {
    throw new Error('Shot counts do not match.');
  }
  const { error } = await client.from('experiments').insert({
    project_id: input.projectId,
    circuit_snapshot: engineCircuit,
    configuration: { ...input.configuration },
    result_metadata: {
      engine: result.engine,
      probabilityMode: result.probabilityMode,
      shots: result.shots,
      metadata: result.metadata,
    },
    executed_at: new Date().toISOString(),
  });
  if (error) fail(error.message);
}

export async function loadProfile(
  client: SupabaseClient,
  userId: string,
): Promise<ProfileRecord | null> {
  const { data, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) fail(error.message);
  return (data as ProfileRecord | null) ?? null;
}

export async function updateProfile(
  client: SupabaseClient,
  userId: string,
  patch: { display_name?: string },
): Promise<void> {
  const { error } = await client
    .from('profiles')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', userId);
  if (error) fail(error.message);
}
