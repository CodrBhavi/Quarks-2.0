# Project data model proposal

The frontend contains pure record conversion functions in
`frontend/src/services/projects/projectRecords.ts`. They prepare project and
experiment data for a future persistence adapter. They do not connect to
Supabase or enforce access rules.

## Proposed tables

| Table | Fields |
| --- | --- |
| profiles | id, display_name, created_at, updated_at |
| projects | id, owner_id, name, description, circuit_ir, qasm_source, python_source, editing_mode, visibility, created_at, updated_at |
| experiments | id, project_id, circuit_snapshot, configuration, result_metadata, created_at |

Use JSON-compatible values for the circuit, configuration and result metadata.
The circuit IR is the source of truth. The conversion functions generate both
source representations from that circuit. Python currently uses the existing
Qiskit-style generator. Result metadata excludes statevector and snapshot arrays.
Visibility is descriptive in the record and has no effect on access.

## Integration status

The record functions support creation, updates, duplication, restoration and
experiment record construction in memory. They are not wired into the editor
or cloud storage. Existing local persistence remains unchanged.

No executable migration is included. A separate implementation and review must
cover the Supabase schema migration, authentication and sessions, database
permissions, row-level policies, private/public access, and the requested
protected actions and post-login continuation. No login UI or simulated
authentication has been added. The application still permits local simulation
without login.

## Local verification

From `frontend/` run `npm.cmd run typecheck` and `npm.cmd test`. The record
tests cover generated sources, cloning, updates, duplication, invalid input
and experiment metadata from the existing WASM engine.
